# Which Database Should I Use?

A **database** stores information so you can find it and change it quickly. AWS has more than ten. You will probably need only one or two.

## The short answer

> [!key] If you are not sure
> Use **PostgreSQL on RDS**. It can do almost everything, many people know it, and you can move later.

## Two big families

**SQL (relational)** stores data in tables with rows and columns, like Excel sheets that are connected.

| id | name | city |
|---|---|---|
| 1 | Asha | Pune |
| 2 | Ravi | Delhi |

You can ask any question: "Show all orders above 500 from users in Pune last month."

**NoSQL** stores items without fixed columns. It is very fast when you know the key: "Give me user 1." It is not good at questions you did not plan.

| | SQL | NoSQL (DynamoDB) |
|---|---|---|
| Questions | Any question, any time | Only the ones you planned |
| Shape of data | Fixed columns | Free |
| Growth | Up to a very big server | Almost no limit |
| Paying when idle | Usually yes | No, with on-demand |
| Best for | Shops, money, reports, most apps | Sessions, carts, games, very big scale |

## Decision map

```mermaid
flowchart TD
    A{Do you need reports and<br/>many kinds of questions?} -- Yes --> B{Very big, or needs<br/>very fast failover?}
    B -- No --> RDS[RDS PostgreSQL or MySQL]:::hl
    B -- Yes --> AUR[Aurora]
    A -- "No, I always look up by key" --> DDB[DynamoDB]:::hl
```

## The AWS database list

| Service | Type | Use it for |
|---|---|---|
| **RDS** | SQL | Normal apps |
| **Aurora** | SQL, faster and bigger | Growing companies |
| **DynamoDB** | NoSQL key-value | Serverless apps, very large scale |
| **ElastiCache** | Cache in memory | Making other databases faster |
| **Redshift** | Data warehouse | Big reports on years of data |
| **OpenSearch** | Search | Search boxes, log search |
| **DocumentDB** | Documents, MongoDB style | Moving from MongoDB |
| **Neptune** | Graph | Friends of friends, fraud |

## What do they cost for a small app?

| Choice | Smallest useful setup | Per month |
|---|---|---|
| RDS PostgreSQL | `db.t4g.micro`, 20 GB | $11.68 + $2.30 = **$13.98** |
| RDS with standby (Multi-AZ) | The same, two zones | **$27.96** |
| DynamoDB | 1 million writes, 5 million reads, 5 GB | **$1.25** |
| PostgreSQL on your own EC2 | `t4g.micro`, 20 GB | $6.13 + $1.60 = **$7.73**, plus your time |

> [!mistake] Running a database on EC2 to save $6
> You then do the backups, updates, security and repairs yourself. One bad night costs more than a year of RDS. Do it only to learn.

## Three rules for every database

1. **Private subnet.** Never open it to the internet.
2. **Backups on**, and tested.
3. **Right size.** Start small, watch it, then grow.

## Can I use two databases?

Yes. Many apps use PostgreSQL for the main data and a cache for speed. But each database is one more thing to pay for, back up and learn. Add the second one only when the first one has a real problem.

> [!exercise] Which database?
> 1. A shop with orders, customers, and a report each month
> 2. A game: save the points of 5 million players, read by player ID
> 3. A search box: "red shoes size 42", with typing mistakes
> 4. A small tool for five colleagues, used two hours a day, as cheap as possible
> 5. The front page asks the database for the same ten products 500 times a second.
>
> **Answers:** 1. PostgreSQL on RDS. Orders and customers belong together, and reports need free questions. 2. DynamoDB. One key, one answer. 3. OpenSearch, filled from the main database. For a small shop, the text search of PostgreSQL is enough. 4. DynamoDB or Aurora Serverless with a pause. Both cost almost nothing when nobody works. 5. No new main database. Put a cache in front, or let CloudFront keep the answer for one minute.

## Summary

- SQL answers any question. NoSQL is very fast for planned questions.
- PostgreSQL on RDS is a good first choice.
- DynamoDB is great for serverless apps, and costs almost nothing when idle.
- Do not run your own database on EC2 only to save a few dollars.

```quiz
Q: You build an online shop with reports. SQL or NoSQL?
A: SQL, for example RDS PostgreSQL. You will need many kinds of questions.
Q: Which option costs almost nothing when nobody uses the app?
A: DynamoDB with on-demand capacity.
Q: Why is a database on EC2 not really cheaper?
A: You must do backups, updates, security and repairs yourself.
```
