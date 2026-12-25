# How AWS Charges You

This is the start of the biggest part of the book. Its goal is simple: **you should never be afraid of your AWS bill**. To control a bill, you must first understand how it is made.

## The electricity meter

At home, an electricity meter runs while a lamp is on. The company does not ask whether you are in the room. If the lamp is on, you pay.

AWS is the same. There are thousands of small meters. When you create something, a meter starts. It stops only when you **delete** the thing. AWS does not know that you forgot it.

> [!key] The most important sentence in this part
> **AWS charges for what you turned on, not for what you used.** A server that does nothing for a month costs the same as a busy one.

## The four things you pay for

Almost every line on an AWS bill is one of these four:

```mermaid
flowchart LR
    B[Your bill]:::hl --> T["1. Time<br/>servers, databases, load balancers"]
    B --> S["2. Space<br/>files, disks, backups, logs"]
    B --> R["3. Requests<br/>API calls, messages, function runs"]
    B --> D["4. Data moving<br/>out to the internet, between zones"]
```

| Type | How it is counted | Example | Price in Virginia |
|---|---|---|---|
| **Time** | Per hour or second while it exists | `t4g.micro` server | $0.0084 per hour |
| **Space** | GB × part of the month | S3 Standard | $0.023 per GB-month |
| **Requests** | Per million | Lambda | $0.20 per million |
| **Data moving** | Per GB | Out to the internet | $0.09 per GB |

When you meet a new service, ask: **which of these four does it charge for?** Then you know how it can surprise you.

## 1. Time: the biggest group

These run a meter every hour, even when nobody uses them:

| Resource | Per hour | Per month (730 hours) |
|---|---|---|
| Public IPv4 address | $0.005 | $3.65 |
| `t4g.micro` server | $0.0084 | $6.13 |
| `db.t4g.micro` database | $0.016 | $11.68 |
| Load balancer (ALB), idle | $0.0225 | $16.43 |
| NAT gateway, idle | $0.045 | $32.85 |
| `m7i.large` server | $0.1008 | $73.58 |
| EKS cluster | $0.10 | $73.00 |

> [!jargon] 730 hours
> A month has between 672 and 744 hours. AWS uses the average, **730**, for estimates. Remember this number. Price per hour × 730 = price per month.

A quick trick for your head: **multiply the hourly price by 700** and add a little. $0.10 per hour is about $73 a month.

## 2. Space: small, but it grows

Storage looks cheap. The danger is that it **never goes down by itself**. Every day adds more logs, backups and files.

100 GB of new logs each month, kept forever, at $0.03 per GB-month:

| After | Stored | Cost per month |
|---|---|---|
| 1 month | 100 GB | $3 |
| 1 year | 1,200 GB | $36 |
| 3 years | 3,600 GB | $108 |

Nobody did anything wrong in one day. The cost grew slowly. The answer is always the same: **set an end date** for logs, backups and old files.

## 3. Requests: tiny prices, huge numbers

One Lambda request costs $0.0000002. That is nothing. But computers can do something a billion times by mistake. A function that calls itself in a loop can make a large bill in one night.

The answer: **set limits**. Concurrency limits, throttling and timeouts are also cost protection.

## 4. Data moving: the hidden one

| From → to | Price per GB |
|---|---|
| Internet → AWS | Free |
| Inside one zone, private IP | Free |
| Between zones in one Region | $0.01 out **and** $0.01 in = $0.02 |
| To another US Region | $0.01 to $0.02 |
| AWS → internet | $0.09, after 100 GB free each month |
| Through a NAT gateway | $0.045 extra |
| S3 or load balancer → CloudFront | Free |

This is the hardest group to see, because you never "create" data transfer. The chapter [Save on Network and Data Transfer](#/ch/save-network) is only about this.

## Let us read one small bill

You start one `t4g.small` server with a 30 GB disk, for a website. It runs all month and sends 150 GB to visitors.

| Line | How it is counted | Cost |
|---|---|---|
| Server | 730 h × $0.0168 | $12.26 |
| Disk | 30 GB × $0.08 | $2.40 |
| Public IPv4 | 730 h × $0.005 | $3.65 |
| Data out | (150 − 100) GB × $0.09 | $4.50 |
| **Total** | | **$22.81** |

You thought "a server for $12". The real cost is almost **double**. This is normal. The server is only one of the meters.

> [!mistake] Looking only at the server price
> Always ask, "What comes with it?" A server brings a disk, an IP address, data transfer, backups and logs.

## Why the same thing costs different amounts

- **Region.** The same server costs more in Mumbai or São Paulo than in Virginia.
- **Size.** Each step up costs double.
- **Processor.** ARM (Graviton) is usually about 20% cheaper.
- **System.** Windows and some Linux versions add a license price.
- **How you pay.** A promise to use it for a year gives a discount. See [On-Demand, Savings Plans, Reserved and Spot](#/ch/ways-to-pay).
- **How much you use.** Some prices go down at high volume.

## When do you pay?

1. You use services during the month.
2. After the month ends, AWS closes the bill. This takes some days.
3. AWS charges your card, usually in the first days of the next month.

So the bill for March arrives in April. A mistake on 2 March can grow for four weeks before a card is charged. This is why you need [alerts](#/ch/budgets-alerts), and not only the monthly email.

## The plan for this part

| Step | Chapters |
|---|---|
| **Understand** | This one, [Free Tier](#/ch/free-tier), [Read Your Bill](#/ch/read-bill) |
| **Watch** | [Budgets and alerts](#/ch/budgets-alerts), [Cost Explorer](#/ch/cost-explorer), [Tags](#/ch/tags-allocation) |
| **Pay less** | [Ways to pay](#/ch/ways-to-pay), [Compute](#/ch/save-compute), [Storage and databases](#/ch/save-storage-db), [Network](#/ch/save-network) |
| **Stay safe** | [Surprise charges](#/ch/surprise-bills), [Emergency steps](#/ch/bill-emergency) |
| **Make it a habit** | [Estimate](#/ch/cost-estimate), [Monthly routine](#/ch/cost-routine) |

If you have only one hour, read [Budgets and alerts](#/ch/budgets-alerts) and [25 Surprise Charges](#/ch/surprise-bills).

> [!exercise] Guess the group
> Which of the four is it: time, space, requests or data?
>
> 1. An RDS database that nobody uses
> 2. A bucket with 3 TB of old videos
> 3. A Lambda function that starts 50 million times
> 4. A website that sends large pictures to many visitors
> 5. One small server costs $0.0084 an hour. It has a 20 GB disk ($0.08 a GB) and a public address ($0.005 an hour). What does everything cost in a month?
>
> **Answers:** 1. Time. 2. Space. 3. Requests (and also time, in GB-seconds). 4. Data. 5. $6.13 + $1.60 + $3.65 = **$11.38**. The server itself is only a bit more than half of it. This is the normal picture: count what comes with it.

## Summary

- You pay for time, space, requests and data moving.
- You pay for what is **turned on**, even if nobody uses it.
- Price per hour × 730 = price per month.
- A server is never only a server. Count what comes with it.

```quiz
Q: What are the four things you pay for?
A: Time, space, requests, and data moving.
Q: Something costs $0.045 per hour. How much is that per month?
A: 0.045 × 730 = about $32.85.
Q: Why is a monthly bill email not enough to protect you?
A: It comes after the month ends. A mistake can cost money for weeks before you see it.
```
