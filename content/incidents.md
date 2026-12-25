# Incidents: When Production Is Down

It will happen to you. Your heart is fast, five people write at the same time, and the boss asks "How long?". Good teams do not have fewer feelings. They have a **plan**.

> [!key] The one rule
> **First stop the pain, then look for the reason.** Going back to the old version takes two minutes. Understanding the bug can take two days.

## How bad is it?

Decide before, not during the incident:

| Level | Meaning | Example | Reaction |
|---|---|---|---|
| **SEV1** | Many users cannot use the product, or data is lost | Checkout is down | Everybody needed, now, also at night |
| **SEV2** | An important part is broken or slow | Search does not work | On-call person now |
| **SEV3** | Small problem, there is a way around | One chart is wrong | Next working day |

Not sure between two? Take the **higher** one. You can go down later.

## Who does what?

| Role | Job | Does **not** |
|---|---|---|
| **Incident lead** | Decides, asks, keeps the overview | Type commands |
| **Fixers** | Look and repair | Answer questions from outside |
| **Speaker** | Tells users and bosses | Guess the reason |
| **Writer** | Writes the time of each step | - |

In a small team, one person has several roles. But say it aloud: "I am the lead."

## The steps

```arch
title: From the alarm to the lesson
size: 6x3
node: a "Alarm" 0,0.15 bell:red
node: b "Say it|I look at it" 1.6,0.15 chat:blue
node: c "How bad?|SEV1, 2 or 3" 3.2,0.15 chart:orange
node: d "Stop the pain|go back, scale, flag" 4.8,0.15 shield:green
node: e "Check|do users feel it?" 4.8,1.6 users:teal
node: f "Find the reason" 3.2,1.6 search:purple
node: g "Review|no blame" 1.6,1.6 book:blue
edge: a > b
edge: b > c
edge: c > d
edge: d > e
edge: e > f
edge: f > g
step: a > b | Write one sentence in the channel: "I look at the checkout alarm." Now nobody else starts the same work.
step: b > c | How many users? Which function? Since when? Choose the level, and call people if needed.
step: c > d | What changed in the last hour? **Undo it.** This is the most important step.
step: d > e | Look at the golden signals, and try it yourself like a user.
step: e > f | Now you have time. Read logs and traces.
step: f > g | Within some days, write down what you learned.
```

## The first five minutes

Copy this list into your wiki:

- [ ] Say in the channel that you look at it
- [ ] Open the dashboard: traffic, errors, latency, saturation
- [ ] When did it start? **What changed just before?** Deploy, settings, flag, a big campaign
- [ ] One zone, one service, one customer, or all?
- [ ] Look at the **AWS Health Dashboard**. Seldom, but it can be AWS.
- [ ] Can you go back? Do it now.

### Tools that stop the pain

| Problem | First help |
|---|---|
| New version is bad | Deploy the last image |
| New feature is bad | Turn off the flag |
| Too much traffic | More copies, rate limit, turn off expensive functions |
| One bad server | Take it out of the load balancer. Do **not** delete it, you need its logs. |
| Database is full of connections | Stop the job that uses them, restart the app in small steps |
| Another service is down | Show "Please try later" for this part only |
| You see an attacker | [Emergency steps](#/ch/security-checklist): lock the key, keep the proof |

> [!mistake] Ten changes at the same time
> Three people change three things, and it works again. Nobody knows why. And two of the changes make new problems tomorrow. One change, say it aloud, look, then the next.

## Talk to users

Silence is worse than bad news. Write early, simple and honest:

> **10:20** We have problems with payments. Orders are saved. We are working on it. Next message at 10:50.

> **10:48** Payments work again. We are watching it. If you paid twice, we send the money back automatically.

Three parts: what does **not** work, what the user can do, and when the next message comes. Do not write "a small number of users" if you do not know the number.

## The review without blame

After each SEV1 and SEV2, write a **postmortem**. The most important rule: **no blame**. "Omar deleted the table" is not a reason. The question is: why **could** one person delete the table with one command?

> [!key] People make mistakes. Systems should catch them.
> If people are afraid, they hide mistakes, and you learn nothing.

A template:

```text
Title:      Checkout down for 34 minutes
Date:       2026-12-08, SEV1
Effect:     1,240 failed orders, about $18,000
Lead:       Rina

Times (UTC)
  10:02  Version 4.1 is deployed
  10:09  Alarm: 38% errors
  10:12  Rina takes the lead
  10:15  First idea: payment provider. Wrong, 12 minutes lost.
  10:31  Went back to version 4.0
  10:36  Errors at 0%

Why?
  The new version opened a new database connection for each request.
  Why did the tests not see it?      They run with one user.
  Why did all users get it at once?  We deploy to 100%.
  Why did it take 34 minutes?        Nobody looked at the deploy first.

What went well
  The alarm came after 7 minutes. The rollback worked the first time.

What we change
  [ ] Canary with automatic rollback         Omar   Jan 10
  [ ] Load test with 200 users in pipeline   Lena   Jan 17
  [ ] Show deploys in the dashboard          Rina   Dec 15
```

Good actions change the **system**. "Be more careful" is not an action.

## On call: rules that are fair

- At least 5 or 6 people share it. One week for each.
- The person gets money or free time for it.
- Bad night? Sleep in the morning.
- More than two calls in one week: the team must repair the causes.
- New people first watch a second person.

Tools that call the right person: PagerDuty, incident.io, Grafana Cloud IRM and Jira Service Management. (Old wikis often say **Opsgenie**. It ends in April 2027 and moves into Jira.) In AWS, CloudWatch can send alarms to **SNS**, and SNS to your phone or your chat.

> [!note] AWS tools for incidents
> **AWS Systems Manager Incident Manager** takes no new customers since November 2025. The newer **AWS DevOps Agent** looks at alarms, logs and deploys by itself, and suggests a reason. It costs $0.0083 for each second that it works, about $30 for one hour. It helps you, but you still decide.

## Runbooks

A **runbook** is a page for one alarm. A tired person must be able to use it at 3:00:

```text
Alarm:   orders-queue-old  (oldest message > 10 minutes)
Means:   Confirmation emails are late. Users can still order.
Look:    1. Dashboard "Orders", chart "Worker errors"
         2. aws logs tail /ecs/worker --since 15m
Do:      Many "ThrottlingException"  -> set workers to 2
         Worker does not start       -> deploy the last image
         Nothing helps in 20 minutes -> call Lena
```

> [!exercise] Game day
> Do this with a friend in your test account. One person breaks something secretly: a security group rule, a wrong environment variable, a stopped database. The other person finds it. Use the list of the first five minutes. Measure the time. Then write a postmortem of half a page.
>
> **A good half page:** When did it begin, and when did *we* notice it? How many users had a problem? The reason, without names. What helped to find it, and what made it slow? Then two or three actions, each with a person and a date. In most first game days, the search takes ten minutes, but nine of them are lost because nobody asked "what changed last?".

## Summary

- Stop the pain first, then find the reason. "What changed?" is the best question.
- Clear roles and clear levels, decided before.
- One change at a time, and say it aloud.
- Tell users early and honestly.
- Review without blame, and change the system.

```quiz
Q: What do you do first: find the bug, or go back to the old version?
A: Go back. First stop the pain.
Q: Why does the incident lead not type commands?
A: The lead must keep the overview and decide. Somebody who types loses it.
Q: "Be more careful next time." Is this a good action after an incident?
A: No. Change the system, so the mistake is impossible or is caught.
Q: What belongs in a message to users?
A: What does not work, what they can do, and when the next message comes.
```
