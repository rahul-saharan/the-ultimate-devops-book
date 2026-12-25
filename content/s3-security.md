# Keep S3 Private

Many famous data leaks happened because a company left an S3 bucket open. AWS has changed the defaults to protect you. This chapter shows how to keep it that way.

## What is safe by default

New buckets today start with:

- **Block Public Access:** on. Nobody can make files public by mistake.
- **Encryption:** on. Every new object is encrypted.
- **ACLs** (an old permission system): off.

> [!key] The best security rule for S3
> Leave the defaults alone. Almost nobody needs a public bucket. For websites, use CloudFront in front of a **private** bucket.

Turn on the block for the **whole account**, so every bucket is covered:

```bash
aws s3control put-public-access-block \
  --account-id 111122223333 \
  --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

## Who can open a file?

```mermaid
flowchart TD
    R[Request for a file] --> D{Any Deny?}
    D -- yes --> N[No]:::bad
    D -- no --> A{Allowed by the user's IAM policy<br/>or by the bucket policy?}
    A -- yes --> Y[Yes]:::ok
    A -- no --> N
```

- An **IAM policy** says what **your people and apps** can do.
- A **bucket policy** is attached to the bucket. Use it to allow **CloudFront or another account**, or to add strict rules for everyone.

If the request comes from **another** AWS account, both sides must allow it.

### The tab Permissions

```screen
path: Amazon S3 > Buckets > asha-demo-2026-x7k2
title: Who can read this bucket?
tabs: Objects | Metadata | Properties | *Permissions | Metrics | Management | Access Points
bar: Permissions overview
info: Access finding = Findings are provided by IAM external access analyzers {1}
bar: Block public access (bucket settings) || Edit {2}
info: Block all public access = On
bar: Bucket policy || Policy examples | Edit {3} | -Delete
area: Policy = {\n  "Effect": "Deny",\n  "Principal": "*",\n  "Action": "s3:*",\n  "Condition": { "Bool": { "aws:SecureTransport": "false" } }\n}
bar: Object Ownership || Edit
info: Object ownership = Bucket owner enforced {4}
bar: Cross-origin resource sharing (CORS) || Edit {5}
---
1. **Access finding.** Access Analyzer tells you if somebody from outside can read the bucket.
2. [!] **Edit Block public access.** If you turn it off, AWS asks you to type `confirm`. Stop here, and ask yourself: why do I need this?
3. **Edit bucket policy.** Rules for this bucket. A wrong `Deny` can lock out **everybody**, also you.
4. [+] **Bucket owner enforced.** All files belong to you, also files that others upload.
5. **CORS.** Only for browsers: which websites may load files from here with JavaScript.
```

## Useful bucket policies

**Only HTTPS.** Refuse requests that are not encrypted on the way:

```json file=https-only.json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "OnlyHTTPS",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": [
        "arn:aws:s3:::my-bucket-name",
        "arn:aws:s3:::my-bucket-name/*"
      ],
      "Condition": { "Bool": { "aws:SecureTransport": "false" } }
    }
  ]
}
```

**Only my CloudFront.** Used for websites:

```json file=only-cloudfront.json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowMyCloudFront",
      "Effect": "Allow",
      "Principal": { "Service": "cloudfront.amazonaws.com" },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::my-bucket-name/*",
      "Condition": {
        "StringEquals": {
          "AWS:SourceArn": "arn:aws:cloudfront::111122223333:distribution/E1ABCDEF2GHIJ"
        }
      }
    }
  ]
}
```

```bash
aws s3api put-bucket-policy --bucket my-bucket-name --policy file://https-only.json
```

> [!mistake] `"Principal": "*"` with Allow
> This means **everyone on the internet**. With `Deny` it is fine, because it blocks everyone. With `Allow` it makes your files public.

## Encryption: three choices

| Name | Who holds the key | Extra cost | Use |
|---|---|---|---|
| **SSE-S3** | S3 does everything | Free | Default. Good for most data. |
| **SSE-KMS** | A key in AWS KMS. You see who used it. | $1 per month for your own key, plus requests | Private customer data |
| **Client side** | You encrypt before the upload | Your own work | Very special rules |

> [!cost] KMS and many small files
> With SSE-KMS, each upload and download can make a KMS request ($0.03 per 10,000). For busy buckets, turn on **S3 Bucket Keys**. AWS says this can reduce KMS request costs by up to 99%.

## Protect against deletion

- **Versioning** keeps old copies.
- **Object Lock** makes files impossible to change or delete until a date. It protects backups from ransomware.
- **A copy in another account** protects you if one account is hacked.

> [!warning] Object Lock in compliance mode
> In **compliance** mode, nobody can delete the file before the date. Not you, and not the root user. You must pay for the storage until then. Test with short times first.

## Check your buckets

```bash
for b in $(aws s3api list-buckets --query "Buckets[].Name" --output text); do
  echo "== $b"
  aws s3api get-public-access-block --bucket "$b" \
    --query "PublicAccessBlockConfiguration" --output text 2>/dev/null \
    || echo "NO BLOCK - check this bucket"
done
```

You want to see `True` four times for each bucket.

> [!exercise] Is this bucket safe?
> 1. The policy has `"Effect": "Allow", "Principal": "*", "Action": "s3:GetObject"`. Block Public Access is **on**. Can strangers read the files?
> 2. The same policy, but with a condition: only from your CloudFront distribution. Is this public?
> 3. A colleague needs to delete old files, and deletes the wrong folder. What would have helped?
> 4. Somebody wants to pay extra for encryption with an own KMS key, "because it is safer". When is this useful?
>
> **Answers:** 1. No. Block Public Access wins. But repair the policy, because one click could open everything. 2. No. This is the right way for a website. 3. Versioning. Then a delete is only a mark, and you can take the file back. For very important data, add Object Lock. 4. When you must control **who** may use the key, or a rule asks for it. The normal encryption is free, and already protects the disks.

## Summary

- Keep Block Public Access on, for the whole account.
- For websites, keep the bucket private and use CloudFront.
- An Allow with Principal `*` makes files public.
- Normal encryption is free and already on.

```quiz
Q: Do you need a public bucket to host a website?
A: No. Keep it private and let only CloudFront read it.
Q: What does Principal * with Effect Allow mean?
A: Everyone on the internet is allowed.
Q: Which setting stops people from making buckets public by mistake?
A: Block Public Access.
```
