# Appendix A: Every Important Service in One Line

AWS has more than 200 services. You need about 25. The ones marked with ★ are the best place to start.

## Compute

| Service | In one line | Chapter |
|---|---|---|
| ★ **EC2** | Rent a virtual server | [Read](#/ch/ec2-basics) |
| ★ **Lambda** | Run code without servers | [Read](#/ch/lambda) |
| ★ **ECS** | Run containers, the AWS way | [Read](#/ch/ecs-fargate) |
| ★ **Fargate** | Containers without servers | [Read](#/ch/ecs-fargate) |
| **EKS** | Kubernetes | [Read](#/ch/eks) |
| **ECR** | A store for container images | [Read](#/ch/containers-basics) |
| **Auto Scaling** | Add and remove servers | [Read](#/ch/auto-scaling) |
| **Lightsail** | Simple servers with a fixed monthly price | [Read](#/ch/compute-choose) |
| **Batch** | Run thousands of jobs | |
| **Elastic Beanstalk** | Upload code, AWS creates the servers | [Read](#/ch/compute-choose) |
| **Outposts** | AWS hardware in your own building | |

## Storage

| Service | In one line | Chapter |
|---|---|---|
| ★ **S3** | Files of any size and number | [Read](#/ch/s3-basics) |
| ★ **EBS** | A disk for one server | [Read](#/ch/ebs-ami) |
| **EFS** | A shared folder for many servers | [Read](#/ch/efs-backup) |
| **FSx** | Shared folders for Windows and others | [Read](#/ch/efs-backup) |
| **S3 Glacier classes** | Very cheap storage for old files | [Read](#/ch/s3-classes) |
| **AWS Backup** | One place for all backups | [Read](#/ch/efs-backup) |
| **Storage Gateway** | Connect office storage with S3 | |
| **DataSync** | Copy large amounts of files | |

## Databases

| Service | In one line | Chapter |
|---|---|---|
| ★ **RDS** | Managed SQL databases | [Read](#/ch/rds) |
| ★ **DynamoDB** | Fast key-value database without servers | [Read](#/ch/dynamodb) |
| **Aurora** | A stronger MySQL and PostgreSQL by AWS | [Read](#/ch/aurora) |
| **ElastiCache** | Memory cache: Valkey, Redis, Memcached | [Read](#/ch/elasticache) |
| **DocumentDB** | Works like MongoDB | [Read](#/ch/db-choose) |
| **Neptune** | Data with many connections (graph) | [Read](#/ch/db-choose) |
| **Redshift** | Large analysis | [Read](#/ch/analytics) |
| **OpenSearch** | Search and logs | [Read](#/ch/db-choose) |
| **DMS** | Move databases | |

## Network

| Service | In one line | Chapter |
|---|---|---|
| ★ **VPC** | Your private network | [Read](#/ch/vpc) |
| ★ **Elastic Load Balancing** | Share traffic between servers | [Read](#/ch/load-balancers) |
| ★ **CloudFront** | Fast copies near your users | [Read](#/ch/cloudfront) |
| ★ **Route 53** | Names and DNS | [Read](#/ch/route53) |
| ★ **API Gateway** | A front door for APIs | [Read](#/ch/api-gateway) |
| **Transit Gateway** | Connect many networks | [Read](#/ch/vpc-connect) |
| **Direct Connect** | A private cable to AWS | [Read](#/ch/vpc-connect) |
| **Site-to-Site VPN** | A secure tunnel to your office | [Read](#/ch/vpc-connect) |
| **PrivateLink** | Private access to services | [Read](#/ch/vpc-connect) |
| **Global Accelerator** | Fixed IPs and a faster path in the world | |

## Messages and workflow

| Service | In one line | Chapter |
|---|---|---|
| ★ **SQS** | A queue | [Read](#/ch/sqs) |
| ★ **SNS** | One message to many | [Read](#/ch/sns-eventbridge) |
| **EventBridge** | Events, rules and schedules | [Read](#/ch/sns-eventbridge) |
| **Step Functions** | Steps in order, with retries | [Read](#/ch/step-functions) |
| **SES** | Send emails to customers | |
| **MSK** | Managed Kafka | [Read](#/ch/analytics) |
| **Amazon MQ** | Managed RabbitMQ and ActiveMQ | |
| **AppSync** | GraphQL APIs | |

## Security

| Service | In one line | Chapter |
|---|---|---|
| ★ **IAM** | Who can do what | [Read](#/ch/iam-basics) |
| ★ **IAM Identity Center** | One login for people | [Read](#/ch/iam-basics) |
| **KMS** | Encryption keys | [Read](#/ch/kms-secrets) |
| **Secrets Manager** | Passwords | [Read](#/ch/kms-secrets) |
| **ACM** | Free HTTPS certificates | [Read](#/ch/load-balancers) |
| **Cognito** | Login for your app users | [Read](#/ch/cognito) |
| **WAF** and **Shield** | Block bad requests and attacks | [Read](#/ch/threat-protection) |
| **GuardDuty** | Finds strange behavior | [Read](#/ch/threat-protection) |
| **Inspector**, **Macie** | Finds old software, finds personal data | [Read](#/ch/threat-protection) |
| **Security Hub** | All security results in one place | [Read](#/ch/threat-protection) |

## Watching and managing

| Service | In one line | Chapter |
|---|---|---|
| ★ **CloudWatch** | Metrics, logs and alarms | [Read](#/ch/cloudwatch) |
| ★ **CloudTrail** | Who did what | [Read](#/ch/cloudtrail-config) |
| ★ **CloudFormation** | Infrastructure as Code | [Read](#/ch/cloudformation) |
| **Config** | How resources looked and changed | [Read](#/ch/cloudtrail-config) |
| **Systems Manager** | Log in to servers, updates, settings | [Read](#/ch/ec2-launch) |
| **Organizations** | Many accounts | [Read](#/ch/organizations) |
| **Control Tower** | Sets up many accounts with rules | [Read](#/ch/organizations) |
| **CodeBuild**, **CodePipeline** | Build and deploy | [Read](#/ch/cicd) |
| **Trusted Advisor** | Advice about cost, security and limits | |
| **X-Ray** | Follow one request through all services | [Read](#/ch/cloudwatch) |

## Cost

| Service | In one line | Chapter |
|---|---|---|
| ★ **Budgets** | Alerts when you spend too much | [Read](#/ch/budgets-alerts) |
| ★ **Cost Explorer** | Graphs of your spending | [Read](#/ch/cost-explorer) |
| **Cost Anomaly Detection** | Finds strange spending | [Read](#/ch/budgets-alerts) |
| **Cost Optimization Hub** | All saving ideas in one list | [Read](#/ch/cost-routine) |
| **Compute Optimizer** | The right size | [Read](#/ch/save-compute) |
| **Savings Plans** | A lower price for a promise | [Read](#/ch/ways-to-pay) |
| **Data Exports** | Every line of the bill as a file | [Read](#/ch/cost-explorer) |
| **Pricing Calculator** | Estimate before you build | [Read](#/ch/cost-estimate) |

## Data and AI

| Service | In one line | Chapter |
|---|---|---|
| **Athena** | SQL on files in S3 | [Read](#/ch/analytics) |
| **Glue** | Clean data, and list tables | [Read](#/ch/analytics) |
| **Kinesis**, **Firehose** | Streams of events | [Read](#/ch/analytics) |
| **QuickSight** | Charts (part of Amazon Quick) | [Read](#/ch/analytics) |
| **EMR** | Spark and Hadoop | |
| **Bedrock** | AI models through one API | [Read](#/ch/ai-bedrock) |
| **SageMaker AI** | Train your own models | [Read](#/ch/ai-bedrock) |
| **Textract**, **Rekognition**, **Transcribe**, **Polly** | Ready AI for documents, images and speech | [Read](#/ch/ai-bedrock) |
