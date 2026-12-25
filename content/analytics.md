# Data Analytics: Athena, Glue, Kinesis and Redshift

Your app creates data all day: orders, clicks, logs. How do you ask questions like "Which product sold best last month?" You could ask your main database. But a heavy question can make the shop slow for everyone. So we copy the data to a place made for questions.

## The big picture

```arch
title: From raw events to a chart
size: 6.4x2.9
node: a "Kinesis, Firehose|events arrive" 0,0 firehose
node: c "Database|export" 0,1.5 rds
node: b "S3|all data lives here" 1.8,0.75 s3
node: d "Glue|clean, list tables" 3.3,0.75 glue
node: e "Athena|ask with SQL" 4.9,0 athena
node: f "Redshift|many big questions" 4.9,1.5 redshift
edge: a > b
edge: c > b
edge: b > d
edge: d > e
edge: d > f
step: a > b | Clicks, orders and logs arrive all day, and are saved in S3. This is cheap.
step: b > d | Glue cleans the data, and remembers which tables exist.
step: d > e | For some questions a day: Athena. You pay for each question.
step: d > f | For many heavy questions all day: Redshift.
```

> [!jargon] Data lake
> A **data lake** is a simple idea: put all your data as files in one S3 bucket, and let different tools read it.

| Service | Simple meaning |
|---|---|
| **Athena** | Ask questions with SQL about files in S3. No server. |
| **Glue** | Keeps the list of tables (the **Data Catalog**), and cleans data |
| **Kinesis Data Streams** | A river of events that several programs can read |
| **Data Firehose** | Takes events and saves them to S3. The simple one. |
| **Redshift** | A large database only for analysis (a data warehouse) |
| **QuickSight** | Charts and dashboards. AWS now offers it as part of **Amazon Quick**. |

**Start with S3 and Athena.** Add the others only when you need them.

## Athena: your first question in 10 minutes

### 1. Put a file in S3

```text file=orders.csv
order_id,day,country,amount
1,2026-12-01,IN,20.50
2,2026-12-01,DE,99.00
3,2026-12-02,IN,15.00
```

```bash
aws s3 cp orders.csv s3://my-data-111122223333/orders/orders.csv
```

### 2. Tell Athena what the columns are

Open the Athena console. The first time, choose a bucket for the results. Then run each of these:

```sql
CREATE DATABASE shop;
```

```sql
CREATE EXTERNAL TABLE shop.orders (
  order_id int,
  day      string,
  country  string,
  amount   double
)
ROW FORMAT DELIMITED FIELDS TERMINATED BY ','
LOCATION 's3://my-data-111122223333/orders/'
TBLPROPERTIES ('skip.header.line.count' = '1');
```

"External" means that the data stays in your file. Athena only knows how to read it.

### 3. Ask

```sql
SELECT country, count(*) AS orders, sum(amount) AS total
FROM shop.orders
GROUP BY country
ORDER BY total DESC;
```

```output
country   orders   total
DE        1        99.0
IN        2        35.5
```

You just analyzed data without any server.

## Make it cheap and fast

Athena costs **$5 for each TB that it reads**. So read less.

| Trick | Why it helps |
|---|---|
| **Parquet** and not CSV | Parquet stores columns separately. Athena reads only the columns you ask for. |
| **Compress** the files | Smaller files, less to read |
| **Partitions** | Folders such as `day=2026-12-01/`. Athena opens only the days you need. |
| **No `SELECT *`** | Ask only for the columns you need |
| **Not too many tiny files** | Files of 100 MB or more are better |

Athena can change CSV to Parquet with one query:

```sql
CREATE TABLE shop.orders_fast
WITH (format = 'PARQUET', partitioned_by = ARRAY['day']) AS
SELECT order_id, country, amount, day
FROM shop.orders;
```

100 GB of CSV costs about $0.49 for each question. As Parquet with partitions, the same question often reads 5 GB or less: **$0.02**.

> [!cost] Set a limit
> A dashboard that runs the $0.49 question every minute costs over **$21,000 a month**. In Athena, open your **workgroup** and set a limit for **data usage per query**, for example 100 GB. A question that reads more is stopped.

> [!tip] Tables that you can change
> Normal files are hard to update. **Apache Iceberg** tables let you use `UPDATE` and `DELETE` in S3. **S3 Tables** is a type of bucket that looks after Iceberg tables for you.

## Glue

- **Crawler:** looks at your files and creates the tables for you. It costs $0.44 per DPU-hour, for some minutes. Do not run it every five minutes.
- **ETL jobs:** programs in Python or Spark that clean large data. (**ETL** means extract, transform, load.)
- **Data Catalog:** the list of tables. The first million objects are free.

For small jobs under 15 minutes, a [Lambda](#/ch/lambda) function is simpler and cheaper.

## Kinesis and Firehose

| | **Data Firehose** | **Kinesis Data Streams** |
|---|---|---|
| Idea | A pipe into S3 | A river that many can read |
| Code needed | None | You write readers |
| Speed | About a minute | Under a second |
| Read old events again | No | Yes |
| Use it for | Saving logs and clicks | Live prices, fraud checks |

**Start with Firehose.** Many people build a stream and only need a pipe.

If your team already uses **Kafka**, look at **Amazon MSK**. It is powerful, and it is not cheap.

## Redshift

Redshift is for **many people with many heavy questions** every day, over terabytes.

- **Redshift Serverless:** starts when someone asks, and you pay for the seconds. Set a maximum.
- **Provisioned:** servers that always run.

| Question | Athena | Redshift |
|---|---|---|
| Some questions a day | **Yes** | Too much |
| 50 people with dashboards all day | Slow and costly | **Yes** |
| Setup | Nothing | Some |
| You pay for | Data read | Time running |

> [!warning] A forgotten Redshift cluster
> A provisioned cluster runs day and night, also when nobody asks anything. Pause it at night, or use Serverless.

## Copy data from your database

- **Zero-ETL:** Aurora, RDS and DynamoDB can copy data to Redshift by themselves, with no code.
- **Export to S3:** a DynamoDB table or an RDS snapshot can be written to S3 as files.
- **DMS:** a service to move or copy databases.

## What does it cost? A small company

| Part | Per month |
|---|---|
| 200 GB in S3 | $4.60 |
| Athena, 300 questions with 5 GB each | $7.32 |
| Glue crawler, 10 minutes a day | about $4.50 |
| **Total** | **about $16** |

## Clean up

In Athena, run `DROP DATABASE shop CASCADE;`. This removes the table names, not the files. Then delete the files:

```bash
aws s3 rm s3://my-data-111122223333/ --recursive
```

> [!exercise] Pay less for the same answer
> 1. A table has 2 TB of CSV. A query reads everything. What does it cost, at $5 for each TB?
> 2. The same data in Parquet has 300 GB, and the query needs only 2 of 20 columns. About how much does it cost now?
> 3. It is also cut into days, and you ask only for yesterday (1 of 365 days). And now?
> 4. A dashboard asks the same question every minute. What do you change?
>
> **Answers:** 1. $10 for each run. 2. It reads about 30 GB: $0.15. 3. Less than 100 MB: a small part of one cent. Athena counts at least 10 MB for each query. 4. 1,440 runs a day. Keep the result for one hour (*query result reuse*), or calculate a small table one time each hour. Ask who really looks at it every minute.

## Summary

- Put data in S3, and ask questions with Athena.
- Parquet, compression and partitions make it up to 20 times cheaper.
- Set a limit per query in the workgroup.
- Firehose is a pipe, Kinesis is a river, and Redshift is for heavy daily analysis.

```quiz
Q: What do you pay for in Athena?
A: For the data it reads: $5 per TB.
Q: Why is Parquet cheaper than CSV?
A: Athena reads only the columns it needs, and the files are smaller.
Q: You only want to save click events in S3. Firehose or Kinesis Data Streams?
A: Firehose.
```
