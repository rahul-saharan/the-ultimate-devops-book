# CloudTrail and Config: Who Did What?

Someone deleted a server last night. Who? When? From where? Two services answer such questions.

| Service | Question | Everyday example |
|---|---|---|
| **CloudTrail** | **Who did what**, and when? | A security camera |
| **AWS Config** | **What did it look like** before and after? | A photo album of your house |

## CloudTrail

Almost every action in AWS is an API call. CloudTrail writes it down: who, what, when, from which IP address, and if it worked.

It is **already on**. In each account you can see the last **90 days** of changes, free. Open **CloudTrail**, then **Event history**.

```screen
path: CloudTrail > Event history
title: Who did it?
bar: Event history (50+) || Download events ▾ | Create Athena table {1}
select: Lookup attributes = Event name {2}
input: Event name = TerminateInstances {3}
select: Filter by date and time = Last 24 hours
table: Event name | Event time | User name | Event source
row: *TerminateInstances | Dec 21, 2026, 16:42 | omar {4} | ec2.amazonaws.com
panel: Event record
area: JSON = "eventName": "TerminateInstances",\n"sourceIPAddress": "203.0.113.50",\n"userIdentity": { "arn": "arn:aws:sts::111122223333:assumed-role/Admin/omar" },\n"awsRegion": "us-east-1" {5}
---
1. **Athena table.** Search with SQL. For this you need a trail that saves into S3.
2. **Lookup attributes.** Search by event name, user name, resource name or access key. Only one at a time.
3. **Event name.** The name of the API call. `ConsoleLogin`, `CreateUser` and `DeleteBucket` are interesting too.
4. **User name.** For roles, this is the name of the session.
5. [+] **Event record.** Everything: from which IP address, with which role, and what exactly. **Attention:** the list shows only **one Region**. Global services, such as IAM, are in `us-east-1`.
```

Who terminated a server?

```bash
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=EventName,AttributeValue=TerminateInstances \
  --max-results 5 \
  --query "Events[].[EventTime,Username,EventName,Resources[0].ResourceName]" --output table
```

```output
---------------------------------------------------------------------------
|                              LookupEvents                               |
+---------------------------+--------+----------------------+-------------+
| 2026-12-20T21:14:05+00:00 | asha   | TerminateInstances   | i-0abc1234  |
+---------------------------+--------+----------------------+-------------+
```

> [!note] Not instant
> Events appear after some minutes, usually about 5. Event history is per Region. Actions of global services such as IAM are in `us-east-1`.

### Keep it longer: create a trail

90 days is short. An attack is often found months later. A **trail** writes all events to an S3 bucket, for as long as you want.

In the console: **CloudTrail**, then **Create trail**. It is on for all Regions by default. The first copy of management events is **free**. You pay only for S3, usually a few cents.

In an organization, create **one organization trail** in the management account, and save it in a separate **log account** where nobody can delete it.

### Management events and data events

| Type | Example | Price |
|---|---|---|
| **Management** | Create a server, change a policy | First trail free |
| **Data** | Someone read `salary.pdf` in S3 | $0.10 per 100,000 |

Data events can be a huge number. Turn them on only for sensitive buckets.

> [!note] CloudTrail Lake
> CloudTrail Lake, a paid search tool, is closed to new customers. Use a trail to S3 and search with [Athena](#/ch/analytics).

### Events that should wake you up

- Login as **root**
- Someone **stops** CloudTrail
- A new IAM user or access key
- Many "access denied" errors in a short time
- Console login **without MFA**

An EventBridge rule can send you an email for each of them.

## AWS Config

Config takes a picture of each resource every time it changes. So you can ask:

- "What did this security group look like on 3 May?"
- "What changed just before the site went down?"

It also has **rules** that check your account all the time:

| Rule | Checks |
|---|---|
| `s3-bucket-public-read-prohibited` | No bucket is public |
| `encrypted-volumes` | All disks are encrypted |
| `restricted-ssh` | Port 22 is not open to the world |
| `required-tags` | Everything has the right tags |
| `rds-storage-encrypted` | Databases are encrypted |

If something breaks a rule, it becomes **noncompliant**, and you can get a message. Config can also **fix** some problems automatically.

> [!cost] Config can surprise you
> Config charges $0.003 for each recorded change, and $0.001 for each rule check. That is small. But an account that starts and stops thousands of containers a day creates many changes. Choose **daily recording** for things that change often, or record only the types that matter.

For a small personal account, CloudTrail is enough. For a company account with rules to follow, turn on Config.

## Use both together

The website stopped working at 14:20.

1. **Config:** the security group `web-sg` changed at 14:17. Port 443 was removed.
2. **CloudTrail:** the change was made by user `ravi` from the console.
3. **Fix:** add port 443 again.
4. **Learn:** next time, change it with code that a second person reads.

Ten minutes, not three hours.

## Try it

1. Create an S3 bucket and delete it.
2. Wait 10 minutes.
3. Open **Event history** and filter by event name `CreateBucket`.
4. Open the event. Find your user name, your IP address and the time.

This costs nothing.

> [!exercise] Play detective
> 1. On Sunday at 03:12, a server was started in São Paulo. How do you find out who it was?
> 2. The event shows `userIdentity: arn:aws:iam::111122223333:user/backup-script` and an IP address from another country. What do you think?
> 3. You want to know how a security group looked **before** last Friday.
> 4. Somebody downloaded a file from S3. CloudTrail shows nothing. Why?
>
> **Answers:** 1. CloudTrail, Event history, **in the Region São Paulo**, event name `RunInstances`. 2. The access key of the script is stolen. Turn it off at once, and look at everything it did since then. See [the emergency plan](#/ch/bill-emergency). 3. AWS Config: the timeline of the resource. It must have been switched on before. 4. Downloads are *data events*. They are off by default, because they cost money. Switch them on for your most important bucket.

## Summary

- CloudTrail tells you who did what. It is on by default for 90 days.
- Create a trail to S3 to keep events longer. The first one is free.
- Config tells you how a resource looked at any time, and checks rules.
- Use data events and Config recording with care, because they can cost money.

```quiz
Q: A bucket was deleted 20 days ago. Where do you find who did it?
A: In CloudTrail Event history, which keeps 90 days.
Q: What is the difference between CloudTrail and Config?
A: CloudTrail records actions and people. Config records how resources looked and changed.
Q: Why create a trail when Event history is free?
A: To keep events for more than 90 days, and to store them in a safe place.
```
