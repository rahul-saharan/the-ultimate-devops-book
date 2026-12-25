# Disks and Images: EBS and AMI

A server needs a disk. **EBS** (Elastic Block Store) is the hard disk service for EC2. An **AMI** (Amazon Machine Image) is a photo of a complete server that you can copy.

## EBS volumes

A **volume** is one virtual hard disk.

- It lives in **one Availability Zone**. A server in zone a cannot use a disk in zone b.
- It stays when the server stops.
- You can make it bigger while it is running. You **cannot** make it smaller.

> [!key] You pay for the size you ask for
> With normal EBS volumes, a 500 GB disk with 10 GB of files costs the same as a full 500 GB disk. Start small. Growing later is easy.

## Types of volume

| Type | What it is | Price per GB-month | Use |
|---|---|---|---|
| **gp3** | Normal SSD | $0.08 | Almost everything |
| **gp2** | Older SSD | $0.10 | Move to gp3 |
| **io2** | Very fast SSD | $0.125, plus speed | Large, important databases |
| **st1** | Hard disk for big files | $0.045 | Logs, big data |
| **sc1** | Slow hard disk | $0.015 | Rarely used data |

> [!cost] Change gp2 to gp3
> gp3 is 20% cheaper than gp2, and it is as fast or faster for most disks. The change needs no downtime:
> `aws ec2 modify-volume --volume-id vol-0abc --volume-type gp3`

> [!note] New: pay only for stored data
> In late 2026, AWS added **Adaptive Volumes** (`gp3a` and `io2a`). They charge for the data you **store**, not for the size you ask for. AWS says to use `gp3a` for volumes with more than 250 GB of **empty** space, and to keep small disks on gp3.

> [!jargon] IOPS and throughput
> **IOPS:** how many small reads and writes per second. **Throughput:** how many megabytes per second. gp3 includes 3,000 IOPS and 125 MB/s for free. You can buy more.

## Instance store: fast but temporary

Some servers have disks inside the same physical machine. They are very fast, and **everything on them disappears** when the server stops. Use them only for temporary files.

## Snapshots: backups of disks

A **snapshot** is a backup of a volume. The first one copies everything. Later ones copy only what changed.

```bash
aws ec2 create-snapshot --volume-id vol-0abc1234 \
  --description "Before the big update"
```

Price: **$0.05 per GB-month** for the data stored. Old snapshots can move to an archive for $0.0125 per GB-month, with a 90-day minimum.

> [!mistake] Snapshots that live forever
> Snapshots do not delete themselves. After two years of daily backups, a small team can pay more for old snapshots than for the disks. Use **Data Lifecycle Manager** (free) or [AWS Backup](#/ch/efs-backup) to delete them after, for example, 14 days.

Turn on encryption for all new disks. It is free and you will not notice it:

```bash
aws ec2 enable-ebs-encryption-by-default
```

## AMI: a photo of a server

You spent an hour preparing a server. You do not want to do it ten times. Make an AMI from it, and launch ten copies.

```mermaid
flowchart LR
    A[Prepared server] --> B[AMI]:::hl
    B --> C[Copy 1]
    B --> D[Copy 2]
    B --> E[Copy 3]
```

```bash
aws ec2 create-image --instance-id i-0abc1234 \
  --name "web-server-2026-12-22" --description "nginx ready"
```

An AMI is made of snapshots, so you pay the snapshot price.

> [!mistake] Deleting an AMI but keeping its snapshots
> When you remove (deregister) an AMI, its snapshots can stay and keep costing money. Delete both.

## Find waste

This shows disks that are not attached to any server. You pay for them and nobody uses them:

```bash
aws ec2 describe-volumes --filters Name=status,Values=available \
  --query "Volumes[].[VolumeId,Size,CreateTime]" --output table
```

Not sure if you need one? Make a snapshot first (cheaper), then delete the volume.

> [!exercise] Tidy up
> Your account has: a 500 GB `gp2` disk on a server (60 GB used), three disks of 100 GB in the state `available`, and 40 old snapshots.
>
> 1. What do the three disks cost each month? What do you do with them?
> 2. How do you make the 500 GB disk cheaper **today**, without stopping the server?
> 3. Can you make it smaller too?
> 4. May you delete the old snapshots?
>
> **Answers:** 1. 300 GB × $0.08 = $24 a month (with `gp3`). `available` means that no server uses them. Make one snapshot, wait a week, and delete the disks. 2. Change the type to `gp3` in the console. It saves 20%, and the server keeps running. 3. No, a disk can only grow. Make a new, small disk, copy the files, and change the disks. 4. Ask three things: Is an AMI built on it? Does a law want it? Is there a newer one? Then let the Data Lifecycle Manager do this job for ever.

## Summary

- EBS is a hard disk in one zone. You pay for the size you ask for.
- gp3 is the right choice for most disks.
- Snapshots are backups. Give them an end date.
- An AMI is a photo of a server. Use it to make copies.

```quiz
Q: You have a 1,000 GB gp3 disk with only 50 GB used. How much do you pay each month?
A: About $80. You pay for the 1,000 GB you asked for. A new, smaller disk would cost much less.
Q: Can you attach a volume from us-east-1a to a server in us-east-1b?
A: No. Make a snapshot, then create a new volume from it in the other zone.
Q: Which is cheaper, gp2 or gp3?
A: gp3, by 20%.
```
