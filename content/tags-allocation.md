# Tags: Who Spent This?

Your bill says "EC2: $900". Is that the website, the mobile app or a test that someone forgot? AWS cannot know. You must **label** things. In AWS, a label is called a **tag**.

A tag has two parts, a **key** and a **value**:

```text
project = website
env     = production
owner   = asha
```

Think of a shared fridge. Without names on the boxes, nobody knows whose food is old, and nobody throws it away.

## A small set of good tags

Do not create twenty tags. Four are enough at the start:

| Key | Example values | Question it answers |
|---|---|---|
| `project` | `website`, `mobile-api` | What is it for? |
| `env` | `production`, `test`, `dev` | Can we turn it off at night? |
| `owner` | `asha`, `team-data` | Who do we ask? |
| `delete-after` | `2027-01-15`, `never` | Can we delete it? |

> [!key] Write tags the same way every time
> `Project`, `project` and `PROJECT` are **three different tags**. `prod` and `production` are two different values. Choose small letters, write the list down, and use it everywhere.

## Add tags

When you create something:

```bash
aws ec2 run-instances --image-id ami-0abc1234 --instance-type t4g.micro \
  --tag-specifications \
  'ResourceType=instance,Tags=[{Key=project,Value=website},{Key=env,Value=test},{Key=owner,Value=asha}]' \
  'ResourceType=volume,Tags=[{Key=project,Value=website},{Key=env,Value=test},{Key=owner,Value=asha}]'
```

Later, for many things at once:

```bash
aws resourcegroupstaggingapi tag-resources \
  --resource-arn-list \
    arn:aws:ec2:us-east-1:111122223333:instance/i-0abc1234 \
    arn:aws:s3:::my-bucket-name \
  --tags project=website,env=production
```

The console has **Tag Editor**, under Resource Groups. It searches all Regions and lets you fix many resources together.

> [!mistake] The disk has no tag
> When you tag a server, its disk is **not** tagged by itself. Tag both, as in the first example. Snapshots also need tags.

## The step everyone forgets: activate

Tags do not show in billing until you **activate** them.

1. Open **Billing and Cost Management**, then **Cost allocation tags**.
2. Find `project`, `env` and `owner`.
3. Select them and choose **Activate**.

It can take up to 24 hours. Activation normally works from now on, so do it early. You can also ask AWS to **backfill** (go back) up to 12 months for a tag that was already on the resources.

```bash
aws ce update-cost-allocation-tags-status \
  --cost-allocation-tags-status \
  TagKey=project,Status=Active TagKey=env,Status=Active TagKey=owner,Status=Active
```

Now open Cost Explorer and group by **Tag: project**. You see the cost of each project.

```mermaid
flowchart LR
    A[Tag resources] --> B[Activate in Billing]:::hl --> C[Wait 24 hours] --> D[Group by tag in Cost Explorer]:::ok
```

## What about things with no tag?

Cost Explorer shows them as **No tag key**. At the start this may be half of your bill. That is normal. Look at the largest items and tag them. A good goal is **80% to 90%** tagged. You will never reach 100%, because some charges cannot have tags.

Find servers with no `project` tag:

```bash
aws ec2 describe-instances \
  --query "Reservations[].Instances[] | [?!not_null(Tags[?Key=='project'].Value | [0])].[InstanceId,InstanceType,LaunchTime]" \
  --output table
```

## Make tags happen by themselves

People forget. Use tools that do not:

| Method | How it helps |
|---|---|
| **Terraform `default_tags`**, or tags on a CloudFormation stack | Everything created by the code gets the tags |
| **Tag policies** (Organizations) | Check spelling and allowed values |
| **An IAM rule** | "You cannot start a server without a `project` tag" |
| **A weekly report** | A list of resources with no tags, sent to the team |

An IAM rule that asks for a tag:

```json file=require-tag.json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "NeedProjectTag",
      "Effect": "Deny",
      "Action": "ec2:RunInstances",
      "Resource": "arn:aws:ec2:*:*:instance/*",
      "Condition": { "Null": { "aws:RequestTag/project": "true" } }
    }
  ]
}
```

## Accounts are the best tag

For big things, do not depend on tags. Give **production** and **test** their own accounts. Then every charge belongs to one of them, with nothing to forget. Use tags for the details inside an account.

## Cost Categories: groups for people

The finance team does not want to see 40 tag values. **Cost Categories** put things together under a simple name:

- "Shop" = account A + tag `project=website` + tag `project=mobile-api`
- "Data team" = account C
- "Shared" = everything else, split between the teams

It is free. You find it in the Billing console.

## Shared costs

Some things are used by everyone: a NAT gateway, a load balancer, a Kubernetes cluster. How do you split them?

1. **Equal parts:** simple. Good for small teams.
2. **By size:** the team with 60% of the direct cost pays 60% of the shared cost.
3. **By real use:** AWS can now split ECS, EKS, S3 and NAT gateway costs by who used them. This is called **split cost allocation data**, and it appears in Data Exports.

Start with 1 or 2. An exact number that nobody understands is not better than a simple one that everyone accepts.

> [!jargon] Showback and chargeback
> **Showback:** show each team what it spent. **Chargeback:** take the money from the team's budget. Start with showback. When people **see** their number, most of them fix it without being asked.

## Do not put secrets in tags

Tags are not private. Many people and tools can read them. Never write passwords or customer names in a tag.

> [!exercise] Who pays for this?
> 1. Three teams share one account. Make a plan with only four tags, and write one example of each.
> 2. 35% of the cost has no tag. What are the usual reasons?
> 3. One Kubernetes cluster is used by all three teams, $900 a month. How do you split it?
> 4. Somebody writes the tag `Env=Prod`, and somebody else `env=production`. What helps?
>
> **Answers:** 1. `project=shop`, `env=prod`, `owner=team-a`, `delete-after=2027-01-31`. 2. Snapshots, disks and network traffic, things from before the tags, and things that cannot have a tag, such as tax or support. 3. By the requested CPU and memory of each namespace, for example with OpenCost. A simple start: three equal parts, and everybody knows that it is not exact. 4. A fixed list of values, checked in the pipeline or with a *tag policy*. For AWS, these are two different tags.

## Summary

- Four tags are enough: project, env, owner, delete-after.
- Activate them in the Billing console, or they do not show in reports.
- Tag disks and snapshots too.
- Use separate accounts for the biggest split, and tags for details.

```quiz
Q: You tagged everything last week, but Cost Explorer shows no tags. Why?
A: The tags are probably not activated as cost allocation tags, or 24 hours have not passed.
Q: Are Project and project the same tag?
A: No. Capital letters matter.
Q: What is better than a tag for splitting production and test?
A: Two separate AWS accounts.
```
