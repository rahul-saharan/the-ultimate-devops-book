# Lambda: Run Code Without Servers

With **Lambda** you give AWS a small piece of code, called a **function**. AWS runs it when something happens. You do not create or manage a server. When nobody uses it, you pay nothing.

Compare it with a taxi. EC2 is like owning a car: you pay for it even when it is parked. Lambda is like a taxi: you pay only for each ride.

## What can start a function?

| Event | Example |
|---|---|
| Someone opens a web address | An API, through API Gateway |
| A file arrives in S3 | Make a small copy of a photo |
| A message arrives in a queue | Process an order |
| A clock | Every day at 9:00, send a report |
| A change in a DynamoDB table | Update a counter |

```arch
title: Something happens, and your code runs
size: 6.2x4
node: a "API Gateway|a visitor" 0.2,0 apigateway
node: s "S3|a new file" 0.2,1.2 s3
node: t "Scheduler|every night" 0.2,2.4 eventbridge
node: l "Your function|runs, then stops" 2.6,1.2 lambda
node: d "DynamoDB|save" 5,0 dynamodb
node: m "SES|send an email" 5,1.2 ses
node: r "An answer|to the visitor" 5,2.4 chat:blue
edge: a > l
edge: s > l
edge: t > l
edge: l > d
edge: l > m
edge: l > r
step: a > l | An **event** starts the function. For example, somebody opens your API.
step: s > l | Or a new file arrives in a bucket.
step: t > l | Or a clock says: it is 2:00 at night.
step: l > d | Your code runs for some milliseconds. It saves something...
step: l > r | ...or gives an answer. Then it stops, and you stop paying.
```

## Hands-on: your first function

```screen
path: Lambda > Functions > hello
title: The page of a function
bar: hello || Throttle {1} | Copy ARN | Actions ▾
panel: Function overview
tiles: + Add trigger {2} | *hello::λ | + Add destination
tabs: *Code | Test | Monitor {3} | Configuration {4} | Aliases | Versions
area: lambda_function.py = def handler(event, context):\n    return {"hello": event.get("name")}
buttons: !Deploy {5} | Test {6}
---
1. [!] **Throttle.** The emergency brake. Sets the limit to 0, and nobody can start the function. Good if it runs wild and costs money.
2. **Add trigger.** What starts the function: API Gateway, S3, SQS, a timer.
3. **Monitor.** Charts, and the button **View CloudWatch logs**. This is where you find errors.
4. **Configuration.** Memory, timeout, environment variables, the role, and the function URL.
5. [!] **Deploy.** Your change works only after this. "I changed the code, but nothing happens" is almost always this button.
6. **Test.** Starts the function with a sample event that you write. You see the answer, the time and the memory.
```

The code of this small function:

```python file=lambda_function.py
def lambda_handler(event, context):
    name = event.get("name", "friend")
    return {"message": f"Hello, {name}!"}
```

- `lambda_handler` is where Lambda starts.
- `event` is the data that came in.
- `context` has details about this run, such as the time left.

Create it (the role comes from [Roles and Temporary Access](#/ch/iam-roles)):

```bash
zip function.zip lambda_function.py

aws lambda create-function \
  --function-name hello \
  --runtime python3.14 \
  --architectures arm64 \
  --handler lambda_function.lambda_handler \
  --role arn:aws:iam::111122223333:role/hello-role \
  --zip-file fileb://function.zip \
  --memory-size 256 --timeout 10
```

Run it:

```bash
aws lambda invoke --function-name hello \
  --cli-binary-format raw-in-base64-out \
  --payload '{"name": "Asha"}' answer.json
cat answer.json
```

```output
{"message": "Hello, Asha!"}
```

Update the code later:

```bash
zip function.zip lambda_function.py
aws lambda update-function-code --function-name hello --zip-file fileb://function.zip
```

## Limits to know

| Limit | Value |
|---|---|
| Longest run | 15 minutes |
| Memory | 128 MB to 10,240 MB |
| Temporary disk (`/tmp`) | 512 MB free, up to 10 GB |
| Functions running at the same time | 1,000 per Region by default. New accounts can start lower. |

If a job needs more than 15 minutes, use [Fargate](#/ch/ecs-fargate) or split it with [Step Functions](#/ch/step-functions).

## Cold start

When a function has not run for a while, AWS must prepare a place for it. This first run is slower, from about 0.1 second to a few seconds. It is called a **cold start**. The next runs reuse the same place and are fast.

Make cold starts smaller:

- Keep the package small. Remove libraries you do not use.
- Create database clients **outside** the handler, so the next runs reuse them.
- For Java, Python and .NET, look at **SnapStart**.

```python file=reuse.py
import os
import boto3

# This runs one time, when the function starts
table = boto3.resource("dynamodb").Table(os.environ["TABLE"])

def lambda_handler(event, context):
    # This runs every time
    table.put_item(Item={"id": event["id"]})
    return {"ok": True}
```

## Memory is also speed

In Lambda, more memory also gives more processor power. A function with 128 MB can be **slower and not cheaper** than one with 512 MB.

| Memory | Time per run | Cost for 1 million runs (compute only, x86) |
|---|---|---|
| 128 MB | 1,000 ms | $2.08 |
| 512 MB | 200 ms | $1.67 |

In this example the bigger one is 5 times faster **and** costs less. The free tool [AWS Lambda Power Tuning](https://github.com/alexcasalboni/aws-lambda-power-tuning) finds the best size for you.

## What does it cost?

You pay for the number of requests, and for **memory × time**, called GB-seconds.

| Item | Price |
|---|---|
| Requests | $0.20 per million |
| Compute, x86 | $0.0000166667 per GB-second |
| Compute, ARM | $0.0000133334 per GB-second (20% less) |
| **Free every month** | 1 million requests and 400,000 GB-seconds |

> [!cost] Example
> 3 million runs, 120 ms each, 512 MB, x86:
> - Compute: 3,000,000 × 0.12 s × 0.5 GB = 180,000 GB-seconds. This is under the free 400,000, so **$0**.
> - Requests: 3 million minus 1 million free = 2 million × $0.20 = **$0.40**.
>
> Total: **$0.40 a month**.

> [!warning] What can go wrong
> - **An endless loop:** a function that starts itself again. See [S3](#/ch/s3-basics).
> - **A function that waits:** you pay while it waits for a slow website. Set a short timeout.
> - **Logs:** each `print` goes to CloudWatch Logs at $0.50 per GB. For busy functions, logs can cost more than Lambda.
>
> A safety limit: `aws lambda put-function-concurrency --function-name hello --reserved-concurrent-executions 10` allows only 10 runs at the same time.
> New accounts have a low limit for all functions together. If AWS refuses the command, that low limit already protects you.

## When not to use Lambda

- Work longer than 15 minutes
- Steady, heavy traffic all day (containers can be cheaper, see [EC2, Lambda or Containers?](#/ch/compute-choose))
- Programs that need a special operating system

## Clean up

```bash
aws lambda delete-function --function-name hello
aws logs delete-log-group --log-group-name /aws/lambda/hello
```

> [!exercise] Calculate
> A function runs 3 million times a month, 200 ms each, with 512 MB.
>
> 1. How many GB-seconds is this? Is it inside the free amount of 400,000?
> 2. What do the requests cost, with 1 million free, and $0.20 for each further million?
> 3. You double the memory, and the function needs only 90 ms. Is it more expensive?
> 4. One request in a hundred is slow, and it is always the first after a break. What is this?
>
> **Answers:** 1. 3,000,000 × 0.2 s × 0.5 GB = 300,000. Yes, it is free. 2. 2 × $0.20 = $0.40. 3. No. 3,000,000 × 0.09 × 1 = 270,000 GB-seconds. It is cheaper **and** faster. 4. A cold start. Make the package small, and create clients outside the handler. If it still hurts, use provisioned concurrency, but it costs money all day.

## Summary

- Lambda runs your code when something happens, for up to 15 minutes.
- You pay per request and per GB-second. The free amount is large.
- Try more memory. It can be faster and cheaper.
- Set a short timeout and a concurrency limit to stay safe.

```quiz
Q: What do you pay when nobody uses your function?
A: Nothing for Lambda. You may pay a little for stored logs.
Q: Why put the database client outside the handler?
A: That code runs once per start and is reused, so later runs are faster.
Q: A job takes 40 minutes. Can Lambda do it in one run?
A: No. The limit is 15 minutes. Use Fargate, or split the job.
```
