# EC2, Lambda or Containers?

Now you know three ways to run code. This chapter helps you choose.

## The quick answer

```mermaid
flowchart TD
    A{Does it run only sometimes,<br/>for less than 15 minutes?} -- Yes --> L[Lambda]:::hl
    A -- No --> B{Is it a normal web app<br/>or a long job?}
    B -- Yes --> F[Containers on Fargate]:::hl
    B -- "No, it needs a special system,<br/>GPU, or full control" --> E[EC2]:::hl
```

## Side by side

| | **Lambda** | **Fargate** | **EC2** |
|---|---|---|---|
| You manage | Only code | Code and container | Everything |
| Cost when idle | $0 | Full price while tasks run | Full price while running |
| Starts in | Under a second to a few seconds | About a minute | About a minute or two |
| Longest run | 15 minutes | No limit | No limit |
| Scaling | By itself | Settings | Settings and a launch template |
| Price per unit of work | Highest | Middle | Lowest, **if it is busy** |

> [!key] The money rule
> **Quiet or uneven work:** Lambda is cheapest.
> **Steady, busy work:** Fargate or EC2 is cheapest.
> **Your time also costs money.** One hour of an engineer can cost more than a month of a small server.

## The same API at three sizes

Each request takes 100 ms and needs 512 MB. For Lambda we count ARM compute, requests and an HTTP API. For Fargate and EC2 we count servers and one load balancer at $24 a month.

| Requests per month | Lambda + HTTP API | Fargate, ARM + load balancer | EC2 + load balancer |
|---|---|---|---|
| **100,000** | **$0.10** | 2 small tasks: $38 | 2 × `t4g.micro`: $36 |
| **10 million** | **$13** | 2 small tasks: $38 | 2 × `t4g.micro`: $36 |
| **300 million** | $554 | 12 tasks of 1 CPU, 2 GB: **$370** | 6 × `m7g.large`: **$381** |

How Lambda at 300 million is counted:

1. Compute: 300,000,000 × 0.1 s × 0.5 GB = 15 million GB-seconds. Take away 400,000 free. × $0.0000133334 = **$194.67**
2. Requests: 299 million × $0.20 = **$59.80**
3. HTTP API: 300 million × $1.00 = **$300.00**

Look at the biggest line. It is the **API**, not Lambda. With a load balancer in front of Lambda, or a function URL, the total would be lower. This is why you must always check **which line** is big.

> [!note] These are rough numbers
> The number of servers depends on your code. Test with real traffic before you decide.

## What about people cost?

| | Work each month |
|---|---|
| Lambda | Almost none. Update the language version every year or two. |
| Fargate | Update the base image |
| EC2 | System updates, disk space, security, scaling |

## Can I mix them?

Yes, and most companies do. For example:

- The website runs on Fargate.
- Photo resizing runs on Lambda.
- A special machine-learning job runs on an EC2 server with a GPU.

> [!mistake] Changing everything to save a little
> If your EC2 app costs $60 a month and works well, do not spend two months to move it to Lambda. Save the new ideas for new projects.

## Start here

1. New small project: **Lambda**, or **Fargate** if you already have a container.
2. The bill grows and traffic is steady: compare with Fargate.
3. Fargate costs hundreds of dollars and tasks are always busy: compare with EC2, and look at [Savings Plans](#/ch/ways-to-pay), which work for all three.

> [!exercise] Lambda, Fargate or EC2?
> 1. A webhook that is called 200 times a day
> 2. Convert videos. One video needs 40 minutes.
> 3. An API with 5,000 requests a second, day and night
> 4. An old program that needs Windows and a special driver
> 5. A normal web app of a small team with Docker, about 10 requests a second
>
> **Answers:** 1. Lambda. It costs nothing at this size. 2. Fargate or AWS Batch, with Spot. Lambda stops after 15 minutes. 3. Fargate or EC2. In the table above, Lambda is the most expensive at 300 million requests a month, and this is 13 billion. 4. EC2. 5. Fargate. Lambda is possible too, but the team already has containers, and nobody must care for servers.

## Summary

- Lambda is best for quiet and uneven work.
- Fargate is a good middle for normal web apps.
- EC2 is for full control, special hardware, or very steady work.
- Count the whole bill, including the API and load balancer, and your own time.

```quiz
Q: An API gets 100,000 requests a month. Which option is cheapest?
A: Lambda. It costs about ten cents, and there is no load balancer to pay for.
Q: Why can Lambda be expensive at very high traffic?
A: You pay for each request and each GB-second, with no discount for keeping it busy. API Gateway also adds a cost per request.
Q: Do Savings Plans work for Lambda and Fargate?
A: Yes. Compute Savings Plans cover EC2, Fargate and Lambda.
```
