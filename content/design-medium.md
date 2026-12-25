# Eight Designs for a Growing Product

It works. More people come, more colleagues write code, and the simple design has its first pains. This chapter shows eight designs for exactly these pains. You add **one at a time**, and only when you feel the pain.

| Pain | Design |
|---|---|
| The database is always asked the same things | 1. Cache-aside |
| Pictures and videos make the servers slow | 2. CDN and direct upload |
| Too many people read | 3. Read copies |
| Everybody comes at the same minute | 4. Queue with a safety net |
| One event, many teams want to know | 5. Publish and subscribe |
| Twenty services, twenty doors | 6. API gateway |
| "LIKE '%word%'" takes 9 seconds | 7. A search engine |
| 500 companies use the same app | 8. Many customers, one system |

## 1. Cache-aside: do not ask twice

```arch
title: First the cache, then the database
size: 6x3
node: a "App" 0.3,0.9 container:orange
node: c "Cache|1. ask here first" 2.7,0 elasticache
node: d "Database|2. only if not" 2.7,1.9 rds
node: r "Answer|1 ms or 30 ms" 4.7,0.9 check:green
edge: a > c rl
edge: a > d rl
edge: c > r "hit"
edge: d > r "miss"
step: a > c | The app asks the cache. In 90 of 100 cases the answer is there, in 1 ms.
step: a > d | Only if not, it asks the database, and **writes the answer into the cache** for the next one.
```

```js
async function book(id) {
  const hit = await cache.get(`book:${id}`);
  if (hit) return JSON.parse(hit);
  const row = await db.one('SELECT * FROM books WHERE id = $1', [id]);
  await cache.set(`book:${id}`, JSON.stringify(row), { EX: 300 });   // forget after 5 minutes
  return row;
}
```

**The weak points.** *Old answers:* for five minutes, some people see the old price. Delete the key when you change the price. *The herd:* the most popular key ends, and 500 requests go to the database at once. Let only one of them ask, and add a random number of seconds to each time. *Never needed:* if the cache dies, the app must go on, only slower.

**Price:** from $9 a month. It often saves a bigger database for $100. More in [ElastiCache](#/ch/elasticache).

## 2. CDN and direct upload: big files never touch the server

```arch
title: The server only gives permission
size: 6.2x3.4
node: u "Phone" 0.1,1.1 mobile
node: a "App|1. gives a ticket" 2.4,0 container:orange
node: b "Bucket|2. gets the 8 MB" 2.4,2.2 s3
node: w "Worker|makes 3 sizes" 4.4,2.2 lambda
node: c "CDN" 4.4,0.7 cloudfront
edge: u > a rl
edge: u > b rl
edge: b > w "3. new file"
edge: c > b lt dashed
step: u > a | The phone asks: may I upload a photo? The app checks the user, and gives back a **signed address**. It works for five minutes and for one file.
step: u > b | The phone sends the photo **directly** into the bucket. Your server never sees the 8 MB.
step: b > w | The new file starts a small function. It makes three sizes.
step: c > b | Readers get the small pictures from the CDN.
```

Without this, 50 people who upload a video at the same time keep all your servers busy, only with moving bytes.

**Weak point:** the file is in the bucket **before** you have looked at it. Put new files into a folder `incoming/`, check them (size, type, virus), and only then move them. **Price:** almost only storage. You build it in [Project 5](#/ch/project-image-pipeline).

## 3. Read copies: one writes, many read

```arch
title: One head, several copies
size: 6.2x3.4
node: a "App" 0.2,1.15 container:orange
node: m "Main database|takes all writes" 2.5,0 rds
node: r1 "Copy 1|reads" 4.7,0 r_standby
node: r2 "Copy 2|reads" 4.7,1.15 r_standby
node: b "Reports|heavy questions" 2.5,2.2 chart:blue
node: r3 "Copy 3|only reports" 4.7,2.3 r_standby
edge: a > m rl
edge: m > r1 dashed
edge: m > r2 dashed rl
edge: a > r2
edge: b > r3
```

In most apps, 95% of all questions only read. Copies take these. One more copy only for reports, so that the boss cannot stop the shop on Monday morning.

**Weak point:** the copy is some milliseconds, sometimes seconds **behind**. A customer changes their address, the page loads again, and the old address is there. Rule: after a write, this user reads from the **main** database for a few seconds.

**Price:** each copy costs as much as a database of this size. First try an index and a cache.

## 4. Queue with a safety net

```arch
title: The queue takes the wave
size: 6.4x3.4
node: a "App|fast answer" 0.1,0.3 container:orange
node: q "Queue" 1.9,0.3 sqs
node: w1 "Worker" 3.7,0.3 gear:teal
node: w2 "Worker|more when needed" 3.7,1.6 gear:teal
node: x "Bank, email|sometimes down" 5.3,0.3 globe
node: dl "Dead letters|after 5 tries" 1.9,2.2 sqs
node: h "You|alarm" 0.1,2.2 user:red
edge: a > q
edge: q > w1
edge: q > w2 rl
edge: w1 > x
edge: q > dl "" bad
edge: dl > h
step: a > q | 10,000 orders in one minute? The app only writes them into the queue.
step: q > w1 | The workers take one after the other, at their own speed. The long queue starts more workers.
step: w1 > x | The bank is down? The message goes back into the queue, and is tried again later.
step: q > dl | After five tries it goes to the **dead letters**. So one broken message does not stop all others.
step: dl > h | One dead letter is an alarm. A person looks at it.
```

This is design 5 of [the basic chapter](#/ch/design-basic), grown up.

**Two rules that you must never forget:**

1. **Every message can come twice.** So the work must be **idempotent**: doing it twice has the same result as once. Save the number of the order, and look first: did I already do this one?
2. **Wait longer after each try:** 1 second, 2, 4, 8, plus a random bit. Otherwise your own workers knock down the bank that is just getting up.

**Price:** SQS costs $0.40 for a million messages. More in [SQS](#/ch/sqs).

## 5. Publish and subscribe: tell it once

```arch
title: One event, many readers
size: 6.4x3.5
node: o "Orders|says what happened" 0.2,1.15 package:orange
node: b "Event bus|order.paid" 2.4,1.15 eventbridge
node: m "Mail|sends the invoice" 4.8,0 mail:blue
node: l "Warehouse|packs the box" 4.8,1.15 box:green
node: s "Statistics|new since May" 4.8,2.3 chart:purple
edge: o > b "order.paid"
edge: b > m rl
edge: b > l
edge: b > s rl dashed
```

The order service says: *"Order 1001 is paid."* It does not know who listens. In May, the statistics team wants the same news. They connect themselves. **Nobody in the order team changes anything.**

The difference to a queue: a queue has **one** reader for each message. Here, **everybody** who is interested gets a copy. Usually each reader has an own queue behind the bus.

**Weak point:** nobody sees any more what happens after an order. Write down who sends and who reads. And use a [trace ID](#/ch/logs-traces).

**An event is a fact in the past:** `order.paid`. It is not a command: `send_email`. If you find commands in your events, you built a function call with extra steps.

## 6. API gateway: one door for many services

```arch
title: One door, and a friendly face for each app
size: 6.4x3.5
node: w "Web" 0.1,0.3 browser
node: m "Phone" 0.1,2 mobile
node: g "API gateway|login, limits" 1.8,1.15 apigateway
node: b "BFF for phones|small answers" 3.4,2.3 code:purple
node: s1 "Books" 5.2,0 container:orange
node: s2 "Orders" 5.2,1.15 container:blue
node: s3 "Customers" 5.2,2.3 container:green
edge: w > g rl
edge: m > g rl
edge: g > s1 rl
edge: g > s2
edge: g > b rl
edge: b > s3
edge: b > s2 rl
step: w > g | One address for everything. The gateway checks the **login**, and stops people who ask 1,000 times a second.
step: g > s1 | It looks at the path, and sends `/books` to the book service.
step: g > b | The phone has a small screen and slow internet. A **BFF** ("backend for frontend") asks three services and gives one small answer.
```

Without a gateway, each of twenty services has its own login check, its own limits and its own mistakes.

**Weak point:** no business rules in the gateway. If prices are calculated there one day, you have a new monolith, and nobody can test it. **Tools:** [API Gateway](#/ch/api-gateway) (AWS), API Management (Azure), Apigee (Google), Kong, Envoy, Traefik.

## 7. Search: a second copy, made for finding

```arch
title: The database knows, the search finds
size: 6.3x3
node: a "App" 0.2,0.9 container:orange
node: d "Database|write: the truth" 2.4,0 db:purple
node: q "Changes" 4,0.9 queue:pink
node: s "Search engine|find: words, typos" 2.4,1.9 opensearch
edge: a > d rl
edge: d > q rl
edge: q > s lr
edge: a > s rl
```

A database is bad at *"find 'kubernets' with a typo, best results first, only under $40"*. A search engine is made for it: OpenSearch, Elasticsearch, Meilisearch, Typesense.

**The rule:** the database is the **truth**. The search engine is only a copy. If it breaks, you delete it and fill it again from the database. Never write only into the search engine.

**First try this:** PostgreSQL can search in text by itself (`tsvector`, and `pg_trgm` for typos). For up to about one million rows this is enough, and it costs nothing. OpenSearch in AWS starts at about $30 a month, and a safe setup with several nodes costs $100 and more.

## 8. Many customers, one system (SaaS)

You sell one app to 500 companies. Company A must **never** see the data of company B.

```arch
title: Three ways to separate customers
size: 6.4x3.4
group: "Shared table" 0.05,0 2x3.3 public
group: "Own schema" 2.2,0 2x3.3 az
group: "Own system" 4.35,0 2x3.3 private
node: a1 "One app" 0.55,0.3 container
node: d1 "One table|tenant_id" 0.55,1.8 db:green
node: a2 "One app" 2.7,0.3 container
node: d2 "One database|500 schemas" 2.7,1.8 db:blue
node: a3 "App for A|App for B" 4.85,0.3 container
node: d3 "Database A|Database B" 4.85,1.8 db:red
edge: a1 > d1
edge: a2 > d2
edge: a3 > d3
```

| | Shared table | Own schema or database | Own system |
|---|---|---|---|
| Price for each customer | Cents | A few dollars | $50 and more |
| Work for you | Little | Some | Much: 500 updates |
| Wall between customers | Your code | Good | Very strong |
| One big customer disturbs others | Yes | A bit | No |
| Take it for | Many small customers | Middle | Banks, hospitals, who pay for it |

Most products start with the **shared table**. Then one forgotten `WHERE tenant_id = ...` is a disaster. So let the **database** check it, not only your code. PostgreSQL can do this:

```sql file=rls.sql
CREATE TABLE invoices (
  id        integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id text    NOT NULL,
  amount    integer NOT NULL
);
CREATE INDEX ON invoices (tenant_id);
INSERT INTO invoices (tenant_id, amount) VALUES ('anna-ltd', 100), ('anna-ltd', 250), ('ben-inc', 900);

-- The wall: each customer sees only their own rows
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON invoices
  USING (tenant_id = current_setting('app.tenant'));

-- The app logs in as a normal user, not as the owner
CREATE ROLE app LOGIN PASSWORD 'test';
GRANT SELECT, INSERT ON invoices TO app;
```

Try it as this user:

```sql
BEGIN;
SET LOCAL app.tenant = 'anna-ltd';
SELECT * FROM invoices;          -- no WHERE, and still only their own rows
INSERT INTO invoices (tenant_id, amount) VALUES ('ben-inc', 1);
```

```output
 id | tenant_id | amount
----+-----------+--------
  1 | anna-ltd  |    100
  2 | anna-ltd  |    250

ERROR:  new row violates row-level security policy for table "invoices"
```

A developer can now forget the `WHERE`, and still nobody sees foreign data.

> [!warning] The owner of the table goes through the wall
> The rule does not count for the owner of the table and for superusers. So the app needs its own user, like `app` here. Many people miss this line, and the wall is only painted.

## How the designs grow together

```arch
title: A product after three years
size: 6.4x4
node: u "Users" 0.05,1.3 users
node: c "CDN" 1.2,0 cloudfront
node: s "Files" 2.6,0 s3
node: g "API gateway" 1.2,1.3 apigateway
node: a "App|many copies" 2.6,1.3 container:orange
node: r "Cache" 3.9,0 elasticache
node: d "Database|and copy" 5.2,0.65 rds
node: b "Event bus" 3.9,1.9 eventbridge
node: w "Workers" 5.2,2.1 gear:teal
node: q "Search" 2.6,2.8 opensearch
edge: u > c rl
edge: c > s
edge: u > g
edge: g > a
edge: a > r rl
edge: a > d rl
edge: a > b rl
edge: b > w
edge: w > d
edge: a > q dashed
```

Nobody planned this picture on the first day. Each box came when a pain was there. That is how good systems are made.

> [!cost] Order by price
> Cheap and often enough: an **index** ($0), a **CDN** ($0 to start), a **cache** ($9), a **queue** (cents). Expensive: a bigger database, read copies, a search cluster. Always go from left to right.

> [!exercise] Which design?
> 1. A ticket shop sells 20,000 tickets, all in the first two minutes.
> 2. The page "most popular books" takes 4 seconds, and shows the same for everybody.
> 3. A hospital wants to buy your app, but "our data must be alone".
>
> **Answers:** 1. Queue: take all wishes, work one after the other, and tell each person their place in the line. 2. Cache-aside, with 5 minutes. Or make the result once a minute with a small job. 3. An own system for this customer, at its own price, from the same code with [Terraform](#/ch/terraform-production).

## Summary

- One design for each pain, and only when it hurts.
- A cache may always die. A search engine may always be filled again. The database is the truth.
- Messages come twice. Make the work idempotent.
- Events are facts in the past, and the sender does not know the readers.
- Let the database build the wall between customers.

```quiz
Q: What is the difference between a queue and publish/subscribe?
A: In a queue, one worker gets each message. With publish/subscribe, everybody who is interested gets a copy.
Q: A customer changes their address and sees the old one. Which design causes this, and what helps?
A: Read copies, which are a bit behind. After a write, let this user read from the main database for some seconds.
Q: Your cache server dies. What must happen?
A: The app goes on and asks the database, only slower. If the app stops, the cache was built in the wrong way.
```
