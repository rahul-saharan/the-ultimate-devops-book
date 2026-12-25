# Cloud Jobs: Who Does What?

The job titles are confusing. Two companies use the same name for different work, and different names for the same work. This chapter sorts them, and shows what companies really ask for.

## The jobs

| Job | In one sentence | A typical day | You should like |
|---|---|---|---|
| **Cloud engineer** | Builds and runs systems in the cloud | A new network, access rights, a migration | Networks, security, order |
| **DevOps engineer** | Makes the way from code to production fast and safe | Repair a pipeline, write Terraform, help developers | Automation, many tools |
| **SRE** | Makes sure that it stays reliable | Alarms, SLOs, incidents, code against toil | Finding the real cause |
| **Platform engineer** | Builds tools for the developers inside the company ([more](#/ch/platform-engineering)) | A template for new services, a Kubernetes platform | Building products |
| **Cloud developer** | Writes apps that use cloud services | Lambda, APIs, queues, databases | Programming |
| **Solutions architect** | Plans the big picture | Drawings, talks with customers, cost estimates | Explaining, overview |
| **Cloud security engineer** | Keeps attackers out | Rules, reviews, looking at findings | Thinking like an attacker |
| **FinOps analyst** | Keeps the bill under control | Reports, savings plans, talks with teams | Numbers and people |
| **Data engineer** | Moves and prepares data | Pipelines, SQL, Glue, Redshift | Data |

```arch
title: Where the jobs sit between code and systems
size: 6x2.9
group: "More code" 0,0 1.9x2.9 soft
group: "Both" 2.05,0 1.9x2.9 soft
group: "More systems" 4.1,0 1.9x2.9 soft
node: cd "Cloud developer" 0.45,0.25 code:blue
node: de "Data engineer" 0.45,1.6 db:blue
node: pe "Platform, SRE" 2.5,0.25 gear:purple
node: dv "DevOps" 2.5,1.6 git:orange
node: ce "Cloud engineer" 4.55,0.25 cloud:green
node: se "Security" 4.55,1.6 shield:red
```

You are a developer? Then **DevOps**, **platform** and **cloud developer** are the easiest steps. You already have the part that many system people must still learn: you can program.

## What companies ask for

A study looked at 6,645 job ads for DevOps and platform work in June 2026. This is how often each skill was named:

| Skill | In how many ads | In this book |
|---|---|---|
| CI/CD | 69% | [CI/CD from zero](#/ch/cicd-from-zero), [GitHub Actions](#/ch/github-actions), [all other platforms](#/ch/cicd-platforms) |
| Kubernetes | 59% | [Kubernetes](#/ch/k8s-basics) and nine more chapters, [Repair Lab 2](#/ch/repair-lab-k8s) |
| Python | 58% | [Python from zero](#/ch/python-start) and three more chapters |
| AWS | 53% | The whole book |
| Terraform | 51% | [Terraform](#/ch/terraform-start) and four more chapters |
| Docker | 39% | [Docker](#/ch/docker-deep), [Inside a container](#/ch/container-inside) |
| Azure | 39% | [Azure basics](#/ch/azure-basics), [Azure at work](#/ch/azure-work) |
| Monitoring and observability | 36% | [Observability](#/ch/observability), [the tools compared](#/ch/monitoring-tools) |
| Linux | 35% | [Linux](#/ch/linux-basics), [When a server is slow](#/ch/debug-linux) |
| Bash | 28% | [Shell scripts](#/ch/shell-scripts), [Text tools](#/ch/text-tools) |
| Ansible | 27% | [Ansible](#/ch/ansible) |
| Jenkins | 25% | [Jenkins and GitLab](#/ch/jenkins-gitlab) |
| Google Cloud | 23% | [Google Cloud basics](#/ch/gcp-basics) |
| Grafana / Prometheus | 22% / 20% | [Prometheus and Grafana](#/ch/prometheus-grafana) |

> [!key] How to read this list
> Nobody knows everything. Learn the first five **well**: one cloud, Linux with a script language, Docker with Kubernetes, Terraform, and CI/CD. For the others, know what they are for. If you know GitHub Actions well, you learn Jenkins in one week.

## What does it pay?

It depends on the country, the city, the company and your experience, much more than on your certificates. So this book does not promise numbers. Here is how you find good ones for **you**:

1. Look at 20 real ads in your city. In many places, the law says that ads must show the pay.
2. Compare levels.fyi, Glassdoor and local salary reports.
3. Ask people. Meetups are good for this.

As one point of orientation: for the USA, public salary sites show a normal base pay for DevOps engineers of about $130,000 to $160,000 a year in 2026. In most other countries it is much less, but usually above the average of other software jobs.

## The levels

| Level | What they expect | How you show it |
|---|---|---|
| **Junior** | You know the basics, you learn fast, you ask good questions | 2 or 3 projects with a good README |
| **Middle** | You build and run a system alone | Stories: "I built it, it broke, I repaired it" |
| **Senior** | You choose between ways, you see risk and cost, you help others | Decisions, and what you learned from bad ones |
| **Lead / Principal** | You make several teams better | Change over months, across teams |

> [!note] "Junior DevOps" is seldom
> Many companies want people who worked as a developer or in system administration before. If you do not find a junior DevOps job, look for: *cloud support*, *cloud operations*, *system administrator*, *build engineer*, or take DevOps tasks **in your job today**. "I made our deploy ten times faster" is the best sentence for the next application.

## Is AI taking these jobs?

AI writes Terraform and YAML quickly. It is a good helper. But someone must decide **what** to build, check it, pay for it, and get up when production is down. The work moves: less typing, more deciding, checking and understanding. People who know the basics **and** use AI well are strong. People who only copy are not.

> [!warning] Read AI answers like code from a stranger
> AI likes to open ports to the world, gives `*` rights, and invents options that do not exist. With this book, you can see that.

> [!exercise] Your target
> 1. Choose one job from the first table.
> 2. Save 10 ads for this job that you would really like.
> 3. Make a list of all skills, and count them.
> 4. Mark: green = I can do it, yellow = a little, red = no.
> 5. The red ones with the highest count are your learning plan. Go to the [roadmap](#/ch/devops-roadmap).
>
> **What people often find:** One cloud, Terraform, Kubernetes and CI/CD are at the top, and a language, usually Python. Things that appear only one time in ten ads are nice, but they are not your plan. Repeat this every three months.

## Summary

- The titles are not clear. Read the tasks in the ad, not the title.
- CI/CD, Kubernetes, Python, AWS and Terraform are named most often.
- Developers have a good start for DevOps, platform and cloud development.
- Start with DevOps tasks in the job that you have.

```quiz
Q: What is the main difference between a DevOps engineer and an SRE?
A: DevOps works mostly on the way from code to production. An SRE works mostly on reliability, with numbers such as SLOs.
Q: Which five skills are the best start?
A: One cloud, Linux with scripting, containers with Kubernetes, Terraform, and CI/CD.
Q: You find no junior DevOps job. What now?
A: Take DevOps tasks in your job today, or start in cloud support or operations.
```
