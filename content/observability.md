# Observability: See Inside Your System

You cannot look into a cloud server and hear a strange noise. You need instruments, like a pilot. **Monitoring** tells you **that** something is wrong. **Observability** helps you find out **why**, also for problems that you never had before.

[CloudWatch](#/ch/cloudwatch) showed you the AWS tool. This chapter shows the ideas behind all such tools.

## Three kinds of signals

```arch
title: One slow order, three signals
size: 6x2.7
node: u "Rina|orders shoes" 0,0.75 user:blue
node: a "Shop API" 1.6,0.75 container
node: m "Metric|p95 = 2.4 s" 3.3,0 chart:orange
node: t "Trace|which step?" 4.85,0.75 network:purple
node: l "Log|the exact error" 3.3,1.55 file:teal
edge: u > a
edge: a > m
edge: a > l
edge: m > t "2. where?" rl
edge: t > l "3. why?" br
step: a > m | **1. Metric.** An alarm rings: the checkout is slow. Metrics are numbers over time. They are cheap, and good for alarms.
step: m > t | **2. Trace.** You open one slow request. It shows every step: API 40 ms, database 2.3 s. Now you know **where**.
step: t > l | **3. Log.** The log of this request says: `lock timeout on table orders`. Now you know **why**.
```

| | Metrics | Logs | Traces |
|---|---|---|---|
| **What** | Numbers over time | Text, one line for each event | The way of one request through all services |
| **Question** | Is something wrong? | What exactly happened? | Where is the time lost? |
| **Price** | Low | High if you write much | Medium. Often only 5% are kept. |
| **AWS** | CloudWatch metrics | CloudWatch Logs | X-Ray, Application Signals |
| **Open source** | Prometheus | Loki, OpenSearch | Tempo, Jaeger |

## One ID connects everything

The secret is a **trace ID**. It is created at the door and goes with the request to every service and into every log line:

```json
{"time":"2026-12-22T10:15:02Z","level":"error","msg":"payment failed",
 "trace_id":"4bf92f3577b34da6a3ce929d0e0e4736","order":"o-1001","ms":2310}
```

Now you search for one ID and get the whole story, from five services. Without it, you search in five logs, and compare times.

> [!tip] Good logs
> - One line is one JSON object.
> - Write **what** happened and to **which** order or user ID.
> - No passwords, no card numbers, no full addresses.
> - Use levels: `error` = a person should look. `warn` = strange, but okay. `info` = normal important things. `debug` = off in production.

## What should I measure?

Do not measure everything. Three short lists help.

### For something that users call: the four golden signals

These come from Google's SRE book:

| Signal | Question | Example |
|---|---|---|
| **Latency** | How long does it take? | p95 of `/checkout` |
| **Traffic** | How many requests? | Requests for each second |
| **Errors** | How many fail? | Percent of 5xx answers |
| **Saturation** | How full is it? | Memory, disk, database connections, queue |

People also say **RED**: Rate, Errors, Duration. It is the same without the last line.

### For a thing with a limit: USE

For a disk, a CPU or a connection pool, ask: **U**tilization (how busy?), **S**aturation (is work waiting?), **E**rrors.

### For the business

Orders for each minute. Logins. Payments. If orders fall to zero on a normal Monday, something is wrong, even when all servers are green. This is often the **best alarm of all**.

## Averages lie

Nine requests take 100 ms. One takes 10 seconds. The average is about 1.1 seconds, and **nobody** had this experience. Use percentiles:

- **p50** (the middle): half of the users are faster than this
- **p95**: 95 of 100 are faster
- **p99**: 99 of 100 are faster. Your best customers, with a lot of data, are often in the last one.

## OpenTelemetry: one standard for all

**OpenTelemetry** (short **OTel**) is a free standard and a set of libraries. Your app speaks OTel, and you choose later where the data goes: AWS, Grafana, Datadog. If you change the tool, you do not change the code.

```arch
title: OpenTelemetry in the middle
size: 5.8x2.7
node: a "Your app|OTel library" 0,0.75 code:blue
node: c "Collector|collect, filter, send" 2,0.75 gear:purple
node: x "X-Ray, CloudWatch" 4.4,0 cloudwatch
node: g "Prometheus, Tempo" 4.4,1.5 grafana
edge: a > c "OTLP"
edge: c > x
edge: c > g
step: a > c | The app sends all signals in one format, called **OTLP**.
step: c > x | The collector can send them to AWS.
step: c > g | Or to your own tools. Or to both. The app does not know.
```

For many languages you do not change the code at all:

```bash
pip install opentelemetry-distro opentelemetry-exporter-otlp
opentelemetry-bootstrap -a install
OTEL_SERVICE_NAME=shop-api \
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 \
OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf \
opentelemetry-instrument python app.py
```

This adds traces for web frameworks, database calls and HTTP calls.

## Alarms that people trust

> [!key] Wake up a person only when users have a problem **and** a person can do something now

| Bad alarm | Why | Better |
|---|---|---|
| CPU over 80% | Perhaps everything is fine | Checkout slower than 1 second for 5 minutes |
| One error in the log | One error is normal | More than 2% errors for 5 minutes |
| Disk is 100% full | Too late | Disk will be full **in 24 hours** |
| 40 alarms for one broken database | Nobody reads 40 | One alarm on what the user feels |
| A mail to a list of 30 people | Everybody thinks that another person looks | One person who is on call |

Two levels are enough: **page** (wake me up) and **ticket** (tomorrow).

Every alarm must have three things: what is wrong, how bad it is for users, and a link to a **runbook** (what to do).

> [!mistake] Alarm fatigue
> If the phone rings ten times each night and nine are nothing, people stop to look at the tenth. Delete alarms that nobody acts on. This makes your system **safer**.

## A dashboard that helps

At three in the morning, nobody wants 60 charts. From top to bottom:

1. **Do users have a problem?** Traffic, errors, latency, orders for each minute.
2. **Which service?** The same signals for each service.
3. **Which part?** CPU, memory, connections, queue.

Draw a line in the charts when a deploy happened. Most problems start with a change.

## Which tools do companies use?

| Way | Tools | Good when |
|---|---|---|
| **AWS only** | CloudWatch, X-Ray, Application Signals | Small team, everything on AWS |
| **Open source** | [Prometheus and Grafana](#/ch/prometheus-grafana), Loki, Tempo | Kubernetes, several clouds, you have time to run it |
| **Bought** | Datadog, New Relic, Dynatrace, Grafana Cloud | You want everything ready, and you have money |

> [!cost] Observability can cost more than the app
> The big prices are for logs, and for metrics with many labels. Set a retention, write less at `info`, keep 5% of the good traces and **all** traces with errors.

> [!exercise] Your own four signals
> Take any app that you know. Write down: one number for latency, traffic, errors and saturation, and one number for the business. For each, write from which value you would wake up a person. Most people find that only two of the five need that.
>
> **Example, an online shop:** Latency: 95% of the pages under 500 ms. Traffic: 40 requests a second. Errors: 0.1%. Saturation: the database uses 60% of its connections. Business: 12 orders a minute. **Wake somebody:** errors over 5% for 5 minutes, and no orders for 10 minutes. All other values can wait until the morning.

## Summary

- Metrics say **that**, traces say **where**, logs say **why**. One trace ID connects them.
- Measure latency, traffic, errors, saturation, and one number of the business.
- p95 and p99 show what the average hides.
- OpenTelemetry keeps you free to change tools.
- Page a person only for a real problem of users.

```quiz
Q: What are the four golden signals?
A: Latency, traffic, errors and saturation.
Q: An alarm rings every night, and nobody does anything. What should you do?
A: Delete it, or change it so that it rings only for real problems.
Q: Why is the average response time not enough?
A: It hides the slow requests. Use p95 and p99.
Q: What is the job of a trace ID?
A: It connects the logs and steps of one request over all services.
```
