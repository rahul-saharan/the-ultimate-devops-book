# DynamoDB: Fast NoSQL

**DynamoDB** is a serverless NoSQL database. You create a table and use it. There is no server, no size to choose and no updates to install. It answers in a few milliseconds, with ten users or ten million.

## Tables, items and keys

| Word | Meaning | In Excel |
|---|---|---|
| **Table** | All the data of one kind | A sheet |
| **Item** | One record, up to 400 KB | A row |
| **Attribute** | One piece of data | A cell |
| **Primary key** | How to find an item | The row label |

The key can have one part or two:

- **Partition key** only: `userId`. One item per user.
- **Partition key + sort key**: `userId` + `createdAt`. Many items per user, in order.

```mermaid
flowchart LR
    subgraph T[Table: Notes]
        direction TB
        A["userId = asha (partition key)"]:::hl
        A --> A1["2026-12-01 : Buy milk"]
        A --> A2["2026-12-05 : Call bank"]
        B["userId = ravi (partition key)"]:::hl
        B --> B1["2026-12-02 : Pay rent"]
    end
```

Now "all notes of Asha, newest first" is one fast request.

> [!key] Think about questions first
> In SQL you design tables first and ask questions later. In DynamoDB, **write down your questions first**, then choose the keys that answer them.

## Hands-on

```screen
path: DynamoDB > Tables > Create table
title: Create a table
panel: Table details
input: Table name = notes {1}
input: Partition key = user_id: String {2}
input: Sort key - optional = created: String {3}
panel: Table settings
radio: *Default settings | Customize settings {4}
info: Capacity mode = On-demand {5}
info: Encryption key = Owned by Amazon DynamoDB
info: Deletion protection = Off {6}
buttons: Cancel | !Create table {7}
---
1. **Table name.** Used in your code and in the policies.
2. [!] **Partition key.** The most important decision. You **cannot change** it later. Choose what you search for: a user ID, an order ID.
3. **Sort key.** Puts the items of one user in order, for example by time. Without it, each partition key can exist only once.
4. **Customize settings.** For indexes, reserved capacity and your own encryption key.
5. [$] **On-demand.** You pay for each read and write, and nothing when nobody comes. Right for almost everybody at the start.
6. [+] **Deletion protection.** Turn it on for real data.
7. **Create table.** Ready in some seconds. An empty table costs nothing.
```

With commands:

```bash
aws dynamodb create-table --table-name Notes \
  --attribute-definitions \
    AttributeName=userId,AttributeType=S \
    AttributeName=createdAt,AttributeType=S \
  --key-schema \
    AttributeName=userId,KeyType=HASH \
    AttributeName=createdAt,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST

aws dynamodb wait table-exists --table-name Notes

aws dynamodb put-item --table-name Notes --item '{
  "userId":    {"S": "asha"},
  "createdAt": {"S": "2026-12-05T09:00:00Z"},
  "text":      {"S": "Call bank"}
}'

aws dynamodb query --table-name Notes \
  --key-condition-expression "userId = :u" \
  --expression-attribute-values '{":u": {"S": "asha"}}' \
  --no-scan-index-forward
```

`HASH` means partition key, `RANGE` means sort key, and `S` means string (text).

In Python it is shorter:

```python file=notes.py
import boto3
from boto3.dynamodb.conditions import Key

table = boto3.resource("dynamodb").Table("Notes")

table.put_item(Item={
    "userId": "asha",
    "createdAt": "2026-12-06T10:00:00Z",
    "text": "Learn DynamoDB",
})

answer = table.query(KeyConditionExpression=Key("userId").eq("asha"))
for note in answer["Items"]:
    print(note["createdAt"], note["text"])
```

## Query or Scan?

| | **Query** | **Scan** |
|---|---|---|
| What it does | Goes straight to one partition key | Reads the **whole table** |
| Cost | Small | Every item, every time |
| Use | Always, if you can | Small tables, or one-time jobs |

> [!mistake] Using Scan with a filter
> A filter runs **after** the reading. If you scan 1 million items to find 5, you pay for 1 million. Change the keys or add an index.

## Indexes: another way to look

Your key is `userId`, but you also need "find notes by tag". Create a **global secondary index** (GSI) with `tag` as its key. DynamoDB keeps a second copy, ordered in the other way.

Each index costs storage and writes, like one more table. Add only the ones you use.

## On-demand or provisioned?

| | **On-demand** | **Provisioned** |
|---|---|---|
| You pay for | Each request | Capacity per hour, used or not |
| Good for | New apps, changing traffic, quiet apps | Steady, known traffic |
| Work for you | None | Set the numbers and auto scaling |

Start with on-demand. Look at provisioned only when your bill is large and steady.

## What does it cost?

On-demand, Virginia:

| Item | Price |
|---|---|
| Write (up to 1 KB each) | **$0.625** per million |
| Read (up to 4 KB each) | **$0.125** per million. The default read type costs half of this. |
| Storage | $0.25 per GB-month. First 25 GB free. |

> [!jargon] Two kinds of read
> **Strongly consistent** always gives the newest data. **Eventually consistent** (the default) may be a moment old and costs **half**. For most screens, the default is fine.

> [!cost] How to pay less
> - Keep items small. A 1.1 KB write is charged as 2 KB.
> - Put big files in S3 and save only the link.
> - Use **TTL** to delete old items by themselves. This is free.
> - For data you rarely open, use the **Standard-IA** table class. Storage costs $0.10 instead of $0.25, and requests cost a little more.

```bash
aws dynamodb update-time-to-live --table-name Notes \
  --time-to-live-specification "Enabled=true, AttributeName=expiresAt"
```

`expiresAt` must be a number: seconds since 1970. DynamoDB deletes the item some time after that moment, often within a few days.

## Turn on backups

```bash
aws dynamodb update-continuous-backups --table-name Notes \
  --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true
```

You can then go back to any second of the last 35 days. It costs extra per GB, and it is worth it for real data.

## Clean up

```bash
aws dynamodb delete-table --table-name Notes
```

> [!exercise] Design the keys
> An app for a pizza service. The questions are: "Show all orders of a customer, newest first" and "Show one order".
>
> 1. What are the partition key and the sort key?
> 2. A new question comes: "Show all open orders." How do you answer it without a Scan?
> 3. All orders of one day have the partition key `2026-12-24`. Why is this a problem at Christmas?
> 4. An old cart should disappear after 7 days, without a program.
>
> **Answers:** 1. Partition key `customer`, sort key with date and order number, for example `2026-12-24T18:03#4711`. A Query with *ScanIndexForward=false* gives the newest first. 2. A global index on an attribute `open`, which exists only for open orders. Remove the attribute when the order is done, and it leaves the index. 3. All writes hit one partition, and it has a limit (1,000 writes a second). This is a *hot partition*. 4. TTL. It costs nothing.

## Summary

- DynamoDB is serverless and very fast when you know the key.
- Write your questions first, then choose the keys.
- Use Query, and avoid Scan.
- On-demand is the best start. An idle table costs almost nothing.

```quiz
Q: What is the difference between a partition key and a sort key?
A: The partition key groups items together. The sort key orders the items inside that group.
Q: Why is a Scan expensive?
A: It reads every item in the table, and you pay for every item it reads.
Q: A user's cart should disappear after 7 days. What do you use?
A: TTL, with an attribute that holds the expiry time.
```
