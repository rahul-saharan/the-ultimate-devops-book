# Cost Explorer: Find Where Money Goes

The bill is a list. **Cost Explorer** is a graph that you can ask questions. It shows the last 13 months, and a forecast. If you want to know "Why was Tuesday so expensive?", this is the tool.

In the console it is free. If you use it with commands or code, each request costs **$0.01**.

> [!note] First time
> Open it once to turn it on. It can take up to 24 hours before you see data.

## The three controls

```mermaid
flowchart LR
    D["1. Date range<br/>last month, by day"] --> G["2. Group by<br/>service, Region, usage type"]:::hl --> F["3. Filter<br/>only EC2-Other"]
```

```screen
path: Billing and Cost Management > Cost Explorer
region: Global
title: Ask your bill a question
bars: 3.1,3.0,3.2,3.1,3.3,3.2,10,9.6,9.7,9.5,9.6,9.7 | Daily cost, grouped by service. What happened on day 7?
table: Service | Total | Dec 6 | Dec 7
row: *EC2-Other | $41.20 | $0.60 | $7.10 {1}
row: Relational Database Service | $18.90 | $1.60 | $1.60
row: S3 | $4.10 | $0.35 | $0.35
side: Report parameters {2}
select: Date Range = Last 30 days {3}
select: Granularity = Daily {4}
select: Dimension = Service {5}
input: Filter: Service = EC2-Other {6}
select: Aggregate costs by = Unblended costs {7}
end:
buttons: Download as CSV | !Save to report library {8}
---
1. **Compare two days.** The table shows it better than the chart: `EC2-Other` jumped from $0.60 to $7.10.
2. **Report parameters.** All settings are in this panel on the right.
3. **Date Range.** Take a time with the jump in the middle.
4. [$] **Granularity.** **Daily** is the best start. **Hourly** must be turned on, and costs a little.
5. [+] **Dimension.** This is **Group by**. First **Service**, then **Usage type**, then **Region** or **Linked account**.
6. **Filter.** Now show only the guilty service, and group by **Usage type**. You see `NatGateway-Bytes`. Found.
7. **Costs.** **Unblended** is what is on the bill. **Amortized** spreads yearly payments over all days.
8. **Save.** Open the same report again next week.
```

- **Date range and granularity:** which days, and one bar per month, day or hour.
- **Group by:** how to split the bars in colors.
- **Filter:** show only some data.

> [!key] The best start
> Set: **last 30 days, daily, group by service**. You see a picture of your spending in 10 seconds.

## Seven questions to ask

### 1. Which service costs the most?
Group by: **Service**. Work on the top three. Forget the small ones.

### 2. Which day did it change?
Daily view. Look for a **step up**. A step means that someone created something that day. Then look in [CloudTrail](#/ch/cloudtrail-config) to see who and what.

### 3. What exactly inside a service?
Filter: that service. Group by: **Usage type**. This opens boxes like "EC2-Other".

### 4. Is there something in a Region we do not use?
Group by: **Region**. You should see only your own Regions, and a small "global" part.

### 5. Which account or team?
Group by: **Linked account**, or by a **tag**. See [Tags](#/ch/tags-allocation).

### 6. What do we pay for data transfer?
Group by: **Usage type**, and filter with the text `DataTransfer` or `Bytes`.

### 7. What will this month cost?
Set the end date to the end of this month, or later. Cost Explorer adds a **forecast**, up to 18 months ahead. A forecast is a guess from the past. It does not know your plans.

## Read the shape of the graph

| Shape | What it usually means |
|---|---|
| Flat, same every day | Servers that run all the time. Look at size and schedule. |
| Step up that stays | Someone created something and left it |
| One high spike | A one-time job, a bug or an attack |
| Slow climb every week | Storage, logs or backups without an end date |
| Low on weekends | Good. Your schedule works. |
| High on day 1 of the month | Monthly fees, such as support or reserved payments |

## The cost type: unblended, amortized, net

In the settings, you can choose how to show cost.

| Name | Simple meaning | Use it when |
|---|---|---|
| **Unblended** | What was charged on that day | Normal use |
| **Amortized** | A yearly payment is spread over all days | You have Savings Plans or reserved instances |
| **Net** | After discounts | Large companies with special prices |

Example: you pay $365 on 1 January for a full year. Unblended shows $365 on one day. Amortized shows $1 each day.

## Ask with commands

```bash
aws ce get-cost-and-usage \
  --time-period Start=2026-11-01,End=2026-12-01 \
  --granularity MONTHLY \
  --metrics UnblendedCost \
  --group-by Type=DIMENSION,Key=SERVICE \
  --query "ResultsByTime[0].Groups[].[Keys[0],Metrics.UnblendedCost.Amount]" \
  --output table
```

`End` is **not** included. So `2026-12-01` means "until 30 November".

What is inside EC2-Other?

```bash
aws ce get-cost-and-usage \
  --time-period Start=2026-11-01,End=2026-12-01 \
  --granularity MONTHLY --metrics UnblendedCost \
  --filter '{"Dimensions": {"Key": "SERVICE", "Values": ["EC2 - Other"]}}' \
  --group-by Type=DIMENSION,Key=USAGE_TYPE \
  --query "ResultsByTime[0].Groups[].[Keys[0],Metrics.UnblendedCost.Amount]" \
  --output table
```

> [!cost] Do not put this in a fast loop
> Each request costs $0.01. A dashboard that asks every minute makes 43,200 requests a month. That is **$432** to look at your costs. Once a day is enough.

## Save your reports

When you have a useful view, choose **Save to report library**. Make these four:

1. Daily cost by service, last 30 days
2. EC2-Other by usage type
3. Cost by Region
4. Cost by project tag

Now your weekly check takes five minutes.

## When you need more detail

| Tool | What it gives | Price |
|---|---|---|
| **Cost Explorer** | Graphs | Free in the console |
| **Data Exports (CUR 2.0)** | A file with **every** line, each hour, each resource, sent to S3 | You pay only for S3 and queries |
| **Data Hub** (preview) | 13 months of the same detail, ready to query, with no setup | Free during the preview, in Virginia |
| **AI cost dashboard** | Bedrock, Quick and Kiro spending, within minutes | Free |

Most small teams need only Cost Explorer. When you have several teams or a bill over a few thousand dollars, turn on **Data Exports** and read the file with [Athena](#/ch/analytics).

> [!tip] Turn on Data Exports early
> The export starts from the day you create it. Turn it on now, so you have history when you need it.

## A real example

A small team's bill goes from $310 to $395. They follow the steps:

1. **Daily, by service:** EC2-Other stepped up on the 9th.
2. **Filter EC2-Other, group by usage type:** `NatGateway-Bytes` went from 100 GB to about 2,000 GB a month.
3. **What happened on the 9th?** A new job started. It downloads images from S3 through the NAT gateway.
4. **Fix:** a free S3 gateway endpoint. Two minutes of work.
5. **Next day:** the line goes down again. They save about **$85 a month**.

This is the whole method: **when, what, who, fix, check**.

> [!exercise] What does the graph say?
> 1. A small step upwards on the 3rd, and then flat
> 2. A line that climbs a little every day, for months
> 3. One high tower on one day
> 4. Mountains from Monday to Friday, and valleys at the weekend
> 5. The service "EC2-Other" is your largest line. Which button shows you what is inside?
>
> **Answers:** 1. Somebody created something on the 3rd, and it is still running. Look at CloudTrail for this day. 2. Something grows: logs, snapshots, old versions in S3. An end date is missing. 3. One action: a big query, a data transfer, a payment for a year. 4. Healthy. Your system follows your users, or test servers sleep at the weekend. 5. **Group by: Usage type**, with a filter for this service.

## Summary

- Start with daily cost by service, for 30 days.
- Use usage type to see inside a service.
- The shape of the graph tells you the kind of problem.
- The console is free. Each API request costs one cent.

```quiz
Q: Your cost graph climbs a little every week and never goes down. What should you check?
A: Storage, logs, snapshots and backups that have no end date.
Q: How do you see what is inside EC2-Other?
A: Filter on EC2-Other and group by usage type.
Q: What does amortized cost do?
A: It spreads a big payment, such as a yearly plan, over all the days it covers.
```
