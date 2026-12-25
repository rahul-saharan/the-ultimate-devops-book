# Twelve Ideas Behind Every System

Tools change every year. The ideas below have been the same for 40 years. If you know them, you can read any architecture, on any cloud. This chapter has almost no commands. Take your time, and come back to it.

## 1. Latency and throughput

- **Latency:** how long does **one** request take?
- **Throughput:** how **many** requests can you do each second?

A ship has a terrible latency and a huge throughput. A motorbike is the opposite. Ask which one your users need.

Some numbers to remember. They are rounded, and the size matters, not the digit:

| Action | About |
|---|---|
| Read from memory | 0.0001 ms |
| Read from a fast disk (SSD) | 0.1 ms |
| Ask a server in the same zone | 0.5 ms |
| Ask a server in another zone of the Region | 1 to 2 ms |
| A simple database query | 1 to 5 ms |
| Europe to the USA and back | 80 to 100 ms |
| Europe to Australia and back | 250 to 300 ms |

So 50 small database queries in a row are slower than one big one. And no code can repair a server that is on the wrong side of the planet.

## 2. There is always one bottleneck

Water flows as fast as the **narrowest** part of the pipe allows. A system has one narrowest part too. If the database is the limit, ten more web servers do not help. They make it worse, because they ask even more.

**Measure first, then change the narrow part.** Afterwards, another part is the narrowest. That is normal.

## 3. Busy servers are slow servers

This surprises almost everyone. When a server gets busy, waiting time does not grow slowly. It explodes. A simple model from the theory of queues:

| Server is busy | A 100 ms request takes about |
|---|---|
| 50% | 200 ms |
| 80% | 500 ms |
| 90% | 1,000 ms |
| 95% | 2,000 ms |

It is like a supermarket with one cash desk. This is why you scale at about 60 or 70%, and not at 95%.

## 4. Up or out

- **Scale up:** a bigger machine. Easy, but there is a biggest one, and it is a single machine.
- **Scale out:** more machines. No clear limit, but your app must be **stateless**.

A useful formula tells you how much you need. It is called **Little's law**:

> requests at the same time = requests per second × seconds per request

200 requests per second that take 0.3 seconds each: 60 are open at any moment. If one copy of your app can do 10 at once, you need 6 copies, plus some reserve.

## 5. No single point of failure

A **single point of failure** is a part that stops everything when it breaks. Two rules of simple math:

- **In a row, it gets worse.** Five parts that each work 99.9% of the time, one behind the other: 0.999 × 0.999 × 0.999 × 0.999 × 0.999 = 99.5%. That is 3.6 hours of outage in a month.
- **Side by side, it gets better.** Two copies that each work 99%: both are broken only 0.01% of the time. So you have 99.99%.

The second rule is only true if they do not break **together**. Two servers in one rack share the same power cable.

## 6. Cache: do not ask twice

A **cache** keeps an answer close to the person who asks. The browser has one, the CDN has one, the app has one, and even the database.

A cache with a **hit rate** of 90% means that only one of ten questions reaches the database. The price: the copy can be **old**. So always ask: how old may this answer be? For a price list, 60 seconds is fine. For the balance of a bank account, zero.

## 7. Queue: do it later

If the user does not need the result now, put the work in a **queue**. Then a rush of orders only makes the line longer, and nothing falls over. A queue changes a hard problem ("we must be fast enough for the worst second of the year") into an easy one ("we must catch up in an hour").

## 8. Loose coupling

Two parts are **tightly coupled** if one cannot work without the other. Every connection is a rope: when one falls, it pulls the other down.

Loosen the ropes:

- Talk through a queue or an event, and not directly.
- If the recommendations are down, show the shop **without** them.
- Never wait forever. Every call needs a **timeout**.

## 9. Try again, but carefully

Networks lose messages. So you **retry**. But there are two traps.

**Trap 1: double work.** You send "pay $50" and get no answer. Did it happen? If you send it again, the customer may pay twice. The solution is **idempotency**: doing it twice has the same effect as once. Send a unique number with the payment, and the other side ignores a number that it already knows.

**Trap 2: the storm.** A service is weak, and 1,000 clients retry at the same moment. Now it is dead. The solution is **backoff with jitter**: wait 1, 2, 4, 8 seconds, plus a random bit.

## 10. Copies do not agree at once

You keep the data in three places, so it is safe. A user changes the name. For a moment, one copy still has the old name.

- **Strong consistency:** you always read the newest value. Slower, and it may refuse to answer when the network is broken.
- **Eventual consistency:** you may read an old value for a short time. Faster, and it nearly always answers.

The **CAP theorem** says it exactly: when the network between the copies is broken, you must choose. Either stop answering, or answer with data that may be old. A bank transfer stops. A counter for likes goes on.

## 11. Everything fails, so make it small

Werner Vogels of Amazon says: "Everything fails, all the time." You cannot stop failure, but you can limit its **blast radius**: how much breaks together?

- Separate accounts for test and production.
- A new version goes first to 1% of the users.
- Customers are split into groups, and an error hits only one group.

## 12. You cannot repair what you do not see

Logs, metrics and traces are not a luxury for later. Without them, every outage begins with guessing. And one more thing belongs here: **every solution costs something**. Speed, money, simplicity, safety. If somebody shows you a design without a disadvantage, you have not found it yet.

## All ideas in one picture

```arch
title: One shop, and where the ideas live
size: 6.4x3.4
node: u "Users" 0,1.1 users
node: cdn "CDN|6: cache" 1.25,1.1 globe:blue
node: lb "Load balancer|5: no single point" 2.6,1.1 split:purple
node: a "App copy 1|4: scale out" 4,0.1 container:orange
node: b "App copy 2|stateless" 4,2.1 container:orange
node: db "Database|10: copies" 5.4,0.1 db:purple
node: q "Queue|7: later" 5.4,2.1 queue:pink
node: m "Monitoring|12: see it" 2.6,2.4 chart:green
edge: u > cdn
edge: cdn > lb
edge: lb > a
edge: lb > b
edge: a > db
edge: b > q
edge: m > lb dashed
step: u > cdn | **Latency:** pictures come from a place near the user.
step: cdn > lb | Only questions that the **cache** cannot answer go on.
step: lb > a | The load balancer sends work only to healthy copies. Two copies, no **single point of failure**.
step: a > db | Fast answers need the database. This is usually the **bottleneck**.
step: b > q | Emails and invoices go into the **queue**. **Loose coupling:** if the email service is down, you can still buy.
step: m | **Monitoring** tells you which part is the narrow one today.
```

> [!exercise] Explain a real outage
> Read about one famous outage, for example the AWS outage in us-east-1 of October 2025, which began with an empty DNS record for DynamoDB. Which of the twelve ideas do you find in the story? Look for coupling, retries and blast radius.
>
> **One good answer for October 2025:** *Coupling*: many other AWS services need DynamoDB, so they failed too. *Single point of failure*: one DNS name. *Blast radius*: the whole Region, but not other Regions. *Retries*: when DNS worked again, millions of waiting requests came at once, and some services needed many hours longer to recover.

## Summary

- Latency is the time of one request. Throughput is the number of requests.
- Find the bottleneck, and keep servers below about 70%.
- In a row, reliability gets worse. Side by side, it gets better.
- Cache what you read often, queue what can wait, and set a timeout for everything else.
- Make operations safe to repeat, and keep every failure small.

```quiz
Q: Your database is at 100%. A colleague wants to double the web servers. Good idea?
A: No. The database is the bottleneck, and more web servers ask it even more.
Q: 500 requests per second, each takes 0.2 seconds. How many are open at the same time?
A: 100, because 500 times 0.2 is 100.
Q: Why must a payment be idempotent?
A: Because the client retries when it gets no answer. The customer must still pay only once.
```
