# The Terraform Language: Lists, Loops and Checks

You can already write a resource, and you know `plan` and `apply`. Now you learn the language itself. With it, you write **little code that builds many things**.

The best part: you need **no cloud account** for this chapter. Everything runs on your own computer, costs nothing, and takes seconds. Terraform can also make files and passwords, and the language is the same.

## What happens when you type apply

```arch
title: From your files to real things
size: 6.4x3.45
node: vars "Variables|what you give" 0.15,0.2 file
node: code "Your code|.tf files" 0.15,1.8 code
node: tf "Terraform|makes a plan" 2.35,1 terminal
node: state "State|what it made" 2.35,2.3 db:purple
node: prov "Provider|speaks to the cloud" 3.85,1 package
node: real "Real things|files, servers" 5.25,1 cloud:blue
edge: vars > tf rl
edge: code > tf rl
edge: tf > state both
edge: tf > prov
edge: prov > real
step: vars > tf | **You give values**: which stage, how many copies.
step: code > tf | **Terraform reads all .tf files** in the folder. The order of the files does not matter.
step: tf > state | **It compares** your code with the state: what did I already make?
step: tf > prov | **It asks the provider** to make, change or delete only what is different.
step: prov > real | **The provider calls the API** of the cloud. Then Terraform writes the result into the state.
```

A **provider** is a plugin. There is one for AWS, one for Azure, one for GitHub, and one for files on your computer. We use that last one now.

## The practice project

A shop has three apps. For each app we want a settings file, and one file for the web server in front. Make a new folder with two files:

```hcl file=main.tf
terraform {
  required_version = ">= 1.9"
  required_providers {
    local  = { source = "hashicorp/local", version = "~> 2.5" }
    random = { source = "hashicorp/random", version = "~> 3.6" }
  }
}

variable "stage" {
  type        = string
  description = "Which environment: dev, test or prod"
  default     = "dev"

  validation {
    condition     = contains(["dev", "test", "prod"], var.stage)
    error_message = "stage must be dev, test or prod."
  }
}

variable "apps" {
  type = map(object({
    port   = number
    public = optional(bool, false)
    tags   = optional(list(string), [])
  }))
  default = {
    web  = { port = 8080, public = true, tags = ["front"] }
    api  = { port = 8081, public = true }
    jobs = { port = 9000 }
  }
}

locals {
  copies = { dev = 1, test = 1, prod = 3 }
  public = { for name, app in var.apps : name => app if app.public }
}

resource "random_password" "db" {
  length  = 20
  special = false
}

resource "local_file" "app" {
  for_each = var.apps

  filename = "${path.module}/out/${var.stage}/${each.key}.json"
  content = jsonencode({
    name   = each.key
    port   = each.value.port
    copies = local.copies[var.stage]
    tags   = concat([var.stage], each.value.tags)
  })
}

resource "local_file" "proxy" {
  filename = "${path.module}/out/${var.stage}/Caddyfile"
  content = templatefile("${path.module}/Caddyfile.tftpl", {
    apps = local.public
  })
}

output "public_apps" {
  value = keys(local.public)
}

output "ports" {
  value = [for name, app in var.apps : "${name}:${app.port}"]
}

output "db_password" {
  value     = random_password.db.result
  sensitive = true
}
```

```text file=Caddyfile.tftpl
%{ for name, app in apps ~}
${name}.example.com {
    reverse_proxy ${name}:${app.port}
}
%{ endfor ~}
```

Run it:

```bash
terraform init
terraform apply
```

```output
Apply complete! Resources: 5 added, 0 changed, 0 destroyed.

Outputs:

db_password = <sensitive>
ports = [
  "api:8081",
  "jobs:9000",
  "web:8080",
]
public_apps = [
  "api",
  "web",
]
```

Look into the folder `out/dev`. There are three JSON files and a `Caddyfile`. Now read the code again, part by part.

## Types: what kind of value is it?

| Type | Example | Use it for |
|---|---|---|
| `string` | `"dev"` | Text |
| `number` | `8080` | Numbers |
| `bool` | `true` | Yes or no |
| `list(string)` | `["a", "b"]` | Things in an **order** |
| `set(string)` | `toset(["a", "b"])` | Things **without order**, no doubles |
| `map(number)` | `{ dev = 1, prod = 3 }` | A **name** for each value |
| `object({...})` | `{ port = 8080, public = true }` | Several values that belong together |

`map(object({...}))` is the most useful one: a list of named things, and each has its own settings. `optional(bool, false)` means: you may leave it out, and then it is `false`.

> [!tip] Always write the type and a description
> A variable without a type accepts anything. The mistake then shows up much later, with an error message that nobody understands.

## Where values come from

You can give a value in many ways. If you use several, the **lower line wins**:

```mermaid
flowchart TB
    A["default in the code"] --> B["Environment variable<br/>TF_VAR_stage=test"]
    B --> C["File terraform.tfvars"]
    C --> D["Files *.auto.tfvars"]
    D --> E["On the command line<br/>-var or -var-file"]:::ok
```

A usual way in a team: one file for each environment.

```bash
terraform plan -var-file=envs/prod.tfvars
```

Now try a wrong value:

```bash
terraform plan -var stage=pro
```

```output
Error: Invalid value for variable

  var.stage is "pro"

stage must be dev, test or prod.
```

This is the `validation` block. It stops the mistake **before** anything happens. Write one for each value that people type by hand.

## Loops: one block, many things

**`for_each`** makes one resource for each item in a map:

```arch
title: for_each: one block, three files
size: 6.2x3.3
node: map "var.apps|web, api, jobs" 0.25,1.1 table
node: block "One block|for_each" 2.15,1.1 code
node: a "app[web]|port 8080" 4.45,0 file:green
node: b "app[api]|port 8081" 4.45,1.1 file:green
node: c "app[jobs]|port 9000" 4.45,2.2 file:green
edge: map > block
edge: block > a
edge: block > b
edge: block > c
```

Inside the block, `each.key` is the name (`web`) and `each.value` is the rest (`port`, `public`, `tags`).

Take out one app and look what happens:

```bash
terraform plan -var 'apps={web={port=8080,public=true}}'
```

```output
  # local_file.app["api"] will be destroyed
  # (because key ["api"] is not in for_each map)
  # local_file.app["jobs"] will be destroyed
  # (because key ["jobs"] is not in for_each map)
```

Terraform tells you the reason. The names stay stable, so it never mixes up two apps.

**`for`** makes a new list or map from another one:

| You write | You get |
|---|---|
| `[for a in var.apps : a.port]` | `[8081, 9000, 8080]` |
| `{ for n, a in var.apps : n => a.port if a.public }` | `{ api = 8081, web = 8080 }` |

Read it aloud: "for each name and app in apps, give me name and port, **if** the app is public".

**`dynamic`** repeats a block **inside** a resource. You often see it in firewalls:

```hcl
resource "aws_security_group" "web" {
  name = "web"

  dynamic "ingress" {
    for_each = toset([80, 443])
    content {
      from_port   = ingress.value
      to_port     = ingress.value
      protocol    = "tcp"
      cidr_blocks = ["0.0.0.0/0"]
    }
  }
}
```

> [!mistake] Too clever
> Three loops inside each other save ten lines, and cost every reader ten minutes. If you must explain the line to a colleague, write it in a simpler way. Copying two lines is fine.

## Yes or no

```hcl
locals {
  is_prod = var.stage == "prod"
  size    = local.is_prod ? "m7g.large" : "t4g.micro"
}

resource "aws_cloudwatch_metric_alarm" "cpu" {
  count = local.is_prod ? 1 : 0
  # ...
}
```

`condition ? a : b` means: if the condition is true, take `a`, otherwise `b`. With `count = 0`, the thing is not made at all. This is how the test environment stays cheap.

## Functions you need

You can try each line without building anything. Start `terraform console`, type a line, and press Enter. Leave with `exit`.

| You type | Result | For what |
|---|---|---|
| `join("-", ["shop", "api", "dev"])` | `"shop-api-dev"` | Names |
| `merge({ a = 1 }, { b = 2 })` | `{ a = 1, b = 2 }` | Common tags plus own tags |
| `lookup(local.copies, "demo", 1)` | `1` | A value, or a default |
| `try(var.apps["blog"].port, 80)` | `80` | If it fails, take the next |
| `cidrsubnet("10.0.0.0/16", 8, 3)` | `"10.0.3.0/24"` | Cut a network into pieces |
| `toset(["a", "b", "a"])` | `["a", "b"]` | Make a list ready for `for_each` |
| `jsonencode({...})` | JSON text | Policies, settings |
| `file("key.pub")` | Text of a file | Keys, scripts |
| `templatefile("x.tftpl", {...})` | File with values filled in | Settings, start scripts |

There are about 120 functions. You cannot write your own in Terraform, but these are enough.

## Which one comes first?

You never write "do this first". Terraform finds out by itself. When one block **uses a value** from another block, it must wait for it:

```hcl
resource "aws_subnet" "a" {
  vpc_id = aws_vpc.main.id   # waits for the VPC
}
```

Everything else runs **at the same time**, ten things at once. You need `depends_on` only when there is a hidden reason that Terraform cannot see. That is rare.

```bash
terraform graph
```

This prints the whole order as a graph.

## lifecycle: special rules for one thing

```hcl
resource "aws_instance" "web" {
  # ...
  lifecycle {
    create_before_destroy = true
    prevent_destroy       = false
    ignore_changes        = [tags["LastBackup"]]
  }
}
```

| Rule | Meaning | Use it when |
|---|---|---|
| `create_before_destroy` | First the new one, then delete the old one | Users must not notice |
| `prevent_destroy` | Refuse a plan that deletes this | Databases, state buckets |
| `ignore_changes` | Do not touch this setting | Another program changes it, for example auto scaling |
| `replace_triggered_by` | Make this new when that changes | A new start script needs a new server |

> [!warning] ignore_changes hides things
> Use it only for a setting that another program really owns. With `ignore_changes = all`, Terraform no longer sees that somebody opened the firewall by hand.

## Checks: tell the reader what must be true

| Check | When it runs | What it does |
|---|---|---|
| `validation` in a variable | Before the plan | Stops wrong input |
| `precondition` in a resource | Before this thing is made | Stops |
| `postcondition` | After it is made | Stops |
| `check` block | At the end of plan and apply | Only **warns** |

```hcl
check "site_is_up" {
  data "http" "home" {
    url = "https://www.example.com"
  }
  assert {
    condition     = data.http.home.status_code == 200
    error_message = "The site does not answer with 200."
  }
}
```

This one asks your real site after every `apply`. It needs the provider `hashicorp/http`.

## Secrets

`sensitive = true` hides a value on the screen. But look:

```bash
terraform output -raw db_password
grep '"result"' terraform.tfstate
```

The password is there. **The state file contains it as plain text.**

```arch
title: Where does the password end up?
size: 6.2x3.4
group: "Old way: the state knows it" 0.1,0.1 6x1.4 private
group: "Better: only a pointer" 0.1,1.8 6x1.5 public
node: r1 "random_password|" 0.45,0.3 key
node: s1 "State file|plain text" 2.55,0.3 file:red
node: d1 "Database|" 4.65,0.3 db
node: e2 "ephemeral|short life" 0.45,2 key:green
node: v2 "Secret store|safe place" 2.55,2 secrets
node: d2 "Database|" 4.65,2 db
edge: r1 > s1 "" bad
edge: s1 > d1
edge: e2 > v2 "" ok
edge: v2 > d2 "" ok
```

What to do, from best to worst:

1. **Let the cloud make the password.** For RDS, write `manage_master_user_password = true`. Terraform never sees it.
2. **`ephemeral` values and `_wo` settings** ("write only"). Terraform uses the value and forgets it. It is not in the state and not in the plan. You need Terraform 1.11 or newer.
3. If the secret must be in the state: lock the state. An encrypted bucket, and only a few people and the pipeline may read it.

```hcl
ephemeral "random_password" "db" {
  length = 24
}

resource "aws_secretsmanager_secret_version" "db" {
  secret_id                = aws_secretsmanager_secret.db.id
  secret_string_wo         = ephemeral.random_password.db.result
  secret_string_wo_version = 1
}
```

To write a new password later, change the version from 1 to 2.

> [!mistake] The state file in Git
> `terraform.tfstate` in a repository is one of the most common ways to lose passwords. Put these lines into `.gitignore`: `*.tfstate*`, `.terraform/`, and `*.tfvars` if you keep secrets there. The file `.terraform.lock.hcl` **does** belong in Git. It makes sure that everybody uses the same provider version.

## Order in the folder

Terraform reads all `.tf` files, so names are for people:

| File | What is inside |
|---|---|
| `versions.tf` | Versions of Terraform and the providers |
| `variables.tf` | All inputs |
| `main.tf` | The things you build. If it is long, split it: `network.tf`, `database.tf` |
| `outputs.tf` | What you show at the end |
| `envs/dev.tfvars` | Values for one environment |

Two commands keep it clean. Run them before each commit:

```bash
terraform fmt -recursive
terraform validate
```

> [!cost] The language saves money too
> One map with sizes for each stage, like `copies = { dev = 1, prod = 3 }`, shows everybody at one place what each environment costs. In many companies, the test environment is as big as production only because nobody wrote this line.

## Clean up

```bash
terraform destroy
```

Terraform deletes the files. You can then delete the folder.

> [!exercise] Try it yourself
> 1. Add an app `blog` with port 3000 that is public. Before you run it: how many things will be added, and how many will be made new?
> 2. Run `terraform apply -var stage=prod`. What happens to the files in `out/dev`? Why?
> 3. Write a `validation` that refuses ports below 1024. Tip: `alltrue([for a in var.apps : a.port >= 1024])`.
>
> **Answers:** 1. One new file for the blog, and the `Caddyfile` is made new, because its text changes: 2 to add, 1 to destroy. 2. They are deleted. This folder has only **one** state, so there is only one stage at a time. For real environments, you need one state for each, see [Terraform in a Team](#/ch/terraform-team). 3. This block belongs inside `variable "apps"`, after `default`:
>
> ```hcl
> validation {
>   condition     = alltrue([for a in var.apps : a.port >= 1024])
>   error_message = "Ports below 1024 need special rights. Take 1024 or more."
> }
> ```

## Summary

- A `map(object)` plus `for_each` is the most useful pair in Terraform.
- `validation` stops wrong values before anything happens.
- `terraform console` lets you try every function.
- Terraform finds the order by itself, because one block uses values of another.
- `sensitive` only hides a value on the screen. The state still knows it. Use `ephemeral` or let the cloud make the secret.

```quiz
Q: You delete one name from the map in for_each. What happens?
A: Terraform deletes only the thing with that name. The others are not touched, because each one has its own name in the state.
Q: What does sensitive = true do?
A: It hides the value on the screen. The state file still contains it. So the state must be locked away, or the secret should never go through Terraform.
Q: How does Terraform know what to build first?
A: It looks which block uses a value of another block. Things without a connection are built at the same time.
```
