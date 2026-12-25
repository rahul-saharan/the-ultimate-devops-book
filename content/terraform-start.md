# Terraform: From the First File to a Web Server

With **Terraform** you write what you want in text files, and Terraform builds it: servers, networks, databases. It works with AWS, Azure, Google Cloud and hundreds of other services. In job ads for DevOps, about half ask for it.

You saw a short comparison in [CDK and Terraform](#/ch/cdk-terraform). Now you really learn it.

## How Terraform thinks

```arch
title: Terraform compares three things
size: 6x3.6
node: code "Your files|what you want" 0,0 files:purple
node: state "State|what I built" 0,1.6 db:teal
node: tf "Terraform|compares" 1.8,0.8 gear:k8s
node: aws "Real AWS|what is there" 1.8,2.4 cloud:orange
node: plan "Plan|what must change" 3.5,0.8 search:green
node: ok "You say yes" 5,0.8 user:blue
edge: code > tf
edge: state > tf
edge: aws > tf tb
edge: tf > plan
edge: plan > ok
edge: ok > aws "apply" br
step: code > tf | You write: "one server, size t4g.micro".
step: state > tf | The **state** is Terraform's memory: which real things belong to which lines in your files.
step: aws > tf | Terraform asks AWS how these things look right now.
step: tf > plan | It shows the difference: add, change, destroy.
step: plan > ok | You read the plan. This is your most important job.
step: ok > aws | Only after your **yes** it changes AWS, and it writes the state again.
```

## Install it and log in

On macOS: `brew install hashicorp/tap/terraform`. For Linux and Windows, see `developer.hashicorp.com/terraform/install`. Then:

```bash
terraform version
aws login
aws sts get-caller-identity
```

Terraform uses the same login as the AWS CLI. If your Terraform version cannot read the new `aws login` session, run `eval "$(aws configure export-credentials --format env)"` first. No keys in the files!

## The language in five minutes

The language is **HCL**. Everything is a **block**:

```hcl
resource "aws_s3_bucket" "photos" {
  bucket_prefix = "shop-photos-"
}
```

| Part | Meaning |
|---|---|
| `resource` | The kind of block: build something |
| `"aws_s3_bucket"` | What to build |
| `"photos"` | The name **inside your files**. AWS does not see it. |
| `bucket_prefix = ...` | A setting |

Other blocks:

| Block | What it does |
|---|---|
| `provider` | Which cloud, which Region |
| `variable` | An input, so that you can use the code again |
| `output` | A value to show at the end |
| `data` | Look up something that already exists |
| `locals` | A small name for a longer value |

## Build a web server

Make a folder `web` with four files.

```hcl file=web/versions.tf
terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = var.region
  default_tags {
    tags = {
      project = var.name
      managed = "terraform"
    }
  }
}
```

`default_tags` puts these tags on everything. Your bill will thank you.

```hcl file=web/variables.tf
variable "region" {
  type    = string
  default = "us-east-1"
}

variable "name" {
  type    = string
  default = "book-web"
}

variable "instance_type" {
  type        = string
  default     = "t4g.micro"
  description = "Size of the server. t4g is Arm (Graviton)."

  validation {
    condition     = startswith(var.instance_type, "t4g.")
    error_message = "Use a t4g size, because the image is for Arm."
  }
}
```

```hcl file=web/main.tf
data "aws_vpc" "default" {
  default = true
}

data "aws_ssm_parameter" "al2023" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64"
}

resource "aws_security_group" "web" {
  name_prefix = "${var.name}-"
  description = "Web server: HTTP from everywhere"
  vpc_id      = data.aws_vpc.default.id

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_vpc_security_group_ingress_rule" "http" {
  security_group_id = aws_security_group.web.id
  description       = "HTTP"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
}

resource "aws_vpc_security_group_egress_rule" "all" {
  security_group_id = aws_security_group.web.id
  description       = "All outgoing traffic"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}

resource "aws_instance" "web" {
  ami                         = data.aws_ssm_parameter.al2023.value
  instance_type               = var.instance_type
  vpc_security_group_ids      = [aws_security_group.web.id]
  user_data_replace_on_change = true

  user_data = <<-EOT
    #!/bin/bash
    set -euo pipefail
    dnf install -y nginx
    echo "<h1>Hello from ${var.name}</h1>" > /usr/share/nginx/html/index.html
    systemctl enable --now nginx
  EOT

  metadata_options {
    http_tokens = "required"
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = 8
    encrypted   = true
  }

  tags = { Name = var.name }

  lifecycle {
    ignore_changes = [ami]
  }
}
```

```hcl file=web/outputs.tf
output "url" {
  value = "http://${aws_instance.web.public_ip}"
}
```

Look at `aws_security_group.web.id` inside the server. This is a **reference**. Terraform sees it and knows the order: first the security group, then the server. You never write the order yourself.

## Four commands

```bash
cd web
terraform init
terraform plan
terraform apply
terraform destroy
```

| Command | What it does | Changes AWS? |
|---|---|---|
| `init` | Downloads the AWS provider. Once for each folder. | No |
| `plan` | Shows what would happen | No |
| `apply` | Shows the plan again, asks, then does it | **Yes** |
| `destroy` | Deletes everything from these files | **Yes** |

Two helpers for every day: `terraform fmt` makes the files pretty, and `terraform validate` finds mistakes.

### Read the plan

```output
  # aws_instance.web will be created
  + resource "aws_instance" "web" {
      + instance_type = "t4g.micro"
      ...
    }

Plan: 4 to add, 0 to change, 0 to destroy.
```

| Sign | Meaning | Be careful? |
|---|---|---|
| `+` | Create | Costs money |
| `~` | Change in place | Usually fine |
| `-` | Destroy | **Yes** |
| `-/+` | Destroy and create again | **Yes!** On a database, this means that the data is gone. |

> [!key] The last line first
> Always read the last line first: `4 to add, 0 to change, 0 to destroy`. If you see a number before *destroy* that you did not expect, stop.

After `apply`, open the `url`. After about two minutes, nginx answers.

## Change something

Change the text in `user_data` and run `terraform plan`:

```output
-/+ aws_instance.web must be replaced
      ~ user_data = "..." # forces replacement
```

The server will be deleted and made again. That is right for a web server without data. For servers with data you would leave `user_data_replace_on_change` out.

## Repeat without copying

`for_each` makes one thing for each item:

```hcl file=queues/main.tf
locals {
  queues = {
    orders = 30
    emails = 60
    images = 300
  }
}

resource "aws_sqs_queue" "this" {
  for_each                   = local.queues
  name                       = "shop-${each.key}"
  visibility_timeout_seconds = each.value
}

output "urls" {
  value = { for name, queue in aws_sqs_queue.this : name => queue.url }
}
```

To add a queue, add one line to the list.

> [!tip] for_each or count?
> `count = 3` numbers things: 0, 1, 2. If you remove the first, all others move, and Terraform makes them new. `for_each` uses names, so the others stay. Use `count` only for "yes or no": `count = var.make_it ? 1 : 0`.

## Protect what is important

```hcl
resource "aws_db_instance" "shop" {
  # ...
  deletion_protection = true

  lifecycle {
    prevent_destroy = true
  }
}
```

`prevent_destroy` makes Terraform refuse a plan that deletes this.

## Common mistakes

| Mistake | What happens | Better |
|---|---|---|
| Change something in the console | The next plan wants to change it back. This is called **drift**. | Change the file |
| The state is only on your laptop | You lose the laptop, and Terraform knows nothing | [State in S3](#/ch/terraform-team) |
| `apply -auto-approve` by hand | You did not read the plan | Only in a pipeline, after a review |
| Password in a `.tf` file | It is in Git for ever | Secrets Manager |
| Forget `destroy` after practice | You pay | Put it in your calendar |

## What does it cost?

Terraform on your computer is free. This example costs about **$10 a month** if you leave it on: `t4g.micro` $6.13, IPv4 address $3.65, disk $0.64. For one hour of practice it is about one cent.

## Clean up

```bash
terraform destroy
```

Read the list, type `yes`, and wait for `Destroy complete!`.

> [!exercise] Make it yours
> 1. Add a variable `message`, and show its text on the page.
> 2. Add an output with the ID of the server.
> 3. Run `terraform apply -var 'message=Hello Rina'`.
> 4. Change the tag `Name` in the console. Run `terraform plan`. What does Terraform say?
> 5. Destroy everything.
>
> **Answers:** 3. A new text in the user data can mean `must be replaced`. Then Terraform deletes the server and creates a new one. Read the plan before you say yes. 4. Terraform sees the difference and wants to change it back: `~ "Name" = "my-tag" -> "web"` and `Plan: 0 to add, 1 to change`. This is called **drift**. The code is the truth, not the console.

## Summary

- Terraform compares your files, its state and the real world, and shows a plan.
- `init`, `plan`, `apply`, `destroy`. Read the last line of the plan first.
- References between blocks decide the order.
- `for_each` repeats, variables make the code reusable.
- Never change by hand what Terraform manages.

```quiz
Q: What does -/+ mean in a plan?
A: The thing will be destroyed and created again. Dangerous for databases.
Q: Why do you not write in which order to create things?
A: Terraform finds the order from the references between the blocks.
Q: What is drift?
A: The real thing is different from your files, for example because somebody changed it in the console.
Q: Does terraform plan change anything in AWS?
A: No. It only shows what would change.
```
