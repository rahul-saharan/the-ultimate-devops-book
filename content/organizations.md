# Many Accounts: AWS Organizations

A beginner uses one AWS account. A company usually has many: one for testing, one for production, one for each team. **AWS Organizations** joins them together. It is free.

## Why use many accounts?

Think of separate rooms with separate doors. A fire in one room does not burn the others.

| Reason | Example |
|---|---|
| **Safety** | A mistake in the test account cannot delete the production database |
| **Clear cost** | Each account has its own cost line |
| **Limits** | AWS limits apply per account, so teams do not block each other |
| **Simple permissions** | Give a developer full access to test and no access to production |

> [!key] The strongest wall in AWS
> An account is the strongest wall between two things. Tags and permissions can be set wrongly. Two accounts are separate from the start.

## The shape of an organization

```arch
title: Accounts in groups
size: 6.2x4.6
node: m "Management|only billing" 2.5,0 organizations
group: "Security" 0,1.45 1.9x2.9 soft
group: "Workloads" 2.05,1.45 2.1x2.9 soft
group: "Sandbox" 4.3,1.45 1.9x2.9 soft
node: log "Logs|nobody may delete" 0.45,1.8 r_objects
node: sec "Security tools" 0.45,3.1 securityhub
node: prod "Production" 2.55,1.8 container:green
node: test "Test" 2.55,3.1 container:blue
node: dev "Practice|$50 budget" 4.75,1.8 code:orange
edge: m > log lt
edge: m > prod
edge: m > dev rt
step: m > log | The **management account** pays the bill and makes the rules. No apps run here.
step: m > prod | Production has its own account. A mistake in the test account cannot hurt it.
step: m > dev | In the **sandbox**, everybody may try things, with a small budget.
```

> [!jargon] New words
> **Management account:** the main account. It pays the bill. Do not run apps in it.
> **Member account:** every other account.
> **OU** (organizational unit): a folder for accounts.
> **SCP** (service control policy): a rule that sets the maximum allowed for accounts in a folder.

## One bill for all accounts

This is called **consolidated billing**, and it has three benefits:

1. You pay one invoice.
2. Usage is added together. If a price gets lower with more use, all accounts reach the lower price sooner.
3. Savings Plans and Reserved Instances can be shared between accounts.

You can still see the cost of every account separately.

## Create accounts

```bash
aws organizations create-organization --feature-set ALL

aws organizations create-account \
  --email aws-test@example.com \
  --account-name "Test"
```

Each account needs its own email address. With Gmail you can use `yourname+awstest@gmail.com`. The mail comes to your normal inbox.

> [!warning] Free plan accounts
> If an account on the free plan creates or joins an organization, AWS upgrades it to the paid plan and it can no longer earn new free credits. Finish your free learning first.

## SCP: a rule nobody can break

An SCP does not **give** permission. It sets the outer limit. Even an administrator inside the account cannot do what the SCP blocks.

This SCP blocks all work outside two Regions. It stops forgotten servers and attackers in Regions you never look at:

```json file=only-two-regions.json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "OnlyOurRegions",
      "Effect": "Deny",
      "NotAction": [
        "iam:*", "organizations:*", "route53:*", "cloudfront:*",
        "support:*", "sts:*", "budgets:*", "ce:*", "billing:*", "health:*"
      ],
      "Resource": "*",
      "Condition": {
        "StringNotEquals": {
          "aws:RequestedRegion": ["us-east-1", "ap-south-1"]
        }
      }
    }
  ]
}
```

`NotAction` means "everything **except** these". The list holds global services that must keep working.

> [!mistake] Testing an SCP on production first
> A wrong SCP can block your whole company. Attach it to one test account, wait a day, and then move it up.

## Login for many accounts

Turn on **IAM Identity Center**. Each person gets **one** login page and sees the accounts they can open. When a person leaves, you turn off one user and they lose access everywhere.

## Control Tower

**AWS Control Tower** builds a good organization for you: folders, a log account, a security account and safety rules. Control Tower itself is free, but it turns on services such as AWS Config and CloudTrail, which can cost money. Small teams can start with Organizations only.

## A simple start for a small company

| Account | Use | Rule |
|---|---|---|
| Management | Billing and logins only | Two people have access |
| Production | The real app | Changes only through automation |
| Test | Trying changes | A monthly budget |
| Sandbox | Learning and playing | A small budget, and delete everything each Friday |

> [!exercise] Design the accounts
> A company has 12 people, one product, and wants to do it right without too much work.
>
> 1. Which accounts do you create?
> 2. An SCP says "only the Region `eu-central-1`". An admin in the test account starts a server in Tokyo. What happens?
> 3. The SCP allows EC2. A new user without policies tries to start a server. What happens?
> 4. The company deletes a test project completely. What is the easiest way?
>
> **Answers:** 1. Four are enough: management (only bills and logins), production, test, and one for security and logs. 2. It is refused, also for an admin and even for the root user of this account. 3. Refused. An SCP is only a limit. The user still needs a permission. 4. If the project had its own account: close the account. Everything goes with it, and nothing can be forgotten.

## Summary

- Use separate accounts for production and testing.
- Organizations is free, gives one bill, and can share discounts.
- SCPs set the outer limit that nobody inside can break.
- Identity Center gives one login for every account.

```quiz
Q: Does an SCP that allows EC2 give a user permission to use EC2?
A: No. An SCP only sets the maximum. The user still needs an IAM policy that allows it.
Q: Name two billing benefits of an organization.
A: One bill for all accounts, and shared discounts such as Savings Plans. Combined usage can also reach lower prices sooner.
Q: What should run in the management account?
A: Almost nothing. Use it for billing and account management.
```
