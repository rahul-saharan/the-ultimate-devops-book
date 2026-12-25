# AWS Certificates: Which One Is for You?

A certificate is an exam that shows you know AWS. Does it give you a job? **Not alone.** But it helps your CV to be read, it gives you a learning plan, and many companies ask for it.

> [!key] The best mix
> **One certificate + two or three real projects** that you can explain. A certificate opens the door. Projects get you the job.

## The levels

| Level | For whom | Price in USD |
|---|---|---|
| **Business** | People with no technical work (new, still in beta) | See the AWS page |
| **Foundational** | Beginners | $100 |
| **Associate** | People with some months of practice | $150 |
| **Professional** | People with about two years of work with AWS | $300 |
| **Specialty** | Experts in one area | $300 |

Tax can be added, and the price in your country can be different. A certificate is valid for **three years**.

### All exams in December 2026

| Exam | Level | Good for |
|---|---|---|
| **Cloud Practitioner** | Foundational | Your first exam, also for sales and managers |
| **AI Practitioner** | Foundational | The basics of AI on AWS |
| **Solutions Architect – Associate** | Associate | **Most popular.** Good for almost everyone. |
| **Developer – Associate** | Associate | Programmers |
| **CloudOps Engineer – Associate** | Associate | People who run systems (old name: SysOps) |
| **Data Engineer – Associate** | Associate | People who work with data |
| **Machine Learning Engineer – Associate** | Associate | ML in production |
| **Solutions Architect – Professional** | Professional | Large designs |
| **DevOps Engineer – Professional** | Professional | Automation |
| **Generative AI Developer – Professional** | Professional | Building AI apps |
| **Security – Specialty** | Specialty | Security teams |

> [!warning] Retiring
> **Advanced Networking – Specialty** ends on 31 December 2026. **Machine Learning – Specialty** ended in 2026. If a course sells one of these, do not buy it. A new version of the ML Engineer exam starts on 14 January 2027. Always check the exam page before you book.

## Which one first?

```mermaid
flowchart TB
    A{Who are you?}
    A -->|New to computers and cloud| P[Cloud Practitioner]:::ok --> S
    A -->|I work in IT or I can code| S[Solutions Architect - Associate]:::hl
    S --> D[Developer]
    S --> O[CloudOps]
    S --> E[Data Engineer]
    S --> X[Security - Specialty]
```

If you can already code or manage servers, you can **skip** Cloud Practitioner.

## What this book covers

| Exam topic (Solutions Architect – Associate) | Chapters |
|---|---|
| **Secure designs** | [IAM](#/ch/iam-basics), [Organizations](#/ch/organizations), [KMS](#/ch/kms-secrets), [Protection](#/ch/threat-protection) |
| **Designs that survive failures** | [High availability](#/ch/high-availability), [SQS](#/ch/sqs), [Auto Scaling](#/ch/auto-scaling), [Route 53](#/ch/route53) |
| **Fast designs** | [Databases](#/ch/db-choose), [Cache](#/ch/elasticache), [CloudFront](#/ch/cloudfront), [EBS](#/ch/ebs-ami) |
| **Cheap designs** | [The full Billing part](#/ch/billing-basics) |

This book gives you a strong base. For the exam, also read the official **exam guide**, because it lists every service that can be asked, and do practice exams.

## An 8-week plan

About 6 to 8 hours a week, for Solutions Architect – Associate:

| Week | Learn | Build |
|---|---|---|
| 1 | Start here, IAM | Secure your account, set a budget |
| 2 | Network | A VPC by hand, without the wizard |
| 3 | EC2, load balancers, Auto Scaling | [Project 3](#/ch/project-three-tier) |
| 4 | S3, CloudFront | [Project 1](#/ch/project-static-site) |
| 5 | Databases | Restore a backup |
| 6 | Serverless, messages | [Project 2](#/ch/project-serverless-api) |
| 7 | Billing, security, architecture | [Project 4](#/ch/project-cost-guard) |
| 8 | Practice exams, weak topics | Explain each project to a friend |

## Tips for the exam

1. **Read the last sentence first.** It says what they want: "the **most cost-effective**", "the **least operational effort**".
2. Two answers are usually clearly wrong. Choose between the other two.
3. "Least effort" usually means a **managed** or serverless service.
4. "Cheapest" often means **S3 classes, Spot, or removing a NAT gateway**.
5. "Between two parts, nothing may be lost" means **SQS**.
6. No answer = wrong answer. Always choose something.
7. If you are not sure, mark it, and come back later.

### Words that point to an answer

| In the question | Think of |
|---|---|
| "Millions of requests, key-value, milliseconds" | DynamoDB |
| "Unpredictable traffic, no servers" | Lambda, Fargate, Aurora Serverless |
| "Keep 7 years, almost never read" | S3 Glacier Deep Archive |
| "Work can be interrupted" | Spot |
| "Private access to S3 from a VPC" | Gateway endpoint |
| "Change the password automatically" | Secrets Manager |
| "Block a country or SQL injection" | WAF |
| "Who deleted it?" | CloudTrail |
| "One message to many systems" | SNS or EventBridge |
| "Steps in a fixed order with retries" | Step Functions |

## Pay less for exams

- After you pass one, you get a **50% voucher** for the next.
- AWS has free courses in **Skill Builder**, with practice questions.
- Look for free vouchers at AWS events and training challenges.
- Ask your employer. Many companies pay when you pass.
- If English is not your first language, ask for **30 extra minutes** before you book.

> [!mistake] "Real exam questions" for sale
> These are called **exam dumps**. They break the rules. You can lose your certificate, and you cannot answer questions in an interview. Use official practice exams or well-known teachers.

> [!exercise] Think like the exam
> 1. "A company needs the **most cost-effective** way to store files that are rarely used, but must be available **immediately**."
> 2. "… with the **least operational overhead**." The choices: Kubernetes on EC2, ECS on EC2, ECS on Fargate.
> 3. "An app must survive the failure of an **Availability Zone**." The choices: one bigger server, Auto Scaling in two zones, a second Region.
> 4. You have 65 questions and 130 minutes. After 60 minutes you are at question 20. What do you do?
>
> **Answers:** 1. S3 Standard-Infrequent Access or Glacier Instant Retrieval. The word "immediately" removes Glacier Flexible and Deep Archive. 2. ECS on Fargate. 3. Auto Scaling in two zones. A second Region works too, but it is much more than the question asks. 4. You have 2 minutes for each question. Choose the best answer, mark it, and go on. No answer is always wrong, a guess is right one time in four.

## Summary

- For most people, the first big goal is Solutions Architect – Associate.
- A certificate and real projects together are strong.
- Read what the question wants: cheapest, fastest or least work.
- Check the official page, because exams change.

```quiz
Q: You are a programmer with one year of experience. Which exam first?
A: Solutions Architect - Associate, or Developer - Associate. You can skip Cloud Practitioner.
Q: The question says "least operational effort". What kind of answer is probably right?
A: A managed or serverless service.
Q: How long is a certificate valid?
A: Three years.
```
