# What To Do When a Bill Is Too High

You open an email, and the number is much bigger than it should be. Take a breath. Many people have been here. Follow the steps **in this order**.

```mermaid
flowchart TB
    A{Do you see things<br/>that you did not create?}
    A -->|Yes| B["Path A: someone is in your account"]:::bad
    A -->|No, it is mine| C["Path B: a mistake or forgotten things"]:::hl
    B --> D[Stop the cost, then talk to AWS]
    C --> D
```

## First five minutes: which path?

1. Open **Billing**, then **Bills**. Which **service** and which **Region** are at the top?
2. Do you know it? Did you or your team create it?
3. Large servers in many Regions, or AI model use that you never had, mean **Path A**.
4. Not sure? Take **Path A**. It is the safe choice.

## Path A: someone is in your account

**Do not delete the account. Do not delete everything at once.** First lock the door.

### 1. Lock the root user
- Change the root password. Use a long, new one.
- Check that MFA is on, and that the MFA device is **yours**.
- Check the email address and phone number on the **Account** page.
- Delete any root access keys.

### 2. Turn off access keys
In **IAM**, look at each user:

```bash
aws iam list-users --query "Users[].[UserName,CreateDate]" --output table
aws iam list-access-keys --user-name asha
aws iam update-access-key --user-name asha --access-key-id AKIAEXAMPLE --status Inactive
```

`Inactive` stops the key at once, and you can turn it on again if your app breaks. Delete it later.

### 3. Look for new doors
Attackers create their own way back in. Look for:

- IAM **users** and **roles** that you do not know
- New access keys on old users
- Login passwords for users that did not have one
- Unknown **Lambda** functions

> [!warning] Stolen temporary keys keep working
> If a role was stolen, its temporary keys can work for hours. In IAM, open the role, then **Revoke sessions**, then **Revoke active sessions**.

### 4. Stop what they started
Look at **all** Regions with the script from [25 Surprise Charges](#/ch/surprise-bills). Also check ECS, SageMaker, Lightsail and Bedrock. Attackers sometimes turn on **termination protection**. Remove it first:

```bash
aws ec2 modify-instance-attribute --region sa-east-1 \
  --instance-id i-0abc1234 --no-disable-api-termination
aws ec2 terminate-instances --region sa-east-1 --instance-ids i-0abc1234
```

Also delete unknown **Auto Scaling groups**, or the servers come back.

### 5. See what happened
Open **CloudTrail**, then **Event history**. Search by the access key or by user name. You see each action, the time and the IP address. Write down the first strange event.

### 6. Tell AWS now
Open a case (see below). Choose **Account and billing**. Say: "My account was used by someone else". Fast action helps your case.

## Path B: it was my mistake

### 1. Stop the biggest thing first
Do not try to understand everything. Stop the money.

| Service | The fastest stop |
|---|---|
| EC2 | Stop the servers. Set Auto Scaling to 0. |
| Lambda in a loop | Set reserved concurrency to **0** |
| RDS | Take a snapshot, then stop or delete it |
| NAT gateway | Delete it, then release its Elastic IP |
| S3 or CloudFront traffic | Disable the distribution, or block public access |
| SQS and Lambda loop | Turn off the event source mapping |
| Bedrock | Remove the permission for `bedrock:InvokeModel*` |
| SageMaker | Delete endpoints, stop notebooks |

```bash
aws lambda put-function-concurrency \
  --function-name my-function --reserved-concurrent-executions 0
aws autoscaling update-auto-scaling-group \
  --auto-scaling-group-name web --min-size 0 --desired-capacity 0
```

### 2. Check that it really stopped
Billing data is late. Do not wait for the bill to go down. Look at the **resource** itself: is it gone? Look at the service metrics in CloudWatch: is the line at zero?

### 3. Find the cause
Use [Cost Explorer](#/ch/cost-explorer): daily, by service, then by usage type. Which day did it start? What did you do on that day?

### 4. Fix the root problem
A loop? A missing maximum? A forgotten test? Change it so that it cannot happen again.

## Ask AWS for help with the bill

You can always ask. Billing support is **free on every plan**.

1. Open the **Support Center** and choose **Create case**.
2. Choose **Account and billing**.
3. Write short and clear. Send it **soon**, not after three months.

A message that you can use:

```text
Subject: Unexpected charges in December 2026 - request for review

Hello,

My AWS account ID is 111122223333.

In December I received charges of about $840 for Amazon EC2 in sa-east-1.
Normally my bill is about $15 a month.

What happened: I followed a tutorial on 2 December and forgot to delete
the resources. I did not use them.

What I did:
- I deleted all servers, disks and NAT gateways on 14 December.
- I checked all Regions. Nothing is running now.
- I created a budget with alerts, and turned on MFA.

Could you please review these charges and tell me if a credit
or refund is possible?

Thank you,
(your name)
```

> [!key] Be honest
> AWS decides each case. There is **no promise** of a refund. A credit is more likely for a first mistake, when you have cleaned up and added protection. Say what really happened.

What helps: clean up first, then write. Show what you changed. Answer their emails quickly. They will often ask you to finish some security steps.

What does not help: removing your card, ignoring the emails, or opening a new account. The bill stays, and unpaid bills can go to a debt collector.

If you cannot pay everything at once, say so. Ask about your options.

## Closing the account

Closing is the last step, not the first.

> [!warning] Closing does not erase the bill
> - You must still pay for everything you used until the closing day.
> - Savings Plans and Reserved Instances continue until their end.
> - Delete your resources first. Do not trust closing to clean up for you.
> - You have **90 days** to change your mind. After that, the data is deleted.

To close: log in as root, open **Account**, then **Close account**.

## After the emergency

Within one week:

- [ ] Budget with alerts, **without** credits
- [ ] Anomaly detection
- [ ] MFA on root and on all users
- [ ] No access keys on root, and no old keys on users
- [ ] A rule that allows only your Regions
- [ ] Maximum numbers for Auto Scaling and Lambda
- [ ] A short note: what happened, why, and what you changed

> [!exercise] A fire drill
> Do this today, while nothing burns. Take 15 minutes.
>
> 1. Find the page to turn off an access key. How many clicks do you need?
> 2. Write the command that lists all servers in **all** Regions.
> 3. Where do you write to AWS about a bill, and does it cost money?
> 4. Who else must know about it in your company? Write the names down.
>
> **Answers:** 1. IAM, Users, the user, **Security credentials**, **Deactivate**. Do not delete the key at once: you need its ID to search in CloudTrail. 2. `for r in $(aws ec2 describe-regions --query "Regions[].RegionName" --output text); do echo "$r"; aws ec2 describe-instances --region "$r" --query "Reservations[].Instances[].[InstanceId,InstanceType,State.Name]" --output text; done` 3. The Support Center, topic **Account and billing**. It is free in every plan. 4. The person with the root login, the person who pays, and somebody who knows the app.

## Summary

- First decide: is it an attacker, or your own mistake?
- Attacker: lock root, turn off keys, look for new doors, stop resources in all Regions, tell AWS.
- Mistake: stop the biggest cost first and find the cause later.
- Write to billing support early and honestly. It is free.

```quiz
Q: You see large servers in five Regions that you never use. What is the first thing to do?
A: Secure the account: change the root password, check MFA, and turn off access keys. Then remove the servers.
Q: You deleted everything, but the bill still shows a high number. Is it still running?
A: Not always. Billing data can be a day late. Check the resources themselves.
Q: Does closing the account cancel the bill?
A: No. You still pay for what was used.
```
