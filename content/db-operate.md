# Run a Database: Speed, Locks and Backups

When a web app is slow or down, the reason is very often the database. It is the one part that you cannot simply delete and start again. In this chapter you make a database slow, repair it, block it, fill it, and bring it back from a backup. All of it on your own computer, so that you have seen each problem before it happens at work.

You need the basics from [SQL](#/ch/sql-basics). All numbers here were measured on a normal laptop with PostgreSQL 17.

## A database with two million orders

Start a fresh one. The last part of the command switches on a statistics module that you need later:

```bash
docker run -d --name big-db -e POSTGRES_PASSWORD=learn -e POSTGRES_DB=shop \
  -p 127.0.0.1:5434:5432 postgres:17 -c shared_preload_libraries=pg_stat_statements
docker exec -it big-db psql -U postgres -d shop
```

Create the two tables from [the last chapter](#/ch/sql-basics#tables-that-know-each-other), and then fill them:

```sql
CREATE EXTENSION pg_stat_statements;

INSERT INTO customers (name, email)
SELECT 'user ' || i, 'user' || i || '@example.com' FROM generate_series(1, 100000) i;

INSERT INTO orders (customer_id, total, created_at)
SELECT 1 + (random() * 99999)::int, round((random() * 200)::numeric, 2),
       now() - random() * interval '365 days'
FROM generate_series(1, 2000000);

ANALYZE;
```

This takes about half a minute. `ANALYZE` counts the data, so that the database can plan well.

## Slow queries

A customer opens the page "My orders". The app asks:

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM orders WHERE customer_id = 4711 ORDER BY created_at DESC LIMIT 20;
```

`EXPLAIN` shows **how** the database finds the answer. With `ANALYZE`, it really runs the query and measures. (The output is made shorter here, and your numbers will be a little different.)

```output
 Limit  (actual time=32.676..44.661 rows=17 loops=1)
   ->  Sort
         ->  Parallel Seq Scan on orders  (rows=6 loops=3)
               Filter: (customer_id = 4711)
               Rows Removed by Filter: 666662
 Execution Time: 44.703 ms
```

Two lines tell the whole story:

- **`Seq Scan`**: it reads the **complete** table, from the first row to the last.
- **`Rows Removed by Filter: 666662`**, three times because three processes work: two million rows read, and 17 needed.

### The index

An **index** is like the index at the end of a book: sorted words, each with a page number. You do not read the whole book to find one word.

```arch
title: The same question, without and with an index
size: 6.2x3
node: q "Orders of 4711?" 0.15,0.8 search:blue
node: s "Read everything|2,000,000 rows" 2.2,0 table:red
node: i "Index|sorted by customer" 2.2,1.6 book:green
node: r "17 rows|from the table" 4.6,1.6 check:green
node: w "17 rows|44.7 ms" 4.6,0 clock:red
edge: q > s rl bad
edge: s > w bad
edge: q > i rl ok
edge: i > r "0.19 ms" ok
step: q > s | Without an index, the database must look at every row. With more data, it becomes slower each month.
step: s > w | 44.7 ms sounds fast. But three processes were busy the whole time.
step: q > i | With an index, it jumps to customer 4711.
step: i > r | 0.19 ms. It reads only the rows that it needs, also when there are 200 million.
```

```sql
CREATE INDEX CONCURRENTLY orders_customer_created
  ON orders (customer_id, created_at DESC);
```

Now the same `EXPLAIN` says:

```output
 Limit  (actual time=0.044..0.167 rows=17 loops=1)
   ->  Index Scan using orders_customer_created on orders
         Index Cond: (customer_id = 4711)
 Execution Time: 0.194 ms
```

**230 times faster.** And with 20 users at the same time, the difference is this:

| | Without index | With index |
|---|---|---|
| One query, 20 users at once | 194 ms | 1.3 ms |
| Queries per second | **103** | **15,213** |

> [!cost] An index or a bigger server?
> Without the index, you would need a server about 150 times stronger. Going from `db.t4g.medium` ($47 a month) to `db.m7g.4xlarge` (about $980 a month) gives you 16 processors, and it would still be slow. The index costs 60 MB of disk, less than one cent a month. **Before you pay for a bigger database, look at the five slowest queries.**

### Which index?

- Put the columns from `WHERE` first, then the column from `ORDER BY`.
- An index on `(customer_id, created_at)` helps for `customer_id` alone. It does not help for `created_at` alone. A phone book sorted by last name does not help you to find all people named Omar.
- Each index makes writing a little slower, and needs space. So do not create one for each column. Create one for each important question.
- If the answer is a large part of the table, for example 60% of all orders are paid, the database reads the whole table anyway. That is right.

> [!mistake] The index is there, but nobody uses it
> `WHERE lower(email) = 'rina@example.com'` cannot use an index on `email`, because `lower(email)` is something else. Create the index on what you ask: `CREATE INDEX ON customers (lower(email));`

### Find the slow ones

You do not guess. The database keeps a list:

```sql
SELECT calls, round(total_exec_time) AS total_ms,
       round(mean_exec_time::numeric, 1) AS mean_ms, left(query, 60) AS query
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 5;
```

```output
 calls | total_ms | mean_ms |                            query
-------+----------+---------+--------------------------------------------------------------
 72456 |   116936 |     1.6 | SELECT * FROM orders WHERE customer_id = $1 ORDER BY created
     1 |    26385 | 26385.5 | INSERT INTO orders (customer_id,total,status,created_at) SEL
```

Sort by the **total** time, not by the slowest one. A query of 1.6 ms that runs 72,000 times costs more than one slow report. On AWS, the same list is in **CloudWatch Database Insights** for RDS.

> [!jargon] The N+1 problem
> A page shows 50 orders. The code asks one time for the orders, and then 50 times for the name of each customer. Each query is fast, but the page makes 51 trips. In the list you see a very high number in `calls`. The solution is one query with a `JOIN`.

## Locks: when everybody waits

Open **two** terminals with psql. In the first:

```sql
BEGIN;
UPDATE orders SET status = 'paid' WHERE id = 1;
```

Do not finish it. In the second:

```sql
UPDATE orders SET status = 'new' WHERE id = 1;
```

The second one hangs. It waits for the first, because both want to change the same row. This is correct, but in production somebody has gone to lunch with an open `BEGIN`. Who blocks whom?

```sql
SELECT pid, state, wait_event_type AS waits_for,
       pg_blocking_pids(pid) AS blocked_by, left(query, 45) AS query
FROM pg_stat_activity WHERE datname = 'shop' AND pid <> pg_backend_pid();
```

```output
 pid |        state        | waits_for | blocked_by |                    query
-----+---------------------+-----------+------------+----------------------------------------------
 484 | idle in transaction | Client    | {}         | UPDATE orders SET status = 'paid' WHERE id =
 491 | active              | Lock      | {484}      | UPDATE orders SET status = 'new' WHERE id = 1
```

`idle in transaction` is the bad sign: somebody opened a transaction and does nothing. The two ways to end it:

```sql
SELECT pg_cancel_backend(484);      -- stop only the running query
SELECT pg_terminate_backend(484);   -- close the connection
```

### Protect yourself

```sql
ALTER DATABASE shop SET idle_in_transaction_session_timeout = '60s';
ALTER DATABASE shop SET statement_timeout = '30s';
```

And before each change to a table in production:

```sql
SET lock_timeout = '2s';
ALTER TABLE orders ADD COLUMN note text;
```

`ALTER TABLE` needs the whole table for a moment. If one long query is running, it waits, **and everybody who comes after it waits too**. The shop stands still because of a harmless new column. With `lock_timeout`, it gives up after two seconds, and you try again later.

For the same reason, write `CREATE INDEX CONCURRENTLY`. The normal form stops all writing until the index is ready.

## Too many connections

Each connection to PostgreSQL is a process of its own, with several MB of memory. The normal limit is 100. With 120 users directly:

```output
FATAL:  sorry, too many clients already
```

This is a classic after "we scaled the app to 20 containers": 20 containers with 10 connections each are 200.

The solution is a **pool**. A small program stands in front of the database. The apps connect to it, and it uses a few real connections again and again.

```arch
title: 400 users share 20 real connections
size: 6.2x2.4
node: a "App 1|100 connections" 0.2,0 container:blue
node: b "App 2, 3, 4|300 connections" 0.2,1.3 containers:blue
node: p "PgBouncer|the pool" 2.7,0.65 split:orange
node: d "PostgreSQL|20 connections" 5,0.65 db:purple
edge: a > p rl
edge: b > p rl
edge: p > d "few, but busy"
step: a > p | The app thinks that it talks to the database.
step: p > d | Most connections do nothing most of the time. The pool gives a real one only for the moment of a transaction.
```

I tested this with **PgBouncer**: 400 clients, 20 real connections, **11,679 queries per second**, no errors. The settings are short:

```ini file=pgbouncer.ini
[databases]
shop = host=big-db port=5432

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
max_client_conn = 1000
default_pool_size = 20
```

On AWS, **RDS Proxy** does this as a service. Lambda functions need it most, because hundreds can start at the same second. First, though, look at your app. Most database libraries have a pool inside, and a setting for its size.

> [!tip] A smaller pool is often faster
> A database with 4 processors can really work on about 10 to 20 queries at the same time. With 200 at once, they only push each other. Begin with a small pool, and measure.

## Users: give little

The app should not be the administrator. Then a hole in the app cannot delete the tables.

```sql
CREATE ROLE shop_app LOGIN PASSWORD 'change-me';
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO shop_app;

CREATE ROLE reports LOGIN PASSWORD 'change-me-too';
GRANT pg_read_all_data TO reports;
ALTER ROLE reports SET statement_timeout = '30s';
```

```output
shop=> DROP TABLE orders;
ERROR:  must be owner of table orders
```

You need at least three roles: one for the **migrations**, which may change tables, one for the **app**, and one for **people who only look**. For big reports, use a **read replica**, a copy that follows the main database. Then a slow report cannot disturb the shop.

## Backup, and the part that people forget

```bash
docker exec big-db pg_dump -U postgres -Fc shop -f /tmp/shop.dump
docker exec big-db createdb -U postgres shop_test
docker exec big-db pg_restore -U postgres -d shop_test -j 4 /tmp/shop.dump
docker exec big-db psql -U postgres -d shop_test -tc "SELECT count(*) FROM orders"
```

The dump of two million orders needs 4 seconds and 39 MB. The restore needs 3 seconds. The last line is the most important one: **is the data really there?**

| Kind of backup | You can go back to | Good for |
|---|---|---|
| **Dump** (`pg_dump`) | The moment of the dump | Small databases, moving to another place |
| **Snapshot** of the disk | The moment of the snapshot | Fast, also for large ones |
| **Point in time** (snapshot, plus a log of each change) | **Any second** | Production. RDS does this for you. |

> [!key] A backup that you never restored is only a hope
> Put a restore test into your calendar, one time each month. Better: let a pipeline do it, and let it count the rows. Write down how long it takes. This is the real answer to "how long are we down if the database is gone?".

Two questions decide how much you need: **How much data may we lose?** (RPO) and **how long may we be down?** (RTO). See [High Availability](#/ch/high-availability).

> [!mistake] A replica is not a backup
> If somebody deletes all orders, the replica deletes them too, one second later. You need both.

## The cleaner: vacuum

When PostgreSQL changes a row, it writes a new one, and the old one stays as rubbish. **Autovacuum** cleans it in the background. Mostly you do not see it. Two situations need your help:

- **One very old open transaction** stops the cleaning in the whole database. Tables grow and grow. This is one more reason for the timeout from above.
- **You delete millions of old rows.** Do it in small parts, for example 10,000 at a time, and not in one night with one command.

## What to watch

| Number | Alarm when | Why |
|---|---|---|
| Free disk space | Less than 20% | A full disk stops the database completely |
| Connections | More than 80% of the limit | The next deploy can be too much |
| Processor | More than 80% for 15 minutes | Look at the slow queries |
| Oldest transaction | Older than 10 minutes | Locks, and no cleaning |
| Delay of the replica | More than 30 seconds | People see old data |
| Age of the last good backup | More than 25 hours | You know why |

> [!exercise] Four calls at night
> What do you look at first?
>
> 1. "Since the new version at 14:00, the shop is slow. The processor of the database is at 95%."
> 2. "Nothing works any more. A colleague is just adding a column."
> 3. "We doubled the containers for Black Friday. Now we see `too many clients`."
> 4. "Somebody deleted all orders from today at 16:42."
>
> **Answers:** 1. `pg_stat_statements`, sorted by total time. A new query without an index is probable. Go back to the old version first, then add the index. 2. `pg_blocking_pids`. The `ALTER TABLE` waits for a long query, and all others wait behind it. End the `ALTER TABLE`, and repeat it later with `lock_timeout`. 3. Fewer connections for each container now, a pool such as PgBouncer or RDS Proxy after that. 4. Stop the app from writing more wrong data. Restore to a **new** database at 16:41, and copy the missing orders back. Never write over the old one.

## Clean up

```bash
docker rm -f big-db
```

## Summary

- `EXPLAIN ANALYZE` shows how a query works. `Seq Scan` on a big table with few results means: an index is missing.
- One index made this query 230 times faster. Look there before you pay for a bigger server.
- Set `lock_timeout`, `statement_timeout` and `idle_in_transaction_session_timeout`.
- Use a pool, small roles, and a backup that you really restore.

```quiz
Q: What does "Rows Removed by Filter: 666662" tell you?
A: The database read many rows that it did not need. An index on the column of the WHERE would help.
Q: Why is CREATE INDEX CONCURRENTLY better in production?
A: The normal form blocks all writing to the table until it is ready. CONCURRENTLY needs longer, but the app can go on.
Q: You have a read replica. Do you still need backups?
A: Yes. A wrong delete arrives at the replica too, about one second later.
```
