# The Free Tier, Explained

"AWS is free for beginners" is half true. This chapter explains exactly what is free, for how long, and where the traps are.

> [!warning] Old videos are wrong now
> AWS changed the Free Tier in **July 2025**. Old videos say "12 months free, 750 hours of t2.micro". That applies only to accounts opened **before 15 July 2025**. New accounts use **credits**.

## What new accounts get today

```mermaid
flowchart TD
    A[New AWS customer] --> B["$100 credit at sign-up"]:::ok
    B --> C["Up to $100 more<br/>for 5 small tasks, $20 each"]:::ok
    A --> D[Always-free services]:::ok
    A --> E{Which plan?}
    E --> F["Free plan<br/>cannot be charged"]:::ok
    E --> G["Paid plan<br/>charged after credits"]:::hl
```

### 1. Credits

Credits are like a gift card. AWS subtracts your usage from the card first.

- **$100** when you create the account.
- **$20** for each of five tasks, up to **$100** more. Look for the **Explore AWS** box on the console home page. One task, for example, is to launch an EC2 server and then terminate it.
- Credits **expire**. AWS pages say 6 or 12 months in different places, so check the real date: **Billing**, then **Credits**.

### 2. Free plan or paid plan

| | **Free plan** | **Paid plan** |
|---|---|---|
| Can AWS charge your card? | **No** | Yes, when credits are used up |
| How long | 6 months, or until credits are used | No end |
| All services? | No. Some that could use up credits fast are blocked. | Yes |
| At the end | Account closes. You have **90 days** to upgrade and get your data back. | Nothing happens |

> [!key] For learning, stay on the free plan
> On the free plan, a mistake costs you **credits**, not money. It is the safest way to learn AWS. Upgrade only when you have a real project.

### 3. Always free

Some services have a free amount **every month, forever**, on both plans:

| Service | Free every month |
|---|---|
| Lambda | 1 million requests and 400,000 GB-seconds |
| DynamoDB | 25 GB of storage |
| CloudFront | 1 TB out and 10 million requests (pay as you go) |
| Data out to the internet | 100 GB |
| SQS | 1 million requests |
| SNS | 1 million publishes |
| CloudWatch | 10 custom metrics, 10 alarms, 5 GB of logs |
| Step Functions | 4,000 steps (standard) |
| Cognito | 10,000 active users with direct or social login |
| CodeBuild | 100 build minutes |
| EventBridge Scheduler | 14 million runs |

This list is why a **serverless** project can really cost $0 for a small number of users.

### 4. Free trials

Some services give a short trial, for example GuardDuty for 30 days. After the trial, normal prices start **without asking you**. Write the end date in your calendar.

## What does $100 of credits buy?

| What you run all month | Uses per month | $100 lasts |
|---|---|---|
| One `t4g.micro` with 20 GB disk and public IP | $11.38 | About 8 months, but the free plan ends at 6 |
| The same plus a `db.t4g.micro` database | $25.36 | About 4 months |
| The same plus a NAT gateway | $61.86 | About 7 weeks |
| An EKS cluster with two `t3.medium` servers | about $140 | About 3 weeks |

Look at the third line. **One NAT gateway eats more than the server and the database together.**

## If you have an older account

Accounts opened before 15 July 2025 had the old 12-month offer: 750 hours a month of a small EC2 server, 750 hours of a small RDS database, 5 GB of S3 and more. These 12 months are over now. Only the always-free amounts are left. If your old account still has a "free" server running, **you are paying for it**.

## Watch your usage

```screen
path: Billing and Cost Management > Free Tier
region: Global
title: How much is left?
alert: info Your free plan ends in 112 days, or when your credits are used up.
buttons: Upgrade plan {1}
info: Credits remaining = $143.80 {2}
table: Service | Usage | Limit | Used | Forecast
row: AWS Lambda | 1,200 requests | 1,000,000 | 0.1 % | 0.2 %
row: Amazon CloudFront | 40 GB | 1,024 GB | 4 % | 6 %
row: *(wait) Amazon CloudWatch {3} | 4.4 GB logs | 5 GB | 88 % | 131 % {4}
---
1. [$] **Upgrade plan.** Change to the paid plan. Your credits stay, but after them, your card pays. Set a budget first.
2. **Credits.** They end after 12 months at the latest, also when something is left.
3. **Services with a limit.** Click one to see the details.
4. [!] **Forecast.** Over 100% means: before the end of the month, you leave the free part. Look at what writes so many logs.
```

- **Console home:** the **Cost and usage** box shows credits and days left.
- **Billing**, then **Free Tier:** shows how much of each free amount you used.
- **By command:**

```bash
aws freetier get-account-plan-state
```

```output
{
    "accountPlanType": "FREE",
    "accountPlanStatus": "ACTIVE",
    "accountPlanRemainingCredits": { "amount": 87.4, "unit": "USD" },
    "accountPlanExpirationDate": "2027-06-21T00:00:00Z"
}
```

## Seven free tier traps

1. **Free amounts are per account or organization, not per server.** Ten functions share the same 1 million requests.
2. **"Always free" has a limit.** Above it, you pay the normal price.
3. **Credits do not cover everything.** Domain names and most Marketplace products are not covered.
4. **Joining an organization** changes a free plan account to a paid plan and stops new credits.
5. **You cannot go back** from the paid plan to the free plan.
6. **Trials end silently.**
7. **A second account does not give new credits.** The offer is for new customers. If you had an account before, you get no credits.

## Before the free plan ends

Do this in month five:

1. Decide: keep or delete?
2. **To delete:** download your data and let the account close.
3. **To keep:** first remove everything you do not need. Then set a [budget](#/ch/budgets-alerts), or a spend limit if your account has it. **Then** upgrade.

> [!mistake] Upgrading with old practice things still running
> On the free plan you did not feel the cost. After the upgrade, those servers use the last credits and then your card. Clean up **before** you upgrade.

> [!exercise] Is it free?
> You have a new account with the free plan and $100 of credits.
>
> 1. A `t4g.micro` server for a whole month
> 2. A NAT gateway "only to try", forgotten for two months
> 3. 500,000 Lambda requests a month, very short
> 4. The credits are finished after four months. What happens?
> 5. You move to the paid plan. An old test database is still running. What happens?
>
> **Answers:** 1. It uses credits, about $11 with disk and address. 2. $66 of your $100 are gone. 3. Free for ever, also without credits. 4. Your things stop, but no bill comes. You have some time to move to the paid plan and keep your data. 5. From now on, it costs real money. Clean up **before** you change the plan.

## Summary

- New accounts get up to $200 in credits, not 12 free months.
- The free plan cannot charge you. It ends after 6 months or when credits are used.
- Always-free amounts stay forever, and serverless projects can live inside them.
- Clean up before you upgrade.

```quiz
Q: A video from 2023 says you get 750 free hours of EC2 for a year. Is it true for a new account?
A: No. New accounts get credits. The 12-month offer was for accounts opened before 15 July 2025.
Q: What happens on the free plan when your credits are finished?
A: Your account closes and you are not charged. You have 90 days to upgrade and get your data back.
Q: Which resource can eat $100 of credits very fast?
A: A NAT gateway, an EKS cluster, or a large server or database.
```
