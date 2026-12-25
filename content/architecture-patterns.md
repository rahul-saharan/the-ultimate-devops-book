# Seven Common Designs You Can Copy

Most apps are one of these seven designs, or a mix of them. For each one you get the picture, when to use it, the starting cost and what to watch.

## 1. Static website

For a blog, documents, or a React or Vue app.

```arch
title: Pattern 1: static website
size: 5.6x1.6
node: u "User" 0,0.15 user:blue
node: c "CloudFront" 2.1,0.15 cloudfront
node: s "Private bucket" 4.2,0.15 s3
edge: u > c "HTTPS"
edge: c > s
```

| | |
|---|---|
| **Cost** | $0 to $1 a month |
| **Good** | Fast in the whole world, almost nothing can break |
| **Watch** | Keep the bucket private. Clear the cache after a change. |
| **Build it** | [Project 1](#/ch/project-static-site) |

## 2. Serverless API

For a new product, a mobile backend, or a small tool.

```arch
title: Pattern 2: serverless API
size: 6x2.9
node: u "User" 0,0.1 user:blue
node: a "API Gateway" 1.7,0.1 apigateway
node: l "Lambda" 3.4,0.1 lambda
node: d "DynamoDB" 5,0.1 dynamodb
node: g "Cognito|login" 1.7,1.6 cognito
edge: u > a
edge: a > l
edge: l > d
edge: a > g "who is it?" dashed
```

| | |
|---|---|
| **Cost** | $0 with no users, about $11 for 5 million requests |
| **Good** | No servers, grows by itself |
| **Watch** | Plan your DynamoDB questions first. Set a concurrency limit. |
| **Build it** | [Project 2](#/ch/project-serverless-api) |

## 3. Classic three-tier web app

For WordPress, Laravel, Django, Rails, Java, and most existing apps.

```arch
title: Pattern 3: three layers
size: 6.2x3.6
node: u "Users" 0,1.05 users
node: l "Load balancer" 1.5,1.05 elb
group: "Zone A" 2.95,0 3.2x1.7 az
group: "Zone B" 2.95,1.8 3.2x1.7 az
node: a "Fargate or EC2" 3.2,0.3 fargate
node: b "Fargate or EC2" 3.2,2.1 fargate
node: d "Database" 4.95,0.3 rds
node: s "Standby" 4.95,2.1 r_standby
edge: u > l
edge: l > a
edge: l > b
edge: a > d
edge: d > s "copies" dashed
```

| | |
|---|---|
| **Cost** | From about $100 to $330 a month |
| **Good** | Works with almost any software, SQL database |
| **Watch** | NAT gateways. Do not store files on the servers. |
| **Build it** | [Project 3](#/ch/project-three-tier) |

## 4. Do it later: queue and worker

For video conversion, emails, reports, and calls to slow partners.

```arch
title: Pattern 4: queue and worker
size: 6x2.9
node: a "App" 0,0.1 container:blue
node: q "SQS" 1.7,0.1 sqs
node: w "Worker|Lambda or Fargate" 3.4,0.1 lambda
node: r "Result" 5,0.1 s3
node: x "Dead-letter queue" 1.7,1.6 r_queue
edge: a > q "job"
edge: q > w
edge: w > r
edge: q > x "3 times failed" bad
```

| | |
|---|---|
| **Cost** | From $0 |
| **Good** | Users do not wait. A busy hour does not break anything. |
| **Watch** | The same message can come **twice**. Your worker must handle this. |

## 5. React to a file

For thumbnails, reading invoices, checking uploads.

```arch
title: Pattern 5: react to a file
size: 6x1.6
node: u "User" 0,0.15 user:blue
node: a "Bucket|uploads" 1.7,0.15 s3
node: l "Lambda" 3.4,0.15 lambda
node: b "Bucket|results" 5,0.15 s3
edge: u > a "presigned"
edge: a > l "event"
edge: l > b
```

| | |
|---|---|
| **Cost** | From $0 |
| **Good** | Large files do not go through your server |
| **Watch** | Use **two buckets**. With one bucket, the function can start itself forever. |

## 6. Events between teams

For a company with several services.

```arch
title: Pattern 6: events between teams
size: 5.6x4
node: o "Orders" 0,1.2 container:blue
node: e "EventBridge" 2.1,1.2 eventbridge
node: i "Invoices" 4.4,0 lambda
node: s "Stock" 4.4,1.2 lambda
node: m "Emails" 4.4,2.4 lambda
edge: o > e "OrderPlaced"
edge: e > i
edge: e > s
edge: e > m
```

| | |
|---|---|
| **Cost** | $1 per million events |
| **Good** | You can add a new service and change nothing in the others |
| **Watch** | Harder to follow one order through all services. Use an order ID in every log line. |

## 7. Data lake

For questions about large data.

```arch
title: Pattern 7: collect data and ask questions
size: 6.2x1.6
node: a "Apps" 0,0.15 container:blue
node: f "Firehose" 1.3,0.15 firehose
node: s "S3|Parquet files" 2.6,0.15 s3
node: q "Athena|SQL" 3.9,0.15 athena
node: c "Charts" 5.2,0.15 quicksight
edge: a > f
edge: f > s
edge: s > q
edge: q > c
```

| | |
|---|---|
| **Cost** | From about $5 a month |
| **Good** | No server, and any amount of data |
| **Watch** | Use partitions and a limit for each query |

## Which one do I need?

```mermaid
flowchart LR
    A{What are you building?}
    A -->|Pages without login| P1["1. Static website"]:::ok
    A -->|New app or API| P2["2. Serverless API"]:::ok
    A -->|Existing software| P3["3. Three-tier"]:::ok
    A -->|Slow jobs| P4["4. Queue and worker"]:::ok
    A -->|Files arrive| P5["5. React to a file"]:::ok
    A -->|Many teams| P6["6. Events"]:::ok
    A -->|Reports on big data| P7["7. Data lake"]:::ok
```

Real apps mix them. A shop could be: 1 for the pages, 2 for the API, 4 for emails, and 7 for reports.

## Designs to avoid

| Design | Why it is a problem | Better |
|---|---|---|
| Database with a public IP | Attackers find it in minutes | Private subnet |
| Files on the server's disk | Lost when the server is replaced | S3 |
| A server that only waits for a timer | You pay 24 hours for 1 minute of work | Scheduler and Lambda |
| One Lambda waits for another | You pay for both | Queue or Step Functions |
| Kubernetes for one small app | $73 a month and a lot of work | Fargate or Lambda |
| 20 microservices for 3 developers | Slow and hard to debug | One app with clean modules |
| Two Regions "to be safe" | Double cost, hard to test | Two zones and backups in a second Region |

## Draw it before you build it

One page is enough. Use boxes, arrows and names. For each arrow, ask:

1. What if this is **slow**?
2. What if this is **down**?
3. **Who** is allowed to do this?
4. What does this **cost** for each GB or request?

Free tools: [diagrams.net](https://www.diagrams.net) has the AWS icons, and a paper and pen work too.

> [!exercise] Name the pattern
> 1. Users upload a film, and get an email when it is ready.
> 2. A page with recipes, changed once a week
> 3. A bank with an old Java program and an Oracle database
> 4. Six teams must react to "customer moved to a new address".
> 5. A company wants to ask questions about three years of log files.
> 6. For each arrow in your own design, ask: "What happens if the right side does not answer?"
>
> **Answers:** 1. Upload to S3, a queue and a worker (4 and 5). 2. Static website (1). 3. Classic three-tier (3), with RDS. 4. Events between teams (6), EventBridge with a queue for each team. 5. Data lake (7) with S3 and Athena. 6. A good answer is one of these: wait only 2 seconds, try again, put it into a queue, show an old value. A bad answer is "this never happens".

## Summary

- Seven designs cover most apps. Mix them.
- For a new small product, start with 1 and 2.
- Existing software usually fits 3.
- Ask the four questions for each arrow.

```quiz
Q: Users upload photos and you need small versions. Which design?
A: Number 5, react to a file, with two buckets.
Q: Why must a queue worker handle the same message twice?
A: SQS can deliver a message more than once.
Q: A small server only runs one job at midnight. What is better?
A: EventBridge Scheduler with a Lambda function.
```
