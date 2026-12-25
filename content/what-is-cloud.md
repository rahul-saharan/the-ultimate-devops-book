# What Is the Cloud?

The cloud means **using someone else's computers over the internet, and paying only for what you use**.

That is the whole idea. The rest of this chapter makes it clear.

## Think about electricity

You do not build a power plant at home. You plug in, use electricity, and pay the bill for what you used. The power company builds the plant, repairs it, and keeps it running.

Cloud works the same way. AWS builds huge buildings full of computers. You use some of that computing power through the internet. You pay for what you use. AWS buys, repairs and guards the machines.

> [!jargon] Some words
> **Server:** a computer that does work for other computers. For example, it sends a web page to your phone.
> **Data center:** a building full of servers, with strong power, cooling and security.
> **On-premises** (or "on-prem"): servers that a company owns and keeps in its own building.

## Life before the cloud

Imagine you had a website idea in the year 2000.

1. You guess how many visitors you will get.
2. You buy servers. This costs thousands of dollars.
3. You wait weeks for delivery.
4. You set them up in a room with cooling and power backup.
5. If you guessed too low, the site crashes. If you guessed too high, your money is wasted.

With the cloud:

1. You start one small server in about one minute.
2. More visitors come? Add more servers in minutes.
3. Visitors leave? Remove the servers and stop paying for them.

```arch
title: Your own servers, and the cloud
size: 6x2.8
group: "Your own servers" 0,0 6x1.4 soft
group: "The cloud" 0,1.42 6x1.38 cloud
node: a "Guess|the size" 0.2,0.25 search
node: b "Buy|big payment" 1.7,0.25 money
node: c "Wait|weeks" 3.2,0.25 clock
node: d "Pay|also when idle" 4.7,0.25 server:red
node: e "Start small|one minute" 0.2,1.68 r_instances
node: f "Grow|in minutes" 1.7,1.68 autoscaling
node: g "Shrink|when quiet" 3.2,1.68 autoscaling
node: h "Pay|for what you use" 4.7,1.68 money:green
edge: a > b
edge: b > c
edge: c > d
edge: e > f
edge: f > g
edge: g > h
```

## Six good things about the cloud

| Benefit | In simple words |
|---|---|
| **Pay for use** | No big payment at the start. |
| **Lower prices** | AWS buys millions of parts, so each part is cheaper. |
| **No guessing** | Start small and change the size any time. |
| **Speed** | Try an idea today, not next month. |
| **Less hard work** | No cables, no broken disks, no server room. |
| **Go worldwide** | Put your app near users in other countries in minutes. |

## Some honest problems

The cloud is not always better. Know these too.

- **Bills can surprise you.** If you forget to turn something off, you still pay. This is the most common problem for beginners, and this book spends a whole part on it.
- **You need new skills.** There are many services and settings.
- **You depend on the provider and on the internet.**
- **It is not always cheaper.** A large workload that runs all day, every day, for many years can cost less on your own hardware.

> [!mistake] "The cloud is always cheaper"
> The cloud is cheaper when you **use** it like a cloud: turn things off, choose the right size, and clean up. If you rent big servers and forget them, it can cost more than buying your own.

## Five signs that something is really "cloud"

The American institute NIST wrote a definition that the whole industry uses. In simple words, a real cloud has these five things:

| Sign | In simple words |
|---|---|
| **On-demand self-service** | You press a button. You do not call a person. |
| **Broad network access** | You reach it over the network, from any device. |
| **Resource pooling** | Many customers share the same big machines, safely separated. |
| **Rapid elasticity** | It grows and shrinks quickly. |
| **Measured service** | A meter counts what you use, and you pay for that. |

A rented server that takes three days to arrive by email request is hosting, not cloud.

## You control it with an API

This is the part that developers love. Every button in the cloud is also a **command** and an **API call**. So a program can create a server, and a program can delete it.

```arch
title: Four ways to say the same thing to the cloud
size: 5.6x4.1
node: b "Console|the website" 0.3,0 browser:blue
node: c "CLI|text commands" 0.3,1 terminal:grey
node: s "SDK|your program" 0.3,2 code:teal
node: t "Setup as code|Terraform" 0.3,3 files:purple
node: api "Cloud API|checks you" 2.5,1.5 lock:red
node: r "Your server|is created" 4.4,1.5 r_instances
edge: b > api
edge: c > api
edge: s > api
edge: t > api
edge: api > r "allowed"
step: b > api | **Console:** you click. Good for learning and for looking.
step: c > api | **CLI:** you type one command. Good for daily work and small scripts.
step: s > api | **SDK:** your Python or JavaScript program does it.
step: t > api | **Setup as code:** a tool reads your file and sends the calls. Good for teams.
step: api > r | All of them reach the same **API**. It checks your permission, then does the work.
```

This is why cloud and DevOps belong together: when servers can be created by code, the work of operations becomes programming.

## What can you rent?

AWS has more than 200 services. Most apps use only a few kinds:

| You need | AWS service | Everyday example |
|---|---|---|
| A computer | EC2 | Renting a laptop by the second |
| To run a small piece of code | Lambda | Paying a worker per task |
| To store files | S3 | A cupboard that never gets full |
| A database | RDS, DynamoDB | An organized notebook |
| A private network | VPC | A fence around your house |
| A name like example.com | Route 53 | A phone book |

## AWS and other clouds

The three biggest clouds are **AWS** (Amazon), **Azure** (Microsoft) and **Google Cloud**. They offer similar things with different names. When you learn one well, the others become much easier. A later part of this book compares them: [AWS, Azure and Google Cloud Compared](#/ch/aws-azure-gcp).

> [!exercise] Cloud or not?
> 1. A friend rents one server in a data center for two years, with a fixed price and a contract. Is this "cloud"?
> 2. A school needs 200 computers for one exam day a year. Why is the cloud good here?
> 3. A small shop has run on one old server in the office for six years and is never slow. Name one reason to move, and one reason not to.
>
> **Answers:** 1. Not really. It is rented hosting. The five signs are missing: you cannot start and stop it by yourself at any time, and you do not pay for what you use. 2. It pays for one day, not for 365. After the exam, everything is deleted. 3. Move: when the old server dies, the shop is gone, and nobody knows how to build it again. Do not move: it costs almost nothing today, and the cloud would add a monthly bill. A backup in the cloud can be a good first step.

## Summary

- Cloud means renting computers over the internet and paying for what you use.
- You can start small, grow fast, and stop any time.
- The cloud removes hardware work, but it does not remove your job of watching the cost.

```quiz
Q: In one sentence, what is cloud computing?
A: Using computers, storage and other services over the internet, and paying only for what you use.
Q: Why was buying your own servers risky?
A: You had to guess the size before you knew the demand. Too small and the site crashes. Too big and money is wasted.
Q: Is the cloud always cheaper?
A: No. It is cheaper when you turn off unused things and choose the right size.
```
