# 25 Surprise Charges and How to Avoid Them

This chapter is a list of real traps. For each one: **what happens**, **what it costs**, and **how to avoid it**. Read it once now. Come back when you see something strange on your bill.

## Things you forgot

### 1. The server from the tutorial
You followed a video, and the server is still running.
**Cost:** `t3.medium` = $30 a month. **Avoid:** follow the "Clean up" part of every lesson, and tag with `delete-after`.

### 2. The stopped server
You stopped it, but the disk is still there.
**Cost:** 100 GB = $8 a month. **Avoid:** snapshot, then terminate.

### 3. Disks without a server
The server is gone. Its extra disks stayed.
**Cost:** 500 GB = $40 a month. **Avoid:** look for volumes with the state `available`.

### 4. Elastic IPs that nobody uses
**Cost:** $3.65 a month each. **Avoid:** release them.

### 5. The load balancer without servers
**Cost:** about $16 to $24 a month. **Avoid:** delete it together with the app.

### 6. Something in another Region
You clicked the wrong Region once. You never saw it again.
**Cost:** anything. **Avoid:** group Cost Explorer by Region every month.

### 7. The stopped database that starts again
RDS starts a stopped database after **7 days**.
**Cost:** `db.t4g.large` = $94 a month. **Avoid:** take a snapshot and delete it, or stop it again on a schedule.

## Things that run in the background

### 8. The NAT gateway
**Cost:** $32.85 a month each, plus $0.045 per GB. The "VPC and more" button can create one per zone. **Avoid:** choose **None** or **1** in practice.

### 9. OpenSearch, Redshift, MSK, SageMaker notebooks
These are servers with another name. They run until you delete them.
**Cost:** from about $25 to several hundred dollars a month. **Avoid:** read the price page before you press Create. Some "serverless" versions also have a **minimum** price.

### 10. Knowledge bases and their search store
Some Bedrock examples create an OpenSearch Serverless collection for you. It can have a minimum hourly price, even with no questions.
**Cost:** can be more than $100 a month. **Avoid:** delete the collection too, or choose **S3 Vectors** as the store.

### 11. Kubernetes with an old version
**Cost:** $438 a month for each cluster on extended support, instead of $73. **Avoid:** upgrade once a year.

### 12. Old database versions
RDS Extended Support has a price for each vCPU and hour.
**Cost:** often more than $100 a month. **Avoid:** upgrade before the end date.

## Things that grow

### 13. Logs that are kept forever
**Cost:** $0.03 per GB-month, every month, for all old logs. **Avoid:** set retention.

### 14. Debug logs in production
**Cost:** 100 GB a day = $1,500 a month just to **write** them. **Avoid:** use level `INFO` or `WARN`.

### 15. Old versions in S3
Your bucket shows 10 GB, but you pay for 400 GB.
**Avoid:** a lifecycle rule for noncurrent versions.

### 16. Unfinished uploads in S3
Invisible in the file list, but you pay. **Avoid:** a lifecycle rule for incomplete uploads.

### 17. Snapshots and AMIs
A daily backup with no end date. If you delete an AMI, its snapshots can stay.
**Cost:** $0.05 per GB-month. **Avoid:** Data Lifecycle Manager or AWS Backup with an end date.

## Things that move

### 18. A popular file
Your video goes viral, and is served directly from S3.
**Cost:** 5 TB = $452. **Avoid:** CloudFront, and a budget alert.

### 19. A loop
A Lambda function writes a file to S3. The new file starts the same function again. And again.
**Cost:** hundreds or thousands of dollars in a day.

```arch
title: The endless loop
size: 4.8x1.9
node: s "S3 bucket" 0.4,0.2 s3
node: l "Lambda" 3.2,0.2 lambda
edge: s > l "new file starts it" bad
edge: l > s "writes a new file" bad bb
```

**Avoid:** write to a **different** bucket, and set reserved concurrency. AWS can detect some loops and stop them, but do not depend on it.

### 20. Traffic between zones
**Cost:** $0.02 per GB. **Avoid:** keep chatty services close, and compress.

### 21. Endless retries
A message fails, and the queue tries again forever.
**Avoid:** always add a [dead-letter queue](#/ch/sqs) with a maximum number of tries.

## Things that attackers do

### 22. A leaked access key
Someone finds your key on GitHub. In minutes, they start large servers in all Regions to mine crypto coins.
**Cost:** thousands of dollars in a day. **Avoid:** no long-term keys, MFA, and rules that allow only some Regions and small servers. If it happens: [What To Do When a Bill Is Too High](#/ch/bill-emergency).

### 23. Stolen AI access
Attackers now also use stolen keys to run expensive AI models.
**Avoid:** block Bedrock with an SCP where you do not need it. Where you need it, set an [AI budget](#/ch/budgets-alerts), so that you get an alert within minutes.

## Things in the small print

### 24. The trial that ended
**Cost:** the normal price, from the next day. **Avoid:** a calendar reminder.

### 25. The promise you forgot
You bought a one-year Savings Plan, and then you moved the app away. You still pay until the last day.
**Avoid:** start with a small amount and one year.

> [!cost] One quiet example
> A forgotten practice setup in our [calculator](#/tools/cost) (choose "Forgotten things") has a database, a server, a NAT gateway, a load balancer, some disks and three IP addresses. **Nobody uses it. It costs $269.54 a month, or $3,234 a year.**

## The seven rules behind all 25

1. **If you did not delete it, you are paying for it.**
2. **Everything needs an end date:** logs, versions, snapshots, trials.
3. **Everything needs a maximum:** scaling, concurrency, retries.
4. **Look at all Regions.**
5. **Never use long-term access keys.**
6. **Look at the price page before you press Create.**
7. **Have a budget alert before anything else.**

## Find them all with one script

This script only **reads**. It changes nothing.

```bash file=find-waste.sh
#!/usr/bin/env bash
# Lists common forgotten resources in every Region. Read only.
for r in $(aws ec2 describe-regions --query "Regions[].RegionName" --output text); do
  echo "=== $r"
  aws ec2 describe-instances --region "$r" \
    --query "Reservations[].Instances[?State.Name!='terminated'].['server',InstanceId,InstanceType,State.Name][]" --output text
  aws ec2 describe-volumes --region "$r" --filters Name=status,Values=available \
    --query "Volumes[].['unused disk',VolumeId,Size]" --output text
  aws ec2 describe-addresses --region "$r" \
    --query "Addresses[?!not_null(AssociationId)].['unused IP',PublicIp]" --output text
  aws ec2 describe-nat-gateways --region "$r" --filter Name=state,Values=available \
    --query "NatGateways[].['NAT gateway',NatGatewayId]" --output text
  aws elbv2 describe-load-balancers --region "$r" \
    --query "LoadBalancers[].['load balancer',LoadBalancerName]" --output text
  aws rds describe-db-instances --region "$r" \
    --query "DBInstances[].['database',DBInstanceIdentifier,DBInstanceClass]" --output text
  aws eks list-clusters --region "$r" --query "clusters" --output text
done
```

It runs for one or two minutes. If you see an error for a Region that is blocked in your organization, that is normal.

> [!exercise] Where is the trap?
> Read each plan and find the danger:
>
> 1. "I stop the RDS database until summer."
> 2. "The function resizes each picture in the bucket and saves it there again."
> 3. "I tried the tutorial in Ireland and in Ohio. Now I delete everything in Virginia."
> 4. "I put my access key into the app, it is only a private repository."
> 5. "I switch on every security service, then I am safe."
>
> **Answers:** 1. It starts again after 7 days. Make a snapshot, and delete it. 2. An endless circle. Use a second bucket. 3. Two Regions are forgotten. Look at the bill **by Region**. 4. Repositories become public, laptops are stolen, colleagues leave. Use a role. 5. Some cost money for each GB of logs, and one costs $3,000 a month with a contract for a year. Read the price before the click.

## Summary

- Most surprises are things that you forgot, not things that you use.
- NAT gateways, old logs, other Regions and leaked keys cause many of the worst ones.
- End dates and maximums prevent most of the list.

```quiz
Q: You stop an RDS database for the holidays. What happens after 7 days?
A: AWS starts it again, and you pay again.
Q: Why is it dangerous when a Lambda function writes to the bucket that starts it?
A: It can start itself again and again without an end.
Q: Name three things that need an end date.
A: Logs, old S3 versions and snapshots (also trials and test resources).
```
