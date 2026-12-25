# Queues Without AWS: RabbitMQ and Kafka

[SQS](#/ch/sqs) and [SNS](#/ch/sns-eventbridge) are good, but they exist only in AWS. Many companies use **RabbitMQ** or **Apache Kafka**, on their own servers or as a service, and both names are in many job ads. In this chapter you start both on your computer, kill a worker in the middle of its job, and see why the two tools are very different things.

## Two ideas, not one

```arch
title: A queue forgets. A log remembers.
size: 6.2x4.2
node: a "Shop|new order" 0.1,0.5 server:orange
node: q "RabbitMQ|a queue of jobs" 2.3,0.5 queue:green
node: w1 "Worker 1|takes job 1" 4.6,0 gear:teal
node: w2 "Worker 2|takes job 2" 4.6,1 gear:teal
node: b "Shop|new order" 0.1,2.7 server:orange
node: k "Kafka|a list, 7 days" 2.3,2.7 book:purple
node: r1 "Emails|reads everything" 4.6,2.2 mail:blue
node: r2 "Reports|reads everything" 4.6,3.2 chart:blue
edge: a > q
edge: q > w1 rl
edge: q > w2 rl
edge: b > k
edge: k > r1 rl
edge: k > r2 rl
step: a > q | **A queue** holds jobs: "send this email". Each job is for **one** worker.
step: q > w1 | When the worker is done, the job is deleted. More workers means faster work.
step: b > k | **A log** holds facts: "order 7 was paid". They stay for days, in the order in which they came.
step: k > r1 | Each reader has its own bookmark and reads **everything**.
step: k > r2 | A new reader can start tomorrow, and read from the beginning. Nothing was deleted.
```

| | RabbitMQ | Kafka |
|---|---|---|
| It is | A post office | A diary that everybody can read |
| After reading | The message is gone | It stays, for example 7 days |
| Good for | Jobs: emails, photos, payments | Streams of events, many readers, very much data |
| Speed | Tens of thousands per second | Millions per second |
| To run it | Easy to medium | More work |
| In AWS | SQS, Amazon MQ | Kinesis, Amazon MSK |

> [!key] Simple rule
> "Somebody should **do** something, one time": a queue. "Something **happened**, and several systems want to know, maybe also later": a log.

## RabbitMQ: a queue of jobs

```bash
docker run -d --name mq -p 127.0.0.1:5673:5672 -p 127.0.0.1:15673:15672 \
  rabbitmq:4-management
python3 -m venv .venv && source .venv/bin/activate
pip install pika
```

(The outside port is 5673, in case you already have a RabbitMQ on 5672.)

This program puts ten jobs into the queue:

```python file=send.py
"""Put ten jobs into the queue."""
import json

import pika

with pika.Connection(pika.ConnectionParameters("localhost", 5673)) as connection:
    channel = connection.channel()
    channel.queue_declare("emails.failed", durable=True, arguments={"x-queue-type": "quorum"})
    channel.queue_declare("emails", durable=True, arguments={
        "x-queue-type": "quorum",
        "x-delivery-limit": 3,                           # after three more tries ...
        "x-dead-letter-exchange": "",
        "x-dead-letter-routing-key": "emails.failed",    # ... put it here
    })
    for order in range(1, 11):
        channel.basic_publish(exchange="", routing_key="emails", body=json.dumps({"order": order}))
print("10 jobs sent")
```

And this one does the work. Order 7 is sick on purpose:

```python file=worker.py
"""Take one job after the other. Order 7 always fails."""
import json
import sys
import threading
import time

import pika

name = sys.argv[1]


def work(channel, method, properties, body):
    order = json.loads(body)["order"]
    if order == 7:
        print(name, "cannot send the email for order 7", flush=True)
        channel.basic_reject(method.delivery_tag, requeue=True)
        return
    time.sleep(0.5)
    print(name, "sent the email for order", order, flush=True)
    channel.basic_ack(method.delivery_tag)       # only now the job is deleted


with pika.Connection(pika.ConnectionParameters("localhost", 5673)) as connection:
    channel = connection.channel()
    channel.basic_qos(prefetch_count=1)          # only one job at a time
    channel.basic_consume("emails", work)
    print(name, "waits for jobs", flush=True)
    threading.Event().wait()                     # until Ctrl+C
```

Start two workers in two terminals, and send the jobs in a third:

```bash
python worker.py A
python worker.py B
python send.py
```

```output
A sent the email for order 2
B sent the email for order 1
...
B cannot send the email for order 7
B cannot send the email for order 7
B cannot send the email for order 7
B cannot send the email for order 7
A sent the email for order 8
```

The two workers share the jobs. Order 7 is tried four times and then moved to the queue `emails.failed`. All others arrive.

### Kill a worker

Send ten new jobs, and stop worker A hard while it works (`kill -9`, or close the terminal). In my test, A had finished orders 1 and 2 and was working on order 3. Worker B then did order 3 again. **Nothing was lost.**

The reason is one line: `basic_ack` comes **after** the work. The queue deletes a job only when somebody says "done". If the connection breaks before that, the job goes back.

> [!warning] "At least once" means: sometimes two times
> If a worker dies after the email was sent, but before the `ack`, the email is sent again. All queues work like this. So your worker must be able to do a job twice without damage, for example by checking "was order 3 already sent?". This is called **idempotent**.

> [!mistake] A job that runs in circles for ever
> Many old examples use `basic_nack(requeue=True)` for an error. Since RabbitMQ 4.3, this does **not** count for the limit. When I tried it, one sick job went around thousands of times in six seconds. Use `basic_reject`, set a limit, and have a queue for failed jobs. And put an alarm on this queue. A queue of failed jobs that nobody reads is a trash can.

### The web page

Open `http://localhost:15673`, with the user `guest` and the password `guest`.

```screen
cloud: plain
path: RabbitMQ > Queues and Streams > emails
title: One queue in the RabbitMQ page
menu: Overview | Connections | Channels | Exchanges | *Queues and Streams | Admin
bar: Queue emails || Get messages {4} | -Purge {5}
tiles: Ready: 4 {1} | Unacked: 2 {2} | Consumers: 2 {3}
bars: 1,2,5,9,8,6,4 | Messages in the queue
table: Feature | Value
row: Type | quorum
row: Delivery limit | 3
row: Dead letter | emails.failed
---
1. **Ready.** Jobs that wait. If this number goes up and up, you need more workers, or the workers are broken.
2. **Unacked.** Jobs that somebody works on now.
3. [!] **Consumers.** How many workers are connected. **0** is an alarm.
4. **Get messages.** Look at a message without a worker. Choose *Nack message requeue true*, so that it stays in the queue.
5. [!] **Purge.** Deletes all waiting jobs. Nobody asks a second time.
```

A **quorum** queue keeps copies on several servers. Use this type for everything that must not be lost.

## Kafka: a log of events

```bash
docker rm -f mq
docker run -d --name kafka apache/kafka:4.4.0
docker exec -it kafka bash
cd /opt/kafka/bin
```

A **topic** is one log. It is cut into **partitions**, so that several servers and readers can share the work:

```bash
./kafka-topics.sh --bootstrap-server localhost:9092 --create --topic orders --partitions 3

printf '%s\n' rina:order-1 omar:order-2 rina:order-3 lena:order-4 omar:order-5 rina:order-6 |
  ./kafka-console-producer.sh --bootstrap-server localhost:9092 --topic orders \
  --reader-property parse.key=true --reader-property key.separator=:

./kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic orders \
  --group emails --from-beginning --timeout-ms 5000 \
  --formatter-property print.key=true --formatter-property print.partition=true
```

```output
Partition:2  rina  order-1
Partition:2  rina  order-3
Partition:2  lena  order-4
Partition:2  rina  order-6
Partition:1  omar  order-2
Partition:1  omar  order-5
```

Look at the partition number. Each event has a **key**, here the name of the customer. The same key goes always into the same partition. And **inside one partition, the order is safe**. So Rina's events come in the right order. Between two customers, the order is not promised, and it does not matter.

### The bookmark and the lag

```bash
./kafka-consumer-groups.sh --bootstrap-server localhost:9092 --describe --group emails
```

```output
GROUP    TOPIC    PARTITION  CURRENT-OFFSET  LOG-END-OFFSET  LAG
emails   orders   0          0               0               0
emails   orders   1          2               2               0
emails   orders   2          4               5               1
```

- **Offset** is the bookmark: up to here, the group `emails` has read.
- **Lag** is the difference to the end. Here, one event is not read yet. **This is the most important number in Kafka.** If it grows, the readers are too slow or dead.

Start the same consumer with another group, `--group reports`, and it gets **all** events from the beginning. The first group does not notice.

And if there was a bug in the email program? Repair it, move the bookmark back, and read again:

```bash
./kafka-consumer-groups.sh --bootstrap-server localhost:9092 --group emails \
  --topic orders --reset-offsets --to-earliest --execute
```

With a queue, this is not possible. The messages would be gone.

> [!jargon] Words around Kafka
> **Broker**: one Kafka server. **Producer** writes, **consumer** reads. **Kafka Connect** copies data between Kafka and databases without code. **Schema Registry** keeps the allowed form of the events. **Debezium** reads the changes of a database and makes events from them. **ZooKeeper** was needed in old versions. Since version 4, it is gone.

### Three things to decide

| Question | Start with |
|---|---|
| How many partitions? | 6 to 12. A group can have as many working readers as partitions, not more. Adding some later is possible, but it changes which key goes where. |
| How long to keep? | 7 days (`retention.ms`). Longer needs more disk. |
| How many copies? | 3 copies (`replication-factor`), and `min.insync.replicas=2` |

## What must you watch?

| | RabbitMQ | Kafka |
|---|---|---|
| Work is late | Ready messages, age of the oldest | Consumer **lag** |
| Something is sick | Messages in the queue of failed jobs | Under-replicated partitions |
| Danger for the server | Memory and disk alarm: it then stops all senders | Disk full: the server stops |
| Nobody works | Consumers = 0 | Group has no active members |

## Do you need one of them?

> [!cost] Start with the small thing
> - **SQS**: 1 million messages a month cost about $0.40, and the first million is free. Nobody gets up at night.
> - **A table in PostgreSQL** with `SELECT … FOR UPDATE SKIP LOCKED` is a good queue for some hundred jobs a minute. You have the database already.
> - **RabbitMQ** on your own: a small server. As Amazon MQ with three nodes: a few hundred dollars a month.
> - **Kafka** on your own: three servers with fast disks, and a person who knows it. As a service: from about one hundred dollars a month to very much.
>
> Take Kafka when several teams need the same events, or when you must read them again. Not because a famous company uses it.

> [!exercise] Queue or log?
> 1. Make small pictures from uploaded photos.
> 2. Five systems want to know when a customer moves to a new address. A sixth one comes next year and needs the old changes too.
> 3. The lag of a group is 2 million and goes up. The topic has 4 partitions, and you have 4 readers. You start 4 more, and nothing changes. Why?
> 4. The number of ready jobs in RabbitMQ is zero, but customers get no emails. Where do you look?
>
> **Answers:** 1. A queue. Each photo is one job for one worker. 2. A log, with a long time to keep, or with *compaction*, which keeps the newest event for each key. 3. One partition is read by only one member of a group. With 4 partitions, readers 5 to 8 have nothing to do. Make each reader faster, or add partitions. 4. In `emails.failed`, then at the number of consumers and their logs, and then at the sender: do new jobs arrive at all?

## Clean up

```bash
docker rm -f mq kafka
```

## Summary

- A queue gives each job to one worker and deletes it. A log keeps events for many readers.
- `ack` after the work, never before. Then a dead worker loses nothing.
- Jobs can come twice. Failed jobs need a limit, a separate queue and an alarm.
- In Kafka, the key decides the partition, and only inside a partition is the order safe. Watch the lag.

```quiz
Q: A worker dies in the middle of a job. Why is the job not lost?
A: The queue deletes it only after the ack. Without an ack, the job goes back and another worker takes it.
Q: What is consumer lag?
A: How many events a group has not read yet. If it grows, the readers are too slow or broken.
Q: How do you make sure that all events of one customer are read in the right order in Kafka?
A: Use the customer number as the key. Then all of them go into the same partition.
```
