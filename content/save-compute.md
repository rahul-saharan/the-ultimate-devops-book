# Save on Servers and Compute

Servers are the biggest cost for most teams. They are also the easiest place to save. This chapter gives you seven steps, **in the right order**.

```mermaid
flowchart TB
    A["1. Delete what nobody uses"]:::ok --> B["2. Turn off at night"]:::ok
    B --> C["3. Choose the right size"] --> D["4. Move to newer and ARM types"]
    D --> E["5. Scale with the traffic"] --> F["6. Use Spot where it is safe"]
    F --> G["7. Buy a Savings Plan"]:::hl
```

> [!key] Why the order matters
> If you buy a Savings Plan first, you promise to pay for servers that you could have deleted. **Clean first, promise last.**

## Step 1: delete what nobody uses

Find servers that are running, with their age:

```bash
aws ec2 describe-instances \
  --filters Name=instance-state-name,Values=running \
  --query "Reservations[].Instances[].[InstanceId,InstanceType,LaunchTime,Tags[?Key=='Name']|[0].Value]" \
  --output table
```

This shows only one Region. Repeat it for all of them:

```bash
for r in $(aws ec2 describe-regions --query "Regions[].RegionName" --output text); do
  echo "== $r"
  aws ec2 describe-instances --region "$r" \
    --filters Name=instance-state-name,Values=running \
    --query "Reservations[].Instances[].[InstanceId,InstanceType]" --output text
done
```

Is a server really used? Look at its processor for two weeks:

```bash
aws cloudwatch get-metric-statistics \
  --namespace AWS/EC2 --metric-name CPUUtilization \
  --dimensions Name=InstanceId,Value=i-0abc1234 \
  --start-time 2026-12-01T00:00:00Z --end-time 2026-12-15T00:00:00Z \
  --period 86400 --statistics Average Maximum
```

If the **maximum** is under 5% for two weeks, probably nobody uses it. Ask the owner. If nobody answers, **stop** it first. Wait two weeks. Then make a snapshot and terminate it.

> [!tip] The scream test
> Not sure who uses a server? Stop it (do not delete it) and wait. If someone calls, start it again. If nobody calls for two weeks, you can delete it.

> [!warning] A stopped server is not free
> You stop paying for the server, but you still pay for its **disk**, and for an **Elastic IP** if it has one.

## Step 2: turn off at night

A week has 168 hours. An office uses a test server about 50 hours a week. The other 118 hours, it works for nobody.

| Schedule | Hours per month | Cost of one `m7g.large` |
|---|---|---|
| Always on | 730 | $59.57 |
| Monday to Friday, 10 hours a day | about 217 | $17.71 |
| **Saving** | | **70%** |

The simple way is **EventBridge Scheduler**. It can stop a server without any code:

```bash
aws scheduler create-schedule \
  --name stop-test-server \
  --schedule-expression "cron(0 19 ? * MON-FRI *)" \
  --schedule-expression-timezone "Asia/Kolkata" \
  --flexible-time-window Mode=OFF \
  --target '{
    "Arn": "arn:aws:scheduler:::aws-sdk:ec2:stopInstances",
    "RoleArn": "arn:aws:iam::111122223333:role/scheduler-ec2",
    "Input": "{\"InstanceIds\":[\"i-0abc1234\"]}"
  }'
```

Create a second one with `startInstances` for the morning. The role needs permission for `ec2:StopInstances` and `ec2:StartInstances`. 

If you have many servers, stop them **by tag**. You build this in [Project 4](#/ch/project-cost-guard).

What else can sleep at night?

- **RDS databases:** can be stopped, but AWS **starts them again after 7 days**.
- **Aurora Serverless:** can pause by itself, down to zero.
- **ECS services:** set the number of tasks to 0.
- **Auto Scaling groups:** use a scheduled action with minimum and desired 0.

## Step 3: the right size

Most servers are too big. People choose a large one "to be safe" and never check again. **One size smaller costs half.**

Do not guess. Use **AWS Compute Optimizer**. It is free. It looks at your real use and gives advice for EC2, Auto Scaling groups, EBS, Lambda, ECS on Fargate and RDS.

```bash
aws compute-optimizer update-enrollment-status --status Active
# wait up to 24 hours, then:
aws compute-optimizer get-ec2-instance-recommendations \
  --query "instanceRecommendations[].[instanceArn,finding,currentInstanceType,recommendationOptions[0].instanceType]" \
  --output table
```

> [!warning] It cannot see memory by itself
> AWS sees processor, network and disk from the outside. It cannot see memory inside your server. Install the **CloudWatch agent** to send memory use. Without it, you might choose a server that is too small.

Rules for a safe change:

1. Average processor under 20% and peak under 50% → go one size down.
2. Memory is the limit, not processor → change the family (`r` has more memory), not the size.
3. Change **one** step, wait one week, check again.

## Step 4: newer and ARM types

Newer server types often give more speed for the same money. **Graviton** (ARM) types have a `g` in the name.

| Same size, 2 vCPU and 8 GB | Per month | |
|---|---|---|
| `m7i.large` (Intel) | $73.58 | |
| `m7g.large` (Graviton) | $59.57 | 19% less |

Most Linux programs work on ARM without changes: Python, Node.js, Java, Go, PHP, Nginx, PostgreSQL, Docker images with an ARM version. Windows does **not** run on Graviton. Some old closed programs do not either. Test first.

The easiest places to move are the ones where AWS runs the software: **RDS, ElastiCache, Lambda and Fargate**. For Lambda, it is one setting (`arm64`), and it costs 20% less per second.

## Step 5: scale with the traffic

Do not run ten servers all day because you need ten at lunch. Use [Auto Scaling](#/ch/auto-scaling):

- Average need of 4 servers instead of a fixed 10 = **60% less**.
- Always set a **maximum**, to protect the bill.
- For very uneven traffic, think about Lambda. Zero visitors cost zero.

## Step 6: Spot

Use Spot for test servers, builds, reports, video and part of your web servers. See [Ways to Pay](#/ch/ways-to-pay) for the rules. Discounts can reach 90%.

## Step 7: Savings Plan

Now your use is clean and steady. Buy a **1-year Compute Savings Plan** for the base. This gives about 25% to 35% off for many server types, and up to 66% with longer terms.

## All steps together: an example

A team has 10 `m7i.large` servers, always on: **$735.80 a month**.

| Step | What they do | New cost |
|---|---|---|
| Start | 10 × `m7i.large` | $735.80 |
| 1. Delete | 2 were unused | $588.67 |
| 2. Schedule | 3 are test servers, 217 h a month | $433.54 |
| 4. ARM | All become `m7g.large` | $350.96 |
| 7. Savings Plan | 27% off the 5 that always run | **$271.79** |

This is **63% less**, with the same website and no new code.

## Lambda

- **Memory:** more memory also gives more processor. A function with double memory can be more than twice as fast, and then it costs **less**. Test some values with the free tool *AWS Lambda Power Tuning*.
- **ARM:** 20% cheaper.
- **Do not wait inside a function.** If it waits 5 seconds for another system, you pay for 5 seconds. Use [Step Functions](#/ch/step-functions) or a queue for waiting.
- **Timeout:** set it close to the real need, so that a stuck function does not run for 15 minutes.

## Containers

- **Fargate:** the task size is what you pay, even if the app uses 10% of it. Check the real use and make tasks smaller.
- **EKS:** put many small apps in one cluster. Each cluster costs $73 a month before any work. Keep the Kubernetes version up to date, because old versions cost **six times** more ($0.60 per hour).

> [!exercise] Save step by step
> A company has: four production servers `m6i.xlarge` ($140 each, CPU about 15%), three test servers `m6i.large` ($70 each) that run day and night, and one server that nobody knows.
>
> 1. What do they pay now, without the unknown one?
> 2. In which order do you work?
> 3. What is a good price after all steps, without a Savings Plan?
> 4. What do you do with the unknown server?
>
> **Answers:** 1. $560 + $210 = $770 a month. 2. Delete, switch off at night, the right size, ARM, and only then a Savings Plan. 3. Test only in office hours: $210 → about $63. Production one size smaller: $560 → $280, and on `m7g.large` about $60 each: $240. Together about **$303**, so 60% less. 4. Look at the network traffic and at CloudTrail, ask the team, and make a snapshot. Then **stop** it for two weeks. If nobody calls, delete it.

## Summary

- Order: delete, schedule, right-size, ARM, scale, Spot, Savings Plan.
- Turning off test servers outside office hours saves about 70%.
- One size smaller costs half.
- Compute Optimizer is free. Add the CloudWatch agent so that it knows the memory use.

```quiz
Q: Why should you not buy a Savings Plan as the first step?
A: You would promise to pay for servers that you might delete or make smaller later.
Q: You stopped a server. What do you still pay for?
A: The disk (EBS), snapshots, and an Elastic IP address if it has one.
Q: What does the letter g in m7g mean, and why does it matter?
A: Graviton, the ARM processor made by AWS. It is usually about 20% cheaper than a similar Intel server.
```
