# Step Functions: Many Steps, One Flow

An online order has many steps: take payment, reserve stock, send email. What if step 2 fails after step 1 took the money? You need retries, waiting and "undo".

**Step Functions** runs steps in the right order and remembers where it is. You draw the flow, and AWS follows it. The flow is called a **state machine**.

```mermaid
flowchart TD
    A[Take payment] --> B[Reserve stock]
    B --> C{In stock?}
    C -- Yes --> D[Send email]:::ok
    C -- No --> E[Give money back]:::bad
```

## Why not write it all in one Lambda?

| One big Lambda | Step Functions |
|---|---|
| Stops after 15 minutes | A standard flow can run for one year |
| You write the retry code | Retry is a setting |
| When it fails, you read logs | You **see** the red step in a picture |
| You pay while waiting | Waiting is free in standard flows |

## A small example

The language is JSON and is called **Amazon States Language**. In the console you can also build it by dragging boxes.

```json file=order.asl.json
{
  "Comment": "A simple order",
  "StartAt": "TakePayment",
  "States": {
    "TakePayment": {
      "Type": "Task",
      "Resource": "arn:aws:lambda:us-east-1:111122223333:function:take-payment",
      "Retry": [
        {
          "ErrorEquals": ["States.TaskFailed"],
          "IntervalSeconds": 2,
          "MaxAttempts": 3,
          "BackoffRate": 2
        }
      ],
      "Next": "ReserveStock"
    },
    "ReserveStock": {
      "Type": "Task",
      "Resource": "arn:aws:lambda:us-east-1:111122223333:function:reserve-stock",
      "Catch": [
        { "ErrorEquals": ["States.ALL"], "Next": "GiveMoneyBack" }
      ],
      "Next": "Done"
    },
    "GiveMoneyBack": {
      "Type": "Task",
      "Resource": "arn:aws:lambda:us-east-1:111122223333:function:refund",
      "Next": "OrderFailed"
    },
    "OrderFailed": { "Type": "Fail", "Error": "OutOfStock" },
    "Done": { "Type": "Succeed" }
  }
}
```

- **Retry:** try 3 more times, after 2, 4 and 8 seconds.
- **Catch:** if it still fails, go to another step.

```bash
aws stepfunctions create-state-machine \
  --name order-flow \
  --definition file://order.asl.json \
  --role-arn arn:aws:iam::111122223333:role/order-flow-role

aws stepfunctions start-execution \
  --state-machine-arn arn:aws:states:us-east-1:111122223333:stateMachine:order-flow \
  --input '{"orderId": 42}'
```

## The kinds of steps

| Step | What it does |
|---|---|
| **Task** | Do work: run a Lambda, or call almost any AWS service directly |
| **Choice** | If this, go here. If not, go there. |
| **Wait** | Wait 10 minutes, or until a date |
| **Parallel** | Do several branches at the same time |
| **Map** | Do the same step for each item in a list |
| **Pass, Succeed, Fail** | Change data, or finish |

> [!tip] You may not need Lambda
> Step Functions can call other services by itself, for example save an item to DynamoDB or send an SNS message. Fewer functions means less code to fix.

## Standard or Express?

| | **Standard** | **Express** |
|---|---|---|
| Longest run | 1 year | 5 minutes |
| You pay per | Step change (**state transition**) | Number of runs, time and memory |
| Price | **$25 per million** transitions, first 4,000 a month free | $1 per million runs, plus duration |
| Use | Orders, approvals, long jobs | Very many short flows |

> [!cost] Loops make it expensive
> In a standard flow, every step costs $0.000025. A flow with 10 steps that runs 1 million times costs **$250**. The same flow in Express can cost only a few dollars. Also, do not write a loop that checks "Is it finished?" every second. Use a longer Wait, or a callback.

## Waiting for a person

A flow can stop and wait for a human. For example, a manager gets an email with two links, "Approve" and "Reject". The flow waits for days and costs nothing while it waits. This is called **waitForTaskToken**.

## Clean up

```bash
aws stepfunctions delete-state-machine \
  --state-machine-arn arn:aws:states:us-east-1:111122223333:stateMachine:order-flow
```

> [!exercise] Draw a flow
> An order needs: take the money, reserve the goods, send an email. If the goods are gone, the customer must get the money back.
>
> 1. Which steps need `Retry`, and which `Catch`?
> 2. The payment company sometimes does not answer. Is it safe to try again?
> 3. Big orders need a "yes" from a person, maybe tomorrow. What does the waiting cost?
> 4. 4 steps, 100,000 orders a month, standard type, $0.025 for 1,000 steps. What does it cost?
>
> **Answers:** 1. All three can have `Retry` for short problems. "Reserve the goods" needs `Catch`, which goes to the step "give the money back". This is called a *saga*. 2. Only with an *idempotency key*, for example the order number. Then the company takes the money one time. 3. Nothing. Use the pattern *wait for task token*. 4. About 400 × $0.025 = $10. The start of each run counts as one more step, so it is a little more.

## Summary

- Step Functions runs many steps in order, with retry and error paths.
- You see each run as a picture, so problems are easy to find.
- Standard is for long, important flows. Express is for short, frequent ones.
- Count your steps. Each one costs money in standard flows.

```quiz
Q: What is the difference between Retry and Catch?
A: Retry tries the same step again. Catch goes to a different step when the retries are finished.
Q: Your flow waits three days for approval. Does waiting cost money in a standard flow?
A: No. You pay for step changes, not for time.
Q: A 10-step flow runs 1 million times a month and takes 2 seconds. Which type is cheaper?
A: Express. Standard would cost about $250 for transitions.
```
