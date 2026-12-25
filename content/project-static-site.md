# Project 1: A Website for Almost Zero Dollars

You build a real website with HTTPS, fast in the whole world. The files are in a private S3 bucket. CloudFront shows them to visitors.

| | |
|---|---|
| **Time** | 30 minutes |
| **Cost** | $0 to $1 a month. A domain name is extra (from about $10 to $15 a year). |
| **You learn** | S3, CloudFront, CloudFormation, how to clean up |
| **You need** | An account with [MFA and a budget](#/ch/aws-account), and the [AWS CLI](#/ch/console-cli) |

```arch
title: What you build
size: 6x2.9
node: u "Visitor" 0,0.1 user:blue
node: d "Route 53|optional name" 0,1.6 route53
node: c "CloudFront|HTTPS and cache" 2.4,0.1 cloudfront
node: a "Certificate|free" 2.4,1.6 acm
node: s "S3 bucket|private" 4.8,0.1 s3
edge: u > c "HTTPS"
edge: c > s "signed"
edge: a > c tb dashed
edge: u > d dashed
step: u > c | The visitor opens your page. The nearest CloudFront place answers, with HTTPS.
step: c > s | Only when it has no copy, CloudFront takes the file from your bucket. The request is **signed**, so the bucket can stay private.
step: a > c | The certificate is free, and renews itself.
```

## Step 1: make the website

Create a folder `my-site` with three files:

```html file=my-site/index.html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>My first AWS site</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <h1>Hello from AWS</h1>
  <p>This page is in S3, and CloudFront sends it to you.</p>
</body>
</html>
```

```html file=my-site/404.html
<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Not found</title></head>
<body><h1>This page does not exist</h1><p><a href="/">Go to the start</a></p></body>
</html>
```

```css file=my-site/style.css
body { font-family: system-ui, sans-serif; max-width: 40rem; margin: 4rem auto; padding: 0 1rem; line-height: 1.6; }
```

Open `index.html` in your browser to check it.

## Step 2: the template

Save this next to the folder:

```yaml file=site.yaml
AWSTemplateFormatVersion: "2010-09-09"
Description: Static website - private S3 bucket behind CloudFront

Parameters:
  DomainName:
    Type: String
    Default: ""
    Description: Optional, for example www.example.com
  CertificateArn:
    Type: String
    Default: ""
    Description: Needed only with a domain. The certificate must be in us-east-1.

Conditions:
  HasDomain: !Not [!Equals [!Ref DomainName, ""]]

Resources:
  SiteBucket:
    Type: AWS::S3::Bucket
    Properties:
      PublicAccessBlockConfiguration:
        BlockPublicAcls: true
        BlockPublicPolicy: true
        IgnorePublicAcls: true
        RestrictPublicBuckets: true

  Access:
    Type: AWS::CloudFront::OriginAccessControl
    Properties:
      OriginAccessControlConfig:
        Name: !Sub "${AWS::StackName}-access"
        OriginAccessControlOriginType: s3
        SigningBehavior: always
        SigningProtocol: sigv4

  Site:
    Type: AWS::CloudFront::Distribution
    Properties:
      DistributionConfig:
        Enabled: true
        DefaultRootObject: index.html
        HttpVersion: http2and3
        Aliases: !If [HasDomain, [!Ref DomainName], !Ref AWS::NoValue]
        ViewerCertificate: !If
          - HasDomain
          - AcmCertificateArn: !Ref CertificateArn
            SslSupportMethod: sni-only
            MinimumProtocolVersion: TLSv1.2_2021
          - !Ref AWS::NoValue
        Origins:
          - Id: bucket
            DomainName: !GetAtt SiteBucket.RegionalDomainName
            OriginAccessControlId: !GetAtt Access.Id
            S3OriginConfig:
              OriginAccessIdentity: ""
        DefaultCacheBehavior:
          TargetOriginId: bucket
          ViewerProtocolPolicy: redirect-to-https
          Compress: true
          # AWS managed policy "CachingOptimized"
          CachePolicyId: 658327ea-f89d-4fab-a63d-7e88639e58f6
          # AWS managed policy "SecurityHeadersPolicy"
          ResponseHeadersPolicyId: 67f7725c-6f97-4210-82d7-5512b31e9d03
        CustomErrorResponses:
          - ErrorCode: 403
            ResponseCode: 404
            ResponsePagePath: /404.html
            ErrorCachingMinTTL: 60

  OnlyCloudFrontCanRead:
    Type: AWS::S3::BucketPolicy
    Properties:
      Bucket: !Ref SiteBucket
      PolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal:
              Service: cloudfront.amazonaws.com
            Action: s3:GetObject
            Resource: !Sub "${SiteBucket.Arn}/*"
            Condition:
              StringEquals:
                AWS:SourceArn: !Sub "arn:aws:cloudfront::${AWS::AccountId}:distribution/${Site}"

Outputs:
  Bucket:
    Value: !Ref SiteBucket
  DistributionId:
    Value: !Ref Site
  Address:
    Value: !Sub "https://${Site.DomainName}"
```

What it does:

- **SiteBucket** is private. Nobody can open it directly.
- **Access** lets CloudFront sign its requests, so S3 knows who asks.
- **OnlyCloudFrontCanRead** allows **only this one** distribution.
- For a missing file, S3 answers "403", because it does not want to tell strangers what exists. We show our nice 404 page.

## Step 3: create it

```bash
aws cloudformation deploy --template-file site.yaml --stack-name my-site

aws cloudformation describe-stacks --stack-name my-site \
  --query "Stacks[0].Outputs[].[OutputKey,OutputValue]" --output table
```

This takes about five minutes, because CloudFront tells all its places about your site.

## Step 4: upload the files

Use the bucket name from the table:

```bash
aws s3 sync my-site/ s3://YOUR-BUCKET-NAME --delete
```

Open the **Address** in your browser. Your site is online, with HTTPS.

> [!mistake] "Access denied" on the first try
> Check that `index.html` is at the **top** of the bucket, and not inside a folder `my-site/`. The `/` at the end of `my-site/` in the command matters for reading it. Then wait a minute and try again.

## Step 5: change something

Edit `index.html`, upload again, and tell CloudFront to forget the old copy:

```bash
aws s3 sync my-site/ s3://YOUR-BUCKET-NAME --delete
aws cloudfront create-invalidation \
  --distribution-id YOUR-DISTRIBUTION-ID --paths "/*"
```

The first 1,000 paths a month are free, and `/*` counts as one.

## Step 6 (optional): your own domain

1. Buy a domain in **Route 53**, or anywhere else.
2. Ask for a free certificate. It **must** be in `us-east-1` for CloudFront:

```bash
aws acm request-certificate --region us-east-1 \
  --domain-name www.example.com --validation-method DNS
```

3. In the **ACM** console, open the certificate and choose **Create records in Route 53**. With another DNS company, copy the record by hand. Wait until the status is **Issued**.
4. Update the stack:

```bash
aws cloudformation deploy --template-file site.yaml --stack-name my-site \
  --parameter-overrides DomainName=www.example.com \
    CertificateArn=arn:aws:acm:us-east-1:111122223333:certificate/EXAMPLE
```

5. In Route 53, create an **A record** for `www` as an **alias** to your CloudFront distribution.

A Route 53 hosted zone costs $0.50 a month.

## What does it cost?

For 10,000 visits a month with 1 MB each (about 10 GB):

| Part | Cost |
|---|---|
| S3 storage, 50 MB | $0.00 |
| CloudFront, 10 GB | $0.00 (1 TB is free) |
| Hosted zone, only with a domain | $0.50 |
| **Total** | **$0.00 to $0.50** |

## Make it better

- Deploy automatically with GitHub: see [CI/CD](#/ch/cicd).
- Add a contact form with [Project 2](#/ch/project-serverless-api).
- Use a tool such as Astro, Hugo or Vite to build bigger sites. The upload stays the same.
- Pages in folders, such as `/about/`, need a small **CloudFront Function** that adds `index.html`.

## Clean up

A bucket must be empty before the stack can be deleted:

```bash
aws s3 rm s3://YOUR-BUCKET-NAME --recursive
aws cloudformation delete-stack --stack-name my-site
aws cloudformation wait stack-delete-complete --stack-name my-site
```

If you created a hosted zone or bought a domain, look at them separately. They are not in the stack.

> [!exercise] Make it better
> 1. Add a page `404.html`, and show it when an address does not exist.
> 2. Test your site on [securityheaders.com](https://securityheaders.com). Improve the grade.
> 3. Deploy with GitHub Actions: each push to `main` uploads the files.
> 4. Two weeks later, look at the bill. What did the site cost?
>
> **Answers:** 1. In CloudFront: *custom error response* for 403 **and** 404. S3 answers 403 for missing files, because strangers may not see the list. 2. Add the managed policy *SecurityHeadersPolicy* to the behavior. 3. A role with OIDC that may only write into this bucket and create an invalidation. Then `aws s3 sync . s3://my-bucket --delete`. 4. Normally a few cents, plus $0.50 if you have a hosted zone.

## Summary

- A private bucket and CloudFront make a fast, safe and almost free website.
- The certificate for CloudFront must be in `us-east-1`.
- After a change, upload and invalidate the cache.

```quiz
Q: Can visitors open the files directly in S3?
A: No. The bucket is private, and only this CloudFront distribution can read it.
Q: You uploaded a new page, but you see the old one. Why?
A: CloudFront still has the old copy. Create an invalidation, and refresh the browser.
Q: In which Region must the certificate be?
A: In us-east-1.
```
