# EC2: Virtual Servers

**EC2** (Elastic Compute Cloud) lets you rent a computer by the second. Each computer is called an **instance**. You choose its size, start it, use it, and stop it.

One big machine in the data center is cut into many small virtual machines. You get one slice, and it behaves like your own computer.

## What you choose

| Choice | Question it answers | Beginner answer |
|---|---|---|
| **AMI** | Which operating system? | Amazon Linux 2023 |
| **Instance type** | How big? | `t4g.micro` or `t3.micro` |
| **Network** | Which VPC and subnet? | The default VPC |
| **Security group** | Which doors are open? | Only what you need |
| **Storage** | How big is the disk? | 8 to 20 GB, type gp3 |
| **IAM role** | What can this server use in AWS? | A role for Session Manager |

> [!jargon] vCPU and memory
> **vCPU:** one unit of processor power. More vCPUs do more work at the same time.
> **Memory (RAM):** the working table of the computer. Bigger table, more things open at once.

## How to read an instance name

Take `m7g.large`:

| Part | Meaning |
|---|---|
| `m` | **Family:** what it is good at |
| `7` | **Generation:** a newer number is usually faster for the same money |
| `g` | **Processor:** `g` = Graviton (made by AWS), `i` = Intel, `a` = AMD |
| `large` | **Size** |

### Families

| Letter | Good at | Remember | Use |
|---|---|---|---|
| **T** | Small and cheap, with short bursts of speed | **T**iny | Tests, small sites |
| **M** | Balanced | **M**iddle | Most apps |
| **C** | Processor | **C**ompute | Video, games, heavy math |
| **R** | Memory | **R**AM | Big caches and databases |
| **I** | Very fast local disks | **I**/O | Special databases |
| **G**, **P** | Graphics cards | **G**raphics | AI, 3D |

### Sizes

Each step up doubles the power **and** the price:

| Type | vCPU | Memory | Per hour | Per month (730 h) |
|---|---|---|---|---|
| `t4g.micro` | 2 | 1 GB | $0.0084 | $6.13 |
| `t3.micro` | 2 | 1 GB | $0.0104 | $7.59 |
| `t4g.small` | 2 | 2 GB | $0.0168 | $12.26 |
| `t4g.medium` | 2 | 4 GB | $0.0336 | $24.53 |
| `m7g.large` | 2 | 8 GB | $0.0816 | $59.57 |
| `m7i.large` | 2 | 8 GB | $0.1008 | $73.58 |
| `m7i.xlarge` | 4 | 16 GB | $0.2016 | $147.17 |

These are Linux prices in Virginia. Windows costs more.

> [!cost] Graviton is an easy saving
> `t4g` costs about 20% less than `t3`, and `m7g` about 19% less than `m7i`. Graviton uses the **ARM** design. Python, Node.js, Java, Go and most Docker images work on it. Some old or closed programs do not.

## T instances and credits

T instances are cheap because they expect you to be quiet most of the time. While quiet, they earn **credits**. While busy, they spend them.

> [!mistake] "Unlimited" mode can cost extra
> `t3` and `t4g` start in **unlimited** mode. If the server is busy all day, AWS charges for extra credits ($0.05 per vCPU-hour for t3, $0.04 for t4g). If your server is always busy, an M or C type is often cheaper.

## The life of an instance

```mermaid
stateDiagram-v2
    [*] --> Running: launch
    Running --> Stopped: stop
    Stopped --> Running: start
    Running --> Terminated: terminate
    Stopped --> Terminated: terminate
    Terminated --> [*]
```

| State | Do you pay for the server? | Do you pay for the disk? |
|---|---|---|
| **Running** | Yes, per second (60 seconds minimum) | Yes |
| **Stopped** | No | **Yes** |
| **Terminated** | No | No, if the disk is deleted with it |

> [!key] Stop or terminate?
> **Stop** is like switching off a computer. The disk stays and still costs money. **Terminate** is like throwing the computer away.

> [!warning] A stopped server is not free
> You still pay for its EBS disk and for an Elastic IP address. The normal public IP is given back when you stop, so the address changes when you start again.

## When not to use EC2

| You want | Better choice |
|---|---|
| To run a small function when something happens | [Lambda](#/ch/lambda) |
| To run containers without managing servers | [Fargate](#/ch/ecs-fargate) |
| A PostgreSQL or MySQL database | [RDS](#/ch/rds) |
| A website with only HTML, CSS and JavaScript | [S3 and CloudFront](#/ch/project-static-site) |

> [!note] What about Lightsail?
> **Amazon Lightsail** sells simple servers for a fixed monthly price with some data transfer included. It is a good choice for one small WordPress site.

> [!exercise] Read the names
> 1. What do you know about `r8g.2xlarge`, only from its name?
> 2. `m7g.large` costs about $60 a month. What does `m7g.4xlarge` cost?
> 3. A test server is needed on workdays from 8:00 to 18:00. How much of the price do you save?
> 4. A `t4g.small` was fast for one hour, and is now very slow. The CPU shows 20%. Why?
>
> **Answers:** 1. `r`: much memory. `8`: generation 8. `g`: Graviton processor from AWS (ARM). `2xlarge`: 8 vCPUs, and 64 GiB of memory. 2. About $480. `xlarge`, `2xlarge`, `4xlarge`: three times double, so eight times. 3. 50 of 168 hours in a week. You save about 70% of the server. The disk still costs money. 4. The CPU credits are used up. Now it gets only its base speed, 20%. Take an `m` type, or use *unlimited* and pay for the extra.

## Summary

- An instance is a virtual computer that you rent by the second.
- Read the name: family, generation, processor, size.
- Each size up doubles the price.
- Stopped servers still pay for the disk.
- Try Graviton (`g`) first. It is cheaper.

```quiz
Q: What does the g mean in m7g.large?
A: The processor is Graviton, made by AWS. It is usually cheaper than Intel for the same work.
Q: You stop a server for a month. What do you still pay for?
A: The EBS disk, and an Elastic IP address if you have one.
Q: Your server needs a lot of memory but little processor. Which family?
A: R, for RAM.
```
