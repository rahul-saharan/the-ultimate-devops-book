# Ten Designs for Big Systems

Many teams, millions of users, money, and laws. The designs in this chapter solve hard problems, and **each of them makes your system harder to understand**. Read them to know them, for big jobs and for interviews. Build them only if a simpler way does not work any more.

> [!warning] The most expensive sentence in our work
> "Netflix does it like this." Netflix has thousands of engineers. If your team has six people, their solution is your problem.

## 1. Saga: one order, four services, no common transaction

In one database, an order is "all or nothing". With four services and four databases, there is no such button. What if the payment works, but there is no book left?

```arch
title: A saga, with a way back for each step
size: 6.4x3.5
node: s "Conductor|knows the steps" 2.65,0 stepfunctions
node: a "Order|1. create" 0.2,1.2 package:orange
node: b "Payment|2. take $20" 1.9,1.2 billing
node: c "Stock|3. no book left!" 3.6,1.2 box:red
node: d "Shipping|4. never reached" 5.3,1.2 mail
node: u1 "Close order" 0.2,2.5 cross:red
node: u2 "Give money back" 1.9,2.5 billing
edge: s > b dashed bt
edge: s > c dashed bt
edge: a > b
edge: b > c
edge: c > d dashed
edge: c > u2 "" bad bb
edge: u2 > u1 "" bad
step: a > b | Each step is a normal transaction in **its own** service.
step: b > c | Step 3 fails. The money is already taken.
step: c > u2 | So the saga goes **backwards**. Each step has an opposite: take money, give money back.
step: u2 > u1 | At the end the order is closed, and the customer gets a message. Nothing is half done.
```

**Two ways:** a **conductor** that knows all steps ([Step Functions](#/ch/step-functions), Temporal), or a **dance** where each service listens to events of the other. With more than three steps, take the conductor. In the dance, nobody knows where an order is at the moment.

**Hard part:** some things have no opposite. An email cannot be called back. Put such steps at the **end**.

## 2. Outbox: never lose an event

The app saves the order, and then sends an event. Between these two lines, the server dies. The order exists, but nobody hears of it.

```arch
title: One transaction for both
size: 6.3x2.7
group: "One database" 1.7,0 2x2.6 account
node: a "App" 0.1,0.8 container:orange
node: d "Orders|and outbox" 2.2,0.8 db:purple
node: r "Sender|every second" 4,0.8 gear:teal
node: q "Event bus" 5.3,0.8 eventbridge
edge: a > d "both or nothing"
edge: r > d "new ones?"
edge: r > q
```

```sql file=outbox.sql
CREATE TABLE orders (id integer PRIMARY KEY, book text NOT NULL);
CREATE TABLE outbox (
  id   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  what text  NOT NULL,
  data jsonb NOT NULL,
  sent timestamptz
);

-- The app: both, or nothing
BEGIN;
INSERT INTO orders VALUES (1, 'DevOps for Beginners');
INSERT INTO outbox (what, data) VALUES ('order.created', '{"orderId": 1}');
COMMIT;

-- The sender: takes what is not sent yet. SKIP LOCKED lets several senders work at the same time.
BEGIN;
SELECT id, what, data FROM outbox WHERE sent IS NULL ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED;
-- now send it to the queue, and then:
UPDATE outbox SET sent = now() WHERE id = 1;
COMMIT;
```

The event is saved **in the same transaction** as the order. If the sender dies after sending but before the `UPDATE`, the event goes out twice. That is fine: [messages always come twice sometimes](#/ch/design-medium), and the readers know this.

You can also let a tool read the change log of the database, and skip the sender: this is **CDC** (change data capture), for example with Debezium, or DynamoDB Streams.

## 3. CQRS: one side writes, another side reads

```arch
title: Two models of the same thing
size: 6.3x3.4
node: u "User" 0.1,1.1 user
node: w "Write side|checks all rules" 1.9,0 code:orange
node: d "Tables|clean and strict" 3.7,0 db:purple
node: e "Events" 5.2,1.1 eventbridge
node: v "View|ready for the page" 3.7,2.2 dynamodb
node: r "Read side|fast, no rules" 1.9,2.2 code:green
edge: u > w "change" rl
edge: w > d
edge: d > e rl
edge: e > v lr
edge: r > v
edge: u > r "look" rl
```

Changing an order has many rules. Looking at "my orders" has none, but it needs data from seven tables. CQRS builds two models: one that is strict, and one that is **already in the shape of the page**.

**Good for:** much more reading than writing, heavy pages. **Price:** the view is a bit late, and there are two models to care for. Often a cache or a materialized view is enough.

**Event sourcing** goes one step further: you do not save the state, but **every change**, like a bank. Your account is not "$50". It is +100, −30, −20. You can ask: "what was the state on May 3?" Great for money and law. Hard for everything else: old events stay forever, also in the shape of five years ago.

## 4. Sharding: cut the database into pieces

The biggest server is not enough any more for the **writes**. Then you cut the data: customers 1 to 4 on four databases.

```arch
title: Which piece has this customer?
size: 6.2x3.4
node: a "App" 0.1,1.1 container:orange
node: t "Table|bucket to shard" 1.9,1.1 table
node: s1 "Shard 1" 4.6,0 db:blue
node: s2 "Shard 2" 4.6,1.1 db:green
node: s3 "Shard 3" 4.6,2.2 db:purple
edge: a > t "user-42"
edge: t > s1 rl
edge: t > s2 "bucket 317"
edge: t > s3 rl
```

The simple idea is: number of the user, divided by the number of databases. Look what happens when you add a fifth one:

```js file=shard.mjs
import { createHash } from 'node:crypto';

const number = (key) => createHash('sha256').update(key).digest().readUInt32BE();
const simple = (key, shards) => number(key) % shards;                      // hash and divide
const buckets = 1024;
const viaTable = (key, table) => table[number(key) % buckets];             // hash, then look into a table

const users = Array.from({ length: 100_000 }, (_, i) => `user-${i}`);
const moved = (a, b) => (users.filter((u) => a(u) !== b(u)).length / users.length * 100).toFixed(1);

console.log('4 to 5 shards, divide:', moved((u) => simple(u, 4), (u) => simple(u, 5)), '% must move');

const four = Array.from({ length: buckets }, (_, b) => b % 4);
const five = four.map((s, b) => (b % 5 === 0 ? 4 : s));                    // give one of five buckets to the new shard
console.log('4 to 5 shards, table: ', moved((u) => viaTable(u, four), (u) => viaTable(u, five)), '% must move');
```

```output
4 to 5 shards, divide: 80.1 % must move
4 to 5 shards, table:  20.2 % must move
```

With simple dividing, **80% of all data** must move. With a table between, only the 20% that the new one should have. This is why DynamoDB, Redis and Cassandra work with many small buckets.

**Before you do this:** cache, read copies, delete old data, a bigger server. A single PostgreSQL can hold terabytes. **After it:** no `JOIN` across shards, and one huge customer can still fill one shard. If you need it, take a system that does it for you: DynamoDB, Aurora DSQL, Spanner, CockroachDB, Citus.

## 5. Cells: small copies of everything

```arch
title: A mistake hits 10%, not 100%
size: 6.3x3.6
node: u "All users" 0.1,1.2 users
node: r "Cell router|very simple" 1.8,1.2 split:purple
group: "Cell 1" 3.2,0 3x1.1 public
group: "Cell 2: broken" 3.2,1.2 3x1.1 private
group: "Cell 3" 3.2,2.4 3x1.1 public
node: a1 "App" 3.6,0.1 container
node: d1 "Data" 4.9,0.1 db
node: a2 "App" 3.6,1.3 container:red
node: d2 "Data" 4.9,1.3 db:red
node: a3 "App" 3.6,2.5 container
node: d3 "Data" 4.9,2.5 db
edge: u > r
edge: r > a1 rl
edge: r > a2 "" bad
edge: r > a3 rl
edge: a1 > d1
edge: a2 > d2
edge: a3 > d3
```

Most big failures are not broken servers. They are **bad releases** and **poison requests**, and they hit all copies at once. A **cell** is a complete small system with app and data, for a part of the customers. Cell 2 dies? 90% of the customers notice nothing.

You also release cell by cell: first the one with your own company. AWS builds its own services this way. **Price:** ten of everything, and a good automation, or you go crazy. **Good for:** many customers who each need only their own data.

## 6. Many Regions

| Way | How | Back after | Price |
|---|---|---|---|
| **Backup only** | Copies of the data in another Region | Hours | +5% |
| **Pilot light** | Database runs there, app is off | 30 minutes | +20% |
| **Warm standby** | Everything runs there, but small | Minutes | +50% |
| **Both active** | Users go to the nearest one | Seconds | +100% and more |

```arch
title: Both active: the hard part is writing
size: 6.2x4
group: "Frankfurt" 0.1,1.1 2.4x2.8 region
group: "Virginia" 3.7,1.1 2.4x2.8 region
node: u "Users|go to the nearest" 2.6,0 users
node: a1 "App" 0.8,1.35 container:orange
node: d1 "Data" 0.8,2.7 dynamodb
node: a2 "App" 4.4,1.35 container:orange
node: d2 "Data" 4.4,2.7 dynamodb
edge: u > a1 lt
edge: u > a2 rt
edge: a1 > d1
edge: a2 > d2
edge: d1 > d2 "about 1 second" both
```

Light needs 40 ms from Frankfurt to Virginia, and nobody can change that. If two people buy the last book at the same moment in two Regions, who wins? You must decide: **last one wins** (DynamoDB global tables), **each customer has a home** where all their writes go, or **wait for the other side** with each write (DSQL, Spanner), and be slower.

Most companies need **two zones, not two Regions**. More in [High Availability](#/ch/high-availability).

## 7. Hub and spoke: the network of a big company

```arch
title: One hub, many accounts
size: 6.4x3.7
node: off "Office" 0.1,0.2 globe:blue
node: hub "Transit Gateway|the hub" 2.6,1.25 tgw
node: fw "Security account|firewall, logs" 2.6,2.6 shield:red
node: a "Shop, production" 5,0 vpc
node: b "Shop, test" 5,1.25 vpc
node: c "Data team" 5,2.6 vpc
node: inet "Internet" 0.1,2.6 globe
edge: off > hub "VPN" rl
edge: hub > a rl
edge: hub > b
edge: hub > c rl
edge: hub > fw
edge: fw > inet
```

Forty accounts, each with its own network. Connecting each with each is 780 cables. With a **hub** it is 40. All traffic to the internet goes through **one** firewall account, and rules are in one place. Test may not talk to production: this is one line in the routing table of the hub.

**Price:** about $37 a month for each connection, plus $0.02 for each GB. In Azure, the same is called hub-spoke or Virtual WAN. In Google Cloud, a VPC is worldwide, and you share it with **Shared VPC**.

## 8. Zero trust: no more "inside is safe"

The old idea: a big wall, and inside everybody trusts everybody. Then one laptop gets a virus, and the attacker walks through all rooms.

```arch
title: Every door asks
size: 6.4x3
node: p "Person" 0.1,0.3 user
node: l "Laptop|updated? encrypted?" 0.1,1.7 laptop
node: d "Decision|who, which device, where" 2.2,1 shield:green
node: a "One app|for one hour" 4.2,0.3 container:orange
node: n "All others|not even visible" 4.2,1.7 lock:red
node: g "Log|of everything" 5.4,1 file
edge: p > d rl
edge: l > d rl
edge: d > a "" ok
edge: d > n "" bad
edge: a > g rl
```

- **People:** no VPN into the whole network. One login page, a second factor, and then **one** app. Tools: Cloudflare Access, AWS Verified Access, Entra Private Access, Tailscale.
- **Services:** each has its own identity, and each connection is encrypted and checked on both sides (**mTLS**). A service mesh (Istio, Linkerd, Cilium) or VPC Lattice does it without changes in the code.
- **Rights end by themselves.** An administrator gets the right for one hour, with a reason.

You need no big project. Start with single sign-on and a second factor for everything. That is already half of it.

## 9. Streaming: answers while it happens

```arch
title: A river, not a lake
size: 6.4x3.4
node: s "Clicks, sensors|100,000 a second" 0.1,1.1 mobile
node: k "Stream|keeps 7 days" 1.9,1.1 kinesis
node: f "Processor|windows of 1 minute" 3.7,0 gear:orange
node: a "Alarm|fraud in 2 seconds" 5.3,0 bell:red
node: b "Bucket|for later" 3.7,2.2 s3
node: q "Questions|with SQL" 5.3,2.2 athena
edge: s > k
edge: k > f rl
edge: f > a
edge: k > b rl
edge: b > q
```

A **stream** (Kafka, Kinesis) is not a queue. The messages **stay** for days, in order, and many readers read at their own speed. A new team can start at last Monday and read everything again.

**Use it** for fraud, live maps, prices, machines. **Do not use it** for "send 500 emails a day". Kafka is great, and it needs a person who cares for it. For most teams, a queue is enough. **Price:** a managed Kafka starts at several hundred dollars a month, Kinesis on-demand at about $30.

## 10. RAG: an AI that knows your documents

```arch
title: First find, then answer
size: 6.4x3.6
node: d "Documents" 0.1,2.4 file
node: i "Cut and count|text to numbers" 1.8,2.4 gear:teal
node: v "Vector store|finds by meaning" 3.6,2.4 opensearch
node: u "Question" 0.1,0.3 user
node: a "App|checks the rights" 1.8,0.3 container:orange
node: m "Model|question + texts" 5.2,0.3 bedrock
node: g "Guard|sources, costs" 5.2,1.7 shield:green
edge: d > i
edge: i > v
edge: u > a
edge: a > v rt
edge: a > m
edge: m > g
step: d > i | At night: cut all documents into pieces, and turn each piece into a row of numbers that stands for its **meaning**.
step: a > v | A question comes. The app looks for the five most similar pieces, **only in documents that this person may read**.
step: a > m | It sends the question **and the five pieces** to the model: "Answer only from these texts."
step: m > g | The answer comes with links to the sources. A limit stops surprise bills.
```

A language model does not know your holiday rules. You do not train it. You **give it the right page to read**.

**Hard parts:** rights (the most common and most dangerous mistake), old documents, and bad search. If the wrong pieces are found, the best model gives a wrong answer. More in [AI in AWS](#/ch/ai-bedrock) and [AI in DevOps](#/ch/ai-devops).

## Do I need it?

| Design | You really need it if | Until then |
|---|---|---|
| Saga | An order goes through services with own databases | One database, one transaction |
| Outbox | A lost event costs money | A nightly job that compares |
| CQRS | Reading and writing need totally different things | Cache, read copy, view |
| Sharding | The biggest server cannot write fast enough | Bigger server, delete old data |
| Cells | One failure for all customers costs millions | Two zones, slow releases |
| Many Regions | A law, or users on several continents | Two zones and backups elsewhere |
| Hub and spoke | More than about five networks | Peering |
| Zero trust | Always a good direction | Single sign-on, second factor |
| Streaming | Seconds matter, and many readers | Queue, or a job each hour |
| RAG | People ask questions about your texts | A good search page |

> [!cost] Each design has two prices
> The bill is the small one. The big one is **people**: who understands it, who repairs it at night, who explains it to the new colleague? A saga with six services can cost one full engineer. Write this into your proposal, next to the servers.

> [!exercise] Interview questions
> 1. "The payment worked, the stock is empty. What does your system do?"
> 2. "Why not just save the order and then send the event?"
> 3. "We want two Regions." What do you ask first?
>
> **Answers:** 1. The saga goes back: refund, close the order, tell the customer. Each step has an opposite and may run twice. 2. The program can die between the two. Then an order exists that nobody knows. Outbox. 3. "Why? How long may we be offline, and how much data may we lose? Is there a law?" Often the answer is two zones and a tested backup.

## Summary

- Big designs solve big problems, and make everything harder. Go there last.
- Saga: a way back for each step. Outbox: order and event in one transaction.
- Sharding with a table in between: 20% moves, not 80%.
- Cells limit how many customers one mistake can hit.
- Two Regions are easy to read from and hard to write to.
- RAG: check the rights before you search, not after.

```quiz
Q: A step in a saga fails. What happens with the steps before it?
A: Each of them has an opposite, for example "give the money back". The saga runs these opposites, from the last to the first.
Q: What is the difference between a queue and a stream?
A: In a queue, a message disappears when it is done. In a stream it stays for days, in order, and many readers can read it, also again from the beginning.
Q: How do cells help against a bad release?
A: Each cell is a complete small system for a part of the customers. You release one cell first. If it breaks, all others go on.
```
