# CloudFront: Fast Everywhere

If your server is in Virginia and your user is in Delhi, every picture travels around the world. That is slow. **CloudFront** keeps copies in hundreds of cities, so users get files from nearby.

> [!jargon] CDN and cache
> A **CDN** (content delivery network) is a group of servers around the world that keep copies of your files. A **cache** is a place for those copies.

## How it works

```arch
title: The first visitor waits, all others do not
size: 6.2x2.9
node: a "Asha in Delhi|first visitor" 0,0 user:blue
node: r "Ravi in Delhi|second visitor" 0,1.55 user:orange
node: e "Edge in Delhi|CloudFront" 2.5,0.75 cloudfront
node: o "Your bucket|in Virginia" 5,0.75 s3
edge: a > e
edge: r > e
edge: e > o "only once" dashed
step: a > e | Asha wants `logo.png`. Her request goes to the nearest CloudFront place, in Delhi.
step: e > o | Delhi does not have it yet. It gets it from your bucket in Virginia, **one time**. About 250 ms.
step: r > e | Ravi wants the same file. Delhi has a copy now. About 10 ms, and your bucket has no work.
```

- **Origin:** where the real files are. It can be an S3 bucket, a load balancer or any web server.
- **Distribution:** your CloudFront setup. It gets an address such as `d1234.cloudfront.net`.
- **Edge location:** the city with the copies.

## Three reasons to use it

1. **Speed.** Files come from nearby.
2. **Cost.** Moving data from AWS services such as S3 or a load balancer **to CloudFront is free**. CloudFront then has its own free allowance.
3. **Safety.** Basic DDoS protection is included. You can hide your bucket so that only CloudFront can read it.

## What does it cost?

There are two ways to pay.

**Pay as you go:**

| Item | Price (US and Europe) |
|---|---|
| First **1 TB** out per month | Free, always |
| First **10 million** requests per month | Free, always |
| Data after that | $0.085 per GB (India: $0.109) |
| HTTPS requests | $0.01 per 10,000 (India: $0.012) |

**Flat-rate plans:** one fixed price per month with no extra charges if you go over. They include CloudFront, a firewall (WAF), DDoS protection and more, for one website.

| Plan | Price per month | Included requests | Included data |
|---|---|---|---|
| Free | $0 | 1 million | 100 GB |
| Pro | $15 | 10 million | 50 TB |
| Business | $200 | 125 million | 50 TB |
| Premium | from $1,000 | 500 million | 50 TB |

> [!cost] No surprise bills for websites
> With a flat-rate plan, a sudden attack or a viral post does **not** create a big bill. If you go far over your plan, AWS may slow your site or ask you to move up, but it does not charge extra. For small sites this is the safest choice.

> [!key] Compare the two
> Sending 1 TB from an EC2 server costs about **$83**. Sending the same 1 TB through CloudFront pay-as-you-go costs **$0**, if you are inside the free allowance.

## Hands-on: S3 and CloudFront

The console is easiest for the first time:

```screen
path: CloudFront > Distributions > Create distribution
region: Global
title: A website in front of a private bucket
panel: Choose a plan
tiles: *Free::$0 a month {1} | Pro::$15 a month | Business::$200 a month | Pay as you go {2}
panel: Get started
input: Distribution name = my-website
radio: *Single website or app | Multi-tenant architecture {3}
panel: Specify origin
tiles: *Amazon S3 {4} | Elastic Load Balancer | API Gateway | Other
input: S3 origin = my-site.s3.us-east-1.amazonaws.com
check: *Allow private S3 bucket access to CloudFront (recommended) {5}
radio: *Use recommended origin settings | Customize origin settings
radio: *Use recommended cache settings {6} | Customize cache settings
panel: Enable security
radio: *Enable security protections {7} | Do not enable security protections
buttons: Cancel | Previous | !Create distribution {8}
---
1. [+] **Free plan.** A fixed price of $0, with limits. No surprise on the bill. Good for small sites.
2. [$] **Pay as you go.** You pay for data and requests. The first 1 TB each month is free.
3. **Multi-tenant.** For companies that host websites for hundreds of customers.
4. **Origin.** Where CloudFront gets the files when they are not in its cache.
5. [+] **Private access.** Only CloudFront can read the bucket. It changes the bucket policy for you.
6. **Cache settings.** The recommended ones keep files for up to one day.
7. [$] **Security protections.** The firewall AWS WAF. It is included in the plans. With **pay as you go**, it costs from about $8 a month, plus a little for requests.
8. **Create distribution.** It takes some minutes until all places in the world know it.
```

The steps:

1. Open **CloudFront**, then **Create distribution**.
2. Choose a plan. The free plan is fine for learning.
3. Choose your S3 bucket as the origin.
4. Keep **private bucket access** on. CloudFront updates the bucket policy so only it can read the files. This is called **origin access control**.
5. Set the default root object to `index.html`.

The full version with every command is [Project 1](#/ch/project-static-site).

## When you change a file

CloudFront keeps the old copy until its time ends. You have two choices.

**Best: change the file name.** Use `app.3f2a1.js`. A new name is a new file, so there is no wait. Most web build tools do this.

**Or: tell CloudFront to forget it.** This is called an **invalidation**.

```bash
aws cloudfront create-invalidation \
  --distribution-id E1ABCDEF2GHIJ \
  --paths "/index.html"
```

The first 1,000 paths each month are free. After that, each path costs $0.005. `/*` counts as one path.

> [!mistake] Caching private pages
> Never cache pages that show one user's data, such as `/account`. Another user could see them. Set the header `Cache-Control: private, no-store` on those pages.

## Can CloudFront run code?

Yes, small pieces. **CloudFront Functions** can change a web address or add a header, at $0.10 per million runs. **Lambda@Edge** can do bigger work and costs more.

> [!exercise] Cache or not?
> For each file: how long would you keep it at the edge?
>
> 1. `logo.3f9a1c.svg`, with a number from its content in the name
> 2. `index.html`
> 3. `/api/cart`, the shopping cart of a user
> 4. `/api/products`, the same list for everybody
> 5. A website sends 3 TB a month to visitors directly from EC2. What does this cost, and what with CloudFront?
>
> **Answers:** 1. One year. If the picture changes, the name changes too. 2. Very short, for example 60 seconds, or always ask the origin. It holds the names of all other files. 3. Never. Another user could see it. 4. One minute already helps very much: 1,000 visitors make one request to your server. 5. (3,000 − 100) × $0.09 = $261. With CloudFront: 1 TB is free, and 2 TB cost about $170. The way from EC2 to CloudFront is free. A flat-rate plan can be cheaper still.

## Summary

- CloudFront keeps copies near your users.
- 1 TB and 10 million requests are free each month on pay-as-you-go.
- Flat-rate plans remove the risk of a surprise bill.
- Change file names to update files, and never cache private pages.

```quiz
Q: What is an origin?
A: The place where the real files are, such as an S3 bucket or a load balancer.
Q: Why can CloudFront make your bill smaller?
A: Data from AWS to CloudFront is free, and CloudFront gives 1 TB of free data out each month.
Q: You updated style.css, but users see the old one. Name two fixes.
A: Use a new file name, or create an invalidation for that path.
```
