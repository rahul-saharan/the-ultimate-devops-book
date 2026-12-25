# Terraform in a Team: State, Modules and Environments

Alone, Terraform is easy. With five people and three environments, new questions come: Where is the state? How do we avoid copying? Who may apply? This chapter shows the way that most good teams use.

## 1. State in one shared place

If each person has their own state, two people build the same thing twice. Put the state in S3, with a **lock**:

```arch
title: One state, one lock
size: 6x2.8
group: "S3 bucket, private, with versions" 3.2,0 2.7x2.75 soft
node: a "Rina|terraform apply" 0.2,0.25 user:blue
node: b "Omar|terraform apply" 0.2,1.5 user:orange
node: l "Lock file|one at a time" 3.4,0.25 lock:red
node: s "State file" 4.8,1.5 r_objects
edge: a > l "1. takes the lock" ok
edge: b > l "must wait" bad rb
edge: l > s "2. writes" rt
step: a > l | Rina starts. Terraform writes a small **lock file** into the bucket.
step: b > l | Omar starts one second later. Terraform sees the lock and says: "Somebody else is working."
step: l > s | Rina's changes are saved in the state. The lock is removed. Now Omar can go on, and he sees Rina's work.
```

Create the bucket once (a bucket for the state cannot be in its own state):

```bash
B=my-terraform-state-111122223333
aws s3api create-bucket --bucket $B
aws s3api put-bucket-versioning --bucket $B \
  --versioning-configuration Status=Enabled
```

Then in every project:

```hcl file=backend.tf
terraform {
  backend "s3" {
    bucket       = "my-terraform-state-111122223333"
    key          = "shop/prod/network.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }
}
```

> [!warning] The state contains secrets
> Terraform writes everything into the state, also passwords, as plain text. Give access to the bucket only to the people and pipelines that need it. For passwords, use `manage_master_user_password = true` on RDS, so Terraform never sees them.

## 2. Many small states, not one large

If everything is in one state, each plan takes ten minutes, and one mistake can hurt everything. Cut it where things change at a different speed:

| State | Changes | Who |
|---|---|---|
| `network` | Almost never | Platform team |
| `database` | Seldom | Carefully, two people |
| `app` | Every day | Every developer |

One state reads from another through SSM parameters or a data source:

```hcl
data "aws_vpc" "main" {
  tags = { Name = "shop-prod" }
}
```

## 3. Modules: write once, use often

A **module** is a folder with `.tf` files that you can call like a function.

```text
terraform/
  modules/
    service/          main.tf  variables.tf  outputs.tf
  envs/
    test/             main.tf  backend.tf
    prod/             main.tf  backend.tf
```

The module, here a queue with a dead-letter queue and an alarm:

```hcl file=modules/queue/main.tf
terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = ">= 6.0" }
  }
}

variable "name" {
  type = string
}

variable "alarm_topic_arn" {
  type    = string
  default = null
}

resource "aws_sqs_queue" "dead" {
  name                      = "${var.name}-dead"
  message_retention_seconds = 14 * 24 * 3600
}

resource "aws_sqs_queue" "main" {
  name = var.name
  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.dead.arn
    maxReceiveCount     = 5
  })
}

resource "aws_cloudwatch_metric_alarm" "dead" {
  count               = var.alarm_topic_arn == null ? 0 : 1
  alarm_name          = "${var.name}-dead-letters"
  namespace           = "AWS/SQS"
  metric_name         = "ApproximateNumberOfMessagesVisible"
  dimensions          = { QueueName = aws_sqs_queue.dead.name }
  statistic           = "Maximum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  alarm_actions       = [var.alarm_topic_arn]
}

output "url" {
  value = aws_sqs_queue.main.url
}
```

And how you use it:

```hcl file=envs/prod/main.tf
provider "aws" {
  region = "us-east-1"
}

module "orders" {
  source = "../../modules/queue"
  name   = "shop-prod-orders"
}

module "emails" {
  source = "../../modules/queue"
  name   = "shop-prod-emails"
}

output "orders_url" {
  value = module.orders.url
}
```

Now every queue in the company has a dead-letter queue. Nobody can forget it.

> [!mistake] A module for everything
> Do not wrap one single resource in a module "for later". You only add another layer that hides things. Write a module when you copied the same thing the **second** time.

There are good public modules, such as `terraform-aws-modules/vpc/aws`. Always write a fixed version, and read what it creates. That VPC module can create NAT gateways for $33 a month each.

## 4. Environments

Test and production should be **the same code with other numbers**. There are two ways:

| Way | How | Good | Not so good |
|---|---|---|---|
| **Folders** | `envs/test`, `envs/prod`, each calls the same modules | Clear, separate state, separate account | A little copying |
| **Workspaces** | One folder, `terraform workspace select prod` | Short | Easy to be in the wrong one |

Use **folders** for test and production. They are boring and safe. The best is one AWS account for each.

## 5. Nobody applies from a laptop

```arch
title: The plan is part of the review
size: 6x2.7
node: a "Pull request" 0,0 git:orange
node: b "fmt, validate|security scan" 1.6,0 check:teal
node: c "terraform plan|in the comments" 3.2,0 search:blue
node: d "Second person|reads the plan" 4.8,0 user:purple
node: e "Merge" 4.8,1.45 git:green
node: f "terraform apply|the same plan" 3.2,1.45 gear:k8s
node: g "AWS" 1.6,1.45 cloud:orange
edge: a > b
edge: b > c
edge: c > d
edge: d > e
edge: e > f
edge: f > g
step: a > b | A change arrives as a pull request. A machine checks form and mistakes.
step: b > c | The pipeline runs `plan` with a role that can only **read**.
step: c > d | The reviewer reads the plan, not only the code. "Why is there 1 to destroy?"
step: d > e | Approved.
step: e > f | After the merge, another role that can **write** runs `apply`.
```

```yaml file=.github/workflows/terraform.yml
name: terraform
on:
  pull_request:
    paths: ["terraform/**"]
  push:
    branches: [main]
    paths: ["terraform/**"]

permissions:
  id-token: write
  contents: read

concurrency: terraform-prod

defaults:
  run:
    shell: bash
    working-directory: terraform/envs/prod

jobs:
  plan:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: hashicorp/setup-terraform@v4
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: arn:aws:iam::111122223333:role/terraform-plan
          aws-region: us-east-1
      - run: terraform fmt -check -recursive ../..
      - run: terraform init -input=false
      - run: terraform validate
      - run: terraform plan -input=false -lock=false -no-color | tee "$GITHUB_STEP_SUMMARY"

  apply:
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v7
      - uses: hashicorp/setup-terraform@v4
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: arn:aws:iam::111122223333:role/terraform-apply
          aws-region: us-east-1
      - run: terraform init -input=false
      - run: terraform apply -input=false -auto-approve
```

`shell: bash` is important here. Without it, a plan that fails could still show green, because `tee` was fine.

`environment: production` can ask a person for a click before it runs. See [GitHub Actions](#/ch/github-actions).

## 6. Things that already exist

Somebody built a bucket by hand two years ago. You want it in Terraform, without deleting it. Write an **import** block:

```hcl file=import.tf
import {
  to = aws_s3_bucket.old
  id = "company-files-2024"
}
```

```bash
terraform plan -generate-config-out=generated.tf
```

Terraform writes the code for you into `generated.tf`. Clean it up, and run `plan` until it says **No changes**. Then `apply`.

You want to **rename** something in your code? Without help, Terraform deletes the old one and creates a new one. Tell it that it is the same thing:

```hcl
moved {
  from = aws_s3_bucket.old
  to   = aws_s3_bucket.company_files
}
```

You want Terraform to **forget** something, but not delete it:

```hcl
removed {
  from = aws_s3_bucket.company_files
  lifecycle {
    destroy = false
  }
}
```

## 7. Repair kit

| Problem | What to do |
|---|---|
| `Error acquiring the state lock` | Is somebody working? If the program really died: `terraform force-unlock ID` |
| The plan wants to delete a lot | **Stop.** Wrong folder? Wrong account? Wrong state? |
| Somebody changed things by hand | `terraform plan -refresh-only` shows the drift |
| The state is broken | Get the older version from S3. That is why versioning is on. |
| One thing is broken and must be new | `terraform apply -replace=aws_instance.web` |
| What is in the state? | `terraform state list` |

> [!warning] Never edit the state file by hand
> It is JSON, and it looks easy. One wrong character, and Terraform wants to build everything again. Use `import`, `moved` and `removed`.

## See the price in the pull request

The free tool **Infracost** reads the plan and writes a comment: "This change costs +$32.85 a month." Then people talk about money **before** the bill comes.

> [!exercise] Move a state to S3
> Take the web server from [your first Terraform chapter](#/ch/terraform-start). Create the bucket, add `backend.tf`, and run `terraform init -migrate-state`. Look into the bucket. Then destroy the server.
>
> **What you should see:** Terraform asks "Do you want to copy existing state to the new backend?". Say `yes`. The bucket now has one JSON file. Download it and look for passwords: they are there in clear text. So this bucket must be private and encrypted, and few people may read it. Destroy the server, but delete the bucket **last**: the state lives in it.

## Summary

- State in S3 with versioning, encryption and `use_lockfile`.
- Several small states. Folders for environments, one account for each.
- Write a module when you copy the second time.
- The plan is part of the review, and only the pipeline applies.
- `import`, `moved` and `removed` change the state safely.

```quiz
Q: Two people run terraform apply at the same time. What protects the state?
A: The lock. The second one must wait.
Q: You rename a resource in the code. How do you stop Terraform from deleting it?
A: With a moved block from the old name to the new name.
Q: Why should the plan job and the apply job use different roles?
A: The plan only needs to read. If a pull request is bad, it cannot change anything.
Q: Where do you get an old version of a broken state?
A: From the versions in the S3 bucket.
```
