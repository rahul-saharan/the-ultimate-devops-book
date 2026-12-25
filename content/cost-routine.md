# Your Monthly Cost Routine

Saving money once is easy. **Staying** cheap is a habit. A bill is like a garden. If nobody looks after it, it grows wild. This chapter gives you a simple routine.

## The calendar

```mermaid
flowchart LR
    D["Every day<br/>0 minutes<br/>alerts do the work"]:::ok --> W["Every week<br/>5 minutes<br/>look at the graph"]
    W --> M["Every month<br/>45 minutes<br/>clean up"]:::hl --> Q["Every 3 months<br/>2 hours<br/>plans and sizes"]
```

### Every day: nothing
Your budget and anomaly alerts work for you. Only act when you get a message.

### Every week: 5 minutes
1. Open Cost Explorer: last 14 days, daily, by service.
2. Is there a step or a spike?
3. If yes, find the reason **today**, while people still remember.

### Every month: 45 minutes

| Minutes | Job |
|---|---|
| 10 | Read the bill: top five services, all Regions. Compare with last month. |
| 10 | Run the [waste script](#/ch/surprise-bills): servers, disks, IPs, NAT, load balancers |
| 10 | Open **Cost Optimization Hub** and do the top two items |
| 5 | Check log groups, snapshots and buckets without an end date |
| 5 | Find new resources without tags |
| 5 | Write three lines: what changed, why, what we do next |

### Every three months: 2 hours
- Right-size servers and databases with Compute Optimizer
- Check Savings Plans: utilization, coverage, end dates
- Is there a newer server type?
- Is there an old Kubernetes or database version that will cost more soon?
- Test one backup: can you really restore it?

## The free helper: Cost Optimization Hub

AWS has one page that collects saving ideas from all accounts and Regions, with the amount in dollars. It is free. You must turn it on once.

```bash
aws cost-optimization-hub update-enrollment-status --status Active
# wait up to a day, then:
aws cost-optimization-hub list-recommendations \
  --query "items[].[actionType,currentResourceType,estimatedMonthlySavings,resourceId]" \
  --output table
```

Start with ideas that are **easy** and **can be undone**. Delete an unused disk (after a snapshot) before you redesign the database.

## Which work first?

| | Saves a lot | Saves a little |
|---|---|---|
| **Easy** | **Do it today:** delete, schedule, gp3, S3 endpoint | Do it when you are there |
| **Hard** | Plan it: redesign, move to serverless | Do not do it |

> [!key] Your time also costs money
> If an engineer works two days to save $4 a month, the company loses. If it takes ten minutes to save $80 a month, do it now.

## One better number: cost per customer

Your bill went from $500 to $800. Is that bad? You cannot know from the total.

| | Last month | This month |
|---|---|---|
| Bill | $500 | $800 |
| Customers | 1,000 | 2,000 |
| **Cost per customer** | **$0.50** | **$0.40** |

The bill went up, but each customer is **cheaper**. This is good growth. Choose one number for your business (cost per customer, per order, or per 1,000 requests) and write it down each month.

## Who is responsible?

In small teams, one person does the routine. In bigger ones:

- **Engineers** see the cost of what they build, and fix waste.
- **Finance** knows the plan and the budget.
- **One person** brings them together once a month for 30 minutes.

This way of working has a name: **FinOps**. The idea is simple. The people who create the cost should see the cost.

> [!tip] Do not blame people
> If people are punished for mistakes, they hide them. Say "What can we change so that this cannot happen again?" and not "Who did this?"

## Rules that keep cost low without work

Good habits are better than cleaning:

1. **New resource = tags + end date.** Without them, it is not finished.
2. **Test environments sleep** at night and on weekends.
3. **Default is small.** Someone must explain why they need big.
4. **Create with code** ([CloudFormation](#/ch/cloudformation) or Terraform). One command deletes everything.
5. **Every log group and bucket** has a lifecycle from the first day.
6. **Look at the price page** before using a new service.
7. **No Savings Plan** without two months of history.

## Three plans for three sizes

### You are learning: under $10 a month
- Free plan, or a spend limit of $20
- Zero-spend budget
- Delete everything at the end of each day
- Prefer Lambda, DynamoDB, S3 and CloudFront
- No NAT gateway, no EKS, no big databases

### A small business: $50 to $1,000 a month
- Budget, forecast alert, and anomaly detection
- Separate production and test accounts
- CloudFront in front, one NAT gateway or none, S3 endpoints
- Test systems off at night
- After three months: a 1-year Compute Savings Plan
- The monthly 45 minutes

### A growing company: over $1,000 a month
- All of the above, and the tag rules
- Data Exports with reports for each team
- Cost Categories, and a monthly meeting
- Savings Plan coverage of 70% to 80%
- Cost per customer
- Spot for jobs and builds

## The 20 best savings, sorted by effort

| # | What to do | Typical saving | Time |
|---|---|---|---|
| 1 | Delete unused servers | 100% of them | 10 min |
| 2 | Delete unattached disks | 100% of them | 10 min |
| 3 | Release unused IPs | $3.65 each | 5 min |
| 4 | Delete idle load balancers | $16+ each | 10 min |
| 5 | S3 and DynamoDB gateway endpoints | NAT cost for that data | 5 min |
| 6 | gp2 to gp3 | 20% | 10 min |
| 7 | Log retention | Most of old log storage | 10 min |
| 8 | S3 lifecycle rules | 20% to 80% | 20 min |
| 9 | Test servers off at night | 70% | 1 hour |
| 10 | Test databases single-AZ | 50% | 10 min |
| 11 | One NAT gateway in test | $36.50 for each removed | 30 min |
| 12 | One size smaller | 50% | 1 hour |
| 13 | Graviton for RDS and Lambda | 10% to 20% | 1 hour |
| 14 | CloudFront in front | Up to 100% of data out | 2 hours |
| 15 | Upgrade old EKS and databases | Extended support fees | 1 day |
| 16 | Less debug logging | 50%+ of log cost | 1 hour |
| 17 | Auto Scaling | 30% to 60% | 1 day |
| 18 | Savings Plan | 27% to 66% | 1 hour |
| 19 | Spot for jobs | Up to 90% | 1 day |
| 20 | Move quiet apps to serverless | Up to 95% | Weeks |

> [!exercise] Your homework
> Open your calendar now. Create a repeating event on the 5th day of each month: **"AWS bill, 45 minutes"**. Put a link to this page in it.

## Summary

- Alerts daily, a look weekly, a clean-up monthly, plans every three months.
- Do easy and big things first. Your time costs money too.
- Cost per customer tells you more than the total.
- Good defaults are better than cleaning.

```quiz
Q: Your bill grew by 60%, but your customers doubled. Is this good or bad?
A: It is good. The cost per customer went down.
Q: What does Cost Optimization Hub do?
A: It collects saving ideas from your accounts and Regions, with the amount in dollars. It is free.
Q: What is FinOps?
A: A way of working where the people who create the cost also see it and manage it, together with finance.
```
