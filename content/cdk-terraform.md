# CDK and Terraform: Other Ways to Write It

CloudFormation is not the only way to write your setup as code. This chapter compares the popular tools and helps you to choose **one**.

## The four tools

| Tool | You write | Made by | Works with |
|---|---|---|---|
| **CloudFormation** | YAML or JSON | AWS | AWS only |
| **AWS CDK** | Python, TypeScript, Java, Go, C# | AWS (open source) | AWS (it makes CloudFormation) |
| **Terraform** or **OpenTofu** | HCL, a simple own language | HashiCorp (IBM), or the community | AWS, Azure, Google, GitHub and more |
| **AWS SAM** | Short YAML | AWS (open source) | Serverless apps on AWS |

They all have the same idea: a file says what you want, and the tool builds it.

## The same bucket, three ways

**Terraform:**

```hcl file=main.tf
terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
}

provider "aws" {
  region = "us-east-1"
  default_tags {
    tags = { project = "shop", env = "test" }
  }
}

resource "aws_s3_bucket" "files" {
  bucket_prefix = "shop-files-"
}

resource "aws_s3_bucket_public_access_block" "files" {
  bucket                  = aws_s3_bucket.files.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

output "bucket" {
  value = aws_s3_bucket.files.bucket
}
```

**CDK in Python:**

```python file=app.py
import aws_cdk as cdk
from aws_cdk import aws_s3 as s3

class ShopStack(cdk.Stack):
    def __init__(self, scope, id, **kwargs):
        super().__init__(scope, id, **kwargs)
        s3.Bucket(
            self, "Files",
            block_public_access=s3.BlockPublicAccess.BLOCK_ALL,
            enforce_ssl=True,
            removal_policy=cdk.RemovalPolicy.RETAIN,
        )

app = cdk.App()
ShopStack(app, "Shop")
app.synth()
```

**SAM**, for a complete API with one function:

```yaml file=template.yaml
AWSTemplateFormatVersion: "2010-09-09"
Transform: AWS::Serverless-2016-10-31
Resources:
  Hello:
    Type: AWS::Serverless::Function
    Properties:
      Runtime: python3.13
      Architectures: [arm64]
      Handler: app.handler
      CodeUri: src/
      Events:
        Web:
          Type: HttpApi
          Properties:
            Path: /hello
            Method: get
```

Look at how short SAM is. It creates the function, its role, the API and the permission.

## How you work with each

| Step | Terraform | CDK | SAM |
|---|---|---|---|
| Prepare | `terraform init` | `cdk bootstrap` (once per account and Region) | `sam init` |
| **See the changes** | `terraform plan` | `cdk diff` | `sam deploy` shows them |
| Build | `terraform apply` | `cdk deploy` | `sam build`, then `sam deploy --guided` |
| Delete all | `terraform destroy` | `cdk destroy` | `sam delete` |

> [!key] Always read the plan
> `terraform plan` and `cdk diff` show what will happen. Look for the words **destroy** and **replace**. If a database is there, stop.

## Terraform state: the one thing to understand

Terraform keeps a file called **state**. It remembers what it created. CloudFormation and CDK keep this inside AWS. With Terraform, **you** must look after it.

```mermaid
flowchart LR
    C[Your code] --> T{Terraform}
    S[(State file)]:::hl --> T
    A[Real AWS] --> T
    T --> P[Plan: what must change]:::ok
```

- **Do not** keep it only on your laptop. If you lose it, Terraform forgets everything.
- **Do not** put it in Git. It can contain passwords.
- **Do** keep it in a private S3 bucket with versioning:

```hcl file=backend.tf
terraform {
  backend "s3" {
    bucket       = "my-terraform-state-111122223333"
    key          = "shop/terraform.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }
}
```

`use_lockfile` stops two people from changing things at the same time. Old guides use a DynamoDB table for this. You do not need it now.

> [!note] Terraform and OpenTofu
> In 2023, Terraform changed its license. The community made a free copy named **OpenTofu**. The commands are almost the same (`tofu plan`). Both are free for normal use in a company.

## Which one should I learn?

```mermaid
flowchart TB
    A{What do you need?} -->|Jobs, several clouds| T[Terraform]:::ok
    A -->|A developer who likes real code| C[CDK]:::ok
    A -->|A small serverless app| S[SAM]:::ok
    A -->|Only AWS, simple, nothing to install| F[CloudFormation]:::ok
```

- Many **job ads** ask for Terraform.
- CDK is very productive for developers, but it can hide what it creates. Look at the result with `cdk synth`.
- Learn the **basics of CloudFormation** in any case. CDK and SAM both turn into it, and the error messages come from it.

**The best tool is the one that your team already uses.** Do not use three.

> [!cost] Defaults can cost money
> High-level tools create a lot from one line. In CDK, `ec2.Vpc(self, "Vpc")` creates NAT gateways by default, one for each zone. For practice, write `nat_gateways=0`. Always look at the plan for NAT gateways, load balancers and databases.

## AI can write it. You must read it.

AI tools write Terraform and CDK well. Still check three things:

1. Is anything open to `0.0.0.0/0` that should not be?
2. Is there `"*"` in an IAM policy?
3. What does it cost per month?

> [!exercise] Which tool, and what now?
> 1. Your company uses AWS, Cloudflare and GitHub. You want to describe all three as code.
> 2. A team of TypeScript developers works only with AWS.
> 3. The state file of Terraform was on the laptop of a colleague, and the laptop is broken. What now?
> 4. An AI writes a template for you. It looks good. What do you check before you apply it?
>
> **Answers:** 1. Terraform (or OpenTofu). It has providers for all three. 2. CDK is a good choice. They already know the language. 3. The real things still exist, but Terraform does not know them any more. Bring them back with `import` blocks. Then put the state into S3, today. 4. The **plan**: What is created, what is deleted? Then: open ports, public buckets, too many permissions, and the price.

## Summary

- All tools share one idea: describe, look at the plan, apply.
- Terraform works with many clouds. CDK uses real programming languages. SAM is short for serverless.
- Keep Terraform state in S3, with versioning and a lock.
- Choose one tool, and always read the plan.

```quiz
Q: Where should a team keep the Terraform state file?
A: In a private, encrypted S3 bucket with versioning and locking.
Q: What does CDK create in the background?
A: A CloudFormation template.
Q: A plan says "1 to destroy" and it is your database. What do you do?
A: Stop. Do not apply. Find out why it would be replaced.
```
