# The AWS Map: The 25 Services That Matter

AWS has more than 200 services. A normal company uses 15 to 30 of them. This chapter shows the ones you will meet in almost every job, and how they fit together.

## The map

```arch
title: A complete modern app on AWS, on one page
size: 6x5.3
group: "AWS Cloud" 1.15,0 4.85x5.3 cloud
group: "Your VPC" 1.4,1.25 3.2x2.7 vpc
node: u "Users" 0,0.35 users
node: dns "Route 53|name" 1.45,0.2 route53
node: cf "CloudFront|copies near users" 2.6,0.2 cloudfront
node: s3 "S3|files" 4.75,0.2 s3
node: alb "Load balancer" 1.5,1.7 elb
node: ecs "ECS or EC2|your app" 3.05,1.7 ecs
node: rds "RDS|database" 1.5,2.85 rds
node: ec "ElastiCache|fast memory" 3.05,2.85 elasticache
node: sqs "SQS|work for later" 4.75,1.55 sqs
node: l "Lambda|small jobs" 4.75,2.85 lambda
node: iam "IAM|permissions" 0,1.7 iam
node: cw "CloudWatch|logs, alarms" 0,2.85 cloudwatch
node: cfn "CloudFormation|setup as code" 1.5,4.15 cloudformation
node: bud "Budgets|cost alerts" 3.05,4.15 budgets
node: kms "Secrets Manager|passwords" 4.75,4.15 secrets
edge: u > dns [rl]
edge: dns > cf
edge: cf > s3
edge: cf > alb bt
edge: alb > ecs
edge: ecs > rds bt
edge: ecs > ec
edge: ecs > sqs
edge: sqs > l
step: u > dns | A visitor types your address. **Route 53** knows where it goes.
step: dns > cf | **CloudFront** answers from a place near the visitor.
step: cf > s3 | Pictures, styles and scripts come from **S3**.
step: cf > alb | Everything else goes to the **load balancer** in your network.
step: alb > ecs | It chooses one healthy copy of your app, which runs on **ECS**, EC2 or Lambda.
step: ecs > rds | The app reads and writes the **database**.
step: ecs > ec | Things that many people ask for come from **fast memory**.
step: ecs > sqs | Slow work, such as an email, goes into a **queue**.
step: sqs > l | A **Lambda** function takes it from the queue and does it.
```

The five boxes around the app work for everything: **IAM** (permissions), **CloudWatch** (watching), **CloudFormation** (building), **Budgets** (money) and **Secrets Manager** (passwords).

## Learn them in this order

| Step | Services | Why now | Chapter |
|---|---|---|---|
| 1 | **IAM**, **Budgets** | Safety and money first | [IAM](#/ch/iam-basics), [Budgets](#/ch/budgets-alerts) |
| 2 | **S3** | Easy, useful and almost free | [S3](#/ch/s3-basics) |
| 3 | **EC2**, **EBS** | You see what a server is | [EC2](#/ch/ec2-basics) |
| 4 | **VPC**, security groups | You understand why things can or cannot connect | [VPC](#/ch/vpc) |
| 5 | **RDS**, **DynamoDB** | Every app needs data | [Databases](#/ch/db-choose) |
| 6 | **Lambda**, **API Gateway** | Build an API without servers | [Lambda](#/ch/lambda) |
| 7 | **CloudWatch** | See what happens inside | [CloudWatch](#/ch/cloudwatch) |
| 8 | **ELB**, **Auto Scaling** | More users | [Load balancers](#/ch/load-balancers) |
| 9 | **Route 53**, **CloudFront**, **ACM** | A real address with HTTPS | [CloudFront](#/ch/cloudfront) |
| 10 | **SQS**, **SNS**, **EventBridge** | Parts that do not wait for each other | [SQS](#/ch/sqs) |
| 11 | **ECR**, **ECS** | Containers | [ECS](#/ch/ecs-fargate) |
| 12 | **CloudFormation** or Terraform | Everything as code | [Terraform](#/ch/terraform-start) |

After step 7 you can build real things. After step 12 you know enough for a junior cloud job.

## Where does each service live?

Beginners often ask: "Do I put Lambda in my VPC?" This table helps.

| Place | Services | What it means |
|---|---|---|
| **Global** | IAM, Route 53, CloudFront, Organizations | You see the same thing in every Region |
| **In a Region, outside your VPC** | S3, DynamoDB, SQS, SNS, Lambda (normally), CloudWatch | You reach them through the AWS API. No subnet needed. |
| **Inside your VPC** | EC2, RDS, ElastiCache, load balancers, ECS tasks | They have a private IP address, a subnet and a security group |

> [!key] Two kinds of doors
> Things **inside** the VPC are protected by the **network** (security groups) **and** by IAM. Things **outside** it are protected mostly by **IAM**. That is why IAM is so important in the cloud.

## Which ones cost money while you sleep?

```arch
title: Turn these off after practice (red), and relax about these (green)
size: 6x2.3
group: "You pay every hour, also when nobody uses them" 0,0 6x1.15 sg
group: "You pay for use. No use means almost no cost." 0,1.17 6x1.13 soft
node: a "EC2" 0,0.12 ec2
node: b "RDS" 1,0.12 rds
node: c "Load balancer" 2,0.12 elb
node: d "NAT gateway" 3,0.12 r_nat
node: e "EKS" 4,0.12 eks
node: f "ElastiCache" 5,0.12 elasticache
node: g "S3" 0,1.29 s3
node: h "Lambda" 1,1.29 lambda
node: i "DynamoDB" 2,1.29 dynamodb
node: j "SQS" 3,1.29 sqs
node: k "SNS" 4,1.29 sns
node: l "API Gateway" 5,1.29 apigateway
```

DynamoDB is green when you use **on-demand** mode. S3 costs for the files that you store, so a few files cost almost nothing.

## What can you ignore for now?

You will see names like Outposts, Ground Station, Braket (quantum computers), RoboMaker or Managed Blockchain. Most engineers never touch them. If a job needs one, you will learn it in a week, because you know the basics.

> [!exercise] Draw your own map
> Think of an app that you use every day, for example a food delivery app. Draw boxes for: login, list of restaurants, photos, orders, message to the driver, payment. Write one AWS service next to each box.
>
> **One possible answer:** Cognito, DynamoDB, S3 with CloudFront, RDS, SQS and SNS, Lambda that calls a payment company.

## Summary

- 25 services are enough for most jobs. Learn them in the order of the table.
- Some services are global, some live in a Region, and some live inside your VPC.
- Servers, databases, load balancers and NAT gateways cost money every hour.
- S3, Lambda, DynamoDB, SQS and SNS cost almost nothing when you do not use them.

```quiz
Q: Which services should you learn first, before you create anything big?
A: IAM and Budgets: safety and money.
Q: Does S3 live inside your VPC?
A: No. It is a Region service that you reach through the AWS API.
Q: You finished practicing with an RDS database and a Lambda function. Which one must you delete today?
A: The RDS database. It costs money every hour. Lambda costs only when it runs.
```
