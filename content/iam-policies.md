# Reading and Writing IAM Policies

A policy is a small text file that says what is allowed. It is written in **JSON**, a simple format with names and values. After this chapter you can read any policy.

## A complete policy

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadPhotos",
      "Effect": "Allow",
      "Action": ["s3:GetObject"],
      "Resource": "arn:aws:s3:::my-photos/*"
    }
  ]
}
```

In plain words: **allow** reading any file inside the bucket `my-photos`.

| Line | Meaning |
|---|---|
| `Version` | The version of the policy language. Always write `2012-10-17`. It is not today's date. |
| `Statement` | A list of rules |
| `Sid` | A name for the rule. You choose it. It is optional. |
| `Effect` | `Allow` or `Deny` |
| `Action` | What can be done, written as `service:Action` |
| `Resource` | On which thing |
| `Condition` | Only when something is true. Optional. |

## ARN: the full address of a thing

An **ARN** (Amazon Resource Name) is the full address of one resource.

```text
arn:aws:ec2:us-east-1:111122223333:instance/i-0abc1234
     |    |       |          |            |
     |  service  Region   account      the resource
  partition
```

S3 bucket ARNs are shorter, because bucket names are unique: `arn:aws:s3:::my-photos`.

> [!mistake] Bucket or files inside the bucket?
> `arn:aws:s3:::my-photos` is the **bucket**. `arn:aws:s3:::my-photos/*` is the **files** in it. Listing a bucket needs the first one. Reading a file needs the second one. Most S3 permission errors come from this small `/*`.

## How AWS decides: yes or no

```mermaid
flowchart TD
    A[A request arrives] --> B{Does any rule say Deny?}
    B -- Yes --> X[Blocked]:::bad
    B -- No --> C{Does any rule say Allow?}
    C -- Yes --> Y[Allowed]:::ok
    C -- No --> Z[Blocked by default]:::bad
```

Three rules to remember:

1. Everything is **blocked** at the start.
2. An **Allow** opens it.
3. A **Deny always wins**, even if ten other rules say Allow.

Try this yourself in the [IAM policy tester](#/tools/iam).

## Wildcards

A star `*` means "anything".

| Written | Means |
|---|---|
| `s3:*` | Every S3 action |
| `s3:Get*` | Every S3 action that starts with Get |
| `*` as Resource | Every resource |

`"Action": "*"` with `"Resource": "*"` is full admin. Be very careful with it.

## Conditions: "only when"

Conditions make a rule smarter. This policy lets a developer start and stop servers, but only servers with the tag `team = web`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["ec2:StartInstances", "ec2:StopInstances"],
      "Resource": "arn:aws:ec2:*:111122223333:instance/*",
      "Condition": {
        "StringEquals": { "aws:ResourceTag/team": "web" }
      }
    },
    {
      "Effect": "Allow",
      "Action": "ec2:DescribeInstances",
      "Resource": "*"
    }
  ]
}
```

## A policy that saves money

This rule stops people from starting expensive servers. It denies every server size that is not on the small list.

```json file=only-small-servers.json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "OnlySmallServers",
      "Effect": "Deny",
      "Action": "ec2:RunInstances",
      "Resource": "arn:aws:ec2:*:*:instance/*",
      "Condition": {
        "StringNotEquals": {
          "ec2:InstanceType": ["t4g.nano", "t4g.micro", "t4g.small", "t3.micro"]
        }
      }
    }
  ]
}
```

> [!cost] Why this is powerful
> A wrong click on a very large server can cost hundreds of dollars a day. With this Deny rule, the click simply fails. Attach it to every learning account and developer group.

## Two places to attach policies

| Type | Attached to | It says |
|---|---|---|
| **Identity policy** | User, group or role | What this identity can do |
| **Resource policy** | A thing, such as an S3 bucket or SQS queue | Who can use this thing |

A resource policy has one extra line, `Principal`, which means **who**:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::444455556666:root" },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::my-photos/*"
    }
  ]
}
```

Here `:root` means "the whole account 444455556666", not only its root user. People in that account also need an identity policy in their own account.

## Create and test a policy

```screen
path: IAM > Policies > Create policy
region: Global
title: Build a policy without writing JSON
bar: Policy editor || Visual {1} | JSON {2} | Actions ▾
panel: S3
select: Actions = Read: GetObject {3}
radio: *Specific {4} | All
input: Object ARN = arn:aws:s3:::my-photos/* {5}
p: Request conditions - optional {6}
buttons: + Add more permissions
alert: ok Security: 0. Errors: 0. Warnings: 0. Suggestions: 0. {7}
panel: Review and create
input: Policy name = ReadMyPhotos
panel: Permissions defined in this policy
table: Service | Access level | Resource
row: S3 | Limited: Read | BucketName: my-photos
buttons: Cancel | !Create policy {8}
---
1. **Visual.** Click your policy together. Good for learning.
2. **JSON.** The same as text. You can change between both at any time.
3. **Actions.** Grouped into List, Read, Write, Permissions management and Tagging. Take only what you need.
4. [+] **Specific.** The right answer almost always.
5. **ARN.** Exactly which files. Without the `/*`, it means the bucket, not the files in it.
6. **Conditions.** Only with MFA, only from this network, only with this tag.
7. [+] **Access Analyzer.** Checks your policy while you type. Read the warnings.
8. **Create policy.** It does nothing until you **attach** it to a role or group.
```

With commands:

```bash
aws iam create-policy \
  --policy-name OnlySmallServers \
  --policy-document file://only-small-servers.json

aws iam simulate-principal-policy \
  --policy-source-arn arn:aws:iam::111122223333:user/asha \
  --action-names s3:GetObject \
  --resource-arns "arn:aws:s3:::my-photos/cat.jpg"
```

The second command asks AWS: "Would this be allowed?" It does not touch the file.

## When you see "AccessDenied"

Read the error slowly. It usually tells you everything.

```output
An error occurred (AccessDenied) when calling the GetObject operation:
User: arn:aws:iam::111122223333:user/asha is not authorized to perform:
s3:GetObject on resource: "arn:aws:s3:::my-photos/cat.jpg"
because no identity-based policy allows the s3:GetObject action
```

1. **Who** made the request? Is it the identity you expected?
2. **Which action** is missing?
3. **Which resource?** Check the `/*`.
4. **Why?** "No policy allows" means add an Allow. "Explicit deny" means find the Deny.

> [!mistake] Fixing AccessDenied with a star
> Do not change the policy to `"Action": "*"` to make the error go away. Add only the one action from the error message.

> [!exercise] Be the judge
> The user Omar has this policy:
>
> `Allow s3:GetObject on arn:aws:s3:::photos/*` and `Deny s3:* on arn:aws:s3:::photos/private/*`
>
> 1. May Omar read `photos/cat.jpg`?
> 2. May Omar read `photos/private/salary.pdf`?
> 3. May Omar see the list of files in `photos`?
> 4. May Omar delete `photos/cat.jpg`?
> 5. You want to allow number 3. Action and Resource?
>
> **Answers:** 1. Yes. 2. No. The Deny wins, always. 3. No. Nothing allows `s3:ListBucket`. 4. No. Nobody said no, but nobody said yes. 5. `s3:ListBucket` on `arn:aws:s3:::photos`, **without** `/*`, because the list belongs to the bucket and not to a file. Try it in the [policy tester](#/tools/iam).

## Summary

- A policy says Effect, Action, Resource, and sometimes Condition.
- Blocked by default. Allow opens. Deny always wins.
- Watch the difference between the bucket and the files inside it.
- Read the whole AccessDenied message. It names the missing action.

```quiz
Q: One policy allows s3:*, another denies s3:DeleteObject. Can the user delete a file?
A: No. A Deny always wins.
Q: What is the difference between an identity policy and a resource policy?
A: An identity policy is attached to who. A resource policy is attached to the thing, and names who can use it with Principal.
Q: Your user can read files but cannot list the bucket. What is probably missing?
A: The action `s3:ListBucket` on the bucket ARN without the `/*`.
```
