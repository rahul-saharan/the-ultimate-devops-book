# Aurora: SQL That Scales

**Aurora** is a database made by AWS. Your app talks to it exactly like PostgreSQL or MySQL, but the inside is different. The storage is separate from the server and keeps **six copies** of your data in three zones.

## Why choose Aurora?

| | RDS PostgreSQL | Aurora PostgreSQL |
|---|---|---|
| Copies of data | 1, or 2 with Multi-AZ | 6, in 3 zones, always |
| Storage | You choose the size | Grows by itself |
| Read replicas | Up to 15, each with its own disk | Up to 15, sharing the same storage |
| If the main server breaks | Usually 1 to 2 minutes | Often under 30 seconds with a replica |
| Price for small apps | Lower | Higher |

```arch
title: Many servers, one shared storage
size: 5.8x3
node: r1 "Reader 1" 0.4,0 aurora
node: w "Writer" 2.4,0 aurora
node: r2 "Reader 2" 4.4,0 aurora
node: st "Shared storage|6 copies, 3 zones" 2.4,1.6 disk:purple
edge: r1 > st bl
edge: w > st "writes"
edge: r2 > st br
step: w > st | Only the **writer** changes data. The storage keeps 6 copies in 3 zones.
step: r1 > st | The **readers** read from the same storage. So they need no own copy, and a new reader is ready in minutes.
step: r2 > st | The writer dies? A reader becomes the writer, usually in under 30 seconds.
```

> [!key] When to use it
> Start with RDS. Move to Aurora when you need faster failover, many readers, or storage that grows by itself. The move is not hard, because your app speaks the same language.

## Two addresses

An Aurora **cluster** gives you two addresses:

- **Writer endpoint:** for writing.
- **Reader endpoint:** shares reads between all readers.

If the writer breaks, a reader becomes the writer, and the writer address moves to it by itself.

## Aurora Serverless

With normal Aurora you choose a server size. With **Aurora Serverless v2** the size changes by itself.

> [!jargon] ACU
> An **ACU** (Aurora capacity unit) is about 2 GB of memory with matching processor power. You set a minimum and a maximum number, for example 0 to 4. You pay for each second.

```bash
aws rds create-db-cluster \
  --db-cluster-identifier my-cluster \
  --engine aurora-postgresql \
  --serverless-v2-scaling-configuration MinCapacity=0,MaxCapacity=4 \
  --master-username appadmin --manage-master-user-password \
  --storage-encrypted

aws rds create-db-instance \
  --db-instance-identifier my-cluster-1 \
  --db-cluster-identifier my-cluster \
  --engine aurora-postgresql \
  --db-instance-class db.serverless
```

With `MinCapacity=0`, the database can **pause** when nobody uses it. You then pay only for storage. The first request after a pause waits several seconds, usually about 15.

> [!cost] Good for test, not always for production
> - **Test database used 3 hours a day:** Serverless with minimum 0 is excellent.
> - **Production, busy all day:** a normal server with a [Database Savings Plan](#/ch/ways-to-pay) is often cheaper.
> - **Always set a maximum.** One bad query can push the size up, and the maximum limits the cost.

## The two storage prices

| Type | You pay for | Choose it when |
|---|---|---|
| **Aurora Standard** | Storage, plus every million reads and writes to storage (I/O) | Normal apps |
| **Aurora I/O-Optimized** | Higher storage and server price, but no I/O charge | I/O is more than about 25% of your Aurora bill |

Look at your bill. If the line with **StorageIOUsage** is large, compare the two.

## Aurora DSQL

**Aurora DSQL** is a newer, fully serverless SQL database. There is no server size at all, and it can work in several Regions at the same time. It speaks the PostgreSQL language but does not support every PostgreSQL feature. Consider it for new apps that need very high availability. For a normal first project, RDS is easier.

## Global database

**Aurora Global Database** copies data to other Regions, usually in under one second. It is for apps with users on several continents or very strict disaster plans. It adds the cost of servers and storage in each Region, plus charges for the copied writes.

> [!mistake] Choosing Aurora for a small blog
> A tiny `db.t4g.micro` on RDS costs about $14 a month with storage. Aurora does not have such a small normal server. For a small app that is always on, RDS is cheaper.

## Clean up

Delete the server first, then the cluster:

```bash
aws rds delete-db-instance --db-instance-identifier my-cluster-1
aws rds delete-db-cluster --db-cluster-identifier my-cluster --skip-final-snapshot
```

> [!exercise] Aurora or RDS?
> 1. A blog with 300 visitors a day, always online, as cheap as possible
> 2. A test database that is used on workdays for three hours
> 3. A shop with twelve reading services, and a failover must be very fast
> 4. An Aurora bill: servers $180, storage $20, I/O $310. What do you check?
>
> **Answers:** 1. RDS with a small server. The smallest Aurora costs more. 2. Aurora Serverless v2 with minimum 0. It sleeps when nobody asks. The first request in the morning waits about 15 seconds. 3. Aurora: up to 15 readers on the same storage, and a failover in under a minute. 4. *I/O-Optimized*: servers and storage cost more, but I/O costs nothing. A simple rule: it is cheaper when I/O is over 25% of the Aurora bill. Here it is 60%.

## Summary

- Aurora speaks PostgreSQL or MySQL, with six copies of your data.
- It gives faster failover and shared storage for readers.
- Serverless v2 changes its size, and can pause at zero.
- For small apps that are always on, RDS is usually cheaper.

```quiz
Q: How many copies of your data does Aurora keep?
A: Six, in three Availability Zones.
Q: A test database is used only a few hours each day. What is a good choice?
A: Aurora Serverless v2 with a minimum of 0, so it pauses when idle.
Q: Your Aurora bill has a very large I/O line. What should you compare?
A: Aurora I/O-Optimized, which has no I/O charge.
```
