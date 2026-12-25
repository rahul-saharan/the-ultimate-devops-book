# Route 53: Domain Names

**Route 53** is the DNS service of AWS. It turns names like `example.com` into addresses. The name comes from port 53, which DNS uses.

It does three jobs:

1. **Sells domain names**, so you can buy `my-shop.com`.
2. **Answers DNS questions**: "Where is `my-shop.com`?"
3. **Checks health**, and sends users away from a broken server.

## Hosted zone and records

A **hosted zone** is a notebook with all the addresses for one domain. Each line in it is a **record**.

| Record type | Points to | Example |
|---|---|---|
| **A** | An IPv4 address | `my-shop.com → 203.0.113.10` |
| **AAAA** | An IPv6 address | `my-shop.com → 2600:1f18::10` |
| **CNAME** | Another name | `blog.my-shop.com → my-blog.example.net` |
| **MX** | Mail servers | For email |
| **TXT** | Any text | To prove that you own the domain |
| **Alias** | An AWS resource | `my-shop.com → a load balancer` |

> [!key] Alias is special
> A CNAME cannot be used for the main name (`my-shop.com`), only for names like `www.my-shop.com`. An **Alias** works for both. DNS questions for Alias records that point to AWS resources, such as CloudFront or a load balancer, are **free**. Use Alias whenever the target is in AWS.

## Hands-on: point a name to a server

```bash
aws route53 create-hosted-zone \
  --name my-shop.com \
  --caller-reference "first-setup-2026"
```

```json file=record.json
{
  "Changes": [
    {
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "www.my-shop.com",
        "Type": "A",
        "TTL": 300,
        "ResourceRecords": [{ "Value": "203.0.113.10" }]
      }
    }
  ]
}
```

```bash
aws route53 change-resource-record-sets \
  --hosted-zone-id Z0123456789ABC \
  --change-batch file://record.json
```

> [!jargon] TTL and UPSERT
> **TTL** (time to live) is how many seconds others may remember the answer. With 300, a change is seen in about 5 minutes. Before a big move, lower the TTL a day earlier.
> **UPSERT** means "update it, or create it if it does not exist".

If you bought the domain somewhere else, such as GoDaddy or Namecheap, copy the four **name servers** from your hosted zone into that company's settings.

### The same in the console

```screen
path: Route 53 > Hosted zones > example.com > Create record
region: Global
title: Create a record
input: Record name = www .example.com {1}
select: Record type = A: Routes traffic to an IPv4 address and some AWS resources {2}
toggle: *Alias {3}
select: Route traffic to = Alias to CloudFront distribution {4}
input: Distribution = d111111abcdef8.cloudfront.net
select: Routing policy = Simple routing {5}
input: TTL (seconds) = 300 {6}
buttons: Cancel | Add another record | !Create records {7}
---
1. **Record name.** The part in front of your domain. Leave it empty for `example.com` itself.
2. **Record type.** A for an address, CNAME for another name, MX for email, TXT for proofs.
3. [+] **Alias.** Points directly to an AWS service. It is free, and it also works for `example.com` without `www`. A CNAME cannot do that.
4. **Target.** A load balancer, CloudFront, an S3 website, an API.
5. **Routing policy.** Simple, weighted, latency, failover and more. See below.
6. **TTL.** How many seconds others remember the answer. You see it only when Alias is off. Set it to 60 one day **before** you move something.
7. [!] **Create records.** A mistake here can take your website or email offline. Look at the record two times.
```

## Routing policies

Route 53 can give different answers to different people.

| Policy | What it does | Use it for |
|---|---|---|
| Simple | Always the same answer | Most sites |
| Weighted | 90% here, 10% there | Testing a new version |
| Latency | The fastest Region for the user | Apps in several Regions |
| Failover | Main site, or backup if it is down | Disaster recovery |
| Geolocation | By country | Local language or law |
| Multivalue | Several healthy addresses | Simple sharing without a load balancer |

## What does it cost?

> [!cost]
> - Hosted zone: **$0.50 per month** each, for the first 25. If you delete it within 12 hours, you are not charged.
> - DNS questions: **$0.40 per million**. Alias to AWS resources: free.
> - Domain name: paid once per year. The price depends on the ending, such as `.com`.
> - Health checks: from about $0.50 a month each for AWS targets.
>
> AWS credits do **not** pay for domain names.

> [!mistake] Deleting the wrong thing
> If you stop a project, delete the hosted zone (it costs $0.50 every month) and turn off **auto-renew** for the domain. Many people pay for old domains for years.

> [!warning] Leftover records are dangerous
> If a record points to an S3 bucket or IP that you deleted, someone else may get that bucket name or IP and show their page on **your** domain. When you delete a resource, delete its record too.

> [!exercise] Choose the record
> 1. `my-shop.com` must point to a load balancer.
> 2. `blog.my-shop.com` must point to `my-shop.ghost.io`.
> 3. Tomorrow at 10:00 you move to a new server. The TTL is 86,400 seconds. What do you do **today**?
> 4. Your bill shows 12 hosted zones, but you have only 3 domains. What does this cost in a year?
>
> **Answers:** 1. An **Alias** record of type A. A CNAME is not allowed on the main name. 2. A CNAME. 3. Set the TTL to 60 seconds, now. The old value can live for one day in all caches. After the move, set it back. 4. 9 zones too many × $0.50 × 12 = $54 a year. Delete them, but first check that no domain uses their name servers.

## Summary

- A hosted zone holds the records of one domain and costs $0.50 a month.
- Use **Alias** records for AWS resources. They are free and work on the main name.
- Lower the TTL before a change.
- Delete old records, old zones and old domains.

```quiz
Q: Why can you not use a CNAME for my-shop.com itself?
A: DNS rules do not allow a CNAME on the main name. Use an Alias record.
Q: You changed a record, but some people still see the old site. Why?
A: Their computer or internet provider remembers the old answer until the TTL ends.
Q: Which routing policy sends 10% of users to a new version?
A: Weighted.
```
