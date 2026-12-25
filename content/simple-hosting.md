# Simple Hosting: Lightsail, Beanstalk, Amplify and ECS Express

You have an app. You do not want to learn VPCs, load balancers and IAM first. You want it online **today**. AWS has four services for this.

## Choose in ten seconds

```mermaid
flowchart TB
    A{What do you have?} -->|A frontend: React,<br/>Next.js, Vue| B[Amplify Hosting]:::ok
    A -->|WordPress, or one<br/>small server| C[Lightsail]:::ok
    A -->|A container image| D[ECS Express Mode]:::ok
    A -->|Code: Node, Python,<br/>Java, PHP| E[Elastic Beanstalk]:::ok
```

| Service | You bring | You get | From about |
|---|---|---|---|
| **Amplify Hosting** | A Git repository | A site with HTTPS. Each push goes online. | $0 a month |
| **Lightsail** | Nothing, or your files | A server for a fixed price | $5 a month |
| **Elastic Beanstalk** | A folder with code | Servers, load balancer and updates, made for you | $10 a month |
| **ECS Express Mode** | A container image | An HTTPS address, load balancer and scaling | $30 a month |

## Lightsail: a server with a fixed price

It works like the small hosting companies. The price includes the server, the disk, an IP address and traffic.

```screen
path: Amazon Lightsail > Create an instance
title: A WordPress server with a fixed price
panel: Instance location
select: Region = Virginia (us-east-1)
panel: Pick your instance image
radio: *Linux/Unix | Microsoft Windows
tiles: *WordPress {1} | Node.js | LAMP | OS Only {2}
panel: Choose your instance plan {3}
tiles: $5 USD::0.5 GB, 2 vCPUs, 20 GB SSD, 1 TB | *$7 USD::1 GB, 2 vCPUs, 40 GB SSD, 2 TB {4} | $12 USD::2 GB, 2 vCPUs, 60 GB SSD, 3 TB
panel: Identify your instance
input: Unique name = my-blog
buttons: !Create instance {5}
---
1. **An app is already installed.** After two minutes WordPress is running.
2. **OS Only.** An empty Linux. You install everything.
3. [$] **Plan.** The price for a full month. You pay per hour, up to this amount.
4. [+] **The $7 plan.** With 0.5 GB, WordPress is often too slow.
5. [$] **Create instance.** You pay from now until you **delete** it. A stopped Lightsail server still costs the full price.
```

After you create it, do three things: add a **static IP** (free while a server uses it), point your domain to it, and turn on **automatic snapshots** as a backup.

> [!mistake] Stop does not save money here
> In EC2, a stopped server costs only its disk. In Lightsail, a stopped server costs **the same**. Delete it when you do not need it.

## Amplify Hosting: from Git to the web

1. Open **AWS Amplify** and choose **Deploy an app**.
2. Connect GitHub, and choose the repository and branch.
3. Amplify sees your framework and suggests the build commands.
4. Press **Save and deploy**.

Every push builds and publishes again. Each branch can have its own address, so your team can look at a change before it goes live.

> [!cost] Fixed plans
> Amplify has plans now: **Basic** for $0, **Pro** for $20 and **Pro Plus** for $45 a month. When an allowance is used up, that part **pauses** until next month. So the Basic plan cannot give you a surprise bill, but your site can be offline.

## Elastic Beanstalk: you bring code, it builds the servers

You upload a folder. Beanstalk creates EC2 servers, a load balancer, scaling and logs. All of it is in **your** account, and you can look at every part.

```bash
pip install awsebcli
cd my-node-app
eb init my-app --platform node.js --region us-east-1
eb create my-app-test --single
eb open
```

`--single` means one server and no load balancer. This is the cheap choice for tests.

A new version:

```bash
eb deploy
eb logs
```

And at the end:

```bash
eb terminate my-app-test
```

Beanstalk itself is free. You pay for the servers, the disks and the load balancer that it creates.

## ECS Express Mode: a container with an address

AWS App Runner was the old answer for this. It does not take new customers anymore. **ECS Express Mode** is the new way. You give it three things: an image and two roles.

```screen
path: Amazon Elastic Container Service > Express mode
title: From an image to an HTTPS address
panel: Service
input: Image URI = 111122223333.dkr.ecr.us-east-1.amazonaws.com/hello:v1 {1}
select: Task execution role = ecsTaskExecutionRole {2}
select: Infrastructure role = ecsInfrastructureRoleForExpressServices {3}
panel: Additional configurations
input: Container port = 8080 {4}
input: Health check path = /health {5}
info: CPU = 1 vCPU
info: Memory = 2 GB
buttons: Cancel | !Create {6}
---
1. **Image.** Your container from ECR. See [Containers and ECR](#/ch/containers-basics).
2. **Task execution role.** Lets ECS load your image and write logs.
3. **Infrastructure role.** Lets ECS create the load balancer, the scaling and the certificate for you.
4. [!] **Port.** Must be the port on which your app listens. A wrong port is the most common reason for a failed start.
5. [+] **Health check.** An address of your app that answers with 200. If it does not, ECS restarts the container.
6. [$] **Create.** Creates a load balancer (from about $16 a month) and at least one running container.
```

Express Mode has no price of its own. You pay for Fargate, the load balancer and logs. Several Express services can share one load balancer, so the second app is cheaper.

Everything it creates is a normal ECS service. When your app grows, you change the parts yourself. You do not start again.

## The honest comparison

| | Lightsail | Beanstalk | Amplify | ECS Express |
|---|---|---|---|---|
| Grows by itself | No | Yes | Yes | Yes |
| You update the system | Yes | Partly | No | Only your image |
| Easy to move to "real" AWS later | Hard | Good | Medium | **Very good** |
| Good for | Blogs, small tools | Classic web apps | Frontends | APIs and web apps in containers |

> [!exercise] Which one?
> 1. Your aunt wants a WordPress site for her bakery.
> 2. A React app on GitHub with 200 visitors a day.
> 3. A Python API that is already in Docker.
>
> **Answers:** 1. Lightsail. 2. Amplify, or [S3 with CloudFront](#/ch/project-static-site). 3. ECS Express Mode.

## Clean up

- **Lightsail:** delete the instance, its snapshots, and the static IP. A static IP without a server costs money.
- **Amplify:** App settings, then **Delete app**.
- **Beanstalk:** `eb terminate`. Then look for a bucket whose name starts with `elasticbeanstalk-`.
- **ECS Express:** delete the service, and then check that the load balancer is gone.

## Summary

- Lightsail is one server for a fixed price. Beanstalk makes servers from your code. Amplify publishes a frontend from Git. ECS Express runs a container.
- A stopped Lightsail server costs the full price.
- ECS Express and Beanstalk create normal AWS parts, so you can grow later.

```quiz
Q: You stop a Lightsail server for a month. How much do you save?
A: Nothing. You must delete it to stop paying.
Q: App Runner is closed for new customers. What do you use for a container with an HTTPS address?
A: ECS Express Mode.
Q: Does Elastic Beanstalk have its own price?
A: No. You pay for the servers, disks and load balancer that it creates.
```
