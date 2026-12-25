# System Design: Draw a System in 45 Minutes

"Design a service like YouTube." It sounds impossible. But nobody wants YouTube. They want to see that you can ask, estimate, choose, and find the weak point. This chapter gives you a method and three examples.

## The method

| Minutes | Step | What you do |
|---|---|---|
| 0 to 5 | **Ask** | What must it do? For how many people? What is not needed? |
| 5 to 10 | **Estimate** | Requests for each second, storage, traffic |
| 10 to 20 | **Draw the simple way** | One line from the user to the data |
| 20 to 35 | **Find the weak points** | What breaks first with 10 times more? |
| 35 to 45 | **Check** | Failure, security, cost, monitoring |

> [!key] Start boring
> A load balancer, some containers, one PostgreSQL database and S3 are the right start for 90% of all systems. Then make **one** part better at a time, and say why.

## Estimate with simple numbers

A day has 86,400 seconds. Take **100,000**: then it is easy.

| Per day | Per second (average) | At the busiest time (×5) |
|---|---|---|
| 100,000 | 1 | 5 |
| 1 million | 10 | 50 |
| 10 million | 100 | 500 |
| 100 million | 1,000 | 5,000 |

What can things do, roughly?

| Thing | Roughly |
|---|---|
| One small container | 200 to 1,000 simple requests for each second |
| One normal PostgreSQL server | A few thousand simple queries for each second |
| Redis | 100,000 and more for each second |
| Read from memory / SSD / another continent | 0.0001 ms / 0.1 ms / 150 ms |

These are only rough numbers. Say: "I would test this."

---

## Example 1: a short link service

"Like bit.ly: a long address becomes a short one."

**Ask:** Do links live for ever? Do we count clicks? How many? *Say: 1 million new links a day, 100 million clicks a day.*

**Estimate:** 10 writes and 1,000 reads for each second, 5,000 at the busiest time. Reads are **100 times** more than writes. Storage: 1 million × 500 bytes = 0.5 GB a day, 180 GB a year. Small!

```arch
title: Short links: many reads, few writes
size: 6.2x3
node: u "User|/x7Kp2" 0,0.1 users
node: cf "CloudFront|most answers" 1.7,0.1 cloudfront
node: l "Lambda or|container" 3.4,0.1 lambda
node: d "DynamoDB|code to address" 5.1,0.1 dynamodb
node: k "Kinesis|clicks" 3.4,1.65 kinesis
node: s "S3, Athena|statistics" 5.1,1.65 s3
edge: u > cf
edge: cf > l "not in cache"
edge: l > d "get"
edge: l > k "count" dashed
edge: k > s
step: u > cf | A click on a short link. A popular link is in the cache, and the answer comes in 10 ms.
step: cf > l | Only links that are not in the cache go further.
step: l > d | One key, one value. This is exactly what DynamoDB is good at.
step: l > k | We count **later**. The user does not wait for statistics.
step: k > s | The clicks go to S3 in packs, and Athena counts them.
```

**The interesting question: how to make the code?** 7 characters from 62 letters and numbers give 3,500 billion possibilities. Take a random code, and write it with the condition "only if it does not exist". If it exists, take another. Do not use 1, 2, 3: then everybody can guess all links.

**Weak points:** A cached answer is not counted. Decide: exact statistics, or cheap and fast? You can count from the CloudFront logs. Also: people use such services for bad links. You need a check.

---

## Example 2: a chat

**Ask:** Groups or only two people? How large? Must old messages stay? *Say: 1 million users, 100,000 online at the same time, 50 messages each a day.*

**Estimate:** 50 million messages a day = 500 for each second, 2,500 at the busiest time.

**The problem:** a normal website asks, and the server answers. In a chat, the **server** must speak first. So we need an open connection: **WebSocket**.

```arch
title: Chat: open connections
size: 6.2x3
node: a "Rina" 0,0.1 mobile:blue
node: b "Omar" 0,1.65 mobile:orange
node: w "Connections|API Gateway" 1.8,0.85 apigateway
node: s "Chat service" 3.5,0.85 container
node: d "DynamoDB|messages" 5.1,0.1 dynamodb
node: r "Who is where?|Redis" 5.1,1.65 elasticache
edge: a > w "message" rt
edge: w > s
edge: s > d "save" tl
edge: s > r "where is he?" bl
edge: w > b "send" lr
step: a > w | Rina has an open connection. She sends "Hello".
step: w > s | The chat service gets the message.
step: s > d | **First** save it. Then nothing is lost, also when Omar is offline.
step: s > r | Where is Omar connected? Redis knows.
step: w > b | The message goes to Omar's phone. Is he offline? Then he gets a push message, and reads the rest later.
```

**The key of the table:** chat ID as partition key, and time as sort key. Then "the last 50 messages of this chat" is one fast query.

**Weak points:** A group with 100,000 people: one message becomes 100,000. For such groups, let the phones **fetch** the messages. Order: use the time of the server, not of the phone. Double: each message has an ID from the phone, so a retry is not shown twice.

---

## Example 3: a video platform

**Ask:** Live or uploads? How long? *Say: 1,000 uploads a day, each 1 GB. 1 million views a day, each 200 MB.*

**Estimate:** Storage: 1 TB a day. Traffic: 1 million × 200 MB = **200 TB a day**. This is the point where you say: "The traffic is the problem, and the cost."

```arch
title: Video: work in the back, cache in front
size: 6.2x3
node: c "Creator" 0,0.1 user:purple
node: s "S3|originals" 1.7,0.1 s3
node: q "Queue" 3.3,0.1 sqs
node: m "MediaConvert|4 sizes" 4.95,0.1 gear:orange
node: o "S3|small pieces" 4.95,1.65 s3
node: f "CloudFront|near the viewer" 2.7,1.65 cloudfront
node: v "1 million viewers" 0,1.65 users
edge: c > s "presigned"
edge: s > q
edge: q > m
edge: m > o
edge: f > o "once"
edge: v > f
step: c > s | The creator uploads directly to S3, in parts. The 1 GB do not go through our servers.
step: s > q | An event starts the work. Nobody waits for it.
step: q > m | The video is made in 4 sizes, and cut into pieces of 6 seconds.
step: f > o | CloudFront takes each piece **once** from S3, and gives it to thousands of people.
step: v > f | The player chooses the size: slow internet, small picture. This is why it does not stop.
```

**Cost:** 200 TB a day through CloudFront, with the normal price, would be over $10,000 **each day**. So the first question is a special contract, other CDNs, better compression, and deleting sizes that nobody watches. A candidate who says this number aloud is remembered.

---

## The final check

Go through these six questions before you say "done":

- [ ] **What if one part dies?** Two zones, retries, a queue in between
- [ ] **What if 10 times more people come?** Where does it break first?
- [ ] **Who may see what?** Login, encryption, private subnets
- [ ] **How do I see problems?** Golden signals, one business number
- [ ] **What does it cost?** The three biggest parts
- [ ] **What is simpler?** Can I remove a box?

## Useful building blocks

| Problem | Block |
|---|---|
| Too many reads | Cache (Redis, CloudFront), read copy |
| Too many writes | Queue, split by key, write in packs |
| Slow work | Queue and workers, answer "we are working on it" |
| Large files | S3 with presigned URL, CDN |
| Search in text | OpenSearch |
| Do it exactly once | An ID for each action, and check whether it is done |
| The user waits for news | WebSocket, or ask every 10 seconds (often enough!) |
| Another service is slow | Timeout, retry with growing pause, circuit breaker |

> [!mistake] Kafka, Kubernetes and 12 microservices in minute 3
> For 500 visitors a day? Each box in your drawing must have a reason. "I start with one service, and split it when the teams are larger" is a strong sentence.

> [!exercise] Three to practice
> Take 45 minutes, paper and a timer for each:
> 1. A service that sends 1 million birthday emails, between 8:00 and 9:00 in the user's own time
> 2. A ticket shop: 50,000 people want 1,000 tickets at 10:00
> 3. A "file box" like Dropbox for a small company
>
> **Hints:** 1. Scheduler, queue, and the limit of the email service. 2. A waiting room, and a conditional write, so no seat is sold twice. 3. S3 with versions, presigned URLs, and what happens when two people change the same file?

## Summary

- Ask, estimate, simple drawing, weak points, final check.
- 100,000 seconds in a day makes the math easy.
- Find the **one** real problem: reads, open connections or traffic.
- Say the disadvantages and the cost, without being asked.

```quiz
Q: 10 million requests a day. How many for each second?
A: About 100 on average. Plan for 500 at the busiest time.
Q: Why do large uploads go directly to S3?
A: Your servers do not have to carry the data. A presigned URL gives the right for one upload.
Q: What is the first thing you do in a system design interview?
A: Ask questions: what must it do, for how many people, and what is not needed.
```
