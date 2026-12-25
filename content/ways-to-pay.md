# On-Demand, Savings Plans, Reserved and Spot

The same server can have four prices. The server does not change. Only **your promise** changes.

Think of a hotel. You can pay for one night at the normal price. You can rent a room for a year and pay less per night. Or you can take a last-minute empty room very cheaply, and leave when a full-price guest arrives.

## The four ways

| Way | Your promise | Discount | Hotel |
|---|---|---|---|
| **On-demand** | Nothing | 0% | One night |
| **Savings Plan** | "I will spend $X per hour for 1 or 3 years" | Up to 66% or 72% | A yearly rent |
| **Reserved Instance** | "I will use this type for 1 or 3 years" | Up to 72% | A reserved room |
| **Spot** | "You can take it back at any time" | Up to 90% | An empty room tonight |

## A real example

One `m7g.large` server in Virginia, running all month:

| How you pay | Per hour | Per month | Saving |
|---|---|---|---|
| On-demand | $0.0816 | **$59.57** | 0% |
| 1 year, flexible plan, nothing upfront | $0.0599 | **$43.73** | 27% |
| 1 year, one server family, nothing upfront | $0.0540 | **$39.42** | 34% |
| 1 year, one server family, all paid upfront ($441) | $0.0503 | **$36.75** | 38% |
| 3 years, one server family, part paid upfront ($450) | $0.0342 | **$24.98** | 58% |

A longer promise, less flexibility and paying earlier all give a lower price.

## Savings Plans: the best choice for most people

You promise to spend an **amount per hour**, not to use a certain server.

There are three kinds you should know:

| Plan | Works for | Discount | Flexibility |
|---|---|---|---|
| **Compute** | EC2, Fargate and Lambda, any Region, any size | Up to 66% | Highest. **Start with this one.** |
| **EC2 Instance** | One server family in one Region, such as `m7g` in Virginia | Up to 72% | Size can change, family cannot |
| **Database** | RDS, Aurora, DynamoDB, ElastiCache and more | Up to 35% | 1 year, nothing upfront |

(There is also one for SageMaker AI.)

### How the hourly promise works

You promise **$0.50 per hour**. Each hour:

- You use services worth $0.50 at plan prices: all covered, at the lower price.
- You use more: the extra part is charged on-demand.
- You use less: **you still pay $0.50**.

```mermaid
flowchart TB
    X["Use above the promise: normal on-demand price"]:::hl
    Y["Your promise, $0.50: lower price, always paid"]:::ok
    X --- Y
```

> [!key] Promise the floor, not the average
> Look at your **quietest** hours, for example Sunday at 4 in the morning. Promise about 70% to 80% of that amount. You can always buy a second plan later. You cannot make a plan smaller.

### Before you buy: five checks

1. **Clean first.** Turn off waste and choose the right size **before** you promise. If not, you promise to pay for waste.
2. **History:** is your use steady for at least two or three months?
3. **Future:** will this app still exist in one year?
4. **Start small:** one year, nothing upfront.
5. **Look at the advice** in **Savings Plans**, then **Recommendations**. The **Purchase Analyzer** lets you test an amount.

> [!warning] You cannot cancel
> A Savings Plan runs until its last day. There is one small exception: if the promise is $100 per hour or less, you can **return** it within **7 days** of buying it, and only in the **same calendar month**. Do not buy on the last day of the month.

## Reserved Instances

RIs are the older way. You reserve a certain type. For EC2, Savings Plans are easier in most cases.

RIs are still useful for:

- Some services that Database Savings Plans do not cover, such as **Redshift**
- Databases, when the RI discount for your exact type is higher than the Database Savings Plan
- **Standard EC2 RIs** can be sold to other customers on the RI Marketplace, if you follow its rules

> [!note] A discount is not a server
> A Savings Plan or a Reserved Instance does not start any server. It is only a lower price for servers that you run yourself.

## Spot: very cheap, can disappear

AWS sells its **unused** computers at up to 90% off. When AWS needs them back, you get a **2-minute warning**, and the server goes away.

| Good for Spot | Bad for Spot |
|---|---|
| Video conversion, reports | Your only web server |
| Test and build servers | Databases |
| Machine learning with saved progress | Anything that cannot restart |
| Some of the servers behind a load balancer | Long jobs with no saved progress |

How to use it safely:

- Allow **many** server types, not only one. If one type is full, AWS gives another.
- Use an Auto Scaling group with some on-demand and some Spot servers.
- Save your progress to S3 often.

```json file=mixed.json
{
  "LaunchTemplate": {
    "LaunchTemplateSpecification": {
      "LaunchTemplateName": "web", "Version": "$Latest"
    },
    "Overrides": [
      { "InstanceType": "m7g.large" },
      { "InstanceType": "m8g.large" },
      { "InstanceType": "c7g.large" },
      { "InstanceType": "r7g.large" }
    ]
  },
  "InstancesDistribution": {
    "OnDemandBaseCapacity": 2,
    "OnDemandPercentageAboveBaseCapacity": 25,
    "SpotAllocationStrategy": "price-capacity-optimized"
  }
}
```

This means: the first 2 servers are always normal. Above that, 25% normal and 75% Spot.

Fargate also has Spot, at up to 70% off.

## How to mix them

```mermaid
flowchart TB
    C["Sudden peaks: on-demand"] --> B["Work that can stop: Spot"]:::hl
    B --> A["Always running: Savings Plan"]:::ok
```

- **The base** that runs day and night: Savings Plan.
- **Work that can be interrupted:** Spot.
- **Everything else:** on-demand.

## Two numbers to watch after buying

| Number | Question | Good value |
|---|---|---|
| **Utilization** | How much of my promise do I use? | Close to 100% |
| **Coverage** | How much of my total use has the lower price? | 70% to 80% |

Low utilization means you promised too much. Low coverage means you could promise more. You can create a budget alert for both, free.

## Common mistakes

> [!mistake]
> - **Buying in the first month.** You do not know your pattern yet.
> - **Buying 3 years for the biggest discount.** Technology and plans change. Use 3 years only for a small base that you are sure about.
> - **Buying before right-sizing.** Then you are locked into servers that are too big.
> - **Forgetting the end date.** When the plan ends, prices go back to on-demand **the same day**. Put a reminder in your calendar one month before. You can also queue a new plan to start on that date.

> [!exercise] Make the decision
> Your app uses, for EC2 at normal prices: $2.00 an hour in the day, $1.20 at night, and never less than $1.10.
>
> 1. You choose a 1-year Compute Savings Plan. For about how much usage do you promise?
> 2. A month later, you change half of it from EC2 to Fargate. Is the promise lost?
> 3. The report shows: utilization 71%. What does it mean, and what did you do wrong?
> 4. Every night, a job of three hours checks pictures. It can start again at any time.
>
> **Answers:** 1. For the part that is always there, about $1.00 to $1.10 an hour, and not for the average of $1.60. The rest stays on demand. (The plan itself asks for the price **after** the discount, so about $0.75.) 2. No. A Compute Savings Plan also works for Fargate and Lambda. An EC2 Instance Savings Plan does not. 3. You pay for 100% of the promise, but use only 71%. You bought too much, or you deleted servers later. Clean up first, buy after. 4. Spot, for up to 90% less.

## Summary

- The four ways are on-demand, Savings Plans, Reserved and Spot.
- Clean and right-size first, then buy a 1-year Compute Savings Plan for the base.
- Promise less than your quietest hour.
- Use Spot only for work that can stop at any moment.

```quiz
Q: Your app uses $1.00 per hour in the day and $0.40 per hour at night. What should you promise?
A: Around $0.30 per hour, which is 70% to 80% of the quietest hours.
Q: Does a Compute Savings Plan work if you move from EC2 to Fargate?
A: Yes. It covers EC2, Fargate and Lambda.
Q: Can you run your only database on Spot?
A: No. It can disappear with a 2-minute warning.
```
