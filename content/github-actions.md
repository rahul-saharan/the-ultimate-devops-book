# GitHub Actions: A Pipeline From Zero

In [CI/CD](#/ch/cicd) you learned the idea and a safe way to log in to AWS. Now you build a real pipeline: test, build an image, scan it, deploy to test, wait for a click, deploy to production.

## The parts

| Word | Meaning |
|---|---|
| **Workflow** | One file in `.github/workflows/` |
| **Event** | What starts it: a push, a pull request, a time, a button |
| **Job** | A group of steps on **one** fresh machine |
| **Step** | One command, or one ready action |
| **Runner** | The machine that does the work |
| **Action** | A ready step from others: `actions/checkout@v7` |

```arch
title: One workflow, five jobs
size: 6x2.9
node: t "test|code and types" 0,0.75 check:teal
node: s "scan|secrets, libraries" 1.45,0 shield:red
node: b "build|image to ECR" 1.45,1.6 package:purple
node: d1 "deploy-test" 3.1,0.75 cloud:blue
node: a "You click|approve" 4.75,0 user:orange
node: d2 "deploy-prod" 4.75,1.6 cloud:green
edge: t > s
edge: t > b
edge: s > d1
edge: b > d1
edge: d1 > a
edge: a > d2
step: t > s | Jobs run **at the same time** unless you write `needs`. Tests come first, because they are fast.
step: t > b | The image is built one time. The same image goes to test and to production.
step: b > d1 | The test environment gets the new version automatically.
step: d1 > a | GitHub waits. You look at the test site, and click **Approve**.
step: a > d2 | The same image goes to production.
```

> [!mistake] "But the file was there in the last job!"
> Each job gets a **new, empty machine**. Files do not move between jobs. Use an artifact, a cache or a registry.

## Step 1: test every pull request

```yaml file=.github/workflows/ci.yml
name: ci
on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    strategy:
      matrix:
        node: [22, 24]
    services:
      redis:
        image: redis:8
        ports: ["6379:6379"]
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: ${{ matrix.node }}
          cache: npm
      - run: npm ci
      - run: npm test
        env:
          REDIS_URL: redis://localhost:6379
```

| Line | Why it is good |
|---|---|
| `permissions: contents: read` | The pipeline may only read. Always start small. |
| `concurrency` | A new push stops the old run. Saves minutes. |
| `timeout-minutes` | Without it, a test that hangs runs for 6 hours, and you pay |
| `matrix` | The same tests with two versions of Node |
| `services` | A real Redis next to your tests |
| `cache: npm` | The second run is much faster |

## Step 2: build and deploy

```yaml file=.github/workflows/deploy.yml
name: deploy
on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  id-token: write

concurrency: deploy

env:
  AWS_REGION: us-east-1
  REPOSITORY: 111122223333.dkr.ecr.us-east-1.amazonaws.com/shop-api

jobs:
  build:
    runs-on: ubuntu-24.04-arm
    timeout-minutes: 15
    outputs:
      image: ${{ steps.push.outputs.image }}
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: arn:aws:iam::111122223333:role/github-build
          aws-region: ${{ env.AWS_REGION }}
      - uses: aws-actions/amazon-ecr-login@v2
      - uses: docker/setup-buildx-action@v4
      - id: meta
        run: echo "tag=git-${GITHUB_SHA::12}" >> "$GITHUB_OUTPUT"
      - uses: docker/build-push-action@v7
        with:
          push: true
          tags: ${{ env.REPOSITORY }}:${{ steps.meta.outputs.tag }}
          cache-from: type=gha
          cache-to: type=gha,mode=max
      - id: push
        run: echo "image=${REPOSITORY}:${{ steps.meta.outputs.tag }}" >> "$GITHUB_OUTPUT"

  deploy-test:
    needs: build
    uses: ./.github/workflows/deploy-ecs.yml
    with:
      environment: test
      image: ${{ needs.build.outputs.image }}

  deploy-prod:
    needs: [build, deploy-test]
    uses: ./.github/workflows/deploy-ecs.yml
    with:
      environment: production
      image: ${{ needs.build.outputs.image }}
```

The deploy is the same for test and production. So it is in its own file, a **reusable workflow**:

```yaml file=.github/workflows/deploy-ecs.yml
name: deploy-ecs
on:
  workflow_call:
    inputs:
      environment: { type: string, required: true }
      image: { type: string, required: true }

permissions:
  contents: read
  id-token: write

jobs:
  deploy:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    environment:
      name: ${{ inputs.environment }}
      url: ${{ vars.APP_URL }}
    steps:
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: ${{ vars.DEPLOY_ROLE }}
          aws-region: us-east-1
      - name: Take the running task definition
        run: |
          aws ecs describe-task-definition --task-definition shop-api \
            --query taskDefinition > task.json
      - id: render
        uses: aws-actions/amazon-ecs-render-task-definition@v1
        with:
          task-definition: task.json
          container-name: api
          image: ${{ inputs.image }}
      - uses: aws-actions/amazon-ecs-deploy-task-definition@v2
        with:
          task-definition: ${{ steps.render.outputs.task-definition }}
          service: shop-api
          cluster: ${{ vars.CLUSTER }}
          wait-for-service-stability: true
      - name: Does it answer?
        run: curl -fsS --retry 5 --retry-delay 5 "$APP_URL/health"
        env:
          APP_URL: ${{ vars.APP_URL }}
```

`wait-for-service-stability` waits until the new containers are healthy. Without it, the pipeline is green although the new version does not start.

## Step 3: environments and approval

```screen
cloud: github
path: my-name > shop-api > Settings > Environments > production
title: Protect production
menu: General | Rules | Actions | *Environments | Secrets and variables
bar: Environments / Configure production
panel: Deployment protection rules
check: *Required reviewers {1}
input: Add up to 6 people or teams = rina, omar
check: *Prevent self-review {2} | Wait timer {3}
panel: Deployment branches and tags
select: Limit which branches can deploy = Selected branches: main {4}
panel: Environment secrets {5}
table: Name | Updated
row: PAYMENT_KEY | 2 days ago
panel: Environment variables {6}
table: Name | Value
row: DEPLOY_ROLE | arn:aws:iam::111122223333:role/deploy-prod
row: CLUSTER | shop-prod
row: APP_URL | https://shop.example.com
---
1. [+] **Required reviewers.** The job waits until one of these people clicks **Approve**. In private repositories, this needs a paid plan.
2. [+] **Prevent self-review.** The person who started the deploy cannot approve it.
3. **Wait timer.** Wait some minutes before the deploy starts.
4. [!] **Branches.** Only `main` may deploy. Without this, any branch can go to production.
5. [!] **Secrets.** Only jobs with this environment can read them. GitHub hides them in the logs.
6. **Variables.** Normal settings, visible to everybody in the repository. This is how the same workflow works for test and production.
```

> [!warning] The role must check the environment too
> When a job uses an environment, the identity that GitHub sends to AWS changes to `repo:my-name@123456/shop-api@456789:environment:production`. Write exactly this in the trust policy of the production role. The numbers are IDs. [CI/CD](#/ch/cicd) shows how to find yours. Then no other branch or workflow can use it.

## Look at a run

```screen
cloud: github
path: my-name > shop-api > Actions > deploy #128
title: A run that failed
bar: Fix tax for Norway #128 || Re-run failed jobs {1} | Cancel workflow
menu: Summary {2} | build | deploy-test | *deploy-prod
table: Step | Time
row: (ok) Configure AWS credentials | 2 s
row: (ok) Take the running task definition | 3 s
row: *(bad) Deploy to ECS {3} | 4 m 10 s
area: Log {4} = Error: Resource is not in the state servicesStable\ntask stopped: Essential container exited (1)
---
1. **Re-run failed jobs.** Starts only the jobs that failed. Good when the internet had a problem. Do not press it five times and hope.
2. **Summary.** The picture of all jobs, and files to download.
3. **The red step.** Click it. The error is almost always near the end.
4. [!] **Read the first real error**, not the last line. Here the container stopped with code 1. The next place to look is the log of the task in CloudWatch.
```

## Safe pipelines

A pipeline can deploy to production. So it is a goal for attackers. In March 2025 and again in March 2026, popular actions were changed by attackers, and they stole secrets from thousands of pipelines.

- [ ] `permissions` as small as possible, in every file
- [ ] OIDC and roles, no AWS keys
- [ ] Actions from others with the full commit ID, not a tag: `uses: owner/action@<40 letters> # v2.1.0`. A tag can be moved, a commit ID cannot. **Dependabot** updates it for you.
- [ ] Never put text from a pull request into a command:

```yaml
# Wrong: the title can contain a command
- run: echo "${{ github.event.pull_request.title }}"

# Right: it is only a value
- run: echo "$TITLE"
  env:
    TITLE: ${{ github.event.pull_request.title }}
```

- [ ] Be very careful with `pull_request_target`. It gives secrets to code from strangers.

> [!note] Why this book writes tags
> The examples use short tags such as `@v7`, so that you can read them. In real projects, use the full commit ID for all actions that are not from GitHub or AWS themselves, and better for all.

## Make it fast

| Slow because | Do this |
|---|---|
| Libraries are downloaded each time | `cache: npm`, `cache: pip` |
| Docker builds everything again | `cache-from: type=gha`, and a good layer order |
| Jobs wait for each other | Remove `needs` where it is not necessary |
| Tests run one after the other | Split them with a matrix |
| Arm images built on an Intel machine | `runs-on: ubuntu-24.04-arm` |

A pipeline under ten minutes is used with joy. A pipeline of 40 minutes makes people skip it.

## What does it cost?

| | Price |
|---|---|
| Public repositories, normal runners | Free |
| Private repositories | Some free minutes each month (2,000 on the free plan), then |
| Linux, 2 CPUs | $0.006 per minute |
| Linux Arm, 2 CPUs | $0.005 per minute |
| Windows | $0.010 per minute |

> [!cost] Example
> 20 deploys a day × 8 minutes × 22 days = 3,520 minutes. With 2,000 free, you pay 1,520 × $0.006 = **$9 a month**.

> [!exercise] Your first green check
> 1. Put the `shop-api` from [the Docker chapter](#/ch/docker-deep) on GitHub. Add a small test file `server.test.js`.
> 2. Add `ci.yml`, and open a pull request.
> 3. Break a test on purpose. See the red cross.
> 4. Protect `main`, so nobody can merge with a red cross.
>
> **What you should see:** In step 3, the pull request shows "Some checks were not successful". But the merge button still works! Only after step 4 is it blocked. A test that nobody must respect is only a decoration. In the rule for `main`, choose the check by its exact name.

## Summary

- Jobs get empty machines and run at the same time, unless you write `needs`.
- Build one image, and move the same image through all environments.
- Environments give you approval, secrets and variables for each stage.
- Small permissions, OIDC, fixed commit IDs, no foreign text in commands.
- Wait until the service is healthy, then test it.

```quiz
Q: A file from the job "build" is missing in the job "deploy". Why?
A: Each job runs on a new machine. Pass files with artifacts or a registry.
Q: Why do we build the image only once?
A: So that production gets exactly the same thing that was tested.
Q: How do you make a person approve a production deploy?
A: Use an environment with required reviewers.
Q: Why is owner/action@v2 riskier than a commit ID?
A: The tag can be moved to other code. A commit ID cannot change.
```
