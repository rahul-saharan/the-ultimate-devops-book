# One App 5: Change the Database While People Buy

New code is easy: if it is bad, you go back. A **database** is different. There is only one, all copies use it at the same time, and what you delete is gone.

This chapter shows the most useful trick for databases: **expand and contract**. First the wrong way, with real numbers. Then the right way.

## The wish

The table `orders` has a column `cents`. A new colleague asks: "Cents of what? One book? Everything? With shipping?" They are right. The column should be called **`total_cents`**.

In a small program, this is one line. In a shop that never closes, it is a trap.

## The wrong way: just rename it

```sql file=wrong/002-rename.sql
ALTER TABLE orders RENAME COLUMN cents TO total_cents;
```

And the code uses the new name. All tests are green! I released it in the test environment, while my program bought 20 books each second:

```output
{ '201': 508, '500': 283 }
```

**283 of 791 orders failed.** Why? Because for some seconds, old and new copies run at the same time:

```arch
title: Two versions, one database
size: 6.2x3.1
node: mig "Migration|renames at once" 0.35,1.05 file:orange
node: db "Database|only total_cents" 2.55,1.05 db
node: old "Old copy|writes cents" 4.65,0.2 box:red
node: new "New copy|not ready yet" 4.65,1.9 box:green
edge: mig > db "1"
edge: old > db "2: error" bad
edge: new > db "3" dashed ok
step: mig > db | **First the migration.** The column has a new name at once.
step: old > db | **The old copies still run**, and they serve all customers. They write into `cents`. This column does not exist any more: error 500.
step: new > db | **Seconds later** the new copies are ready, and it works again.
```

"Then I start the new code first!" Then the new code writes `total_cents`, which does not exist **yet**. Also an error. There is no right order for one step.

> [!key] The rule
> During each release, **two versions** of your code run at the same time. So the database must always fit to **both**: the version of today and the version before.

## The right way: four small steps

```arch
title: Expand, move, contract
size: 6.4x3.6
node: v5 "v5: expand|new column, write both" 0.35,0.3 box:blue
node: v6 "v6: move|copy old rows, read new" 2.15,0.3 box:blue
node: v7 "v7: let go|write only new" 3.95,0.3 box:blue
node: v8 "v8: contract|delete old column" 5.05,2.2 box:green
node: t1 "cents|total_cents (empty)" 0.35,2.2 table
node: t2 "cents|total_cents (full)" 2.15,2.2 table
node: t3 "cents (unused)|total_cents" 3.65,2.2 table
edge: v5 > v6
edge: v6 > v7
edge: v7 > v8 "wait a day"
edge: v5 > t1
edge: v6 > t2
edge: v7 > t3
```

| Step | Database | Code | Fits to the version before? |
|---|---|---|---|
| **v5** | New column, may be empty | Writes **both**, reads the old one | Yes: v4 does not know the new column, and that is allowed |
| **v6** | Copy the old rows | Writes both, reads the **new** one | Yes: v5 writes both |
| **v7** | Nothing | Writes only the **new** one | Yes: v6 reads the new one |
| **v8** | Delete the old column | Nothing | Yes: v7 does not use it |

Four releases for one new name. It sounds like a lot. But each one is tiny, and after each one you can **stop, wait, or go back**.

### v5: write both

```sql file=migrations/002-total-cents-add.sql
ALTER TABLE orders ADD COLUMN total_cents integer;
```

In `src/app.mjs`:

```diff
-      'INSERT INTO orders (book_id, count, cents) VALUES ($1, $2, $3) RETURNING id', ...
+      'INSERT INTO orders (book_id, count, cents, total_cents) VALUES ($1, $2, $3, $3) RETURNING id', ...
```

### v6: copy, and read the new one

```sql file=migrations/003-total-cents-fill.sql
UPDATE orders SET total_cents = cents WHERE total_cents IS NULL;
ALTER TABLE orders ALTER COLUMN cents DROP NOT NULL;
```

The second line prepares v7: the old column may be empty from now on.

```diff
-  'SELECT count(*)::int AS orders, coalesce(sum(cents), 0)::int AS cents FROM orders'
+  'SELECT count(*)::int AS orders, coalesce(sum(total_cents), 0)::int AS cents FROM orders'
```

### v7: stop writing the old one

```diff
-      'INSERT INTO orders (book_id, count, cents, total_cents) VALUES ($1, $2, $3, $3) RETURNING id', ...
+      'INSERT INTO orders (book_id, count, total_cents) VALUES ($1, $2, $3) RETURNING id', ...
```

One test looks into the table, so change `cents` there too: `SELECT count, total_cents FROM orders ...`

### v8: clean up

```sql file=migrations/004-total-cents-finish.sql
ALTER TABLE orders DROP COLUMN cents;
ALTER TABLE orders ALTER COLUMN total_cents SET NOT NULL;
```

## Does it work?

I released all four versions one after the other, in 70 seconds, while my program was buying:

```output
v5 after 17 s: {"orders":414}
v6 after 18 s: {"orders":786}
v7 after 17 s: {"orders":1132}
v8 after 17 s: {"orders":1477}

{ '201': 1881 }
```

**1,881 orders, not one lost.** The column has a new name, and nobody noticed.

Do it yourself: four branches, four pull requests, four releases. Leave `node tools/shop.mjs http://localhost:8080 3600` running in a second window.

## The mistake that I made myself

The first time I tried it, the "right" way also lost **339 orders**. All of them in the last step. Kubernetes said "rollout complete" long before. So who still wrote into `cents`?

```arch
title: "Complete" is not "gone"
size: 6.3x3
node: c "Customer|one long connection" 0.25,1 browser
node: v6 "Old copy v6|still answers" 2.45,0.2 box:orange
node: v7 "New copies v7|should answer" 2.45,1.8 box:green
node: db "Database|cents deleted" 4.65,1 db
edge: c > v6
edge: c > v7 dashed
edge: v6 > db "error" bad
edge: v7 > db "" ok
```

The old copies had got the message "please stop". But browsers and programs **keep a connection open** and use it again and again. A busy connection was never free, so the old copy went on for 20 more seconds. In this time, v8 deleted the column.

Two things repair it:

**1. The app says goodbye.** You have this line since chapter 1, in `src/main.mjs`. I added it after this accident:

```js
app.prependListener('request', (req, res) => res.setHeader('connection', 'close'));
```

It answers the request, and tells the client: "this was the last time, please connect again". The next connection goes to a new copy.

**2. Wait before you delete.** Between v7 and v8, wait at least a day. Not only for old copies. After v8, you **cannot go back** to v6: the column is gone. Up to v7, going back is always possible.

> [!best] Test like this
> I found this mistake only because a program was buying the whole time and counted the errors. Without it, I would have written "no order is lost" into this book, and it would have been wrong. Do not believe that a release is smooth. **Count.**

## Other changes, same idea

| You want to | Wrong | Right |
|---|---|---|
| Delete a column | Code and column in one release | First code that does not use it, a day later the column |
| A column that must be filled (`NOT NULL`) | `ADD COLUMN x NOT NULL` without a default | Add it empty, write it, fill the old rows, then `SET NOT NULL` |
| Cut one table into two | One big night | Write into both, copy, read from the new one, delete |
| Another type, `integer` to `bigint` | `ALTER COLUMN TYPE` on a big table | New column with the new type, then as above |
| Change the database product | Switch it off on Sunday | Copy all the time with [DMS](#/ch/migration), then switch |

## Big tables: be careful with locks

Our table has some thousand rows. With 100 million rows, some commands **stop everybody** until they are done. This is for PostgreSQL:

| Command | On a big table |
|---|---|
| `ADD COLUMN x integer` | Fast |
| `ADD COLUMN x integer DEFAULT 0` | Fast (since version 11) |
| `DROP COLUMN x` | Fast |
| `CREATE INDEX` | **Nobody can write** while it runs. Take `CREATE INDEX CONCURRENTLY`. |
| `ALTER COLUMN TYPE` | Often writes the whole table again. **Nobody can read or write.** |
| `SET NOT NULL` | Reads the whole table, and stops everybody in this time |
| `UPDATE` of all rows at once | Long lock, and much waste. Do 10,000 rows, then a short break, then the next. |

Even a fast command can be dangerous: it waits for a slow query, and **everybody else waits behind it**. So let it give up early, and try again later. Put this as the first line into your migrations:

```sql
SET LOCAL lock_timeout = '3s';
```

If it does not get the lock in 3 seconds, the migration fails, the app is not touched, and Argo CD tries again.

> [!mistake] A migration that goes back
> Many tools have "up" and "down" migrations. In production, "down" is almost never used: it would delete new data. If something is wrong, write the **next** migration that repairs it. Always forward.

## Before each change: a safety net

1. **A backup**, and you have really tried to restore it. See [Backups](#/ch/efs-backup).
2. **Try it on a copy** of the real database, with the real size. Measure how long it takes.
3. **One change** for each release. Never a new column and a big new feature together.
4. **A program that counts** errors while you do it.

> [!cost] What does the careful way cost?
> A few hours of work, and about a day of waiting. The other way: the shop is closed on Sunday from 2 to 6, three people work at night, and if it goes wrong, longer. This is why "maintenance windows" are disappearing.

> [!exercise] Try it yourself
> 1. The column `title` in `books` should become two columns: `title` and `subtitle`. Write down the steps.
> 2. After v6 you find a mistake in v6. Can you go back to v5? And after v8 back to v7?
> 3. Why is "v7 and v8 in one release" dangerous?
>
> **Answers:** 1. Add `subtitle`, may be empty. Code writes and reads it, and accepts "empty". Fill the old rows. Here nothing is deleted, so there is no last step. 2. Yes, v5 reads `cents`, and v6 still writes it. From v8 to v7 also yes: v7 does not use `cents`. But not to v6. 3. The migration deletes the column first, while the copies of v6 still write into it.

## Summary

- During a release, two versions run at the same time. The database must fit to both.
- Expand and contract: add the new, write both, move, read the new, stop the old, delete.
- "Rollout complete" does not mean that the old copies are gone.
- Delete a day later. It is the only step without a way back.
- Count errors while you change. That is the only proof.

```quiz
Q: Why does a simple rename break the shop for some seconds?
A: The migration runs first. The old copies still serve customers and use the old name. Until the new copies are ready, each order fails.
Q: Which step has no way back, and what do you do because of it?
A: Deleting the old column. So wait at least a day before it, until you are sure that nobody uses it.
Q: Why does the app send "connection: close" when it stops?
A: Clients keep connections open and use them again. The answer tells them to connect anew, and then they reach a new copy. Otherwise the old copy lives on for many seconds.
```
