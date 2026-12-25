# Appendix D: Glossary in Simple Words

More than 200 words, each in one or two sentences. Press <kbd>/</kbd> to find a word quickly. **More** opens the chapter that explains it.

## A

- **ACM**: gives you free HTTPS certificates.
- **ACU**: the unit for the size of Aurora Serverless. 1 ACU is about 2 GB of memory.
- **ADR**: a short note about a decision: what we chose, and why. "Architecture decision record". [More](#/ch/teamwork)
- **ALB**: a load balancer for websites and APIs.
- **Alert fatigue**: so many alarms that nobody reads them any more. [More](#/ch/incidents)
- **AMI**: a saved picture of a server. You can start new servers from it.
- **Ansible**: a tool that sets up many servers over SSH. [More](#/ch/ansible)
- **API**: a way for programs to talk to each other.
- **Argo CD**: a program in the cluster that makes the cluster look like your Git repository. [More](#/ch/helm-gitops)
- **ARN**: the full, unique name of a thing in AWS.
- **Artifact**: the finished result of a build, for example an image or a package. [More](#/ch/versions-releases)
- **Auto Scaling**: adds and removes servers when needed.
- **Availability Zone (AZ)**: one or more data centers in a Region, separate from the others.

## B

- **Backup**: a copy from the past. It protects you from mistakes.
- **Bash**: the most common program that reads your commands on a Linux server. [More](#/ch/shell-scripts)
- **Bastion**: a server that is the only door into a private network. [More](#/ch/systems-manager)
- **Bicep**: the language of Microsoft for setup as code in Azure. [More](#/ch/azure-work)
- **Blast radius**: how much breaks when one thing breaks. [More](#/ch/system-ideas)
- **Blue/green**: two full copies of the app. You switch all users from the old to the new one. [More](#/ch/deploy-strategies)
- **Branch**: your own line of work in Git, next to `main`. [More](#/ch/git-teamwork)
- **Bucket**: a container for files in S3.
- **Budget**: an alert when your cost passes a number.
- **Burst**: a short time of extra speed.

## C

- **Cache**: a fast copy of data that is often needed.
- **Canary**: a new version for only a few users first. [More](#/ch/deploy-strategies)
- **Cardinality**: how many different values a label has. User IDs as a label make monitoring slow and expensive. [More](#/ch/prometheus-grafana)
- **CDN**: a network that keeps copies near users. In AWS: CloudFront.
- **Certificate**: a signed file that proves that a server really has this name. HTTPS needs it. [More](#/ch/https-tls)
- **Cgroup**: the part of Linux that limits memory and CPU for a container. [More](#/ch/container-inside)
- **Changelog**: a list for people: what is new in each version. [More](#/ch/versions-releases)
- **CI/CD**: a machine tests each change (CI) and puts it online (CD). [More](#/ch/cicd-from-zero)
- **CIDR**: a way to write a range of IP addresses, such as `10.0.0.0/16`. [More](#/ch/networking-basics)
- **CLI**: a tool to use AWS by typing commands.
- **Cluster**: a group of servers or databases that work together.
- **CNAME**: a DNS record that says: this name is only another name for that name. [More](#/ch/dns-deep)
- **Cold start**: the delay when Lambda starts a new environment. [More](#/ch/lambda)
- **Commit**: one saved step in Git, with a message. [More](#/ch/git-teamwork)
- **Concurrency**: how many things happen at the same moment.
- **ConfigMap**: settings for a Pod, saved in Kubernetes. [More](#/ch/k8s-config)
- **Connection pool**: some open connections to the database that all requests share. [More](#/ch/db-operate)
- **Consumer group**: several readers who share the work of one Kafka topic. [More](#/ch/queues-kafka)
- **Container**: an app with everything it needs, in one package.
- **Container registry**: a store for images, such as ECR or Docker Hub. [More](#/ch/versions-releases)
- **Cost allocation tag**: a label that you can see in the bill.
- **CrashLoopBackOff**: the program in the Pod ends again and again, and Kubernetes waits longer each time. [More](#/ch/k8s-debug)
- **CRD**: a new kind of object that you add to Kubernetes. [More](#/ch/k8s-inside)
- **Credits**: AWS money that is used before your card.
- **Cron**: a clock that starts programs, with five fields such as `0 7 * * 1`. [More](#/ch/linux-admin)
- **CVE**: the public number of a known security hole. [More](#/ch/devsecops)

## D

- **DaemonSet**: one copy of a Pod on every node. [More](#/ch/k8s-inside)
- **Data lake**: all your data as files in one place, usually S3.
- **Data transfer**: moving data. Out of AWS costs money.
- **DDoS**: an attack with a huge amount of traffic.
- **Dead-letter queue**: a place for messages that failed too often. [More](#/ch/sqs)
- **Deadlock**: two programs wait for each other, for ever. [More](#/ch/db-operate)
- **Deploy**: put a new version online.
- **Deployment**: in Kubernetes: "always keep this many copies of this Pod". [More](#/ch/k8s-basics)
- **DNS**: changes a name into an IP address.
- **DORA metrics**: four numbers that show how well a team delivers software. [More](#/ch/what-is-devops)
- **Drift**: the real setup is different from the code. [More](#/ch/terraform-start)

## E

- **EBS**: a disk for a server.
- **Elastic IP**: a fixed public IP address.
- **Encryption**: makes data unreadable without a key.
- **Endpoint**: an address where a service answers. A **VPC endpoint** is a private road to an AWS service.
- **Environment**: one complete copy of the system, for example test or production. [More](#/ch/cicd-from-zero)
- **Error budget**: how much may go wrong this month before the team stops new features. [More](#/ch/slo-sre)
- **etcd**: the database of a Kubernetes cluster. [More](#/ch/k8s-inside)
- **Eval**: a test for an AI: real questions with known good answers. [More](#/ch/ai-devops)
- **Event**: a message that says that something happened.
- **Exit code**: the number that a program returns. 0 is good, everything else is a problem. [More](#/ch/shell-scripts)
- **Exporter**: a small program that gives the numbers of another program to Prometheus. [More](#/ch/prometheus-grafana)

## F

- **Failover**: change to the copy when the main one breaks.
- **Feature flag**: a switch in the app. New code is online, but off. [More](#/ch/deploy-strategies)
- **FIFO**: first in, first out. The order stays the same.
- **FinOps**: a way of working where the people who create the cost also manage it. [More](#/ch/billing-basics)

## G

- **GB-month**: 1 GB stored for one full month.
- **GB-second**: 1 GB of memory used for one second. Lambda uses it for the price.
- **GDPR**: the European law about personal data. [More](#/ch/compliance)
- **GitOps**: Git is the truth, and a program in the cluster follows it. [More](#/ch/helm-gitops)
- **Golden path**: the easy, prepared way for developers to build and deploy. [More](#/ch/platform-engineering)
- **Grafana**: draws charts and dashboards from many data sources. [More](#/ch/prometheus-grafana)
- **Graviton**: the ARM processor by AWS. Usually cheaper.
- **Grep**: a command that shows only the lines with a certain text. [More](#/ch/text-tools)

## H

- **Health check**: a regular question: "Are you OK?"
- **Helm**: the package manager of Kubernetes. A package is called a chart. [More](#/ch/helm-gitops)
- **High availability**: the app continues when one part breaks.
- **Hosted zone**: the list of DNS records for one domain.
- **HPA**: adds and removes Pods when the load changes. [More](#/ch/k8s-config)
- **Hub and spoke**: one central network, and one network for each app around it. [More](#/ch/azure-work)

## I

- **IaC**: Infrastructure as Code. Your setup is written in a file.
- **IAM**: who can do what in AWS.
- **Idempotent**: doing it twice gives the same result as doing it once. [More](#/ch/queues-kafka)
- **Image**: a packed app with everything that it needs. A container is a running image. [More](#/ch/containers-basics)
- **Index**: a sorted helper list in a database. It makes reading much faster, and writing a little slower. [More](#/ch/db-operate)
- **Ingress / Gateway**: the door from the internet into a Kubernetes cluster. [More](#/ch/k8s-network-storage)
- **Instance**: one server, or one database server.
- **Internet gateway**: the door between a VPC and the internet.
- **IOPS**: how many times per second a disk can read or write.

## J and K

- **Jitter**: a small random waiting time, so that not all clients come back at once. [More](#/ch/system-ideas)
- **JOIN**: connects two tables in SQL, for example orders with customers. [More](#/ch/sql-basics)
- **JSON**: a text format for data, with `{ }`. [More](#/ch/yaml-json)
- **JWT**: a signed text that says who you are. Everybody can read it, but nobody can change it. [More](#/ch/login-sso)
- **Kafka**: a log of events that many systems can read, also later. [More](#/ch/queues-kafka)
- **Kanban**: a way to work with a board and a limit for started tasks. [More](#/ch/teamwork)
- **Kernel**: the heart of Linux. It talks to the hardware and shares it between programs. [More](#/ch/container-inside)
- **Key pair**: two files to log in to a server with SSH.
- **KMS**: a safe for encryption keys.
- **kubectl**: the command that talks to a Kubernetes cluster. [More](#/ch/k8s-basics)

## L

- **Lag**: how far a reader or a replica is behind. [More](#/ch/queues-kafka)
- **Landing zone**: a prepared cloud account, with network, rules and logs already there. [More](#/ch/azure-work)
- **Latency**: the waiting time for an answer.
- **LCU**: the unit that shows how busy a load balancer is.
- **Least privilege**: give only the permissions that are needed. [More](#/ch/iam-basics)
- **Lifecycle rule**: moves or deletes files automatically after some days.
- **Linter**: a program that finds mistakes in your code without running it. [More](#/ch/python-tool)
- **Load average**: how many programs run or wait on a Linux server. [More](#/ch/debug-linux)
- **Load balancer**: shares the traffic between servers.
- **Lock**: protects a thing, so that only one can change it at a time. [More](#/ch/db-operate)

## M

- **Managed identity**: a login for programs in Azure, without a password. [More](#/ch/azure-work)
- **Managed service**: AWS does the work of running it.
- **Management group**: a folder for Azure subscriptions. [More](#/ch/azure-work)
- **MCP**: a standard way to give tools and data to an AI. [More](#/ch/ai-devops)
- **Merge request / pull request**: "please look at my change and take it into `main`". [More](#/ch/git-teamwork)
- **Metric**: a number over time.
- **MFA**: a second proof when you log in, such as a code or a passkey.
- **Microservices**: an app split into small, separate parts.
- **Module**: a package of Terraform code that you can use many times. [More](#/ch/terraform-language)
- **Monorepo**: one Git repository for many projects. [More](#/ch/versions-releases)
- **MTTR**: the average time until a problem is repaired. [More](#/ch/slo-sre)
- **Multi-AZ**: a second copy in another zone.

## N

- **NACL**: a firewall for a subnet.
- **Namespace**: in Kubernetes: a folder for objects. In Linux: a wall around a process. [More](#/ch/container-inside)
- **NAT gateway**: lets private servers go out to the internet. It costs money every hour.
- **Node**: one computer in a cluster.
- **NoSQL**: a database that does not use normal tables with relations.

## O

- **OAuth**: a standard for "this app may do this in my name". OIDC adds the login. [More](#/ch/login-sso)
- **Observability**: you can see from outside what happens inside your system. [More](#/ch/observability)
- **OIDC**: a way to prove who you are to another system, with no saved password. [More](#/ch/login-sso)
- **On-demand**: the normal price, without a promise.
- **OOMKilled**: Linux stopped the program because it used too much memory. Exit code 137. [More](#/ch/container-inside)
- **OpenTelemetry**: the standard for sending traces, metrics and logs. [More](#/ch/logs-traces)
- **Operator**: a program that runs a complicated app in Kubernetes for you. [More](#/ch/k8s-inside)
- **Origin**: the place where CloudFront gets the files.

## P

- **Partition key**: decides where DynamoDB puts an item.
- **Passkey**: a login with your fingerprint or device, without a password. [More](#/ch/login-sso)
- **Percentile (p95, p99)**: 95% or 99% of requests were faster than this. [More](#/ch/cloudwatch)
- **Pipeline**: the steps that a machine does after each change: test, build, deploy. [More](#/ch/cicd-from-zero)
- **PKCE**: protects the login of apps, so that a stolen code is worthless. [More](#/ch/login-sso)
- **Playbook**: a file for Ansible with the tasks for your servers. [More](#/ch/ansible)
- **Pod**: the smallest thing in Kubernetes: one or more containers with one address. [More](#/ch/k8s-basics)
- **Policy**: a JSON document with permissions.
- **Postmortem**: a text after an incident: what happened, why, and what we change. Without blame. [More](#/ch/incidents)
- **Presigned URL**: a link that works for a short time. [More](#/ch/s3-basics)
- **Probe**: a question from Kubernetes to your app: are you alive, are you ready? [More](#/ch/k8s-config)
- **Prometheus**: collects numbers from your apps every few seconds. [More](#/ch/prometheus-grafana)
- **Provider**: the plugin that lets Terraform talk to one cloud or service. [More](#/ch/terraform-start)
- **Provisioned**: you decide the size before, and pay for it.

## Q

- **Queue**: a waiting line for messages.
- **Quota**: a limit of AWS for your account. Many can be raised.

## R

- **RAG**: search your documents first, then ask the AI model. [More](#/ch/ai-bedrock)
- **RBAC**: permissions by role, for example in Kubernetes and Azure. [More](#/ch/k8s-security)
- **Rebase**: puts your commits on top of the newest `main`. [More](#/ch/git-teamwork)
- **Region**: a place in the world with several zones.
- **Registrar**: the company where you buy a domain name. [More](#/ch/connect-domain)
- **Regular expression**: a pattern for text, such as `5[0-9][0-9]` for all 5xx codes. [More](#/ch/text-tools)
- **Replica**: a copy that follows the original.
- **Reserved Instance**: a lower price for a promise of one or three years.
- **Reverse proxy**: a server in front of your apps. It takes the visitors and passes them on. [More](#/ch/reverse-proxy)
- **Role**: permissions that can be taken for a short time.
- **Rollback**: going back to the last good version. [More](#/ch/deploy-strategies)
- **Root user**: the owner of the account. Do not use it every day.
- **Route table**: tells network traffic where to go.
- **RPO / RTO**: how much data you can lose / how long you can be down. [More](#/ch/high-availability)
- **Runbook**: a short list: what to do when this alarm comes. [More](#/ch/incidents)
- **Runner**: the computer that does the work of a pipeline. [More](#/ch/github-actions)

## S

- **Saga**: a chain of steps, each with a step that takes it back. [More](#/ch/step-functions)
- **Savings Plan**: a lower price for a promise to spend an amount per hour. [More](#/ch/ways-to-pay)
- **SBOM**: the list of all parts in your software. [More](#/ch/devsecops)
- **SCP**: a rule for a full account in an organization.
- **Scrum**: a way to work in short rounds of one or two weeks. [More](#/ch/teamwork)
- **SDK**: a library to use AWS from your code.
- **Security group**: a firewall for a server.
- **Semantic versioning**: version numbers with a meaning: big change, new feature, repair. [More](#/ch/versions-releases)
- **Serverless**: you do not see or manage servers, and you pay for use.
- **Service**: in Kubernetes: one fixed address for a group of Pods. [More](#/ch/k8s-basics)
- **Service mesh**: a layer that encrypts and controls the traffic between many services. [More](#/ch/k8s-production)
- **Shard**: one part of a stream or database.
- **SLI / SLO**: the number that you measure, and the goal for it, such as 99.9%. [More](#/ch/slo-sre)
- **Snapshot**: a picture of a disk or database at one moment.
- **SOC 2**: a report from an auditor that says: this company works safely. [More](#/ch/compliance)
- **Span**: one step inside a trace, with its time. [More](#/ch/logs-traces)
- **Spot**: very cheap servers that can be taken away.
- **SQL**: the language of normal databases. [More](#/ch/sql-basics)
- **SSH**: a way to log in to a Linux server.
- **SSO**: one login for many apps. [More](#/ch/login-sso)
- **Stack**: a group of resources that was created from one template.
- **State**: the memory of Terraform: what it created. [More](#/ch/terraform-team)
- **StatefulSet**: Pods with a fixed name and their own disk, for databases. [More](#/ch/k8s-network-storage)
- **Stateless**: the server remembers nothing, so any server can answer. [More](#/ch/app-parts)
- **Story points**: a rough size for a task, not hours. [More](#/ch/teamwork)
- **strace**: shows what a program asks from Linux, line by line. [More](#/ch/debug-linux)
- **Subnet**: a part of a VPC, in one zone.

## T

- **Tag**: a label with a key and a value.
- **Taint**: a mark on a node: only special Pods may come here. [More](#/ch/k8s-production)
- **Target group**: the servers behind a load balancer.
- **Threat model**: a one-page answer to: what can go wrong, and what do we do about it? [More](#/ch/compliance)
- **Throttling**: slow down or refuse requests above a limit.
- **TLS**: the encryption in HTTPS. [More](#/ch/https-tls)
- **Toil**: boring work by hand that a machine could do. [More](#/ch/slo-sre)
- **Token**: 1. proof that you are logged in. 2. a small piece of text for an AI model.
- **Trace**: the way of one request through all services. [More](#/ch/logs-traces)
- **Transaction**: several changes in a database: all of them, or none. [More](#/ch/sql-basics)
- **Trust policy**: says who can take a role.
- **TTL**: how long something is kept before it is removed or asked for again.

## U and V

- **Usage type**: the exact code of a cost, such as `NatGateway-Hours`.
- **User data**: a script that runs when a server starts the first time.
- **Vault / OpenBao**: a server that keeps secrets and gives them out for a short time. [More](#/ch/secrets-vault)
- **vCPU**: a virtual processor.
- **Versioning**: S3 keeps old copies of a file.
- **Volume**: a disk or folder that lives longer than the container. [More](#/ch/docker-deep)
- **VPC**: your private network in AWS.

## W

- **WAF**: a filter that blocks bad web requests.
- **Webhook**: a call from one system to another: "something happened". [More](#/ch/cicd-from-zero)
- **WIP limit**: the highest number of tasks that may be started at the same time. [More](#/ch/teamwork)

## X to Z

- **YAML**: a text format for settings that uses spaces. [More](#/ch/yaml-json)
- **Zero trust**: nobody is trusted only because they are inside the network. [More](#/ch/login-sso)
