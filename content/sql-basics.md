# SQL: Talk to a Database

At 3 in the morning, the question is often: "How many orders are missing?" The answer is in the database, and nobody else is awake. **SQL** is the language for asking. It is 50 years old, it is almost English, and the 15 commands in this chapter are enough for most of your work.

## Start your own database

You need Docker. If it is not there yet, look at [Prepare Your Computer](#/ch/your-computer).

```bash
docker run -d --name learn-db -e POSTGRES_PASSWORD=learn -e POSTGRES_DB=shop \
  -p 127.0.0.1:5433:5432 postgres:17
docker exec -it learn-db psql -U postgres -d shop
```

The second command opens **psql**, the terminal of PostgreSQL. You see `shop=#`. Here you type SQL. **Each command ends with a semicolon `;`**.

| In psql | What it does |
|---|---|
| `\dt` | Show all tables |
| `\d orders` | Show the columns of one table |
| `\x` | Show wide results one below the other |
| `\q` | Leave |

> [!mistake] Nothing happens after Enter
> You see `shop-#` with a minus. It waits for the end of the command. Type `;` and press Enter.

## Tables that know each other

A database is a set of tables. A row is one thing: one customer, one order. Each row has an **ID**, and other tables point to it.

```arch
title: Two tables, connected by a number
size: 6.2x2.4
node: c "customers|one row, one person" 0.8,0.2 user:blue
node: o "orders|one row, one order" 4.3,0.2 book:orange
node: k1 "id = 1|Rina" 0.8,1.4 key:blue
node: k2 "customer_id = 1|39.00, paid" 4.3,1.4 key:orange
edge: o > c "customer_id > id"
edge: k2 > k1 "points to"
step: c | Each customer is saved **one time**. The column `id` is the **primary key**: a number that belongs only to this row.
step: o > c | An order does not repeat the name and the email. It keeps only the number of the customer. This is a **foreign key**.
step: k2 > k1 | If Rina changes her email, you change one row, and all her orders are still right.
```

Copy this into psql:

```sql file=shop.sql
CREATE TABLE customers (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text NOT NULL,
  email      text NOT NULL UNIQUE,
  country    text NOT NULL DEFAULT 'DE',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE orders (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id bigint NOT NULL REFERENCES customers (id),
  total       numeric(10,2) NOT NULL CHECK (total >= 0),
  status      text NOT NULL DEFAULT 'new',
  created_at  timestamptz NOT NULL DEFAULT now()
);

INSERT INTO customers (name, email, country) VALUES
  ('Rina', 'rina@example.com', 'IN'),
  ('Omar', 'omar@example.com', 'DE'),
  ('Lena', 'lena@example.com', 'NO');

INSERT INTO orders (customer_id, total, status) VALUES
  (1, 39.00, 'paid'), (1, 80.00, 'paid'), (2, 12.50, 'new'), (1, 5.00, 'cancelled');
```

| Word | Meaning |
|---|---|
| `text`, `bigint`, `numeric(10,2)` | Text, whole number, number with exactly two decimals (for money) |
| `timestamptz` | Date and time, with time zone. Always take this one. |
| `NOT NULL` | Must have a value |
| `UNIQUE` | No two rows with the same value |
| `REFERENCES` | Must exist in the other table |
| `CHECK` | Must fulfil this rule |

These rules are guards. Try to break them:

```sql
INSERT INTO orders (customer_id, total) VALUES (99, 10);
```

```output
ERROR:  insert or update on table "orders" violates foreign key constraint "orders_customer_id_fkey"
DETAIL:  Key (customer_id)=(99) is not present in table "customers".
```

Good! There is no customer 99. The database protects you, also when the app has a bug.

## Ask questions: SELECT

```sql
SELECT id, total FROM orders WHERE status = 'paid' AND total > 50 ORDER BY total DESC LIMIT 10;
```

```output
 id | total
----+-------
  2 | 80.00
```

Read it like a sentence:

| Part | Says |
|---|---|
| `SELECT id, total` | Show these columns |
| `FROM orders` | From this table |
| `WHERE status = 'paid' AND total > 50` | Only rows like this |
| `ORDER BY total DESC` | Biggest first. `ASC` is smallest first. |
| `LIMIT 10` | Not more than ten rows |

Text has **single** quotes. More conditions: `country IN ('DE', 'NO')`, `email LIKE '%@example.com'`, `created_at > now() - interval '1 day'`.

### Count and add: GROUP BY

```sql
SELECT status, count(*), sum(total) FROM orders GROUP BY status ORDER BY 2 DESC;
```

```output
  status   | count |  sum
-----------+-------+--------
 paid      |     2 | 119.00
 cancelled |     1 |   5.00
 new       |     1 |  12.50
```

`GROUP BY status` makes one row for each status. `count`, `sum`, `avg`, `min` and `max` work on each group.

### Put two tables together: JOIN

An order has only a customer number. To see the name, you **join** the tables:

```sql
SELECT c.name, count(o.id) AS orders, coalesce(sum(o.total), 0) AS total
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.name
ORDER BY total DESC;
```

```output
 name | orders | total
------+--------+--------
 Rina |      3 | 124.00
 Omar |      1 |  12.50
 Lena |      0 |      0
```

- `ON o.customer_id = c.id` says how the tables belong together.
- `JOIN` shows only customers **with** orders. `LEFT JOIN` keeps **all** customers. That is why you see Lena.
- `c` and `o` are short names for the tables.
- `coalesce(x, 0)` means: if there is no value, take 0.

### NULL means "unknown"

An empty field is `NULL`. It is not zero, and not an empty text. **Nothing is equal to NULL, not even NULL.** So `WHERE email = NULL` finds nothing. Write `WHERE email IS NULL`.

## Change data, carefully

```sql
UPDATE orders SET status = 'paid' WHERE id = 3;
DELETE FROM orders WHERE id = 4;
```

> [!warning] The most expensive missing word in IT
> `DELETE FROM orders;` without `WHERE` deletes **every order**. It does not ask. It answers `DELETE 4`, and they are gone.

This is how professionals do it. First look, then use a **transaction**:

```sql
SELECT count(*) FROM orders WHERE status = 'cancelled';

BEGIN;
DELETE FROM orders WHERE status = 'cancelled';
-- it says DELETE 1. Is this the number from above?
COMMIT;
```

- `BEGIN` starts the transaction. From now on, only you see your changes.
- `COMMIT` makes them real. `ROLLBACK` takes **everything** back.

Try the shock, and the rescue:

```sql
BEGIN;
DELETE FROM orders;
ROLLBACK;
SELECT count(*) FROM orders;
```

All rows are still there.

> [!key] A transaction is all or nothing
> Take 50 from account A **and** put 50 into account B. If the server dies in the middle, the database takes the first part back. Money never disappears. This promise is the main reason why shops and banks use SQL databases.

## Three habits for production

1. **Do not work on the real database by hand** if a script or a pull request can do it. Then a second person can read it first.
2. **Use a user that can only read** for looking around. [The next database chapter](#/ch/db-operate) shows how to make one.
3. **Never leave an open `BEGIN`.** It holds locks, and other people wait. Finish it, or type `ROLLBACK`.

## Never build SQL from text

This Python line looks harmless:

```python
db.execute(f"SELECT * FROM customers WHERE name = '{name}'")
```

Somebody writes `' OR '1'='1` into the search box. The database gets this:

```sql
SELECT * FROM customers WHERE name = '' OR '1'='1';
```

`'1'='1'` is always true, so the visitor sees **all** customers. This is **SQL injection**, one of the oldest attacks, and it still works every week somewhere. The answer is simple. Send the value separately, and the database never reads it as a command:

```python
db.execute("SELECT * FROM customers WHERE name = %s", (name,))
```

When you review a pull request and see SQL text with `{`, `+` or `${`, stop and ask.

## Changes to tables: migrations

A new version of the app often needs a new column. You do not type this by hand in production. You write a small numbered file, a **migration**, and put it into Git:

```sql file=migrations/002_add_phone.sql
ALTER TABLE customers ADD COLUMN phone text;
```

A tool runs the files in order and remembers which ones are done. Famous tools: Flyway, Liquibase, Alembic (Python), Prisma and Drizzle (JavaScript), Rails and Django have their own. How to do this while people use the shop is a story of its own: [Change the Database While People Buy](#/ch/one-app-5).

## The same language everywhere

PostgreSQL, MySQL, SQL Server, Oracle, SQLite: 90% is the same. SQL also works in places that you do not expect. [Athena](#/ch/analytics) reads files in S3 with it, and your AWS bill can be a table with ten million rows that you ask with SQL.

> [!exercise] Six questions from your boss
> 1. How many customers do we have in each country?
> 2. Which customers have no order?
> 3. What is the average of all paid orders?
> 4. Show the newest order with the name of the customer.
> 5. Omar moved to Norway (`NO`). Change it, and check first that you change only one row.
> 6. Which customers spent more than 100 in paid orders? (New word: `HAVING` is a `WHERE` for groups.)
>
> **Answers:** 1. `SELECT country, count(*) FROM customers GROUP BY country;` 2. `SELECT c.name FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL;` 3. `SELECT avg(total) FROM orders WHERE status = 'paid';` gives 59.50. 4. `SELECT c.name, o.* FROM orders o JOIN customers c ON c.id = o.customer_id ORDER BY o.created_at DESC, o.id DESC LIMIT 1;` 5. `BEGIN; UPDATE customers SET country = 'NO' WHERE email = 'omar@example.com';` It must say `UPDATE 1`. Then `COMMIT;` 6. `SELECT c.name, sum(o.total) FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.status = 'paid' GROUP BY c.name HAVING sum(o.total) > 100;` gives Rina with 119.00.

## Clean up

```bash
docker rm -f learn-db
```

Keep it if you go on with [Run a Database](#/ch/db-operate). It costs nothing.

## Summary

- A table has rows and columns. Keys connect the tables.
- `SELECT … FROM … WHERE … ORDER BY … LIMIT` answers most questions. `GROUP BY` counts, `JOIN` connects.
- Before you change something: count the rows, then `BEGIN`, change, look, `COMMIT`.
- Never put text from users into SQL. Send values separately.

```quiz
Q: What is the difference between JOIN and LEFT JOIN?
A: JOIN shows only rows that have a partner in both tables. LEFT JOIN keeps all rows of the first table, also those without a partner.
Q: You typed DELETE without WHERE inside a BEGIN. What saves you?
A: ROLLBACK. Nothing is final before COMMIT.
Q: Why does WHERE phone = NULL find nothing?
A: NULL means unknown, and unknown is never equal to anything. Write IS NULL.
```
