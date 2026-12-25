# Appendix C: Price List for Quick Estimates

Prices are in US dollars for **US East (N. Virginia)**, on-demand, Linux, **checked in December 2026**. Other Regions often cost 5% to 60% more. AWS can change prices, so check the official page before a big decision.

> [!tip] Per hour to per month
> Multiply by 730. For more numbers at once, use the [Cost Calculator](#/tools/cost).

## The ten to remember

| What | Per month |
|---|---|
| Small server `t4g.micro` | $6.13 |
| Public IPv4 address | $3.65 |
| 100 GB disk (gp3) | $8.00 |
| 100 GB in S3 Standard | $2.30 |
| Load balancer, idle | $16.43 + IPs |
| **NAT gateway, idle** | **$32.85** + IP |
| Small database `db.t4g.micro` | $11.68 |
| 100 GB out to the internet (after the free part) | $9.00 |
| 1 million Lambda requests | $0.20 (first million free) |
| EKS cluster | $73.00 |

## Servers (EC2)

| Type | vCPU | Memory | Per hour | Per month |
|---|---|---|---|---|
| `t4g.nano` | 2 | 0.5 GB | $0.0042 | $3.07 |
| `t4g.micro` | 2 | 1 GB | $0.0084 | $6.13 |
| `t4g.small` | 2 | 2 GB | $0.0168 | $12.26 |
| `t4g.medium` | 2 | 4 GB | $0.0336 | $24.53 |
| `t3.micro` | 2 | 1 GB | $0.0104 | $7.59 |
| `t3.medium` | 2 | 4 GB | $0.0416 | $30.37 |
| `m7g.large` | 2 | 8 GB | $0.0816 | $59.57 |
| `m7i.large` | 2 | 8 GB | $0.1008 | $73.58 |

Each next size costs double. For all types, see the [EC2 price page](https://aws.amazon.com/ec2/pricing/on-demand/).

## Containers and functions

| What | Price |
|---|---|
| Fargate ARM, vCPU | $0.03238 per hour |
| Fargate ARM, GB of memory | $0.00356 per hour |
| Fargate x86, vCPU | $0.04048 per hour |
| Fargate x86, GB of memory | $0.004445 per hour |
| Lambda requests | $0.20 per million |
| Lambda time, ARM | $0.0000133334 per GB-second |
| Lambda time, x86 | $0.0000166667 per GB-second |
| EKS cluster / old version | $0.10 / $0.60 per hour |
| ECR storage | $0.10 per GB-month |

## Storage

| What | Per GB-month |
|---|---|
| S3 Standard | $0.023 |
| S3 Standard-IA | $0.0125 |
| S3 Glacier Instant Retrieval | $0.004 |
| S3 Glacier Deep Archive | $0.00099 |
| EBS gp3 | $0.08 |
| EBS gp2 (old) | $0.10 |
| EBS st1 / sc1 (hard disks) | $0.045 / $0.015 |
| EBS snapshot / archive | $0.05 / $0.0125 |
| EFS Standard / infrequent | $0.30 / $0.016 |

## Databases

| What | Price |
|---|---|
| RDS `db.t4g.micro` | $0.016 per hour |
| RDS `db.t4g.medium` | $0.065 per hour |
| RDS PostgreSQL `db.m7g.large` | $0.168 per hour |
| Multi-AZ | About double |
| RDS storage gp3 / Multi-AZ | $0.115 / $0.23 per GB-month |
| RDS extra backup storage | $0.095 per GB-month |
| DynamoDB write / read (on-demand) | $0.625 / $0.125 per million |
| DynamoDB storage | $0.25 per GB-month (25 GB free) |
| ElastiCache Valkey `cache.t4g.micro` | $0.0128 per hour |

## Network

| What | Price |
|---|---|
| Data in | Free |
| Data out to the internet | First 100 GB free, then $0.09 per GB |
| Between zones | $0.01 per GB on each side |
| To another Region | Mostly $0.02 per GB |
| NAT gateway | $0.045 per hour + $0.045 per GB |
| Public IPv4 | $0.005 per hour |
| ALB / NLB | $0.0225 per hour + $0.008 / $0.006 per unit |
| Interface endpoint | $0.01 per hour in each zone + $0.01 per GB |
| Gateway endpoint (S3, DynamoDB) | **Free** |
| CloudFront, US and Europe | First 1 TB free, then $0.085 per GB |
| VPN connection | $0.05 per hour |
| Transit Gateway | $0.05 per hour for each connection + $0.02 per GB |
| Route 53 zone / queries | $0.50 per month / $0.40 per million |

## Messages and APIs

| What | Price |
|---|---|
| HTTP API / REST API | $1.00 / $3.50 per million |
| SQS standard / FIFO | $0.40 / $0.50 per million (1 million free) |
| SNS | $0.50 per million (1 million free) |
| EventBridge own events | $1.00 per million |
| Step Functions standard | $0.025 per 1,000 steps (4,000 free) |
| Step Functions express | From $1.00 per million, plus time |

## Watching and security

| What | Price |
|---|---|
| Logs written | $0.50 per GB |
| Logs stored | $0.03 per GB-month |
| Own metric / alarm | $0.30 / $0.10 per month |
| CloudTrail, first copy | Free |
| Config | $0.003 per change |
| Secrets Manager | $0.40 per secret per month |
| Own KMS key | $1.00 per month |
| Shield Advanced | $3,000 per month |

## Data and AI

| What | Price |
|---|---|
| Athena | $5.00 per TB read |
| Glue | $0.44 per DPU-hour |
| Kinesis shard | $0.015 per hour |
| Bedrock, Nova Micro | $0.035 in / $0.14 out per million tokens |
| Bedrock, Nova 2 Lite | $0.33 in / $2.75 out per million tokens |

## Cost tools

| What | Price |
|---|---|
| Budgets (alerts), Anomaly Detection, Compute Optimizer, Cost Optimization Hub | Free |
| Cost Explorer console / each API request | Free / $0.01 |
| Budget actions | First 2 budgets free, then $0.10 per day each |

## Support plans

| Plan | Price | For |
|---|---|---|
| **Basic** | Free | Everyone. Billing help is included. |
| **Business Support+** | From $29 per month, or a part of your bill | Companies in production |
| **Enterprise** | From $5,000 per month | Large companies |
| **Unified Operations** | From $50,000 per month | Very large companies |

The old **Developer** and **Business** plans end on 1 January 2027.
