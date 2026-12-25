# Connecting Networks: Endpoints, Peering, VPN

Your VPC is a closed island. This chapter shows four kinds of bridges, and the price of each.

## 1. VPC endpoints: a private road to AWS services

S3 and DynamoDB live outside your VPC. Without an endpoint, a private server reaches them through the NAT gateway, and you pay $0.045 for each GB. An **endpoint** is a private road that skips the NAT gateway.

| Type | Works with | Price |
|---|---|---|
| **Gateway endpoint** | Only S3 and DynamoDB | **Free** |
| **Interface endpoint** (PrivateLink) | Most other services, such as ECR, Secrets Manager, CloudWatch | $0.01 per hour **per zone**, plus $0.01 per GB |

```arch
title: Two ways to S3: one is free
size: 6x2.9
node: a "Private server" 0,0.75 ec2
node: n "NAT gateway|$0.045 per GB" 2.4,0 r_nat
node: g "Gateway endpoint|$0" 2.4,1.5 r_endpoint
node: s "S3" 4.9,0.75 s3
edge: a > n bad tl
edge: a > g ok bl
edge: n > s bad rt
edge: g > s ok rb
step: a > n | Without an endpoint, every gigabyte goes through the NAT gateway. 1 TB costs $46.
step: a > g | With a **gateway endpoint**, the same data goes on a private road. It is free, and it needs only one route.
```

Create the free one:

```bash
aws ec2 create-vpc-endpoint \
  --vpc-id vpc-0abc1234 \
  --service-name com.amazonaws.us-east-1.s3 \
  --route-table-ids rtb-0abc1234
```

> [!cost] Do this today
> If you have private servers that use S3, a gateway endpoint takes two minutes and is free. If 1 TB of S3 traffic goes through your NAT gateway each month, it saves about **$46 a month**.

Interface endpoints are different. One endpoint in two zones costs about $14.60 a month. Ten of them cost about $146 a month. Sometimes the NAT gateway is cheaper. Count before you create.

## 2. VPC peering: connect two VPCs

**Peering** joins two VPCs so they can talk with private IPs. It works between accounts and Regions.

- There is no hourly price. You pay normal data transfer.
- Their IP ranges must not overlap.
- It is not a chain. If A connects to B, and B connects to C, A still **cannot** reach C.

Good for two or three VPCs.

## 3. Transit Gateway: a central station

With many VPCs, peering becomes a mess of lines. A **Transit Gateway** is one hub, and every VPC connects to it.

```arch
title: A transit gateway is a roundabout
size: 6x3.6
node: a "VPC A|shop" 0.2,0 vpc
node: b "VPC B|tools" 0.2,2.1 vpc
node: t "Transit gateway" 2.5,1.05 tgw
node: c "VPC C|data" 4.8,0 vpc
node: o "Office|VPN" 4.8,2.1 office:orange
edge: a > t both
edge: b > t both
edge: t > c both
edge: t > o both
```

Price: **$0.05 per hour for each connection** (about $36.50 a month each), plus **$0.02 per GB**. Five VPCs cost about $183 a month before traffic.

## 4. Connect your office

| | **Site-to-Site VPN** | **Direct Connect** |
|---|---|---|
| What it is | An encrypted tunnel over the internet | A private cable to AWS |
| Setup time | Under an hour | Weeks or months |
| Price | $0.05 per hour (about $36.50 a month) plus data out | Port per hour, plus lower data-out prices |
| Best for | Most companies | Very large or steady data |

## Which one should I use?

| You want to | Use |
|---|---|
| Reach S3 or DynamoDB from private servers | Gateway endpoint (free) |
| Reach another AWS service with no internet at all | Interface endpoint |
| Connect 2 or 3 VPCs | Peering |
| Connect many VPCs | Transit Gateway |
| Connect your office | VPN first, Direct Connect later |
| Let one person reach a private server | Session Manager (no VPN needed) |

> [!mistake] Building a big network too early
> A small company often needs one VPC per account, a free S3 endpoint, and nothing else. A Transit Gateway on day one is only a monthly bill.

> [!exercise] Find the cheapest way
> 1. Servers in private subnets read 5 TB a month from S3, through a NAT gateway. What does this cost, and what do you change?
> 2. Two VPCs must talk to each other. Both have the range `10.0.0.0/16`. Peering does not work. Why?
> 3. A company has 14 VPCs, and each must reach each. Peering or Transit Gateway?
> 4. The office needs a safe connection to AWS next week. What do you take?
>
> **Answers:** 1. About 5,000 GB × $0.045 = $225, only for the processing. A gateway endpoint for S3 is free, and the $225 are gone. 2. The addresses overlap. No router can know which `10.0.1.5` you mean. Plan different ranges from the beginning. 3. Transit Gateway. With peering, you would need 91 connections. 4. A VPN. It is ready in an hour. Direct Connect takes weeks.

## Summary

- Gateway endpoints for S3 and DynamoDB are free. Always add them.
- Interface endpoints cost money per zone and per GB.
- Peering is simple and cheap for a few VPCs. Transit Gateway is for many.
- VPN is fast to set up. Direct Connect is for heavy, steady traffic.

```quiz
Q: Which two services have a free gateway endpoint?
A: S3 and DynamoDB.
Q: VPC A is peered with B, and B with C. Can A talk to C?
A: No. Peering is not a chain. You need a direct peering, or a Transit Gateway.
Q: Roughly how much do ten interface endpoints in two zones cost each month?
A: About $146, plus data. 10 × 2 × $0.01 × 730 hours.
```
