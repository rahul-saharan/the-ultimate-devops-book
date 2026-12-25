# S3 Storage Classes and Lifecycle

You keep daily clothes in the cupboard and winter clothes in a box under the bed. S3 works the same way. Files you use often go in a fast, easy place. Old files go in a cheap, slow place.

## The classes

Prices are per GB-month in Virginia:

| Class | Price | Get a file in | Minimum time | Best for |
|---|---|---|---|---|
| **Standard** | $0.023 | Instantly | None | Files used often |
| **Intelligent-Tiering** | $0.023 to $0.004, automatic | Instantly | None | When you are not sure |
| **Standard-IA** | $0.0125 | Instantly | 30 days | Used about once a month |
| **One Zone-IA** | $0.01 | Instantly | 30 days | Copies that you can make again |
| **Glacier Instant** | $0.004 | Instantly | 90 days | Used a few times a year |
| **Glacier Flexible** | $0.0036 | Minutes to hours | 90 days | Backups |
| **Glacier Deep Archive** | $0.00099 | 12 hours or more | 180 days | Legal records for years |

> [!jargon] IA
> **IA** means **infrequent access**: files you do not open often.

For **1 TB** for one month:

| Class | Cost |
|---|---|
| Standard | $23.55 |
| Standard-IA | $12.80 |
| Glacier Instant | $4.10 |
| Deep Archive | $1.01 |

## The cheap classes have rules

Cheap storage has extra charges when you **use** the files:

1. **Reading costs money.** Standard-IA: $0.01 per GB. Glacier Instant: $0.03 per GB.
2. **Minimum time.** If you delete a Glacier Instant file after 10 days, you pay for 90.
3. **Small files.** In Standard-IA and Glacier Instant, a file smaller than 128 KB is charged as 128 KB.
4. **Moving costs money.** Standard-IA: $0.01 per 1,000 files. Deep Archive: $0.05 per 1,000 files.

> [!mistake] Moving millions of tiny files
> Moving 10 million files to Deep Archive costs **$500** in requests. If each file is 10 KB, the total is only about 95 GB, which costs $2.20 a month in Standard. It would take many years to win the money back. Move **big** files, not tiny ones.

## Not sure? Use Intelligent-Tiering

S3 watches each file. If nobody opens it for 30 days, S3 moves it to a cheaper level. After 90 days, to an even cheaper one. If someone opens it, it moves back. There is **no charge for reading**.

The cost is $0.0025 per 1,000 files each month for watching. Files under 128 KB are not watched and stay at the Standard price.

> [!key] A simple choice
> - You know the pattern: use lifecycle rules.
> - You do not know the pattern: use Intelligent-Tiering.

## Lifecycle rules: automatic moving and deleting

In the console, open the bucket, then the tab **Management**, then **Create lifecycle rule**:

```screen
path: Amazon S3 > Buckets > asha-demo-2026-x7k2 > Create lifecycle rule
title: Files that move and disappear by themselves
input: Lifecycle rule name = old-logs {1}
radio: *Limit the scope of this rule using one or more filters {2} | Apply to all objects in the bucket
input: Prefix = logs/
panel: Lifecycle rule actions
check: *Transition current versions of objects between storage classes {3}
check: Transition noncurrent versions of objects between storage classes
check: *Expire current versions of objects {4}
check: *Permanently delete noncurrent versions of objects {5}
check: *Delete expired object delete markers or incomplete multipart uploads {6}
panel: Transition current versions
table: Storage class | Days after object creation
row: Standard-IA | 30
row: Glacier Flexible Retrieval | 90
panel: Expire current versions
input: Days after object creation = 365
buttons: Cancel | !Create rule {7}
---
1. **Name.** Write what the rule does.
2. [!] **Scope.** With **Apply to all objects**, the rule also deletes files that you want to keep. Use a prefix.
3. [$] **Transition.** Moves files to a cheaper class. Each move costs a little for each file. For millions of tiny files it can be more expensive than leaving them.
4. [!] **Expire.** Deletes the files after this number of days.
5. [+] **Noncurrent versions.** Versioning is on? Then old versions stay for ever, if you do not check this.
6. [+] **Incomplete uploads.** Broken uploads are invisible, but you pay for them. Every bucket should have this rule.
7. **Create rule.** S3 runs the rules one time a day. Be patient.
```

The same rule as a file:

```json file=lifecycle.json
{
  "Rules": [
    {
      "ID": "logs",
      "Status": "Enabled",
      "Filter": { "Prefix": "logs/" },
      "Transitions": [
        { "Days": 30, "StorageClass": "STANDARD_IA" },
        { "Days": 90, "StorageClass": "GLACIER_IR" }
      ],
      "Expiration": { "Days": 365 }
    },
    {
      "ID": "clean-everything",
      "Status": "Enabled",
      "Filter": {},
      "NoncurrentVersionExpiration": { "NoncurrentDays": 30 },
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 }
    }
  ]
}
```

```bash
aws s3api put-bucket-lifecycle-configuration \
  --bucket my-bucket-name \
  --lifecycle-configuration file://lifecycle.json
```

In simple words:

- Log files move to IA after 30 days, to Glacier Instant after 90, and are deleted after one year.
- Old versions are deleted after 30 days.
- **Unfinished uploads** are deleted after 7 days.

```mermaid
flowchart LR
    A["Day 0: Standard"] --> B["Day 30: Standard-IA"] --> C["Day 90: Glacier Instant"] --> D["Day 365: deleted"]
```

> [!cost] Add the second rule to every bucket
> When a big upload fails in the middle, its parts stay in the bucket. You **cannot see them** in the normal file list, but you pay for them. The `AbortIncompleteMultipartUpload` rule cleans them. It is free and has no downside for normal use.

> [!warning] Test on one folder first
> A lifecycle rule with `Expiration` deletes files. A wrong prefix can delete the wrong files. Try it on a small prefix, and keep versioning on.

## Find where the money is

**S3 Storage Lens** (free basic version) shows all your buckets: size, old versions, unfinished uploads and storage classes. Open **S3**, then **Storage Lens**. Look for:

- Buckets with a lot of **noncurrent version** bytes
- Buckets with **incomplete multipart upload** bytes
- Large buckets with 100% Standard

> [!exercise] Choose the class
> 1. Photos of a shop, seen every day
> 2. Log files that you need for 30 days, and that the law wants for one year
> 3. Backups, 2 TB, hopefully never needed, but the restore may take 12 hours
> 4. 50 million tiny files of 2 KB, old. Should you move them to a cheaper class?
>
> **Answers:** 1. Standard. 2. A lifecycle rule: Standard for 30 days, then Glacier Instant or Flexible, and delete after 365 days. 3. Glacier Deep Archive: about $2 a month for 2 TB, and $47 in Standard. 4. No. Each move is a request that costs money. The cheap classes also count at least 128 KB for each file, or add 40 KB to it. Pack them into large archives, or delete them.

## Summary

- Old and rarely used files should move to cheaper classes.
- Cheap classes charge for reading, and have a minimum time.
- Do not move tiny files.
- Every bucket needs a rule for old versions and unfinished uploads.

```quiz
Q: You do not know how often files will be opened. Which class is a safe choice?
A: Intelligent-Tiering. It moves files by itself and does not charge for reading.
Q: You put a file in Glacier Instant and delete it after 5 days. How long do you pay for?
A: 90 days, which is the minimum.
Q: Which hidden thing can fill a bucket without showing in the file list?
A: Unfinished multipart uploads. Old versions are also not shown in the normal list.
```
