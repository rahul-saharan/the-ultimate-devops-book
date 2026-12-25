# One App 6: Into the Real Cloud

Until now, everything ran on your computer. Now the same shop goes to AWS: a real cluster, a real database, an address on the internet. For **a few hours**, and then you delete it all.

The surprise of this chapter: you change **almost nothing**. That is the reward for the work before.

> [!warning] This chapter costs money
> About **$0.30 an hour**. For an afternoon, that is one dollar. Forgotten for a month: more than $200. Set a [budget alert](#/ch/budgets-alerts) first, and put a reminder into your phone: "delete the cluster". Only do this chapter on a day when you can finish it.

## What stays, what changes

```arch
title: The same shop on AWS
size: 6.4x4.8
group: "AWS us-east-1" 0.1,1.1 6.2x3.6 cloud
group: "VPC" 0.4,1.45 5.7x3.1 vpc
group: "EKS cluster" 2.1,1.75 2.3x2.65 k8s
node: user "Customers" 0.9,0 users
node: git "GitHub|bookshop-deploy" 4.75,0 git:orange
node: nlb "Load balancer" 0.9,2.5 r_nlb
node: a "bookshop|2 copies" 2.3,2.0 container:green
node: argo "Argo CD" 3.2,3.2 gear:orange
node: rds "RDS|PostgreSQL" 4.8,2.5 rds
edge: user > nlb
edge: nlb > a
edge: a > rds "encrypted"
edge: argo > a
edge: argo > git
step: user > nlb | **Customers** come over a real load balancer.
step: nlb > a | **The same image** as on your computer. Nobody builds it again.
step: a > rds | **RDS** replaces the database in the cluster: backups and updates come from AWS.
step: argo > git | **Argo CD** reads the same repository, only another folder.
```

| Part | On your computer | On AWS | Changed? |
|---|---|---|---|
| Image | `ghcr.io/.../bookshop:v8` | The same | No |
| Pipeline | GitHub Actions | The same | No |
| Argo CD | In kind | In EKS | No |
| Cluster | kind | EKS with Auto Mode | **Yes** |
| Database | Pod with PostgreSQL | RDS | **Yes** |
| Way in | Port 8080 | Load balancer | **Yes** |

## Step 1: The cloud as code

Make a new folder, for example `bookshop-cloud`. You need [Terraform](#/ch/terraform-start), and the AWS command line with [login](#/ch/aws-account).

```hcl file=cloud/main.tf
terraform {
  required_version = ">= 1.11"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
}

provider "aws" {
  region = "us-east-1"
  default_tags {
    tags = { project = "bookshop", delete = "today" }
  }
}

data "aws_availability_zones" "ok" {
  state = "available"
}

module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "6.9.0"

  name            = "bookshop"
  cidr            = "10.0.0.0/16"
  azs             = slice(data.aws_availability_zones.ok.names, 0, 2)
  public_subnets  = ["10.0.1.0/24", "10.0.2.0/24"]
  private_subnets = ["10.0.11.0/24", "10.0.12.0/24"]

  enable_nat_gateway = true
  single_nat_gateway = true # one is enough for today

  public_subnet_tags  = { "kubernetes.io/role/elb" = 1 }
  private_subnet_tags = { "kubernetes.io/role/internal-elb" = 1 }
}

module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "21.30.2"

  name               = "bookshop"
  kubernetes_version = "1.37"
  vpc_id             = module.vpc.vpc_id
  subnet_ids         = module.vpc.private_subnets

  endpoint_public_access                   = true
  enable_cluster_creator_admin_permissions = true

  compute_config = {
    enabled    = true # Auto Mode: AWS brings the servers
    node_pools = ["general-purpose", "system"]
  }
}

resource "aws_db_subnet_group" "db" {
  name       = "bookshop"
  subnet_ids = module.vpc.private_subnets
}

resource "aws_security_group" "db" {
  name   = "bookshop-db"
  vpc_id = module.vpc.vpc_id
}

resource "aws_vpc_security_group_ingress_rule" "db" {
  security_group_id            = aws_security_group.db.id
  referenced_security_group_id = module.eks.cluster_primary_security_group_id
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
}

resource "aws_db_instance" "db" {
  identifier                  = "bookshop"
  engine                      = "postgres"
  engine_version              = "17"
  instance_class              = "db.t4g.micro"
  allocated_storage           = 20
  storage_type                = "gp3"
  storage_encrypted           = true
  db_name                     = "bookshop"
  username                    = "bookshop"
  manage_master_user_password = true
  db_subnet_group_name        = aws_db_subnet_group.db.name
  vpc_security_group_ids      = [aws_security_group.db.id]
  backup_retention_period     = 1
  skip_final_snapshot         = true # only for a test!
}

output "connect" {
  value = "aws eks update-kubeconfig --region us-east-1 --name ${module.eks.cluster_name}"
}

output "db_host" {
  value = aws_db_instance.db.address
}

output "db_secret" {
  value = aws_db_instance.db.master_user_secret[0].secret_arn
}
```

| Block | What it does |
|---|---|
| `module "vpc"` | A network with two zones. Servers and database are in the private part. |
| `single_nat_gateway` | One way out for both zones. In production you take one for each. |
| `module "eks"` | The cluster. `Auto Mode` brings servers when Pods need them, and takes them away. |
| `aws_vpc_security_group_ingress_rule` | Only the cluster may speak to the database. Nobody else. |
| `manage_master_user_password` | AWS makes the password and keeps it in Secrets Manager. It is not in your state file. |
| `delete = "today"` | A tag on everything. If something is left over, you find it. |

```bash
terraform init
terraform plan
terraform apply
```

The cluster and the database need about 15 minutes. Then:

```bash
$(terraform output -raw connect)
kubectl get nodes
```

`No resources found` is right! With Auto Mode, a server comes only when a Pod needs it.

> [!note] Checked, but not run by me
> The Terraform files passed `terraform validate` with the real modules, the Kubernetes files passed their check, and I tested the encrypted database connection on my computer with a certificate of the same kind. I did not start this cluster in a real AWS account. If a message looks different, trust the message.

## Step 2: Give the cluster its secrets

RDS accepts only encrypted connections. The app must also check that it speaks to the **real** database. For this it needs the certificate of AWS, a public file:

```bash
kubectl create namespace bookshop
curl -sSo rds.pem https://truststore.pki.rds.amazonaws.com/us-east-1/us-east-1-bundle.pem
kubectl -n bookshop create configmap rds-certs --from-file=rds.pem
```

Now the address with the password. It goes from Secrets Manager into the cluster, and you never see it:

```bash
HOST=$(terraform output -raw db_host)
URL=$(aws secretsmanager get-secret-value \
  --secret-id "$(terraform output -raw db_secret)" \
  --query SecretString --output text |
  jq -r --arg host "$HOST" '"postgres://\(.username):\(.password|@uri)@\($host):5432/bookshop?sslmode=verify-full"')
kubectl -n bookshop create secret generic bookshop-db --from-literal=url="$URL"
```

`@uri` is important: the password has characters like `/` and `?`, and they would break the address.

> [!warning] Good for an afternoon, not for a year
> AWS changes this password every seven days. Your copy would then be wrong. In a real company, the [External Secrets Operator](#/ch/k8s-security) copies it all the time.

## Step 3: A folder for AWS

In the repository `bookshop-deploy`, make a folder `aws` **next to** `envs`. Not inside, or the cluster on your computer would take it too.

```yaml file=aws/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: bookshop
resources: [../base]
images:
  - name: ghcr.io/my-name/bookshop
    newTag: v8
replicas:
  - { name: bookshop, count: 2 }
patches:
  # RDS replaces the database in the cluster
  - patch: |
      apiVersion: apps/v1
      kind: StatefulSet
      metadata: { name: db }
      $patch: delete
  - patch: |
      apiVersion: v1
      kind: Service
      metadata: { name: db }
      $patch: delete
  # No Prometheus in this small test
  - patch: |
      apiVersion: monitoring.coreos.com/v1
      kind: ServiceMonitor
      metadata: { name: bookshop }
      $patch: delete
  # The whole address of the database is in the Secret now
  - patch: &db |
      - op: replace
        path: /spec/template/spec/containers/0/env
        value:
          - name: DATABASE_URL
            valueFrom: { secretKeyRef: { name: bookshop-db, key: url } }
          - { name: NODE_EXTRA_CA_CERTS, value: /certs/rds.pem }
      - op: add
        path: /spec/template/spec/containers/0/volumeMounts
        value: [{ name: certs, mountPath: /certs }]
      - op: add
        path: /spec/template/spec/volumes
        value: [{ name: certs, configMap: { name: rds-certs } }]
    target: { kind: Deployment, name: bookshop }
  - patch: *db
    target: { kind: Job, name: migrate }
  # A door to the internet
  - patch: |
      apiVersion: v1
      kind: Service
      metadata:
        name: bookshop
        annotations:
          service.beta.kubernetes.io/aws-load-balancer-scheme: internet-facing
      spec:
        type: LoadBalancer
        loadBalancerClass: eks.amazonaws.com/nlb
```

This file says only what is **different**: no own database, no Prometheus, another way to the password, and a real load balancer. Everything else comes from `base`.

Look at the result before you push:

```bash
kubectl kustomize aws
```

## Step 4: Argo CD again

The same three commands as at home:

```bash
kubectl create namespace argocd
kubectl apply -n argocd --server-side --force-conflicts \
  -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl -n argocd wait --for=condition=Available deploy --all --timeout=10m
```

It takes longer than at home. The first server must start.

```yaml file=bookshop-aws.yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: bookshop
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://github.com/my-name/bookshop-deploy.git
    targetRevision: main
    path: aws
  destination:
    server: https://kubernetes.default.svc
    namespace: bookshop
  syncPolicy:
    automated: { prune: true, selfHeal: true }
    retry: { limit: 2, refresh: true }
```

```bash
kubectl apply -f bookshop-aws.yaml
kubectl -n argocd get application bookshop -w
```

## Step 5: Open your shop

```bash
kubectl -n bookshop get service bookshop
ADDRESS=$(kubectl -n bookshop get service bookshop \
  -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')
curl "http://$ADDRESS"
curl "http://$ADDRESS/books"
```

The load balancer needs two or three minutes. Then your shop is on the internet. Send the address to a friend.

Now release something: merge a small change, put the new number into `aws/kustomization.yaml`, push. The cloud follows Git, exactly as your computer did.

## Step 6: Delete everything

The order is important. **First** the things that Kubernetes made, **then** the rest. Terraform does not know the load balancer and the servers, because the cluster made them. If you start with `terraform destroy`, the load balancer stays, and the network cannot be deleted.

```bash
kubectl -n argocd patch application bookshop --type merge \
  -p '{"spec":{"syncPolicy":null}}'
kubectl -n bookshop delete service bookshop --wait
kubectl delete namespace bookshop argocd
terraform destroy
```

The first command switches off Argo CD's automatic sync. Otherwise it makes the load balancer again.

Then look if something is left:

```bash
aws resourcegroupstaggingapi get-resources \
  --tag-filters Key=delete,Values=today \
  --query 'ResourceTagMappingList[].ResourceARN'
aws elbv2 describe-load-balancers --query 'LoadBalancers[].LoadBalancerName'
aws ec2 describe-nat-gateways --filter Name=state,Values=available \
  --query 'NatGateways[].NatGatewayId'
```

Some deleted things stay in the first list for a while. The other two lists must be empty.

> [!cost] The bill, for each hour
> | Part | Price an hour |
> |---|---|
> | EKS control plane | $0.10 |
> | One server (2 CPU, 4 GB) with Auto Mode | about $0.09 |
> | NAT gateway | $0.045 |
> | Load balancer | $0.023 |
> | Three public IP addresses | $0.015 |
> | RDS `db.t4g.micro` with disk | $0.02 |
> | **Together** | **about $0.29** |
>
> An afternoon of four hours: about $1.20. A month: about $212. For a small real shop, this is too much. One small server or [ECS](#/ch/ecs-fargate) does the same for $15 to $40. Kubernetes is worth it when you have many apps and several teams.

## The same on another cloud

Only the first part changes. Image, pipeline, `base` and Argo CD stay the same:

| | AWS | Azure | Google Cloud |
|---|---|---|---|
| Cluster | EKS Auto Mode | AKS Automatic | GKE Autopilot |
| Database | RDS | Azure Database for PostgreSQL | Cloud SQL |
| Password store | Secrets Manager | Key Vault | Secret Manager |
| Load balancer | `loadBalancerClass` line | `type: LoadBalancer` is enough | `type: LoadBalancer` is enough |

How to create these clusters: [Create a Cluster](#/ch/k8s-clusters). This is the real strength of Kubernetes: you learn it once.

## What is missing for a real company?

You have a very good base. Before real customers and real money, add:

- [ ] **A domain and HTTPS**: [Connect a Domain](#/ch/connect-domain)
- [ ] **State in a bucket**, and a pipeline for Terraform: [Terraform in a Team](#/ch/terraform-team)
- [ ] **Two NAT gateways and RDS Multi-AZ**, so that one zone can fail
- [ ] **External Secrets**, so that passwords change by themselves
- [ ] **Alarms and logs** outside of the cluster: [Monitoring Tools](#/ch/monitoring-tools)
- [ ] **A backup that you have restored once**: [Backups](#/ch/efs-backup)
- [ ] **Policies** in the cluster: [Kubernetes Security](#/ch/k8s-security)
- [ ] **An account of its own** for production: [Many Accounts](#/ch/organizations)

> [!exercise] Show it to the world
> This is your best project for a job. Write a README with one picture (the first one of this part), three sentences about why, and the numbers that **you** measured: "Release without lost orders, alarm after 90 seconds, back in 20 seconds." Few people can show that. See [CV and Portfolio](#/ch/cv-portfolio).

## Summary

- The same image and the same files run on your laptop and in the cloud.
- Terraform makes the network, the cluster and the database. Argo CD brings the app.
- Only differences are in the folder `aws`.
- Delete in the right order: first what Kubernetes made, then `terraform destroy`.
- About $0.29 an hour. Never forget it overnight.

```quiz
Q: Why must you delete the load balancer before terraform destroy?
A: The cluster made it, so Terraform does not know it. It would stay, cost money, and block the deletion of the network.
Q: What must you change in the image for AWS?
A: Nothing. Only settings from outside are different: the address of the database and the certificate.
Q: Why is the database not in the cluster any more?
A: RDS makes backups, updates and restores by itself. The cluster can then be deleted and made new at any time, and no data is lost.
```
