# Project 2: An API Without Servers

You build an API for a to-do list: create, read, change and delete tasks. It has a small web page. There is no server, and it costs nothing when nobody uses it.

| | |
|---|---|
| **Time** | 45 minutes |
| **Cost** | About $0 for practice. $1 for each million requests. |
| **You learn** | API Gateway, Lambda, DynamoDB, SAM templates, logs |

```arch
title: What you build
size: 6.2x2.9
node: w "Web page|index.html" 0,0.1 browser:blue
node: a "API Gateway|max 10 per second" 1.7,0.1 apigateway
node: l "Lambda|Python" 3.4,0.1 lambda
node: d "DynamoDB|tasks" 5.1,0.1 dynamodb
node: c "CloudWatch|logs, 14 days" 3.4,1.6 cloudwatch
edge: w > a "HTTPS"
edge: a > l
edge: l > d
edge: l > c dashed
step: w > a | The page calls `GET /tasks`. The API lets through 10 requests per second at most. This protects your bill.
step: a > l | API Gateway starts your function.
step: l > d | The function reads or writes the table.
step: l > c | Everything that you `print` is in the logs.
```

| Request | What it does |
|---|---|
| `GET /tasks` | Show all tasks |
| `POST /tasks` | Create one |
| `PUT /tasks/{id}` | Mark as done, or not done |
| `DELETE /tasks/{id}` | Delete one |

## Step 1: the code

Make a folder `tasks-api`, and inside it a folder `src`:

```python file=tasks-api/src/app.py
import json
import os
import time
import uuid

import boto3
from boto3.dynamodb.conditions import Attr, Key
from botocore.exceptions import ClientError

table = boto3.resource("dynamodb").Table(os.environ["TABLE_NAME"])
USER = "demo"  # later: the user ID from the login token

def reply(status, body=None):
    return {
        "statusCode": status,
        "headers": {"content-type": "application/json"},
        "body": "" if body is None else json.dumps(body, default=int),
    }

def read_body(event):
    try:
        data = json.loads(event.get("body") or "{}")
    except json.JSONDecodeError:
        return None
    return data if isinstance(data, dict) else None

def list_tasks(event):
    found = table.query(KeyConditionExpression=Key("userId").eq(USER), Limit=100)
    return reply(200, found["Items"])

def create_task(event):
    data = read_body(event)
    title = str((data or {}).get("title", "")).strip()
    if not 1 <= len(title) <= 200:
        return reply(400, {"error": "title must have 1 to 200 characters"})
    task = {
        "userId": USER,
        "taskId": uuid.uuid4().hex,
        "title": title,
        "done": False,
        "createdAt": int(time.time()),
    }
    table.put_item(Item=task)
    return reply(201, task)

def update_task(event):
    data = read_body(event)
    if data is None or not isinstance(data.get("done"), bool):
        return reply(400, {"error": "done must be true or false"})
    try:
        result = table.update_item(
            Key={"userId": USER, "taskId": event["pathParameters"]["id"]},
            UpdateExpression="SET done = :d",
            ExpressionAttributeValues={":d": data["done"]},
            ConditionExpression=Attr("taskId").exists(),
            ReturnValues="ALL_NEW",
        )
    except ClientError as error:
        if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return reply(404, {"error": "task not found"})
        raise
    return reply(200, result["Attributes"])

def delete_task(event):
    table.delete_item(Key={"userId": USER, "taskId": event["pathParameters"]["id"]})
    return reply(204)

ROUTES = {
    "GET /tasks": list_tasks,
    "POST /tasks": create_task,
    "PUT /tasks/{id}": update_task,
    "DELETE /tasks/{id}": delete_task,
}

def handler(event, context):
    print(json.dumps({"route": event["routeKey"]}))
    return ROUTES[event["routeKey"]](event)
```

Three things to notice:

1. The database connection is created **outside** the handler. It is used again by the next request.
2. We **check** the input. Never trust data from the internet.
3. `ConditionExpression` means "only if it exists". Without it, an update would create a new, strange item.

## Step 2: the template

```yaml file=tasks-api/template.yaml
AWSTemplateFormatVersion: "2010-09-09"
Transform: AWS::Serverless-2016-10-31
Description: To-do API without servers

Resources:
  Tasks:
    Type: AWS::DynamoDB::Table
    Properties:
      BillingMode: PAY_PER_REQUEST
      AttributeDefinitions:
        - { AttributeName: userId, AttributeType: S }
        - { AttributeName: taskId, AttributeType: S }
      KeySchema:
        - { AttributeName: userId, KeyType: HASH }
        - { AttributeName: taskId, KeyType: RANGE }

  Api:
    Type: AWS::Serverless::HttpApi
    Properties:
      DefaultRouteSettings:
        ThrottlingRateLimit: 10
        ThrottlingBurstLimit: 20
      CorsConfiguration:
        AllowOrigins: ["*"]
        AllowMethods: [GET, POST, PUT, DELETE]
        AllowHeaders: [content-type]

  Function:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: src/
      Handler: app.handler
      Runtime: python3.13
      Architectures: [arm64]
      MemorySize: 256
      Timeout: 10
      Environment:
        Variables:
          TABLE_NAME: !Ref Tasks
      Policies:
        - DynamoDBCrudPolicy:
            TableName: !Ref Tasks
      LoggingConfig:
        LogGroup: !Ref Logs
      Events:
        List: { Type: HttpApi, Properties: { ApiId: !Ref Api, Method: GET, Path: /tasks } }
        Create: { Type: HttpApi, Properties: { ApiId: !Ref Api, Method: POST, Path: /tasks } }
        Update: { Type: HttpApi, Properties: { ApiId: !Ref Api, Method: PUT, Path: "/tasks/{id}" } }
        Delete: { Type: HttpApi, Properties: { ApiId: !Ref Api, Method: DELETE, Path: "/tasks/{id}" } }

  Logs:
    Type: AWS::Logs::LogGroup
    Properties:
      RetentionInDays: 14

Outputs:
  Url:
    Value: !Sub "https://${Api}.execute-api.${AWS::Region}.amazonaws.com"
```

Look at the protection: **throttling** (10 requests per second), a **timeout** and a **log retention** of 14 days.

> [!note] What is the Transform line?
> It turns on **SAM**. `AWS::Serverless::Function` is a short form. AWS changes it into a function, a role and permissions.

## Step 3: put it online

You need a bucket for the code. Then two commands, from the folder `tasks-api`:

```bash
aws s3 mb s3://deploy-111122223333-tasks

aws cloudformation package --template-file template.yaml \
  --s3-bucket deploy-111122223333-tasks --output-template-file packed.yaml

aws cloudformation deploy --template-file packed.yaml --stack-name tasks-api \
  --capabilities CAPABILITY_IAM CAPABILITY_AUTO_EXPAND
```

The first uploads your code. The second creates everything.

If you installed the **SAM CLI**, `sam build` and `sam deploy --guided` do the same.

## Step 4: try it

```bash
URL=$(aws cloudformation describe-stacks --stack-name tasks-api \
  --query "Stacks[0].Outputs[?OutputKey=='Url'].OutputValue" --output text)

curl -X POST "$URL/tasks" -H "content-type: application/json" \
  -d '{"title":"Learn AWS"}'
curl "$URL/tasks"
```

```output
[{"userId": "demo", "taskId": "5f1c...", "title": "Learn AWS", "done": false, "createdAt": 1797900000}]
```

Change and delete it, with the `taskId` from your answer:

```bash
curl -X PUT "$URL/tasks/TASK-ID" -H "content-type: application/json" -d '{"done":true}'
curl -X DELETE "$URL/tasks/TASK-ID" -i
```

## Step 5: a small web page

Put your URL in the third line of the script, and open the file in a browser:

```html file=tasks-api/web/index.html
<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>My tasks</title></head>
<body style="font-family:system-ui;max-width:30rem;margin:3rem auto">
<h1>My tasks</h1>
<form id="new"><input id="title" required maxlength="200"> <button>Add</button></form>
<ul id="list"></ul>
<script>
  const list = document.getElementById("list");
  const title = document.getElementById("title");
  const URL_BASE = "https://YOUR-API-ID.execute-api.us-east-1.amazonaws.com";
  const call = (method, path, data) => fetch(URL_BASE + path, {
    method,
    headers: data ? { "content-type": "application/json" } : {},
    body: data && JSON.stringify(data),
  });

  async function show() {
    const tasks = await (await call("GET", "/tasks")).json();
    list.replaceChildren(...tasks.map(task => {
      const li = document.createElement("li");
      li.textContent = task.title;          // textContent is safe, innerHTML is not
      li.style.cursor = "pointer";
      li.style.textDecoration = task.done ? "line-through" : "none";
      li.onclick = async () => {
        await call("PUT", "/tasks/" + task.taskId, { done: !task.done });
        show();
      };
      return li;
    }));
  }

  document.getElementById("new").onsubmit = async event => {
    event.preventDefault();
    await call("POST", "/tasks", { title: title.value });
    title.value = "";
    show();
  };
  show();
</script>
</body>
</html>
```

You can put this page online with [Project 1](#/ch/project-static-site). Then change `AllowOrigins` from `*` to your own address.

## Step 6: watch it work

```bash
aws logs tail $(aws cloudformation describe-stack-resource --stack-name tasks-api \
  --logical-resource-id Logs --query StackResourceDetail.PhysicalResourceId --output text) \
  --follow
```

Send some requests. You see each route, how long it took, and how much memory it used.

> [!warning] This API has no login
> Everyone who knows the address can read and change the tasks. This is fine for one hour of practice. For real use, add [Cognito](#/ch/cognito), and take `USER` from the token:
> `event["requestContext"]["authorizer"]["jwt"]["claims"]["sub"]`

## What does it cost?

| Requests per month | HTTP API | Lambda | DynamoDB | Total |
|---|---|---|---|---|
| 1,000 | $0.00 | $0 | $0.00 | **$0.00** |
| 1 million (half write) | $1.00 | $0 | $0.38 | **about $1.40** |

## If something does not work

| You see | Reason |
|---|---|
| `{"message":"Not Found"}` | Wrong path or method. Is there a `/` at the end? |
| `{"message":"Internal Server Error"}` | An error in the code. Look at the logs. |
| `Too Many Requests` | Throttling works |
| CORS error in the browser | The API did not answer correctly. Test with `curl` first. |

## Clean up

```bash
aws cloudformation delete-stack --stack-name tasks-api
aws cloudformation wait stack-delete-complete --stack-name tasks-api
aws s3 rb s3://deploy-111122223333-tasks --force
```

This deletes the table with all tasks, too.

> [!exercise] Go on
> 1. Add an address `GET /items/{id}` for one single item.
> 2. Send a body of 2 MB, a broken JSON, and an empty text. What does your API answer?
> 3. Create an alarm for errors, and test it with a mistake on purpose.
> 4. Let only people with a login write.
>
> **Answers:** 1. A new event in the template, `get_item` in the code, and 404 if there is no `Item`. 2. A good API answers **400** with a clear text. If you see **500**, your code trusts its visitors too much. 3. Metric `Errors` of the function, more than 0 in 5 minutes, with an SNS topic. 4. A JWT authorizer with a Cognito user pool, only for `POST` and `DELETE`. See [Cognito](#/ch/cognito).

## Summary

- API Gateway, Lambda and DynamoDB make a full API without servers.
- SAM is a short way to write the template.
- Always add throttling, a timeout and log retention.
- Check every input, and add a login before real users come.

```quiz
Q: Why is the table object created outside the handler?
A: Lambda uses it again for the next request, so it is faster.
Q: What happens when someone sends 1,000 requests per second?
A: API Gateway allows about 10 per second and answers the others with "Too Many Requests". This also protects your bill.
Q: What must you change before real users use it?
A: Add a login, and take the user ID from the checked token.
```
