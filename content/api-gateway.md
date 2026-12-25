# API Gateway: A Door for Your Code

Your Lambda function has no web address. **API Gateway** gives it one, and checks each visitor at the door.

> [!jargon] API
> An **API** is a way for programs to talk to each other. A phone app asks `GET /orders/42`, and the API sends back the order.

## What the door can do

- Give a public HTTPS address
- Send each path to the right function: `/orders` here, `/users` there
- Check the login token
- Slow down people who ask too often (**throttling**)
- Use your own domain name

```arch
title: One door, many functions
size: 6.2x2.9
node: p "Phone app" 0,0.75 mobile:blue
node: g "API Gateway|the door" 1.7,0.75 apigateway
node: a "Function: list" 3.7,0 lambda
node: b "Function: create" 3.7,1.55 lambda
node: d "DynamoDB" 5.2,0.75 dynamodb
edge: p > g
edge: g > a "GET /notes" tl
edge: g > b "POST /notes" bl
edge: a > d rt
edge: b > d rb
step: p > g | The app knows only one address.
step: g > a | `GET /notes` goes to the function that reads.
step: g > b | `POST /notes` goes to the function that writes. The door also checks the login and the speed limit.
step: a > d | The functions work with the table.
```

## Four doors to choose from

| Door | Price per million requests | Use it when |
|---|---|---|
| **HTTP API** | $1.00 | Almost always. Simple, fast and cheap. |
| **REST API** | $3.50 | You need extra features: API keys with usage plans, built-in cache, request checking |
| **WebSocket API** | $1.00 per million messages, plus connection minutes | Chat, live scores |
| **Lambda function URL** | Free (you pay only Lambda) | One function, simple needs |

> [!cost] The first money decision
> Many tutorials use a REST API by habit. An HTTP API does the same for most projects and costs **71% less**.

## Hands-on: an HTTP API in one command

```bash
aws apigatewayv2 create-api \
  --name hello-api \
  --protocol-type HTTP \
  --target arn:aws:lambda:us-east-1:111122223333:function:hello

aws lambda add-permission \
  --function-name hello \
  --statement-id allow-api \
  --action lambda:InvokeFunction \
  --principal apigateway.amazonaws.com \
  --source-arn "arn:aws:execute-api:us-east-1:111122223333:abc123/*"
```

Replace `abc123` with the `ApiId` from the first answer. The first command also returns `ApiEndpoint`. Open it in your browser.

### The same in the console

```screen
path: API Gateway > APIs > notes-api
title: An HTTP API
menu: Routes | Authorization | Integrations | CORS {1} | *Stages | Metrics | Logging
bar: Stages || Create | Deploy {2}
panel: $default {3}
info: Invoke URL = https://a1b2c3.execute-api.us-east-1.amazonaws.com {4}
toggle: *Automatic deployment {5}
panel: Default route throttling
input: Burst limit = 20 {6}
input: Rate limit = 10
panel: Routes
table: Method and path | Integration | Authorization
row: GET /notes | Lambda: notes | None {7}
row: POST /notes | Lambda: notes | JWT
---
1. **CORS.** Which websites may call your API from the browser.
2. **Deploy.** Needed only if automatic deployment is off.
3. **Stage.** A version of the API with its own address. `$default` has no extra word in the address.
4. **Invoke URL.** The address of your API. Copy it, and add the path: `/notes`.
5. **Automatic deployment.** Every change is online at once. Good for learning. For production, use a pipeline.
6. [+] **Throttling.** The maximum number of requests for each second. This protects your bill. Without your own value, the limit is that of the whole account: 10,000.
7. [!] **None.** Everybody in the world can call this route.
```

## What your function receives

```python file=api_function.py
import json

def lambda_handler(event, context):
    method = event["requestContext"]["http"]["method"]   # GET, POST ...
    path = event["rawPath"]                              # /notes
    query = event.get("queryStringParameters") or {}     # ?limit=5
    body = json.loads(event["body"]) if event.get("body") else {}

    return {
        "statusCode": 200,
        "headers": {"Content-Type": "application/json"},
        "body": json.dumps({"method": method, "path": path,
                            "query": query, "body": body}),
    }
```

> [!mistake] `{"message": "Internal Server Error"}`
> Your function failed, or its answer has the wrong shape. `body` must be **text**, so use `json.dumps`. The real error is in CloudWatch Logs.

## CORS: when the browser blocks you

Your website is on `https://my-shop.com` and the API is on another address. Browsers block this unless the API says it is fine. That permission is called **CORS**.

```bash
aws apigatewayv2 update-api --api-id abc123 \
  --cors-configuration AllowOrigins=https://my-shop.com,AllowMethods=GET,POST,AllowHeaders=content-type,authorization
```

Do not use `*` for `AllowOrigins` if your API uses logins.

## Protect it

**Login check.** Add a JWT authorizer with [Cognito](#/ch/cognito) or another login service. Requests without a good token never reach your function, so you do not pay Lambda for them.

**Speed limit.** Limit how many requests per second are allowed:

```bash
aws apigatewayv2 update-stage --api-id abc123 --stage-name '$default' \
  --default-route-settings ThrottlingRateLimit=20,ThrottlingBurstLimit=40
```

> [!warning] A public API without limits is an open wallet
> Someone can call it millions of times. A limit of 20 requests per second allows at most about 52 million requests a month, which is about $52 for the API. Without a limit there is no such ceiling. Choose a number that fits your app.

## Clean up

```bash
aws apigatewayv2 delete-api --api-id abc123
```

> [!exercise] Read the error
> Your page calls the API. What is the problem?
>
> 1. The browser says "blocked by CORS policy", but `curl` works.
> 2. **403** with `Missing Authentication Token` on a REST API
> 3. **429**
> 4. **500**, and in the log of the function: `KeyError: 'body'`
> 5. **503** or **504** after 30 seconds
>
> **Answers:** 1. The API must say which website may call it. Set the exact address, without `/` at the end. `curl` does not check this rule. 2. Usually it is not the login but a wrong path or method. 3. Too many requests. Your limit works. Is it a robot, or is the limit too small? 4. Your code expects a body, but the request (maybe a GET) has none. 5. The function needs longer than the door waits. Put the work into a queue, and answer at once with "accepted".

## Summary

- API Gateway gives your code a safe web address.
- Choose the HTTP API first. It is much cheaper than REST.
- For one simple function, a function URL is free.
- Always set throttling.

```quiz
Q: Which API type should most new projects choose?
A: HTTP API. It is simpler and costs $1.00 per million, not $3.50.
Q: Your browser shows a CORS error. What does it mean?
A: The API has not said that your website address may call it. Add the address to the CORS settings.
Q: Why should the login check happen in API Gateway?
A: Bad requests stop at the door. Your function does not run, so it is safer and cheaper.
```
