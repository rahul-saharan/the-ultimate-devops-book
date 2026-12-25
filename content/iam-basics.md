# IAM in Simple Words

**IAM** means Identity and Access Management. It answers one question for every request in AWS:

> **Who** can do **what**, on **which** thing?

IAM is free. It is also the most important service for security, because every other service asks IAM before doing anything.

## Think about an office

- A **user** is a person with an ID card.
- A **group** is a department. Everyone in "Accounts" can open the accounts room.
- A **role** is a visitor badge. You wear it for a short time, use its access, then give it back.
- A **policy** is the list of rules: which doors this card can open.

```arch
title: People and programs get rights in two ways
size: 6x2.9
node: u "Asha|a person" 0,0 user:blue
node: g "Group|developers" 2.3,0 users:purple
node: p1 "Policy|may manage EC2" 4.6,0 r_policy
node: l "Function|a program" 0,1.5 lambda
node: r "Role|photo-resizer" 2.3,1.5 r_role
node: p2 "Policy|read one bucket" 4.6,1.5 r_policy
edge: u > g
edge: g > p1
edge: l > r
edge: r > p2
step: u > g | A **person** is in a group.
step: g > p1 | The group has a **policy**. New people get the same rights when you add them to the group.
step: l > r | A **program** uses a role. It has no password.
step: r > p2 | The role has a policy too: only what this program needs.
```

## The four parts

| Part | What it is | Used by |
|---|---|---|
| **User** | A permanent identity with a password | A person (old way) |
| **Group** | A set of users who share permissions | Teams |
| **Role** | A temporary identity with no password | Servers, functions, and people |
| **Policy** | A document that says what is allowed | Attached to the three above |

> [!jargon] Least privilege
> Give each person or program only the access it needs, and nothing more. If a key is stolen, the thief can do only a little damage.

## How people should log in today

AWS recommends that people do **not** use IAM users for daily work. They should use temporary access instead.

| Situation | Use |
|---|---|
| New sign-up account | AWS Settings. Invite people there. |
| A company with many people or accounts | **IAM Identity Center** (one login for every account) |
| A single advanced account, just you | IAM Identity Center, or one IAM user with MFA |
| A program on EC2 or Lambda | A **role** |
| A program outside AWS, like GitHub | A role with **OIDC** (see [CI/CD](#/ch/cicd)) |

> [!key] Remember this
> People and programs should use **temporary** access that expires. Permanent passwords and keys are the main reason accounts get hacked.

## Hands-on: an admin user for a single advanced account

If your account uses the new sign-up, you can skip this and only read it.

1. Open **IAM** in the console, then **User groups**, then **Create group**.
2. Name it `Admins` and attach the policy `AdministratorAccess`.
3. Open **Users**, then **Create user**. Name it, and allow console access.
4. Add the user to `Admins`.
5. Log out of root. Log in as the new user. Turn on MFA for it.

The same with commands:

```bash
aws iam create-group --group-name Admins
aws iam attach-group-policy \
  --group-name Admins \
  --policy-arn arn:aws:iam::aws:policy/AdministratorAccess
aws iam create-user --user-name asha
aws iam add-user-to-group --group-name Admins --user-name asha
```

> [!tip] Let this user see the bill
> By default, only root can open billing pages. Log in as root once, open the **Account** page, find **IAM user and role access to Billing information**, and activate it.

## Ready-made policies

AWS gives you many ready policies. These are called **AWS managed policies**.

| Policy | What it allows |
|---|---|
| `AdministratorAccess` | Everything. Give it to very few people. |
| `PowerUserAccess` | Everything except managing users |
| `ReadOnlyAccess` | Look, but do not change |
| `AmazonS3ReadOnlyAccess` | Look at S3 only |
| `Billing` | See and manage billing |

Start with these. When you know exactly what is needed, write a smaller policy. The [next chapter](#/ch/iam-policies) shows how.

> [!mistake] Giving everyone AdministratorAccess
> It feels easy, because nothing is ever blocked. But one stolen laptop then means a lost company. Give admin access to one or two people.

## What does it cost?

> [!cost]
> IAM users, groups, roles and policies are free. IAM Identity Center is free too. The cost comes from **bad** IAM: a stolen key can create thousands of dollars of servers in one night.

> [!exercise] User, group, role or policy?
> What do you use?
>
> 1. Six developers need the same permissions.
> 2. A Lambda function must write into a DynamoDB table.
> 3. A new colleague works with AWS every day.
> 4. A tax advisor needs to look at the bills, one time a year.
> 5. A developer asks for `AdministratorAccess` "because it is easier".
>
> **Answers:** 1. One group (or one permission set in Identity Center) with a policy. 2. A role for this function, with permission for only this table. 3. A login in Identity Center, with MFA. No access key. 4. A login with a read-only billing permission, and you remove it after the work. 5. Ask what they need to do. Start with a ready policy such as `PowerUserAccess` in the **test** account, and less in production.

## Summary

- IAM decides who can do what on which thing.
- Groups give the same access to many people. Roles give temporary access.
- People should use Identity Center or the new sign-up, with MFA.
- Programs should always use roles.

```quiz
Q: What is the difference between a user and a role?
A: A user is permanent and has a password. A role is temporary. Someone or something uses it for a short time and gets keys that expire.
Q: Your Lambda function must read a file from S3. What do you give it?
A: A role with a small policy that allows reading that bucket. Never an access key in the code.
Q: What does least privilege mean?
A: Give only the access that is needed, and nothing more.
```
