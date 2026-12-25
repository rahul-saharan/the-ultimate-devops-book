# The Roadmap: 24 Weeks to Your First Interviews

A plan for people with a job or a family: **8 to 10 hours a week**. If you have more time, go faster. If you have less, take more weeks. Slow is fine. Stopping is the problem.

## The picture

```arch
title: Six steps, four weeks each
size: 6x3
node: a "Weeks 1-4|cloud and Linux" 0,0.1 cloud:blue
node: b "Weeks 5-8|build on AWS" 2.2,0.1 ec2
node: c "Weeks 9-12|Docker, CI/CD" 4.5,0.1 container:teal
node: d "Weeks 13-16|Terraform" 4.5,1.65 files:purple
node: e "Weeks 17-20|Kubernetes, alarms" 2.2,1.65 k8s:k8s
node: f "Weeks 21-24|portfolio, interviews" 0,1.65 door:green
edge: a > b
edge: b > c
edge: c > d
edge: d > e
edge: e > f
step: a > b | First understand what the cloud is, and feel at home in the terminal.
step: b > c | Then build real things on AWS, and learn the bill.
step: c > d | Pack your app, and let a pipeline deliver it.
step: d > e | Stop clicking. Everything becomes code.
step: e > f | Run many containers, and watch them. Then show your work.
```

## Four rules

1. **Half reading, half doing.** After each chapter, build something. If you only read, you forget it in one week.
2. **One cloud first.** Learn AWS well. The others are easy after that.
3. **Write in public.** Every project goes to GitHub, from week 3.
4. **Budget first, always.** Before you build anything: [an alarm for your bill](#/ch/budgets-alerts). And delete everything in the evening.

## Weeks 1 to 4: the ground

| Week | Read | Build | Done when |
|---|---|---|---|
| 1 | [Prepare your computer](#/ch/your-computer), [How the web works](#/ch/how-web-works), [The parts of an app](#/ch/app-parts), [What is a server](#/ch/what-is-a-server), [What is the cloud](#/ch/what-is-cloud) | Look at a website with the browser tools, `dig` and `curl` | You can explain "from click to database" to a friend |
| 2 | [Your account](#/ch/aws-account), [Console tour](#/ch/console-tour), [IAM](#/ch/iam-basics), [Billing](#/ch/billing-basics) | Account, MFA, a budget of $5 | An email arrives before you spend much |
| 3 | [Linux 1](#/ch/linux-basics), [Text tools](#/ch/text-tools), [YAML and JSON](#/ch/yaml-json), [Git](#/ch/git-teamwork) | 30 minutes in the terminal every day | You find the ten most common errors in a log file |
| 4 | [Linux 2](#/ch/linux-admin), [Shell scripts](#/ch/shell-scripts), [Networking](#/ch/networking-basics), [Network tools](#/ch/network-tools) | A backup script | ShellCheck finds no problem |

## Weeks 5 to 8: AWS

| Week | Read | Build | Done when |
|---|---|---|---|
| 5 | [EC2](#/ch/ec2-basics), [S3](#/ch/s3-basics), [VPC](#/ch/vpc) | A server with nginx, by hand | You know why it was not reachable at first |
| 6 | [SQL](#/ch/sql-basics), [Databases](#/ch/db-choose), [Lambda](#/ch/lambda), [API Gateway](#/ch/api-gateway), [DNS](#/ch/dns-deep), [Your own domain](#/ch/connect-domain) | [Project 1: website](#/ch/project-static-site) | Your site has HTTPS |
| 7 | [SQS](#/ch/sqs), [IAM roles](#/ch/iam-roles), [CloudWatch](#/ch/cloudwatch) | [Project 2: API](#/ch/project-serverless-api) | You found an error in the logs |
| 8 | The part about **money**, all of it | [Project 4: cost robot](#/ch/project-cost-guard) | You can explain each line of your bill |

## Weeks 9 to 12: deliver software

| Week | Read | Build | Done when |
|---|---|---|---|
| 9 | [Docker](#/ch/docker-deep), [Inside a container](#/ch/container-inside) | Pack one of **your own** apps | The image is small, and does not run as root |
| 10 | [CI/CD from zero](#/ch/cicd-from-zero), [Tests](#/ch/testing), [GitHub Actions](#/ch/github-actions), [Versions and releases](#/ch/versions-releases) | Tests for each pull request | A broken test blocks the merge |
| 11 | [ECS and Fargate](#/ch/ecs-fargate), [Load balancers](#/ch/load-balancers) | [Project 6: container pipeline](#/ch/project-container-pipeline) | A push is online in under 10 minutes |
| 12 | [Deploy to every cloud](#/ch/cicd-deploy), [Deploy strategies](#/ch/deploy-strategies), [Security in the pipeline](#/ch/devsecops) | Break your deploy on purpose | It went back by itself |

## Weeks 13 to 16: everything as code

| Week | Read | Build | Done when |
|---|---|---|---|
| 13 | [Terraform](#/ch/terraform-start), [The language](#/ch/terraform-language) | A server with Terraform, 5 times, and destroy it 5 times | You can read a plan |
| 14 | [Terraform in a team](#/ch/terraform-team), [Terraform for years](#/ch/terraform-production) | State in S3, one module | Two folders use your module |
| 15 | [High availability](#/ch/high-availability), [Auto Scaling](#/ch/auto-scaling) | [Project 7: web with Terraform](#/ch/project-terraform-web) | You killed a server, and nobody noticed |
| 16 | [Python 1](#/ch/python-start), [Python 2](#/ch/python-files-apis), [Python and boto3](#/ch/python-boto3), [Ansible](#/ch/ansible) | A script that finds waste in your account | It has tests |

> [!tip] Good moment for a certificate
> After week 16 you know most topics of the **AWS Solutions Architect Associate**. If you want one, learn 3 more weeks for it now. See [Certifications](#/ch/certifications).

## Weeks 17 to 20: Kubernetes and operations

| Week | Read | Build | Done when |
|---|---|---|---|
| 17 | [Kubernetes basics](#/ch/k8s-basics), [How it works inside](#/ch/k8s-inside), [Config](#/ch/k8s-config) | A cluster with kind | You explain Pod, Deployment and Service without notes |
| 18 | [Network and storage](#/ch/k8s-network-storage), [Find problems](#/ch/k8s-debug), [Security](#/ch/k8s-security) | [Project 8: Kubernetes](#/ch/project-kubernetes-local), [Repair Lab 2](#/ch/repair-lab-k8s) | You repaired all 8 broken clusters |
| 19 | [Observability](#/ch/observability), [Prometheus](#/ch/prometheus-grafana), [Logs and traces](#/ch/logs-traces) | [Project 9: monitoring](#/ch/project-monitoring) | An alarm came by email |
| 20 | [SLOs](#/ch/slo-sre), [Incidents](#/ch/incidents), [When a server is slow](#/ch/debug-linux), [Troubleshooting](#/ch/troubleshooting) | [Repair Lab 1](#/ch/repair-lab), and a game day with a friend | You wrote one postmortem |

## Weeks 21 to 24: show it

| Week | Do |
|---|---|
| 21 | [One App, From Code to Production](#/ch/one-app-1), all six chapters. Then [your CV and your GitHub](#/ch/cv-portfolio). Choose your 3 best projects. |
| 22 | [Interview questions](#/ch/interview) and [DevOps questions](#/ch/interview-devops), aloud, 30 minutes a day. Two [small scripts](#/ch/interview-scripts) each evening. |
| 23 | [Situations](#/ch/interview-scenarios) and [System design](#/ch/system-design), with the [seven basic designs](#/ch/design-basic), with a friend |
| 24 | Send applications. 5 good ones each week, not 50 copies. Do [the three clouds](#/ch/project-three-clouds) in the evenings. |

> [!key] Apply earlier than you think
> You will never feel ready. If you have about 60% of the list in the ad, apply. The first three interviews are practice. Write down each question that you could not answer.

## No budget for the cloud?

Weeks 9, 10, 13 and 17 to 20 work completely on your own computer, for free. So does [One App](#/ch/one-app-1). And an [old laptop at home](#/ch/home-cloud) can be your server for the rest.

## What is left for later

These chapters are not in the plan, because you do not need them for a first job. Read them when your job asks for them: [run a database](#/ch/db-operate), [RabbitMQ and Kafka](#/ch/queues-kafka), [login for your apps](#/ch/login-sso), [secrets with Vault](#/ch/secrets-vault), [rules and risks](#/ch/compliance), and [Azure at work](#/ch/azure-work). Do the ads in your city ask for Azure more often than for AWS? Then do weeks 5 to 8 with [Azure](#/ch/azure-basics).

## If you are already a developer

You can skip some parts: Git, HTTP, programming. Start with week 2, then go fast through weeks 9 to 12, because you know the problem from the other side. Your plan can be 14 to 16 weeks.

## When you lose energy

- **Do 15 minutes.** Often it becomes one hour.
- **Build something for yourself.** A photo page for your family is better than the tenth tutorial.
- **Do not collect courses.** One book, one project.
- **Find one person** who learns too. Meet once a week.
- **Something does not work for hours?** That *is* the learning. This is how the job feels.

> [!exercise] Start now
> 1. Open your calendar. Enter 4 times for next week, 2 hours each.
> 2. Write the date of today plus 24 weeks on a piece of paper, and put it next to your screen.
> 3. Open [How the web works](#/ch/how-web-works).
>
> This book saves your progress in the browser. You see it on the page [My progress](#/progress).

## Summary

- 24 weeks, 8 to 10 hours each: ground, AWS, delivery, code, operations, applications.
- Build something every week, and delete it the same day.
- One cloud first, and everything on GitHub.
- Apply when you have 60%.

```quiz
Q: Which part should a beginner do before building anything on AWS?
A: Protect the account with MFA, and create a budget with an alarm.
Q: Learn AWS, Azure and Google Cloud at the same time?
A: No. One first. The ideas are the same, and the second is much faster.
Q: You have 60% of the skills in an ad. Should you apply?
A: Yes.
```
