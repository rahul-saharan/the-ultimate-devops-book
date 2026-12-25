# Troubleshooting: A Method, and 15 Common Problems

Good engineers do not know every answer. They have a **method**. This chapter gives you one, and then the 15 AWS problems that everybody has.

## The method

1. **Read the error message.** Completely. Aloud. This solves one problem in three.
2. **What changed?** Look at deploys, at `git log`, and at [CloudTrail](#/ch/cloudtrail-config).
3. **Make it smaller.** Cut the way in half, and test in the middle. Then again.
4. **One idea, one test.** "I think it is the security group. If I am right, `nc` will hang."
5. **Write down** what you tried.
6. **After 30 minutes without progress, ask.** Say what you want, what you see and what you tried.

```arch
title: Cut the way in half
size: 6.2x1.6
node: u "Browser" 0,0.2 browser:blue
node: d "DNS" 1.3,0.2 route53
node: l "Load balancer" 2.6,0.2 elb
node: a "App" 3.9,0.2 container
node: b "Database" 5.2,0.2 rds
edge: u > d
edge: d > l
edge: l > a hl
edge: a > b
step: l > a | Start in the **middle**. Does the app answer when you ask it directly, from inside? `curl localhost:8080/health`
step: a > b | Yes, but it has errors: the problem is to the right. Test the database next.
step: d > l | The app is fine: the problem is to the left. Test the load balancer, then DNS.
```

## What the error tells you

| You see | It means | Look at |
|---|---|---|
| **Timeout** (it hangs) | A packet is thrown away silently | Security group, route, NACL, wrong subnet |
| **Connection refused** (at once) | The server is there, but nobody listens on this port | Is the app running? Which port? Does it listen on `0.0.0.0`? |
| **Could not resolve host** | DNS | Name wrong? Private zone? |
| **Certificate error** | TLS | Wrong name, expired, no HTTPS listener |
| **403 / AccessDenied** | You are known, but not allowed | IAM, bucket policy, SCP |
| **401** | Nobody knows who you are | Token missing or expired |
| **429 / Throttling** | Too many calls | Quota, retry with waiting |
| **500** | The app has a bug | The app's log |
| **502 / 503 / 504** | The load balancer and your app do not understand each other | See below |

> [!key] Hangs or refuses?
> This one question saves hours. **Hangs** = network (security group, route). **Refuses** = the program is not running or uses another port.

## 502, 503 or 504?

These three come from the load balancer:

| Code | Meaning | Usual reasons |
|---|---|---|
| **502** Bad gateway | The app gave a broken answer or hung up | The app crashed. Or its keep-alive time is **shorter** than the 60 seconds of the load balancer. |
| **503** Unavailable | There is no healthy target | Health check fails, service has 0 copies |
| **504** Timeout | The app did not answer in 60 seconds | Slow database, security group between load balancer and app |

## The 15 problems

### 1. I cannot open my website on EC2

Check in this order: Is the instance running, with a **public** IP? Does the security group allow port 80? You typed `https://`, but there is only `http://`? Is the app running: `curl localhost`? Does it listen on `0.0.0.0`, not on `127.0.0.1` (`sudo ss -ltnp`)?

### 2. SSH: "Connection timed out"

Your IP address changed, and the security group has the old one. Better: use **Session Manager**, and forget port 22.

### 3. SSH: "Permission denied (publickey)"

Wrong user name. Amazon Linux: `ec2-user`, Ubuntu: `ubuntu`. Or the wrong key.

### 4. The app cannot reach the database

It hangs: the security group of the database must allow port 5432 **from the security group of the app**. "Password failed": the network is okay, look at the secret.

### 5. A private server has no internet

The route table of the private subnet needs `0.0.0.0/0` to a **NAT gateway**, and the NAT gateway must be in a **public** subnet.

### 6. S3 says "Access Denied", but my policy is right

Look for: an explicit Deny in the bucket policy. The object is encrypted with a KMS key that you may not use. `ListBucket` needs the ARN of the **bucket**, `GetObject` needs the ARN with `/*`. The file does not exist, and you may not list: then S3 says 403, not 404.

### 7. I do not understand the AccessDenied

```bash
aws sts get-caller-identity
```

You are often a different person than you think. Then read the message: "with an explicit deny in a service control policy" tells you exactly where.

### 8. Lambda: "Task timed out after 3.00 seconds"

The default is 3 seconds. Set it higher. If it is in a VPC and calls the internet, it has no way out: it needs a NAT gateway or an endpoint.

### 9. Lambda works in the test, but not from S3 or API Gateway

The **permission** is missing: who may call the function? Look at *Configuration, Permissions, Resource-based policy*.

### 10. ECS: the task starts and stops, again and again

Open the stopped task, and read **Stopped reason**:

| Reason | Fix |
|---|---|
| `CannotPullContainerError` | No way to ECR (NAT or endpoint), or a wrong tag |
| `ResourceInitializationError ... secrets` | The **execution role** may not read the secret |
| `Essential container exited (1)` | A bug or a missing variable. Read the log. |
| `Task failed ELB health checks` | Wrong path or port, or the app starts slowly: longer grace period |
| `exec format error` | Image for Intel on Arm, or the other way |
| `OutOfMemory` (137) | Give it more memory |

### 11. CORS error in the browser

The browser protects the user. Your API must send the header `Access-Control-Allow-Origin` with your website. Test with `curl`: if it works there, it is CORS. Also check: your API sends the header on **errors** too? Often the real problem is a 500.

### 12. CloudFront shows the old file

It is in the cache. Create an **invalidation** for `/*`, and next time use file names with a hash: `app.3f9a1.js`.

### 13. DNS does not work after a change

Ask directly: `dig +short shop.example.com @1.1.1.1`. Old answers live until the TTL is over. Is the domain using the **name servers** of your hosted zone? Two hosted zones with the same name are a classic mistake.

### 14. CloudFormation is stuck in ROLLBACK_COMPLETE

This stack was never created correctly. You can only delete it. Then read the **first** red event from the bottom, not the last one.

### 15. "It worked yesterday"

A certificate expired. A key was changed. A disk is full (`df -h`). A quota is reached. The free credit is used up. A package without a fixed version was updated.

## Useful commands

```bash
# Who am I, and where?
aws sts get-caller-identity
aws configure list

# What happened in the last hour?
aws cloudtrail lookup-events --max-results 20 \
  --lookup-attributes AttributeKey=ReadOnly,AttributeValue=false \
  --query 'Events[].[EventTime,Username,EventName]' --output table

# Follow a log
aws logs tail /ecs/shop-api --since 15m --follow --filter-pattern ERROR

# Is the way open?
nc -zv -w 3 shop.abc123.us-east-1.rds.amazonaws.com 5432

# Why are my targets not healthy?
aws elbv2 describe-target-health \
  --target-group-arn arn:aws:elasticloadbalancing:us-east-1:111122223333:targetgroup/shop/abc123 \
  --query 'TargetHealthDescriptions[].[Target.Id,TargetHealth.State,TargetHealth.Description]' \
  --output table
```

For network problems, there is also **VPC Reachability Analyzer**. You give a start and an end, and it says which rule blocks. One check costs $0.10. That is cheap for an hour of your life.

## How to ask for help

Bad: "Hi, S3 does not work."

Good:

```text
I want:    upload a file to s3://shop-photos/in/ from Lambda "resize"
I see:     AccessDenied on PutObject, since the deploy at 14:10
I tried:   - the same upload with my own user: works
           - role "resize-role" has s3:PutObject on shop-photos/*
Question:  Can the bucket policy or KMS block it? How can I see that?
```

Often you find the answer while you write this. Programmers call it **rubber duck debugging**: explain the problem to a rubber duck.

> [!tip] AI as a helper
> Give an AI the exact error, the setup and what you tried. It is good at ideas. Check each idea with a test. Never paste passwords, keys or customer data. And never run a command that you do not understand, most of all not one with `delete`.

> [!exercise] Name the cause
> 1. `curl` to your server hangs for two minutes.
> 2. `curl` says "Connection refused" at once.
> 3. The load balancer shows 503 after a deploy.
> 4. `aws s3 ls` works on your laptop, but not on the server.
>
> **Answers:** 1. Security group or route. 2. The app is not running, or listens on another port or only on 127.0.0.1. 3. No healthy target: the health check fails with the new version. 4. The server has no role, or a role without S3 rights.

## Summary

- Read, ask what changed, cut in half, one idea and one test.
- Hangs = network. Refuses = the program.
- 502 broken answer, 503 no healthy target, 504 too slow.
- `aws sts get-caller-identity` first when access is denied.
- Ask for help after 30 minutes, with a good question.

```quiz
Q: A connection hangs and then times out. What do you check first?
A: The security group, then the route table.
Q: The load balancer answers 503. What does it mean?
A: It has no healthy target. Look at the health checks.
Q: S3 gives 403 for a file that does not exist. Why?
A: You are not allowed to list the bucket, so S3 does not tell you that the file is missing.
Q: What is the first command for any AccessDenied?
A: aws sts get-caller-identity
```
