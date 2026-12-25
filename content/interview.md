# 40 Interview Questions With Simple Answers

Cover the answer, say yours **out loud**, and then compare. In an interview, short and clear is better than long and perfect.

> [!tip] How to answer
> 1. One sentence that answers the question.
> 2. One reason or one example **from your own project**.
> 3. One disadvantage or cost. This shows real experience.

## Basics

**1. What is cloud computing?**
Renting computers, storage and services over the internet, and paying for what you use, in place of buying your own.

**2. What is the difference between a Region and an Availability Zone?**
A Region is an area of the world, such as Mumbai. It has at least three zones. A zone is one or more data centers with their own power and network. I use several zones so that one failure does not stop my app.

**3. What is the shared responsibility model?**
AWS protects the cloud: buildings, hardware, network. I protect what I put **in** the cloud: my data, access rights, system updates and settings.

**4. How do you choose a Region?**
Laws about data, distance to users, services that are available, and price.

**5. What is the difference between scaling up and scaling out?**
Up means a bigger server. Out means more servers. Out is safer, because one can fail.

## IAM and security

**6. What is the difference between a user, a group and a role?**
A user is one person with a long-term login. A group is a set of users. A role has no password. People or services take it for a short time and get temporary keys.

**7. How does an app on EC2 read from S3 safely?**
With an IAM role on the server. No access keys in the code.

**8. An Allow and a Deny apply to the same action. Who wins?**
An explicit Deny always wins.

**9. What is least privilege?**
Give only the permissions that are needed, on only the resources that are needed.

**10. An access key is on GitHub. What do you do?**
Make it inactive at once. Look in CloudTrail for what it did. Remove what the attacker created. Move to roles, so it cannot happen again.

**11. What is the difference between a security group and a network ACL?**
A security group is on the server and remembers connections, so the answer is allowed automatically. It has only allow rules. A network ACL is on the subnet, does not remember, and also has deny rules.

**12. Where do you keep a database password?**
In Secrets Manager or Parameter Store. The app reads it with its role.

## Network

**13. What makes a subnet public?**
Its route table sends `0.0.0.0/0` to an internet gateway.

**14. What does a NAT gateway do, and what is the problem with it?**
It lets private servers start connections to the internet, while nobody can connect in. The problem is the cost: about $33 a month plus $0.045 per GB.

**15. How do you reach S3 from a private subnet for less money?**
With a gateway endpoint. It is free.

**16. When do you use an ALB, and when an NLB?**
ALB for websites and APIs, because it understands paths and hosts. NLB for other protocols, very high speed, or fixed IP addresses.

**17. What happens when you type an address into a browser?**
DNS finds the IP. The browser opens a secure connection, for example to CloudFront. If the page is not in the cache, CloudFront asks the load balancer, which asks a healthy server, which asks the database. The answer goes back the same way.

## Compute

**18. EC2, Fargate or Lambda?**
Lambda for short jobs and uneven traffic. Fargate for containers that run all the time without server work. EC2 when I need full control or special hardware.

**19. What is a cold start?**
The first request after a pause is slower, because Lambda must start the environment. I use small packages, and provisioned concurrency only where it matters.

**20. How does Auto Scaling know when to add servers?**
With target tracking, I say "keep processor use at 50%", and it adds or removes servers.

**21. What is the difference between stopping and terminating a server?**
Stop is like turning off a computer. The disk stays, and I pay for it. Terminate deletes the server and usually its main disk.

**22. ECS or EKS?**
ECS is simpler and only for AWS. EKS is Kubernetes: more powerful, more work, and $73 a month for each cluster. I choose EKS if the team already knows Kubernetes.

## Storage and databases

**23. S3, EBS or EFS?**
S3 for files through an API. EBS is a disk for one server. EFS is a shared folder for many servers.

**24. How do you make S3 cheaper?**
Lifecycle rules: move old files to cheaper classes, and delete old versions and unfinished uploads.

**25. SQL or DynamoDB?**
SQL when I have relations and many kinds of questions. DynamoDB when I know my questions and need steady speed at any size.

**26. Multi-AZ or read replica?**
Multi-AZ is for safety. A replica is for more read speed. They solve different problems.

**27. What is a good partition key?**
One with many different values and even use, such as a user ID. A date is bad, because all writes of today go to one place.

**28. What are RPO and RTO?**
RPO: how much data I can lose. RTO: how long I can be down.

## Messages

**29. Why use a queue?**
The parts do not need to work at the same time or speed. If the worker is down, messages wait and nothing is lost.

**30. SQS, SNS or EventBridge?**
SQS: one queue, one group of workers. SNS: send one message to many. EventBridge: send events by rules to many targets.

**31. A message is processed twice. What do you do?**
This is normal with SQS. I make the worker **idempotent**: I save the message ID or order ID, and skip it when I see it again.

**32. What is a dead-letter queue?**
A place for messages that failed several times. I set an alarm on it, look at the reason, fix it and send them again.

## Cost

**33. The bill doubled this month. What do you do?**
Cost Explorer, daily, by service. I find the day and the service, then group by usage type. CloudTrail tells me who created it. I stop it, fix the cause and add an alert.

**34. Name five ways to save money.**
Delete unused things, turn off test servers at night, use the right size and ARM, use CloudFront and S3 endpoints for data, and buy a Savings Plan for the steady part.

**35. Savings Plan or Spot?**
A Savings Plan for work that runs all the time. Spot for work that can be interrupted. Many systems use both.

## Operations and design

**36. Why Infrastructure as Code?**
I can create the same thing again, see changes in Git, review them, and delete everything with one command.

**37. How do you deploy without downtime?**
With rolling, blue/green or canary. New servers must pass health checks before they get users. Database changes in small steps that also work with the old code.

**38. The website is slow. How do you find the reason?**
I follow the request: CloudFront, load balancer, server, database. I look at p95 times, errors and database load, and often find a slow query. I measure before I change anything.

**39. Design a photo-sharing app.**
The app gets a presigned URL and uploads directly to S3. An event starts a Lambda function that makes small versions. Data about photos is in DynamoDB. CloudFront shows the images. Cognito does the login. Then I talk about limits, cost and what I would do for 10 million users.

**40. Tell me about a mistake you made.**
Be honest and end with what you changed. For example: "I left a NAT gateway running for a month. Now everything I test is in a CloudFormation stack, and I have a daily cost email."

## Questions that you can ask them

- How do you deploy, and how often?
- What happened in your last outage, and what did you change?
- Who looks at the AWS bill?
- What would I work on in the first three months?

> [!exercise] Practice
> Choose five questions a day. Record yourself with your phone. If an answer is longer than one minute, make it shorter.
>
> **A form that always works:** One sentence as the direct answer. One example from your own work. One sentence about a limit or a cost. Example: "A NAT gateway lets private servers go out to the internet. I used one in my VPC project. It costs about $33 a month before any traffic, so for S3 I used a free gateway endpoint."

## Summary

- Answer first, then one reason, then one disadvantage.
- Use examples from your own projects.
- "I do not know, but I would look here" is a good answer.
