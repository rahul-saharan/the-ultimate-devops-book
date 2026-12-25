# ECS and Fargate

You have a container. Now someone must run it, restart it when it breaks, and run more copies when it is busy. **ECS** (Elastic Container Service) does that job.

**Fargate** is the "no servers" option for ECS. You say "run this container with half a CPU and 1 GB of memory", and AWS finds a place for it.

## Words to know

| Word | Meaning |
|---|---|
| **Cluster** | A name for a group of running things |
| **Task definition** | The recipe: which image, how much CPU and memory, which port |
| **Task** | One running copy of the recipe |
| **Service** | Keeps a number of tasks running, and connects them to a load balancer |

```arch
title: A service on ECS with Fargate
size: 6.2x3.4
node: u "Users" 0,1 users
node: l "Load balancer" 1.6,1 elb
group: "Service: 2 tasks" 2.9,0 1.8x3.3 asg
node: a "Task 1|your container" 3.3,0.35 fargate
node: b "Task 2|your container" 3.3,1.85 fargate
node: r "ECR|images" 5.2,0.35 ecr
node: w "CloudWatch|logs" 5.2,1.85 cloudwatch
edge: u > l
edge: l > a
edge: l > b
edge: r > a "pull" lr
edge: b > w
step: u > l | The visitors come to the load balancer.
step: l > a | It shares them between the tasks. A **task** is a running container.
step: r > a | At the start, Fargate loads your image from **ECR**.
step: b > w | Everything that the container prints goes to **CloudWatch Logs**.
step: b | A task dies? The **service** wants 2, and sees only 1. It starts a new one by itself.
```

## The easy way: Express Mode

**ECS Express Mode** builds the whole setup for you: the service, load balancer, HTTPS address, scaling and logs. You give it an image and two roles.

```bash
aws ecs create-express-gateway-service \
  --execution-role-arn arn:aws:iam::111122223333:role/ecsTaskExecutionRole \
  --infrastructure-role-arn arn:aws:iam::111122223333:role/ecsInfrastructureRoleForExpressServices \
  --primary-container '{"image": "111122223333.dkr.ecr.us-east-1.amazonaws.com/hello:v1", "containerPort": 8080}'
```

Express Mode has no extra price. You pay for what it creates: Fargate tasks, a load balancer and logs.

> [!note] What about App Runner?
> Old tutorials use **AWS App Runner** for simple containers. It is closed to new customers since 2026. ECS Express Mode is the replacement to look at.

## The normal way

```json file=task.json
{
  "family": "hello",
  "requiresCompatibilities": ["FARGATE"],
  "networkMode": "awsvpc",
  "cpu": "256",
  "memory": "512",
  "runtimePlatform": { "cpuArchitecture": "ARM64", "operatingSystemFamily": "LINUX" },
  "executionRoleArn": "arn:aws:iam::111122223333:role/ecsTaskExecutionRole",
  "containerDefinitions": [
    {
      "name": "web",
      "image": "111122223333.dkr.ecr.us-east-1.amazonaws.com/hello:v1",
      "portMappings": [{ "containerPort": 8080 }],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/hello",
          "awslogs-region": "us-east-1",
          "awslogs-stream-prefix": "web"
        }
      }
    }
  ]
}
```

`"cpu": "256"` means a quarter of one CPU (1024 = one full CPU).

```bash
aws logs create-log-group --log-group-name /ecs/hello
aws logs put-retention-policy --log-group-name /ecs/hello --retention-in-days 14

aws ecs create-cluster --cluster-name demo
aws ecs register-task-definition --cli-input-json file://task.json

aws ecs create-service --cluster demo --service-name hello \
  --task-definition hello --desired-count 2 --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-0aaa1111,subnet-0bbb2222],securityGroups=[sg-0app12345],assignPublicIp=ENABLED}"
```

> [!jargon] Two roles, two jobs
> **Execution role:** used by ECS to start the task. It gets the image and writes logs.
> **Task role:** used by **your code**, for example to read S3.

### Look at your service in the console

```screen
path: Amazon Elastic Container Service > Clusters > demo > Services > hello
title: The page of an ECS service
bar: hello || Force new deployment {1} | Update service {2} | -Delete service
info: Status = Active
info: Tasks = 2 desired, 2 running {3}
info: Deployment status = Completed
tabs: Health and metrics | *Tasks | Logs {4} | Deployments | Events {5} | Configuration and networking
select: Filter desired status = Stopped {6}
table: Task | Last status | Task definition | Stopped reason
row: (off) 8f2c...41 | Stopped | hello:3 | Essential container in task exited {7}
row: (ok) 2b9d...07 | Running | hello:2 | -
---
1. **Force new deployment.** Starts all tasks again with the same settings. Useful when the image behind a tag has changed.
2. **Update service.** Change the number of tasks, or choose a new task definition.
3. **Desired and running.** If they are not the same for several minutes, something is wrong.
4. **Logs.** The output of all containers.
5. [+] **Events.** The diary of the service. "unable to place a task", "unhealthy". Read it first.
6. **Filter.** The page normally shows only running tasks. Broken ones are under **Stopped**, for about one hour.
7. **Stopped reason.** Click the task to read all of it. See the table in [Troubleshooting](#/ch/troubleshooting).
```

## A new version

Push a new image, register a new task definition, and update the service. ECS starts new tasks, waits until they are healthy, then stops the old ones. Your users notice nothing.

```bash
aws ecs update-service --cluster demo --service hello --task-definition hello:2
```

> [!mistake] The task starts and stops again and again
> Look at the reason first:
> `aws ecs describe-tasks --cluster demo --tasks TASK_ID --query "tasks[0].stoppedReason"`
> The usual causes: it cannot reach ECR (no public IP and no NAT or endpoint), a wrong image name, not enough memory, or a failing health check.

## What does it cost?

Fargate, Linux, Virginia:

| | Per vCPU-hour | Per GB-hour |
|---|---|---|
| Intel or AMD | $0.04048 | $0.004445 |
| **ARM (Graviton)** | $0.03238 | $0.00356 |

> [!cost] Example: one small task, all month
> 0.25 CPU and 0.5 GB on Intel: (0.25 × 0.04048 + 0.5 × 0.004445) × 730 = **$9.01**.
> The same on ARM: **$7.21**.
> Two tasks on ARM, a load balancer (about $24 to $30) and public IPs for the tasks ($7.30): about **$46 to $52 a month**.

Pay less:

- Use **ARM**. It is 20% cheaper.
- Use **Fargate Spot** for work that can be interrupted, at up to 70% off.
- Run **zero** test tasks at night: `--desired-count 0`.
- Look at real CPU and memory use. Many tasks use only 10% of what they asked for.

## Fargate or EC2 under ECS?

| | Fargate | EC2 |
|---|---|---|
| Servers to manage | None | You update and scale them |
| Price per CPU | Higher | Lower, if servers are full |
| Best for | Small teams, changing load | Large, steady load, or special hardware |

## Clean up

```bash
aws ecs delete-service --cluster demo --service hello --force
aws ecs delete-cluster --cluster demo
aws logs delete-log-group --log-group-name /ecs/hello
```

Also delete the load balancer, if you made one.

> [!exercise] What do you check?
> 1. The task starts and stops every minute. The log says `AccessDenied` for `s3:GetObject`.
> 2. The task does not start at all: `CannotPullContainerError`. It is in a private subnet.
> 3. A test service with 2 small tasks runs day and night, about $14 a month. Nobody works at night and at the weekend.
> 4. After a deploy, the service goes back to the old version by itself. Is this a bug?
>
> **Answers:** 1. The **task role** has no permission for the bucket. Do not mix it up with the execution role: that one loads the image and writes the logs. 2. No way to ECR. It needs a NAT gateway or endpoints for ECR and S3. Also check the name of the image. 3. Set the desired number to 0 with a schedule. You save about 70%, so $10 a month. 4. No, this is the *circuit breaker*. The new version did not become healthy. Read the events of the service and the log of the last task.

## Summary

- ECS runs and repairs containers. Fargate removes the servers.
- Express Mode builds everything from one image.
- You pay per CPU-hour and GB-hour while tasks run.
- Use ARM, Spot for safe jobs, and zero tasks at night for test.

```quiz
Q: What is the difference between a task and a service?
A: A task is one running copy. A service keeps the right number of tasks running.
Q: Your code needs to read an S3 bucket. Which role gets that permission?
A: The task role.
Q: How do you pause a test service at night?
A: Set the desired count to 0. Remember that its load balancer still costs money.
```
