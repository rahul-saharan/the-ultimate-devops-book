# Multi-Cloud: One Cloud or More?

Sooner or later somebody in a meeting says: "We must not depend on one cloud. Let us use two!" This chapter helps you to answer.

## Three words that people mix up

| Word | Meaning | Example |
|---|---|---|
| **Multi-cloud** | You use two or more public clouds | App on AWS, data team on Google Cloud |
| **Hybrid cloud** | Public cloud **and** your own building | A factory with local servers that send reports to Azure |
| **Portable** | You **could** move, but you do not have to | An app in containers with PostgreSQL |

## Three ways to use two clouds

```arch
title: From useful to painful
size: 6x3.9
group: "A. Different jobs in different clouds" 0,0 6x1.3 soft
group: "B. A second cloud for emergencies" 0,1.3 6x1.3 soft
group: "C. One app across two clouds" 0,2.6 6x1.3 soft
node: a1 "Web app|AWS" 0.6,0.22 cloud:orange
node: a2 "Data reports|Google Cloud" 3.2,0.22 cloud:gcp
node: b1 "Main system|AWS" 0.6,1.52 cloud:orange
node: b2 "Copy of the data|Azure" 3.2,1.52 cloud:azure
node: c1 "Half the app|AWS" 0.6,2.82 cloud:orange
node: c2 "Other half|Azure" 3.2,2.82 cloud:azure
edge: a1 > a2 "files once a day" ok
edge: b1 > b2 "backup" ok
edge: c1 > c2 "every request" both bad
```

- **A. Different jobs.** Common and good. Each team uses the best tool. The clouds speak rarely.
- **B. A second home for backups.** Good for important data. It is cheap, and it helps even if someone steals your main account.
- **C. One app across two clouds.** Each request travels between companies. It is slower, you pay for the traffic, and there are twice as many things that can break. Avoid it.

## The costs that nobody mentions

| Cost | Why |
|---|---|
| **People** | Two permission systems, two networks, two kinds of errors. Your team is half as good in each. |
| **Traffic** | Data that leaves a cloud costs up to $0.09 per GB |
| **Lost discounts** | Half the use in each cloud means smaller discounts |
| **Only the basics** | To run everywhere, you may use only what all clouds have. You lose the best services. |
| **More attack surface** | More accounts, more keys, more mistakes |

> [!mistake] "Two clouds means we are never offline"
> Most outages come from your **own** changes: a wrong setting, a bad deploy, an expired certificate. A second cloud does not help with that. Two Availability Zones, good tests and a fast way back help much more. Read [High Availability](#/ch/high-availability) first.

## What about lock-in?

**Lock-in** means that leaving is hard, because your app uses special services of one cloud.

A little lock-in is normal. If DynamoDB saves you a year of work, that is a good trade. The question is not "Is there lock-in?" but **"What would it cost to leave, and how likely is it?"**

| Easy to move | Hard to move |
|---|---|
| Containers | Lambda functions with many triggers |
| PostgreSQL, MySQL | DynamoDB, Cosmos DB, Spanner |
| Files in object storage | IAM policies and roles |
| Kubernetes apps | Step Functions flows |
| Terraform **skills** | Terraform **files** (the resources have other names) |

> [!note] Terraform does not make you portable
> People often say so. Terraform uses one **language** for all clouds, but an `aws_instance` and a `google_compute_instance` are different. You write the files again. Your knowledge moves with you. Your files do not.

## Stay free without two clouds

Do these simple things, and you can move when you really must:

1. **Put your app in a container.**
2. **Use open databases** such as PostgreSQL when they are good enough.
3. **Keep cloud calls in one place in your code.** One file `storage.py` with `save()` and `load()`, not S3 calls in 50 files:

```python file=storage.py
import os
import boto3

_s3 = boto3.client("s3")
_bucket = os.environ.get("BUCKET", "my-bucket-name")


def save(key: str, data: bytes) -> None:
    _s3.put_object(Bucket=_bucket, Key=key, Body=data)


def load(key: str) -> bytes:
    return _s3.get_object(Bucket=_bucket, Key=key)["Body"].read()
```

The rest of your app calls `save()` and `load()`. If you change the cloud, you change one file.

4. **Write the setup as code**, so you know exactly what you have.
5. **Keep a backup of the data somewhere else**, and try to restore it once a year.

> [!cost] Leaving a cloud
> AWS, Azure and Google Cloud all have a way to cancel the traffic fee when you **leave completely**. You must ask first, and there are rules. It does not help with daily traffic between clouds.

## When two clouds are right

- A **law or a customer** asks for it.
- Your company **bought another company** that uses a different cloud. This is the most common reason in real life.
- One cloud has something that you really need, such as BigQuery for a data team.
- You are very large, and a second cloud gives you power when you negotiate prices.

> [!exercise] Answer the meeting
> Your boss says: "Let us run our shop with 2,000 visitors a day on AWS **and** Azure at the same time, so we are never offline." Write three sentences as an answer.
>
> **One good answer:** "Most outages come from our own changes, and a second cloud does not protect us from them. It would double our work and add traffic costs. I suggest two zones in AWS, tested backups, and a copy of the backups in a second account."

## Summary

- Different jobs in different clouds is fine. One app across two clouds is painful.
- A second cloud costs people, traffic and discounts.
- A little lock-in is normal. Know what leaving would cost.
- Containers, open databases and clean code keep you free.

```quiz
Q: What is the difference between hybrid and multi-cloud?
A: Hybrid is a public cloud together with your own data center. Multi-cloud is two or more public clouds.
Q: Does Terraform let you move from AWS to Azure without work?
A: No. The language is the same, but the resources are different, so you write the files again.
Q: What is the most common real reason for multi-cloud?
A: A company bought another company that uses a different cloud.
```
