# Logs and Traces: Follow One Request

A customer writes: "I paid, but I got an error." You have six services and two million log lines from today. Where do you look?

In this chapter you build a small shop with two services, and you find the reason in **three clicks**. You need only Docker.

## Three kinds of data

```arch
title: Which question does each one answer?
size: 6.2x2.6
node: m "Metrics|Is something wrong?" 0.4,0.6 chart:blue
node: t "Traces|Where is it?" 2.6,0.6 network:orange
node: l "Logs|Why did it happen?" 4.8,0.6 file:green
edge: m > t "click"
edge: t > l "click"
step: m > t | **Metrics** are numbers over time. The alarm says: 3% of all orders fail.
step: t > l | **Traces** show the way of one request through all services. You see: the time is lost in `pay`.
step: l | **Logs** are sentences from the program. They tell you: "the bank said no: card expired".
```

Each one alone is weak. The trick is the **click** between them. For this, all three need the same number: the **trace ID**.

## What is a trace?

When a request arrives, it gets a number. Every service that helps gets the same number, and writes down when it started and when it ended. Each of these pieces is called a **span**:

```text
trace 204d14cb...                                    1503 ms
├─ shop   GET /buy          ████████████████████████ 1503 ms
│  └─ shop   GET pay        ███████████████████████  1502 ms
│     └─ pay    GET /pay    ███████████████████████  1501 ms
│        └─ pay ask the bank ██████████████████████  1499 ms   ← here
```

You see at once: the shop is not slow. The bank is slow.

How does the number get from one service to the next? As a line in the request, a **header**:

```text
traceparent: 00-204d14cbde89ebd50a82d3e8968c9e85-8f3cfbf32201befc-01
```

## One standard for all: OpenTelemetry

In the past, every company had its own way to measure. If you changed the tool, you had to change your code. **OpenTelemetry** (short: OTel) is now the common language. All tools understand it.

```arch
title: Measure once, send it anywhere
size: 6.3x3.3
node: app "Your apps|OTel inside" 0,1.1 container:orange
node: col "Collector|sorts and sends" 1.7,1.1 gear:orange
node: pr "Prometheus|metrics" 3.5,0 prometheus
node: te "Tempo|traces" 3.5,1.1 network:orange
node: lo "Loki|logs" 3.5,2.2 file:green
node: gr "Grafana|you look here" 5.2,1.1 grafana
edge: app > col "OTLP"
edge: col > pr rl
edge: col > te
edge: col > lo rl
edge: gr > pr lr
edge: gr > te
edge: gr > lo lr
```

**OTLP** is the name of the way the data travels. Port **4317** or **4318**. Remember these two numbers, you will see them everywhere.

## Build it

One image has everything: Grafana, Prometheus, Loki, Tempo and the collector. It is made for learning and testing, not for production.

Make a folder `trace-demo` with six files:

```yaml file=compose.yaml
x-app: &app
  build: .
  environment: &env
    NODE_OPTIONS: --require @opentelemetry/auto-instrumentations-node/register
    OTEL_EXPORTER_OTLP_ENDPOINT: http://lgtm:4318
    OTEL_LOGS_EXPORTER: otlp
    OTEL_METRICS_EXPORTER: otlp
    OTEL_NODE_DISABLED_INSTRUMENTATIONS: fs,dns,net
  depends_on:
    lgtm: { condition: service_healthy }

services:
  lgtm:
    image: grafana/otel-lgtm:0.44.0
    ports: ["127.0.0.1:3001:3000"]

  shop:
    <<: *app
    command: node shop.js
    environment: { <<: *env, OTEL_SERVICE_NAME: shop, PAY_URL: "http://pay:8080" }
    ports: ["127.0.0.1:8085:8080"]

  pay:
    <<: *app
    command: node pay.js
    environment: { <<: *env, OTEL_SERVICE_NAME: pay }
```

```js file=shop.js
const { createServer } = require('node:http');
const pino = require('pino');

const log = pino();

createServer(async (req, res) => {
  const book = new URL(req.url, 'http://x').searchParams.get('book') ?? '1';
  log.info({ book }, 'new order');
  const answer = await fetch(`${process.env.PAY_URL}/pay?book=${book}`);
  if (!answer.ok) {
    log.error({ book, status: answer.status }, 'payment failed');
    res.writeHead(502).end('Sorry, please try again\n');
    return;
  }
  log.info({ book }, 'order is paid');
  res.end('Thank you\n');
}).listen(8080);
```

```js file=pay.js
const { createServer } = require('node:http');
const { trace } = require('@opentelemetry/api');
const pino = require('pino');

const log = pino();
const tracer = trace.getTracer('pay');
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

createServer(async (req, res) => {
  const book = new URL(req.url, 'http://x').searchParams.get('book');

  // our own step, with its own name in the picture
  await tracer.startActiveSpan('ask the bank', async (span) => {
    span.setAttribute('book', book);
    await wait(book === '7' ? 1500 : 40);
    span.end();
  });

  if (book === '9') {
    log.error({ book }, 'the bank said no: card expired');
    res.writeHead(500).end();
    return;
  }
  res.end('paid\n');
}).listen(8080);
```

```json file=package.json
{
  "name": "trace-demo",
  "private": true,
  "dependencies": {
    "@opentelemetry/api": "^1.9.0",
    "@opentelemetry/auto-instrumentations-node": "^0.80.0",
    "pino": "^10.0.0"
  }
}
```

```docker file=Dockerfile
FROM node:24-slim
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY *.js ./
USER node
```

```text file=.dockerignore
node_modules
```

Look for OpenTelemetry in `shop.js`. **There is nothing.** The line `NODE_OPTIONS: --require ...` in `compose.yaml` puts it in from outside. It measures each request, each call to another service, and each question to a database, by itself. This is called **automatic instrumentation**. It exists for Node.js, Python, Java, .NET, Go, PHP and Ruby.

Only in `pay.js` there is one step of our own: `ask the bank`. A library cannot know what is important in *your* program.

```bash
docker compose up -d --build
```

Wait until all three run. Then buy some books:

```bash
curl "localhost:8085/buy?book=1"
curl "localhost:8085/buy?book=7"
curl "localhost:8085/buy?book=9"
```

```output
Thank you
Thank you
Sorry, please try again
```

Number 7 was slow. Number 9 went wrong. Let us find out why, without looking into the code.

## Find the slow one

Open `http://localhost:3001`, then **Explore**, and choose **Tempo** at the top:

```screen
cloud: plain
path: Grafana › Explore › Tempo
title: Search for traces
menu: Dashboards | *Explore | Drilldown | Alerting
bar: Tempo {1} || Go queryless {2} | Last 30 minutes {3} | !Run query
tabs: *Search | TraceQL | Trace ID | Service Graph {4}
input: Service Name = shop
select: Status = error {5}
input: Duration = > 1s {6}
table: Trace ID | Service | Name | Duration
row: 204d14cbde89... {7} | shop | GET | 1.50 s
row: f1c5e3650b73... | shop | GET | 45 ms
---
1. **The source.** Switch here between Tempo (traces), Loki (logs) and Prometheus (metrics).
2. **Go queryless.** Click instead of writing. The same is in the menu under *Drilldown*. Good for the first days.
3. **The time.** Nine of ten times when "there is no data", the time here is wrong.
4. **Service Graph.** Draws which service calls which. Nobody must keep a drawing up to date.
5. **Status.** Show only requests that failed.
6. **Duration.** Show only slow ones.
7. **The number is a link.** Click it, and you see all spans as bars.
```

Behind the buttons is a small language, **TraceQL**. You can also write it yourself, in the tab *TraceQL*:

| You write | You find |
|---|---|
| `{duration > 1s}` | Everything slower than one second |
| `{status = error}` | Everything that failed |
| `{resource.service.name = "shop" && kind = server}` | All requests that came into the shop |
| `{name = "ask the bank" && duration > 1s}` | Only if **the bank** was slow |

Try the last one. Exactly one trace is left: the order of book 7. In a real shop you now call the bank, and not your own developer.

## Find the wrong one

Search for `{status = error}`, and click on the result:

```screen
cloud: plain
path: Grafana › Explore › Tempo › Trace
title: One trace
bar: shop GET 502 || Related logs {1}
alert: bad Error: 500 in pay. 41.86 ms, 93% of the trace. Go to span {2}
info: Trace ID = f1c5e3650b73904735bfaf9eb4fc1314 {3}
info: Services = 2, spans 4
table: Span | Service | Time
row: (bad) GET /buy | shop | 45 ms
row: (bad) GET pay | shop | 43 ms
row: (bad) GET /pay | pay | 42 ms
row: ask the bank | pay | 40 ms
---
1. **Related logs.** All log lines with this trace ID, from **all** services. This is the click that saves you an hour.
2. **Go to span.** Grafana already guessed where the mistake is: in `pay`, not in `shop`.
3. **The trace ID.** Copy it into the ticket. Everybody can find this one request again.
```

Click **Related logs**, or go to **Loki** and write:

```text
{service_name=~"shop|pay"} | detected_level="error"
```

```output
ERROR  payment failed                  book=9 status=500
ERROR  the bank said no: card expired  book=9
```

**Here is the reason.** Three clicks, no code, no guessing. And look at the log line itself:

```bash
docker compose logs pay --no-log-prefix | grep card
```

```output
{"level":50,"trace_id":"f1c5e3650b73904735bfaf9eb4fc1314","book":"9","msg":"the bank said no: card expired"}
```

The trace ID came in by itself. That is the glue.

## Loki in five minutes

**Loki** stores logs cheaply. It does not make an index of every word, only of a few **labels** like the name of the service. So you first choose a label, then you search:

| You write | Meaning |
|---|---|
| `{service_name="shop"}` | All lines of the shop |
| `{service_name="shop"} \|= "failed"` | Lines with the word "failed" |
| `{service_name="shop"} != "health"` | Without the health checks |
| `{service_name="shop"} \| json \| status >= 500` | Reads JSON, and looks at one field |
| `sum by (service_name) (rate({service_name=~".+"} \| detected_level="error" [5m]))` | Errors for each second. You can draw this, and set an alarm on it. |

> [!mistake] A label for each customer
> `customer_id` as a **label** makes a new small file for each customer, and Loki gets slow and expensive. Labels are for things with few values: service, environment, region. Everything else belongs into the line itself, and you find it with `| json`.

## Good logs

```text
bad:   Error!!
bad:   Could not process order for anna@example.com, card 4111 1111 1111 1111
good:  {"level":"error","msg":"payment failed","order":"o-1001","reason":"card_expired","ms":42}
```

- **JSON**, one line for each event. Machines can read it.
- **What** happened, **to which thing**, **why**, and how long it took.
- **No passwords, no cards, no email addresses.** Logs live long, and many people can read them.
- `info` for things that should happen, `error` only if a person must do something. If you have 5,000 errors a day and nobody looks, they are not errors.

## Python, Java and others

Only the start command is different. The environment variables are the same everywhere:

| Language | What you do |
|---|---|
| Node.js | `node --require @opentelemetry/auto-instrumentations-node/register app.js` |
| Python | `pip install opentelemetry-distro opentelemetry-exporter-otlp`, `opentelemetry-bootstrap -a install`, then `opentelemetry-instrument python app.py` |
| Java | `java -javaagent:opentelemetry-javaagent.jar -jar app.jar` |
| Kubernetes | The OpenTelemetry Operator puts it into your Pods, with one annotation |

```text
OTEL_SERVICE_NAME=shop
OTEL_EXPORTER_OTLP_ENDPOINT=http://collector:4318
```

> [!mistake] Node.js with "import"
> My first try used modern modules (`import ... from`). The services ran, but the logs had no trace ID, and the spans of the two services did not fit together. The automatic way needs classic modules (`require`), or one more option: `--experimental-loader=@opentelemetry/instrumentation/hook.mjs`. If something is missing in your traces, look here first.

## In production

```arch
title: How companies build it
size: 6.3x3.2
node: a "Apps|on many servers" 0.15,1 container:orange
node: c1 "Collector|on each server" 1.7,1 gear:orange
node: c2 "Collector|keeps 10%" 3.4,1 gear:purple
node: s3 "Bucket|months, cheap" 5.2,0 s3
node: b "Loki, Tempo|or a paid tool" 5.2,2 db:green
edge: a > c1
edge: c1 > c2
edge: c2 > s3
edge: c2 > b
```

- The app sends to a **collector near it**, and not to the tool. If you change the tool, you change one file.
- The collector can **delete** what must not go out, for example email addresses.
- **Sampling**: keep all requests with errors, all slow ones, and 10% of the normal ones. Nobody needs a million pictures of "everything is fine".

> [!cost] Logs are the most expensive part of monitoring
> 100 GB of logs each month, only for taking them in:
>
> | Tool | Price |
> |---|---|
> | CloudWatch Logs | about $48, after 5 GB free |
> | Azure Monitor (Analytics) | about $220, after 5 GB free |
> | Google Cloud Logging | $25, after 50 GB free for each project |
> | Grafana Cloud | about $47: $19 base price, and 50 GB over the free part |
> | Loki on your own server, files in S3 | about $3 for storage, plus the server and your time |
>
> Three things help more than a cheaper tool: no `debug` in production, no health checks in the logs, and delete after 14 or 30 days.

## Clean up

```bash
docker compose down -v
```

> [!exercise] Try it yourself
> 1. Buy book 7 ten times in a row. Then find in Grafana: how long do 95% of all requests take?
> 2. Add a third service `mail` that `shop` calls after the payment. What must you do so that it appears in the trace?
> 3. In `pay.js`, write the book number into the span also when the bank says no: `span.setStatus(...)`. Look at the picture again.
>
> **Answers:** 1. *Drilldown > Traces* shows it without a query. 2. Nothing in the code. The same `NODE_OPTIONS` and an own `OTEL_SERVICE_NAME`. 3. Then the bar "ask the bank" itself gets red, and not only the one above it.

## Summary

- Metrics say *that*, traces say *where*, logs say *why*.
- The trace ID connects them. It travels in a header from service to service.
- OpenTelemetry measures by itself. You add only the steps that are important for your business.
- Loki: first a label, then search. Few labels.
- Keep everything that is slow or wrong, and only a part of the rest.

```quiz
Q: A request is slow. Which kind of data do you open first?
A: A trace. It shows in which service the time is lost. Then you read the logs of exactly this request.
Q: Why should the customer number not be a label in Loki?
A: Each value of a label makes its own files. With 100,000 customers, Loki gets slow and expensive. Put it into the line.
Q: What do you gain if your app speaks OpenTelemetry?
A: You can change the tool behind it without changing the code. Almost all tools understand it.
```
