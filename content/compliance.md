# Rules and Risks: GDPR, SOC 2 and Threat Modelling

One day, a big customer asks: "Are you SOC 2 certified? Where is our data? Who can see it?" If nobody has an answer, the contract is gone. **Compliance** means: you follow the rules, and **you can prove it**. A large part of the proof comes from the DevOps team, because you have the logs, the backups and the access lists.

> [!note] This is not legal advice
> This chapter gives you the picture and the technical work. For real decisions, companies ask a lawyer or an auditor. Rules change, and they were checked in December 2026.

## Three different things

| Kind | Who says it? | What happens if you ignore it? | Examples |
|---|---|---|---|
| **Law** | The state | Fines, stop of business | GDPR, NIS2, DPDP, HIPAA |
| **Contract** | A partner | You may not take part | PCI DSS (card payments) |
| **Standard** with an audit | You choose it, because customers ask | You lose customers | SOC 2, ISO 27001 |

## The rules you will hear about

| Name | For whom | In one sentence |
|---|---|---|
| **GDPR** | Everybody with data of people in the EU, also companies outside | You need a reason for personal data, you protect it, and people may see and delete it |
| **DPDP Act** | Data of people in India | Similar idea. The rules came in November 2025. Most duties begin in May 2027. |
| **HIPAA** | Health data in the USA | Strong protection for patient data |
| **PCI DSS** | Everybody who touches card numbers | Hundreds of detailed technical rules |
| **SOC 2** | Companies that sell software, mostly in the USA | An auditor writes a report about how you work |
| **ISO 27001** | Companies everywhere, often in Europe and Asia | A certificate: you manage security in an organized way |
| **NIS2** | Important sectors in the EU: energy, health, digital services | Risk management, and fast reports after incidents |
| **Cyber Resilience Act** | Who sells products with software in the EU | Security updates, and reports of holes that are being attacked |

> [!tip] DORA has two meanings
> In DevOps, **DORA** is the research about fast teams (see [What Is DevOps?](#/ch/what-is-devops)). In banks, **DORA** is an EU law about digital stability. If someone from a bank says DORA, they mean the law.

## GDPR for engineers

**Personal data** is everything that can lead to a person: name, email, address, photo, and also an **IP address** or a customer number. Look at your logs. They are full of it.

| The rule says | You build |
|---|---|
| Collect only what you need | Fewer columns. No complete requests in the logs. |
| Keep it only as long as needed | An end date for logs and backups, for example 30 and 90 days |
| People may see their data | A way to export everything about one customer |
| People may ask to delete it | A way to delete it, with a plan for the backups |
| Protect it | Encryption, small permissions, updates |
| Know where it is | A list: which data, in which system, in which country |
| Report a leak | Within **72 hours** to the authority, if people are at risk |

Fines go up to 20 million euros or 4% of the yearly sales of the whole company, whichever is higher.

> [!mistake] "We are in an EU Region, so we are GDPR compliant"
> The Region is only one small part. If your logs keep names for ever, or 30 people can read the customer table, a server in Frankfurt does not help.

> [!tip] Real data in the test environment
> A copy of production in test is the classic way to lose data: weaker rules, more people, no alarms. Use invented data, or replace names and emails before the copy.

## SOC 2 and ISO 27001

Both ask the same thing in different words: **Do you have rules, and do you really follow them?**

**SOC 2** ends with a **report** by an auditor:

- **Type 1**: on *one day*, the rules exist.
- **Type 2**: during *3 to 12 months*, the rules were followed. This is the one that customers want.

**ISO 27001** ends with a **certificate**, with a check each year. It has a list of 93 possible measures.

The auditor does not read your code. They ask for **evidence**: "Show me five changes from March, and who approved them."

```arch
title: Good DevOps is already half of the audit
size: 6.2x3.5
node: a "Auditor|show me" 0,1.2 search:purple
node: g "Pull requests|who approved?" 2.2,0 git:orange
node: c "Pipeline|was it tested?" 2.2,1.2 gear:blue
node: l "CloudTrail|who did what?" 2.2,2.4 book:teal
node: i "Login lists|who has access?" 4.6,0 users:red
node: b "Restore tests|do backups work?" 4.6,1.2 disk:green
node: n "Postmortems|what did you learn?" 4.6,2.4 file:k8s
edge: a > g rl
edge: a > c
edge: a > l rl
edge: g > i
edge: c > b
edge: l > n
step: a > g | "Every change is checked by a second person." The proof is your list of pull requests.
step: a > c | "Changes are tested." The proof is the history of the pipeline.
step: a > l | "Access is logged." The proof is CloudTrail, in a place that nobody can change.
step: g > i | "People who leave lose their access on the same day." This is the point where most companies fail.
step: c > b | "Backups work." The proof is a page with dates and results of your restore tests.
step: l > n | "Incidents are handled." The proof is your postmortems.
```

> [!cost] What does it cost?
> For a small company, a first SOC 2 Type 2 costs somewhere between $15,000 and $75,000 for auditor and tools, and many hours of the team. The numbers in the market are very different, so ask three auditors. Do not start before a customer really needs it. But keep your evidence from day one, because this part is free.

## What you can switch on today

These ten things are asked in almost every audit. All of them are already in this book:

- [ ] Login for all people in one place, with MFA: [Login and SSO](#/ch/login-sso)
- [ ] No shared accounts. Everybody has their own name in the logs.
- [ ] A list of who has access, checked every three months
- [ ] `main` is protected, and each change has a second pair of eyes: [Git and Teamwork](#/ch/git-teamwork)
- [ ] CloudTrail for all accounts, stored where nobody can delete it: [CloudTrail and Config](#/ch/cloudtrail-config)
- [ ] Encryption on disks and in transit: [KMS](#/ch/kms-secrets)
- [ ] Scans for holes in images and libraries: [Security in the Pipeline](#/ch/devsecops)
- [ ] Backups, and restore tests with a date: [Run a Database](#/ch/db-operate)
- [ ] An incident process with postmortems: [Incidents](#/ch/incidents)
- [ ] An end date for logs and old data

### Policy as code: a rule that checks itself

"All buckets must be private" on paper helps nobody. Let a machine check it, and it is proof at the same time:

| Where | Tool | Example |
|---|---|---|
| Before the deploy | Checkov, Trivy, OPA | Stops a Terraform change with an open bucket |
| At the door of the cluster | Kyverno, Gatekeeper | No container as root |
| In the cloud, all the time | AWS Config, Azure Policy, Google Organization Policy | Finds a disk without encryption |
| For the auditor | AWS Audit Manager, Security Hub | Collects the results for SOC 2 or ISO |

AWS has its own reports too. You need them because your cloud is a part of your system. They are free in the console under **AWS Artifact**.

> [!key] The cloud is certified. You are not.
> AWS, Azure and Google Cloud have almost every certificate. This covers their buildings and their services. How **you** use them is your part. It is the same line as in [Who Protects What?](#/ch/shared-responsibility).

## Threat modelling: think like a thief for one hour

You cannot protect everything equally. **Threat modelling** is a meeting of one hour, before you build something new. Four questions are enough:

1. **What are we building?** Draw it. Mark where data goes from one zone into another, for example from the internet to your app.
2. **What can go wrong?** Use the list below at each arrow.
3. **What do we do about it?** Stop it, make it smaller, or accept it on purpose.
4. **Was it good?** Look again after half a year, or when something big changes.

For question 2, the word **STRIDE** helps:

| Letter | Danger | Question | Answer often |
|---|---|---|---|
| **S** | Spoofing | Can somebody pretend to be another person? | MFA, signed tokens |
| **T** | Tampering | Can somebody change the data on the way? | HTTPS, checksums, permissions |
| **R** | Repudiation | Can somebody say "it was not me"? | Logs with names |
| **I** | Information disclosure | Can somebody read what they should not? | Encryption, small permissions |
| **D** | Denial of service | Can somebody make it stop? | Rate limits, WAF, auto scaling |
| **E** | Elevation of privilege | Can a normal user become the administrator? | Checks on the server, not only in the browser |

### An example: upload a profile photo

```text
Browser  ->  API  ->  S3 bucket  ->  worker makes it small  ->  CDN

S  Anybody can upload for another user        -> user number comes from the login token,
                                                 not from the address
T  A program with the name photo.jpg          -> check the content, not the name
I  The photo contains the GPS place of home   -> worker removes the extra data
D  A file of 10 GB, or 10,000 files           -> limit of 5 MB, and 20 uploads an hour
E  A hole in the picture library              -> worker has no rights except this bucket,
                                                 and no way to the internet
```

It took ten minutes, and four of the five points are now tickets. After the first attack, the same list would take a week.

> [!exercise] Your turn
> 1. A customer writes: "Delete all my data." Name four places where it can be, besides the main database.
> 2. An auditor asks for a list of everybody who had access to production in June. Where do you get it?
> 3. Do a STRIDE round for the function "I forgot my password", which sends a link by email. Find at least four dangers.
>
> **Answers:** 1. Backups, logs, the email service, the analytics or data warehouse, copies in the test environment, exports on laptops, support tickets. 2. From the login system (Identity Center, Entra ID) and Git, if permissions are code: `git log` shows every change. CloudTrail shows who really used it. If you must ask in the chat, this is your first task. 3. For example: S: somebody asks for a link for another person, so the link goes only to the known address. I: the page says "this email does not exist" and tells who is a customer, so always answer the same. T: the link has a number that you can guess, so use a long random token. D: a thousand emails to one person, so limit them. E: the link still works after one month, so let it end after 15 minutes and after one use. R: write each reset into the log.

## Summary

- Compliance is following rules, and having proof.
- Personal data is also in logs, backups and test systems. Collect less, and give it an end date.
- SOC 2 and ISO 27001 look at how you work. Pull requests, pipelines and logs are your evidence.
- One hour of threat modelling before you build is worth a week after the attack.

```quiz
Q: What is the difference between SOC 2 Type 1 and Type 2?
A: Type 1 looks at one day: the rules exist. Type 2 looks at several months: the rules were really followed.
Q: Is an IP address in a log file personal data?
A: In the GDPR, usually yes, because it can lead to a person. So logs need an end date and small access.
Q: What are the four questions of threat modelling?
A: What are we building? What can go wrong? What do we do about it? Did we do a good job?
```
