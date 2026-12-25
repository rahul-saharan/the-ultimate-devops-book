# Project 6: From git push to a Running Container

You push code to GitHub. Tests run, an image is built, and a few minutes later the new version is online on AWS. If it is broken, AWS goes back to the old version **by itself**. This is exactly what a DevOps engineer builds at work.

| | |
|---|---|
| **Time** | 2 hours |
| **Cost** | About **5 cents per hour**. If you forget it: about **$35 a month**. |
| **You learn** | GitHub Actions, OIDC, ECR, ECS Fargate, load balancer, rollback |

```arch
title: What you build
size: 6.2x3.2
group: "GitHub" 0,0 2.8x1.45 soft
group: "AWS" 0,1.6 6.2x1.6 cloud
node: g "git push" 0.1,0.2 git:orange
node: w "Actions|test, build, deploy" 1.6,0.2 gear:purple
node: i "Role|no keys, only main" 3.4,0.2 r_role
node: e "ECR|images" 1.6,1.85 ecr
node: s "ECS Fargate|your container" 3.4,1.85 fargate
node: l "Load balancer" 5.1,1.85 elb
node: u "Users" 5.1,0.2 users
edge: g > w
edge: w > i "1. who am I"
edge: w > e "2. image"
edge: i > s "3. new version"
edge: e > s "pull"
edge: u > l
edge: l > s lr
step: g > w | You push to `main`. The workflow starts, and runs the tests.
step: w > i | GitHub proves who it is, and gets a role for one hour. No AWS key is stored anywhere.
step: w > e | The image goes to ECR, with the commit as its tag.
step: i > s | ECS gets a new task definition, and starts the new version next to the old one.
step: e > s | Fargate loads the image.
step: l > s | Only when the health check is good, the users go to the new version.
```

## Step 1: the app

A new repository on GitHub, for example `my-name/pipeline-shop`:

```json file=pipeline-shop/package.json
{
  "name": "pipeline-shop",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "start": "node server.js",
    "test": "node --test"
  }
}
```

```javascript file=pipeline-shop/server.js
const http = require("node:http");

const version = process.env.VERSION ?? "local";

function price(cents, country) {
  const tax = { NO: 25, DE: 19, IN: 18 }[country] ?? 0;
  return Math.round(cents * (1 + tax / 100));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  res.setHeader("Content-Type", "application/json");
  if (url.pathname === "/health") return res.end('{"ok":true}\n');
  if (url.pathname === "/price") {
    const cents = Number(url.searchParams.get("cents"));
    const country = url.searchParams.get("country");
    return res.end(JSON.stringify({ total: price(cents, country), version }) + "\n");
  }
  res.end(JSON.stringify({ hello: "from my pipeline", version }) + "\n");
});

server.keepAliveTimeout = 65_000;

if (require.main === module) {
  server.listen(8080, () => console.log(`version ${version} on port 8080`));
  process.on("SIGTERM", () => server.close(() => process.exit(0)));
}

module.exports = { price, server };
```

`keepAliveTimeout` must be **longer** than the 60 seconds of the load balancer. Otherwise you get strange 502 errors, only sometimes.

```javascript file=pipeline-shop/server.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const { price, server } = require("./server.js");

test("Norway has 25 percent tax", () => {
  assert.equal(price(1000, "NO"), 1250);
});

test("an unknown country has no tax", () => {
  assert.equal(price(1000, "XX"), 1000);
});

test("the health page answers", async () => {
  await new Promise((ready) => server.listen(0, ready));
  const res = await fetch(`http://localhost:${server.address().port}/health`);
  assert.equal(res.status, 200);
  server.close();
});
```

```dockerfile file=pipeline-shop/Dockerfile
FROM node:24-slim
WORKDIR /app
COPY package.json server.js ./
ARG VERSION=local
ENV VERSION=$VERSION NODE_ENV=production
USER node
EXPOSE 8080
CMD ["node", "server.js"]
```

Try it on your laptop first: `npm test`, then `npm start`.

## Step 2: the AWS part

One file creates everything. Save it as `infra/base.yaml`.

```yaml file=pipeline-shop/infra/base.yaml
AWSTemplateFormatVersion: "2010-09-09"
Description: ECS Fargate service with a GitHub Actions pipeline

Parameters:
  Repo:
    Type: String
    Description: GitHub repository with IDs, for example my-name@123456/pipeline-shop@456789
  CreateGitHubProvider:
    Type: String
    AllowedValues: ["yes", "no"]
    Default: "yes"
    Description: Choose "no" if your account already trusts GitHub

Conditions:
  NewProvider: !Equals [!Ref CreateGitHubProvider, "yes"]

Resources:
  # ---------- Network: two public subnets ----------
  Vpc:
    Type: AWS::EC2::VPC
    Properties: { CidrBlock: 10.0.0.0/16, EnableDnsHostnames: true }
  Internet:
    Type: AWS::EC2::InternetGateway
  Attach:
    Type: AWS::EC2::VPCGatewayAttachment
    Properties: { VpcId: !Ref Vpc, InternetGatewayId: !Ref Internet }
  Routes:
    Type: AWS::EC2::RouteTable
    Properties: { VpcId: !Ref Vpc }
  Out:
    Type: AWS::EC2::Route
    DependsOn: Attach
    Properties:
      RouteTableId: !Ref Routes
      DestinationCidrBlock: 0.0.0.0/0
      GatewayId: !Ref Internet
  SubnetA:
    Type: AWS::EC2::Subnet
    Properties:
      VpcId: !Ref Vpc
      CidrBlock: 10.0.1.0/24
      AvailabilityZone: !Select [0, !GetAZs ""]
  SubnetB:
    Type: AWS::EC2::Subnet
    Properties:
      VpcId: !Ref Vpc
      CidrBlock: 10.0.2.0/24
      AvailabilityZone: !Select [1, !GetAZs ""]
  RouteA:
    Type: AWS::EC2::SubnetRouteTableAssociation
    Properties: { SubnetId: !Ref SubnetA, RouteTableId: !Ref Routes }
  RouteB:
    Type: AWS::EC2::SubnetRouteTableAssociation
    Properties: { SubnetId: !Ref SubnetB, RouteTableId: !Ref Routes }

  # ---------- Load balancer ----------
  BalancerGroup:
    Type: AWS::EC2::SecurityGroup
    Properties:
      GroupDescription: Everybody may open the website
      VpcId: !Ref Vpc
      SecurityGroupIngress:
        - { IpProtocol: tcp, FromPort: 80, ToPort: 80, CidrIp: 0.0.0.0/0 }
  AppGroup:
    Type: AWS::EC2::SecurityGroup
    Properties:
      GroupDescription: Only the load balancer may talk to the app
      VpcId: !Ref Vpc
      SecurityGroupIngress:
        - IpProtocol: tcp
          FromPort: 8080
          ToPort: 8080
          SourceSecurityGroupId: !Ref BalancerGroup
  Balancer:
    Type: AWS::ElasticLoadBalancingV2::LoadBalancer
    DependsOn: Out
    Properties:
      Subnets: [!Ref SubnetA, !Ref SubnetB]
      SecurityGroups: [!Ref BalancerGroup]
  Target:
    Type: AWS::ElasticLoadBalancingV2::TargetGroup
    Properties:
      VpcId: !Ref Vpc
      TargetType: ip
      Port: 8080
      Protocol: HTTP
      HealthCheckPath: /health
      HealthCheckIntervalSeconds: 10
      HealthyThresholdCount: 2
      TargetGroupAttributes:
        - { Key: deregistration_delay.timeout_seconds, Value: "30" }
  Listener:
    Type: AWS::ElasticLoadBalancingV2::Listener
    Properties:
      LoadBalancerArn: !Ref Balancer
      Port: 80
      Protocol: HTTP
      DefaultActions: [{ Type: forward, TargetGroupArn: !Ref Target }]

  # ---------- Container ----------
  Images:
    Type: AWS::ECR::Repository
    Properties:
      RepositoryName: pipeline-shop
      ImageTagMutability: IMMUTABLE
      EmptyOnDelete: true
      LifecyclePolicy:
        LifecyclePolicyText: >
          {"rules":[{"rulePriority":1,"action":{"type":"expire"},
          "selection":{"tagStatus":"any","countType":"imageCountMoreThan","countNumber":10}}]}
  Logs:
    Type: AWS::Logs::LogGroup
    Properties: { LogGroupName: /ecs/pipeline-shop, RetentionInDays: 14 }
  Cluster:
    Type: AWS::ECS::Cluster
    Properties: { ClusterName: pipeline-shop }
  ExecutionRole:
    Type: AWS::IAM::Role
    Properties:
      AssumeRolePolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal: { Service: ecs-tasks.amazonaws.com }
            Action: sts:AssumeRole
      ManagedPolicyArns:
        - arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy
  Task:
    Type: AWS::ECS::TaskDefinition
    Properties:
      Family: pipeline-shop
      RequiresCompatibilities: [FARGATE]
      NetworkMode: awsvpc
      Cpu: "256"
      Memory: "512"
      RuntimePlatform: { CpuArchitecture: ARM64, OperatingSystemFamily: LINUX }
      ExecutionRoleArn: !GetAtt ExecutionRole.Arn
      ContainerDefinitions:
        - Name: app
          Image: !Sub ${Images.RepositoryUri}:first
          PortMappings: [{ ContainerPort: 8080 }]
          LogConfiguration:
            LogDriver: awslogs
            Options:
              awslogs-group: !Ref Logs
              awslogs-region: !Ref AWS::Region
              awslogs-stream-prefix: app
  Service:
    Type: AWS::ECS::Service
    DependsOn: Listener
    Properties:
      ServiceName: pipeline-shop
      Cluster: !Ref Cluster
      TaskDefinition: !Ref Task
      LaunchType: FARGATE
      DesiredCount: 0
      HealthCheckGracePeriodSeconds: 30
      DeploymentConfiguration:
        MinimumHealthyPercent: 100
        MaximumPercent: 200
        DeploymentCircuitBreaker: { Enable: true, Rollback: true }
      NetworkConfiguration:
        AwsvpcConfiguration:
          Subnets: [!Ref SubnetA, !Ref SubnetB]
          SecurityGroups: [!Ref AppGroup]
          AssignPublicIp: ENABLED
      LoadBalancers:
        - { ContainerName: app, ContainerPort: 8080, TargetGroupArn: !Ref Target }

  # ---------- GitHub may deploy, but nothing else ----------
  GitHub:
    Type: AWS::IAM::OIDCProvider
    Condition: NewProvider
    Properties:
      Url: https://token.actions.githubusercontent.com
      ClientIdList: [sts.amazonaws.com]
  DeployRole:
    Type: AWS::IAM::Role
    Properties:
      RoleName: pipeline-shop-deploy
      AssumeRolePolicyDocument:
        Fn::Sub: |
          {
            "Version": "2012-10-17",
            "Statement": [{
              "Effect": "Allow",
              "Principal": { "Federated":
                "arn:aws:iam::${AWS::AccountId}:oidc-provider/token.actions.githubusercontent.com" },
              "Action": "sts:AssumeRoleWithWebIdentity",
              "Condition": { "StringEquals": {
                "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
                "token.actions.githubusercontent.com:sub": "repo:${Repo}:ref:refs/heads/main"
              } }
            }]
          }
      Policies:
        - PolicyName: deploy
          PolicyDocument:
            Version: "2012-10-17"
            Statement:
              - Effect: Allow
                Action:
                  - ecr:GetAuthorizationToken
                  - ecs:RegisterTaskDefinition
                  - ecs:DescribeTaskDefinition
                Resource: "*"
              - Effect: Allow
                Action:
                  - ecr:BatchCheckLayerAvailability
                  - ecr:BatchGetImage
                  - ecr:GetDownloadUrlForLayer
                  - ecr:InitiateLayerUpload
                  - ecr:UploadLayerPart
                  - ecr:CompleteLayerUpload
                  - ecr:PutImage
                Resource: !GetAtt Images.Arn
              - Effect: Allow
                Action: [ecs:UpdateService, ecs:DescribeServices]
                Resource: !Ref Service
              - Effect: Allow
                Action: iam:PassRole
                Resource: !GetAtt ExecutionRole.Arn
                Condition:
                  StringEquals: { "iam:PassedToService": ecs-tasks.amazonaws.com }

Outputs:
  Url: { Value: !Sub "http://${Balancer.DNSName}" }
  Role: { Value: !GetAtt DeployRole.Arn }
  Images: { Value: !GetAtt Images.RepositoryUri }
```

The service starts with `DesiredCount: 0`, because there is no image yet. The pipeline will change it to 1.

AWS must know **exactly** which repository may deploy: name and ID number. The GitHub CLI tells you both:

```bash
REPO=$(gh api repos/my-name/pipeline-shop \
  --jq '"\(.owner.login)@\(.owner.id)/\(.name)@\(.id)"')
echo $REPO

aws cloudformation deploy --stack-name pipeline-shop \
  --template-file infra/base.yaml \
  --capabilities CAPABILITY_NAMED_IAM \
  --parameter-overrides Repo=$REPO

aws cloudformation describe-stacks --stack-name pipeline-shop \
  --query 'Stacks[0].Outputs' --output table
```

> [!mistake] "EntityAlreadyExists" for the provider
> An AWS account can trust GitHub only one time. If you did this in [CI/CD](#/ch/cicd), add `CreateGitHubProvider=no`.

> [!mistake] "Not authorized to perform sts:AssumeRoleWithWebIdentity"
> The repository name in the role does not match. Repositories from before 15 July 2026 use the form without numbers: `Repo=my-name/pipeline-shop`.

## Step 3: the pipeline

In GitHub, open **Settings**, **Secrets and variables**, **Actions**, tab **Variables**. Create two variables: `DEPLOY_ROLE` and `IMAGES`, with the values from the outputs. They are not secrets.

```yaml file=pipeline-shop/.github/workflows/deploy.yml
name: deploy
on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: deploy-${{ github.ref }}

jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 24 }
      - run: npm test

  deploy:
    if: github.event_name == 'push'
    needs: test
    runs-on: ubuntu-24.04-arm
    timeout-minutes: 20
    permissions:
      contents: read
      id-token: write
    env:
      IMAGE: ${{ vars.IMAGES }}:${{ github.sha }}
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: ${{ vars.DEPLOY_ROLE }}
          aws-region: us-east-1
      - uses: aws-actions/amazon-ecr-login@v2
      - name: Build and push, if this commit is new
        run: |
          if docker manifest inspect "$IMAGE" > /dev/null 2>&1; then
            echo "The image exists already"
          else
            docker build --build-arg VERSION="${GITHUB_SHA::7}" -t "$IMAGE" .
            docker push "$IMAGE"
          fi
      - name: Take the running task definition
        run: |
          aws ecs describe-task-definition --task-definition pipeline-shop \
            --query taskDefinition > task.json
      - id: render
        uses: aws-actions/amazon-ecs-render-task-definition@v1
        with:
          task-definition: task.json
          container-name: app
          image: ${{ env.IMAGE }}
      - uses: aws-actions/amazon-ecs-deploy-task-definition@v2
        with:
          task-definition: ${{ steps.render.outputs.task-definition }}
          cluster: pipeline-shop
          service: pipeline-shop
          desired-count: 1
          wait-for-service-stability: true
```

Commit, push, and watch it in the tab **Actions**. The first run needs 5 to 8 minutes. Then:

```bash
curl http://pipeline-shop-1234.us-east-1.elb.amazonaws.com/
```

```output
{"hello":"from my pipeline","version":"3f9a1c2"}
```

## Step 4: a change without a pause

Open a second terminal, and ask the app all the time:

```bash
URL=http://pipeline-shop-1234.us-east-1.elb.amazonaws.com
while true; do curl -s -m 3 $URL/ || echo FAIL; sleep 1; done
```

Now change the text `from my pipeline`, commit and push. After some minutes, the answer changes. For a short time you see both versions. There is no `FAIL`.

## Step 5: break it, and watch it heal

**Test 1: a broken test.** Change `NO: 25` to `NO: 24`, on a new branch, with a pull request. The check is red. In **Settings, Rules, Rulesets**, make the check `test` required for `main`. Now nobody can merge it.

**Test 2: a broken start.** Add this line at the top of `server.js`:

```javascript
if (process.env.NODE_ENV === "production") throw new Error("boom");
```

The tests are green, because they do not run as production! Push it, and look at ECS:

```screen
path: Amazon Elastic Container Service > Clusters > pipeline-shop > Services > pipeline-shop
title: The circuit breaker in action
tabs: Health and metrics | Tasks {1} | Logs {2} | *Deployments {3} | Events {4}
alert: bad Deployment failed: tasks failed to start. Rollback to the last working deployment.
table: Deployment | Status | Task definition | Running
row: (bad) 7 | Rollback successful {5} | pipeline-shop:7 | 0
row: (ok) 6 | Active | pipeline-shop:6 | 1
bar: Service || Update service {6} | -Delete service
---
1. **Tasks.** Filter by **Stopped**, open a task, and read **Stopped reason**. It is the best clue.
2. **Logs.** Here you find `Error: boom`.
3. **Deployments.** Which version is active.
4. **Events.** ECS writes a diary: started, stopped, unhealthy.
5. [+] **Rollback.** ECS tried several times, gave up, and went back. Users saw nothing: the old version was running all the time.
6. **Update service.** Change the number of tasks or force a new deployment, by hand.
```

The pipeline is red, and that is right. Remove the line, and push again.

> [!tip] What you learn here
> Tests did not find the bug. The health check did. You need **both**. A good extra test: start the real container in the pipeline, and call `/health`, before you push the image.

## What does it cost?

| Part | Per hour | Per month |
|---|---|---|
| Load balancer | $0.0225 | $16.43 |
| 2 public IPv4 addresses of the load balancer | $0.0100 | $7.30 |
| Fargate 0.25 vCPU, 0.5 GB, Arm | $0.0099 | $7.21 |
| Public IPv4 address of the task | $0.0050 | $3.65 |

Together about 5 cents per hour, or **$35 a month**.

## Clean up

```bash
aws ecs update-service --cluster pipeline-shop --service pipeline-shop --desired-count 0
aws cloudformation delete-stack --stack-name pipeline-shop
aws cloudformation wait stack-delete-complete --stack-name pipeline-shop
```

`EmptyOnDelete` also removes the images. Task definitions cost nothing.

> [!exercise] Make it professional
> 1. Add a step that starts the container and calls `/health` before the push.
> 2. Scan the image with Trivy. See [Security in the pipeline](#/ch/devsecops).
> 3. Add a second environment, `test`, and an approval for production.
> 4. Add HTTPS with your own domain and ACM.
> 5. Write a README with the picture, and pin it on your GitHub profile.
>
> **Hints:** 1. `docker run -d -p 8080:8080`, then `curl --fail --retry 10 --retry-connrefused --retry-delay 1`. 2. `--exit-code 1 --severity CRITICAL --ignore-unfixed`. 3. A GitHub *environment* with "required reviewers". 4. The certificate must be in the same Region as the load balancer. Port 80 only sends people to 443.

## Summary

- One push, and everything else is automatic: test, image, deploy, check.
- GitHub gets a small role for one repository and one branch.
- The circuit breaker goes back when the new version does not start.
- Tests and health checks find different problems.

```quiz
Q: Where is the AWS key for GitHub stored?
A: Nowhere. GitHub proves its identity with OIDC and gets a role for a short time.
Q: The tests are green, but the new container does not start. What do users see?
A: The old version. ECS removes it only when the new one is healthy, and the circuit breaker rolls back.
Q: Why does the image have the commit ID as its tag?
A: You always know exactly which code runs, and a tag never changes its meaning.
```
