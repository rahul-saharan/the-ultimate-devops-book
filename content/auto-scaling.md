# Auto Scaling

A shop hires more staff before a festival and fewer on normal days. **EC2 Auto Scaling** does this with servers. It adds servers when your app is busy and removes them when it is quiet.

It has a second job that many people forget: if a server breaks, Auto Scaling **replaces it** by itself.

## Three numbers

| Number | Meaning | Example |
|---|---|---|
| **Minimum** | Never go below this | 2 |
| **Desired** | How many you want right now | 2 |
| **Maximum** | Never go above this | 6 |

> [!cost] The maximum protects your wallet
> If a bug or an attack makes your app very busy, Auto Scaling keeps adding servers until the **maximum**. Choose a number whose monthly cost you can accept.

## The parts

```arch
title: Who does what?
size: 6.4x3.9
node: lt "Launch template|what to start" 0.15,0.1 files:purple
node: cw "CloudWatch|CPU is at 80%" 0.15,1.25 cloudwatch
node: asg "Auto Scaling|how many?" 1.9,1.25 autoscaling
group: "2 to 6 servers" 3.2,0 1.9x3.8 asg
node: a "Server|zone A" 3.65,0.4 ec2
node: b "Server|zone B" 3.65,1.55 ec2
node: c "New server|starts now" 3.65,2.7 server:green
node: l "Load balancer" 5.4,1.55 elb
edge: lt > asg rt
edge: cw > asg
edge: asg > c "+1" hl bl
edge: l > a lr
edge: l > b lr
step: lt > asg | The **launch template** is the recipe: image, size, security group, start script.
step: cw > asg | **CloudWatch** says: the servers are busy, 80%. You want 50%.
step: asg > c | The group starts one more server, with the recipe.
step: l > a | The load balancer sends visitors to all healthy servers. The new one is added by itself.
```

- **Launch template:** the recipe for one server (AMI, size, firewall, user data).
- **Auto Scaling group (ASG):** how many servers, and in which subnets.
- **Scaling policy:** when to add or remove.

## Hands-on

```json file=template.json
{
  "ImageId": "ami-0abc1234",
  "InstanceType": "t4g.small",
  "SecurityGroupIds": ["sg-0app12345"],
  "IamInstanceProfile": { "Name": "ec2-ssm" },
  "MetadataOptions": { "HttpTokens": "required" }
}
```

```bash
aws ec2 create-launch-template \
  --launch-template-name web \
  --launch-template-data file://template.json

aws autoscaling create-auto-scaling-group \
  --auto-scaling-group-name web-asg \
  --launch-template 'LaunchTemplateName=web,Version=$Latest' \
  --min-size 2 --desired-capacity 2 --max-size 6 \
  --vpc-zone-identifier "subnet-0aaa1111,subnet-0bbb2222" \
  --target-group-arns arn:aws:elasticloadbalancing:us-east-1:111122223333:targetgroup/web/abc123 \
  --health-check-type ELB --health-check-grace-period 120
```

`--health-check-type ELB` means: also replace a server when the **load balancer** says it is broken, not only when the machine is dead.

### The important pages in the console

```screen
path: EC2 > Auto Scaling groups > web > Edit
title: Settings of a group
panel: Group size
input: Desired capacity = 2 {1}
input: Min desired capacity = 2 {2}
input: Max desired capacity = 6 {3}
panel: Network
select: Availability Zones and subnets = us-east-1a, us-east-1b {4}
panel: Health checks
check: *Turn on Elastic Load Balancing health checks {5}
input: Health check grace period = 120 seconds {6}
panel: Automatic scaling
radio: No scaling policies | *Target tracking scaling policy
select: Metric type = Average CPU utilization
input: Target value = 50 {7}
panel: Instance maintenance policy
radio: *Launch before terminating {8} | Terminate and launch
buttons: Cancel | !Update
---
1. **Desired.** How many servers should run now. The policy changes this number for you.
2. [$] **Min.** Never fewer than this. This is the minimum of your bill.
3. [+] **Max.** Never more than this. It is your protection against a surprise bill.
4. [+] **Zones.** Two or more. The group shares the servers between them.
5. [+] **ELB health checks.** Without it, a server with a crashed app stays, because the machine itself is running.
6. [!] **Grace period.** How long a new server may need to start. If it is too short, servers are killed before they are ready, again and again.
7. **Target value.** Like a thermostat: keep the CPU at about 50%.
8. [+] **Launch before terminating.** First a new one, then the old one goes. You never have too few.
```

## Four ways to scale

| Way | How it works | Use it for |
|---|---|---|
| **Target tracking** | "Keep average CPU near 50%" | Most apps. Start here. |
| **Scheduled** | "10 servers at 9:00, 2 at 19:00" | Office hours, known events |
| **Step** | "Add 1 at 60%, add 3 at 80%" | Special needs |
| **Predictive** | AWS learns your pattern and prepares early | Apps with the same daily pattern |

```json file=cpu50.json
{
  "TargetValue": 50.0,
  "PredefinedMetricSpecification": {
    "PredefinedMetricType": "ASGAverageCPUUtilization"
  }
}
```

```bash
aws autoscaling put-scaling-policy \
  --auto-scaling-group-name web-asg \
  --policy-name keep-cpu-50 \
  --policy-type TargetTrackingScaling \
  --target-tracking-configuration file://cpu50.json
```

Scaling down test servers every night:

```bash
aws autoscaling put-scheduled-update-group-action \
  --auto-scaling-group-name test-asg \
  --scheduled-action-name night-off \
  --recurrence "0 19 * * MON-FRI" --time-zone "Asia/Kolkata" \
  --min-size 0 --desired-capacity 0 --max-size 0
```

## Your servers must be replaceable

Auto Scaling can delete any server at any time. So never keep important things **on** the server:

| Do not keep on the server | Put it here |
|---|---|
| User uploads | S3 |
| Login sessions | ElastiCache or DynamoDB |
| Database | RDS |
| Logs | CloudWatch Logs |

> [!jargon] Stateless
> A server that keeps nothing important is called **stateless**. You can delete it and nobody notices. This is the secret of easy scaling.

> [!mistake] "I terminated it, but it came back!"
> This is Auto Scaling doing its job. It sees one server missing and starts a new one. To really stop, set minimum and desired to 0, or delete the group.

## Release a new version

Make a new version of the launch template, then ask the group to replace servers slowly:

```bash
aws autoscaling start-instance-refresh \
  --auto-scaling-group-name web-asg \
  --preferences MinHealthyPercentage=90
```

## What does it cost?

> [!cost]
> Auto Scaling itself is free. You pay for the servers it starts. Used well, it is one of the best ways to save: an app that needs 6 servers for 8 hours and 2 servers for the rest uses 80 server-hours a day, not 144. That is 44% less.

## Clean up

```bash
aws autoscaling delete-auto-scaling-group \
  --auto-scaling-group-name web-asg --force-delete
aws ec2 delete-launch-template --launch-template-name web
```

`--force-delete` also terminates the servers in the group.

> [!exercise] Play it through
> A group has minimum 2, desired 2, maximum 6. The rule is "keep the CPU at 50%".
>
> 1. The CPU goes up to 100% on both servers. How many servers do you get?
> 2. The program has an endless loop. Each server is always at 100% CPU. What happens, and what stops it?
> 3. You repair a setting by hand on one server. The next day it is gone. Why?
> 4. At night there are no visitors. How do you save more?
>
> **Answers:** 1. About 4. Double the work for the goal, so double the servers. 2. The group grows to 6, and the maximum stops it. More servers do not help against a bug. This is why you also need an alarm for "at the maximum". 3. The group replaced the server, with the launch template. Change the template, not the server. 4. Minimum 1 at night with a schedule. Do this only if one short break is no problem.

## Summary

- Auto Scaling changes the number of servers and replaces broken ones.
- Set minimum, desired and maximum. The maximum limits your cost.
- Start with target tracking on 50% CPU.
- Keep nothing important on the servers.

```quiz
Q: Which number protects you from a very big bill?
A: The maximum size.
Q: You terminate a server in an Auto Scaling group and a new one appears. Why?
A: The group keeps the desired number of servers. Lower the desired and minimum numbers, or delete the group.
Q: Where should user uploads be saved?
A: In S3, because any server can be deleted at any time.
```
