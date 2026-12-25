# Roles and Temporary Access

A **role** is a set of permissions that someone can use **for a short time**. It has no password. When you use a role, AWS gives you temporary keys that expire by themselves.

## Why roles are better than keys

| | Access key | Role |
|---|---|---|
| How long it works | Until someone deletes it | From 15 minutes to 12 hours |
| Where it lives | In a file, a chat, or on GitHub by mistake | In memory only |
| If it is stolen | Works for months | Stops working soon |
| Who changes it | You must remember | AWS does it for you |

> [!key] The rule
> If your code runs **inside** AWS, it never needs an access key. Give it a role.

## Every role has two parts

1. **Trust policy:** who is allowed to use this role?
2. **Permission policy:** what can the role do?

```arch
title: How a function gets its rights
size: 6.2x2.9
node: f "Function|Lambda" 0,0.1 lambda
node: r "Role|who may use me?" 2.4,0.1 r_role
node: k "Temporary keys|for some hours" 2.4,1.6 r_tempkey
node: s "S3 bucket" 5,1.6 s3
node: p "Policy|what is allowed?" 5,0.1 r_policy
edge: f > r "1. may I?"
edge: r > k "2. yes"
edge: k > s "3. read file"
edge: p > r dashed lr
step: f > r | The function asks: "May I use this role?" The **trust policy** of the role answers: "Lambda may."
step: r > k | AWS gives keys that work only for a short time. They change by themselves.
step: k > s | With these keys, the function reads the file.
step: p > r | The **permissions policy** says what the role may do: read this bucket, and nothing else.
```

This trust policy lets Lambda use the role:

```json file=trust.json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "lambda.amazonaws.com" },
      "Action": "sts:AssumeRole"
    }
  ]
}
```

> [!jargon] Assume a role
> **Assume** means "start using". The service that gives out the temporary keys is **STS**, the Security Token Service.

## The three pages in the console

```screen
path: IAM > Roles > Create role
region: Global
title: Create a role
menu: Users | User groups | *Roles | Policies
panel: Step 1: Select trusted entity
tiles: *AWS service::EC2, Lambda, ECS {1} | AWS account::another account {2} | Web identity::GitHub, Google {3} | SAML 2.0::company login | Custom trust policy
select: Service or use case = Lambda {4}
panel: Step 2: Add permissions
input: Search = AWSLambdaBasicExecutionRole
check: *AWSLambdaBasicExecutionRole {5} | AdministratorAccess {6}
p: Set permissions boundary - optional {7}
panel: Step 3: Name, review, and create
input: Role name = notes-function-role {8}
buttons: Cancel | Previous | !Create role
---
1. **AWS service.** A service, such as Lambda or EC2, will use the role. This is the normal case.
2. **AWS account.** Somebody from another account may use the role. Ask for an **external ID** if it is another company.
3. **Web identity.** For GitHub Actions and other logins with OIDC.
4. **Use case.** AWS writes the trust policy for you.
5. **Policies.** What the role may do. Start with the smallest one.
6. [!] **AdministratorAccess.** "It works now!" Yes, and a small bug in your function can now delete your whole account.
7. **Permissions boundary.** A fence: the role can never do more than this, whatever policies it gets.
8. **Role name.** You cannot change it later.
```

## Hands-on: a role for a Lambda function

```bash
aws iam create-role \
  --role-name photo-reader \
  --assume-role-policy-document file://trust.json

aws iam attach-role-policy \
  --role-name photo-reader \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole

aws iam put-role-policy \
  --role-name photo-reader \
  --policy-name read-photos \
  --policy-document '{
    "Version": "2012-10-17",
    "Statement": [{
      "Effect": "Allow",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::my-photos/*"
    }]
  }'
```

The first attached policy lets the function write logs. The second lets it read one bucket. Nothing else.

## Where you will meet roles

| Who uses the role | Trusted service or person | Special name |
|---|---|---|
| An EC2 server | `ec2.amazonaws.com` | **Instance profile** (a box that holds the role) |
| A Lambda function | `lambda.amazonaws.com` | Execution role |
| An ECS container | `ecs-tasks.amazonaws.com` | Task role |
| A person | An IAM user, or Identity Center | Permission set |
| Another AWS account | That account's number | Cross-account role |
| GitHub Actions | GitHub, through OIDC | Web identity role |

## Using a role as a person

```bash
aws sts assume-role \
  --role-arn arn:aws:iam::444455556666:role/ReadOnlyVisitor \
  --role-session-name asha-check
```

```output
{
    "Credentials": {
        "AccessKeyId": "ASIAEXAMPLE",
        "SecretAccessKey": "...",
        "SessionToken": "...",
        "Expiration": "2026-12-22T11:00:00Z"
    }
}
```

It is easier to save this in the file `~/.aws/config` and let the CLI do the work:

```text
[profile visitor]
role_arn = arn:aws:iam::444455556666:role/ReadOnlyVisitor
source_profile = default
```

```bash
aws s3 ls --profile visitor
```

## The confused helper problem

Suppose an outside company needs access to your account, for example a cost-checking tool. They ask you to create a role that trusts **their** account. Another customer of that company could try to trick the tool into opening **your** account.

The fix is a secret-like number called an **external ID**. The company gives you one, and you add it to the trust policy:

```json
"Condition": { "StringEquals": { "sts:ExternalId": "abc-12345" } }
```

> [!mistake] `iam:PassRole` with a star
> To give a role to a server, a person needs the permission `iam:PassRole`. If you allow it on `*`, that person can attach an admin role to a server and become an admin. Always write the exact role ARN.

## Clean up

```bash
aws iam delete-role-policy --role-name photo-reader --policy-name read-photos
aws iam detach-role-policy --role-name photo-reader \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
aws iam delete-role --role-name photo-reader
```

> [!cost]
> Roles are free. There is no reason to save money by skipping them.

> [!exercise] Read the two papers of a role
> 1. A Lambda function says: `The role defined for the function cannot be assumed by Lambda`. Which of the two policies is wrong?
> 2. Another function starts, but says `AccessDenied` for `dynamodb:PutItem`. Which policy now?
> 3. A backup company wants an access key with admin rights. What do you offer?
> 4. The trust policy of a role has `"Principal": {"AWS": "*"}` and no condition. Why is this dangerous?
>
> **Answers:** 1. The trust policy. `lambda.amazonaws.com` must be allowed to use the role. 2. The permission policy. 3. A role that only their account may use, with an external ID and only the permissions for backups. You can delete it at any time. 4. Every AWS account in the world may use the role. This is an open door.

## Summary

- A role gives temporary access. Its keys expire by themselves.
- The trust policy says who can use it. The permission policy says what it can do.
- Inside AWS, always use roles and never access keys.
- For outside companies, use an external ID.

```quiz
Q: What are the two policies of a role?
A: The trust policy (who can use the role) and the permission policy (what the role can do).
Q: Your app on EC2 needs DynamoDB. A teammate wants to put an access key in the config file. What do you say?
A: Attach a role to the EC2 instance. The SDK finds temporary keys by itself, and nothing can leak.
Q: Why is a stolen role key less dangerous than a stolen access key?
A: It expires after a short time. An access key works until someone deletes it.
```
