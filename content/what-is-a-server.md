# Servers, Virtual Machines, Containers and Serverless

In the last chapter you saw a box named "web server". Now we look inside it. You will also see how servers changed in the last 25 years, because this story explains why the cloud has so many ways to run code.

## A server is only a computer

There is no magic. A **server** is a computer that waits for requests and answers them. It has the same four parts as your laptop:

| Part | What it does | In a kitchen |
|---|---|---|
| **CPU** | Does the work, step by step | The cook |
| **Memory (RAM)** | Holds what you are working on now. Fast, and empty after a restart. | The table |
| **Disk (storage)** | Keeps things for a long time. Slower. | The cupboard |
| **Network** | Talks to other computers | The door |

A server usually has no screen and no keyboard. You control it from far away, with text commands.

> [!jargon] vCPU, GB and GiB
> **vCPU:** a virtual CPU. When you rent a server with 2 vCPUs, two pieces of work can run at the same time.
> **GB** and **GiB:** sizes for memory and disk. 1 GiB is about 7% more than 1 GB. In this book you can think of them as the same.

## A data center

Thousands of servers stand in racks inside a **data center**. The building gives them:

- **Power**, with batteries and generators for a power cut
- **Cooling**, because servers become hot
- **Network**, with fast cables from more than one company
- **Security**: guards, cameras and locked doors

A big cloud company has hundreds of these buildings. You never visit them. You only use them through the internet.

## How we got here: four steps

```arch
title: From one big machine to "just run my code"
size: 6.2x2.6
group: "1. Own server" 0,0 1.5x2.6 soft
group: "2. Virtual machines" 1.55,0 1.5x2.6 soft
group: "3. Containers" 3.1,0 1.5x2.6 soft
group: "4. Serverless" 4.65,0 1.5x2.6 soft
node: s1 "One app|on one computer" 0.25,0.35 server
node: s2 "Your job|everything" 0.25,1.5 user:red
node: v1 "Many systems|on one computer" 1.8,0.35 r_instances
node: v2 "Your job|system and app" 1.8,1.5 user:orange
node: c1 "Many apps|share one system" 3.35,0.35 containers:blue
node: c2 "Your job|the app package" 3.35,1.5 user:teal
node: f1 "Only code|runs when needed" 4.9,0.35 func:purple
node: f2 "Your job|only the code" 4.9,1.5 user:green
```

### 1. Your own server

One computer, one operating system, one app. If the app uses 5% of the computer, you waste the other 95%. If it needs more, you buy a new one and wait.

### 2. Virtual machines (VMs)

A clever program, the **hypervisor**, cuts one big computer into many small pretend computers. Each has its own operating system. Each believes that it is alone.

It is like a building with many flats. Everyone has their own door and kitchen, and nobody sees the neighbor.

**This idea made the cloud possible.** When you rent a server from AWS, you get one flat in a very big building. In AWS it is named **EC2**.

### 3. Containers

A VM carries a full operating system. That is large, and it starts in about a minute. A **container** holds only your app and the libraries it needs. Many containers share one operating system, so they are small and start in seconds.

It is like rooms in a hotel. You bring only your bag. The kitchen, the water and the heating are shared.

**Docker** made containers popular. **Kubernetes** runs very many of them.

### 4. Serverless

You give the cloud only your code. It runs when a request comes, and stops after. You never see a server, and when nobody uses it, you pay nothing for the running time.

It is like a taxi. You do not own a car, and you do not rent one. You pay for the trip. In AWS the best known example is **Lambda**.

## Compare them

| | Own server | Virtual machine | Container | Serverless |
|---|---|---|---|---|
| Ready in | Weeks | About 1 minute | Seconds | Less than a second |
| You update the operating system | Yes | Yes | Only inside your image | No |
| You pay | At the start | Per second, also when idle | Per second, also when idle | Per request |
| Good for | Special hardware, huge steady work | Any software, full control | Modern apps, many small services | Events, APIs, work that comes and goes |
| AWS name | (Outposts) | EC2 | ECS, EKS, Fargate | Lambda |

> [!key] Newer does not mean better
> All four are used today, often in one company. The question is always: **how much do I want to manage myself?** Less work costs a little more per hour, but it saves hours of people.

## Operating systems: why Linux?

The **operating system** is the software that controls the computer: Windows, macOS or Linux. Most cloud servers run **Linux**, because it is free, stable and easy to automate. A Windows server also works, but you pay extra for the license.

You do not need to know Linux now. The chapter [Linux: The First Commands](#/ch/linux-basics) teaches it when you need it.

## Two ways to grow

A shop gets more visitors. What can you do?

| Way | Meaning | Like |
|---|---|---|
| **Scale up** (vertical) | Take a bigger server | A bigger truck |
| **Scale out** (horizontal) | Add more servers of the same size | More trucks |

Scaling up is simple, but there is a limit, and one truck can still break. Scaling out has almost no limit, and if one breaks, the others drive on. Cloud apps prefer **out**.

> [!exercise] Look at your own computer
> See how many CPUs and how much memory you have.
>
> - **Linux:** `nproc` and `free -h`
> - **macOS:** `sysctl -n hw.ncpu` and `sysctl -n hw.memsize`
> - **Windows:** open the Task Manager, tab **Performance**
>
> A small cloud server (`t4g.micro`) has 2 vCPUs and 1 GiB of memory. That is much less than your laptop, and it is enough for a small website.
>
> **What it means:** A normal laptop has 8 to 16 CPUs and 16 GB of memory. So it is about 8 times bigger than this small server. But the server has one job, and it runs day and night. Most small websites need far less than people think.

## Summary

- A server is a normal computer that answers requests: CPU, memory, disk, network.
- A **VM** is a pretend computer inside a big one. A **container** packs only the app. **Serverless** runs only your code.
- Each step gives you less to manage.
- Scale **up** means bigger. Scale **out** means more. Clouds like out.

```quiz
Q: What is the difference between a virtual machine and a container?
A: A VM has its own full operating system. A container shares the operating system with others, so it is smaller and starts faster.
Q: The server restarts. What is lost, memory or disk?
A: Memory (RAM). What is on the disk stays.
Q: 10,000 visitors come only on Friday evening. Scale up or out?
A: Out. Add more servers on Friday, and remove them after.
Q: Does serverless mean no servers?
A: No. Servers exist, but the cloud company manages them and you never see them.
```
