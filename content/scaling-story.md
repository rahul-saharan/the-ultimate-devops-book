# From 1 User to 1 Million

One app, five steps. In each step the app grows, something breaks, and you fix **only that**. You also see the monthly cost.

> [!key] Do not build step 5 on day one
> Most apps never need step 4. A design for a million users is slow to build and expensive to run. Build for today, and know the next step.

The app: a shop where people look at products and order. Costs are rounded, for Virginia.

## Step 1: the first 100 users, about $11 a month

```arch
title: 100 users: one server
size: 4.4x1.7
node: u "Users" 0.2,0.15 users
node: s "t4g.micro|app and database" 2.8,0.15 ec2
edge: u > s
```

One small server with everything on it. Server $6.13, IP $3.65, disk $1.60.

**Good:** simple and cheap. **Risk:** if the server dies, the data is gone.

**Do from the first day:** daily backups to S3, a budget, and code in Git.

*The serverless version of this step costs about $1.*

## Step 2: 1,000 users, about $32 a month

**What broke:** the database and the app fight for memory. A deploy stops the shop. You are afraid to lose the data.

```arch
title: 1,000 users: move the data out
size: 6x2.9
node: u "Users" 0,0.1 users
node: c "CloudFront" 1.7,0.1 cloudfront
node: s "t4g.small|only the app" 3.4,0.1 ec2
node: d "RDS|db.t4g.micro" 5,0.1 rds
node: f "S3|images" 1.7,1.6 s3
edge: u > c
edge: c > s
edge: s > d
edge: c > f
```

**What you change:**

1. The database moves to **RDS**. You get automatic backups.
2. Images move to **S3**.
3. **CloudFront** goes in front. The first TB is free.

## Step 3: 10,000 users, about $175 a month

**What broke:** the server restarts at noon, and the shop is down for four minutes. You lose orders.

```arch
title: 10,000 users: two of everything
size: 6.4x3.9
node: u "Users" 0,1.2 users
node: c "CloudFront" 1.2,1.2 cloudfront
node: l "Load balancer" 2.5,1.2 elb
group: "Zone A" 3.75,0 2.6x1.85 az
group: "Zone B" 3.75,1.95 2.6x1.85 az
node: a "t4g.small" 3.9,0.35 ec2
node: b "t4g.small" 3.9,2.3 ec2
node: d "RDS Multi-AZ|db.t4g.medium" 5.25,0.35 rds
node: s "Standby" 5.25,2.3 r_standby
edge: u > c
edge: c > l
edge: l > a
edge: l > b
edge: a > d
edge: d > s "copies" dashed
```

**What you change:**

1. **Two servers** in two zones, behind a **load balancer**.
2. **Multi-AZ** for the database.
3. Login sessions move **out** of the server, for example to DynamoDB.
4. Logs, alarms, and CI/CD.

> [!note] The biggest jump
> From $32 to $175. You do not pay for speed here. You pay for **sleeping well**. Do it when one hour of downtime costs you more than this.

More than half of it is the Multi-AZ database ($94.90 + $11.50 storage).

## Step 4: 100,000 users, about $1,100 a month

**What broke:** on Friday evening, pages take 6 seconds. The database is at 95%. Order emails make the checkout slow.

```arch
title: 100,000 users: cache, copies and a queue
size: 6.4x4.1
node: u "Users" 0,1.25 users
node: c "CloudFront|and WAF" 1.2,1.25 cloudfront
node: l "Load balancer" 2.5,1.25 elb
node: a "Auto Scaling|4 x m7g.large" 3.9,1.25 autoscaling
node: r "Cache" 5.4,0 elasticache
node: d "RDS Multi-AZ|and read replica" 5.4,1.25 rds
node: q "SQS" 3.9,2.6 sqs
node: w "Workers|Lambda" 5.4,2.6 lambda
edge: u > c
edge: c > l
edge: l > a
edge: a > r tl
edge: a > d
edge: a > q
edge: q > w
step: a > r | First ask the **cache**. Most answers are there, and the database rests.
step: a > d | The rest goes to the database. Reports and lists read from the **replica**.
step: a > q | Slow work, such as emails and invoices, goes into a **queue**.
step: q > w | Workers do it in the background.
```

**What you change, in this order:**

1. **Find the slow queries** and add indexes. This is free and often enough for months.
2. **A cache** (ElastiCache) for products that everyone looks at.
3. **Auto Scaling** for busy hours.
4. **A read replica** for lists and search.
5. **A queue**: the checkout only saves the order. Emails and invoices are done later by Lambda.

| Part | About |
|---|---|
| Database, Multi-AZ, 200 GB | $292 |
| 4 servers `m7g.large` | $238 |
| CloudFront, 3 TB | $174 |
| Read replica | $146 |
| 2 NAT gateways | $82 |
| Load balancer | $53 |
| WAF, cache, logs, files, disks | $124 |
| **Total** | **$1,109** |

After three months with steady use, a Savings Plan takes away about $60 from the servers.

## Step 5: 1 million users, about $6,100 a month

**What broke:** writes are now the problem. One database can only take so much. Also, 30 developers stand in each other's way.

```arch
title: 1 million users: several services, each with its own data
size: 6.4x4.2
node: u "Users" 0,1.2 users
node: l "Load balancer|and CloudFront" 1.4,1.2 elb
node: p "Products" 3,0 container:blue
node: o "Orders" 3,1.2 container:orange
node: b "Basket" 3,2.4 container:teal
node: ca "Cache, Aurora" 4.5,0 aurora
node: au "Aurora" 4.5,1.2 aurora
node: dy "DynamoDB" 4.5,2.4 dynamodb
edge: u > l
edge: l > p
edge: l > o
edge: l > b
edge: p > ca
edge: o > au
edge: b > dy
step: l > p | Each service belongs to one team. The products are read very often, so they have a cache.
step: l > o | Orders need exact data: a relational database.
step: l > b | The basket changes all the time, and is always looked up by the user: DynamoDB.
step: o | When an order is placed, the service sends an **event** to EventBridge. Invoices, emails and statistics listen to it.
```

**What you change:**

1. **Aurora**, with several readers.
2. The basket and sessions use **DynamoDB**.
3. The app is split into a few **services**, each with its own team and data.
4. Services talk through **events**.
5. Separate accounts for each team, and cost reports for each service.

| Part | About |
|---|---|
| CloudFront, 30 TB | $2,422 |
| Aurora, 3 × `db.r8g.xlarge`, 1 TB | $1,409 |
| 16 servers `m7g.large`, with Savings Plan | $700 |
| WAF, 500 million requests | $308 |
| Cache | $277 |
| Load balancer | $250 |
| Logs, files, NAT, workers | $780 |
| **Total** | **$6,146** |

Two lines are special now: **data out** and **database**. At this size, talk to AWS about a private price for CloudFront, or look at the flat-rate plans. Smaller images alone could save $1,000.

## The full picture

| Step | Users | Per month | Per 1,000 users |
|---|---|---|---|
| 1 | 100 | $11 | $110 |
| 2 | 1,000 | $32 | $32 |
| 3 | 10,000 | $175 | $17.50 |
| 4 | 100,000 | $1,109 | $11.09 |
| 5 | 1,000,000 | $6,146 | $6.15 |

The bill goes up, but each user becomes **cheaper**. This is what you want to see.

> [!warning] Your numbers will be different
> A video app sends far more data. A chat app writes far more. Use this for the **order of the steps**, not for the exact cost.

## The rules behind the story

1. **Measure first.** Fix the slowest part, not the most interesting one.
2. **Index → cache → replica → bigger → split.** In this order.
3. **Keep servers stateless.** Then you can add and remove them freely.
4. **Do slow work later**, with a queue.
5. **Managed services** buy you time.
6. **Services (microservices) are for many teams**, not for many users. With five developers, one app is better.

## The same story, serverless

| Step | Servers | Serverless |
|---|---|---|
| 100 users | $11 | about $1 |
| 10,000 users | $175 | about $20 to $50 |
| 1,000,000 users | $6,146 | Depends on the app. Compare again. |

With Lambda, DynamoDB and CloudFront, steps 2, 3 and part of 4 need almost no work. For a **new** app with a small team, look at this first.

> [!exercise] Which step are you on?
> 1. A shop with 800 users runs on one server, with the database on it. The server dies. What is lost, and which step repairs this?
> 2. The site is slow at 5,000 users. The boss wants a server that is four times bigger. What do you do before?
> 3. A startup with 300 users builds 14 microservices on Kubernetes. What do you think?
> 4. Calculate the cost for each user at step 3 ($175, 10,000 users) and at step 5 ($6,100, 1 million).
>
> **Answers:** 1. Everything since the last backup. Step 2 puts the database on RDS with automatic backups. 2. Look for the slowest query. One index often helps more than a server for four times the price. See [Run a Database](#/ch/db-operate). 3. They built step 5 for the traffic of step 1. They pay with time, which is their most valuable thing. 4. 1.75 cents and 0.6 cents. If your cost per user goes **up** while you grow, something is wrong.

## Summary

- Build for today, and know the next step.
- Step 3 is about not failing. Step 4 is about speed. Step 5 is about teams and writes.
- Find slow queries before you buy bigger servers.
- The cost per user should go down as you grow.

```quiz
Q: The site is slow and the database is at 95%. What do you try first?
A: Find slow queries and add indexes. It is free.
Q: Why does step 3 cost so much more than step 2?
A: You pay for a second copy of everything: servers, database and a load balancer.
Q: When do microservices make sense?
A: When many teams get in each other's way, not just because there are many users.
```
