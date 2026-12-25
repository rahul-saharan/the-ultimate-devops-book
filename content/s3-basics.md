# S3: Store Any File

**S3** (Simple Storage Service) stores files. Photos, videos, backups, logs, websites: anything. It never gets full, and AWS designs it to almost never lose a file. AWS says **99.999999999%** durability, often called "eleven nines".

## Three words

| Word | Meaning | Example |
|---|---|---|
| **Bucket** | A box for files. Its name must be unique. | `asha-photos-2026` |
| **Object** | One file and its details | A photo |
| **Key** | The full name of the object | `trips/goa/beach.jpg` |

> [!note] S3 has no real folders
> `trips/goa/beach.jpg` is one long name. The console shows it like folders to help you. This is why "renaming a folder" really means copying every file.

## S3 is not a hard disk

| | S3 | EBS disk |
|---|---|---|
| Used by | Anything, over the internet | One server |
| Change part of a file | No. You replace the whole file. | Yes |
| Size limit | No limit for a bucket | You choose the size |
| Price per GB-month | $0.023 | $0.08 |
| You pay for | What you store | What you ask for |

## Hands-on

In the console, creating a bucket looks like this:

```screen
path: Amazon S3 > Buckets > Create bucket
title: Create a bucket
panel: General configuration
radio: *General purpose {1} | Directory
input: Bucket name = asha-demo-2026-x7k2 {2}
panel: Object Ownership
radio: *ACLs disabled (recommended) {3} | ACLs enabled
panel: Block Public Access settings for this bucket
check: *Block all public access {4}
panel: Bucket Versioning
radio: *Disable | Enable {5}
panel: Default encryption
radio: *Server-side encryption with Amazon S3 managed keys (SSE-S3) {6} | SSE-KMS | DSSE-KMS
panel: Advanced settings {7}
buttons: Cancel | !Create bucket {8}
---
1. **General purpose.** The normal bucket. A **Directory** bucket is for very fast work in one zone.
2. [!] **Bucket name.** Unique in the whole world, small letters, and you can never rename it. Do not write secrets into the name.
3. [+] **ACLs disabled.** ACLs are an old way to give rights. Use policies.
4. [+] **Block all public access.** Leave it on. Also for websites: CloudFront reads the files for the visitors.
5. [$] **Versioning.** Keeps old versions when you overwrite or delete. Very good for important files. You pay for each version.
6. **Encryption.** Always on, and free. **SSE-KMS** gives you control over the key, but it costs money for requests.
7. **Advanced settings.** **Object Lock**: nobody can delete the files for some time, not even you.
8. **Create bucket.** An empty bucket costs nothing.
```

The same with commands, and then a bit more:

```bash
# Create a bucket. The name must be unique, so add something of your own.
BUCKET=asha-demo-2026-x7k2
aws s3 mb s3://$BUCKET

# Upload one file
echo "hello" > hello.txt
aws s3 cp hello.txt s3://$BUCKET/notes/hello.txt

# List
aws s3 ls s3://$BUCKET --recursive

# Download
aws s3 cp s3://$BUCKET/notes/hello.txt copy.txt

# Make the bucket the same as a local folder. Only changed files are sent.
aws s3 sync ./website s3://$BUCKET/website

# Total size of the bucket
aws s3 ls s3://$BUCKET --recursive --summarize --human-readable | tail -2
```

> [!mistake] `sync --delete`
> `aws s3 sync A B --delete` removes files in B that are not in A. If A is the wrong folder, you delete everything in B. First run it with `--dryrun`, which only shows what would happen.

## Versioning: an undo button

With **versioning** on, S3 keeps old copies when you replace or delete a file.

```bash
aws s3api put-bucket-versioning --bucket $BUCKET \
  --versioning-configuration Status=Enabled
```

> [!cost] Old versions cost money
> Every old version is stored and paid for like a normal file. You do not see them in the normal list. Always add a lifecycle rule that deletes old versions, for example after 30 days. See [S3 Storage Classes and Lifecycle](#/ch/s3-classes).

## Share one private file

Do not make the bucket public to share one file. Make a **presigned URL**, a link that stops working after some time:

```bash
aws s3 presign s3://$BUCKET/notes/hello.txt --expires-in 3600
```

Anyone with the link can download the file for one hour (3,600 seconds).

> [!tip] The link can end early
> A presigned URL stops working when the login that created it ends. If you use temporary keys, the link cannot live longer than those keys.

## When something is uploaded, do something

S3 can start a Lambda function, or send a message, each time a file arrives. For example: someone uploads a photo, and a function makes a small copy.

```arch
title: A new photo starts the work
size: 6.2x1.7
node: u "User" 0,0.15 user:blue
node: a "Bucket 1|large photo" 1.7,0.15 s3
node: l "Lambda|makes it small" 3.4,0.15 lambda
node: b "Bucket 2|small photo" 5.1,0.15 s3
edge: u > a "upload"
edge: a > l "event"
edge: l > b "save"
```

> [!warning] The endless loop
> If the function writes its result to the **same** bucket and place, that upload starts the function again, forever. This makes very big bills. Use a second bucket.

## What does it cost?

You pay for three things:

| Item | Price (Standard, Virginia) | Example |
|---|---|---|
| Storage | $0.023 per GB-month | 100 GB = $2.30 a month |
| Requests | $0.005 per 1,000 uploads or lists. $0.0004 per 1,000 downloads. | 1 million uploads = $5 |
| Data out to the internet | $0.09 per GB after 100 GB free | 200 GB = $9 |

Uploading data into S3 from the internet has no data transfer charge.

> [!cost] Small files, big request cost
> 1 GB as one file is one upload. 1 GB as one million tiny files is one million uploads, which cost $5. The storage costs two cents. If you have many tiny files, join them into bigger ones.

## Clean up

A bucket must be empty before you can delete it. This does both:

```bash
aws s3 rb s3://$BUCKET --force
```

If versioning is on, first use the **Empty** button in the console, because old versions also need to be deleted.

> [!exercise] Find the problem
> 1. A bucket has 10 GB of files. You upload a new version of all files every day, and versioning is on. How big is it after 30 days?
> 2. A Lambda function makes a small copy of each photo and saves it in the **same** bucket. What can happen?
> 3. A customer must download one bill of 5 MB, today only. The bucket is private.
> 4. How much does it cost to store 200 GB for a month in the standard class?
>
> **Answers:** 1. About 300 GB. The list shows only 10 GB. A lifecycle rule should delete old versions, for example after 14 days. 2. The new photo starts the function again, and again, for ever. Your bill grows every second. Use a second bucket. 3. A presigned URL that ends after some hours. 4. 200 × $0.023 = $4.60. Downloads cost extra: $0.09 a GB after the free 100 GB.

## Summary

- A bucket holds objects. The key is the full name.
- S3 charges for storage, requests and data going out.
- Versioning is an undo button, but old versions cost money.
- Share with presigned URLs, not public buckets.

```quiz
Q: You need to share a private report for one day. What do you use?
A: A presigned URL that expires in 24 hours or less.
Q: Your bucket shows 10 GB of files, but the bill says 60 GB. Why?
A: Versioning is probably on, and old versions are stored. Unfinished uploads can also be the reason.
Q: Why must a Lambda that reacts to uploads write to another bucket?
A: Otherwise its own output starts it again, in an endless loop.
```
