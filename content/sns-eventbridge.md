# SNS and EventBridge

SQS sends one message to **one** worker. But sometimes one thing happens and **many** systems want to know. A new order arrives. The warehouse, the email system and the reports all need the news.

Two services do this: **SNS** and **EventBridge**.

## SNS: shout to everyone

**SNS** (Simple Notification Service) has a **topic**. You publish one message to the topic, and every **subscriber** gets a copy.

```arch
title: One message, many readers
size: 6.2x4
node: a "Order service" 0,1.2 container:blue
node: t "SNS topic|copies it" 2,1.2 sns
node: q1 "Queue|warehouse" 4.3,0 sqs
node: q2 "Queue|reports" 4.3,1.2 sqs
node: e "Email|to the manager" 4.3,2.4 mail:purple
edge: a > t "OrderPlaced"
edge: t > q1
edge: t > q2
edge: t > e
step: a > t | The order service says **one time**: "There is a new order." It does not know who listens.
step: t > q1 | Everybody who subscribed gets their own copy.
step: t > q2 | A queue between SNS and the worker keeps the copy safe.
step: t > e | Tomorrow you add a fourth reader. The order service does not change.
```

Subscribers can be SQS queues, Lambda functions, email, SMS, phone notifications or web addresses.

```bash
TOPIC=$(aws sns create-topic --name new-orders --query TopicArn --output text)

aws sns subscribe --topic-arn $TOPIC \
  --protocol email --notification-endpoint you@example.com

# Open your email and confirm first, then:
aws sns publish --topic-arn $TOPIC \
  --subject "New order" --message "Order 42 arrived"
```

> [!key] SNS plus SQS is called fan-out
> Do not connect SNS directly to important workers. Put a **queue** between them. If a worker is down, its copy waits in the queue.

## EventBridge: a smart post office

**EventBridge** also receives events, but it reads them and decides where each one goes. You write **rules**.

AWS services send events to it by themselves: "A server stopped", "A file was uploaded", "Someone logged in as root".

```json file=pattern.json
{
  "source": ["aws.ec2"],
  "detail-type": ["EC2 Instance State-change Notification"],
  "detail": { "state": ["running"] }
}
```

```bash
aws events put-rule --name server-started --event-pattern file://pattern.json
aws events put-targets --rule server-started --targets "Id=1,Arn=$TOPIC"
```

Now you get an email each time a server starts. The topic also needs a policy that lets `events.amazonaws.com` publish to it. The console adds this policy for you when you choose the topic there.

You can also send your own events:

```bash
aws events put-events --entries '[{
  "Source": "my.shop",
  "DetailType": "OrderPlaced",
  "Detail": "{\"orderId\": 42, \"total\": 990}"
}]'
```

## EventBridge Scheduler: a clock

Run something at a time you choose. For example, stop test servers each evening:

```bash
aws scheduler create-schedule --name stop-test-server \
  --schedule-expression "cron(0 19 ? * MON-FRI *)" \
  --schedule-expression-timezone "Asia/Kolkata" \
  --flexible-time-window Mode=OFF \
  --target '{
    "Arn": "arn:aws:scheduler:::aws-sdk:ec2:stopInstances",
    "RoleArn": "arn:aws:iam::111122223333:role/scheduler-stop-ec2",
    "Input": "{\"InstanceIds\": [\"i-0abc1234\"]}"
  }'
```

No Lambda is needed. The first **14 million** scheduled runs each month are free, so this costs $0.

> [!jargon] Cron
> **Cron** is a short way to write a time. `cron(0 19 ? * MON-FRI *)` means minute 0, hour 19, Monday to Friday.

## Which one should I use?

| You want | Use |
|---|---|
| One job done by one worker | **SQS** |
| The same message to many receivers, very fast | **SNS** |
| Email or SMS alerts | **SNS** |
| Rules like "only orders above 1,000" | **EventBridge** |
| To react to AWS services | **EventBridge** |
| To run something at a time | **EventBridge Scheduler** |

## What does it cost?

> [!cost]
> | Service | Price |
> |---|---|
> | SNS publish | First 1 million a month free, then $0.50 per million |
> | SNS to Lambda and SQS | No delivery charge (normal data transfer rules apply) |
> | SNS email | First 1,000 free, then $2 per 100,000 |
> | SNS SMS | Different for each country, and it can be expensive |
> | EventBridge, events from AWS services | Free |
> | EventBridge, your own events | $1.00 per million |
> | Scheduler | First 14 million a month free |

> [!mistake] SMS in a loop
> SMS is the only expensive item here. A bug that sends SMS again and again can cost a lot in one hour. SNS has a monthly SMS spending limit. Keep it low.

## Clean up

```bash
aws sns delete-topic --topic-arn $TOPIC
aws events remove-targets --rule server-started --ids 1
aws events delete-rule --name server-started
aws scheduler delete-schedule --name stop-test-server
```

> [!exercise] SQS, SNS, EventBridge or Scheduler?
> 1. After an order, the store, the emails and the statistics must all know.
> 2. Make a report every Monday at 7:00.
> 3. Send a message to Slack when somebody opens port 22 to the world.
> 4. The email system is broken for one hour. No message should be lost.
>
> **Answers:** 1. One event to SNS or EventBridge, and one queue for each of the three. 2. EventBridge Scheduler. Set the time zone, or the report comes at another hour in summer. 3. EventBridge with a rule on the CloudTrail event `AuthorizeSecurityGroupIngress`. 4. A queue between SNS and the email system. SNS alone tries only for a limited time.

## Summary

- SNS sends one message to many receivers.
- EventBridge reads events and sends them by rules.
- Put a queue in front of each important worker.
- Use the Scheduler for anything that runs on a clock.

```quiz
Q: One new order must reach three systems. What do you use?
A: An SNS topic with three SQS queues, which is called fan-out. EventBridge also works.
Q: You want an email each time someone starts a server. What do you use?
A: An EventBridge rule for EC2 state changes, with an SNS topic as the target.
Q: How do you stop a test server every evening without a Lambda function?
A: EventBridge Scheduler can call the EC2 stop action directly.
```
