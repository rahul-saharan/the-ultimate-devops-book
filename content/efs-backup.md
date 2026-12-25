# Shared Files and Backups

This chapter has two topics: a disk that many servers share, and backups that save you on a bad day.

## Three kinds of storage

| | **EBS** | **EFS** | **S3** |
|---|---|---|---|
| Like | A hard disk in one computer | A shared office folder | A huge online cupboard |
| Used by | Usually one server | Many Linux servers together | Anything |
| Size | You choose | Grows and shrinks by itself | No limit |
| Price per GB-month | $0.08 | $0.30 | $0.023 |

## EFS: a shared folder

**EFS** (Elastic File System) is a folder that many Linux servers, containers and Lambda functions can open at the same time.

Use it when your app needs normal files **and** several servers. For example, a WordPress site on three servers that share one uploads folder.

```bash
aws efs create-file-system --encrypted \
  --throughput-mode elastic \
  --tags Key=Name,Value=shared-files
```

> [!cost] EFS is expensive per GB
> EFS Standard costs $0.30 per GB-month, about **13 times** the price of S3. Use these three ideas:
> - Turn on **lifecycle management**. Files not used for 30 days move to Infrequent Access ($0.016 per GB-month).
> - If your app can use S3, use S3.
> - For development, use **One Zone** ($0.16 per GB-month).

## FSx: shared folders for special needs

| Service | For |
|---|---|
| FSx for Windows File Server | Windows shared drives |
| FSx for Lustre | Very fast work, such as AI training |
| FSx for NetApp ONTAP, and OpenZFS | Companies that already use these systems |

Most beginners never need FSx.

## Backups: why you need them

Things that destroy data: a wrong command, a bug, an angry worker, a hacker. A copy in another zone does **not** help, because the delete is copied too.

> [!key] A copy is not a backup
> Replication copies your mistakes in one second. A **backup** lets you go back to yesterday.

### Two questions to ask

| Question | Short name | Example |
|---|---|---|
| How much data can we lose? | **RPO** (recovery point objective) | "One hour" means a backup every hour |
| How fast must we be back? | **RTO** (recovery time objective) | "Four hours" means practice until it takes less |

```mermaid
flowchart LR
    B[Last backup] -- "data lost = RPO" --> X[Disaster]:::bad -- "time offline = RTO" --> R[Working again]:::ok
```

### The 3-2-1 rule

**3** copies of your data, on **2** kinds of storage, with **1** copy somewhere else. In AWS, "somewhere else" means another Region or, better, another **account**.

## AWS Backup

Many services have their own backup button. **AWS Backup** puts them in one place: EBS, RDS, DynamoDB, EFS, S3 and more.

You write a **plan** (when, and how long to keep) and choose resources by **tag**. Every resource with `backup = daily` is then included automatically.

```json file=plan.json
{
  "BackupPlanName": "daily-14-days",
  "Rules": [
    {
      "RuleName": "every-night",
      "TargetBackupVaultName": "Default",
      "ScheduleExpression": "cron(0 20 * * ? *)",
      "Lifecycle": { "DeleteAfterDays": 14 }
    }
  ]
}
```

```bash
aws backup create-backup-plan --backup-plan file://plan.json
```

> [!cost] Backups grow silently
> You pay for every GB of backup, for as long as you keep it. Daily for 14 days, weekly for 2 months and monthly for a year is enough for many small companies. "Keep forever" is a bill that grows forever.

> [!warning] A backup you never tested is only a hope
> Once every three months, restore a backup to a new place and open the data. Write down how long it took. That is your real RTO.

> [!exercise] Which one, and is it enough?
> 1. Four web servers must see the same folder with uploads. EBS, EFS or S3?
> 2. The database writes to EBS. RPO is one hour, RTO is four hours. Say this in simple words.
> 3. "We have Multi-AZ, so we do not need backups." What do you answer?
> 4. A backup runs every night. When did you last look inside?
>
> **Answers:** 1. EFS works without changing the app. S3 is much cheaper, if you can change the code. 2. We may lose the data of at most one hour, and we must be online again after at most four hours. So we need a backup at least every hour. 3. Multi-AZ protects from a broken computer. If somebody deletes a table, it is deleted on both sides, at once. 4. If the answer is "never", it is not a backup, only a hope. Restore one this week, and measure the time.

## Summary

- EBS is for one server, EFS is for many, S3 is for almost everything else.
- EFS is easy but costs much more than S3.
- A copy is not a backup. Backups protect you from mistakes.
- Choose RPO and RTO, set an end date for backups, and test a restore.

```quiz
Q: Your database is copied to another zone in real time. Do you still need backups?
A: Yes. If someone deletes data by mistake, the copy deletes it too.
Q: RPO is one hour. What does that mean?
A: You accept losing at most one hour of data, so you need a backup at least every hour.
Q: Why not use EFS for all files?
A: It costs about 13 times more per GB than S3.
```
