# Project 7: A Web Setup With Terraform

You build the classic web setup again, but like a professional: with **Terraform**, private servers in two zones, a load balancer, servers that grow by themselves, and **tests for your infrastructure**. And you save the NAT gateway with a small trick.

| | |
|---|---|
| **Time** | 90 minutes |
| **Cost** | About **5 cents per hour**. If you forget it: about **$37 a month**. |
| **You learn** | Terraform in several files, private subnets, S3 endpoint, launch template, Auto Scaling, terraform test |

You should know [Terraform from the first chapter](#/ch/terraform-start) and [VPC](#/ch/vpc).

```arch
title: What you build
size: 6.4x4
node: u "Users" 0,1.35 users
group: "VPC 10.20.0.0/16" 1.3,0 5.1x4 vpc
group: "2 public subnets" 1.45,0.35 1.6x3.5 public
group: "2 private subnets" 3.2,0.35 1.6x3.5 private
node: alb "Load balancer" 1.75,1.35 elb
node: a "Server|zone A" 3.5,0.6 ec2
node: b "Server|zone B" 3.5,2.2 ec2
node: ep "S3 endpoint|free" 5.3,0.6 r_endpoint
node: s3 "Amazon Linux|software packages" 5.3,2.2 bucket:teal
edge: u > alb
edge: alb > a
edge: alb > b
edge: a > ep
edge: b > ep
edge: ep > s3
step: u > alb | Users see only the load balancer. It is in two **public** subnets.
step: alb > a | The servers are **private**. They have no public address. Nobody can knock on their door.
step: a > ep | But they must install nginx. Amazon Linux keeps its software in **S3**. An S3 gateway endpoint is a private door to S3, and it is **free**.
step: ep > s3 | So you do not need a NAT gateway, and you save $33 a month.
```

## The files

```text
web/
  versions.tf  variables.tf  network.tf  web.tf  outputs.tf
  tests/web.tftest.hcl
```

Terraform reads all `.tf` files in the folder together. The names are only for people.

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
  region = "us-east-1"
  default_tags {
    tags = { project = var.name, managed = "terraform" }
  }
}
```

```hcl file=web/variables.tf
variable "name" {
  type    = string
  default = "book-tf"
}

variable "servers" {
  type        = object({ min = number, max = number })
  default     = { min = 2, max = 4 }
  description = "How many servers, at least and at most"

  validation {
    condition     = var.servers.min >= 1 && var.servers.max >= var.servers.min
    error_message = "min must be 1 or more, and max must not be smaller than min."
  }
}
```

```hcl file=web/network.tf
data "aws_availability_zones" "here" {
  state = "available"
  filter {
    name   = "opt-in-status"
    values = ["opt-in-not-required"]
  }
}

locals {
  zones = slice(data.aws_availability_zones.here.names, 0, 2)
}

resource "aws_vpc" "main" {
  cidr_block           = "10.20.0.0/16"
  enable_dns_hostnames = true
  tags                 = { Name = var.name }
}

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
}

resource "aws_subnet" "public" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  availability_zone = local.zones[count.index]
  cidr_block        = cidrsubnet(aws_vpc.main.cidr_block, 8, count.index)
  tags              = { Name = "${var.name}-public-${count.index}" }
}

resource "aws_subnet" "private" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  availability_zone = local.zones[count.index]
  cidr_block        = cidrsubnet(aws_vpc.main.cidr_block, 8, count.index + 10)
  tags              = { Name = "${var.name}-private-${count.index}" }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }
}

resource "aws_route_table" "private" {
  vpc_id = aws_vpc.main.id
}

resource "aws_route_table_association" "public" {
  count          = 2
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

resource "aws_route_table_association" "private" {
  count          = 2
  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private.id
}

# The free private door to S3. Amazon Linux gets its software from there.
resource "aws_vpc_endpoint" "s3" {
  vpc_id            = aws_vpc.main.id
  service_name      = "com.amazonaws.us-east-1.s3"
  vpc_endpoint_type = "Gateway"
  route_table_ids   = [aws_route_table.private.id]
}
```

`cidrsubnet("10.20.0.0/16", 8, 10)` cuts a small network out of the big one: `10.20.10.0/24`. Try it with `terraform console`.

```hcl file=web/web.tf
resource "aws_security_group" "alb" {
  name_prefix = "${var.name}-alb-"
  description = "Everybody may open the website"
  vpc_id      = aws_vpc.main.id
}

resource "aws_security_group" "web" {
  name_prefix = "${var.name}-web-"
  description = "Only the load balancer may talk to the servers"
  vpc_id      = aws_vpc.main.id
}

resource "aws_vpc_security_group_ingress_rule" "world_to_alb" {
  security_group_id = aws_security_group.alb.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 80
  to_port           = 80
}

resource "aws_vpc_security_group_egress_rule" "alb_to_web" {
  security_group_id            = aws_security_group.alb.id
  referenced_security_group_id = aws_security_group.web.id
  ip_protocol                  = "tcp"
  from_port                    = 80
  to_port                      = 80
}

resource "aws_vpc_security_group_ingress_rule" "alb_to_web" {
  security_group_id            = aws_security_group.web.id
  referenced_security_group_id = aws_security_group.alb.id
  ip_protocol                  = "tcp"
  from_port                    = 80
  to_port                      = 80
}

resource "aws_vpc_security_group_egress_rule" "web_to_s3" {
  security_group_id = aws_security_group.web.id
  description       = "Only S3, for software"
  prefix_list_id    = aws_vpc_endpoint.s3.prefix_list_id
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
}

resource "aws_lb" "main" {
  name               = var.name
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = aws_subnet.public[*].id
}

resource "aws_lb_target_group" "web" {
  name                 = var.name
  vpc_id               = aws_vpc.main.id
  port                 = 80
  protocol             = "HTTP"
  deregistration_delay = 30

  health_check {
    path              = "/"
    interval          = 10
    healthy_threshold = 2
  }
}

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.main.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.web.arn
  }
}

resource "aws_launch_template" "web" {
  name_prefix            = "${var.name}-"
  image_id               = "resolve:ssm:/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64"
  instance_type          = "t4g.nano"
  vpc_security_group_ids = [aws_security_group.web.id]

  metadata_options {
    http_tokens = "required"
  }

  user_data = base64encode(<<-EOT
    #!/bin/bash
    set -euo pipefail
    dnf install -y nginx
    TOKEN=$(curl -sX PUT http://169.254.169.254/latest/api/token \
      -H "X-aws-ec2-metadata-token-ttl-seconds: 60")
    ZONE=$(curl -s http://169.254.169.254/latest/meta-data/placement/availability-zone \
      -H "X-aws-ec2-metadata-token: $TOKEN")
    echo "<h1>Hello from $(hostname) in $ZONE</h1>" > /usr/share/nginx/html/index.html
    systemctl enable --now nginx
  EOT
  )

  tag_specifications {
    resource_type = "instance"
    tags          = { Name = var.name, project = var.name }
  }
}

resource "aws_autoscaling_group" "web" {
  name                      = var.name
  min_size                  = var.servers.min
  max_size                  = var.servers.max
  vpc_zone_identifier       = aws_subnet.private[*].id
  target_group_arns         = [aws_lb_target_group.web.arn]
  health_check_type         = "ELB"
  health_check_grace_period = 120

  launch_template {
    id      = aws_launch_template.web.id
    version = aws_launch_template.web.latest_version
  }

  instance_refresh {
    strategy = "Rolling"
    preferences {
      min_healthy_percentage = 100
      max_healthy_percentage = 200
    }
  }

  depends_on = [
    aws_route_table_association.private,
    aws_vpc_security_group_egress_rule.web_to_s3,
  ]
}

resource "aws_autoscaling_policy" "cpu" {
  name                   = "cpu-50"
  autoscaling_group_name = aws_autoscaling_group.web.name
  policy_type            = "TargetTrackingScaling"

  target_tracking_configuration {
    target_value = 50
    predefined_metric_specification {
      predefined_metric_type = "ASGAverageCPUUtilization"
    }
  }
}
```

Look at the security groups: the servers can talk to **S3 only**. If an attacker gets into a server, the attacker cannot send your data to a strange address on the internet.

```hcl file=web/outputs.tf
output "url" {
  value = "http://${aws_lb.main.dns_name}"
}
```

## Test it before you build it

Yes, you can test infrastructure. With a **mock**, Terraform pretends that AWS is there. It costs nothing and needs only seconds.

```hcl file=web/tests/web.tftest.hcl
mock_provider "aws" {
  mock_data "aws_availability_zones" {
    defaults = { names = ["us-east-1a", "us-east-1b", "us-east-1c"] }
  }
}

run "servers_are_private" {
  command = plan

  assert {
    condition     = length(aws_subnet.private) == 2
    error_message = "We need two private subnets."
  }

  assert {
    condition     = aws_subnet.private[0].availability_zone != aws_subnet.private[1].availability_zone
    error_message = "The two subnets must be in different zones."
  }

  assert {
    condition     = aws_launch_template.web.metadata_options[0].http_tokens == "required"
    error_message = "Servers must use IMDSv2."
  }
}

run "wrong_numbers_are_refused" {
  command = plan

  variables {
    servers = { min = 3, max = 1 }
  }

  expect_failures = [var.servers]
}
```

```bash
cd web
terraform init
terraform fmt -check
terraform validate
terraform test
```

```output
tests/web.tftest.hcl... pass
  run "servers_are_private"... pass
  run "wrong_numbers_are_refused"... pass

Success! 2 passed, 0 failed.
```

## Build it

```bash
terraform plan -out plan.bin
terraform apply plan.bin
```

You see `25 to add`. `-out` saves the plan, and `apply` does exactly this and nothing else. After about 4 minutes:

```bash
URL=$(terraform output -raw url)
for i in 1 2 3 4; do curl -s "$URL"; done
```

```output
<h1>Hello from ip-10-20-10-88.ec2.internal in us-east-1a</h1>
<h1>Hello from ip-10-20-11-42.ec2.internal in us-east-1b</h1>
<h1>Hello from ip-10-20-10-88.ec2.internal in us-east-1a</h1>
<h1>Hello from ip-10-20-11-42.ec2.internal in us-east-1b</h1>
```

## Play with it

**1. Kill a server.** Open EC2 in the console and terminate one. Run the `curl` loop. The site stays online, and after about 3 minutes there are two servers again.

**2. Change the text** in `user_data`, and run `apply`. Terraform makes a new version of the launch template, and `instance_refresh` replaces the servers one after the other. No pause.

**3. Make drift.** Change the tag of the VPC in the console. Then run `terraform plan`. Terraform sees it, and wants to change it back.

**4. Read the price before you pay.** Install **Infracost** and run `infracost breakdown --path .`.

## If something does not work

| You see | Reason |
|---|---|
| 503 for more than 5 minutes | The servers are not healthy. EC2, select the server, **Actions, Monitor and troubleshoot, Get system log**. |
| `dnf` hangs in the log | The S3 endpoint is missing in the private route table |
| `UnauthorizedOperation` | `aws sts get-caller-identity`: the right account? |
| `BucketAlreadyExists` or similar in another project | Names must be unique. Use `name_prefix`. |

## What does it cost?

| Part | Per month |
|---|---|
| Load balancer | $16.43 + a little for traffic |
| 2 IPv4 addresses of the load balancer | $7.30 |
| 2 servers `t4g.nano` | $6.13 |
| 2 disks, 8 GB | $1.28 |
| S3 endpoint | $0.00 |
| NAT gateway that we did **not** build | ~~$32.85~~ |

About **$31 a month**, or 4 cents per hour.

## Clean up

```bash
terraform destroy
```

> [!exercise] Your next steps
> 1. Put the state into S3, as in [Terraform in a team](#/ch/terraform-team).
> 2. Make a module `network`, and use it here.
> 3. Add HTTPS: a certificate from ACM, and a second listener.
> 4. Add a GitHub workflow that runs `fmt`, `validate` and `test` for each pull request.
> 5. Add an RDS database in the private subnets.
>
> **Hints:** 1. Use a different `key` for each project in the bucket. 2. Moving things into a module looks like "destroy and create". `moved` blocks prevent this. The plan must say `0 to destroy`. 3. The validation of the certificate waits for a DNS record, `aws_route53_record`. 4. `terraform test` needs no AWS login, because the provider is a mock. 5. The security group of the database allows only the security group of the servers.

## Summary

- Private servers behind a public load balancer: this is the normal design.
- An S3 gateway endpoint is free, and it is enough for Amazon Linux software.
- `terraform test` with a mock checks your rules without AWS and without cost.
- A new launch template version plus instance refresh gives an update without a pause.

```quiz
Q: How do the private servers install nginx without a NAT gateway?
A: Amazon Linux keeps its packages in S3, and the free S3 gateway endpoint is a private way to it.
Q: What does terraform test with a mock provider need from AWS?
A: Nothing. It only pretends. So it is fast and free.
Q: You change the user data. How do the running servers get the change?
A: A new version of the launch template, and an instance refresh replaces the servers step by step.
```
