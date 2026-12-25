# How We Got Here: A Short History

Why are there virtual machines **and** containers **and** serverless? Because each of them solved a problem of the one before. If you know the story, you do not have to learn the tools by heart. You understand **why** they exist.

## The story in one picture

```arch
title: Each step solved one problem, and made a new one
size: 6.4x3.6
node: a "One server|for each app" 0.1,0.3 server
node: b "Virtual machines" 1.8,0.3 r_instances
node: c "Cloud|rent by the hour" 3.5,0.3 cloud:blue
node: g "Serverless|only a function" 5.2,0.3 lambda
node: d "Setup as code" 3.5,2.2 files:purple
node: e "Containers" 1.8,2.2 container:teal
node: f "Kubernetes" 0.1,2.2 k8s
edge: a > b
edge: b > c
edge: c > g
edge: c > d
edge: d > e
edge: e > f
step: a > b | **Problem:** the servers are bored, and they are expensive.
step: b > c | **Problem:** buying a new machine takes weeks.
step: c > d | **Problem:** it is easy to make servers, and now every server is different.
step: d > e | **Problem:** machines are big, and slow to start.
step: e > f | **Problem:** too many containers. Who starts them again at night?
step: c > g | The other way: "I want no servers at all."
```

## Act 1: the server under the desk (until about 2000)

A company buys a computer for each app. The email server. The web server. The accounting server. Each is busy for maybe 10% of the day, but you cannot put two apps on one machine, because they fight about libraries.

New server? Write an order, wait six weeks, carry it into the room, install it by hand.

**The problem:** expensive metal that does nothing.

## Act 2: virtual machines (from about 2000)

**VMware** makes it possible to run many **virtual machines** on one real computer. Each believes that it has its own hardware. Now ten apps share one server, safely separated.

**New problem:** you still must buy the big computers before you need them. And somebody must run the room, the power and the cooling.

## Act 3: the cloud (2006)

**Amazon** had learned to run huge data centers for its shop. In March 2006 it starts to rent out storage (**S3**), and in August servers (**EC2**). You pay by the hour, with a credit card, and you get a server in minutes.

This changes who can start a company. Two students can now rent the same computers as a bank. **Google App Engine** comes in 2008, and Microsoft's **Azure** in 2010.

**New problem:** it is so easy to make servers that soon there are 200 of them. Each was set up by hand, and each is a bit different. People call them **snowflakes**: every one is unique, and nobody dares to touch it.

## Act 4: DevOps and setup as code (from 2009)

In 2009, a conference in Belgium gets the name **DevOpsDays**, and the movement has a word. The idea: developers and operations are one team, and **everything is code**.

- **Puppet** (2005), **Chef** (2009) and **Ansible** (2012) set up servers from text files.
- **Jenkins** (2011, before that it was called Hudson) builds and tests every change.
- **CloudFormation** (2011) and **Terraform** (2014) build whole networks from files.

**New problem:** the servers are the same now, but a virtual machine is heavy. It starts in minutes, and each carries a complete operating system. And "it works on my computer" is still there.

## Act 5: containers (2013)

**Docker** does not invent containers. Linux had the parts for years. Docker makes them **easy**: one file, one command, one package that runs everywhere. Containers start in about a second.

**New problem:** companies soon have thousands of containers. Which one runs on which server? Who starts it again when it dies? How do they find each other?

## Act 6: Kubernetes (2014)

Google had run everything in containers for ten years, with a system called Borg. In 2014 it publishes **Kubernetes**, built from this experience. You say **what** you want: "five copies of this app, always". Kubernetes makes it true and keeps it true.

Every cloud soon offers it as a service. It is the common language of large systems today.

**New problem:** Kubernetes is powerful, but it is also work. Many small teams do not need it.

## Act 7: serverless (2014)

In the same year, AWS shows **Lambda**. You bring only a function. No server, no container, no scaling to think about. If nobody calls it, you pay nothing.

Later come **Google Cloud Run**, **AWS Fargate** and **Azure Container Apps**: you bring a container, and the cloud does the rest.

**The limit:** you give up control, and at very high, constant load it can cost more than servers.

## Act 8: platforms and AI (today)

- **Platform teams** hide the difficult parts. A developer clicks "new service" and gets a repository, a pipeline and a dashboard. See [Platform Engineering](#/ch/platform-engineering).
- **AI** writes a lot of the code and the setup. More changes arrive each day, so tests, review and safe deploys matter **more** than before. See [AI in DevOps](#/ch/ai-devops).
- **GPUs** are the new expensive hardware. The old question is back: how do we keep them busy?
- Some companies move steady work **back** to own servers, because it is cheaper there. The cloud is a tool, not a religion.

## What the story teaches

| Lesson | Example |
|---|---|
| Each tool solves the pain of the last one | Containers did not replace virtual machines. They run **on** them. |
| Nothing old disappears | Banks still run mainframes. EC2 is still one of the most used services. |
| Every step hides more work | You give up control and win time |
| The new problem comes for free | Ask of every new tool: "What will be difficult **after** we use it?" |

> [!key] Choose the oldest tool that solves your problem
> A small shop can run on one virtual machine for years. You do not need Act 6 when your problem is from Act 3.

> [!exercise] Find the act
> Which act solves each problem? (1) "Setting up a new test server takes me a day." (2) "Our report runs one minute per day, but the server costs money all day." (3) "We have 80 containers on 12 servers and I start them by hand."
>
> **Answers:** 1. Act 4, setup as code. 2. Act 7, serverless. 3. Act 6, Kubernetes, or a simpler container service.

## Summary

- One server for each app, then virtual machines, cloud, setup as code, containers, Kubernetes, serverless.
- Each step repaired one problem and brought a new one.
- Old and new live side by side, often in the same company.
- Do not ask "what is modern?" Ask "which problem do I have?"

```quiz
Q: What did Docker change, if containers existed before?
A: It made them easy: one file to describe, one command to run, one package that works everywhere.
Q: What is a snowflake server?
A: A server that was set up by hand and is different from all others, so nobody can rebuild it.
Q: Why do containers still need virtual machines in most clouds?
A: The virtual machine separates customers from each other safely. The containers run inside it.
```
