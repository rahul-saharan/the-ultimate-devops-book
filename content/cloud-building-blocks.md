# The Eight Building Blocks of Every Cloud

AWS has more than 200 services. Azure and Google Cloud have hundreds too. This scares everybody at the start.

Here is the good news: **almost all of them belong to eight groups.** Learn the eight groups, and each new service name is only "another one of those".

## The eight blocks

```arch
title: The eight building blocks, and how they fit together
size: 6x4
group: "8. Watch, protect and pay for everything" 0,0 6x4 cloud
group: "2. Network: your private area" 1.3,0.4 4.55x3.5 vpc
node: u "Users" 0.1,1.3 users:grey
node: id "1. Identity|who may do what" 0.1,2.7 lock:red
node: lb "Entry door|load balancer" 1.7,1.3 split:purple
node: c "3. Compute|runs your code" 3,1.3 cpu:orange
node: db "5. Database|orders, users" 4.5,0.7 db:blue
node: s "4. Storage|files, pictures" 4.5,1.9 bucket:green
node: q "6. Messages|work for later" 3,2.7 queue:pink
node: a "7. Automation|builds it all" 1.7,2.7 gear:teal
edge: u > lb "request"
edge: lb > c
edge: c > db
edge: c > s
edge: c > q
step: u > lb | A user comes in through the **network**. The entry door sends each request to a computer that is free.
step: lb > c | **Compute** is where your code runs: a virtual machine, a container or a function.
step: c > db | The code reads and writes the **database**: users, orders, prices.
step: c > s | Big files go to **storage**: pictures, videos, backups.
step: c > q | Slow work, such as sending an email, goes into a **message** queue. The user does not wait for it.
step: id | **Identity** decides who and what may use each part. The code itself also needs permission.
step: a | **Automation** builds all this from a text file, the same way each time.
```

Now one by one.

## 1. Identity: who may do what

Users, passwords, roles and permissions. In every cloud, this comes first. If identity is wrong, nothing else is safe.

*Everyday example:* the keys and badges of an office.

## 2. Network: how things connect

Your private area, with addresses, doors and walls. It also has domain names, load balancers, and copies of your files near the users.

*Everyday example:* the roads, walls and gates of a town.

## 3. Compute: what runs your code

Virtual machines, containers and functions. You saw them in [What Is a Server?](#/ch/what-is-a-server).

*Everyday example:* the workers.

## 4. Storage: where files live

There are three kinds. People often mix them up:

| Kind | How it works | Used for |
|---|---|---|
| **Object storage** | Files with a web address. No limit. Cheap. | Pictures, videos, backups, websites |
| **Block storage** | A disk for **one** server | The disk of a virtual machine or database |
| **File storage** | A folder that **many** servers share | Shared documents, older apps |

*Everyday example:* object storage is a huge warehouse with a number for each box. Block storage is the drawer in your desk. File storage is the shared cupboard in the hall.

## 5. Database: organized data

Data that you search and change all the time. **SQL** databases have tables with fixed columns. **NoSQL** databases are more flexible and very fast for simple questions.

*Everyday example:* the notebook of the shop, always sorted.

## 6. Messages: parts talk without waiting

A **queue** keeps work until somebody does it. A **topic** tells many listeners at once: "A new order arrived!"

*Everyday example:* the order tickets in a kitchen.

## 7. Automation: the setup as code

You write in a file what you want, and a tool creates it. It also includes the pipelines that test and deploy your code.

*Everyday example:* a recipe. Anyone can cook the same meal again.

## 8. Watch, protect, pay

Metrics, logs, alarms, security checks and the bill. Beginners forget this block, and it is where most trouble starts.

*Everyday example:* the lights in a car. They tell you about a problem before the engine stops.

## The same blocks in three clouds

| Block | AWS | Azure | Google Cloud |
|---|---|---|---|
| Identity | IAM | Microsoft Entra ID, RBAC | Cloud IAM |
| Network | VPC | Virtual Network | VPC |
| Compute: VM | EC2 | Virtual Machines | Compute Engine |
| Compute: function | Lambda | Functions | Cloud Run functions |
| Object storage | S3 | Blob Storage | Cloud Storage |
| SQL database | RDS | Azure SQL, Azure Database | Cloud SQL |
| Queue | SQS | Queue Storage, Service Bus | Pub/Sub |
| Setup as code | CloudFormation | Bicep, ARM | Infrastructure Manager (Terraform) |
| Watch | CloudWatch | Azure Monitor | Cloud Monitoring, Cloud Logging |

The full list is in [Same Service, Three Names](#/ch/service-map).

## Use the blocks: read any design

Someone shows you a strange diagram with 15 icons. Do not panic. Ask for each icon: **which block is this?** Then follow one request from the user to the data.

> [!exercise] Design a photo app with blocks
> People upload photos, see the photos of friends, and get a message when somebody likes a photo. Which block do you need for each job?
>
> 1. Keep the photos
> 2. Remember users and likes
> 3. Make a small version of each photo, without the user waiting
> 4. Only friends may see a photo
> 5. Somebody checks if it is slow
>
> **Answers:** 1. Object storage. 2. Database. 3. Messages, plus a function (compute). 4. Identity. 5. Watch.

## Summary

- Every cloud has the same eight blocks: identity, network, compute, storage, database, messages, automation, and watch/protect/pay.
- Object storage is for files with an address. Block storage is a disk for one server. File storage is a shared folder.
- For any new service, first ask: which block is it?

```quiz
Q: Where do you keep a million user photos: in block storage, file storage or object storage?
A: Object storage. It has no limit, it is cheap, and each file has an address.
Q: Why use a queue to send emails?
A: The user does not wait. The work is done later, and it is not lost if the email service is down.
Q: Which block should you set up first, and why?
A: Identity. If the wrong people have access, nothing else is safe.
```
