# What Is DevOps, and What Does a DevOps Engineer Do?

**DevOps** joins two words: **Dev**elopment (write the software) and **Op**eration**s** (run the software). It is a way of working in which the same team builds the app, puts it online and keeps it healthy.

## The wall

Years ago, companies had two teams:

- **Developers** wanted to change things. New features, every week!
- **Operations** wanted no changes. Every change could break something.

Developers threw the code over the wall, and operations had to run it. When something broke, each team said: "It is not our fault." A new version came twice a year, on a weekend, with pizza and fear.

DevOps takes the wall away.

## The loop

```arch
title: The DevOps loop. It never ends, and good teams go around many times a day.
size: 6x2.9
node: plan "Plan|small steps" 0.1,0.1 book:blue
node: code "Code|Git" 1.7,0.1 git:orange
node: build "Build and test|CI" 3.3,0.1 gear:teal
node: rel "Release|a package" 4.9,0.1 package:purple
node: dep "Deploy|automatic" 4.9,1.6 cloud:blue
node: run "Run|servers, scaling" 3.3,1.6 server:orange
node: mon "Watch|metrics, logs" 1.7,1.6 chart:pink
node: learn "Learn|what to improve" 0.1,1.6 search:green
edge: plan > code
edge: code > build
edge: build > rel
edge: rel > dep
edge: dep > run
edge: run > mon
edge: mon > learn
edge: learn > plan
step: plan > code | The team chooses a **small** change. Small changes are easy to test and easy to take back.
step: code > build | A developer writes the change and sends it to **Git**. Another person reads it.
step: build > rel | A machine builds the app and runs all **tests**. If one fails, the loop stops here.
step: rel > dep | The result is one **package**, for example a container image. The same package goes everywhere.
step: dep > run | The pipeline puts it online, first for a few users, then for all.
step: run > mon | Metrics, logs and alarms show how it behaves with real users.
step: mon > learn | Is it slower? Do more people buy? The answer decides the next small step.
```

## What does a DevOps engineer do all day?

This is a real kind of Tuesday:

| Time | Work | Tool |
|---|---|---|
| 09:00 | Look at the alarms of the night. One disk was almost full. Write a rule that deletes old logs. | CloudWatch, Terraform |
| 10:00 | A developer needs a new queue. Review the change that they wrote. | GitHub, Terraform |
| 11:00 | The pipeline takes 18 minutes. Add a cache. Now it takes 6. | GitHub Actions |
| 13:00 | Update Kubernetes in the test environment | EKS, Helm |
| 14:30 | "The page is slow!" Find a database query without an index, together with the developer. | Logs, traces |
| 16:00 | Write down how to do the update, so the next person does not have to guess | Markdown |

You see: it is half **building** and half **helping**. You write code, but the "product" is the road on which other people drive.

## The words around it

| Name | What is different? |
|---|---|
| **Cloud engineer** | Builds and runs things in the cloud: networks, servers, security, cost |
| **DevOps engineer** | Makes the way from code to production fast and safe |
| **SRE** (Site Reliability Engineer) | Keeps the system reliable, with numbers and software. The idea comes from Google. |
| **Platform engineer** | Builds a self-service product **for developers**, so they do not need to ask |
| **SysAdmin** | Runs servers. Many learned automation and became one of the others. |

In small companies, one person does all of these. In job ads, the names are mixed up. Read the tasks, not the title.

## Five habits that make the difference

### 1. Everything in Git

Code, setup, pipelines, documents. If it is not in Git, it does not exist.

### 2. Automate what you do twice

The first time, do it by hand. The second time, write down the steps. The third time, write a script.

### 3. Small changes, often

A change with 20 lines is easy to understand. A change with 2,000 lines hides the bug.

### 4. Everyone can see what happens

Dashboards and logs are open for the whole team, not only for operations.

### 5. No blame

When something breaks, ask **"How could the system allow this?"** and not "Who did it?". People who are afraid hide problems.

> [!key] Tools do not make DevOps
> You can buy Kubernetes, Jenkins and ten dashboards, and still have the wall. If developers never see how their app runs, and every deploy needs three permissions from other teams, you do not have DevOps.

## How do we know that we are good?

A research group named **DORA** has studied thousands of teams for more than ten years. They found that a few numbers show how well a team delivers:

| Number | Question | Good teams |
|---|---|---|
| **Deployment frequency** | How often do we deploy? | Every day, or on demand |
| **Lead time for changes** | How long from "code is ready" to "users have it"? | Less than one day |
| **Change failure rate** | How many deploys cause a problem? | Few, about one in twenty to one in ten |
| **Failed deployment recovery time** | How fast do we repair it? | Less than one hour |

The surprise: teams that deploy **more often** also have **fewer** problems. Small changes are both faster and safer.

> [!mistake] Making the numbers the goal
> If the boss says "ten deploys a day!", people will deploy empty changes. Use the numbers to find problems, not to judge people.

## And AI?

AI tools write code, pipelines and Terraform very fast. This makes the work of a DevOps engineer **more** important: more changes arrive, and each needs tests, review, limits and a way back. Use AI for the first version. Then read every line, because it is your name on the alarm at night.

## Where you learn each part

This idea runs through the whole book. Each part of the loop has its own place:

| Part of the loop | Where you learn it |
|---|---|
| A place to run things | The parts about [the cloud](#/ch/what-is-cloud) and AWS |
| Daily tools | [Linux](#/ch/linux-basics), [shell scripts](#/ch/shell-scripts), [Git](#/ch/git-teamwork), [Python](#/ch/python-start) |
| Plan, and work as a team | [Tickets, Scrum and Kanban](#/ch/teamwork) |
| Build and release | [Docker](#/ch/docker-deep), [versions and releases](#/ch/versions-releases) |
| Test and deploy | [CI/CD from zero](#/ch/cicd-from-zero) |
| Run | [Kubernetes](#/ch/k8s-basics) |
| Everything as code | [Terraform](#/ch/terraform-start) |
| Keep it safe | [Secrets](#/ch/secrets-vault), [login](#/ch/login-sso), [rules and risks](#/ch/compliance) |
| Watch and learn | [Observability](#/ch/observability), [SLOs](#/ch/slo-sre) and [incidents](#/ch/incidents) |
| Repair it when it is broken | [Repair Lab 1](#/ch/repair-lab) and [Repair Lab 2](#/ch/repair-lab-k8s) |
| All of it together, with one app | [One App, From Code to Production](#/ch/one-app-1) |

The next chapters give you the ground for all of this. First you [prepare your computer](#/ch/your-computer). Then you see how the web works, what an app is made of, and what a server is. If you already know that, go to [CI/CD from zero](#/ch/cicd-from-zero).

> [!exercise] Find the wall in your own work
> Think of the last project at work or school. How did a change reach the user? Write down each step and how long it waited. The longest wait is where DevOps should start.
>
> **A typical answer:** "I changed the code in one hour. Then it waited four days for a review, one week for the monthly release, and one night because the deploy failed." The work took one hour, the waiting eleven days. Nobody needs to type faster here. Start with the longest wait: smaller changes, a review on the same day, and releases that do not wait for a date.

## Summary

- DevOps means: one team builds and runs the software.
- The loop is plan, code, build, release, deploy, run, watch, learn.
- Everything is in Git, everything that repeats is automated, and changes are small.
- Four numbers show how good the delivery is. Fast teams are also safer.

```quiz
Q: What is the main idea of DevOps in one sentence?
A: The people who build the software also run it, with automation and small changes.
Q: Why are small deploys safer than big ones?
A: You understand them, you find the bug quickly, and you can go back easily.
Q: A deploy broke the site. What is a good first question after it is repaired?
A: How could the system allow this? Not: who did it?
```
