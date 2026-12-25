# Interview: Twelve Situations

"The site is down. What do you do?" These questions have no single right answer. The interviewer wants to see **how you think**.

## How to answer

1. **Ask first.** "Is it down for everybody? Since when? What changed?"
2. **Say your order.** "First I stop the damage. Then I look for the reason."
3. **Think aloud.** They cannot see your thoughts.
4. **Finish with prevention.** "So that it does not happen again, I would..."

> [!mistake] Jump to the solution
> "I would restart the server." Perhaps it is right. But they learn nothing about you, and sometimes a restart deletes the proof.

For questions such as "Tell me about a time when...", use **STAR**: **S**ituation, **T**ask, **A**ction, **R**esult. Two minutes. The most time goes to **Action**: what did **you** do?

---

## 1. The website is slow since this morning

**Ask:** all pages or one? All users or one country? Was there a deploy?

**Then:** I look at the golden signals. If only the latency is up and the traffic is normal, I open a trace of a slow request. Usually it is the database: a missing index, a lock, or too many connections. In RDS, I look at Database Insights for the most expensive query.

**First help:** go back to the last version if there was a deploy, or more copies if the CPU is full.

**Later:** an alarm on p95, and a load test in the pipeline.

## 2. The AWS bill is three times higher than last month

I open Cost Explorer: daily, grouped by **service**. Which one jumped, and on which day? Then I group by **usage type** and Region. CloudTrail shows who created it on that day. I stop it, and check if it was an attack: unknown Regions, large GPU servers. If yes, it is a security incident.

**Later:** budgets, cost anomaly detection, tags for each team. See [Bill emergency](#/ch/bill-emergency).

## 3. An access key is on GitHub

**Order matters:** 1. Deactivate the key now. 2. Look in CloudTrail at what it did, in **all** Regions. 3. Delete what the attacker created: users, roles, servers. 4. Make new secrets for everything that the key could read. 5. Tell the security team. 6. Remove it from Git.

**Later:** no long-term keys, OIDC for pipelines, push protection in GitHub.

## 4. The deploy worked in test, but fails in production

What is different? Settings, secrets, rights, data size, traffic, versions. I go back first. Then I compare the task definitions and the variables. Typical: a missing secret, a role without a right, or a migration that takes 2 seconds with 100 rows and 40 minutes with 50 million.

**Later:** the same image and the same Terraform modules everywhere, and test data in a real size.

## 5. The disk of the database is 95% full

**First help:** make the storage bigger. In RDS, this works while it runs, but it cannot be made smaller later. Then I look for the reason: a table that grows, old logs, a replication slot that nobody reads.

**Later:** storage autoscaling with a maximum, an alarm at 80%, delete or archive old data.

## 6. Pods restart again and again

`kubectl describe pod`, look at **Last State** and the exit code. 137 with OOMKilled: more memory, or a memory leak. Exit 1: `kubectl logs --previous`. Is it the liveness probe? Then the app starts too slowly, and I add a startup probe. Did a config change at that time?

## 7. A queue grows and does not get smaller

Three possible reasons: more comes in, less is done, or one broken message blocks. I look at the age of the oldest message, the errors of the workers, and the dead-letter queue. If the workers are healthy, I add more. But I check first whether the database behind them can take it. Otherwise I only move the problem.

## 8. A developer asks for admin rights in production

I ask **what** the person wants to do. Usually it is: read logs, or see data. I give exactly this right, with a role, for a limited time. If they need it often, we build a tool. I say **no** in a friendly way, and offer a way that works.

## 9. Move 40 servers to the cloud

First a list: what runs there, who uses it, what talks to what? Then for each one of the 7 Rs: delete, keep, move as it is, or rebuild. I start with something small and unimportant, to learn. Every move has a test and a way back. See [Migration](#/ch/migration).

## 10. One zone of AWS is down

If it is built well: the load balancer sends no traffic there, Auto Scaling starts servers in the other zones, RDS Multi-AZ switches over. I check that this really happened, and that the other zones have enough capacity. If it is not built well: I start from a snapshot in another zone.

**Honest sentence:** "In my project I tested this by stopping one server. I did not test a whole zone."

## 11. Your colleague deleted a production table

Stop writing to the database. In RDS: **point-in-time restore** to a **new** instance, to the minute before. Then copy the table back. Tell the users. And no blame: why could one command do this? Later: read-only access as the default, migrations only in the pipeline, and we practice restoring.

## 12. The team wants Kubernetes. The app is one website with 500 visitors a day

I ask what problem we want to solve. For one small app, Kubernetes brings much work: updates, network, rights, at least $73 a month only for the control plane on EKS. I would suggest Fargate, Cloud Run or Lambda. If we have 30 services and several teams, my answer is different.

This question tests if you can say: **"We do not need this."**

---

## Practice sheet

| Phrase | When |
|---|---|
| "May I ask two questions first?" | Always at the start |
| "I see two ways. I take the first, because..." | To show a decision |
| "The disadvantage is..." | Every time. Everything has one. |
| "I would check this with..." | When you are not sure |
| "To prevent it..." | At the end |

> [!exercise] With a friend
> Your friend reads one situation, and plays the boss: "It is still not working!" You have five minutes. Your friend notes: Did you ask first? Did you stop the damage first? Did you say how to prevent it? Then change roles.
>
> **A strong first minute:** "Who sees the problem, all users or some? Since when? What changed before that? I would go back to the last version now, and look for the reason after that. I write a message to the team every 15 minutes." Nobody expects that you know the reason in the first minute.

## Summary

- Ask, stop the damage, find the reason, prevent it.
- Think aloud, and name disadvantages.
- Use STAR for stories from your life, and speak about what **you** did.
- Sometimes the best answer is a simpler solution.

```quiz
Q: What do you do first when a key is public on GitHub?
A: Deactivate the key. Then look at CloudTrail.
Q: How do you get back a deleted table in RDS?
A: Point-in-time restore to a new instance, and copy the table back.
Q: What does STAR mean?
A: Situation, Task, Action, Result.
```
