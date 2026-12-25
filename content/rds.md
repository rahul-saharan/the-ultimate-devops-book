# RDS: Managed SQL Databases

**RDS** (Relational Database Service) runs a SQL database for you. You choose PostgreSQL, MySQL, MariaDB, SQL Server, Oracle or Db2. AWS does the installation, updates, backups and repairs. You still design tables and write queries.

## Who does what

| Job | On EC2 | On RDS |
|---|---|---|
| Install and update the system | You | AWS |
| Automatic backups | You | AWS |
| Replace a broken server | You | AWS |
| Design tables, write queries | You | You |
| Choose the size | You | You |
| Log in to the server itself | You can | You cannot |

## Multi-AZ and read replicas

People mix these up. They solve different problems.

| | **Multi-AZ** | **Read replica** |
|---|---|---|
| Purpose | **Safety** | **Speed** |
| What it is | A hidden standby copy in another zone | A copy that your app can read from |
| Can the app read it? | No (in the normal two-zone type) | Yes |
| If the main database breaks | The standby takes over, usually in 1 to 2 minutes | You must act yourself |
| Cost | About 2 times | One more database each |

```arch
title: A standby is for safety, a replica is for speed
size: 6.2x3
node: app "App" 0,0.1 container:blue
node: p "Main database|zone A" 2.4,0.1 rds
node: s "Standby|zone B, waits" 5,0.1 r_standby
node: r "Read replica|for reading" 2.4,1.7 rds
node: rep "Reports" 0,1.7 chart:orange
edge: app > p "read, write"
edge: p > s "copies at once"
edge: p > r "a little later" dashed
edge: rep > r "only read"
step: app > p | The app reads and writes in the main database.
step: p > s | **Multi-AZ:** each change is copied at once. If the main database dies, the standby takes over. In the normal setup you cannot read from it.
step: p > r | **Read replica:** gets the changes a little later, usually in less than one second.
step: rep > r | Heavy reports read from the replica. The shop does not become slow.
```

> [!key] Simple rule
> Production: **Multi-AZ on**. Test: **Multi-AZ off**, because it doubles the price.

## Hands-on: a small PostgreSQL

First the page in the console. Here, one wrong click costs the most money in this book, so look carefully:

```screen
path: Aurora and RDS > Databases > Create database
title: Create a database
radio: *Standard create {1} | Easy create
panel: Engine options
tiles: Aurora (PostgreSQL) | *PostgreSQL {2} | MySQL | MariaDB | Oracle | SQL Server
panel: Templates
tiles: Production {3} | Dev/Test | *Sandbox {4}
panel: Settings
input: DB instance identifier = shop-db
input: Master username = postgres
radio: *Managed in AWS Secrets Manager {5} | Self managed
panel: Instance configuration
select: DB instance class = db.t4g.micro {6}
panel: Storage
input: Allocated storage = 20 GiB, gp3
check: *Enable storage autoscaling {7}
panel: Connectivity
select: Public access = No {8}
panel: Additional configuration
input: Backup retention period = 7 days {9}
check: *Enable deletion protection {10}
side: Estimated monthly costs {11}
info: DB instance = $11.68
info: Storage = $2.30
info: Total = $13.98
end:
buttons: Cancel | !Create database
---
1. [+] **Standard create.** Shows all settings. **Easy create** hides some that cost money.
2. **Engine.** PostgreSQL is a good choice for new apps.
3. [$] **Production.** Chooses large servers in two or three zones. Easily **several hundred dollars** a month. Do not click it for practice.
4. [+] **Sandbox.** The small setup for learning. On the free plan it has the name **Free tier**.
5. [+] **Secrets Manager.** AWS makes a password and changes it regularly. It costs $0.40 a month.
6. [$] **Class.** The size of the server. Look at it, also when you chose a template.
7. **Storage autoscaling.** The disk grows when it is nearly full. Set a maximum. It can never become smaller.
8. [!] **Public access: No.** A database never belongs on the internet.
9. **Backups.** With 0 days, there are no automatic backups.
10. [+] **Deletion protection.** For real data. For practice, leave it off, so that you can clean up.
11. [$] **Estimated monthly costs.** Read this number before you press the orange button. If you see $400, something above is wrong.
```

And the same small database with commands:

```bash
aws rds create-db-instance \
  --db-instance-identifier my-app-db \
  --engine postgres \
  --db-instance-class db.t4g.micro \
  --allocated-storage 20 --storage-type gp3 \
  --master-username appadmin \
  --manage-master-user-password \
  --backup-retention-period 7 \
  --storage-encrypted \
  --no-publicly-accessible \
  --vpc-security-group-ids sg-0db12345

aws rds wait db-instance-available --db-instance-identifier my-app-db

aws rds describe-db-instances --db-instance-identifier my-app-db \
  --query "DBInstances[0].Endpoint.Address" --output text
```

`--manage-master-user-password` creates the password for you and keeps it in Secrets Manager ($0.40 a month). You never type a password into a file.

Connect from a server in the same VPC:

```bash
psql "host=my-app-db.abc123.us-east-1.rds.amazonaws.com user=appadmin dbname=postgres sslmode=require"
```

## Backups

- **Automatic backups:** one each day, plus a record of every change. You can go back to **any second** in the last days you keep (up to 35 days). This is called **point-in-time restore**.
- **Manual snapshots:** you make them, and they stay until you delete them.

A restore always creates a **new** database. Your app must then use the new address.

> [!warning] Before you delete a database
> Automatic backups are normally deleted together with the database. Make a **final snapshot** first, unless it is only a test.

## What does it cost?

PostgreSQL in Virginia, one zone:

| Type | Memory | Per hour | Per month | Multi-AZ per month |
|---|---|---|---|---|
| `db.t4g.micro` | 1 GB | $0.016 | $11.68 | $23.36 |
| `db.t4g.small` | 2 GB | $0.032 | $23.36 | about $47 |
| `db.t4g.medium` | 4 GB | $0.065 | $47.45 | about $94 |
| `db.m7g.large` | 8 GB | $0.168 | $122.64 | about $245 |

Also:

- Storage (gp3): **$0.115** per GB-month. With Multi-AZ: $0.23.
- Backups: free up to the size of your databases. Above that, **$0.095** per GB-month.

> [!cost] Four RDS money traps
> 1. **A stopped database starts again by itself after 7 days.** AWS does this for updates. If you forget, you pay.
> 2. **Storage can grow but not shrink.** Turn on storage autoscaling with a maximum, and do not start with 500 GB.
> 3. **Old versions cost extra.** When your PostgreSQL or MySQL version is too old, RDS moves it to **Extended Support** and adds a charge for each vCPU-hour. Upgrade before that date.
> 4. **Manual snapshots stay forever.** Delete old ones.

## Too many connections

Each open connection uses memory. A small database allows only about 100. Many Lambda functions can open hundreds in a second.

Fix: use **RDS Proxy**, which shares a few connections between many users. It costs extra, so use it only when you see this problem.

## Is my database too slow?

Look in this order before you buy a bigger one:

1. Open **CloudWatch Database Insights** and find the slowest queries.
2. Add a missing **index**. This fixes most problems and is free.
3. Add a [cache](#/ch/elasticache) for repeated questions.
4. Then choose a bigger size.

> [!jargon] Index
> An **index** in a database is like the index at the back of a book. You find the page quickly and do not read every page.

## Clean up

```bash
aws rds delete-db-instance --db-instance-identifier my-app-db \
  --skip-final-snapshot --delete-automated-backups
```

> [!exercise] One bad day
> 1. At 14:05, a colleague runs `DELETE FROM orders` without `WHERE`. What do you do?
> 2. You stop a test database on the 1st. On the 15th it is running. Why?
> 3. The shop is slow every Monday at 9:00, when the boss opens a big report. What helps?
> 4. The app reports `too many connections`, but the CPU is at 10%. Is a bigger database the answer?
>
> **Answers:** 1. Restore to 14:04 (*point in time*). This makes a **new** database next to the old one. Copy the lost orders back from there. 2. AWS starts a stopped database after 7 days. For long breaks, make a snapshot and delete it. 3. A read replica for reports, or a report that runs at night. 4. No. The app opens too many connections and does not close them. Use a connection pool, or RDS Proxy. See [Run a Database](#/ch/db-operate).

## Summary

- RDS does backups, updates and repairs. You do tables and queries.
- Multi-AZ is for safety. Read replicas are for speed.
- Keep the database private, encrypted and backed up.
- Remember: a stopped database wakes up after 7 days.

```quiz
Q: You need reports that do not slow down the shop. What do you add?
A: A read replica, and send the report queries to it.
Q: You stopped a test database for a month. Why is there a charge?
A: Storage is always charged, and RDS starts a stopped database again after 7 days.
Q: Your database is slow. What is the first thing to check?
A: The slowest queries and missing indexes, before buying a bigger size.
```
