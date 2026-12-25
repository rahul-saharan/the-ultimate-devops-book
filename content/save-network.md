# Save on Network and Data Transfer

Network cost is the part that surprises even experts. You never press a button called "create data transfer". It just appears on the bill. In this chapter you learn the few rules that you need.

## The price map

```arch
title: What a gigabyte costs
size: 6.4x3.9
node: i "Internet" 0,1.2 globe
node: w "Your server|zone A" 2.6,1.2 ec2
node: n "NAT gateway|$0.045 per GB" 5.2,0 r_nat
node: d "Database|zone B: $0.01" 5.2,1.2 rds
node: s "S3|endpoint: free" 5.2,2.4 s3
edge: i > w "in: free" ok
edge: w > i "out: $0.09" bad bb
edge: w > n bad
edge: w > d
edge: w > s ok
step: i > w | Data that comes **in** is free.
step: w > i | Data that goes **out** costs $0.09 for each GB, after the first 100 GB.
step: w > n | Through a NAT gateway: $0.045 for each GB, and this is **on top**.
step: w > d | To another zone: $0.01 in each direction.
step: w > s | To S3 in the same Region: free with a gateway endpoint.
```

Remember five rules:

1. **Into AWS is free.** Out of AWS costs money.
2. **Same zone with private IPs is free.** Between zones, you pay on both sides.
3. **A NAT gateway charges for each GB**, in both directions.
4. **A public IP makes even close traffic cost money.** Use private IPs inside AWS.
5. **AWS to CloudFront is free.** CloudFront to people is cheaper than direct.

## 1. NAT gateway: the number one surprise

One NAT gateway costs $32.85 a month with zero traffic, plus $3.65 for its public IP. Many example templates create **three**, one per zone: **$109.50 a month** before any traffic. Then each GB adds $0.045.

### Fix A: free endpoints for S3 and DynamoDB

Much NAT traffic goes to S3. A **gateway endpoint** sends it on a private road, for **$0**.

```bash
aws ec2 create-vpc-endpoint \
  --vpc-id vpc-0abc1234 \
  --service-name com.amazonaws.us-east-1.s3 \
  --route-table-ids rtb-0abc1234
```

Do the same with `com.amazonaws.us-east-1.dynamodb`. There is no reason not to do this in every VPC. For 1 TB a month to S3, it saves **$46.08**.

### Fix B: fewer NAT gateways

- **Test environments:** one NAT gateway for all zones, or none.
- **Production:** one per zone is safer. AWS now also has a **Regional NAT gateway** that you manage as one thing. It charges for each zone that it works in.

### Fix C: do you need NAT at all?

- Servers that only need AWS services can use endpoints.
- A small hobby server can be in a public subnet, with a strict [security group](#/ch/security-groups).
- Lambda functions that do not use a private database should **not** be in a VPC. Then they reach the internet with no NAT.
- IPv6 with an **egress-only internet gateway** has no hourly price and no NAT price per GB. The other side must support IPv6.

### Who is using it?

Turn on [VPC Flow Logs](#/ch/vpc-connect) for one day, and look for the largest numbers. Common answers: container images, system updates, S3 files and log tools outside AWS.

## 2. Data out to the internet

The first 100 GB a month is free. Then:

| Data out per month | Direct from EC2, S3 or ALB | CloudFront, pay as you go |
|---|---|---|
| 100 GB | $0 | $0 |
| 1 TB | $83.16 | $0 (first TB is free) |
| 5 TB | $451.80 | $348.16 |

And CloudFront also makes your website faster. **Put CloudFront in front of everything public.** It also has flat-rate plans with one fixed monthly price. See [CloudFront](#/ch/cloudfront).

Make the data smaller too:

- Turn on **compression** (gzip or Brotli). Text becomes up to 80% smaller.
- Use **WebP** or **AVIF** for images. Do not send a 4 MB photo to a phone.
- Set **cache headers**, so that a browser does not download the same file again.
- Do not send full lists from an API. Send 20 rows, not 20,000.

## 3. Between zones

Each GB costs $0.01 on one side and $0.01 on the other. So **$0.02 per GB**. For small apps this is nothing. For big ones, it is real money: 10 TB a month is about **$205**.

You pay it when:

- Your server in zone A uses the database in zone B
- Kafka, Elasticsearch or a cache copies data between zones
- Services in Kubernetes call each other in other zones

What you do **not** pay for: the copy between the two sides of an RDS Multi-AZ database, and the traffic between an Application Load Balancer and its targets.

> [!key] Do not remove zones to save this money
> Two zones keep your website alive when one fails. Pay the small price. Only reduce **unnecessary** traffic: compress it, cache it, and let services prefer partners in their own zone.

## 4. Public IPv4 addresses

Each one costs **$3.65 a month**, used or not. A load balancer uses at least two. Ten small servers with public IPs cost $36.50 a month only for addresses.

```bash
aws ec2 describe-addresses \
  --query "Addresses[?!not_null(AssociationId)].[PublicIp,AllocationId]" --output table
aws ec2 release-address --allocation-id eipalloc-0abc1234
```

The first command lists Elastic IPs that nobody uses. The free **Public IP insights** page (in VPC IP Address Manager) shows all public IPs in your account.

How to need fewer: put servers in private subnets behind one load balancer, connect with **Session Manager** instead of public SSH, and use IPv6.

## 5. Load balancers

Each ALB costs at least $16.43 a month, plus its IP addresses. One ALB can serve **many** websites, with rules for host names and paths. You do not need one per app.

```bash
aws elbv2 describe-load-balancers \
  --query "LoadBalancers[].[LoadBalancerName,Type,CreatedTime]" --output table
```

If a load balancer has no healthy targets for weeks, delete it.

## 6. Interface endpoints can be too many

An interface endpoint costs $0.01 per hour **in each zone**. Ten endpoints in three zones = 30 × $7.30 = **$219 a month**. If you have little traffic, one NAT gateway is cheaper than many endpoints.

| Traffic to AWS services | Cheaper |
|---|---|
| S3 or DynamoDB | Gateway endpoint, always free |
| One or two services, a lot of data | Interface endpoints |
| Many services, little data | One NAT gateway |

## 7. Between Regions

Mostly $0.02 per GB from Virginia. Do not copy data to another Region without a reason. If you copy backups for safety, copy only the important ones.

## An example: from $259 to $53

A team has a small app in three zones:

| Before | Cost | After | Cost |
|---|---|---|---|
| 3 NAT gateways with IPs | $109.50 | 1 NAT gateway with IP | $36.50 |
| 1 TB to S3 through NAT | $46.08 | Gateway endpoint | $0 |
| 3 load balancers, idle price | $49.28 | 1 load balancer | $16.43 |
| 700 GB out, direct (600 paid) | $54.00 | Through CloudFront | $0 |
| **Total** | **$258.86** | | **$52.93** |

They save about **$206 a month**, and the site is faster. The price of the change: if the zone with the NAT gateway fails, servers in the other zones cannot reach the internet for some time. This was fine for them. Decide if it is fine for you.

> [!exercise] Draw the way of the data
> 1. Servers in private subnets load 3 TB a month from S3, and 500 GB from Docker Hub. Which part can you make free?
> 2. Two services in different zones send 2 TB a month to each other. What does it cost?
> 3. Six interface endpoints in three zones, at $0.01 an hour each. Is this cheaper than one NAT gateway?
> 4. A page with 4 MB of pictures has 500,000 visits a month, directly from EC2. What does this cost, and what are two solutions?
>
> **Answers:** 1. The 3 TB: a gateway endpoint for S3 saves about $135. The 500 GB stay at the NAT, or you keep a copy of the images in ECR. 2. $0.01 in each direction: 2,000 × $0.02 = $40. 3. No: 6 × 3 × $7.30 = $131. One NAT gateway costs $33. Endpoints are worth it for very much traffic, or when security asks for them. 4. 2,000 GB: (2,000 − 100) × $0.09 = $171. CloudFront makes 1 TB free, and smaller pictures (WebP, right size) can cut the 4 MB to 1 MB. With both, you pay nothing.

## Summary

- In is free. Out costs money. NAT adds to the price.
- Create the free S3 and DynamoDB endpoints in every VPC.
- Put CloudFront in front of everything public.
- Release unused IP addresses, and share one load balancer.
- Do not give up a second zone only to save a few dollars.

```quiz
Q: Servers in a private subnet download 1 TB from S3 every month. What is the cheapest fix?
A: A gateway endpoint for S3. It is free and avoids the NAT gateway price.
Q: What does 1 GB between two zones cost?
A: $0.02 in total: $0.01 out of one zone and $0.01 into the other.
Q: How can one load balancer serve five websites?
A: With listener rules for host names and paths.
```
