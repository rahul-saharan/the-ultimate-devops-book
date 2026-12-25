# CloudWatch: See What Is Happening

When you drive a car, you look at the speed, the fuel and the warning lights. **Amazon CloudWatch** is this dashboard for AWS. Without it, you learn about problems from angry users.

## The four parts

```arch
title: From numbers to a message on your phone
size: 6.3x2.9
node: m "Metrics|numbers" 0,0 chart:blue
node: l "Logs|text" 0,1.5 r_logs
node: a "Alarm|over the limit?" 2.3,0 r_alarm
node: d "Dashboard|pictures" 2.3,1.5 cloudwatch
node: s "SNS|sends it" 3.9,0 sns
node: p "You" 5.3,0 mobile:orange
edge: m > a
edge: l > a
edge: m > d
edge: l > d
edge: a > s "yes"
edge: s > p
step: m > a | A **metric** is a number over time, for example errors in 5 minutes.
step: l > a | You can also count words in the **logs**, such as "ERROR".
step: a > s | The **alarm** compares the number with your limit.
step: s > p | You get an email or a message on the phone.
step: l > d | A **dashboard** shows the important charts and logs on one page.
```

| Part | Example |
|---|---|
| **Metric** | Processor use is 73% at 10:05 |
| **Log** | `ERROR: cannot connect to database` |
| **Alarm** | Send an email if the processor is over 80% for 10 minutes |
| **Dashboard** | One page with the 8 graphs that matter |

## Metrics

Most AWS services send metrics by themselves, free. To read one:

```bash
aws cloudwatch get-metric-statistics \
  --namespace AWS/EC2 --metric-name CPUUtilization \
  --dimensions Name=InstanceId,Value=i-0abc1234 \
  --start-time 2026-12-20T00:00:00Z --end-time 2026-12-20T06:00:00Z \
  --period 300 --statistics Average Maximum
```

> [!warning] AWS cannot see memory or disk space
> EC2 metrics come from outside the server. **Memory use** and **free disk space** are not included. Install the free **CloudWatch agent** on the server to send them. A full disk is one of the most common reasons for a broken server.

### Average can lie

100 requests: 98 take 0.1 seconds, and 2 take 10 seconds. The average is 0.3 seconds. This looks fine, but two users waited ten seconds.

Use **percentiles**. `p99` means "99% of requests were faster than this". For speed, look at p95 or p99, not at the average.

## The alarms you need

Start with a few alarms that mean **a user has a problem**.

| What | Metric | Alarm when |
|---|---|---|
| Website errors | ALB `HTTPCode_Target_5XX_Count` | More than 10 in 5 minutes |
| Website slow | ALB `TargetResponseTime` p95 | More than 2 seconds for 10 minutes |
| No healthy server | ALB `UnHealthyHostCount` | More than 0 for 5 minutes |
| Database disk | RDS `FreeStorageSpace` | Under 10 GB |
| Database busy | RDS `CPUUtilization` | Over 80% for 15 minutes |
| Lambda errors | Lambda `Errors` | More than 5 in 5 minutes |
| Queue is stuck | SQS `ApproximateAgeOfOldestMessage` | Over 10 minutes |
| Broken messages | Dead-letter queue, visible messages | More than 0 |

```screen
path: CloudWatch > Alarms > Create alarm
title: Create an alarm
panel: Metric
info: Metric name = HTTPCode_Target_5XX_Count
select: Statistic = Sum {1}
select: Period = 5 minutes {2}
panel: Conditions
radio: *Static {3} | Anomaly detection
radio: *Greater | Greater/Equal | Lower/Equal | Lower
input: than... = 10
panel: Additional configuration
input: Datapoints to alarm = 2 out of 3 {4}
select: Missing data treatment = Treat missing data as good (not breaching threshold) {5}
panel: Notification
radio: *In alarm | OK | Insufficient data
select: Send a notification to = alerts {6}
panel: Name and description
input: Alarm name = shop-too-many-errors
area: Description = Users see errors. Runbook: wiki/errors {7}
buttons: Cancel | !Create alarm {8}
---
1. [!] **Statistic.** **Sum** for counts such as errors. **Average** or **p95** for times and percent. The wrong choice is the most common mistake here.
2. **Period.** One point in the chart for each 5 minutes.
3. **Static.** A fixed number. **Anomaly detection** learns what is normal at this time of the day.
4. [+] **2 out of 3.** One short peak does not wake you up.
5. [!] **Missing data.** No errors means that there is **no data**. Without this setting, the alarm shows "Insufficient data".
6. **SNS topic.** Sends the email. You must click **Confirm** in the first email, or nothing arrives.
7. [+] **Description.** Is in the email. Write what to do.
8. [$] **Create alarm.** $0.10 a month. The first 10 are free.
```

Create a place to send the message, and one alarm:

```bash
aws sns create-topic --name alerts
aws sns subscribe --topic-arn arn:aws:sns:us-east-1:111122223333:alerts \
  --protocol email --notification-endpoint you@example.com
# open the email and confirm

aws cloudwatch put-metric-alarm \
  --alarm-name db-disk-low \
  --namespace AWS/RDS --metric-name FreeStorageSpace \
  --dimensions Name=DBInstanceIdentifier,Value=shop-db \
  --statistic Average --period 300 --evaluation-periods 2 \
  --threshold 10737418240 --comparison-operator LessThanThreshold \
  --treat-missing-data breaching \
  --alarm-actions arn:aws:sns:us-east-1:111122223333:alerts
```

`10737418240` is 10 GB in bytes.

An alarm has three states: **OK**, **ALARM** and **INSUFFICIENT_DATA** (not enough numbers yet).

> [!key] Every alarm needs an action
> If you get an alarm and do nothing, change it or delete it. When there are too many alarms, people stop reading them. Then they miss the real one.

## Logs

Lambda, ECS, API Gateway and many others can write logs here.

- A **log group** is one app, for example `/aws/lambda/orders`.
- A **log stream** is one source inside it, for example one container.

Watch logs live in your terminal:

```bash
aws logs tail /aws/lambda/orders --follow --since 10m
```

Set how long to keep them. The default is **forever**:

```bash
aws logs put-retention-policy \
  --log-group-name /aws/lambda/orders --retention-in-days 30
```

### Search with Logs Insights

```screen
path: CloudWatch > Logs Insights
title: Search in your logs
select: Select log group(s) = /aws/lambda/orders {1}
select: Time = Last 1 hour {2}
area: Query = fields @timestamp, @message\n| filter level = "error"\n| sort @timestamp desc\n| limit 20 {3}
buttons: !Run query {4} | Save {5} | History | Export results ▾
bars: 0,0,1,0,2,14,22,9,1,0,0,0 | When did it happen? {6}
table: @timestamp | @message
row: 10:22:31 | payment failed, order o-1001
row: 10:22:29 | payment failed, order o-1000
info: Records scanned = 48,210 (12.4 MB) {7}
---
1. **Log group.** You can choose up to 50 at the same time.
2. [$] **Time.** Keep it short. You pay for the data that is read.
3. **Query.** One step in each line, with `|` between them.
4. **Run query.** The result comes in some seconds.
5. [+] **Save.** Keep your best queries. At 3:00 at night, you will be happy.
6. **The small chart.** Shows at once when the problem started. Compare it with your last deploy.
7. [$] **Records scanned.** $0.005 for each GB. 12 MB is nothing. 500 GB is $2.50 **for each click**.
```

Open **Logs Insights**, choose the group and a short time, and ask:

```sql
fields @timestamp, @message
| filter @message like /ERROR/
| sort @timestamp desc
| limit 50
```

Which errors happen most?

```sql
filter level = "ERROR"
| stats count(*) as n by message
| sort n desc
| limit 10
```

The second question works because the program writes logs as **JSON**. Always do this:

```python file=log.py
import json

def log(level, message, **more):
    print(json.dumps({"level": level, "message": message, **more}))

log("INFO", "order created", order_id="A17", total=49.90)
```

> [!warning] Never write secrets in logs
> No passwords, no tokens, no card numbers. Logs are read by many people and kept for a long time.

## A dashboard for one app

One page, eight graphs, in the order that a request travels:

1. Number of requests
2. Errors
3. Speed (p95)
4. Healthy servers
5. Processor of the servers
6. Processor of the database
7. Database connections
8. Age of the oldest message in the queue

Put it on a screen that people can see. The first three dashboards are free.

## X-Ray and Application Signals

When one request goes through six services, which one is slow? **Tracing** follows a single request through all of them and shows the time for each step. In AWS, this is **X-Ray**. **Application Signals** builds on this and shows the health of each service. For new code, use the open standard **OpenTelemetry** to send traces.

```arch
title: A trace shows where the time is lost
size: 5.4x1.6
node: a "API|12 ms" 0,0.15 apigateway
node: b "Lambda|40 ms" 2.1,0.15 lambda
node: c "Database|1,850 ms" 4.2,0.15 db:red
edge: a > b
edge: b > c "slow!" bad
```

You see at once that the database is the slow part.

## A check from outside

All your metrics can be green while users cannot open the site, for example because of DNS. **CloudWatch Synthetics** or a **Route 53 health check** visits your site from outside, like a user. Have at least one.

## What does it cost?

| Item | Free each month | After that |
|---|---|---|
| Metrics from AWS services | Free | |
| Your own metrics | 10 | $0.30 each |
| Alarms | 10 | $0.10 each |
| Dashboards | 3 | $3.00 each |
| Writing logs | 5 GB | **$0.50 per GB** |
| Keeping logs | 5 GB | $0.03 per GB-month |
| Search with Insights | 5 GB | $0.005 per GB read |

> [!cost] Two ways it becomes expensive
> 1. **Too many logs.** 100 GB a day is $1,500 a month.
> 2. **Custom metrics with many different labels.** A metric with the label `user_id` creates one metric **for each user**. 10,000 users × $0.30 = up to $3,000 a month. Put user IDs in logs, never in metric labels.

## Clean up

```bash
aws cloudwatch delete-alarms --alarm-names db-disk-low
aws sns delete-topic --topic-arn arn:aws:sns:us-east-1:111122223333:alerts
aws logs delete-log-group --log-group-name /aws/lambda/orders
```

> [!exercise] Good alarm or bad alarm?
> 1. "Email me when the CPU of a server is over 60% for one minute."
> 2. "Call me when more than 5% of the requests fail for 5 minutes."
> 3. An app writes 200 GB of logs a month. What does only the writing cost? Name two ways to pay less.
> 4. The average answer time is 120 ms. But customers complain. Which number do you look at?
>
> **Answers:** 1. Bad. This happens many times a day, and it is no problem. Soon nobody reads the emails. 2. Good. Users feel it, and somebody must act. 3. (200 − 5) × $0.50 = $97.50. Write less, for example no `DEBUG` in production, or send big logs of low value to S3 or to the class *Infrequent Access*, which costs half. 4. p95 or p99. If one of 100 requests needs 8 seconds, the average still looks fine.

## Summary

- Metrics are numbers, logs are text, and alarms tell you when to act.
- Install the CloudWatch agent for memory and disk space.
- Look at p95 or p99, not only the average.
- Set log retention, and write logs as JSON.
- Few good alarms are better than many.

```quiz
Q: Why does EC2 not show memory use by default?
A: AWS sees the server from outside. You must install the CloudWatch agent.
Q: What does p99 = 2 seconds mean?
A: 99% of requests were faster than 2 seconds, and 1% were slower.
Q: Why should user IDs not be a label on a metric?
A: Each different value becomes its own paid metric.
```
