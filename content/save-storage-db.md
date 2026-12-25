# Save on Storage and Databases

Storage costs grow in silence. Nobody creates them on purpose. This chapter helps you to clean up and to stop the growth.

## Part 1: disks (EBS)

### Disks that belong to nobody

When a server is deleted, its extra disks can stay. You pay for them, although no server uses them. Find them:

```bash
aws ec2 describe-volumes \
  --filters Name=status,Values=available \
  --query "Volumes[].[VolumeId,Size,VolumeType,CreateTime]" --output table
```

`available` means "not connected to any server". To delete one safely, make a snapshot first:

```bash
aws ec2 create-snapshot --volume-id vol-0abc1234 --description "before delete"
aws ec2 delete-volume --volume-id vol-0abc1234
```

A 100 GB disk costs $8.00 a month. A snapshot of it costs $5.00 or less, because empty blocks are not stored.

### Change gp2 to gp3

`gp2` is the old type. `gp3` is **20% cheaper** and usually as fast or faster. You can change it while the server is running.

```bash
aws ec2 describe-volumes --filters Name=volume-type,Values=gp2 \
  --query "Volumes[].[VolumeId,Size]" --output table

aws ec2 modify-volume --volume-id vol-0abc1234 --volume-type gp3
```

1,000 GB: from $100 to $80 a month, with one command.

> [!note] Big gp2 disks
> gp2 disks over 1,000 GB have more than 3,000 IOPS. When you change them, set the IOPS of gp3 to the number that you really need.

### Disks that are too big

You pay for the size you **created**, not for the part you use. A 500 GB disk with 40 GB of files costs $40 a month. You can make a disk bigger, but **not smaller**. So start small and grow. To shrink one, create a smaller disk and copy the files.

> [!tip] New in December 2026: gp3a
> AWS announced **EBS Adaptive Volumes** (`gp3a`), which charge less for empty space. AWS says this can cost up to 50% less than gp3 for volumes with more than 250 GB of empty space. Check the EBS pricing page to see if it is in your Region.

### Old snapshots

```bash
aws ec2 describe-snapshots --owner-ids self \
  --query "sort_by(Snapshots,&StartTime)[].[SnapshotId,VolumeSize,StartTime,Description]" \
  --output table
```

Use **Data Lifecycle Manager** or [AWS Backup](#/ch/efs-backup) to create snapshots **and** to delete old ones. Move snapshots that you must keep for years to the **archive** tier: $0.0125 instead of $0.05 per GB. The minimum is 90 days, and there is a fee to read them back.

## Part 2: files (S3)

### Look inside first

**S3 Storage Lens** gives a free dashboard for all buckets: size, growth, old versions and unfinished uploads. Open **S3**, then **Storage Lens**.

### Five rules for every bucket

One lifecycle file can do almost everything:

```json file=lifecycle.json
{
  "Rules": [
    {
      "ID": "remove-unfinished-uploads",
      "Status": "Enabled",
      "Filter": {},
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 }
    },
    {
      "ID": "remove-old-versions",
      "Status": "Enabled",
      "Filter": {},
      "NoncurrentVersionExpiration": { "NoncurrentDays": 30 }
    },
    {
      "ID": "logs-to-cheap-then-delete",
      "Status": "Enabled",
      "Filter": { "Prefix": "logs/" },
      "Transitions": [
        { "Days": 30, "StorageClass": "STANDARD_IA" },
        { "Days": 90, "StorageClass": "GLACIER_IR" }
      ],
      "Expiration": { "Days": 365 }
    }
  ]
}
```

```bash
aws s3api put-bucket-lifecycle-configuration \
  --bucket my-bucket-name --lifecycle-configuration file://lifecycle.json
```

> [!warning] Lifecycle rules delete for real
> Test on one bucket or one folder first. A wrong `Expiration` rule removes files that you need. This command also **replaces** all old rules of the bucket.

1. **Unfinished uploads:** a big upload that broke in the middle stays hidden, and you pay for it.
2. **Old versions:** with versioning on, each change keeps the old file.
3. **Cheaper classes** for files that are read less than once a month.
4. **An end date** for logs and temporary files.
5. **Intelligent-Tiering** when you do not know how files are used.

### What 1 TB costs each month

| Class | Per month | Good for |
|---|---|---|
| Standard | $23.55 | Files read often |
| Standard-IA | $12.80 | Read less than once a month |
| Glacier Instant Retrieval | $4.10 | Read a few times a year, needed at once |
| Glacier Deep Archive | $1.01 | Almost never read, can wait 12 hours |

> [!mistake] Moving millions of tiny files
> A move to another class costs money **per file**, and the cheap classes count each small file as at least 128 KB. For millions of 5 KB files, the move can cost more than you save. Join small files into bigger ones first, or simply delete them.

## Part 3: databases

A database runs day and night, so mistakes here are expensive. In this order:

### 1. Remove forgotten databases

```bash
aws rds describe-db-instances \
  --query "DBInstances[].[DBInstanceIdentifier,DBInstanceClass,MultiAZ,StorageType,AllocatedStorage]" \
  --output table
```

Look at the metric `DatabaseConnections`. Zero connections for two weeks means nobody uses it. Take a final snapshot and delete it.

### 2. Multi-AZ only for production

Multi-AZ means a second copy, so it costs **double**. Test databases do not need it.

```bash
aws rds modify-db-instance --db-instance-identifier test-db \
  --no-multi-az --apply-immediately
```

### 3. Smaller and ARM

- `db.t4g` and `db.m7g` are cheaper than the Intel types.
- Many databases use under 10% of their processor. Compute Optimizer also gives advice for RDS.
- Often a **missing index** is the real problem. One index can let you go two sizes down.

### 4. Storage and backups

- Change `gp2` to `gp3`.
- Backup storage up to the size of your database is free. Above that, you pay about $0.095 per GB-month. Do you need 35 days, or is 7 enough?
- Delete old **manual** snapshots. They stay forever, even after the database is gone.

### 5. Old versions cost extra

When a MySQL or PostgreSQL version becomes too old, AWS starts to charge for **Extended Support**. It is a price per vCPU per hour, and it can cost more than a small database itself. Upgrade before that date. Check the "RDS Extended Support" page every year.

### 6. Database Savings Plan

After the cleaning, if your use is steady: a 1-year **Database Savings Plan** needs no upfront payment. It gives up to 20% on normal database servers and up to 35% on serverless ones. For some database types, a Reserved Instance has a bigger discount, so compare both.

### 7. DynamoDB

| Situation | Choose |
|---|---|
| New app, or unclear traffic | **On-demand** |
| Steady traffic all day | **Provisioned** with auto scaling. It can be much cheaper. |
| Old data, seldom read | **Standard-IA** table class: $0.10 instead of $0.25 per GB |
| Data with an end date (sessions, codes) | **TTL**. Deleting is free. |

Avoid **Scan**. It reads the full table, and you pay for every item it reads.

## Part 4: logs, the forgotten storage

CloudWatch Logs has a bad default: **logs are kept forever**. Writing them costs $0.50 per GB, which is much more than storing them.

Find log groups with no end date:

```bash
aws logs describe-log-groups \
  --query "logGroups[?!not_null(retentionInDays)].[logGroupName,storedBytes]" --output table
```

Set 30 days for all of them in this Region:

```bash
for g in $(aws logs describe-log-groups \
    --query "logGroups[?!not_null(retentionInDays)].logGroupName" --output text); do
  aws logs put-retention-policy --log-group-name "$g" --retention-in-days 30
done
```

> [!warning] Think before you run it
> This deletes logs older than 30 days. If your company must keep logs for a law or a contract, export them to S3 first.

Then **write less**: turn off `DEBUG` in production, and do not log full requests.

## Checklist

- [ ] No disks with the state `available`
- [ ] All `gp2` disks changed to `gp3`
- [ ] Snapshots have an end date
- [ ] Every bucket has the lifecycle rules
- [ ] Test databases are not Multi-AZ
- [ ] No database on extended support
- [ ] Every log group has a retention time

> [!exercise] Find the waste
> 1. 2 TB of `gp2` disks. What do you save each month if you change them to `gp3`?
> 2. A test database runs with Multi-AZ and has 500 GB, but uses 20 GB. Name three things to change.
> 3. The log group of a Lambda function has 900 GB. Setting: "Never expire".
> 4. A bucket shows 1 TB in the list, but 3 TB on the bill.
>
> **Answers:** 1. 2,000 × ($0.10 − $0.08) = $40. No server must stop. 2. Switch off Multi-AZ (half the price), stop it at night, and make a new one with 30 GB, because a disk cannot shrink. 3. 900 × $0.03 = $27 a month, and it grows. Set 30 days. The old logs then disappear by themselves. 4. Old versions and unfinished uploads. A lifecycle rule for `NoncurrentVersionExpiration` and `AbortIncompleteMultipartUpload` cleans both.

## Summary

- Storage never shrinks by itself. Give everything an end date.
- gp2 to gp3 is one command and 20% cheaper.
- Lifecycle rules clean S3 for you.
- Multi-AZ doubles the database price. Use it only where you need it.
- Set log retention, and write fewer logs.

```quiz
Q: A disk shows the state "available". What does it mean for your bill?
A: No server uses it, but you still pay for its full size.
Q: Why might moving files to a cheaper S3 class cost more?
A: Each file has a move fee, and small files are counted as at least 128 KB.
Q: What is the default time that CloudWatch keeps logs?
A: Forever. You must set a retention time.
```
