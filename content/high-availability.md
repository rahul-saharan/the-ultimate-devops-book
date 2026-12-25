# High Availability and Disaster Recovery

Two different questions:

- **High availability (HA):** one server breaks at 3 in the morning. Do users notice?
- **Disaster recovery (DR):** everything is gone: a fire, a bad delete, an attacker. How do we come back?

You need an answer to both.

## What do the nines mean?

| Promise | Down per year |
|---|---|
| 99% | 3.7 days |
| 99.5% | 1.8 days |
| 99.9% | 8.8 hours |
| 99.95% | 4.4 hours |
| 99.99% | 53 minutes |

Each extra nine costs much more. Most small companies are happy with **99.9%**. Do not promise 99.99% without knowing the price.

### Chains are weaker, copies are stronger

- If your app needs **three** services, and each works 99.9% of the time, all three together work about **99.7%**.
- If you have **two copies** and each works 99% of the time, at least one works **99.99%** (if they fail independently).

> [!key] So: fewer things in a row, more things side by side.

## High availability: two of everything

```arch
title: One zone can fail
size: 6.4x4.2
node: u "Users" 0,1.4 users
node: l "Load balancer|in 2 zones" 1.4,1.4 elb
group: "Zone A" 2.95,0 3.4x1.95 az
group: "Zone B" 2.95,2.1 3.4x1.95 az
node: s1 "Server" 3.2,0.4 ec2
node: d1 "Database|main" 4.95,0.4 rds
node: s2 "Server" 3.2,2.5 ec2
node: d2 "Database|standby" 4.95,2.5 r_standby
edge: u > l
edge: l > s1
edge: l > s2
edge: s1 > d1
edge: s2 > d1 rl
edge: d1 > d2 "copies" dashed
step: l > s1 | Visitors go to servers in **two** zones.
step: s1 > d1 | Both servers write to the main database.
step: d1 > d2 | Each change is copied **at once** to the standby in the other zone.
step: l > s2 | Zone A loses power. The load balancer sends everybody to zone B.
step: d2 | The standby becomes the main database, after 1 to 2 minutes, with the same name. No data is lost.
```

| Part | What to do |
|---|---|
| Servers | At least 2, in 2 zones, with Auto Scaling |
| Load balancer | It uses 2 zones already. Add good health checks. |
| Database | Multi-AZ |
| Files | S3 keeps copies in 3 zones by itself |
| Login data | Do not keep it on the server. Use DynamoDB or ElastiCache. |

Lambda, DynamoDB, S3, SQS and API Gateway already use several zones. With serverless, you get HA without work.

### Can the other zone carry it all?

You have two servers, each 70% busy. One dies. The other now has 140% of the work, and it dies too.

> [!mistake] Two servers that are both full
> With two zones, each one should stay **under 50%**. With three zones, under 66%. So three smaller servers are often cheaper than two big ones.

### Let small things fail alone

If the "you may also like" box is broken, the shop must still sell. Use a short **timeout** (1 or 2 seconds), try again a few times with a longer pause each time, and then show the page without the box.

## Disaster recovery: two numbers

```mermaid
flowchart LR
    B["Last backup<br/>02:00"] -->|"RPO: data you lose"| D["Disaster<br/>09:00"]:::bad -->|"RTO: time you are down"| R["Working again<br/>13:00"]:::ok
```

| Name | Question | In the picture |
|---|---|---|
| **RPO**, recovery **point** | How much data can we lose? | 7 hours |
| **RTO**, recovery **time** | How long can we be down? | 4 hours |

Ask the business, not the engineers. "What does one hour without the shop cost?" If the answer is $100, do not build a $5,000 plan.

## Four plans

| Plan | How | RTO | Cost |
|---|---|---|---|
| **1. Backup and restore** | Copy backups to another Region. Build again when needed. | Hours | Very low |
| **2. Pilot light** | The database copy runs. The servers are off. | Under an hour | Low |
| **3. Warm standby** | A small full copy always runs | Minutes | Medium |
| **4. Active-active** | Two Regions serve users all the time | Almost zero | Double or more |

> [!tip] For most companies
> High availability in **one Region with two or three zones**, plus **plan 1** in a second Region and a second account. This is good and cheap.

## What are you protecting against?

| Problem | What helps | What does **not** help |
|---|---|---|
| A server dies | Auto Scaling | |
| A zone fails | Multi-AZ | One zone with a big server |
| **Someone deletes a table** | **Backups** | **Multi-AZ**: the delete is copied in a moment |
| An attacker deletes everything | Backups in another **account**, locked | Backups in the same account |
| A Region fails | A copy in another Region | More zones |
| A bad deploy | Fast rollback | More servers |

> [!warning] A copy is not a backup
> Multi-AZ and replicas copy your **mistakes** too. You need both: copies for failures and backups for mistakes.

## Test it, or it does not work

A backup that you never restored is only a hope.

**Every three months:**

1. Restore the database to a new one, with another name.
2. Connect the app to it. Is the data right?
3. Measure the time. This is your **real** RTO.
4. Delete the test copy.

```bash
aws rds restore-db-instance-to-point-in-time \
  --source-db-instance-identifier shop-db \
  --target-db-instance-identifier shop-db-test \
  --use-latest-restorable-time
```

**Also test HA:** force the database to change to the other zone, in a quiet hour.

```bash
aws rds reboot-db-instance --db-instance-identifier shop-db --force-failover
```

The app should have an error for a minute or two and then continue **by itself**. **AWS Fault Injection Service** can do planned tests like this, for example "lose one zone".

## A one-page plan

Write it now, while everything is calm. Print it. If AWS is down, can you still open the document?

```text
WHO decides:       Asha (phone), then Ravi (phone)
WHERE backups are: backup account, Region us-west-2, vault "shop"
HOW to rebuild:    git repo "shop-infra", README, about 40 minutes
HOW to restore DB: steps 1 to 6
WHO tells customers, and where: status page, email
LAST TESTED:       2026-10-14, took 2 h 10 min
```

## What does it cost?

| Step | Extra per month, small app |
|---|---|
| Second server `t4g.small` | about $17 |
| Load balancer with IPs | about $24 to $30 |
| RDS Multi-AZ | the database price again |
| Backups of 50 GB copied to another Region | about $6 |

> [!exercise] Calculate
> 1. Your app needs a load balancer (99.99%), servers (99.9%) and a database (99.95%). About how good is the whole?
> 2. You have two zones, and each one has 3 servers at 70% CPU. One zone fails. What happens?
> 3. The backup runs at 02:00. The disk dies at 23:00. How much data is lost, and what is the name for it?
> 4. The shop earns $300 an hour. A second Region costs $2,500 a month. Your Region was down for 4 hours in the last three years. Is it worth it?
>
> **Answers:** 1. Multiply: about 99.84%. This is 14 hours a year. A chain is always weaker than its weakest part. 2. The other three get double the work: 140%. They fail too. Each zone must be able to do the work alone. 3. 21 hours of data. This is the real RPO. For databases, use *point in time recovery*: 5 minutes. 4. No. 4 hours × $300 = $1,200 in three years, against $90,000. Good backups in a second Region cost a few dollars.

## Summary

- HA is for small failures, with no pause. DR is for big ones, to come back.
- Use two or three zones, and keep each one half empty.
- RPO is lost data. RTO is lost time. Ask the business.
- Copies are not backups.
- Test the restore every three months.

```quiz
Q: Someone runs DELETE without WHERE. Does Multi-AZ help?
A: No. The delete is copied at once. You need a backup.
Q: Your backup runs once a day. What is the worst RPO?
A: About 24 hours of data.
Q: Two servers are each 80% busy. Is this highly available?
A: No. If one fails, the other cannot do all the work.
```
