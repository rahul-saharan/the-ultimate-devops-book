# Estimate a Cost Before You Build

The cheapest mistake is the one you make on paper. In this chapter you learn to estimate a monthly cost in ten minutes, and you see **four complete examples**.

## The five steps

1. **Draw** the parts of your app: boxes and arrows.
2. **List** what comes with each box: disk, IP address, backups, logs, data.
3. **Count:** hours, GB and requests.
4. **Multiply** by the price.
5. **Add 20%** for things you forgot.

> [!tip] Two calculators
> - The [Cost Calculator](#/tools/cost) in this book is small and simple. It is good for a first idea.
> - The [AWS Pricing Calculator](https://calculator.aws) is official and has almost every service and Region. Use it before you decide.

## Numbers that you will need

| From | To |
|---|---|
| 1 month | 730 hours = 2,628,000 seconds |
| 1 request per second, all month | about 2.6 million requests |
| 1 million requests a month | about 0.4 per second |
| 10,000 page views × 2 MB | about 20 GB |

People make traffic, not servers. So start with people:

```text
1,000 visitors a day × 5 pages × 2 MB = 10,000 MB = 10 GB a day = 300 GB a month
```

## Example 1: a small blog

One small server. 50 GB of traffic, which is inside the free 100 GB.

| Part | Count | Cost |
|---|---|---|
| Server `t4g.micro` | 730 h × $0.0084 | $6.13 |
| Public IPv4 | 730 h × $0.005 | $3.65 |
| Disk, 20 GB gp3 | 20 × $0.08 | $1.60 |
| Backups in S3, 5 GB | 5 × $0.023 | $0.11 |
| **Total** | | **$11.50** |

**Cheaper?** If the blog has only static files, use S3 and CloudFront. Then it costs under **$1** a month, plus the domain. See [Project 1](#/ch/project-static-site).

## Example 2: a small company web app

Two servers in two zones, a load balancer, a database with a copy in a second zone, and private subnets.

| Part | Count | Cost |
|---|---|---|
| Database `db.t4g.medium`, Multi-AZ | 730 h × $0.13 | $94.90 |
| NAT gateways | 2 × 730 h × $0.045 | $65.70 |
| Servers `t4g.medium` | 2 × 730 h × $0.0336 | $49.06 |
| Data out, 400 GB | 300 × $0.09 | $27.00 |
| Database storage, 100 GB, Multi-AZ | 100 × $0.23 | $23.00 |
| Load balancer with 1 LCU | 730 h × ($0.0225 + $0.008) | $22.27 |
| Public IPv4 | 4 × $3.65 | $14.60 |
| Logs, 30 GB | 25 × $0.50 | $12.50 |
| Disks, 60 GB | 60 × $0.08 | $4.80 |
| Files in S3, 200 GB | 200 × $0.023 | $4.60 |
| Data through NAT, 100 GB | 100 × $0.045 | $4.50 |
| **Total** | | **$322.92** |

Look at this again. **The two servers are only 15% of the bill.** Network parts (NAT, IPs, load balancer, data) are 42%.

**Cheaper?**

| Change | Saves per month |
|---|---|
| CloudFront in front (first TB free) | $27.00 |
| One NAT gateway, and not two | $36.50 |
| S3 gateway endpoint | up to $4.50 |
| Log retention and less logging | about $8 |
| Database Savings Plan, up to 20% of the server part | up to $18.98 |
| Compute Savings Plan, about 27% | about $13 |
| **Together** | **about $108, or 33%** |

## Example 3: a serverless API

5 million requests a month. No servers. Lambda runs 120 ms with 256 MB on ARM.

| Part | Count | Cost |
|---|---|---|
| HTTP API | 5 M × $1.00 | $5.00 |
| DynamoDB | 3 M writes, 12 M reads, 10 GB | $3.38 |
| Logs, 8 GB | (8 − 5 free) × $0.50 | $1.50 |
| Lambda | (5 − 1 free) M × $0.20 | $0.80 |
| Files in S3, 20 GB | 20 × $0.023 | $0.46 |
| **Total** | | **$11.14** |

The Lambda time is 5 M × 0.12 s × 0.25 GB = 150,000 GB-seconds. This is inside the free 400,000.

If you have **zero** users, this costs almost nothing. That is the big advantage.

## Example 4: forgotten things

A practice setup that someone left running. **Nobody uses it.**

| Part | Cost |
|---|---|
| Database `db.t4g.large` | $94.17 |
| Server `m7i.large` | $73.58 |
| NAT gateway | $32.85 |
| Disks, 300 GB | $24.00 |
| Load balancer | $22.27 |
| Database storage, 100 GB | $11.50 |
| 3 public IPv4 addresses | $10.95 |
| A little data through NAT | $0.22 |
| **Total** | **$269.54** |

In one year, this is **$3,234** for nothing.

All four examples are buttons in the [Cost Calculator](#/tools/cost). Open it, choose one, and change the numbers.

## Compare two designs

An estimate is most useful when you have a choice. Ask three questions for each design:

1. What does it cost with **zero** users?
2. What does it cost **today**?
3. What does it cost with **10 times** more users?

| | Serverless (example 3) | Servers (example 2) |
|---|---|---|
| Zero users | about $0 | about $268 |
| Small | $11 | $323 |
| 10 times more | about $146 | about the same servers, if they are big enough |

Serverless is cheap when you are small. Servers can win when you are large and steady. See [EC2, Lambda or Containers?](#/ch/compute-choose).

## What people forget

- [ ] Public IPv4 addresses
- [ ] NAT gateways, hours **and** GB
- [ ] Data between zones and to the internet
- [ ] Logs and monitoring
- [ ] Backups and snapshots
- [ ] The test environment (often half the size of production)
- [ ] Support plan
- [ ] Tax

## Estimate from code

If you use Terraform or CloudFormation, a tool such as **Infracost** can read the code and show the monthly price before you create anything. Many teams add it to each code review, so that the reviewer sees "+$74 a month" next to the change.

## Check your estimate

One month after the start, compare the estimate with the real bill. Write down what was different. After three times, your estimates will be good. This is a real skill, and companies like it.

> [!exercise] Try it
> Estimate this app before you look at the calculator: one `t4g.small` server ($0.0168 per hour), 30 GB disk, one public IP, a `db.t4g.micro` database ($0.016 per hour) with 20 GB storage, 200 GB of data out.
> **Answer:** $12.26 + $2.40 + $3.65 + $11.68 + $2.30 + $9.00 = **$41.29** a month.

## Summary

- Draw, list, count, multiply, add 20%.
- Start from people and pages, not from servers.
- The server is often a small part of the bill.
- Compare designs at zero, now and 10 times.

```quiz
Q: 2,000 visitors a day open 3 pages of 1 MB. How much data is that per month?
A: 2,000 × 3 × 1 MB = 6 GB a day, about 180 GB a month.
Q: In the company web app example, what costs more: the servers or the NAT gateways?
A: The two NAT gateways ($65.70) cost more than the two servers ($49.06).
Q: Which design costs almost nothing with zero users?
A: The serverless one.
```
