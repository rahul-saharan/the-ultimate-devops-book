# VPC: Your Private Network

A **VPC** (Virtual Private Cloud) is your own private network inside AWS. Your servers and databases live in it. Nobody can enter unless you open a door.

Think of a VPC as a plot of land with a wall. **You** decide where to put the gate.

## The parts of a VPC

| Part | Simple meaning |
|---|---|
| **VPC** | The land, with a range of addresses such as `10.0.0.0/16` |
| **Subnet** | A piece of the land. Each subnet is in one Availability Zone. |
| **Route table** | Road signs. They say where traffic should go. |
| **Internet gateway** | The main gate to the internet. Free. |
| **NAT gateway** | A one-way door. Private servers can go out, but strangers cannot come in. **Not free.** |
| **Security group** | A guard at the door of each server |

## Public and private subnets

This is the most important idea in this chapter.

- A **public subnet** has a road to the internet gateway. Load balancers live here.
- A **private subnet** has no direct road from the internet. App servers and databases live here.

```arch
title: A VPC with all its parts
size: 6.4x4.6
node: net "Internet" 0,1.3 globe
group: "VPC 10.0.0.0/16" 1.2,0 5.2x4.6 vpc
group: "Public subnet 10.0.1.0/24" 1.4,0.35 4.8x1.95 public
group: "Private subnet 10.0.11.0/24" 1.4,2.45 4.8x1.95 private
node: igw "Internet gateway|the gate" 1.55,0.75 r_igw
node: lb "Load balancer" 3.2,0.75 elb
node: nat "NAT gateway|$33 a month" 4.95,0.75 r_nat
node: app "App server" 3.2,2.85 ec2
node: db "Database" 1.55,2.85 rds
edge: net > igw both rl
edge: igw > lb
edge: lb > app
edge: app > db
edge: app > nat "updates" dashed rb
step: net > igw | The **internet gateway** is the only gate to the internet. Without it, nothing comes in or out.
step: igw > lb | The **public** subnet has a road sign (route) to this gate. So the load balancer can be reached.
step: lb > app | The app server is in the **private** subnet. Nobody on the internet can reach it directly. Only the load balancer can.
step: app > db | The database talks only with the app.
step: app > nat | The app needs updates from the internet. The **NAT gateway** lets it go **out**, but nobody comes **in**. It is the expensive part of this picture.
```

> [!key] What makes a subnet public?
> Only one thing: its route table has the line `0.0.0.0/0 → internet gateway`. There is no "public" switch.

## The default VPC

Every Region in an advanced account starts with a **default VPC**. All its subnets are public. It is fine for learning. For a real app, build your own with private subnets.

## How many addresses?

A VPC can be from `/16` (65,536 addresses) to `/28` (16). AWS keeps **5** addresses in every subnet for itself. So a `/24` has 251 usable addresses, not 256.

A good simple plan for two zones:

| Subnet | Zone a | Zone b |
|---|---|---|
| Public | `10.0.1.0/24` | `10.0.2.0/24` |
| Private (apps) | `10.0.11.0/24` | `10.0.12.0/24` |
| Private (databases) | `10.0.21.0/24` | `10.0.22.0/24` |

> [!tip] Do not use the same range twice
> If you may connect two VPCs one day, give them different ranges, such as `10.0.0.0/16` and `10.1.0.0/16`. Networks with the same range are hard to connect.

## Hands-on: build a VPC

The console has a very good helper: **VPC**, then **Create VPC**, then **VPC and more**. It draws a picture while you choose.

```screen
path: VPC > Your VPCs > Create VPC
title: The helper VPC and more
panel: VPC settings
radio: VPC only | *VPC and more {1}
input: Name tag auto-generation = shop {2}
input: IPv4 CIDR block = 10.0.0.0/16 {3}
select: Tenancy = Default {4}
select: Number of Availability Zones (AZs) = 2 {5}
select: Number of public subnets = 2
select: Number of private subnets = 2 {6}
select: NAT gateways ($) = None {7}
select: VPC endpoints = S3 Gateway {8}
check: *Enable DNS hostnames | *Enable DNS resolution {9}
side: Preview
info: VPC = shop-vpc
info: Subnets (4) = 2 public, 2 private
info: Route tables (3) = 1 public, 2 private
info: Network connections (2) = igw, vpce-s3
end:
buttons: Cancel | !Create VPC {10}
---
1. [+] **VPC and more.** Creates everything together, and draws it on the right. **VPC only** makes an empty network.
2. **Name tag.** All parts get names such as `shop-subnet-public1-us-east-1a`.
3. [!] **CIDR block.** The range of addresses. You **cannot change** it later, only add another. Do not use the same range in two VPCs.
4. [$] **Tenancy.** Leave **Default**. **Dedicated** gives you your own hardware, and is very expensive.
5. [+] **Zones.** Two for most apps. With one zone, you are offline when it fails.
6. **Private subnets.** For apps and databases. If you want to keep them apart, choose 4.
7. [$] **NAT gateways.** About **$33 a month for each**. Choose **None** for learning.
8. [+] **S3 Gateway.** A free private way to S3. Always take it.
9. **DNS.** Leave both on. Many services need them.
10. **Create VPC.** The VPC, subnets and routes cost nothing.
```

The same with commands, so you can see each part:

```bash
# 1. The network
VPC=$(aws ec2 create-vpc --cidr-block 10.0.0.0/16 \
  --query Vpc.VpcId --output text)

# 2. One public and one private subnet
PUB=$(aws ec2 create-subnet --vpc-id $VPC --cidr-block 10.0.1.0/24 \
  --availability-zone us-east-1a --query Subnet.SubnetId --output text)
PRI=$(aws ec2 create-subnet --vpc-id $VPC --cidr-block 10.0.11.0/24 \
  --availability-zone us-east-1a --query Subnet.SubnetId --output text)

# 3. The gate to the internet
IGW=$(aws ec2 create-internet-gateway \
  --query InternetGateway.InternetGatewayId --output text)
aws ec2 attach-internet-gateway --internet-gateway-id $IGW --vpc-id $VPC

# 4. The road sign that makes the first subnet public
RT=$(aws ec2 create-route-table --vpc-id $VPC \
  --query RouteTable.RouteTableId --output text)
aws ec2 create-route --route-table-id $RT \
  --destination-cidr-block 0.0.0.0/0 --gateway-id $IGW
aws ec2 associate-route-table --route-table-id $RT --subnet-id $PUB
```

The private subnet has no road to the gate, so it stays private.

## The NAT gateway, and its price

Servers in a private subnet sometimes need the internet, for example to download updates. A **NAT gateway** lets them go out, and blocks strangers from coming in.

> [!cost] The NAT gateway is the most famous surprise on AWS bills
> - **$0.045 per hour**, which is about **$33 a month**, even if nobody uses it
> - plus **$0.045 for every GB** that passes through
> - plus a public IPv4 address, about $3.65 a month
>
> One NAT gateway per zone in three zones is about **$110 a month** before any traffic.

Ways to avoid or reduce it:

| Idea | When it works |
|---|---|
| Do not use one at all | Learning, or apps that never call the internet |
| Use one instead of three | Test environments. If its zone fails, others lose internet. |
| Add a free **gateway endpoint** for S3 and DynamoDB | Almost always. See [next chapters](#/ch/vpc-connect). |
| Use IPv6 with an egress-only internet gateway | When the sites you call support IPv6. The gateway is free. |

> [!note] Regional NAT gateway
> AWS now also offers a **regional** NAT gateway that covers several zones as one resource. It is simpler to manage, but you still pay per hour for each zone it is active in.

## Clean up

Delete in the opposite order:

```bash
aws ec2 delete-subnet --subnet-id $PUB
aws ec2 delete-subnet --subnet-id $PRI
aws ec2 delete-route-table --route-table-id $RT
aws ec2 detach-internet-gateway --internet-gateway-id $IGW --vpc-id $VPC
aws ec2 delete-internet-gateway --internet-gateway-id $IGW
aws ec2 delete-vpc --vpc-id $VPC
```

If you made a NAT gateway, delete it **first**, and then release its Elastic IP address. The IP keeps costing money until you release it.

> [!exercise] Public or private?
> A small shop has: a load balancer, two web servers, a PostgreSQL database and a cache.
>
> 1. Which parts go into public subnets?
> 2. How many subnets do you need for two zones?
> 3. The web servers must download updates. Name two ways, and their price.
> 4. A server in a "public" subnet has no internet. Name three things to check.
>
> **Answers:** 1. Only the load balancer. 2. At least four: public and private, in each of two zones. Many teams make six, with extra subnets for the database. 3. A NAT gateway for about $33 a month plus traffic, or no NAT at all: a ready AMI with all updates, and endpoints for the AWS services. 4. Does the route table have `0.0.0.0/0` to the internet gateway? Does the server have a public address? Does the security group allow traffic to go out?

## Summary

- A VPC is your private network. Subnets are pieces of it, each in one zone.
- A subnet is public only if its route table points to an internet gateway.
- Put databases and app servers in private subnets.
- A NAT gateway costs about $33 a month even when idle. Use it only when needed.

```quiz
Q: What makes a subnet public?
A: A route to an internet gateway in its route table.
Q: Your database is in a public subnet. What should you change?
A: Move it to a private subnet. Only your app servers need to reach it.
Q: How much does an idle NAT gateway cost per month?
A: About $33 for the hours, plus about $3.65 for its public IPv4 address.
```
