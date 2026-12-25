# Load Balancers

A **load balancer** stands in front of your servers and shares the visitors between them. Think of a person at a bank who sends each customer to a free counter, and never to a closed one.

## Why you need one

- **More visitors:** ten servers work together behind one address.
- **Broken server:** the load balancer notices and stops sending visitors there.
- **Safety:** your servers stay private. Only the load balancer is public.
- **HTTPS:** it handles the certificate, so your servers do not have to.

```arch
title: Only healthy servers get visitors
size: 6x3.4
node: u "Users" 0,1.05 users
node: l "Load balancer" 1.9,1.05 elb
node: a "Server 1|healthy" 4.3,0 ec2
node: b "Server 2|healthy" 4.3,1.2 ec2
node: c "Server 3|broken" 4.3,2.4 server:red
edge: u > l
edge: l > a ok
edge: l > b ok
edge: l > c dashed bad
step: u > l | All visitors go to one address: the load balancer.
step: l > a | It asks each server every few seconds: "Are you okay?" (health check). Server 1 answers with 200.
step: l > b | Server 2 also answers. The visitors are shared between the two.
step: l > c | Server 3 does not answer. It gets **no** visitors. When it is healthy again, it comes back by itself.
```

## The types

| Type | Understands | Use it for |
|---|---|---|
| **Application (ALB)** | Web requests: address, path, headers | Websites and APIs. This is the usual choice. |
| **Network (NLB)** | Only connections | Very high speed, fixed IPs, games, non-web apps |
| **Gateway (GWLB)** | Network packets | Security devices from other companies |

The old **Classic** load balancer still exists. Do not use it for new work.

## The three parts

1. **Listener:** which door to open, for example HTTPS on port 443.
2. **Rule:** where to send each request. For example, `/api/*` goes to the API servers.
3. **Target group:** the list of servers, containers or functions, with a **health check**.

> [!jargon] Health check
> Every few seconds the load balancer asks each server, "Are you well?", for example by opening `/health`. If a server fails several times, it gets no more visitors until it recovers.

## Hands-on

You need two public subnets in different zones, and a security group that allows port 80.

```screen
path: EC2 > Load balancers > Create Application Load Balancer
title: Create an Application Load Balancer
panel: Basic configuration
input: Load balancer name = web
radio: *Internet-facing {1} | Internal
panel: Network mapping
select: VPC = shop-vpc
check: *us-east-1a: public subnet 1 {2} | *us-east-1b: public subnet 2
panel: Security groups
select: Security groups = web-alb: 80 and 443 from everywhere {3}
panel: Listeners and routing
table: Protocol | Port | Default action
row: HTTP | 80 | Redirect to HTTPS {4}
row: HTTPS | 443 | Forward to target group: web {5}
select: Default SSL/TLS server certificate = From ACM: shop.example.com {6}
panel: Optimize with service integrations - optional
check: Include AWS WAF security protections {7}
buttons: Cancel | !Create load balancer {8}
---
1. **Internet-facing** is for visitors. **Internal** is for services that only talk to each other.
2. [!] **Zones.** At least two, and take the **public** subnets. With private ones, nobody reaches your site.
3. [+] **Security group.** Make an extra one for the load balancer. The servers then allow only this group.
4. [+] **Redirect.** Everybody who types `http://` lands on `https://`.
5. **Target group.** The list of your servers or containers, with the health check. Create it first, or with the link next to the field.
6. **Certificate.** Free from ACM. It renews itself.
7. [$] **WAF.** A firewall for websites. Useful, but it has its own price.
8. [$] **Create.** From now on about **$16 a month**, plus the IP addresses, also without visitors.
```

With commands:

```bash
ALB=$(aws elbv2 create-load-balancer --name web-alb \
  --subnets subnet-0aaa1111 subnet-0bbb2222 \
  --security-groups sg-0lb12345 \
  --query "LoadBalancers[0].LoadBalancerArn" --output text)

TG=$(aws elbv2 create-target-group --name web-servers \
  --protocol HTTP --port 80 --vpc-id vpc-0abc1234 \
  --health-check-path /health \
  --query "TargetGroups[0].TargetGroupArn" --output text)

aws elbv2 register-targets --target-group-arn $TG \
  --targets Id=i-0aaa1111 Id=i-0bbb2222

aws elbv2 create-listener --load-balancer-arn $ALB \
  --protocol HTTP --port 80 \
  --default-actions Type=forward,TargetGroupArn=$TG
```

Check which servers are healthy:

```bash
aws elbv2 describe-target-health --target-group-arn $TG \
  --query "TargetHealthDescriptions[].[Target.Id,TargetHealth.State]" --output table
```

## HTTPS with a free certificate

1. Open **Certificate Manager (ACM)** and request a public certificate for your domain.
2. Choose DNS validation and add the record that ACM shows you. In Route 53 this is one click.
3. Add an HTTPS listener on port 443 with the certificate.
4. Change the port 80 listener to **redirect** to 443.

Public ACM certificates used with a load balancer or CloudFront are free, and they renew by themselves while the DNS record stays in place.

## What does it cost?

> [!cost]
> An ALB in Virginia costs **$0.0225 per hour** (about **$16.40 a month**), plus **$0.008 per LCU-hour**.
> It also uses at least two public IPv4 addresses, about $7.30 a month.
> So even a quiet load balancer costs about **$24 to $30 a month**.

> [!jargon] LCU
> An **LCU** (load balancer capacity unit) measures how busy the load balancer is: new connections, open connections, data and rules. You pay for whichever is highest. A small site uses less than 1 LCU.

Ways to pay less:

- **Share one ALB** between many apps with rules, such as `shop.example.com` and `blog.example.com`.
- **Delete unused ones.** A load balancer with no servers still costs money.
- **Do you need it at all?** One small server, or an API on Lambda, does not need an ALB.

> [!mistake] The 502, 503 and 504 errors
> - **502:** your app crashed or sent a bad answer.
> - **503:** there are no healthy servers in the target group.
> - **504:** your app was too slow to answer.
>
> All three point to your **app or health check**, and rarely to the load balancer.

## Clean up

```bash
aws elbv2 delete-load-balancer --load-balancer-arn $ALB
aws elbv2 delete-target-group --target-group-arn $TG
```

> [!exercise] Read the numbers
> 1. All targets are `unhealthy`. On the server, `curl localhost:8080/` works, but `curl localhost:8080/health` gives 404. What is wrong?
> 2. The page says **502**. And on another day **504**. What is the difference?
> 3. You have five small websites, each with its own ALB, about $24 a month. What do you change, and what do you save?
> 4. During a deploy, users get errors for some seconds. What helps?
>
> **Answers:** 1. The health check asks for a path that does not exist. Change the path in the target group, or add `/health` to the app. 2. 502: the server gave a broken answer or closed the connection. Often the program crashed. 504: the server did not answer in time. Often it waits for the database. 3. One ALB with a rule for each name. You save about 4 × $24 = $96 a month. 4. A *deregistration delay*, so that open requests can finish, and a program that ends slowly when it gets the signal TERM.

## Summary

- Use an ALB for websites and APIs, and an NLB for special network needs.
- Health checks remove broken servers by themselves.
- Certificates from ACM are free. Always use HTTPS.
- An idle ALB costs about $24 a month with its IP addresses. Share it or delete it.

```quiz
Q: Users see error 503. Where do you look first?
A: The target group. Probably no server is passing the health check.
Q: How can three small websites use one ALB?
A: Add rules that send each host name to its own target group.
Q: Does a load balancer with no servers cost money?
A: Yes. You pay per hour while it exists.
```
