# Terraform on Every Cloud: AWS, Azure, Google, Cloudflare, GitHub, Kubernetes

You learned Terraform with AWS. The good news: `plan`, `apply` and the language are **the same everywhere**. Only three things are new for each platform: how to log in, where the state lives, and the names of the resources.

In this chapter, you put the same tiny web page online on three clouds, and you also control Cloudflare, GitHub and Kubernetes. Each part stands alone. Take the one you need.

## Install it once

| System | Command |
|---|---|
| macOS | `brew install hashicorp/tap/terraform` |
| Windows | `winget install Hashicorp.Terraform` |
| Linux | Add the package source of HashiCorp, then `sudo apt install terraform`. The three lines are on [developer.hashicorp.com/terraform/install](https://developer.hashicorp.com/terraform/install). |

```bash
terraform version
terraform -install-autocomplete
```

You will work with many versions over the years. The tool `tenv` keeps several next to each other.

## The three questions for each cloud

```arch
title: One tool, many providers
size: 6.4x3.9
node: tf "Terraform|same commands" 0.45,1.45 terminal
node: aws "aws|profile or role" 2.65,0.1 cloud:orange
node: az "azurerm|az login" 2.65,1.45 cloud:azure
node: gcp "google|gcloud login" 2.65,2.8 cloud:gcp
node: cf "cloudflare|API token" 4.85,0.1 globe:orange
node: gh "github|gh auth login" 4.85,1.45 git
node: k8s "kubernetes, helm|kubeconfig" 4.85,2.8 k8s
edge: tf > aws
edge: tf > az
edge: tf > gcp
edge: az > gh dashed
edge: aws > cf dashed
edge: gcp > k8s dashed
```

| | How to log in on your computer | Where the state lives | In a pipeline |
|---|---|---|---|
| **AWS** | `aws sso login`, then `profile` | S3 bucket | Role with OIDC |
| **Azure** | `az login` | Storage account | App with federated credential |
| **Google Cloud** | `gcloud auth application-default login` | Cloud Storage bucket | Workload Identity Federation |
| **Cloudflare** | `CLOUDFLARE_API_TOKEN` | One of the others | Token as a secret |
| **GitHub** | `gh auth login` | One of the others | GitHub App |
| **Kubernetes** | `~/.kube/config` | One of the others | The login of the cloud |

> [!key] Never write a password into a .tf file
> All providers find the login by themselves: from the command line tool, or from an environment variable. If you see `access_key = "AKIA..."` in a Terraform file, somebody made a mistake.

## AWS: a small web page with Lambda

```bash
aws sso login --profile dev
```

```hcl file=aws/main.tf
terraform {
  required_providers {
    aws     = { source = "hashicorp/aws", version = "~> 6.0" }
    archive = { source = "hashicorp/archive", version = "~> 2.7" }
  }
}

provider "aws" {
  region  = "us-east-1"
  profile = "dev"
  default_tags {
    tags = { project = "hello", made-by = "terraform" }
  }
}

data "archive_file" "app" {
  type        = "zip"
  output_path = "${path.module}/app.zip"
  source {
    filename = "index.mjs"
    content  = <<-JS
      export const handler = async () => ({
        statusCode: 200,
        headers: { "content-type": "text/html" },
        body: "<h1>Hello from AWS</h1>",
      });
    JS
  }
}

resource "aws_iam_role" "app" {
  name = "hello-app"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "lambda.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "logs" {
  role       = aws_iam_role.app.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_lambda_function" "app" {
  function_name    = "hello"
  role             = aws_iam_role.app.arn
  runtime          = "nodejs24.x"
  handler          = "index.handler"
  architectures    = ["arm64"]
  filename         = data.archive_file.app.output_path
  source_code_hash = data.archive_file.app.output_base64sha256
}

resource "aws_apigatewayv2_api" "app" {
  name          = "hello"
  protocol_type = "HTTP"
  target        = aws_lambda_function.app.arn
}

resource "aws_lambda_permission" "api" {
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.app.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.app.execution_arn}/*"
}

output "url" {
  value = aws_apigatewayv2_api.app.api_endpoint
}
```

`default_tags` puts the two tags on everything. You see in the bill what belongs to this project.

**State in S3.** Make the bucket once by hand, then add this block:

```hcl
terraform {
  backend "s3" {
    bucket       = "my-name-tfstate"
    key          = "hello/terraform.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }
}
```

> [!cost] Price: $0
> Lambda and API Gateway cost almost nothing for a test page.

## Azure: the same page as a Container App

```bash
az login
az account show --query id --output tsv
```

Put the number that you see into `subscription_id`. Without it, the provider refuses to work. This protects you from building in the wrong subscription.

```hcl file=azure/main.tf
terraform {
  required_providers {
    azurerm = { source = "hashicorp/azurerm", version = "~> 5.0" }
  }
}

provider "azurerm" {
  features {}
  subscription_id = "00000000-0000-0000-0000-000000000000"
}

resource "azurerm_resource_group" "app" {
  name     = "hello"
  location = "westeurope"
  tags     = { project = "hello", made-by = "terraform" }
}

resource "azurerm_container_app_environment" "app" {
  name                = "hello"
  location            = azurerm_resource_group.app.location
  resource_group_name = azurerm_resource_group.app.name
}

resource "azurerm_container_app" "app" {
  name                         = "hello"
  resource_group_name          = azurerm_resource_group.app.name
  container_app_environment_id = azurerm_container_app_environment.app.id
  revision_mode                = "Single"

  template {
    min_replicas = 0
    max_replicas = 2
    container {
      name   = "hello"
      image  = "mcr.microsoft.com/k8se/quickstart:latest"
      cpu    = 0.25
      memory = "0.5Gi"
    }
  }

  ingress {
    external_enabled = true
    target_port      = 80
    traffic_weight {
      latest_revision = true
      percentage      = 100
    }
  }
}

output "url" {
  value = "https://${azurerm_container_app.app.ingress[0].fqdn}"
}
```

Three things are different from AWS:

- **Everything needs a resource group.** Delete the group, and everything inside is gone.
- **`features {}`** must be there, even if it is empty.
- **`min_replicas = 0`**: with no visitors, nothing runs and nothing costs.

**State in a storage account:**

```bash
az group create --name tfstate --location westeurope
az storage account create --name mynametfstate --resource-group tfstate \
  --sku Standard_LRS --allow-blob-public-access false
az storage container create --name state --account-name mynametfstate --auth-mode login
```

```hcl
terraform {
  backend "azurerm" {
    resource_group_name  = "tfstate"
    storage_account_name = "mynametfstate"
    container_name       = "state"
    key                  = "hello.tfstate"
    use_azuread_auth     = true
  }
}
```

The lock is built in. Give yourself the role **Storage Blob Data Contributor**. Being *Owner* is not enough to read the files, and this surprises everybody once.

> [!note] A second provider: azapi
> New Azure services sometimes appear in `azurerm` only months later. The provider `azapi` speaks directly to the Azure API and knows everything at once.

## Google Cloud: the same page on Cloud Run

```bash
gcloud auth login
gcloud auth application-default login
gcloud config set project my-project-id
```

The **second** line is the one that Terraform needs. Many people forget it, and get "could not find default credentials".

```hcl file=google/main.tf
terraform {
  required_providers {
    google = { source = "hashicorp/google", version = "~> 8.0" }
  }
}

provider "google" {
  project = "my-project-id"
  region  = "europe-west1"
  default_labels = {
    project = "hello"
    made-by = "terraform"
  }
}

resource "google_project_service" "run" {
  service            = "run.googleapis.com"
  disable_on_destroy = false
}

resource "google_cloud_run_v2_service" "app" {
  name                = "hello"
  location            = "europe-west1"
  deletion_protection = false
  depends_on          = [google_project_service.run]

  scaling {
    max_instance_count = 2
  }

  template {
    containers {
      image = "us-docker.pkg.dev/cloudrun/container/hello"
    }
  }
}

resource "google_cloud_run_v2_service_iam_member" "public" {
  name     = google_cloud_run_v2_service.app.name
  location = google_cloud_run_v2_service.app.location
  role     = "roles/run.invoker"
  member   = "allUsers"
}

output "url" {
  value = google_cloud_run_v2_service.app.uri
}
```

- **`google_project_service`** switches on the API. In Google Cloud, each service is off at first.
- **`allUsers`** makes the page public. Without these lines, visitors get "403 Forbidden".
- **`deletion_protection = false`** is only for tests. The default protects you from `destroy`.

**State in a bucket:**

```bash
gcloud storage buckets create gs://my-name-tfstate --location=europe-west1 \
  --uniform-bucket-level-access
gcloud storage buckets update gs://my-name-tfstate --versioning
```

```hcl
terraform {
  backend "gcs" {
    bucket = "my-name-tfstate"
    prefix = "hello"
  }
}
```

The lock is built in here too.

## Cloudflare: your domain as code

DNS is the best start for a company that does not use Terraform yet. It is small, it is important, and everybody has broken it once by hand.

In the Cloudflare dashboard, make a token: **My Profile > API Tokens > Create Token > Edit zone DNS**. Only for your one domain.

```bash
export CLOUDFLARE_API_TOKEN="..."
export TF_VAR_zone_id="..."
```

```hcl file=cloudflare/main.tf
terraform {
  required_providers {
    cloudflare = { source = "cloudflare/cloudflare", version = "~> 5.0" }
  }
}

provider "cloudflare" {}

variable "zone_id" { type = string }

resource "cloudflare_dns_record" "www" {
  zone_id = var.zone_id
  name    = "www.example.com"
  type    = "CNAME"
  content = "my-name.github.io"
  ttl     = 1
  proxied = true
}

resource "cloudflare_zone_setting" "https" {
  zone_id    = var.zone_id
  setting_id = "always_use_https"
  value      = "on"
}
```

The zone ID is on the first page of your domain, on the right side. `ttl = 1` means "automatic". The setting `always_use_https` needs one more right in the token: **Zone Settings: Edit**.

## GitHub: rules for all repositories

You have 30 repositories, and in 11 of them `main` is not protected? This repairs it once and for all:

```hcl file=github/main.tf
terraform {
  required_providers {
    github = { source = "integrations/github", version = "~> 6.0" }
  }
}

provider "github" {
  owner = "my-name"
}

variable "repos" {
  type    = set(string)
  default = ["bookshop", "bookshop-deploy"]
}

resource "github_repository" "this" {
  for_each               = var.repos
  name                   = each.key
  visibility             = "public"
  auto_init              = true
  delete_branch_on_merge = true
  archive_on_destroy     = true
}

resource "github_repository_ruleset" "main" {
  for_each    = github_repository.this
  name        = "protect main"
  repository  = each.value.name
  target      = "branch"
  enforcement = "active"

  conditions {
    ref_name {
      include = ["~DEFAULT_BRANCH"]
      exclude = []
    }
  }

  rules {
    deletion         = true
    non_fast_forward = true
    pull_request {
      required_approving_review_count = 1
    }
  }
}
```

```bash
export GITHUB_TOKEN=$(gh auth token)
terraform apply
```

> [!warning] A repository can be deleted too
> If you remove a name from the list, Terraform wants to delete the repository. `archive_on_destroy = true` changes "delete" into "archive". Never leave it out.

## Kubernetes: install things into the cluster

```hcl file=kubernetes/main.tf
terraform {
  required_providers {
    kubernetes = { source = "hashicorp/kubernetes", version = "~> 3.0" }
    helm       = { source = "hashicorp/helm", version = "~> 3.0" }
  }
}

provider "kubernetes" {
  config_path    = "~/.kube/config"
  config_context = "kind-book"
}

provider "helm" {
  kubernetes = {
    config_path    = "~/.kube/config"
    config_context = "kind-book"
  }
}

resource "kubernetes_namespace_v1" "hello" {
  metadata {
    name = "hello"
  }
}

resource "helm_release" "hello" {
  name       = "hello"
  namespace  = kubernetes_namespace_v1.hello.metadata[0].name
  repository = "https://stefanprodan.github.io/podinfo"
  chart      = "podinfo"
  version    = "6.9.2"

  set = [
    { name = "replicaCount", value = "2" },
    { name = "ui.message", value = "Hello from Terraform" },
  ]
}
```

`config_context` is important. It says **which** cluster. Without it, Terraform takes the one that `kubectl` used last, and that may be production.

```bash
terraform apply
kubectl -n hello get pods
```

```output
NAME                             READY   STATUS
hello-podinfo-686959fb59-f8qrr   1/1     Running
hello-podinfo-686959fb59-g79lv   1/1     Running
```

> [!best] Who does what?
> Terraform is good for the **cluster** and the basic things in it. For your own apps, take [Argo CD](#/ch/helm-gitops). And never create the cluster and its content in the **same** folder: in the first plan, the cluster does not exist yet, and the Kubernetes provider does not know where to connect.

## The same service, three names

| What | AWS | Azure | Google Cloud |
|---|---|---|---|
| Network | `aws_vpc` | `azurerm_virtual_network` | `google_compute_network` |
| Part of the network | `aws_subnet` | `azurerm_subnet` | `google_compute_subnetwork` |
| Firewall | `aws_security_group` | `azurerm_network_security_group` | `google_compute_firewall` |
| Server | `aws_instance` | `azurerm_linux_virtual_machine` | `google_compute_instance` |
| Files | `aws_s3_bucket` | `azurerm_storage_account` | `google_storage_bucket` |
| PostgreSQL | `aws_db_instance` | `azurerm_postgresql_flexible_server` | `google_sql_database_instance` |
| Container without servers | `aws_ecs_service` | `azurerm_container_app` | `google_cloud_run_v2_service` |
| Kubernetes | `aws_eks_cluster` | `azurerm_kubernetes_cluster` | `google_container_cluster` |
| Rights | `aws_iam_role` | `azurerm_role_assignment` | `google_project_iam_member` |
| Passwords | `aws_secretsmanager_secret` | `azurerm_key_vault_secret` | `google_secret_manager_secret` |

> [!mistake] "Terraform makes my code work on every cloud"
> No. The **language** is the same, the resources are not. You cannot change one word and move from AWS to Azure. What you carry from cloud to cloud is your knowledge.

## Two clouds in one folder

It works, and sometimes it is useful: the page runs on AWS, and the domain is at Cloudflare.

```hcl
resource "cloudflare_dns_record" "app" {
  zone_id = var.zone_id
  name    = "app.example.com"
  type    = "CNAME"
  content = aws_lb.app.dns_name
  ttl     = 1
  proxied = true
}
```

The value from AWS goes directly into Cloudflare. Nobody copies an address by hand.

## In a pipeline

A pipeline should have **no stored password**. All three clouds trust GitHub directly (OIDC):

```yaml
permissions:
  id-token: write
  contents: read
steps:
  # AWS
  - uses: aws-actions/configure-aws-credentials@v6
    with:
      role-to-assume: arn:aws:iam::111122223333:role/terraform
      aws-region: us-east-1
  # or Azure
  - uses: azure/login@v2
    with:
      client-id: ${{ vars.AZURE_CLIENT_ID }}
      tenant-id: ${{ vars.AZURE_TENANT_ID }}
      subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
  # or Google Cloud
  - uses: google-github-actions/auth@v3
    with:
      workload_identity_provider: ${{ vars.GCP_PROVIDER }}
      service_account: terraform@my-project-id.iam.gserviceaccount.com
```

For Azure, the provider also needs `ARM_USE_OIDC=true`, and the three numbers as `ARM_CLIENT_ID`, `ARM_TENANT_ID` and `ARM_SUBSCRIPTION_ID`. How to build this trust, step by step: [Deploy to Every Cloud](#/ch/cicd-deploy). The complete pipeline with plan and approval: [Terraform in a Team](#/ch/terraform-team).

## Clean up

In each folder:

```bash
terraform destroy
```

In the cloud console, look once with your own eyes: is the resource group gone? Is the Cloud Run service gone?

> [!note] What was tested?
> All six examples passed `terraform validate` with the real providers (December 2026: aws 6, azurerm 5, google 8, cloudflare 5, github 6, kubernetes 3, helm 3). The Kubernetes example really ran in a cluster. The others were not started in real accounts for this book.

> [!exercise] Try it yourself
> 1. Take the Google example, and put your own image in. What must you change?
> 2. Your company has the DNS at Cloudflare, made by hand, with 40 records. How do you get them into Terraform without deleting anything?
>
> **Answers:** 1. The line `image`, and perhaps `ports { container_port = ... }`, if your app does not use the port in `PORT`. 2. With `import` blocks. Cloudflare has a tool, `cf-terraforming`, which writes the code and the imports for you. Then run `plan` until it says "No changes".

## Summary

- `plan`, `apply` and the language are the same on every platform.
- For each platform you need: a login, a place for the state, and the names of the resources.
- The provider finds the login by itself. No passwords in files.
- Domains and repositories can be code too, not only servers.
- Cluster and content of the cluster: two folders.

```quiz
Q: Can you move a Terraform project from AWS to Azure by changing the provider?
A: No. The language is the same, but each resource has other names and settings. You must write it again.
Q: Terraform says "could not find default credentials" with Google Cloud. What did you forget?
A: gcloud auth application-default login. The normal gcloud auth login is only for the gcloud command itself.
Q: Why should the cluster and the apps in it not be in one folder?
A: At the first plan, the cluster does not exist, so the Kubernetes provider cannot connect. Later, a small change in an app always puts the cluster at risk too.
```
