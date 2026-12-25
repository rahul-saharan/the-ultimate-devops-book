# Security Checklist: 20 Things To Do Today

Good security is mostly simple things, done by everyone, every time. Here are 20. The first ten take about one hour and are free. Do them today.

> [!key] Most accounts are not "hacked"
> In most stories, someone left a key on GitHub, a bucket open or a password without MFA. The attacker just walked in. This list closes those doors.

## The account

### 1. Turn on MFA for root
Use a passkey or an app. Add **two** devices, so that a lost phone does not lock you out. [How](#/ch/aws-account)

### 2. Delete root access keys
Root should have none.

```bash
aws iam get-account-summary \
  --query "SummaryMap.[AccountMFAEnabled,AccountAccessKeysPresent]"
```

You want `1` and `0`.

### 3. Do not use root for daily work
Use **IAM Identity Center**, or an IAM role. Root is only for a few special jobs.

### 4. Set budget and anomaly alerts
A strange bill is often the first sign of an attack. [How](#/ch/budgets-alerts)

### 5. Add alternate contacts
On the **Account** page, add a security contact. AWS writes there when it finds your key on the internet.

## People and keys

### 6. MFA for everyone
One person without MFA is enough for an attacker.

### 7. No long-term access keys
Use `aws login` or Identity Center on your computer, and **roles** on servers. Find old keys:

```bash
aws iam generate-credential-report
aws iam get-credential-report --query Content --output text | base64 -d > report.csv
```

Open the file and look at `access_key_1_last_used_date`. Turn off keys that nobody uses.

### 8. Least privilege
Give only what is needed. `AdministratorAccess` is for very few people. [How](#/ch/iam-policies)

### 9. Remove people who left
On the last day, not next month. With Identity Center, you do this in one place.

### 10. No secrets in code
Use Parameter Store or Secrets Manager. Add a tool such as `git-secrets` or `gitleaks`, or turn on GitHub push protection. [How](#/ch/kms-secrets)

## Network

### 11. Never open SSH or databases to the world
Port 22, 3389, 3306 or 5432 with `0.0.0.0/0` is an open door. Find them:

```bash
aws ec2 describe-security-groups \
  --filters Name=ip-permission.cidr,Values=0.0.0.0/0 \
  --query "SecurityGroups[].[GroupId,GroupName,IpPermissions[?IpRanges[?CidrIp=='0.0.0.0/0']].FromPort|join(',',[].to_string(@))]" \
  --output table
```

Only `80` and `443` should be in this list, and only on load balancers or web servers.

### 12. Use Session Manager and not SSH
No open port, no key files, and every login is recorded. [How](#/ch/ec2-launch)

### 13. Databases in private subnets
And **Public access: No**. [How](#/ch/rds)

### 14. HTTPS everywhere
Certificates from ACM are free for CloudFront and load balancers. Send HTTP visitors to HTTPS.

## Data

### 15. Block public access for S3
For the **whole account**:

```bash
aws s3control put-public-access-block --account-id 111122223333 \
  --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

If one bucket really must be public, use CloudFront in front of a private bucket.

### 16. Encrypt everything
S3 does it by default. Turn it on for disks and tick the box for databases.

### 17. Backups that an attacker cannot delete
Use [AWS Backup](#/ch/efs-backup) with a locked vault, or a copy in a second account. And **test** a restore.

## Watching

### 18. Keep CloudTrail logs
Create a trail to S3, for all Regions. The first is free. [How](#/ch/cloudtrail-config)

### 19. Turn on GuardDuty
Try it free for 30 days. [How](#/ch/threat-protection)

### 20. Install updates
Old software has known holes. Use managed services where you can, update servers each week or month, and remove what you do not use.

## Score yourself

| Points | Meaning |
|---|---|
| 0 to 7 | Please stop reading and do numbers 1 to 5 now |
| 8 to 14 | Good start. Do one more each day |
| 15 to 18 | Better than many companies |
| 19 to 20 | Very good. Check again in three months |

## If something happens

1. Do not panic, and do not delete evidence.
2. Turn off the key or role.
3. Follow [What To Do When a Bill Is Too High](#/ch/bill-emergency), Path A.
4. Open a case with AWS.
5. Write down what happened and fix the reason.

> [!tip] Practice once
> Ask your team: "Our key is on GitHub. What do we do in the next 10 minutes?" If nobody knows, write the five steps on one page and keep it where everyone can find it.

> [!exercise] Your score, today
> 1. Go through the list with your own account, and count the points. Write the number and the date down.
> 2. Choose the **three** missing points with the lowest effort. Do them now.
> 3. Find every port that is open to the world: `aws ec2 describe-security-groups --filters Name=ip-permission.cidr,Values=0.0.0.0/0 --query "SecurityGroups[].[GroupId,GroupName]" --output table`
> 4. A friend says: "I am too small, nobody attacks me." What do you answer?
>
> **Answers:** 2. For most people these are: MFA for root, a budget, and Block Public Access for the whole account. All three together need ten minutes. 3. Only a load balancer with 80 and 443 should be in the list. Run it in every Region that you use. 4. Nobody chooses you. Robots test every address on the internet, day and night. A stolen key is used within minutes, and a small company pays the same bill for the miners as a big one.

## Summary

- MFA, no long-term keys, no public ports and no public buckets stop most attacks.
- The first ten points are free and take about an hour.
- Backups and logs help you when prevention fails.

```quiz
Q: What two values do you want from the account summary command?
A: 1 for MFA on root, and 0 for root access keys.
Q: Which ports may be open to the whole world?
A: Only 80 and 443, on load balancers or web servers.
Q: Why is a billing alert part of a security list?
A: Because a sudden jump in cost is often the first sign that someone else uses your account.
```
