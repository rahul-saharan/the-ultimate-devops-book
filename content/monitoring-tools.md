# Monitoring Tools: Which One, and How to Start

Prometheus, Datadog, CloudWatch, New Relic, Sentry, Uptime Kuma: there are more than 100 tools. This chapter shows the ones you meet in jobs, what they cost, and the first steps with each. At the end you know which one to take.

## Four different jobs

Most confusion comes from comparing things that do different jobs:

```arch
title: Four questions, four kinds of tools
size: 6.3x2.7
node: up "Uptime|Is it online?" 0,0.5 globe:green
node: err "Errors|Which line is broken?" 1.7,0.5 bug:red
node: obs "Everything|metrics, logs, traces" 3.4,0.5 chart:blue
node: call "On call|Who gets up?" 5.1,0.5 mobile:orange
edge: up > err dashed
edge: err > obs dashed
edge: obs > call dashed
step: up | **Uptime** checks look from outside, like a customer. *Uptime Kuma, Better Stack, Route 53 health checks.*
step: err | **Error tracking** collects crashes, with the line of code and what the user did before. *Sentry.*
step: obs | **Observability** has all numbers, logs and traces. *Grafana, Datadog, New Relic, CloudWatch, Azure Monitor.*
step: call | **On call** knows who works tonight, and phones them. If they sleep, it phones the next one. *PagerDuty, incident.io, Grafana IRM.*
```

A small team needs the first two. They cost nothing, and you have them in 20 minutes.

## The big comparison

| Tool | Good for | Free part | Then |
|---|---|---|---|
| **Uptime Kuma** | Is it online? On your own server | Everything | $0 |
| **Sentry** | Errors in web and mobile apps | One person | from $29 a month |
| **Grafana Cloud** | All in one, open standards | 10,000 series, 50 GB logs, 50 GB traces, 14 days | $19 a month plus use |
| **New Relic** | All in one, simple price | 100 GB a month, one full user | $0.40 a GB, plus users |
| **Datadog** | All in one, strongest in big companies | 14 days to try | from $15 for each server, plus logs, traces, numbers |
| **CloudWatch** | AWS, already there | 10 alarms, 5 GB logs | $0.50 a GB, $0.30 for each own number |
| **Azure Monitor** | Azure, already there | 5 GB logs | $2.30 a GB (Basic logs: $0.50) |
| **Google Cloud Observability** | Google Cloud, already there | 50 GB logs for each project | $0.50 a GB |
| **Prometheus, Grafana, Loki, Tempo** | Full control | Everything | Your servers and your time |

Prices: December 2026, for the United States.

## Which one should I take?

```mermaid
flowchart TB
    A{How many people build the app?} -->|One to five| B["Uptime Kuma or Better Stack<br/>+ Sentry<br/>+ what your cloud has"]:::ok
    A -->|A team with Kubernetes| C{"Do you want to run<br/>the monitoring yourself?"}
    C -->|Yes| D["Prometheus, Grafana,<br/>Loki, Tempo"]:::ok
    C -->|No| E["Grafana Cloud<br/>or New Relic"]:::ok
    A -->|Many teams, budget is there| F["Datadog, Dynatrace,<br/>New Relic, Grafana Cloud"]:::ok
```

## Uptime Kuma: online in five minutes

It asks your page every minute, and sends you a message if it does not answer.

```yaml file=compose.yaml
services:
  kuma:
    image: louislam/uptime-kuma:2
    restart: unless-stopped
    ports: ["127.0.0.1:3002:3001"]
    volumes: ["kuma:/app/data"]

volumes:
  kuma:
```

```bash
docker compose up -d
```

Open `http://localhost:3002`, choose **SQLite**, and create your user.

```screen
cloud: plain
path: Uptime Kuma › Add New Monitor
title: A new check
select: Monitor Type = HTTP(s) - Keyword {1}
input: Friendly Name = Bookshop
input: URL = https://shop.example.com/books
input: Keyword = DevOps for Beginners {2}
input: Heartbeat Interval = 60 seconds
input: Retries = 2 {3}
check: *Certificate Expiry Notification {4}
bar: Notifications || Setup Notification {5} | !Save
---
1. **Type.** HTTP asks only for the code 200. *Keyword* also reads the page. It can check databases, ports, DNS and Docker containers too.
2. **Keyword.** A page can say 200 and still be empty. Look for a word that is only there if the database works.
3. **Retries.** One lost packet is no alarm. Two tries more, then a message.
4. **Certificate.** Tells you some weeks before your HTTPS certificate ends. This alone is worth the installation.
5. **Notification.** Telegram, Discord, Slack, email and about 90 others. Press **Test** before you save.
```

> [!warning] Never on the same server
> If the server dies, Uptime Kuma dies too, and it cannot tell you. Put it somewhere else: a small server at another company, or [at home](#/ch/home-cloud).

## Sentry: the line that is broken

An alarm says "500". Sentry says: *line 42 in `cart.js`, `price` is undefined, 214 users, since version v7, only in Safari*.

1. Make an account at `sentry.io`, and a project. Choose your language.
2. Two lines in your app. For Node.js:

```js
import * as Sentry from '@sentry/node';
Sentry.init({ dsn: process.env.SENTRY_DSN, release: process.env.VERSION });
```

3. Break something on purpose, and look at the page.

`release` is the most useful setting. Sentry then says **with which version** the error began. If you want to run it yourself: **GlitchTip** is a small free program that understands the same code.

## One app, many tools

This is the best part of [OpenTelemetry](#/ch/logs-traces). The demo of that chapter sends to a tool on your computer. If you change **two lines**, the same app sends to a cloud service. No new code:

| Tool | `OTEL_EXPORTER_OTLP_ENDPOINT` | `OTEL_EXPORTER_OTLP_HEADERS` |
|---|---|---|
| Your own collector | `http://collector:4318` | |
| Grafana Cloud | `https://otlp-gateway-prod-us-east-0.grafana.net/otlp` | `Authorization=Basic%20...` |
| New Relic | `https://otlp.nr-data.net` | `api-key=YOUR-KEY` |
| Datadog | Your Datadog Agent: `http://agent:4318` | |

Grafana Cloud shows you both lines ready to copy: *Connections > Add new connection > OpenTelemetry*. The address depends on your region.

> [!best] Ask this before you sign
> "Do you accept OpenTelemetry?" If yes, you can leave the tool in an afternoon. If you use its own library in 40 services, you stay for years, also when the price doubles.

## The tools of the big clouds

They are already there. For one cloud and a few services, they are enough.

### AWS: CloudWatch

You know it from [its own chapter](#/ch/cloudwatch). For containers, switch on **Container Insights**. For traces and a map of your services, switch on **Application Signals**.

### Azure: Azure Monitor and Application Insights

```bash
az monitor log-analytics workspace create \
  --resource-group shop --workspace-name shop-logs --retention-time 30
az monitor log-analytics workspace update \
  --resource-group shop --workspace-name shop-logs --quota 1
```

`--quota 1` is your seat belt: at most 1 GB each day. Then you ask questions with **KQL**, a nice language that reads from top to bottom:

```text
ContainerAppConsoleLogs_CL
| where TimeGenerated > ago(1h)
| where Log_s contains "error"
| summarize count() by bin(TimeGenerated, 5m)
```

**Application Insights** is the part for apps: requests, errors, a map of services.

### Google Cloud: Cloud Monitoring and Cloud Logging

Everything that your app prints is already there, without any setup:

```bash
gcloud logging read \
  'resource.type="cloud_run_revision" AND severity>=ERROR' \
  --limit=20 --freshness=1h
gcloud monitoring uptime create shop \
  --resource-type=uptime-url \
  --resource-labels=host=shop.example.com,project_id=my-project-id
```

Prometheus queries work here too, with **Managed Service for Prometheus**.

## Datadog and New Relic: what to know for the job

Big companies often have one of these two. The setup in Kubernetes is one Helm command, which the web page writes for you. Your work is then the same everywhere:

1. **Tags.** Three on everything: `env:prod`, `service:shop`, `version:v7`. With them, you can click from a number to a trace to a log.
2. **Dashboards and monitors** (that is what alarms are called there) as code. Both have a [Terraform](#/ch/terraform-clouds) provider.
3. **The bill.** This is the real skill. See below.

> [!cost] How a Datadog bill explodes
> Ten servers for $15 are $150 a month. That is what the web page says. Then:
>
> | Part | Example | Price a month |
> |---|---|---|
> | 10 servers, Infrastructure Pro | 10 × $15 | $150 |
> | Traces (APM) for them | 10 × $31 | $310 |
> | 200 GB of logs taken in | 200 × $0.10 | $20 |
> | Logs that you can search, 300 million lines for 15 days | 300 × $1.70 | $510 |
> | 5,000 own numbers | 50 × $5 | $250 |
> | **Together** | | **$1,240** |
>
> What helps: search only 10% of the logs and archive the rest in S3, never use a customer number as a tag, and set a daily limit from the first day.

## On call: who gets up?

A phone rings only for one person. This needs rules:

- **One week each**, then the next one. Never the same person every week.
- **If nobody answers in 5 minutes**, the next person is called.
- **Every alarm has a page** that says what to do first.
- **After a bad night, sleep.** And repair the reason, so that it does not ring again.

Free for small teams: *Grafana Cloud IRM* (three users). In companies: *PagerDuty*, *incident.io*, *Jira Service Management*. More in [Incidents](#/ch/incidents).

> [!exercise] Do it today
> Put Uptime Kuma or a free service in front of any page that you own. Set a keyword, connect Telegram, and then switch your page off for three minutes. Did your phone ring? Now you have a better alarm than many companies.
>
> **What usually happens:** The message comes after one to three minutes, because the tool checks once a minute and tries again before it calls you. Without a keyword, some broken pages count as "up", because an error page can also answer with 200. And one important point: the tool must not run on the same server as your page. A dead server cannot call you.

## Summary

- Four jobs: uptime, errors, everything, on call. First decide which job you need.
- Small team: Uptime Kuma, Sentry, and what your cloud already has. That is $0.
- The uptime check must run somewhere else than the app.
- OpenTelemetry keeps you free. You change the tool with two lines.
- Logs and own numbers make the bill big, not servers. Set a limit on the first day.

```quiz
Q: Your page says 200, but it is empty. Which check finds this?
A: A keyword check. It reads the page and looks for a word that is only there when the database works.
Q: Why should you ask "do you accept OpenTelemetry" before you buy a tool?
A: Then your code does not depend on the tool. You can leave by changing the address and the key.
Q: What makes a monitoring bill explode?
A: Mostly logs that can be searched, and own numbers with many different tags. Not the number of servers.
```
