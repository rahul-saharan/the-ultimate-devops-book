# Terraform for Years: Tests, Drift and Accidents

The first `apply` is easy. The hard part comes after two years: 600 resources, eight people, three versions behind, and somebody changed things by hand. This chapter is about **that** Terraform. It is also what they ask in interviews for senior jobs.

You can try most of it on your own computer, without a cloud account.

## How big should one state be?

At the beginning, everything is in one folder. Then each `plan` takes six minutes, and a small change of a tag could delete the database. Cut it into layers:

```arch
title: One state for everything, or layers?
size: 6.4x3.9
group: "Risky: one state" 0.1,0.1 2.2x3.6 private
group: "Better: layers" 2.6,0.1 3.7x3.6 public
node: all "Everything|600 things, 6 min" 0.65,0.9 db:red
node: ppl "8 people|wait for one lock" 0.65,2.4 users
node: net "network|changes once a year" 2.95,0.3 db:blue
node: data "databases|once a month" 2.95,1.5 db:purple
node: a1 "app shop|every day" 2.95,2.7 db:green
node: a2 "app admin|every day" 4.85,2.7 db:green
node: ssm "Parameter Store|IDs for the others" 4.85,0.9 ssm
edge: ppl > all
edge: net > ssm
edge: data > ssm
edge: a1 > data
edge: a2 > ssm
```

Three good rules:

1. **What changes together, stays together.** App and its queue: one state.
2. **What is dangerous, stands alone.** Database and network have their own state. Then a mistake in the app cannot delete them.
3. **Test and production never share a state.**

How does the app know the ID of the network? The network writes it down, and the app reads it:

```hcl
# in the folder network
resource "aws_ssm_parameter" "vpc_id" {
  name  = "/network/prod/vpc-id"
  type  = "String"
  value = aws_vpc.main.id
}

# in the folder app
data "aws_ssm_parameter" "vpc_id" {
  name = "/network/prod/vpc-id"
}
```

You will also see `data "terraform_remote_state"`. It works, but the app then needs the right to read the **whole** state of the network, with all its secrets. The way with parameters is cleaner.

> [!tip] A good size
> If `plan` is faster than one minute and you understand its result completely, the size is right.

## Tests, without a cloud and without costs

You wrote a module that ten teams use. Does it still do what it should after your change? Terraform can test itself. This module makes a bucket. In production, it is protected. In test, it is easy to delete:

```hcl file=modules/bucket/main.tf
terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
}

variable "name" {
  type        = string
  description = "Name of the bucket, without the stage"
  validation {
    condition     = can(regex("^[a-z0-9-]{3,40}$", var.name))
    error_message = "Only small letters, numbers and -, 3 to 40 characters."
  }
}

variable "stage" {
  type = string
}

resource "aws_s3_bucket" "this" {
  bucket        = "${var.name}-${var.stage}"
  force_destroy = var.stage != "prod"
}

resource "aws_s3_bucket_public_access_block" "this" {
  bucket                  = aws_s3_bucket.this.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "this" {
  count  = var.stage == "prod" ? 1 : 0
  bucket = aws_s3_bucket.this.id
  versioning_configuration {
    status = "Enabled"
  }
}

output "name" {
  value = aws_s3_bucket.this.bucket
}
```

And this is the test:

```hcl file=modules/bucket/tests/bucket.tftest.hcl
mock_provider "aws" {}

variables {
  name = "shop-photos"
}

run "test_is_cheap_and_easy_to_delete" {
  variables {
    stage = "test"
  }
  assert {
    condition     = aws_s3_bucket.this.force_destroy
    error_message = "A test bucket must be easy to delete."
  }
  assert {
    condition     = length(aws_s3_bucket_versioning.this) == 0
    error_message = "Test needs no old versions."
  }
}

run "prod_is_protected" {
  variables {
    stage = "prod"
  }
  assert {
    condition     = !aws_s3_bucket.this.force_destroy
    error_message = "Nobody may delete a full production bucket."
  }
  assert {
    condition     = length(aws_s3_bucket_versioning.this) == 1
    error_message = "Production must keep old versions."
  }
  assert {
    condition     = output.name == "shop-photos-prod"
    error_message = "The stage must be in the name."
  }
}

run "bad_names_are_refused" {
  command = plan
  variables {
    name  = "Shop Photos"
    stage = "test"
  }
  expect_failures = [var.name]
}
```

The line **`mock_provider "aws" {}`** is the trick: it plays AWS. You need no account, no password, and nothing is built.

```bash
cd modules/bucket
terraform init
terraform test
```

```output
  run "test_is_cheap_and_easy_to_delete"... pass
  run "prod_is_protected"... pass
  run "bad_names_are_refused"... pass

Success! 3 passed, 0 failed.
```

Now make a typical mistake. Somebody renames the stage in the module, `!= "prod"` into `!= "production"`:

```output
  run "prod_is_protected"... fail

│ aws_s3_bucket.this.force_destroy is true

Nobody may delete a full production bucket.
```

The test saved your production data. In the pipeline this takes ten seconds.

## A pyramid of checks

| Check | Finds | Time | Cost |
|---|---|---|---|
| `terraform fmt -check` | Ugly code | 1 s | $0 |
| `terraform validate` | Wrong names, wrong types | 3 s | $0 |
| [`tflint`](https://github.com/terraform-linters/tflint) | A server type that does not exist, unused variables | 5 s | $0 |
| `trivy config .` | Open firewall, no encryption | 5 s | $0 |
| `terraform test` with mock | Wrong logic in your module | 10 s | $0 |
| `terraform plan` | What will really change | 1 min | $0 |
| `terraform test` without mock | Does it really work? Builds it, checks, deletes it | 10 min | Some cents |

Run the first six at every pull request. The last one at night, for important modules.

## Drift: somebody clicked

**Drift** means: the cloud is different from the code. Somebody opened a port in the console on a bad night, and never told anybody.

Try it on your computer:

```hcl file=drill/main.tf
terraform {
  required_providers {
    local = { source = "hashicorp/local", version = "~> 2.5" }
  }
}

resource "local_file" "settings" {
  filename = "${path.module}/out/settings.txt"
  content  = "color = blue\n"
}

resource "local_file" "users" {
  filename = "${path.module}/out/users.txt"
  content  = "anna\nben\n"
}
```

```bash
cd drill
terraform init
terraform apply
echo "color = red" > out/settings.txt
terraform plan -detailed-exitcode
echo "exit code: $?"
```

```output
Plan: 1 to add, 0 to change, 0 to destroy.
exit code: 2
```

`-detailed-exitcode` speaks to machines: **0** means all the same, **1** means error, **2** means something is different. With this, a robot can look every morning:

```yaml file=.github/workflows/drift.yml
name: drift

on:
  schedule:
    - cron: "17 5 * * 1-5"
  workflow_dispatch:

permissions:
  id-token: write
  contents: read
  issues: write

jobs:
  look:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: arn:aws:iam::111122223333:role/terraform-read-only
          aws-region: us-east-1
      - uses: hashicorp/setup-terraform@v4
        with:
          terraform_wrapper: false
      - run: terraform init -input=false
      - name: Is something different?
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          code=0
          terraform plan -input=false -lock=false -detailed-exitcode -no-color > plan.txt || code=$?
          case $code in
            0) echo "All the same." ;;
            2) grep -E '^  #|^Plan' plan.txt > short.txt
               gh issue create --title "Drift found $(date +%F)" --body-file short.txt ;;
            *) cat plan.txt; exit 1 ;;
          esac
```

The role can only **read**. This robot repairs nothing. It tells you, and you decide:

```mermaid
flowchart TB
    A[Drift found] --> B{Was the change by hand right?}
    B -->|No| C["terraform apply<br/>puts it back"]:::ok
    B -->|Yes| D["Write it into the code,<br/>until plan says: No changes"]:::ok
    B -->|Another program does it,<br/>for example auto scaling| E["ignore_changes<br/>for this one setting"]
```

> [!best] The real medicine
> Take away the right to change things by hand in production. People get read-only access, and the pipeline has the only writing role. For emergencies there is a special role, and using it sends a message to everybody.

## Rebuild the house while people live in it

You want to rename something, or put it into a module. For Terraform, a new name is a **new thing**. Look:

```bash
sed -i 's/"settings" {/"config" {/' main.tf
terraform plan
```

```output
  # local_file.config will be created
  # local_file.settings will be destroyed
Plan: 1 to add, 0 to change, 1 to destroy.
```

With a file, who cares. With a database, this is the end of the company. Tell Terraform that it is the same thing:

```hcl
moved {
  from = local_file.settings
  to   = local_file.config
}
```

```output
  # local_file.settings has moved to local_file.config
Plan: 0 to add, 0 to change, 0 to destroy.
```

It also works for bigger steps:

| You want to | Write |
|---|---|
| Put it into a module | `from = aws_s3_bucket.photos`, `to = module.photos.aws_s3_bucket.this` |
| From `count` to `for_each` | `from = aws_subnet.a[0]`, `to = aws_subnet.a["us-east-1a"]` |
| Into **another state** | Old folder: `removed` with `destroy = false`. New folder: `import`. |

> [!key] The rule for every rebuild
> The plan must say **0 to destroy**. If it says anything else, you are not ready. And never rebuild and change something in the same pull request.

## Accidents, and how to get out

### The state is gone

```bash
mv terraform.tfstate away
terraform plan
```

```output
Plan: 2 to add, 0 to change, 0 to destroy.
```

Both files still exist, but Terraform has lost its memory. In a cloud, `apply` would now fail with "already exists", or build everything a second time, and you pay double. **Do not run apply.** Bring the memory back:

```bash
mv away terraform.tfstate
```

With a bucket in S3, versioning is your memory:

```bash
aws s3api list-object-versions --bucket my-name-tfstate --prefix shop/terraform.tfstate \
  --query 'Versions[].[LastModified,VersionId,Size]' --output table
aws s3api get-object --bucket my-name-tfstate --key shop/terraform.tfstate \
  --version-id "THE-VERSION" good.tfstate
terraform state push good.tfstate
```

If Terraform refuses because the number inside (`serial`) is older, compare both files first. Then use `-force`.

### apply stopped in the middle

The internet was gone, or there was an error at resource 14 of 30. This is **not** a disaster. Terraform wrote down the 13 that worked. Repair the reason, and run `apply` again. It goes on with the rest.

If you see a file `errored.tfstate`, the state could not be saved. Then: `terraform state push errored.tfstate`.

### "Error acquiring the state lock"

Somebody is working, or a pipeline died. The message tells you who and since when. Ask first. Only if you are sure: `terraform force-unlock ID`.

### The plan wants to delete everything

Read the first lines again. In this order: Wrong folder? Wrong account? Wrong `-var-file`? Did somebody delete a module? In nine of ten cases it is one of these.

### Something must be deleted that is protected

This is right so. `prevent_destroy` and `deletion_protection` need **two** pull requests: one takes the protection away, the next one deletes. Two chances to say "stop".

## Updates without fear

Providers get a new version every week. If you wait for two years, the update is a project. If you do it each month, it takes ten minutes.

1. Write versions with `~>`: `version = "~> 6.0"` allows 6.1 and 6.75, but not 7.0.
2. Put `.terraform.lock.hcl` into Git. Everybody then uses exactly the same version.
3. Let a robot ask. In `.github/dependabot.yml`:

```yaml file=.github/dependabot.yml
version: 2
updates:
  - package-ecosystem: terraform
    directories: ["/**"]
    schedule:
      interval: monthly
```

4. The pull request comes with a plan. **No changes?** Merge. For a new big number (6 to 7), read the "upgrade guide" of the provider first.

## Terraform or OpenTofu?

In 2023, HashiCorp changed the license of Terraform. You may still use it for free in your company. Only selling a competing product is not allowed. Some people did not like it, and made a free copy from the last open version: **OpenTofu**.

| | Terraform | OpenTofu |
|---|---|---|
| Command | `terraform` | `tofu` |
| Language, providers, state | The same | The same, some extras |
| Encrypts the state by itself | No (the bucket does it) | Yes |
| Who decides? | HashiCorp, part of IBM | Linux Foundation |
| In job ads | Almost always this word | "Terraform/OpenTofu" more and more |

Learn it once, and you know both. A company should choose one, and not mix them on the same state: they grow apart slowly.

There are also services that run Terraform for you, with a web page, rights and history: **HCP Terraform**, **Spacelift**, **env0**, **Scalr**, or **Atlantis** (free, on your own server). For fewer than ten people, GitHub Actions is enough.

> [!cost] Terraform itself is free. The mistakes are not.
> The most expensive ones: a forgotten test environment, `count = 30` in place of 3, and a NAT gateway for each zone in each of ten environments. Two things help: the tag `delete = "friday"` with a robot that looks for it, and [the price in the pull request](#/ch/terraform-team).

> [!exercise] Interview questions
> 1. "Your colleague deleted the state file. What do you do?"
> 2. "The plan shows a change that nobody made. Where does it come from?"
> 3. "How do you move a database from one state to another?"
>
> **Answers:** 1. Nobody runs `apply`. Get the last version from the bucket, `state push`, then `plan` must say "No changes". No version? Then `import` for each resource. 2. Changed by hand, or by another program, or a new provider version with another default. Look into CloudTrail: who did it? 3. Make a backup. `removed` with `destroy = false` in the old one, `import` in the new one. In both plans: 0 to destroy.

## Summary

- Small states, cut by "what changes together" and "what is dangerous".
- `terraform test` with `mock_provider` tests your modules without a cloud.
- Exit code 2 means drift. Let a robot look every morning.
- For every rename: `moved`, and 0 to destroy.
- Versioning of the state bucket is your life insurance. Try the way back once, before you need it.

```quiz
Q: The state file is lost, but all servers still run. What is the worst thing you can do now?
A: terraform apply. It would build everything a second time or stop with errors in the middle. First get the old version of the state back.
Q: What does mock_provider do?
A: It plays the cloud in a test. You need no account and no money, and you still see if the logic of your module is right.
Q: A plan for a rename says "1 to add, 1 to destroy". What is missing?
A: A moved block. It tells Terraform that the old and the new name are the same thing.
```
