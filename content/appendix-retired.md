# Appendix E: Retired Services and Old Advice

AWS sometimes closes services. Old videos and articles still teach them. If you follow them, you lose time, because the button is not there for new customers.

This list was checked in **December 2026**. AWS keeps two official lists: [services in maintenance](https://docs.aws.amazon.com/general/latest/gr/maintenance.html) and [services in sunset](https://docs.aws.amazon.com/general/latest/gr/sunset.html).

> [!jargon] Two words
> **Closed to new customers (maintenance):** people who already use it can continue. You cannot start.
> **Ending (sunset):** it will stop on a date for everyone.

## Closed to new customers

| Service | Use this now |
|---|---|
| **App Runner** | ECS Express Mode, or Fargate |
| **Cloud9** (code editor) | CloudShell, or VS Code on your computer |
| **CodeCatalyst** | GitHub, GitLab, or CodePipeline |
| **CodeGuru Reviewer** | Other code review tools |
| **CloudSearch** | OpenSearch |
| **CloudTrail Lake** | A trail to S3, and Athena |
| **Kendra** | Bedrock Knowledge Bases, or OpenSearch |
| **Q Business** | Amazon Quick |
| **Bedrock Agents Classic** | Bedrock AgentCore |
| **Forecast** | SageMaker Canvas |
| **Fraud Detector** | SageMaker AI |
| **S3 Select** | Athena, or filter in your code |
| **S3 Object Lambda** | Lambda with API Gateway or CloudFront |
| **Audit Manager** | See the AWS change guide |
| **Simple AD** | AWS Managed Microsoft AD |
| **Systems Manager Change Manager and Incident Manager** | See the AWS change guides |

## Ending on a date

| Service | Ends | Use this now |
|---|---|---|
| **Infrastructure Composer** (console) | Ended 7 December 2026 | AWS Toolkit in VS Code |
| **WorkMail** | 31 March 2027 | Another email company |
| **RDS Custom for Oracle** | 31 March 2027 | Oracle on EC2 |
| **Migration Hub** and **Application Discovery Service** | 31 March 2027 | AWS Transform |
| **Q Developer IDE plugins** | 30 April 2027 | Kiro |
| **re:Post Private** | 30 June 2027 | Another internal question tool |
| **DevOps Guru** | 29 September 2027 | CloudWatch, AWS DevOps Agent |
| **Managed Blockchain** | 29 September 2027 | Another provider, or your own nodes |
| **Data Exchange** | 28 February 2028 | Data on AWS Marketplace |

## Old advice that is wrong today

| Old advice | Today |
|---|---|
| "You get 12 months free with 750 hours of `t2.micro`" | New accounts get **credits**, up to $200. [Read](#/ch/free-tier) |
| "Public IP addresses are free when they are in use" | Every public IPv4 costs **$3.65 a month** |
| "S3 can lose or delay new files" | S3 shows a new file at once, since 2020 |
| "Turn on S3 encryption" | It is on for all new files by default |
| "Create an IAM user with access keys for the CLI" | Use `aws login` or Identity Center. [Read](#/ch/console-cli) |
| "Open port 22 to connect" | Use Session Manager. [Read](#/ch/ec2-launch) |
| "Use a DynamoDB table to lock Terraform state" | S3 can do it with `use_lockfile` |
| "Save AWS keys in GitHub secrets" | Use OIDC and a role. [Read](#/ch/cicd) |
| "Use CloudFront OAI" | Use **OAC** (origin access control) |
| "Use gp2 disks" | `gp3` is 20% cheaper |
| "Lambda can run at most 5 minutes with 3 GB of memory" | 15 minutes and 10 GB |
| "Launch configurations for Auto Scaling" | Launch **templates** |
| "Buy the Developer support plan for $29" | The old plans end on 1 January 2027. **Business Support+** starts at $29. |
| "WAF costs $5 plus $1 per rule" | The price changes on **1 February 2027**. [Read](#/ch/threat-protection) |
| "The SysOps Administrator exam" | It is now **CloudOps Engineer** |

## How to check any tutorial

1. **Look at the date.** Over two years old? Be careful.
2. Does it use `t2`, `gp2`, access keys or an IAM user for the CLI? Then it is old.
3. Search the service name and "availability change".
4. Look at the official price page, and not at the price in the video.

## And this book?

This book will also become old. Prices were checked in December 2026. The **ideas** (delete what you do not use, least privilege, two zones, tested backups) stay true for a long time. The **numbers** do not. When it matters, check the official page.
