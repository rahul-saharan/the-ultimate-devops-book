# Quotas and Limits: Know Them Before Your Users Do

Every AWS service has limits. A new account can run only a few servers. A Lambda account runs 1,000 copies at the same time, and new accounts even fewer. An IAM role has a limit for policies.

Limits protect AWS, and they protect **you**: a mistake in a loop cannot start 10,000 servers. But if you do not know them, you meet them on your best day, when many users come.

## Two kinds

| Kind | Meaning | Example |
|---|---|---|
| **Soft limit** (adjustable) | You can ask for more | 1,000 Lambda copies at the same time |
| **Hard limit** | Nobody can change it. You must design around it. | A Lambda function runs for 15 minutes at most. An SQS message has 1 MiB at most. |

AWS calls them **service quotas**. They usually belong to **one account in one Region**.

## Limits that people hit most

| Service | Limit | What you see |
|---|---|---|
| **EC2** | vCPUs for each family. New accounts start low. | `VcpuLimitExceeded` |
| **Lambda** | Copies at the same time | `TooManyRequestsException`, 429 |
| **Elastic IP** | 5 in each Region | `AddressLimitExceeded` |
| **VPC** | 5 in each Region | `VpcLimitExceeded` |
| **API Gateway** | 10,000 requests per second for all APIs of the account | 429 |
| **DynamoDB** | 1,000 writes and 3,000 reads per second on **one** partition | `ProvisionedThroughputExceeded` |
| **IAM** | 10 managed policies on one role | `LimitExceeded` |
| **CloudFormation** | 500 resources in one stack | The stack fails |
| **ACM, Let's Encrypt and others** | New certificates in a time window | Wait, or ask |

> [!note] The numbers change
> AWS raises many limits over the years, and your account may have others. Look at the real numbers of **your** account, as shown below.

## See your limits

```screen
path: Service Quotas > AWS services > Amazon Elastic Compute Cloud (Amazon EC2)
title: Look up a limit and ask for more
bar: Service quotas || Request increase at account-level {1}
input: Find quota = standard {2}
table: Quota name | Applied value {3} | AWS default | Adjustable
row: *Running On-Demand Standard instances {4} | 32 | 5 | Account level
row: All Standard Spot Instance Requests | 32 | 5 | Account level
side: Request quota increase
input: Increase quota value = 128 {5}
buttons: Cancel | !Request {6}
---
1. **Request increase.** First select a row. Then this button works.
2. **Find.** Every service has many quotas. Search for a word.
3. **Applied value.** The real limit of your account. The column next to it shows the start value for everyone.
4. [!] **It counts vCPUs, not servers.** With 32 you can run 16 servers with 2 vCPUs, or one with 32.
5. **New value.** Ask for what you need in the next months, not for the maximum. Large numbers take longer.
6. **Request.** Free. Small increases are often approved in minutes. Large ones go to a person and can take days.
```

The same with the CLI:

```bash
aws service-quotas list-service-quotas --service-code ec2 \
  --query "Quotas[?contains(QuotaName,'On-Demand Standard')].[QuotaName,Value,QuotaCode]" \
  --output table

aws service-quotas request-service-quota-increase \
  --service-code ec2 --quota-code L-1216C47A --desired-value 128
```

> [!cost] A quota increase is free, but it removes a safety net
> A low limit also protects you from a big bill, for example when somebody steals a key and starts servers. Do not raise limits "just in case".

## Get a warning at 80%

Service Quotas has **Automatic Management**, which can tell you when you come close to a limit. For many quotas you can also create a CloudWatch alarm on the quota page. Choose 80% as the limit for the alarm. Then you have days to react, and not minutes.

## What your code should do: wait and try again

When you send too many requests, AWS answers "slow down". This is **throttling**. It is normal, and good code can live with it.

**Wrong:** try again at once, 100 times a second. Now you make it worse.

**Right:** wait a little, then longer, then longer, with some luck in it. This is **exponential backoff with jitter**.

```arch
title: Everybody comes back at the same second, or not
size: 6x1.7
group: "Without jitter: a new wave each time" 0,0 2.9x1.7 sg
group: "With jitter: spread out" 3.1,0 2.9x1.7 soft
node: a "1,000 clients|wait 1 second" 0.2,0.35 users:red
node: b "Service|falls again" 1.7,0.35 cross:red
node: c "1,000 clients|wait 0 to 2 seconds" 3.3,0.35 users:green
node: d "Service|recovers" 4.8,0.35 check:green
edge: a > b "all at once" bad
edge: c > d "a few" ok
```

The AWS SDKs do this for you. You only choose how often:

```python file=client.py
import boto3
from botocore.config import Config

config = Config(retries={"mode": "adaptive", "max_attempts": 8})
table = boto3.resource("dynamodb", config=config).Table("orders")
```

For your own API calls, write it once:

```python file=retry.py
import random
import time


def with_retry(work, tries=5, base=0.2, longest=10.0):
    """Run work(). If it fails, wait longer each time, with a random part."""
    for attempt in range(tries):
        try:
            return work()
        except Exception:
            if attempt == tries - 1:
                raise
            time.sleep(random.uniform(0, min(longest, base * 2**attempt)))
```

> [!mistake] Retry everything
> Retry only errors that can go away: timeouts, 429, 500, 503. Do **not** retry 400, 403 or 404. A wrong request is still wrong the fifth time. And make sure that doing it twice does no harm. Nobody wants to pay for an order two times.

## Before a big day

A sale starts on Friday. On Monday you do this:

- [ ] How many requests per second do we expect? Multiply by three.
- [ ] Check the quotas: vCPUs, Lambda, load balancer, API Gateway, database connections
- [ ] Ask for increases **now**, not on Thursday
- [ ] Check the IP addresses in the subnets. A `/28` subnet has only 11 free addresses.
- [ ] Test with a load tool in the test account
- [ ] Tell the companies that you depend on: payment, email, SMS

> [!warning] The database is usually first
> Your servers can grow from 2 to 50 in ten minutes. But 50 servers with 20 connections each make 1,000 connections, and a small PostgreSQL database breaks. Use **RDS Proxy** or a connection pool.

> [!exercise] Before the big day
> Tomorrow, a TV show talks about your shop. You expect 40 times more visitors.
>
> 1. You need 60 servers with 4 vCPUs. The limit of your account is 128 vCPUs. Is this enough?
> 2. Each server opens 20 connections to the database, which allows 800. What happens?
> 3. Your code calls an API of another company. It allows 10 requests a second. What do you do?
> 4. All clients try again after exactly 1 second. What is the problem?
>
> **Answers:** 1. No, you need 240. Ask today. Small increases are often automatic, large ones can take days. 2. 60 × 20 = 1,200. The database refuses 400. Use smaller pools, or RDS Proxy. 3. A queue in front, and a worker that is not faster than 10 a second. Keep answers in a cache. 4. They all come back in the same moment, and the service fails again. Wait longer each time, with a random part (*jitter*).

## Summary

- Soft limits can be raised. Hard limits need another design.
- Limits belong to an account and a Region. Look at the applied value.
- Ask early. Set an alarm at 80%.
- Your code must wait longer after each failure, with a random part.

```quiz
Q: You want to start 20 servers with 4 vCPUs each and get VcpuLimitExceeded. What do you need?
A: A quota of at least 80 vCPUs for this family. Request an increase in Service Quotas.
Q: What is jitter?
A: A random part in the waiting time, so that not all clients come back at the same moment.
Q: Should you retry an error 403?
A: No. The permission is missing, and trying again does not change that.
```
