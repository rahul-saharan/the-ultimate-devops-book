# SLOs and SRE: How Reliable Is Reliable Enough?

"Our site must never be down!" It sounds good. But 100% is impossible, and even 99.999% costs a fortune. **SRE** (Site Reliability Engineering) started at Google. It answers with numbers: how much failure is okay, and what do we do when we use it up?

## Three words

| Word | Meaning | Example |
|---|---|---|
| **SLI** (Indicator) | What you measure | 99.93% of the requests were good |
| **SLO** (Objective) | Your own goal | 99.9% in 28 days |
| **SLA** (Agreement) | A contract with money | Under 99.5%, the customer gets 10% back |

Remember it like this: **SLI** = the thermometer. **SLO** = the temperature that you want. **SLA** = what you pay when it is cold.

The SLA must be **weaker** than the SLO. You want to see the problem before it costs money.

## What does 99.9% mean?

| Goal | Down in 30 days | Down in one year | Who needs it |
|---|---|---|---|
| 99% | 7.2 hours | 3.7 days | Internal tool |
| 99.5% | 3.6 hours | 1.8 days | Small shop |
| 99.9% | 43 minutes | 8.8 hours | Most web apps |
| 99.95% | 22 minutes | 4.4 hours | Important services |
| 99.99% | 4.3 minutes | 53 minutes | Payments |
| 99.999% | 26 seconds | 5 minutes | Phone networks |

> [!key] Each extra nine costs about ten times more
> With 99.99%, no person can repair in time. Everything must be automatic, in several Regions. Ask first: do our users notice? Their phone network is often worse than 99.9%.

### Chains

Your app needs a database (99.95%) and a payment service (99.9%). If one of them is down, you are down:

`0.9995 × 0.999 = 0.9985`, so **99.85%** at best.

You cannot promise 99.9% here. Unless your app still works a little when payments are down: "We have your order. You can pay later."

## Choose a good SLI

Measure as near to the user as you can.

| Kind | Good events / all events |
|---|---|
| **Availability** | Requests without 5xx / all requests |
| **Speed** | Requests under 300 ms / all requests |
| **Freshness** | Reports younger than 10 minutes / all reports |
| **Correctness** | Orders with the right price / all orders |

Two SLOs for each important thing are enough. "99.9% of the checkout requests work, and 95% are faster than 500 ms, in 28 days."

## The error budget

An SLO of 99.9% means: 0.1% may fail. This is your **error budget**. It is like pocket money. You may spend it.

```arch
title: The budget decides
size: 6.2x3
node: b "Error budget|0.1% may fail" 0,0.85 chart:blue
node: q "How much is left?" 2,0.85 split:purple
node: go "Plenty left|new features, tests" 4.4,0 play:green
node: no "Empty|only repair work" 4.4,1.7 lock:red
edge: b > q
edge: q > go "over 25%" ok tl
edge: q > no "0%" bad bl
step: b > q | 10 million requests a month. 0.1% means that **10,000** may fail.
step: q > go | A lot is left: be brave. Release often, try new things, move the database.
step: q > no | Empty: stop new features. The team works only on reliability until it is better.
```

This ends the old fight: developers want speed, operations wants calm. Now a **number** decides, not the louder person.

### Burn rate: when to wake up

A budget for 28 days can be used up in one hour, or slowly. **Burn rate** says how fast. A burn rate of 1 uses exactly the budget in 28 days.

| Burn rate | Budget is gone in | What to do |
|---|---|---|
| 14.4 | 2 days | Wake up a person now |
| 6 | 5 days | Wake up a person now |
| 1 | 28 days | A ticket for tomorrow |

As a Prometheus rule, for an SLO of 99.9%:

```yaml file=slo-rules.yml
groups:
  - name: slo
    rules:
      - record: shop:errors:ratio_5m
        expr: |
          sum(rate(http_request_duration_seconds_count{status=~"5.."}[5m]))
            / sum(rate(http_request_duration_seconds_count[5m]))
      - record: shop:errors:ratio_1h
        expr: |
          sum(rate(http_request_duration_seconds_count{status=~"5.."}[1h]))
            / sum(rate(http_request_duration_seconds_count[1h]))
      - alert: BudgetBurnsFast
        expr: shop:errors:ratio_1h > 14.4 * 0.001 and shop:errors:ratio_5m > 14.4 * 0.001
        labels:
          severity: page
        annotations:
          summary: At this speed, the error budget is gone in two days
```

Why two windows? The long one (1 hour) says that the problem is real. The short one (5 minutes) says that it is **still** there. So the alarm stops soon after the repair.

In AWS, **CloudWatch Application Signals** can make SLOs and burn-rate alarms with some clicks.

## Toil: work that nobody should do

**Toil** is work by hand that comes again and again, that a machine could do, and that does not make anything better for tomorrow. Examples: restart a server every Monday, copy a file, add users by hand.

SREs try to spend **less than half** of their time on it. The rest is for work that removes toil.

| Task | How often | Minutes | In a year |
|---|---|---|---|
| Restart a stuck job | 3 times a week | 20 | 52 hours |
| Give access to a new person | 2 times a week | 30 | 52 hours |
| Update a certificate by hand | 4 times a year | 60 | 4 hours |

Repair the first one. The last one costs little time, but it can break the site when it is forgotten. Use ACM.

## Practice failure

**Chaos engineering** means: break something on purpose, in a controlled way, and see what happens. It sounds crazy. But the failure comes anyway. The only question is whether it comes at 11:00 on a Tuesday, when all are there, or on a Saturday night.

1. Say what you believe: "If one server dies, users do not notice."
2. Start in the test environment.
3. Know how to stop it.
4. Break one thing: stop an instance, or restart the database with failover.
5. Look. Was it true?

**AWS Fault Injection Service** can do this for you. It costs $0.10 for each minute of an action. A cheap start is `aws rds reboot-db-instance --db-instance-identifier test-db --force-failover`.

> [!note] SRE, DevOps, platform engineering
> **DevOps** is an idea: build and run together. **SRE** is one way to do it, with numbers and code. **Platform engineering** builds an internal product, so that other teams can do it alone.

> [!exercise] Calculate
> 1. Your SLO is 99.5% in 28 days. You have 4 million requests. How many may fail?
> 2. This week, 15,000 failed. How much of the budget is left?
> 3. Your app needs three services, each with 99.9%. What is the best that you can reach?
>
> **Answers:** 1. 20,000. 2. 5,000, so 25%. Be careful now. 3. 0.999³ = 99.7%.

## Summary

- SLI is the measurement, SLO your goal, SLA the contract.
- 100% is the wrong goal. Each nine costs about ten times more.
- The error budget decides between new features and repair work.
- Alarm on burn rate, not on every error.
- Remove toil, and practice failure on purpose.

```quiz
Q: What is an error budget?
A: The part that may fail. With an SLO of 99.9% it is 0.1%.
Q: Which should be stricter, SLO or SLA?
A: The SLO, so you see the problem before it costs money.
Q: Your error budget is empty. What does the team do?
A: Stop new features, and work on reliability.
Q: How long may a service with 99.9% be down in 30 days?
A: About 43 minutes.
```
