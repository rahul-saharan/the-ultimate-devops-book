# Your Portfolio and Your CV

A company gets 200 applications. Someone looks at each for less than a minute. Your certificate says that you can learn. Your **project** says that you can **build**. This chapter shows how to make that visible.

## Three good projects are enough

Not fifteen half ones. Choose three that show different things:

| Shows | Project from this book |
|---|---|
| You can deliver software | [Container pipeline](#/ch/project-container-pipeline) |
| You can write infrastructure as code | [Web with Terraform](#/ch/project-terraform-web) |
| You can do **all of it**, from code to production | [One App](#/ch/one-app-1). The strongest one. |
| You can run and watch systems | [Monitoring](#/ch/project-monitoring) or [Kubernetes](#/ch/project-kubernetes-local) |

> [!key] Change it, so it is yours
> Thousands of people copy the same tutorial. Use **your own** app, add one thing that the book does not have, and write what went wrong. In the interview, they ask exactly about this.

## The README is the project

Most people never open your code. They read the first screen of the README. Use this order:

```text file=README.md
# Photo Machine

Makes small versions of uploaded photos, without a server.
10,000 photos cost about $2.

![Architecture](docs/architecture.png)

## Why I built it
My family page was slow, because each photo had 8 MB.

## How it works
S3 -> SQS -> Lambda -> S3. A broken file moves to a dead-letter queue.

## Decisions
- SQS in the middle, because uploads come in waves.
- Two buckets, because one bucket would start an endless loop.
- No VPC: nothing private is needed, and it saves a NAT gateway ($33/month).

## What went wrong
Photos from phones were lying on their side. The camera saves the direction
in the EXIF data. One line fixed it, but I needed two hours to find it.

## Try it
sam build && sam deploy --guided
Costs: about $0. Remove it with: sam delete

## What I would do next
Presigned uploads from the browser, and an alarm by email.
```

Look at the parts **Decisions** and **What went wrong**. Almost nobody writes them. They are what a senior person wants to see.

### Checklist for a repository

- [ ] A picture of the architecture near the top
- [ ] One command to start, one to delete
- [ ] The price
- [ ] A green check from the pipeline
- [ ] **No secrets**, also not in old commits: `gitleaks git .`
- [ ] No account number, no private IP lists
- [ ] Small commits with good messages, not one commit "final version"
- [ ] A short video or GIF, if something moves

> [!warning] Do not leave it running
> A demo that runs for a year costs money and can be attacked. A static website is fine. For the rest, a video and pictures are enough.

## The CV: one page, results first

The formula: **what I did + how + result with a number**.

| Weak | Strong |
|---|---|
| Responsible for deployments | Built a pipeline with GitHub Actions. A deploy takes 8 minutes in place of 2 hours, and happens daily, not monthly. |
| Worked with AWS | Moved 12 cron jobs from two servers to Lambda. Saves $140 a month. |
| Knowledge of Terraform | Wrote Terraform for 3 environments (network, ECS, RDS), used by 4 developers |
| Good at monitoring | Reduced alarms from 60 to 8 each week by alarming on user problems |

You have no work experience with it? Use your projects in the same form, and say honestly that it is your own project:

> **Photo pipeline on AWS** (own project, 2026). Serverless system with S3, SQS and Lambda. Handles broken files with a dead-letter queue. Tested with 5,000 images. All in one template, removed with one command.

### Order on the page

1. Name, city, email, GitHub, LinkedIn
2. Two sentences: who you are and what you look for
3. Skills: **only what you can talk about for five minutes**
4. Work, newest first, with results
5. 2 or 3 projects with links
6. Education and certificates

> [!mistake] A list of 40 tools
> "AWS, Azure, GCP, Kubernetes, Istio, Kafka, ..." The interviewer picks one that you saw once in a video. Write 12 that you really know.

### Robots read it first

Many companies use software that searches for words. So:

- Use the **same words** as the ad: "Kubernetes", not only "K8s". "Infrastructure as Code (Terraform)".
- A simple layout: no tables, no text inside pictures, no two columns.
- Send a PDF with real text.

## LinkedIn and GitHub profile

- Headline: "Backend developer, moving into DevOps. AWS, Terraform, Kubernetes". Not "Looking for new challenges".
- Pin your three projects on GitHub, and write a profile README of five lines.
- Write a short post when you finish a project: the problem, the picture, what you learned. Recruiters search for this.

> [!cost] Never post your bill or account by accident
> Before you post a picture of the console, look at the top right: your account number and email are there. Cut them out.

## Help others: the hidden way to a job

- Fix a mistake in the documentation of an open source project. This is a real contribution.
- Answer questions on AWS re:Post or in forums. You learn very much by explaining.
- Go to a meetup or AWS User Group. Many jobs are never written in an ad.
- Offer to automate something in **your company**. This is the fastest way.

## Questions that you should ask them

At the end they say: "Do you have questions?" Good ones:

1. How does a change get into production? How long does it take?
2. What happened in your last big incident? What did you change after it?
3. How does on-call work? How often does the phone ring at night?
4. How much of the infrastructure is in code?
5. What should I have done after three months, so that you are happy?

The answer to question 3 tells you more than the salary.

> [!exercise] One evening
> 1. Take your best project, and write the README in the order above.
> 2. Give it to a friend for **30 seconds**. Then ask: "What does it do, and why is it good?"
> 3. If they cannot answer, make the first screen simpler. Repeat.
>
> **A first screen that works:** A picture of the system. One sentence: "A photo is uploaded, and three sizes are ready two seconds later." The cost for a month. A link to try it, or a short video. After that come the details and the commands.

## Summary

- Three good projects with a clear README are better than fifteen.
- Write decisions, mistakes and price. This is what others forget.
- CV: what, how, result with a number. One page.
- Only list what you can explain.

```quiz
Q: What are the two parts of a README that most people forget?
A: The decisions, and what went wrong.
Q: What is the formula for one line in a CV?
A: What I did, how I did it, and the result with a number.
Q: Should your demo run on AWS all year?
A: No. Use pictures and a video, and make it easy to start and to delete.
```
