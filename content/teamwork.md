# How a Team Works: Tickets, Scrum and Kanban

On your first day in a real job, nobody asks you for a Kubernetes cluster. You get a **board with tickets**, a **daily meeting** at 9:30, and a list of chat channels. Many good beginners are surprised by this part. This chapter shows you how work moves through a team, so you can help from the first week.

## Who is in the team?

| Role | Asks the question |
|---|---|
| **Product owner** or product manager | What is the most useful thing for the users? |
| **Developers** | How do we build it? |
| **DevOps, SRE or platform engineer** | How does it get online, and does it stay healthy? |
| **Designer** | Is it easy to use? |
| **Tester (QA)** | Does it really work, also in strange cases? |
| **Team lead** or engineering manager | Do the people have what they need? |

In a small company, one person has three of these roles.

## The life of a ticket

A **ticket** (also *issue* or *card*) is one piece of work with a number. Tools: Jira, GitHub Issues, GitLab, Linear, Azure Boards. They all do the same.

```arch
title: One ticket, from an idea to the users
size: 6.2x3.4
node: a "Backlog|all ideas" 0.1,0.2 book:grey
node: b "Ready|clear enough" 1.75,0.2 check:blue
node: c "In progress|one person" 3.4,0.2 code:orange
node: d "Review|a second person" 5.05,0.2 search:purple
node: e "Deploy|by the pipeline" 5.05,2 cloud:teal
node: f "Done|users have it" 3.4,2 check:green
node: g "Learn|did it help?" 1.75,2 chart:pink
edge: a > b
edge: b > c
edge: c > d
edge: d > e
edge: e > f
edge: f > g
edge: g > a dashed
step: a > b | The team sorts the ideas. A ticket is **ready** when everybody understands it and it is small enough.
step: b > c | You take the top ticket, put your name on it, and make a branch.
step: c > d | You open a pull request. A second person reads it.
step: d > e | After the merge, the pipeline tests and deploys it.
step: e > f | **Done** means: real users have it, and it is watched. Not: "it works on my laptop".
step: f > g | Did it solve the problem? The answer becomes the next idea.
```

This is what such a board looks like:

```screen
cloud: github
path: my-team > shop > Projects > Shop board
title: A team board
bar: Shop board || Filter {1} | Insights {2} | !New item {3}
tabs: *Board | Table | Roadmap
table: Ready (4) {4} | In progress (3 of 3) {5} | Review (1) | Done
row: #131 Queue alarm | #127 Slow search {6} | #125 HTTPS | #119 Logo
row: #133 Update Node | #128 Backup test | | #121 Tax
row: #134 Old images | (bad) #130 Payment timeout {7} | |
---
1. **Filter.** Show only your tickets, or only one topic: `assignee:@me label:infra`.
2. **Insights.** How many tickets does the team finish each week?
3. [+] **New item.** Write the idea down in ten seconds. Sort it later.
4. **Ready.** The top one is the most important. Take the top one, not the most fun one.
5. **3 of 3.** The limit of this column. It is full, so nobody may start something new. Help to finish instead.
6. **A ticket.** Click it to see the description, the discussion and the linked pull request.
7. [!] **Blocked.** It waits for somebody else. Write **who** and **since when** into the ticket, and say it in the meeting.
```

## A good ticket

Compare these two:

> "Fix the alarms"

and:

```text
Title:   Alarm when the order queue is older than 10 minutes

Why:     Last Friday, confirmation emails were 3 hours late.
         A customer told us. We did not see it.

What:    - Alarm on the age of the oldest message, limit 10 minutes
         - It goes to the channel #shop-alerts
         - A runbook with the first three steps

Not now: Automatic scaling of the workers (ticket #140)

Done when: We stop the worker in the test environment,
           and the alarm arrives in less than 15 minutes.
```

The second one has four parts: **why, what, not now, done when**. The last part is the most useful. It is a small test, and you both know when it is finished.

> [!tip] Too big?
> If a ticket needs more than two or three days, split it. Small tickets move. Big tickets stand in "in progress" for three weeks, and nobody knows what is happening.

## Scrum: work in short rounds

**Scrum** cuts the time into rounds of the same length, mostly two weeks. A round is a **sprint**.

| Meeting | When | How long | What for |
|---|---|---|---|
| **Planning** | First day | 1 to 2 hours | What do we want to finish in this sprint? |
| **Daily** | Every day | 15 minutes | What is in the way? |
| **Review** | Last day | 1 hour | Show the result to the people who asked for it |
| **Retrospective**, "retro" | Last day | 1 hour | What should **we** do better? |

Three names you will hear: the **product owner** decides what is important, the **scrum master** helps the team to work well, and the **backlog** is the sorted list of all work.

Some teams guess the size of each ticket in **story points**: 1, 2, 3, 5, 8. The numbers are for comparing tickets inside one team. They are not hours, and you cannot compare two teams with them.

## Kanban: work in a steady flow

**Kanban** has no rounds. There is a board, and two rules:

1. **Take new work only when you finished something.**
2. **Each column has a limit**, for example three. This is the *WIP limit* (work in progress).

Why is a limit good? A person with six open tasks finishes nothing. A ticket that waits helps no user. The limit makes people finish together instead of starting alone.

## Which one?

| | Scrum | Kanban |
|---|---|---|
| Time | Rounds of 1 to 4 weeks | No rounds |
| New urgent work | Waits for the next sprint, if possible | Goes to the top |
| Good for | Teams that build a product | Operations, support, platform teams |
| Danger | Many meetings | Nobody looks further than this week |

Most DevOps teams use Kanban, or a mix, because alarms do not wait for the next sprint.

> [!key] The board is a tool, not the work
> If the team spends more time with tickets than with users, something is wrong. Change the process. This is what the retro is for.

## Planned work and surprises

Operations work has two kinds:

- **Planned**: a new cluster, an update, a better pipeline.
- **Surprise**: an alarm, "I cannot log in", "can you create a database?"

If you plan 100% of your time, every surprise breaks the plan. Two ways that work:

- Plan only about 60 to 70% of the week.
- One person each week takes all surprises (the "support hero"). The others can concentrate.

Write down the surprises too. When the same question comes for the third time, automate it, or write a page. Work that repeats, is done by hand and brings nothing new is called **toil**. Good teams measure it, and make it smaller each month.

## Write things down

The team that writes needs fewer meetings. Four kinds of pages are enough:

| Page | Answers | Where |
|---|---|---|
| **README** | How do I start this project on my computer? | In the repository |
| **Runbook** | The alarm rings. What do I do? | Link inside the alarm. See [Incidents](#/ch/incidents). |
| **Diagram** | What talks to what? | README |
| **Decision record (ADR)** | Why did we do it like this? | Folder `docs/adr` |

An **ADR** (Architecture Decision Record) is half a page. In one year, a new person will ask "Why do you not use Kubernetes?", and the answer is there:

```markdown file=docs/adr/0007-queue-for-emails.md
# 7. Send emails through a queue

Date: 2026-12-10. Status: accepted.

## Problem
The checkout waits for the email service. If it is slow, the user waits too.

## Decision
The checkout writes a message to an SQS queue. A worker sends the email.

## We also looked at
- Send it in the background of the web server: lost when the server restarts.
- Kafka: good, but too much for 2,000 emails a day.

## Results
- Good: the checkout is fast, also when the email service is down.
- Bad: one more part to watch. We need an alarm for the queue.
```

Never change an old decision. Write a new one that says "replaces number 7".

## Ask for help like a professional

Everybody gets stuck. Try alone for 30 minutes, then ask. A good question has four parts:

```text
Goal:   I want to deploy the shop to the test cluster.
Tried:  Pipeline run #812. I also ran it again.
Result: "ImagePullBackOff" on the pod web-6d5f.
Idea:   The tag 1.4.2 is not in ECR. Can I look there? I have no access.
```

- Ask in the **team channel**, not in a private message. Others can help, and others learn.
- Paste errors as **text**, not as a photo of the screen.
- When it is solved, write the answer under your question.

> [!mistake] "Hello, can I ask you something?"
> The other person must answer, then wait for your question. Write the whole question in the first message.

## Your first 30 days

| Week | Do |
|---|---|
| 1 | Get your access. Start the project on your laptop. Repair the README where it was wrong. That is your first pull request. |
| 2 | Take a small ticket from "Ready". Watch how a deploy works, from the merge to the users. |
| 3 | Sit next to the person who is on call. Read the last three postmortems. |
| 4 | Draw the system on one page. Show it to somebody: "Is this right?" They will learn something too. |

Nobody expects speed in the first month. They look at two things: do you ask good questions, and do you finish what you start?

> [!tip] A message at the end of the day
> Three lines are enough: *done today, next, in the way*. In a team that works from home, this is worth more than any meeting.

> [!exercise] Make your own board
> 1. Open GitHub, then **Projects**, then **New project**, and choose **Board**. It is free.
> 2. Add five tickets for your learning. Write one of them with *why, what, not now, done when*.
> 3. Set the limit of the column "In progress" to 2. You find it in the menu `...` of the column.
> 4. A friend says: "We do Scrum, but the plan changes every day because of alarms." What do you suggest?
>
> **Answers:** 2. For example: *Why: I cannot explain DNS. What: read the DNS chapter and connect a name. Not now: DNSSEC. Done when: I explain it to a friend without notes.* 4. Plan less, maybe 60% of the time. Give the surprises to one person each week, or change to Kanban. And look at the alarms: which three come most often, and can they be repaired?

## Summary

- A ticket says why, what, not now, and when it is done.
- Scrum works in rounds. Kanban works in a flow with limits. Operations teams mostly use Kanban.
- Leave free time for surprises, and automate what repeats.
- Write a README, runbooks, one diagram, and short decision records.
- Ask with goal, tried, result and idea.

```quiz
Q: What is a WIP limit good for?
A: People finish work before they start new work. Tickets reach the users faster.
Q: When is a ticket really done?
A: When users have it, it works, and somebody watches it. Not when the code is written.
Q: Why does a team write decision records?
A: So that later everybody can read why something was decided, and which other ways were looked at.
```
