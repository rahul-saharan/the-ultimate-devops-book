# CloudFormation: Your Setup as Code

Until now, you created things by clicking or with commands. This has problems:

- Can you create the **same** setup again next month?
- Who remembers which boxes you ticked?
- How do you delete **everything**, with nothing forgotten?

The answer is **Infrastructure as Code** (IaC). You write a file that says what you want. AWS builds it. Think of a recipe: with the recipe, anyone can cook the same meal again.

## How it works

```mermaid
flowchart LR
    T["Template<br/>a YAML file"]:::hl --> C[CloudFormation] --> S["Stack<br/>all your resources"]:::ok
```

- **Template:** the file with your recipe.
- **Stack:** the real things that were created from it. One stack = one group. Delete the stack, and all of it goes away.

You say **what** you want, not **how**. CloudFormation finds the right order.

## Your first template

A private, encrypted bucket that cleans itself:

```yaml file=bucket.yaml
AWSTemplateFormatVersion: "2010-09-09"
Description: My first stack - a private bucket

Parameters:
  Env:
    Type: String
    Default: test
    AllowedValues: [test, production]

Resources:
  Files:
    Type: AWS::S3::Bucket
    DeletionPolicy: Retain
    UpdateReplacePolicy: Retain
    Properties:
      PublicAccessBlockConfiguration:
        BlockPublicAcls: true
        BlockPublicPolicy: true
        IgnorePublicAcls: true
        RestrictPublicBuckets: true
      LifecycleConfiguration:
        Rules:
          - Id: delete-temporary-files
            Status: Enabled
            Prefix: tmp/
            ExpirationInDays: 7
      Tags:
        - Key: env
          Value: !Ref Env

Outputs:
  BucketName:
    Value: !Ref Files
```

The four parts:

| Part | Meaning |
|---|---|
| `Parameters` | Questions that you can answer differently each time |
| `Resources` | The things to create. **The only part you must have.** |
| `Outputs` | Values to show at the end |
| `DeletionPolicy: Retain` | Keep this bucket, even if the stack is deleted |

Create the stack:

```bash
aws cloudformation deploy \
  --template-file bucket.yaml \
  --stack-name my-first-stack \
  --parameter-overrides Env=test
```

```output
Waiting for changeset to be created..
Waiting for stack create/update to complete
Successfully created/updated stack - my-first-stack
```

Change something in the file, for example `7` to `14` days. Run the **same command** again. CloudFormation changes only the difference.

### The same in the console

```screen
path: CloudFormation > Stacks > my-first-stack
title: The page of a stack
bar: my-first-stack || -Delete {1} | Update {2} | Stack actions ▾ {3} | Create stack ▾
tabs: Stack info | *Events {4} | Resources {5} | Outputs {6} | Parameters | Template | Change sets
table: Time | Logical ID | Status | Reason
row: 10:15:32 | my-first-stack | (bad) ROLLBACK_COMPLETE | -
row: 10:15:20 | Logs | (off) DELETE_COMPLETE | -
row: *10:15:08 | Bucket | (bad) CREATE_FAILED {7} | my-bucket already exists
row: 10:15:02 | Bucket | (wait) CREATE_IN_PROGRESS | -
row: 10:14:58 | my-first-stack | (wait) CREATE_IN_PROGRESS | User Initiated
---
1. [!] **Delete.** Deletes **everything** that the stack created. Things with `DeletionPolicy: Retain` stay.
2. **Update.** Give it a new template. Always look at the **change set** before you say yes.
3. **Stack actions.** **Detect drift** shows what somebody changed by hand. **Edit termination protection** protects the stack.
4. **Events.** What happened, newest on top. Look here when something fails.
5. **Resources.** All things of this stack, with links.
6. **Outputs.** The values that you need, such as the address of the website.
7. [+] **The first error.** Read from the **bottom** to the top, and stop at the first `CREATE_FAILED`. All other red lines are only results of this one.
```

## Connect resources together

| Code | Gives |
|---|---|
| `!Ref WebServer` | The ID or name of a resource, or the value of a parameter |
| `!GetAtt WebServer.PrivateIp` | One detail of a resource |
| `!Sub "logs-${AWS::AccountId}"` | Text with values inside |
| `!ImportValue shared-vpc-id` | A value from another stack |

Because the security group uses `!Ref Vpc`, CloudFormation knows that it must create the VPC first.

## Look before you change

Some changes are harmless. Others **replace** a resource: AWS creates a new one and deletes the old one. For a database, that means **losing the data**.

Always look first with a **change set**:

```bash
aws cloudformation deploy --template-file bucket.yaml \
  --stack-name my-first-stack --no-execute-changeset

aws cloudformation describe-change-set --stack-name my-first-stack \
  --change-set-name CHANGE_SET_ARN_FROM_ABOVE \
  --query "Changes[].ResourceChange.[Action,LogicalResourceId,Replacement]" --output table
```

If you see `Replacement: True` next to a database, **stop** and think.

> [!key] Protect important data
> For databases and buckets, set `DeletionPolicy: Retain` or `Snapshot`, and also `UpdateReplacePolicy`. For production stacks, turn on **termination protection**:
> `aws cloudformation update-termination-protection --stack-name shop --enable-termination-protection`

## When something fails

If one resource cannot be created, CloudFormation goes **back** to the state before. This is called **rollback**. Your account is not left half-built.

To find the reason, look at the **first** error, not the last:

```bash
aws cloudformation describe-stack-events --stack-name my-first-stack \
  --query "StackEvents[?contains(ResourceStatus,'FAILED')].[LogicalResourceId,ResourceStatusReason]" \
  --output table
```

| Message | Usually means |
|---|---|
| `already exists` | You chose a fixed name that is used. Do not set names. Let AWS choose. |
| `not authorized` | Your user has no permission for this service |
| `CAPABILITY_IAM` | The template creates IAM roles. Add `--capabilities CAPABILITY_IAM`. |
| `DELETE_FAILED` on a bucket | The bucket is not empty |

## Drift: someone clicked

If someone changes a resource by hand, the template and reality are different. This is **drift**. CloudFormation can find it:

```bash
aws cloudformation detect-stack-drift --stack-name my-first-stack
aws cloudformation describe-stack-resource-drifts --stack-name my-first-stack \
  --stack-resource-drift-status-filters MODIFIED DELETED
```

> [!mistake] Fixing things quickly by hand
> If a stack created it, change it only through the stack. If not, the next update can remove your change, or fail.

## Good habits

- Keep templates in **Git**. Then you see who changed what.
- Check templates before you use them: `cfn-lint bucket.yaml` (free tool).
- Use **small stacks**: network, database, app. Then a mistake in the app cannot delete the database.
- Never write passwords in templates.
- Put tags on the stack. They go to its resources.

## I already have things that I clicked

The **IaC generator** in the CloudFormation console can scan your account and write a template for existing resources. It is not perfect, but it is a good start.

## What does it cost?

CloudFormation is **free** for AWS resources. You pay only for what it creates.

> [!cost] It saves money too
> Practice with a stack, and delete the stack at the end. Nothing is forgotten: no disk, no IP address, no NAT gateway. This is the best habit against surprise bills.

## Clean up

```bash
aws cloudformation delete-stack --stack-name my-first-stack
```

The bucket stays, because we wrote `Retain`. Find its name with `aws s3 ls`, and delete it with `aws s3 rb s3://BUCKET_NAME --force`.

> [!exercise] Look into the change set
> 1. A change set shows `Modify`, `Replacement: True` for your RDS database. What will happen?
> 2. A stack is in the state `ROLLBACK_COMPLETE`. Your next deploy fails. What must you do?
> 3. You delete a stack, and get `DELETE_FAILED` for an S3 bucket.
> 4. A colleague changed a security group in the console. How do you find this, and what do you do?
>
> **Answers:** 1. A **new, empty** database is created, and the old one is deleted. Stop. Look for the property that causes it, and make a snapshot first. 2. This state exists only after a failed **first** creation. Delete the stack and create it again. Read the **first** error in the events, not the last. 3. The bucket is not empty. Empty it, all versions too, and delete the stack again. 4. Drift detection shows it. Put the change into the template if it was right, or deploy again to remove it.

## Summary

- A template is a recipe, and a stack is the result.
- Run the same command to create and to update.
- Look at the change set, and watch for `Replacement`.
- Protect data with `Retain` or `Snapshot`.
- Delete a stack, and everything in it goes away.

```quiz
Q: You need the same setup for test and production. What do you use?
A: The same template with a different parameter, as two stacks.
Q: What does Replacement: True mean in a change set?
A: AWS will create a new resource and delete the old one. For a database, you could lose data.
Q: A stack failed. Which error should you read?
A: The first FAILED event, because later errors are often only a result of it.
```
