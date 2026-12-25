# Same Service, Three Names

Someone says: "We use Blob Storage and Entra ID." You know only AWS. Use this chapter as a **dictionary**.

> [!tip] How to use this page
> Do not learn it by heart. Search in it when you see an unknown name. Similar does not mean identical: read the notes before you move a real app.

## The most important twelve

| What it does | AWS | Azure | Google Cloud |
|---|---|---|---|
| Virtual servers | **EC2** | Virtual Machines | Compute Engine |
| Run code without servers | **Lambda** | Functions | Cloud Run functions |
| Run containers, simple | **ECS with Fargate** | Container Apps | Cloud Run |
| Kubernetes | **EKS** | AKS | GKE |
| Files and pictures | **S3** | Blob Storage | Cloud Storage |
| SQL database | **RDS**, Aurora | Azure SQL Database, Database for PostgreSQL / MySQL | Cloud SQL, AlloyDB |
| NoSQL database | **DynamoDB** | Cosmos DB | Firestore, Bigtable |
| Private network | **VPC** | Virtual Network (VNet) | VPC |
| Users and permissions | **IAM** | Microsoft Entra ID, and Azure RBAC | Cloud IAM |
| Queues | **SQS** | Queue Storage, Service Bus | Pub/Sub, Cloud Tasks |
| Metrics, logs, alarms | **CloudWatch** | Azure Monitor | Cloud Monitoring, Cloud Logging |
| Setup as code | **CloudFormation**, CDK | Bicep, ARM templates | Infrastructure Manager |

## Compute

| What it does | AWS | Azure | Google Cloud |
|---|---|---|---|
| Add and remove servers | Auto Scaling groups | Virtual Machine Scale Sets | Managed instance groups |
| Simple app hosting | Elastic Beanstalk, Lightsail | App Service | App Engine, Cloud Run |
| Store container images | ECR | Container Registry | Artifact Registry |
| Many calculation jobs | Batch | Batch | Batch |
| Cheap servers that can be taken away | Spot Instances | Spot Virtual Machines | Spot VMs |

## Storage

| What it does | AWS | Azure | Google Cloud |
|---|---|---|---|
| Disk for one server | EBS | Managed Disks | Persistent Disk, Hyperdisk |
| Shared folder | EFS, FSx | Azure Files | Filestore |
| Cheap archive | S3 Glacier classes | Archive tier | Archive class |
| Central backups | AWS Backup | Azure Backup | Backup and DR Service |

## Networking

| What it does | AWS | Azure | Google Cloud |
|---|---|---|---|
| Firewall around a server | Security groups | Network security groups (NSG) | VPC firewall rules |
| Share traffic (web) | Application Load Balancer | Application Gateway | Application Load Balancer |
| Copies near users (CDN) | CloudFront | Front Door | Cloud CDN |
| Domain names | Route 53 | Azure DNS | Cloud DNS |
| Private way out to the internet | NAT gateway | NAT Gateway | Cloud NAT |
| Private cable to your office | Direct Connect | ExpressRoute | Cloud Interconnect |
| Protect a website | WAF, Shield | Web Application Firewall, DDoS Protection | Cloud Armor |

## Databases and data

| What it does | AWS | Azure | Google Cloud |
|---|---|---|---|
| Fast memory (cache) | ElastiCache | Azure Managed Redis | Memorystore |
| Data warehouse | Redshift | Synapse Analytics, Microsoft Fabric | BigQuery |
| SQL on files | Athena | Fabric | BigQuery |
| Data streams | Kinesis | Event Hubs | Pub/Sub |
| Charts for people | QuickSight | Power BI | Looker |

## Messages and apps

| What it does | AWS | Azure | Google Cloud |
|---|---|---|---|
| Tell many listeners | SNS, EventBridge | Event Grid, Service Bus topics | Pub/Sub, Eventarc |
| Many steps in order | Step Functions | Logic Apps, Durable Functions | Workflows |
| API door | API Gateway | API Management | API Gateway |
| Jobs at a fixed time | EventBridge Scheduler | Logic Apps, Functions timer | Cloud Scheduler |
| Login for app users | Cognito | Entra External ID | Identity Platform |

## Security

| What it does | AWS | Azure | Google Cloud |
|---|---|---|---|
| Passwords and keys | Secrets Manager, KMS | Key Vault | Secret Manager, Cloud KMS |
| Who did what | CloudTrail | Activity log | Cloud Audit Logs |
| Find attacks | GuardDuty, Security Hub | Defender for Cloud | Security Command Center |
| Rules for all accounts | Organizations (SCP) | Azure Policy, management groups | Organization Policy |

## Automation, money and AI

| What it does | AWS | Azure | Google Cloud |
|---|---|---|---|
| Build and deploy | CodeBuild, CodePipeline | Azure DevOps, GitHub Actions | Cloud Build, Cloud Deploy |
| Commands in the browser | CloudShell | Cloud Shell | Cloud Shell |
| See and limit costs | Cost Explorer, Budgets | Cost Management | Cloud Billing, budgets |
| Pay less for a promise | Savings Plans | Savings plans, reservations | Committed use discounts |
| Use AI models | Bedrock | Microsoft Foundry | Gemini on Google Cloud |

## Things that look the same, but are not

> [!mistake] Four false friends
> - **Network:** an AWS VPC lives in **one** Region. A Google Cloud VPC is **global**, and its subnets are in regions.
> - **Role:** in AWS, a *role* is something that you put on, like a jacket. In Azure and Google Cloud, a *role* is a list of permissions that you give to somebody.
> - **Azure Functions and Lambda:** both run code on events, but the way you connect other services is different. You cannot copy the code without changes.
> - **Pub/Sub:** it is a queue **and** a topic in one. In AWS these are two services, SQS and SNS.

## Translate a whole design

Here is one web app, written in three languages:

```arch
title: The same app in three clouds
size: 6x3.6
group: "AWS" 0,0 6x1.2 cloud
group: "Azure" 0,1.2 6x1.2 azure
group: "Google Cloud" 0,2.4 6x1.2 cloud
node: a1 "CloudFront" 0.2,0.2 cloudfront
node: a2 "ALB" 1.6,0.2 elb
node: a3 "ECS Fargate" 3,0.2 ecs
node: a4 "RDS" 4.6,0.2 rds
node: b1 "Front Door" 0.2,1.4 globe:azure
node: b2 "App Gateway" 1.6,1.4 split:azure
node: b3 "Container Apps" 3,1.4 containers:azure
node: b4 "Azure Database" 4.6,1.4 db:azure
node: c1 "Cloud CDN" 0.2,2.6 globe:gcp
node: c2 "Load Balancer" 1.6,2.6 split:gcp
node: c3 "Cloud Run" 3,2.6 containers:gcp
node: c4 "Cloud SQL" 4.6,2.6 db:gcp
edge: a1 > a2
edge: a2 > a3
edge: a3 > a4
edge: b1 > b2
edge: b2 > b3
edge: b3 > b4
edge: c1 > c2
edge: c2 > c3
edge: c3 > c4
```

The boxes and arrows are the same. Only the names change. This is why it is enough to understand **one** design well.

> [!exercise] Translate this
> A job ad says: "You will work with AKS, Blob Storage, Key Vault and Azure Monitor." Write the AWS names.
>
> **Answer:** EKS, S3, Secrets Manager and KMS, CloudWatch.

## Summary

- The clouds have the same kinds of services with other names.
- Use this page as a dictionary.
- Be careful with words that look the same: *role* and *VPC* mean different things.

```quiz
Q: What is S3 called in Azure and in Google Cloud?
A: Blob Storage in Azure, and Cloud Storage in Google Cloud.
Q: What does "role" mean in Google Cloud?
A: A list of permissions that you give to a user or a service. In AWS a role is an identity that you take on for a short time.
Q: Your friend uses Cloud Run. What is close to it in AWS?
A: ECS with Fargate. It runs containers without servers to manage.
```
