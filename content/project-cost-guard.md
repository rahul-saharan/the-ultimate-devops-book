# Project 4: A Robot That Watches Your Bill

You build a small robot for your account. It does three jobs:

1. A **budget** with alerts.
2. Every morning, an **email with yesterday's cost**, service by service.
3. Every evening, it **stops servers and databases** with the tag `auto-stop = true`, in all Regions.

| | |
|---|---|
| **Time** | 30 minutes |
| **Cost** | About **$0.30 a month** (one Cost Explorer request a day) |
| **You save** | About 70% of each test server |
| **You learn** | Budgets, SNS, Lambda, EventBridge Scheduler, IAM conditions |

```arch
title: What you build
size: 6.4x4
node: s1 "Scheduler|every morning" 0,0 eventbridge
node: s2 "Scheduler|every evening" 0,2.4 eventbridge
node: r "Function|report" 1.8,0 lambda
node: p "Function|stop" 1.8,2.4 lambda
node: c "Cost Explorer" 3.6,0 costexplorer
node: x "Servers|tag auto-stop" 3.6,2.4 ec2
node: n "SNS topic" 3.6,1.2 sns
node: b "Budget" 1.8,1.2 budgets
node: e "Your email" 5.3,1.2 mail:purple
edge: s1 > r
edge: r > c "asks"
edge: r > n
edge: b > n
edge: n > e
edge: s2 > p
edge: p > x "stops"
step: s1 > r | Each morning, a clock starts the report function.
step: r > c | It asks Cost Explorer: what did yesterday cost?
step: r > n | It sends the result to a topic...
step: n > e | ...and you get an email with your coffee.
step: b > n | The budget uses the same topic, if you pass your limit.
step: p > x | Each evening, the second function stops all servers and databases with the tag `auto-stop`.
```

Unlike the other projects, this one can **stay**.

## Step 1: the template

Save it as `guard.yaml`:

```yaml file=guard.yaml
AWSTemplateFormatVersion: "2010-09-09"
Description: Cost guard - budget, daily cost email, evening stop

Parameters:
  Email:
    Type: String
  MonthlyLimit:
    Type: Number
    Default: 20
    Description: Budget in US dollars
  TimeZone:
    Type: String
    Default: Asia/Kolkata
  ReportTime:
    Type: String
    Default: cron(0 9 * * ? *)
  StopTime:
    Type: String
    Default: cron(0 20 * * ? *)

Resources:
  # ---------- Messages ----------
  Topic:
    Type: AWS::SNS::Topic
    Properties:
      Subscription:
        - { Protocol: email, Endpoint: !Ref Email }

  BudgetCanSend:
    Type: AWS::SNS::TopicPolicy
    Properties:
      Topics: [!Ref Topic]
      PolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal: { Service: budgets.amazonaws.com }
            Action: sns:Publish
            Resource: !Ref Topic
            Condition:
              StringEquals:
                aws:SourceAccount: !Ref AWS::AccountId

  # ---------- Job 1: budget ----------
  Budget:
    Type: AWS::Budgets::Budget
    DependsOn: BudgetCanSend
    Properties:
      Budget:
        BudgetType: COST
        TimeUnit: MONTHLY
        BudgetLimit: { Amount: !Ref MonthlyLimit, Unit: USD }
        CostTypes: { IncludeCredit: false, IncludeRefund: false }
      NotificationsWithSubscribers:
        - Notification:
            { NotificationType: ACTUAL, ComparisonOperator: GREATER_THAN, Threshold: 50 }
          Subscribers: [{ SubscriptionType: SNS, Address: !Ref Topic }]
        - Notification:
            { NotificationType: ACTUAL, ComparisonOperator: GREATER_THAN, Threshold: 80 }
          Subscribers: [{ SubscriptionType: SNS, Address: !Ref Topic }]
        - Notification:
            { NotificationType: FORECASTED, ComparisonOperator: GREATER_THAN, Threshold: 100 }
          Subscribers: [{ SubscriptionType: SNS, Address: !Ref Topic }]

  # ---------- Job 2: daily report ----------
  ReportLogs:
    Type: AWS::Logs::LogGroup
    Properties: { RetentionInDays: 14 }

  ReportRole:
    Type: AWS::IAM::Role
    Properties:
      AssumeRolePolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal: { Service: lambda.amazonaws.com }
            Action: sts:AssumeRole
      Policies:
        - PolicyName: report
          PolicyDocument:
            Version: "2012-10-17"
            Statement:
              - { Effect: Allow, Action: "ce:GetCostAndUsage", Resource: "*" }
              - { Effect: Allow, Action: "sns:Publish", Resource: !Ref Topic }
              - Effect: Allow
                Action: [logs:CreateLogStream, logs:PutLogEvents]
                Resource: !GetAtt ReportLogs.Arn

  Report:
    Type: AWS::Lambda::Function
    Properties:
      Runtime: python3.13
      Architectures: [arm64]
      Handler: index.handler
      Timeout: 30
      Role: !GetAtt ReportRole.Arn
      LoggingConfig: { LogGroup: !Ref ReportLogs }
      Environment:
        Variables: { TOPIC: !Ref Topic, LIMIT: !Ref MonthlyLimit }
      Code:
        ZipFile: |
          import os
          from datetime import datetime, timedelta, timezone
          import boto3

          def handler(event, context):
              today = datetime.now(timezone.utc).date()
              yesterday = today - timedelta(days=1)
              days = boto3.client("ce", region_name="us-east-1").get_cost_and_usage(
                  TimePeriod={"Start": str(yesterday.replace(day=1)), "End": str(today)},
                  Granularity="DAILY",
                  Metrics=["UnblendedCost"],
                  GroupBy=[{"Type": "DIMENSION", "Key": "SERVICE"}],
                  Filter={"Not": {"Dimensions": {
                      "Key": "RECORD_TYPE", "Values": ["Credit", "Refund"]}}},
              )["ResultsByTime"]

              month = 0.0
              last_day = {}
              for day in days:
                  costs = {g["Keys"][0]: float(g["Metrics"]["UnblendedCost"]["Amount"])
                           for g in day["Groups"]}
                  month += sum(costs.values())
                  if day["TimePeriod"]["Start"] == str(yesterday):
                      last_day = costs

              limit = float(os.environ["LIMIT"])
              total = sum(last_day.values())
              lines = [
                  f"Yesterday ({yesterday}): ${total:.2f}  (can still grow, data is late)",
                  f"This month so far: ${month:.2f} of ${limit:.2f}",
                  f"At this speed: about ${month / yesterday.day * 30:.2f} per month",
                  "", "Top services yesterday:",
              ]
              top = sorted(last_day.items(), key=lambda item: -item[1])[:8]
              lines += [f"  ${cost:8.2f}  {name}" for name, cost in top if cost >= 0.01]
              text = "\n".join(lines)
              boto3.client("sns").publish(
                  TopicArn=os.environ["TOPIC"],
                  Subject=f"AWS cost: ${total:.2f} yesterday, ${month:.2f} this month",
                  Message=text,
              )
              return text

  # ---------- Job 3: evening stop ----------
  StopLogs:
    Type: AWS::Logs::LogGroup
    Properties: { RetentionInDays: 14 }

  StopRole:
    Type: AWS::IAM::Role
    Properties:
      AssumeRolePolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal: { Service: lambda.amazonaws.com }
            Action: sts:AssumeRole
      Policies:
        - PolicyName: stop
          PolicyDocument:
            Version: "2012-10-17"
            Statement:
              - Effect: Allow
                Action: [ec2:DescribeRegions, ec2:DescribeInstances, rds:DescribeDBInstances]
                Resource: "*"
              - Effect: Allow
                Action: [ec2:StopInstances, rds:StopDBInstance]
                Resource: "*"
                Condition:
                  StringEquals: { "aws:ResourceTag/auto-stop": "true" }
              - { Effect: Allow, Action: "sns:Publish", Resource: !Ref Topic }
              - Effect: Allow
                Action: [logs:CreateLogStream, logs:PutLogEvents]
                Resource: !GetAtt StopLogs.Arn

  Stop:
    Type: AWS::Lambda::Function
    Properties:
      Runtime: python3.13
      Architectures: [arm64]
      Handler: index.handler
      Timeout: 300
      MemorySize: 256
      Role: !GetAtt StopRole.Arn
      LoggingConfig: { LogGroup: !Ref StopLogs }
      Environment:
        Variables: { TOPIC: !Ref Topic }
      Code:
        ZipFile: |
          import os
          import boto3

          def stop_servers(region):
              ec2 = boto3.client("ec2", region_name=region)
              pages = ec2.get_paginator("describe_instances").paginate(Filters=[
                  {"Name": "tag:auto-stop", "Values": ["true"]},
                  {"Name": "instance-state-name", "Values": ["running"]}])
              ids = [i["InstanceId"] for page in pages
                     for r in page["Reservations"] for i in r["Instances"]]
              for one in ids:
                  yield one, lambda one=one: ec2.stop_instances(InstanceIds=[one])

          def stop_databases(region):
              rds = boto3.client("rds", region_name=region)
              for page in rds.get_paginator("describe_db_instances").paginate():
                  for db in page["DBInstances"]:
                      tags = {t["Key"]: t["Value"] for t in db.get("TagList", [])}
                      if (tags.get("auto-stop") == "true"
                              and db["DBInstanceStatus"] == "available"
                              and "DBClusterIdentifier" not in db):
                          name = db["DBInstanceIdentifier"]
                          yield name, lambda name=name: rds.stop_db_instance(DBInstanceIdentifier=name)

          def handler(event, context):
              regions = [r["RegionName"] for r in
                         boto3.client("ec2").describe_regions()["Regions"]]
              lines = []
              for region in regions:
                  for find in (stop_servers, stop_databases):
                      try:
                          for name, stop in find(region):
                              try:
                                  stop()
                                  lines.append(f"stopped  {region}  {name}")
                              except Exception as error:
                                  lines.append(f"FAILED   {region}  {name}: {error}")
                      except Exception as error:
                          lines.append(f"FAILED   {region}  {find.__name__}: {error}")
              text = "\n".join(lines)
              print(text or "nothing to stop")
              if lines:
                  boto3.client("sns").publish(TopicArn=os.environ["TOPIC"],
                      Subject="AWS evening stop", Message=text)
              return lines

  # ---------- The two clocks ----------
  ClockRole:
    Type: AWS::IAM::Role
    Properties:
      AssumeRolePolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal: { Service: scheduler.amazonaws.com }
            Action: sts:AssumeRole
            Condition:
              StringEquals: { "aws:SourceAccount": !Ref AWS::AccountId }
      Policies:
        - PolicyName: start-functions
          PolicyDocument:
            Version: "2012-10-17"
            Statement:
              - Effect: Allow
                Action: lambda:InvokeFunction
                Resource: [!GetAtt Report.Arn, !GetAtt Stop.Arn]

  MorningClock:
    Type: AWS::Scheduler::Schedule
    Properties:
      ScheduleExpression: !Ref ReportTime
      ScheduleExpressionTimezone: !Ref TimeZone
      FlexibleTimeWindow: { Mode: "OFF" }
      Target: { Arn: !GetAtt Report.Arn, RoleArn: !GetAtt ClockRole.Arn }

  EveningClock:
    Type: AWS::Scheduler::Schedule
    Properties:
      ScheduleExpression: !Ref StopTime
      ScheduleExpressionTimezone: !Ref TimeZone
      FlexibleTimeWindow: { Mode: "OFF" }
      Target: { Arn: !GetAtt Stop.Arn, RoleArn: !GetAtt ClockRole.Arn }

Outputs:
  ReportFunction: { Value: !Ref Report }
  StopFunction: { Value: !Ref Stop }
```

## Step 2: create it

Use your own email, limit and time zone:

```bash
aws cloudformation deploy --template-file guard.yaml --stack-name cost-guard \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides Email=you@example.com MonthlyLimit=20 TimeZone=Asia/Kolkata
```

> [!key] Confirm the email
> You get an email with the title "AWS Notification - Subscription Confirmation". Click **Confirm subscription**. Without this, you never get a message.

## Step 3: test the report

Do not wait until tomorrow:

```bash
aws lambda invoke --function-name $(aws cloudformation describe-stacks \
  --stack-name cost-guard --output text \
  --query "Stacks[0].Outputs[?OutputKey=='ReportFunction'].OutputValue") answer.json
cat answer.json
```

You get an email like this:

```output
Yesterday (2026-12-21): $1.84  (can still grow, data is late)
This month so far: $31.20 of $20.00
At this speed: about $44.57 per month

Top services yesterday:
  $    1.08  EC2 - Other
  $    0.61  Amazon Relational Database Service
  $    0.15  Amazon Virtual Private Cloud
```

If you see an error that Cost Explorer is not enabled, open **Cost Explorer** in the console once and try again tomorrow.

## Step 4: choose what sleeps at night

Add the tag to a **test** server:

```bash
aws ec2 create-tags --resources i-0abc1234 --tags Key=auto-stop,Value=true
aws rds add-tags-to-resource \
  --resource-name arn:aws:rds:us-east-1:111122223333:db:test-db \
  --tags Key=auto-stop,Value=true
```

Test it now (this really stops them):

```bash
aws lambda invoke --function-name $(aws cloudformation describe-stacks \
  --stack-name cost-guard --output text \
  --query "Stacks[0].Outputs[?OutputKey=='StopFunction'].OutputValue") \
  --cli-read-timeout 310 stopped.json
cat stopped.json
```

In the morning, people start their server when they need it. If nobody does, it stays off. **This finds forgotten servers by itself.**

## Is it safe?

Yes, because of two locks:

1. The **code** looks only for the tag `auto-stop = true`.
2. The **IAM role** has a condition. Even with a bug in the code, AWS refuses to stop anything without the tag.

> [!warning] Things to know
> - Never tag a production server.
> - A server in an Auto Scaling group will be **replaced** when it stops. For those, use a scheduled action that sets the size to 0.
> - Aurora is not included. Use its own pause function.
> - RDS starts a stopped database after 7 days. The robot stops it again in the evening.
> - Disks still cost money when a server is stopped.

## What does it cost?

| Part | Per month |
|---|---|
| Cost Explorer, 30 requests | $0.30 |
| Lambda, Scheduler, budget, emails | $0.00 (inside the free amounts) |
| **Total** | **about $0.30** |

One `t3.medium` test server costs $30.37 a month. With 217 hours a month, it costs $9.03. **The robot pays for itself on the first day.**

## Ideas to make it better

- Send the message to **Slack or Teams** with Amazon Q Developer in chat applications.
- Add a list of unused disks and IPs from the [waste script](#/ch/surprise-bills).
- Add the tag `delete-after`, and send a message when the date has passed.
- In an organization, put it in the management account. Then the report shows all accounts.

## Clean up

If you do not want it any more:

```bash
aws cloudformation delete-stack --stack-name cost-guard
```

> [!exercise] Make the robot better
> 1. Let it also stop RDS databases with the tag `auto-stop=true`.
> 2. Send the report to Slack or Telegram instead of an email.
> 3. Add a list of disks in the state `available`, with their price.
> 4. What could go wrong if somebody gives a production server the wrong tag? How do you protect it?
>
> **Answers:** 1. `rds.stop_db_instance`, and the permission `rds:StopDBInstance` with the same condition on the tag. Remember: after 7 days, it starts again. 2. A webhook address. Keep it as a secret in Parameter Store. 3. `describe_volumes` with the filter `status=available`. Size × $0.08. 4. Production should be in another account, where the robot does not live. Or add a second condition: never touch things with `env=prod`. In IAM, a **Deny** is stronger than every mistake in the code.

## Summary

- One small stack gives you a budget, a daily cost email and an evening stop.
- The IAM condition protects everything without the tag.
- It costs about 30 cents, and it can save you hundreds of dollars.

```quiz
Q: What stops the robot from switching off a production server?
A: The code looks only for the tag, and the IAM role allows a stop only with the tag.
Q: Why is there no email after you create the stack?
A: You must first click Confirm subscription in the first email.
Q: Why does the report say "can still grow"?
A: Billing data is late, so yesterday's cost may not be complete yet.
```
