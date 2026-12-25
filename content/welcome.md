# Welcome: How to Use This Book

This book teaches you **DevOps** and the **cloud** from zero, and takes you to the level of a DevOps or cloud job.

- **The cloud** is computers that you rent over the internet.
- **DevOps** is a way to work: the people who write an app and the people who run it are one team, and machines do the boring steps. [What Is DevOps?](#/ch/what-is-devops) explains it fully.

First you learn the daily tools on your own computer, and then the cloud. The main cloud in the book is **AWS** (Amazon Web Services), because it is the largest. You also learn the basic services of **Azure**, **Google Cloud** and other clouds.

You do not need any cloud experience. If you can use a computer and you are curious, you can read this book.

> [!key] Four promises
> 1. **Simple words.** Every hard word is explained when you first meet it.
> 2. **Pictures.** Diagrams show how things connect. Drawings of the console show **what each button does**.
> 3. **You build things.** Most chapters have a hands-on part, and there are ten complete projects. In two repair labs, you repair broken systems like in a real job. At the end, one small shop goes the whole way from the first line of code to production.
> 4. **No surprise bills.** You learn the cost of each service together with the service, and there is a big part only about billing.

## Your path

```arch
title: From zero to a DevOps or cloud job
size: 6x2.9
node: a "The theory|web, servers, DNS" 0.3,0.1 cloud:blue
node: b "Daily tools|Linux, Git, YAML" 1.7,0.1 terminal:purple
node: c "The clouds|AWS, Azure, Google" 3.1,0.1 server:orange
node: d "Containers|Docker, Kubernetes" 4.5,0.1 containers:azure
node: h "Your new job|CV, interviews" 0.3,1.6 check:green
node: g "Projects|and repair labs" 1.7,1.6 package:blue
node: f "Run it well|cost, security" 3.1,1.6 shield:red
node: e "Automation|CI/CD, Terraform" 4.5,1.6 gear:k8s
edge: a > b
edge: b > c
edge: c > d
edge: d > e
edge: e > f
edge: f > g
edge: g > h
step: a > b | **Theory.** You prepare your computer, and learn how the web, servers and domain names work. No account needed.
step: b > c | **Daily tools.** Linux, Git, YAML and shell scripts, and how a team works. Everything runs on your own computer.
step: c > d | **The clouds.** You compare the clouds and open a safe account. Then you learn servers, networks, storage, databases and Python for AWS.
step: d > e | **Containers.** You pack an app with Docker, look inside a container, and run many of them with Kubernetes.
step: e > f | **Automation.** A machine tests and deploys each change. You stop clicking, and describe everything as code.
step: f > g | **Run it well.** Watch it, protect it, repair it, and keep the bill small.
step: g > h | **Projects and career.** Build ten projects, repair sixteen broken systems, follow one app to production. Then CV and interviews.
```

## Six ways to read

| You are | Read this |
|---|---|
| **New to the cloud** | From the start, in order. [Prepare your computer](#/ch/your-computer) comes very early, so that you can try everything. |
| **A developer who wants to build now** | [What Is the Cloud?](#/ch/what-is-cloud), [Open Your AWS Account Safely](#/ch/aws-account), then the [projects](#/ch/project-static-site). Look up the rest when you need it. |
| **A developer who wants to learn DevOps** | [What Is DevOps?](#/ch/what-is-devops), [CI/CD From Zero](#/ch/cicd-from-zero), then [One App, From Code to Production](#/ch/one-app-1). It runs on your own computer and costs nothing. |
| **Good in theory, but without practice** | [Repair Lab 1](#/ch/repair-lab) for Linux and Docker, [Repair Lab 2](#/ch/repair-lab-k8s) for Kubernetes. A script breaks things, and you repair them. |
| **Someone with an old computer and no budget** | [Your Own Cloud at Home](#/ch/home-cloud). A used laptop becomes your server. |
| **Looking for a cloud or DevOps job** | Start with the [DevOps Roadmap](#/ch/devops-roadmap). It gives you a plan for each week. |

Press <kbd>/</kbd> or <kbd>Ctrl</kbd> + <kbd>K</kbd> to search. If you came because of a big bill, go straight to [What To Do When a Bill Is Too High](#/ch/bill-emergency).

## How the pictures work

**Diagrams** have a button **Follow the steps**. Press it, and the picture shows you how a request moves from one part to the next. Try it on the picture above.

**Console drawings** show a page of the AWS website. Press a red number to see what a button does.

```screen
path: EC2 > Instances
menu: Dashboard | *Instances | Volumes
title: How to read a console drawing
bar: Instances (1) || Connect {1} | Instance state ▾ {2} | !Launch instances {3}
table: Name | Instance ID | State | Type
row: *web-1 | i-0abc1234 | (ok) Running | t4g.micro
---
1. **Connect.** Opens a terminal on your server, inside the browser.
2. [!] **Instance state.** Stop, start, reboot or delete the server. Deleting cannot be undone.
3. [$] **Launch instances.** Creates a new server. From that moment you pay for it.
```

The drawings are simplified. AWS moves its buttons sometimes, so your screen can look a little different, but the names stay almost the same.

## The boxes you will see

> [!key] Main idea
> The most important point of a section. Do not skip these.

> [!jargon] Word meaning
> A hard word, explained simply.

> [!cost] Cost note
> What something costs, or how to pay less.

> [!mistake] Common mistake
> Something many people get wrong, and how to avoid it.

> [!exercise] Try it yourself
> A small task. Doing it is the fastest way to learn.

## Commands and results

Commands that you type look like this. Press **Copy** to copy them.

```bash
aws s3 ls
```

A box with a dashed border shows a **sample** result. Your result will have different names and numbers.

```output
2026-11-02 10:14:07 my-first-bucket
```

Some values are only placeholders. Change them to your own:

| Placeholder | What it is |
|---|---|
| `111122223333` | An AWS account number |
| `us-east-1` | A Region, which is a place where AWS has data centers |
| `my-bucket-name` | Your own bucket name |
| `i-0abc...`, `vpc-0abc...` | IDs that AWS gives to your resources |

## About prices

All prices are in US dollars, for the **US East (N. Virginia)** Region, and were checked in **December 2026**. Other Regions can cost more. Tax is not included.

> [!warning] Always check before you build
> Cloud companies change prices and rules often. Before you spend real money, look at the official price page of the service. This book teaches you how to read those pages.

## Tools inside this book

You do not need an account for these:

- [Cost calculator](#/tools/cost): see a rough monthly bill.
- [IP range calculator](#/tools/cidr): plan a network.
- [IAM policy tester](#/tools/iam): test permission rules.

## Summary

- You can start with zero knowledge. The book ends at the level of a DevOps or cloud job.
- Press **Follow the steps** in diagrams, and the red numbers in console drawings.
- Learn the price of a service at the same time as the service.
- Do the small exercises. You learn the cloud by using it.
