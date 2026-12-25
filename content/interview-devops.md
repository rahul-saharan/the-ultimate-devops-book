# 52 DevOps Interview Questions

The chapter [40 interview questions](#/ch/interview) is about AWS. This one is about the tools around it. Cover the answer, say yours aloud, then compare. The best answers end with "...in my project, I...".

## Linux

**1. A server is slow. What do you look at?**
`uptime` for the load, `top` for CPU and memory, `df -h` for the disk, `iostat` for disk speed, `ss -s` for connections, then the logs. I ask first: since when, and what changed?

**2. The disk is full, but `du` finds no big files. Why?**
A program still holds a deleted file open. `sudo lsof +L1` shows it. Restart this program. Or there are no inodes left: `df -i`.

**3. What does `chmod 640` mean?**
The owner can read and write, the group can read, all others nothing.

**4. What is the difference between a process and a thread?**
A process has its own memory. Threads share the memory of one process.

**5. What is a zombie process?**
A process that has ended, but its parent did not ask for the result. It uses no memory, only a place in the table. The parent has the bug.

**6. SIGTERM or SIGKILL?**
SIGTERM (15) asks a program to stop, so it can finish its work. SIGKILL (9) ends it at once. Always try SIGTERM first. Kubernetes and ECS do the same.

**7. What happens when you type `curl https://example.com`?**
DNS finds the IP. A TCP connection to port 443 opens. TLS checks the certificate and makes keys. The HTTP request goes out, and the answer comes back with a status code.

## Git

**8. Merge or rebase?**
Merge keeps the history with an extra commit. Rebase puts my commits on top and makes a straight line, but it changes them. I never rebase a branch that others use.

**9. A bad commit is on `main` and already pushed. What now?**
`git revert`. It makes a new commit that undoes it. No `reset --hard` and force push on a shared branch.

**10. You committed a password. What do you do first?**
Make the password useless: change it now. Removing it from Git is only the second step, because somebody may already have it.

**11. What is trunk-based development?**
Small branches that live for one day at most, merged often into `main`. Unfinished features are behind a flag.

## Docker

**12. What is the difference between an image and a container?**
The image is the packed app, and never changes. The container is a running copy of it.

**13. Container or virtual machine?**
A VM has its own kernel. Containers share the kernel of the host, so they are small and start in under a second. A VM separates more strongly.

**14. How do you make an image small and safe?**
Small base image, multi-stage build, only production packages, `.dockerignore`, no root user, fixed version, regular scans.

**15. `CMD` or `ENTRYPOINT`?**
ENTRYPOINT is the program. CMD gives its default parameters, and you can replace them easily when you start.

**16. Why does the order of the lines matter?**
Docker keeps layers. If the package file is copied before the code, a change in the code does not install all packages again.

**17. Your container stops at once. How do you find the reason?**
`docker logs`, then the exit code with `docker inspect`. 137 often means out of memory, 127 the command was not found. Then start it with a shell: `docker run -it --entrypoint sh image`.

## Kubernetes

**18. What is a Pod?**
The smallest unit: one or more containers that share network and storage and live on the same node.

**19. Deployment, StatefulSet, DaemonSet?**
A Deployment is for copies that are all the same. A StatefulSet is for things with a fixed name and their own disk, such as databases. A DaemonSet runs one Pod on every node, such as a log collector.

**20. What is the difference between readiness and liveness?**
Readiness fails: no traffic, but the Pod lives. Liveness fails: the container restarts. The liveness check must never ask the database, or a slow database restarts everything.

**21. Requests and limits?**
Requests are for the scheduler: this much is reserved. Limits are the maximum. More memory than the limit means OOMKilled. More CPU means it becomes slower.

**22. A Pod is `Pending`. Why?**
No node has enough free CPU or memory for the requests, or a rule or a volume does not fit. `kubectl describe pod` shows it under Events.

**23. `CrashLoopBackOff`?**
The container starts and ends again and again. `kubectl logs --previous` shows the last words.

**24. How does a request from the internet reach a Pod?**
DNS, load balancer, Gateway or Ingress, Service, then one ready Pod.

**25. How do you deploy without errors for users?**
Rolling update with `maxUnavailable: 0`, a good readiness probe, a short `preStop` sleep, and the app handles SIGTERM.

**26. Are Kubernetes Secrets safe?**
They are only base64, not encrypted for people who can read them. Limit access with RBAC, turn on encryption with KMS, and better take them from a secret store with External Secrets.

## Terraform

**27. What is the state?**
The memory of Terraform: which real thing belongs to which block. In a team it is in S3, with versions, encryption and a lock.

**28. What is drift?**
Somebody changed something by hand. `terraform plan` shows it. Then I change it back, or put it into the code.

**29. `count` or `for_each`?**
`for_each`, because it uses names. With `count`, removing the first item moves all others. I use `count` for yes or no.

**30. How do you bring existing things into Terraform?**
With an `import` block. Then I write the code until the plan shows no changes.

**31. How do you separate test and production?**
Separate folders with their own state, better in separate AWS accounts, and the same modules with other values.

**32. The plan wants to destroy the database. What do you do?**
Stop. Look for the reason: a changed name or a field that forces a replacement. Then use `moved`, or undo the change. `prevent_destroy` protects important things.

## CI/CD

**33. Continuous delivery or continuous deployment?**
Delivery: every version is ready, and a person presses the button. Deployment: it goes to production automatically.

**34. What is in a good pipeline?**
Lint, tests, security scans, build one image, deploy to test, check it, then deploy the **same** image to production, and an automatic way back.

**35. How does the pipeline get access to AWS?**
With OIDC and a role that only this repository and branch can use. No keys.

**36. Blue/green or canary?**
Blue/green moves everybody at once, and goes back in seconds. Canary shows it to a few percent first. Canary needs enough traffic and good alarms.

**37. How do you change a database without a pause?**
In steps. Add the new column, write both, copy old data, read the new one, and delete the old one in a later release.

**38. Which numbers show that a team delivers well?**
The DORA metrics: change lead time, deployment frequency, failed deployment recovery time, change fail rate, and deployment rework rate.

## Monitoring and reliability

**39. Metrics, logs, traces?**
Metrics say that something is wrong. Traces say where. Logs say why.

**40. What are the four golden signals?**
Latency, traffic, errors, saturation.

**41. SLI, SLO, SLA?**
The measurement, our goal, and the contract with money.

**42. What do you do with an alarm that rings every night for nothing?**
Repair the cause, change the limit, or delete it. An alarm that nobody acts on is dangerous.

**43. What is in a good postmortem?**
Times, effect on users, reasons, what went well, and actions with a name and a date. No blame.

## Databases, login and secrets

**44. A query is slow. What do you do?**
Look at the plan with `EXPLAIN (ANALYZE, BUFFERS)`. If it reads the whole table for a few rows, an index is missing. A bigger server is the last idea, not the first.

**45. The database says "too many connections", but it is not busy.**
Each copy of the app opens its own connections and keeps them. Use a pool in the app, or PgBouncer in front of the database.

**46. How do you know that your backup works?**
I restore it regularly on another server, and check the number of rows and the time. A backup that nobody restored is only a hope.

**47. OAuth or OpenID Connect?**
OAuth gives an app a permission. OpenID Connect adds the login: *who* is the user. Both use tokens that live for a short time.

**48. How does a Pod get its database password?**
It is in a store such as Secrets Manager or Vault. External Secrets copies it into the cluster. Better still: a new user and password for each app that end by themselves.

**49. Queue or log: RabbitMQ or Kafka?**
A queue gives each job to one worker and deletes it. A log keeps the events, and many systems can read them, also again. For AWS: SQS or Kinesis.

**50. A server is slow. What are your first five commands?**
`uptime`, `vmstat 1`, `free -m`, `iostat -xz 1`, `ss -s`. CPU, memory, disk, network: which one is full? Then which program, and then what this program waits for.

## Attitude

**51. Tell me about a mistake that you made.**
Choose a real one. What happened, what you did, and what you changed so that it cannot happen again. The last part is the answer that they want to hear.

**52. You do not know the answer. What do you say?**
"I have not used it. I would guess that it works like X, because... I would check it in the documentation." This is a **good** answer. Inventing something is a bad one.

> [!tip] Learn it with your own words
> Do not learn these answers by heart. Take five each day. Explain each one to somebody without a computer background. If they understand it, you know it.

> [!exercise] The mirror
> Record yourself on the phone with questions 7, 20, 32 and 36. Two minutes each. Listen to it. You will hear at once where you are not sure. Read this chapter again.
>
> **What to listen for:** Do you begin with the answer, or with a long story? Do you say "we" the whole time, so that nobody knows what **you** did? Do you say a word that you cannot explain? The next question will be about exactly this word.

## Summary

- Short answer, one example from your project, one disadvantage.
- Linux, Git and networking come in nearly every interview. Do not only learn Kubernetes.
- "I do not know, but I would check it like this" is fine.

```quiz
Q: What is your first step after you pushed a password to Git?
A: Change the password, so the old one is useless.
Q: Why should a liveness probe not ask the database?
A: If the database is slow, all Pods restart, and the problem becomes bigger.
```
