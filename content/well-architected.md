# The Six Pillars of a Good Design

How do you know if a design is **good**? AWS engineers have looked at thousands of systems. They put what they learned into six groups. They call it the **Well-Architected Framework**.

Think of building a house. A nice kitchen is not enough. You also need a strong roof, locks, and a heating bill that you can pay.

| Pillar | In the house | One question for your app |
|---|---|---|
| **1. Operational excellence** | You can repair things | Can we change it safely, and see problems? |
| **2. Security** | Locks | Who can get in? |
| **3. Reliability** | A strong roof | What happens when something breaks? |
| **4. Performance** | Enough hot water | Is it fast, also with many users? |
| **5. Cost** | The monthly bill | Do we pay only for what we need? |
| **6. Sustainability** | Little waste | Do we use as few resources as possible? |

## 1. Operational excellence

- Build with **code**, not with clicks. [CloudFormation](#/ch/cloudformation)
- Make **small** changes, often. [CI/CD](#/ch/cicd)
- Have alarms that mean something. [CloudWatch](#/ch/cloudwatch)
- After a problem, write down what you learned. No blame.

**Test yourself:** a new person joins. Can they deploy on day one?

## 2. Security

- MFA, roles and least privilege. [Checklist](#/ch/security-checklist)
- Several layers: network, app and data.
- Encrypt everything, and record who did what.

**Test yourself:** if one password leaks, how much can the thief reach?

## 3. Reliability

> [!key] Everything fails, all the time
> This is a famous sentence from Werner Vogels, the CTO of Amazon. Do not ask **if** a server fails. Ask what happens **when** it fails.

- Two zones or more. [High availability](#/ch/high-availability)
- Replace broken things automatically. [Auto Scaling](#/ch/auto-scaling)
- Put a queue between parts. [SQS](#/ch/sqs)
- Backups that you have **tested**.

**Test yourself:** switch off one server now. Did a user notice?

## 4. Performance efficiency

- Choose the right tool, not always the same one. [Compute](#/ch/compute-choose), [Database](#/ch/db-choose)
- Use a cache. [CloudFront](#/ch/cloudfront), [ElastiCache](#/ch/elasticache)
- Measure first, and then improve.

**Test yourself:** what is your slowest page, and why? If you do not know, start to measure.

## 5. Cost optimization

- Know who spends what. [Tags](#/ch/tags-allocation)
- Turn things off. [Compute](#/ch/save-compute)
- Look at the bill each month. [Routine](#/ch/cost-routine)

**Test yourself:** what does one customer cost per month?

## 6. Sustainability

Less waste is good for the planet **and** for your bill. A smaller server, an ARM processor, less stored data and fewer bytes all save energy too.

**Test yourself:** what is running now that nobody needs?

## You cannot have everything

```mermaid
flowchart TB
    A[More reliable] <-->|costs more| B[Cheaper]
    C[More secure] <-->|more steps for people| D[Easier to use]
    E[Faster to build] <-->|less perfect| F[More efficient]
```

Good design is about **choosing on purpose**. Example: a test system needs one zone. A payment system needs three. Both decisions are right.

Write the decision down in three lines:

```text
Decision:  one NAT gateway, not three
Why:       saves $73 per month; short internet loss is OK for this app
Change it: when we have customers who pay for 99.9% uptime
```

A year later, nobody has to guess.

## Do a review in one hour

AWS has a free tool in the console: **AWS Well-Architected Tool**. It asks questions and lists the risks. The full review is long, so begin with these 12 questions:

1. Is root protected with MFA?
2. Do servers use roles and not keys?
3. Is any database or SSH port open to the world?
4. Does the app work if one zone fails?
5. When did you last **restore** a backup?
6. Who gets a message when the site is down at night?
7. Can you go back to the old version in 5 minutes?
8. Can you create everything again from code?
9. Do you know the p95 speed of your main page?
10. Is there a budget with an alert?
11. Do logs and backups have an end date?
12. Do you know the three biggest lines on your bill?

Each "no" is one task. Do the dangerous ones first, not the easy ones.

> [!tip] Do it again
> Repeat the review every 6 or 12 months, and before a big launch.

> [!exercise] Which pillar is hurt?
> 1. Only Omar knows how to deploy, and he is on holiday.
> 2. The database has no backup that somebody tested.
> 3. Ten large servers run at 4% CPU.
> 4. All developers use the same admin login.
> 5. Pictures come from Virginia to visitors in Japan, and need 3 seconds.
> 6. Your one-zone design saves $200 a month. A two-hour break once a year costs you $50. Is this wrong?
>
> **Answers:** 1. Operational excellence. 2. Reliability. 3. Cost, and also sustainability. 4. Security. 5. Performance. 6. No. It is a good decision, **if** you wrote down the reason and the owner of the shop agrees.

## Summary

- The six pillars are operations, security, reliability, performance, cost and sustainability.
- Everything fails, so plan for it.
- You always give up something. Choose on purpose, and write down why.
- The 12 questions give you a quick first review.

```quiz
Q: Name the six pillars.
A: Operational excellence, security, reliability, performance efficiency, cost optimization, sustainability.
Q: Is one zone always a bad design?
A: No. For a test system it can be the right and cheap choice.
Q: What should you do with a design decision?
A: Write down what you chose, why, and when to change it.
```
