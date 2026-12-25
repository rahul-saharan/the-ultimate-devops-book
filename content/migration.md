# Moving to the Cloud: Migration

Many cloud jobs are not about new apps. They are about **moving** old ones. A company has 80 servers in a room, and the rent for the room ends next year. This chapter shows how professionals do it.

## Seven ways to move

For each app, choose one of the "7 Rs":

| Way | In simple words | Like moving a house |
|---|---|---|
| **Retire** | Turn it off. Nobody uses it. | Throw away |
| **Retain** | Leave it where it is, for now | Leave it in the old house |
| **Rehost** | Copy the server as it is ("lift and shift") | Put all boxes in the truck |
| **Relocate** | Move a whole VMware system at once | Move the whole house |
| **Repurchase** | Buy a finished product (SaaS) | Buy new furniture |
| **Replatform** | Small changes, for example a managed database | New kitchen, same plan |
| **Refactor** | Write it again for the cloud | Build a new house |

> [!key] Start with the first word: retire
> In almost every company, some of the servers do nothing useful. Turning them off is the cheapest migration of all.

```mermaid
flowchart TB
    A{Does somebody<br/>still use it?} -->|No| R1[Retire]:::ok
    A -->|Yes| B{Can we buy<br/>a good product?}
    B -->|Yes| R2[Repurchase]:::ok
    B -->|No| C{Is time short?}
    C -->|Yes| R3[Rehost now,<br/>improve later]:::hl
    C -->|No| D{Does it change<br/>often?}
    D -->|A little| R4[Replatform]:::ok
    D -->|Very often| R5[Refactor]:::ok
```

## The plan in four phases

```arch
title: A migration in four phases
size: 6x1.4
node: a "1. Look|what do we have?" 0.1,0.1 search:blue
node: b "2. Prepare|accounts, network" 1.7,0.1 office:teal
node: c "3. Move|in small waves" 3.3,0.1 package:orange
node: d "4. Improve|smaller, cheaper" 4.9,0.1 money:green
edge: a > b
edge: b > c
edge: c > d
step: a > b | **Look.** Make a list of all servers, apps, databases and who talks to whom. This takes longer than anybody expects.
step: b > c | **Prepare.** Build a clean base: accounts, network, login, logging, backups. This is a *landing zone*.
step: c > d | **Move.** Start with one small app that nobody will cry about. Then move five, then twenty at a time.
```

### 1. Look

Make a table. For each app: owner, server, database, CPU use, who connects to it, and how long it may be offline. Ask people, and also **measure** the network. There is always a connection that nobody remembers.

### 2. Prepare: the landing zone

- Several accounts: production, test, logs, security ([Organizations](#/ch/organizations))
- Login with the company user
- A network plan **without** overlapping addresses between the office and the cloud
- A private connection: VPN first, Direct Connect later
- Budgets and tags from the first day

### 3. Move in waves

Small apps first. The team learns, and mistakes are cheap. The hardest app comes in the middle, not at the end when the money is gone.

### 4. Improve

After "lift and shift", the cloud is often **more expensive** than the old servers. Why? The servers are too big and run day and night. Now do the work from [Save on Servers](#/ch/save-compute): right sizes, schedules, Savings Plans.

## The tools

| Tool | What it does |
|---|---|
| **AWS Transform** | Finds your servers, plans waves and helps with the move, with AI agents |
| **Application Migration Service (MGN)** | Copies complete servers to EC2 |
| **Database Migration Service (DMS)** | Copies a database while it is running |
| **DataSync** | Copies many files over the network |
| **Snowball** | A box with disks that travels by truck, for huge data. Check first if AWS still offers it to new customers in your country. |

> [!note] Old names in old guides
> AWS Migration Hub and Application Discovery Service end on 31 March 2027. Their work moved to AWS Transform.

## Move a server with MGN

A small program on the old server copies the disk to AWS, again and again, while the server keeps working.

1. Install the agent on the old server.
2. Wait for the first copy. This can take days.
3. Start a **test** server from the copy. Does the app work?
4. Choose a quiet evening. Stop the old app, wait for the last changes, start the final server.
5. Change the DNS to the new server.
6. Keep the old server for two weeks, turned off.

## Move a database with almost no pause

```arch
title: The old database keeps working until the last minute
size: 5.8x2.8
group: "Old data center" 0,0 1.9x2.8 soft
group: "AWS" 2.1,0 3.7x2.8 cloud
node: app "Your app" 0.45,0.25 code:teal
node: old "Old database" 0.45,1.5 db
node: dms "DMS|copies" 2.4,1.5 dms
node: new "RDS|new database" 4.3,1.5 rds
node: app2 "Your app|in AWS" 4.3,0.25 ecs
edge: app > old
edge: old > dms "1. all data"
edge: dms > new "2. each change"
edge: app2 > new
step: old > dms | **DMS** copies all tables. This can take hours. The old app keeps writing.
step: dms > new | Then DMS copies each new change, a second after it happens. Both databases are now the same.
step: app > old | On the evening of the move: stop the old app. Wait until the last change has arrived. Compare the number of rows.
step: app2 > new | Start the app in AWS with the new database. The pause was a few minutes.
```

> [!mistake] Forgetting the way back
> Before the big evening, write down: until what time can we go back, who decides, and how do we do it? After new orders are in the new database, going back is hard.

## How long does the copy take?

Many plans fail because nobody did this small calculation:

| Data | With 100 Mbit/s | With 1 Gbit/s |
|---|---|---|
| 100 GB | About 2.8 hours | About 17 minutes |
| 1 TB | About 28 hours | About 2.8 hours |
| 10 TB | About 12 days | About 28 hours |
| 100 TB | About 116 days | About 12 days |

These numbers use 80% of the line. Your office also needs the line for work, so plan for less.

## What does it cost?

- Data **into** AWS is free.
- **MGN:** free for 90 days for each server. You pay for the small helper servers and disks.
- **DMS:** you pay for the machine that copies, from a few dollars a week for small databases.
- **Two worlds at the same time:** for some months you pay for the old place **and** for AWS. Plan this money.

> [!cost] Ask AWS for help with the money
> The **Migration Acceleration Program** gives credits and experts to companies that move many servers. Ask before you start, not after.

## Checklist for the evening of the move

- [ ] Everyone knows the plan, the time and who decides
- [ ] The test move worked at least once
- [ ] Backup of today, and a tested restore
- [ ] DNS TTL lowered to 60 seconds the day before
- [ ] A list with 10 things to test after the move
- [ ] Alarms are on in the new place
- [ ] The way back is written down
- [ ] A message for the users is ready

> [!exercise] Plan a small move
> A shop has: a WordPress site, a 40 GB MySQL database, a file server with 2 TB, and an old report program that nobody has opened for a year. Choose a way (R) for each.
>
> **One good answer:** WordPress: rehost, or replatform to containers. MySQL: replatform to RDS with DMS. File server: S3 or EFS with DataSync. Report program: retire.

## Summary

- Seven ways: retire, retain, rehost, relocate, repurchase, replatform, refactor.
- Look, prepare, move in small waves, improve.
- MGN copies servers. DMS copies databases while they run.
- Lift and shift alone does not save money. Improve after the move.

```quiz
Q: What is "lift and shift"?
A: Rehost: you copy the server to the cloud without changing the app.
Q: Why is the bill sometimes higher after a migration?
A: The servers were copied with their old, too large sizes and run all the time. You must improve them after the move.
Q: How can you move a database with a pause of only minutes?
A: Copy all data while it runs, then copy each change, and switch the app when both are the same.
```
