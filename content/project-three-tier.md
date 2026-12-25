# Project 3: A Web App in Three Layers

You build the classic design that many companies use: a load balancer, two servers in two zones, and a private database. You create it with one file, break a server on purpose, and see that the site stays online.

| | |
|---|---|
| **Time** | 60 to 90 minutes |
| **Cost** | About **8 cents per hour**. If you forget it: about **$60 a month**. |
| **You learn** | VPC, security groups, Auto Scaling, ALB, RDS, secrets, CloudFormation |

> [!warning] Delete it on the same day
> Set an alarm on your phone for 3 hours from now: "Delete the three-tier stack".

```arch
title: What you build
size: 6.4x4.6
node: u "Users" 0,1.45 users
group: "VPC 10.0.0.0/16" 1.2,0 5.2x4.5 vpc
group: "Zone A" 2.9,0.35 3.35x1.95 az
group: "Zone B" 2.9,2.4 3.35x1.95 az
node: l "Load balancer|1. port 80" 1.4,1.45 elb
node: s1 "Server|2. port 8080" 3.1,0.75 ec2
node: s2 "Server|2. port 8080" 3.1,2.8 ec2
node: d "PostgreSQL|3. private" 4.9,0.75 rds
edge: u > l
edge: l > s1
edge: l > s2
edge: s1 > d
edge: s2 > d rb
step: u > l | **Layer 1.** Visitors can reach only the load balancer.
step: l > s1 | **Layer 2.** It shares the visitors between two servers in two zones.
step: l > s2 | If one server dies, Auto Scaling starts a new one.
step: s1 > d | **Layer 3.** Only the servers may talk to the database.
```

## Think before you type

| Layer | Who can talk to it |
|---|---|
| Load balancer | Everyone, on port 80 |
| Servers | **Only** the load balancer, on port 8080 |
| Database | **Only** the servers, on port 5432 |

> [!cost] Why the servers are in a public subnet
> The usual design has servers in private subnets with a NAT gateway for $32.85 a month. For practice, we save this. The servers have a public IP to download software, but their security group lets in **only the load balancer**. For a real company, use private subnets.

## Step 1: the template

It is long, but you know all the parts. Save it as `app.yaml`.

```yaml file=app.yaml
AWSTemplateFormatVersion: "2010-09-09"
Description: Three layers - load balancer, servers, database

Parameters:
  Image:
    Type: AWS::SSM::Parameter::Value<AWS::EC2::Image::Id>
    Default: /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64

Resources:
  # ---------- Network ----------
  Vpc:
    Type: AWS::EC2::VPC
    Properties:
      CidrBlock: 10.0.0.0/16
      EnableDnsSupport: true
      EnableDnsHostnames: true
      Tags: [{ Key: Name, Value: three-tier }]

  Internet:
    Type: AWS::EC2::InternetGateway

  InternetAttach:
    Type: AWS::EC2::VPCGatewayAttachment
    Properties:
      VpcId: !Ref Vpc
      InternetGatewayId: !Ref Internet

  PublicA:
    Type: AWS::EC2::Subnet
    Properties:
      VpcId: !Ref Vpc
      CidrBlock: 10.0.0.0/24
      AvailabilityZone: !Select [0, !GetAZs ""]
      Tags: [{ Key: Name, Value: public-a }]

  PublicB:
    Type: AWS::EC2::Subnet
    Properties:
      VpcId: !Ref Vpc
      CidrBlock: 10.0.1.0/24
      AvailabilityZone: !Select [1, !GetAZs ""]
      Tags: [{ Key: Name, Value: public-b }]

  PrivateA:
    Type: AWS::EC2::Subnet
    Properties:
      VpcId: !Ref Vpc
      CidrBlock: 10.0.10.0/24
      AvailabilityZone: !Select [0, !GetAZs ""]
      Tags: [{ Key: Name, Value: private-a }]

  PrivateB:
    Type: AWS::EC2::Subnet
    Properties:
      VpcId: !Ref Vpc
      CidrBlock: 10.0.11.0/24
      AvailabilityZone: !Select [1, !GetAZs ""]
      Tags: [{ Key: Name, Value: private-b }]

  PublicRoutes:
    Type: AWS::EC2::RouteTable
    Properties:
      VpcId: !Ref Vpc

  ToInternet:
    Type: AWS::EC2::Route
    DependsOn: InternetAttach
    Properties:
      RouteTableId: !Ref PublicRoutes
      DestinationCidrBlock: 0.0.0.0/0
      GatewayId: !Ref Internet

  RoutesA:
    Type: AWS::EC2::SubnetRouteTableAssociation
    Properties: { SubnetId: !Ref PublicA, RouteTableId: !Ref PublicRoutes }

  RoutesB:
    Type: AWS::EC2::SubnetRouteTableAssociation
    Properties: { SubnetId: !Ref PublicB, RouteTableId: !Ref PublicRoutes }

  # ---------- Who can talk to whom ----------
  BalancerSG:
    Type: AWS::EC2::SecurityGroup
    Properties:
      GroupDescription: Load balancer - open to everyone
      VpcId: !Ref Vpc
      SecurityGroupIngress:
        - { IpProtocol: tcp, FromPort: 80, ToPort: 80, CidrIp: 0.0.0.0/0 }

  ServerSG:
    Type: AWS::EC2::SecurityGroup
    Properties:
      GroupDescription: Servers - only from the load balancer
      VpcId: !Ref Vpc
      SecurityGroupIngress:
        - IpProtocol: tcp
          FromPort: 8080
          ToPort: 8080
          SourceSecurityGroupId: !Ref BalancerSG

  DatabaseSG:
    Type: AWS::EC2::SecurityGroup
    Properties:
      GroupDescription: Database - only from the servers
      VpcId: !Ref Vpc
      SecurityGroupIngress:
        - IpProtocol: tcp
          FromPort: 5432
          ToPort: 5432
          SourceSecurityGroupId: !Ref ServerSG

  # ---------- Layer 1: load balancer ----------
  Balancer:
    Type: AWS::ElasticLoadBalancingV2::LoadBalancer
    DependsOn: ToInternet
    Properties:
      Subnets: [!Ref PublicA, !Ref PublicB]
      SecurityGroups: [!Ref BalancerSG]

  Listener:
    Type: AWS::ElasticLoadBalancingV2::Listener
    Properties:
      LoadBalancerArn: !Ref Balancer
      Port: 80
      Protocol: HTTP
      DefaultActions: [{ Type: forward, TargetGroupArn: !Ref Targets }]

  Targets:
    Type: AWS::ElasticLoadBalancingV2::TargetGroup
    Properties:
      VpcId: !Ref Vpc
      Port: 8080
      Protocol: HTTP
      HealthCheckPath: /health
      HealthCheckIntervalSeconds: 15
      HealthyThresholdCount: 2
      UnhealthyThresholdCount: 2
      TargetGroupAttributes:
        - { Key: deregistration_delay.timeout_seconds, Value: "30" }

  # ---------- Layer 2: servers ----------
  ServerRole:
    Type: AWS::IAM::Role
    Properties:
      AssumeRolePolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal: { Service: ec2.amazonaws.com }
            Action: sts:AssumeRole
      ManagedPolicyArns:
        - arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore
      Policies:
        - PolicyName: read-database-password
          PolicyDocument:
            Version: "2012-10-17"
            Statement:
              - Effect: Allow
                Action: secretsmanager:GetSecretValue
                Resource: !GetAtt Database.MasterUserSecret.SecretArn

  ServerProfile:
    Type: AWS::IAM::InstanceProfile
    Properties:
      Roles: [!Ref ServerRole]

  ServerTemplate:
    Type: AWS::EC2::LaunchTemplate
    Properties:
      LaunchTemplateData:
        ImageId: !Ref Image
        InstanceType: t4g.micro
        IamInstanceProfile: { Arn: !GetAtt ServerProfile.Arn }
        MetadataOptions: { HttpTokens: required }
        NetworkInterfaces:
          - DeviceIndex: 0
            AssociatePublicIpAddress: true
            Groups: [!Ref ServerSG]
        TagSpecifications:
          - ResourceType: instance
            Tags: [{ Key: Name, Value: three-tier-server }]
        UserData:
          Fn::Base64: !Sub |
            #!/bin/bash
            set -e
            dnf install -y python3.11 python3.11-pip
            mkdir -p /opt/app
            python3.11 -m venv /opt/app/venv
            /opt/app/venv/bin/pip install boto3 "psycopg[binary]"
            cat > /opt/app/app.py <<'PYTHON'
            import json, os, urllib.request
            from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
            import boto3, psycopg

            def metadata(path):
                base = "http://169.254.169.254/latest/"
                ask = urllib.request.Request(base + "api/token", method="PUT",
                    headers={"X-aws-ec2-metadata-token-ttl-seconds": "60"})
                token = urllib.request.urlopen(ask, timeout=2).read().decode()
                get = urllib.request.Request(base + "meta-data/" + path,
                    headers={"X-aws-ec2-metadata-token": token})
                return urllib.request.urlopen(get, timeout=2).read().decode()

            def count_visit():
                secret = json.loads(boto3.client("secretsmanager").get_secret_value(
                    SecretId=os.environ["DB_SECRET"])["SecretString"])
                with psycopg.connect(host=os.environ["DB_HOST"], dbname="shop",
                        user=secret["username"], password=secret["password"],
                        sslmode="require", connect_timeout=5) as db:
                    db.execute("CREATE TABLE IF NOT EXISTS visits (id bigserial PRIMARY KEY, seen timestamptz DEFAULT now())")
                    db.execute("INSERT INTO visits DEFAULT VALUES")
                    return db.execute("SELECT count(*) FROM visits").fetchone()[0]

            class Page(BaseHTTPRequestHandler):
                def do_GET(self):
                    status = 200
                    if self.path == "/health":
                        text = "ok"
                    elif self.path == "/":
                        try:
                            text = f"Server {SERVER} in zone {ZONE}\nVisits: {count_visit()}\n"
                        except Exception as error:
                            print("database problem:", error, flush=True)
                            status, text = 503, "The database is not ready. Try again soon.\n"
                    else:
                        status, text = 404, "Not found\n"
                    body = text.encode()
                    self.send_response(status)
                    self.send_header("content-type", "text/plain; charset=utf-8")
                    self.send_header("content-length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)

            SERVER = metadata("instance-id")
            ZONE = metadata("placement/availability-zone")
            ThreadingHTTPServer(("", 8080), Page).serve_forever()
            PYTHON
            cat > /etc/systemd/system/app.service <<UNIT
            [Unit]
            After=network-online.target
            Wants=network-online.target
            [Service]
            DynamicUser=yes
            Environment=AWS_DEFAULT_REGION=${AWS::Region}
            Environment=DB_HOST=${Database.Endpoint.Address}
            Environment=DB_SECRET=${Database.MasterUserSecret.SecretArn}
            ExecStart=/opt/app/venv/bin/python /opt/app/app.py
            Restart=always
            [Install]
            WantedBy=multi-user.target
            UNIT
            systemctl daemon-reload
            systemctl enable --now app

  Servers:
    Type: AWS::AutoScaling::AutoScalingGroup
    DependsOn: [Listener, ToInternet]
    Properties:
      MinSize: "2"
      DesiredCapacity: "2"
      MaxSize: "4"
      VPCZoneIdentifier: [!Ref PublicA, !Ref PublicB]
      TargetGroupARNs: [!Ref Targets]
      HealthCheckType: ELB
      HealthCheckGracePeriod: 300
      LaunchTemplate:
        LaunchTemplateId: !Ref ServerTemplate
        Version: !GetAtt ServerTemplate.LatestVersionNumber

  KeepCpuAtHalf:
    Type: AWS::AutoScaling::ScalingPolicy
    Properties:
      AutoScalingGroupName: !Ref Servers
      PolicyType: TargetTrackingScaling
      TargetTrackingConfiguration:
        TargetValue: 50
        PredefinedMetricSpecification:
          PredefinedMetricType: ASGAverageCPUUtilization

  # ---------- Layer 3: database ----------
  DatabaseSubnets:
    Type: AWS::RDS::DBSubnetGroup
    Properties:
      DBSubnetGroupDescription: Private subnets for the database
      SubnetIds: [!Ref PrivateA, !Ref PrivateB]

  Database:
    Type: AWS::RDS::DBInstance
    DeletionPolicy: Delete          # practice only! For real data: Snapshot
    UpdateReplacePolicy: Snapshot
    Properties:
      Engine: postgres              # AWS chooses the current default version
      DBInstanceClass: db.t4g.micro
      AllocatedStorage: "20"
      StorageType: gp3
      StorageEncrypted: true
      DBName: shop
      MasterUsername: shopadmin
      ManageMasterUserPassword: true
      PubliclyAccessible: false
      MultiAZ: false                # for real use: true
      BackupRetentionPeriod: 1
      DBSubnetGroupName: !Ref DatabaseSubnets
      VPCSecurityGroups: [!Ref DatabaseSG]

Outputs:
  Address:
    Value: !Sub "http://${Balancer.DNSName}"
  ServerGroup:
    Value: !Ref Servers
```

Good things to notice:

- **No password** is in the file. RDS creates one and keeps it in Secrets Manager. The servers read it with their role.
- **No SSH** port. You can log in with Session Manager.
- The security groups point to **each other**, not to IP addresses.
- The server page `/health` does not ask the database. If the database has a problem, we do not want Auto Scaling to kill all servers.

## Step 2: create it

```bash
aws cloudformation deploy --template-file app.yaml --stack-name three-tier \
  --capabilities CAPABILITY_IAM
```

This takes 10 to 15 minutes. The database is the slow part. Then wait 3 more minutes, because the servers must install the app.

```bash
URL=$(aws cloudformation describe-stacks --stack-name three-tier \
  --query "Stacks[0].Outputs[?OutputKey=='Address'].OutputValue" --output text)
curl "$URL"
```

```output
Server i-0aaa1111 in zone us-east-1a
Visits: 1
```

Repeat it a few times. The **server changes**, but the number **always goes up**. Two servers, one database.

## Step 3: break it

This is the best part. In one terminal, watch the site:

```bash
while true; do curl -s -m 3 "$URL" | head -1; sleep 2; done
```

In a second terminal, kill one server:

```bash
aws ec2 terminate-instances --instance-ids i-0aaa1111
```

What do you see? Perhaps one or two failed answers. Then **only the other server** answers. After about 3 to 5 minutes, a **new** server with a new ID appears. You did nothing.

> [!key] This is the reason for three layers
> No server is special. Any of them can die, and the site lives.

## Step 4: look inside

- **EC2**, then **Target Groups:** which servers are healthy?
- **EC2**, then **Auto Scaling Groups**, then **Activity:** why did it start a new server?
- **Secrets Manager:** the password that RDS created.
- Log in to a server without SSH, and read the log of the app:

```bash
aws ssm start-session --target i-0bbb2222
sudo journalctl -u app -n 50
```

## If something does not work

| You see | Look at |
|---|---|
| `503 Service Temporarily Unavailable` | No healthy servers yet. Wait 3 minutes. |
| `502 Bad Gateway` | The app is not running. Read `/var/log/cloud-init-output.log` on the server. |
| "The database is not ready" | Database security group, or it is still starting |
| The stack fails | The **first** `FAILED` event in the CloudFormation console |

## What does it cost?

| Part | Per hour | Per month if you forget it |
|---|---|---|
| Load balancer | $0.0225 | $16.43 |
| 4 public IPs (2 load balancer, 2 servers) | $0.0200 | $14.60 |
| 2 servers `t4g.micro` | $0.0168 | $12.26 |
| Database `db.t4g.micro` | $0.0160 | $11.68 |
| Disks, 16 GB, and 20 GB for the database | $0.0049 | $3.58 |
| Secret | $0.0005 | $0.40 |
| **Total** | **about $0.08** | **about $59** |

## From practice to real

| Change | Why |
|---|---|
| HTTPS with a free ACM certificate | Safety |
| Servers in private subnets | A second wall |
| `MultiAZ: true`, 7 or more days of backups | The database can survive a zone failure |
| `DeletionPolicy: Snapshot` and deletion protection | Nobody deletes data by accident |
| CloudFront and WAF in front | Faster, cheaper, safer |
| An image with the app already inside | New servers are ready in one minute |
| Alarms | You hear about problems first |
| A normal database user | The app should not use the admin user |

## Clean up

```bash
aws cloudformation delete-stack --stack-name three-tier
aws cloudformation wait stack-delete-complete --stack-name three-tier
```

This takes about 10 minutes. Check that nothing is left:

```bash
aws ec2 describe-instances --filters Name=instance-state-name,Values=running \
  --query "Reservations[].Instances[].InstanceId"
aws rds describe-db-instances --query "DBInstances[].DBInstanceIdentifier"
```

> [!exercise] Break it more
> 1. Terminate **both** servers at the same moment. How long is the site down?
> 2. Force a failover of the database: `aws rds reboot-db-instance --db-instance-identifier NAME --force-failover`. What do you need first?
> 3. Produce load with `hey` or `k6` until a third server appears. How long does it take?
> 4. Calculate the monthly price of your stack, and check it with the bill of tomorrow.
>
> **Answers:** 1. About 3 to 5 minutes: the group must see it, start new servers, install the program, and pass the health check. A ready AMI makes it faster. 2. Multi-AZ must be on. The break takes 60 to 120 seconds, and your app must open its connections again by itself. 3. Usually 4 to 6 minutes. So Auto Scaling does not help against a very sudden wave. Keep some reserve. 4. Count the load balancer, the servers, disks, public addresses and the database.

## Summary

- Three layers: load balancer, servers, database. Each talks only to its neighbor.
- Auto Scaling replaces dead servers by itself.
- RDS and Secrets Manager look after the password.
- One command creates it, and one command deletes it.

```quiz
Q: Why does the visit counter keep going up when a different server answers?
A: The number is in the shared database, not on the servers.
Q: Why does the health page not check the database?
A: If the database has a problem, all servers would look sick, and Auto Scaling would replace them for no reason.
Q: Can someone on the internet connect directly to port 8080 of a server?
A: No. The security group allows only the load balancer.
```
