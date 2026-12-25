# Budgets, Alerts and Spend Limits

This is the chapter that protects you. If you do only one thing from this whole part, do this one. It takes 10 minutes and it is free.

## Four layers of protection

One alarm is not enough. A good house has a lock, a camera and an alarm. Use the same idea here.

```mermaid
flowchart TB
    A["1. Budget: tells you when you pass a number"] --> B["2. Anomaly detection: tells you when something is strange"]
    B --> C["3. Budget action or spend limit: does something automatically"]:::hl
    C --> D["4. IAM rules: stop expensive things before they start"]:::ok
```

| Layer | Stops the cost? | Price | Speed |
|---|---|---|---|
| Budget alert | No, sends a message | Free | Hours to a day |
| Anomaly detection | No, sends a message | Free | Up to a day |
| Budget action | **Yes, partly** | First 2 free | Hours to a day |
| Spend limit (new sign-up only) | **Yes, pauses the project** | Free | See below |
| IAM or SCP rule | **Yes, before it starts** | Free | At once |

## Layer 1: a budget

A budget has an **amount** and one or more **alerts**. An alert can use:

- **Actual** cost: "You **have spent** 80% of $50."
- **Forecasted** cost: "You **will probably spend** more than $50 this month."

> [!key] Always use a forecast alert too
> "Actual" tells you when it already happened. "Forecasted" can warn you in the first week. Use both.

### In the console

```screen
path: Billing and Cost Management > Budgets > Create budget
region: Global
title: A budget with three alerts
panel: Budget setup
radio: Use a template (simplified) {1} | *Customize (advanced)
panel: Set budget amount
input: Budget name = my-monthly-budget
select: Period = Monthly
radio: *Recurring budget {2} | Expiring budget
select: Budgeting method = Fixed {3}
input: Enter your budgeted amount = $20.00
panel: Budget scope
radio: *All AWS services | Filter specific AWS cost dimensions {4}
panel: Configure alerts
table: Threshold | Trigger | Email
row: 50 % of budgeted amount | Actual {5} | rina@example.com
row: 80 % of budgeted amount | Actual | rina@example.com
row: 100 % of budgeted amount | Forecasted {6} | rina@example.com
panel: Attach actions - optional {7}
buttons: Cancel | Previous | !Create budget {8}
---
1. **Template.** Two fields and ready. **Zero spend budget** sends an email as soon as you spend more than $0.01.
2. [+] **Recurring.** Starts again each month.
3. **Fixed.** The same amount each month. **Auto-adjusting** follows your last months.
4. **Filter.** For example only one service, one account or one tag.
5. **Actual.** The money is already spent.
6. [+] **Forecasted.** AWS thinks that you will pass the amount. This warning comes **earlier**. It needs some weeks of data before it works.
7. [!] **Actions.** AWS can stop servers or block rights by itself. Test this first in an account without customers.
8. **Create budget.** Free. Look for an email that asks you to **confirm your address**. If you do not click it, you may get no alerts.
```

The steps in short:

1. Open **Billing and Cost Management**, then **Budgets**, then **Create budget**.
2. Choose **Customize (advanced)**, then **Cost budget**.
3. Period: monthly. Amount: a number you can accept, for example **$20**.
4. Add three alerts: 50% actual, 80% actual, and 100% **forecasted**.
5. Enter your email. Add a second person if you can.

### With commands

```json file=budget.json
{
  "BudgetName": "monthly-20-usd",
  "BudgetLimit": { "Amount": "20", "Unit": "USD" },
  "TimeUnit": "MONTHLY",
  "BudgetType": "COST"
}
```

```json file=alerts.json
[
  {
    "Notification": {
      "NotificationType": "ACTUAL",
      "ComparisonOperator": "GREATER_THAN",
      "Threshold": 50, "ThresholdType": "PERCENTAGE"
    },
    "Subscribers": [{ "SubscriptionType": "EMAIL", "Address": "you@example.com" }]
  },
  {
    "Notification": {
      "NotificationType": "ACTUAL",
      "ComparisonOperator": "GREATER_THAN",
      "Threshold": 80, "ThresholdType": "PERCENTAGE"
    },
    "Subscribers": [{ "SubscriptionType": "EMAIL", "Address": "you@example.com" }]
  },
  {
    "Notification": {
      "NotificationType": "FORECASTED",
      "ComparisonOperator": "GREATER_THAN",
      "Threshold": 100, "ThresholdType": "PERCENTAGE"
    },
    "Subscribers": [{ "SubscriptionType": "EMAIL", "Address": "you@example.com" }]
  }
]
```

```bash
aws budgets create-budget \
  --account-id 111122223333 \
  --budget file://budget.json \
  --notifications-with-subscribers file://alerts.json
```

> [!mistake] Credits can hide the problem
> By default, a budget looks at cost **after** credits. If you have $100 in credits, your cost shows $0 while a forgotten server eats the credits. In the budget's **advanced options**, turn **credits off**. Then you see the real usage.

### Which budgets should I create?

| Budget | Amount | Why |
|---|---|---|
| **Zero spend** | $0.01 | For accounts that should be free |
| **Monthly total** | Your normal month + 20% | The main alarm |
| **Daily** | Normal day × 3 | Finds sudden jumps faster |
| **One for a service** | For example NAT or Bedrock | For the thing that worries you |

A daily budget cannot use a forecast alert. Only actual cost works there.

## Layer 2: anomaly detection

A budget knows only one number. **Cost Anomaly Detection** learns your normal pattern and tells you when something is **unusual**. For example: you spend $3 a day, and today it is $19. Your monthly budget is not reached, but something is wrong.

It is free. In the console: **Cost Anomaly Detection**, then **Create monitor**, then **AWS services**. Add an alert subscription with your email and an amount, for example $10.

```bash
aws ce create-anomaly-monitor --anomaly-monitor '{
  "MonitorName": "all-services",
  "MonitorType": "DIMENSIONAL",
  "MonitorDimension": "SERVICE"
}'

aws ce create-anomaly-subscription --anomaly-subscription '{
  "SubscriptionName": "email-me",
  "MonitorArnList": ["arn:aws:ce::111122223333:anomalymonitor/EXAMPLE"],
  "Subscribers": [{ "Type": "EMAIL", "Address": "you@example.com" }],
  "Frequency": "DAILY",
  "ThresholdExpression": {
    "Dimensions": {
      "Key": "ANOMALY_TOTAL_IMPACT_ABSOLUTE",
      "MatchOptions": ["GREATER_THAN_OR_EQUAL"],
      "Values": ["10"]
    }
  }
}'
```

It checks about three times a day and needs around 10 days of history for a new service. So use it **together** with a budget.

## Layer 3: stop automatically

### Spend limit (accounts from the new sign-up)

If your account was made with the new AWS sign-up and is on a paid plan, you have the best tool: a real limit.

1. Open [settings.aws.com](https://settings.aws.com), then **Billing**.
2. Next to your project, choose **Spend limit**. The smallest is **$20** a month.
3. Turn on the early controls you want.

What happens:

| When | What AWS does |
|---|---|
| 50%, 75%, 90% of the limit | Sends you a message |
| About 7 days before you would reach it | Optional: stops new resources from starting |
| About 5 days before | Optional: pauses **idle** EC2, RDS and SageMaker |
| About 4 days before | Optional: pauses your most expensive resources |
| At the limit | **Pauses the project and stops everything.** Data is kept. |

> [!warning] Two things to know
> 1. A paused project is **offline**. Do not set a low limit on a website that must always work.
> 2. If you do nothing for **90 days** after the pause, AWS deletes the project's data.

The limit counts cost **before tax** and **without** credits.

### Budget actions (all other accounts)

A normal budget can also do something when you pass an alert:

- Stop **chosen** EC2 servers or RDS databases
- Attach a **Deny** IAM policy, so that nobody can create new things
- Attach an SCP (in an organization)

In the console, open your budget, choose **Actions**, then **Add action**. You can choose **automatic**, or **wait for my approval**.

The first two budgets with actions are free. After that, each costs $0.10 per day.

> [!warning] What budget actions do not do
> They are not a full stop. They do not stop NAT gateways, load balancers, S3 storage or Lambda by themselves. Also, billing data can be many hours late, so the cost can go over the amount before the action starts. Think of it as a seat belt, not a wall.

## Layer 4: block expensive things

The fastest protection is to make big mistakes impossible. In [Reading and Writing IAM Policies](#/ch/iam-policies) you saw a policy that allows only small servers. In [AWS Organizations](#/ch/organizations) you saw a rule that allows only two Regions. Both work **before** any money is spent.

Also use the limits inside services:

| Service | Limit to set |
|---|---|
| Auto Scaling | Maximum number of servers |
| Lambda | Reserved concurrency and timeout |
| Aurora Serverless | Maximum ACU |
| API Gateway | Throttling |
| DynamoDB on-demand | Maximum throughput for the table |
| Athena | Data limit per query |
| Bedrock | **AI budget** (see the note below) |

> [!note] AI budgets, new in December 2026
> AI budgets watch Bedrock, Quick and Kiro, and react within **minutes**, not hours. They are free.
> In a normal single account, they can only **send alerts**.
> They can **block** new Bedrock requests only when you create them in the **management account** of an [organization](#/ch/organizations). Then they block the member accounts, but not the management account itself.

## Test your alarm

An alarm that you never tested may not work.

1. Create a budget for **$0.01**.
2. Wait a day. You should get an email.
3. Check your spam folder. Mark AWS emails as safe.

## Checklist

- [ ] Monthly budget with 50%, 80% and forecast alerts
- [ ] Budget shows cost **without** credits
- [ ] Anomaly detection is on
- [ ] Alerts go to two people, or to an email you read every day
- [ ] Spend limit or budget action is set for test accounts
- [ ] Only small servers are allowed in learning accounts

> [!exercise] Build the four layers
> 1. Your normal bill is $20. Which amount do you choose for the budget, and which warnings?
> 2. A stolen key starts servers for $900 a day at 2 in the morning. Which layer helps you first?
> 3. Test your alarm. How, without spending $20?
> 4. Your test account needs only small servers. Write in one sentence what an SCP should say.
>
> **Answers:** 1. For example $30, with warnings at 50%, 80% and 100%, and one for the **forecast** at 100%. 2. Layer 4, because the servers never start: the Region is blocked, or the type is not allowed. A budget is updated only a few times a day, so the email comes hours later. 3. Make a second budget of $0.01 for a day. When the email came, delete it. 4. "Deny `ec2:RunInstances`, if the type is not `t4g.*` or `t3.*`."

## Summary

- A budget warns, but it does not stop anything by itself.
- Use actual **and** forecast alerts, and anomaly detection.
- New sign-up accounts can use a real spend limit that pauses the project.
- The strongest protection is a rule that blocks expensive things before they start.

```quiz
Q: You set a $10 budget. Can your bill become $200?
A: Yes. A normal budget only sends alerts. It does not stop resources.
Q: What is the difference between a budget and anomaly detection?
A: A budget compares cost with your number. Anomaly detection compares it with your normal pattern.
Q: Why should a budget ignore credits?
A: Credits hide the real usage. When they finish, the full cost appears suddenly.
```
