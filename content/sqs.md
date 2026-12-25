# SQS: Queues

At a busy restaurant, the waiter does not stand in the kitchen until your food is ready. The waiter puts your order on a list and serves the next table. The cook takes orders from the list, one at a time.

**SQS** (Simple Queue Service) is that list. One part of your app puts **messages** in, and another part takes them out.

## Why use a queue?

```arch
title: The queue is a waiting line for work
size: 6.2x3
node: w "Web app|answers fast" 0,0.8 container:blue
node: q "SQS queue|orders wait here" 2.1,0.8 sqs
node: a "Worker 1" 4.6,0 lambda
node: b "Worker 2" 4.6,1.6 lambda
edge: w > q "order"
edge: q > a tl
edge: q > b bl
step: w > q | The web app puts the order into the queue, and says "Thank you!" at once. This takes 10 ms.
step: q > a | A worker takes an order, does the slow work, and deletes the message.
step: q > b | More orders? Start more workers. All workers stop? Nothing is lost, the orders wait.
```

| Problem | How a queue helps |
|---|---|
| 1,000 orders arrive in one minute | They wait safely. Workers do them at their own speed. |
| The worker is broken for 10 minutes | Nothing is lost. The messages wait. |
| The user waits too long | Answer "Thank you" at once, and do the slow work later. |

> [!jargon] Decoupling
> Two parts that do not depend directly on each other are **decoupled**. If one breaks, the other continues.

## The life of a message

1. A **producer** sends a message.
2. A **consumer** receives it. The message becomes **invisible** to others for a short time.
3. The consumer does the work.
4. The consumer **deletes** the message.

If the consumer crashes before step 4, the message becomes visible again and another worker takes it. So nothing is lost.

> [!jargon] Visibility timeout
> The time a message stays hidden after someone takes it. The default is 30 seconds. It must be **longer than your work takes**. If not, two workers do the same job.

## Hands-on

```screen
path: Amazon SQS > Queues > Create queue
title: Create a queue
radio: *Standard {1} | FIFO {2}
input: Name = orders
panel: Configuration
input: Visibility timeout = 180 seconds {3}
input: Message retention period = 14 days {4}
input: Delivery delay = 0 seconds
input: Receive message wait time = 20 seconds {5}
panel: Encryption
radio: *Enabled | Disabled
panel: Access policy
radio: *Basic {6} | Advanced
panel: Dead-letter queue - optional
radio: Disabled | *Enabled {7}
input: Maximum receives = 5
buttons: Cancel | !Create queue
---
1. **Standard.** Very fast. A message can come two times, or in another order. Right for most work.
2. **FIFO.** In exact order. You cannot change the type later.
3. [!] **Visibility timeout.** How long a message is hidden while somebody works on it. It must be longer than your work. With Lambda: 6 times the timeout of the function.
4. **Retention.** How long a message waits. After this it is deleted. The normal value is only 4 days.
5. [$] **Wait time.** `20` means long polling: the worker waits for a message in place of asking all the time. Fewer requests, less money.
6. **Access policy.** Who may send and receive. For S3 or SNS, you need **Advanced**.
7. [+] **Dead-letter queue.** After 5 tries, a broken message moves there. Always turn it on.
```

With commands:

```bash
QUEUE=$(aws sqs create-queue --queue-name orders \
  --query QueueUrl --output text)

aws sqs send-message --queue-url $QUEUE --message-body '{"orderId": 42}'

aws sqs receive-message --queue-url $QUEUE --wait-time-seconds 10
```

`--wait-time-seconds 10` is **long polling**. SQS waits up to 10 seconds for a message. This makes fewer empty requests, so it costs less.

After the work, delete the message with the `ReceiptHandle` from the answer:

```bash
aws sqs delete-message --queue-url $QUEUE --receipt-handle "AQEB...example"
```

## SQS and Lambda

This is the easiest worker. Lambda reads the queue for you and deletes messages when your function succeeds.

```python file=worker.py
import json

def process(order):
    print("Processing order", order["orderId"])

def lambda_handler(event, context):
    failed = []
    for record in event["Records"]:
        try:
            process(json.loads(record["body"]))
        except Exception as error:
            print("Failed:", record["messageId"], error)
            failed.append({"itemIdentifier": record["messageId"]})
    # Only the failed messages go back to the queue
    return {"batchItemFailures": failed}
```

```bash
aws lambda create-event-source-mapping \
  --function-name order-worker \
  --event-source-arn arn:aws:sqs:us-east-1:111122223333:orders \
  --batch-size 10 \
  --function-response-types ReportBatchItemFailures
```

## The dead-letter queue

Some messages can never work, for example broken data. Without a plan, they come back again and again. A **dead-letter queue** (DLQ) collects messages that failed several times, so you can look at them later.

```bash
aws sqs create-queue --queue-name orders-failed

aws sqs set-queue-attributes --queue-url $QUEUE --attributes '{
  "RedrivePolicy": "{\"deadLetterTargetArn\":\"arn:aws:sqs:us-east-1:111122223333:orders-failed\",\"maxReceiveCount\":\"5\"}"
}'
```

After 5 failed tries, the message moves to `orders-failed`. Set an alarm on that queue: if it has any message, someone should look.

## Standard or FIFO?

| | **Standard** | **FIFO** |
|---|---|---|
| Order | Mostly in order, not promised | Exactly in order (inside a group) |
| Duplicates | Possible, rarely | Removed for 5 minutes |
| Price per million | $0.40 | $0.50 |
| Use | Most work | Payments, stock counts |

> [!key] Write workers that can run twice
> With a standard queue, a message can sometimes arrive two times. Before you charge a customer, check: "Did I already do order 42?" Code that is safe to run twice is called **idempotent**.

## What does it cost?

> [!cost]
> The first **1 million requests** each month are free. After that, $0.40 per million for a standard queue. Each send, receive and delete is one request, so one message needs about three. Send up to 10 messages in one request to pay less.

## Clean up

```bash
aws sqs delete-queue --queue-url $QUEUE
```

> [!exercise] What goes wrong here?
> 1. A job takes 2 minutes. Customers get the same email three times. The visibility timeout is 30 seconds.
> 2. A message with broken JSON comes back again and again, all night.
> 3. Payments must be done in the right order for each customer.
> 4. The queue has 90,000 messages, and it grows. Your workers are at 100% CPU. And on another day: they are at 3%.
>
> **Answers:** 1. The message becomes visible again while the first worker is still busy. Set the timeout longer than the longest job, and make the worker safe to run twice. 2. A dead-letter queue is missing. After 3 to 5 tries, the message should go there, with an alarm. 3. A FIFO queue, with the customer number as the *message group ID*. 4. At 100%, add workers. At 3%, the workers wait for something, for example a slow payment company. More workers would make it worse.

## Summary

- A queue keeps work safe until someone can do it.
- A message is hidden while it is processed, and deleted after success.
- Always add a dead-letter queue and an alarm on it.
- Write workers that are safe to run twice.

```quiz
Q: A worker crashes in the middle of a job. Is the message lost?
A: No. After the visibility timeout, the message appears again for another worker.
Q: Your job takes 2 minutes, but the visibility timeout is 30 seconds. What happens?
A: Other workers see the same message and do the job again. Increase the timeout.
Q: What is a dead-letter queue?
A: A place for messages that failed many times, so you can check them later.
```
