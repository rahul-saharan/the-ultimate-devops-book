# Prometheus and Grafana

**Prometheus** collects numbers. **Grafana** draws them. Both are free, and most companies with Kubernetes use them. In this chapter you learn how they think. In the project [Build a monitoring system](#/ch/project-monitoring) you run them on your laptop.

## How it works

```arch
title: Prometheus asks every 15 seconds
size: 6.2x3
node: app "Your app|/metrics" 0,0 container:blue
node: ne "node_exporter|server numbers" 0,1.7 server:teal
node: p "Prometheus|collects, stores" 2.2,0.85 prometheus
node: g "Grafana|charts" 4.6,0 grafana
node: am "Alertmanager|groups, sends" 4.6,1.7 bell:red
edge: p > app "asks" lr
edge: p > ne lr
edge: g > p "PromQL" lt
edge: p > am "alert"
step: p > app | Your app has a page `/metrics` with numbers. Prometheus **visits it** every 15 seconds. This is called a **scrape**.
step: p > ne | For things that do not know Prometheus, there is an **exporter**: a small helper that translates. `node_exporter` does it for Linux servers.
step: g > p | Grafana asks Prometheus with the language **PromQL**, and draws charts.
step: p > am | When a rule is true, Prometheus tells the **Alertmanager**. It puts 40 alarms into one message, and sends it to the right team.
```

Prometheus **pulls**. Your app does not need to know who is watching. And if an app does not answer, Prometheus knows at once that it is down (`up = 0`).

## What an app shows

```text
# HELP http_requests_total Number of requests
# TYPE http_requests_total counter
http_requests_total{route="/checkout",method="POST",status="200"} 10482
http_requests_total{route="/checkout",method="POST",status="500"} 31
```

A **name**, **labels** in `{ }`, and a **value**. Each different set of labels is its own **time series**.

> [!mistake] Labels with too many values
> A label `user_id` with 100,000 users makes 100,000 time series, and Prometheus runs out of memory. Labels are for things with **few** values: route, status, Region. IDs belong in logs.

## Four kinds of metrics

| Kind | What it does | Example |
|---|---|---|
| **Counter** | Only goes up | Requests, errors |
| **Gauge** | Up and down | Memory, queue length |
| **Histogram** | Counts how many are in each range | Response times |
| **Summary** | Percentiles from one app copy | Seldom used today |

## Add metrics to your app

```javascript file=server.js
const http = require("node:http");
const client = require("prom-client");

client.collectDefaultMetrics();

const duration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "How long requests take",
  labelNames: ["route", "method", "status"],
  buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
});

http
  .createServer(async (req, res) => {
    const { pathname } = new URL(req.url, "http://localhost");
    if (pathname === "/metrics") {
      res.setHeader("Content-Type", client.register.contentType);
      return res.end(await client.register.metrics());
    }
    const stop = duration.startTimer();
    const known = pathname === "/";
    res.statusCode = known ? 200 : 404;
    res.end(known ? "Hello\n" : "Not found\n");
    stop({ route: known ? "/" : "other", method: req.method, status: res.statusCode });
  })
  .listen(8080);
```

One histogram gives you three signals: how many requests, how many errors, how long.

> [!warning] Do not show /metrics to the internet
> It tells strangers a lot about your system. Let only Prometheus reach it, for example with a different port, or a rule in the load balancer.

## PromQL: five questions you will always ask

```text
# 1. Requests for each second, for each route
sum by (route) (rate(http_request_duration_seconds_count[5m]))

# 2. Percent of errors
100 * sum(rate(http_request_duration_seconds_count{status=~"5.."}[5m]))
    / sum(rate(http_request_duration_seconds_count[5m]))

# 3. p95: 95 of 100 requests are faster than this
histogram_quantile(0.95,
  sum by (le, route) (rate(http_request_duration_seconds_bucket[5m])))

# 4. Is everything there?
up == 0

# 5. Will the disk be full in 24 hours?
predict_linear(node_filesystem_avail_bytes{mountpoint="/"}[6h], 24 * 3600) < 0
```

Read number 1 from the inside:

| Part | Meaning |
|---|---|
| `http_..._count` | A counter. It is at 10,482 now. That number alone tells you nothing. |
| `[5m]` | Take the values of the last 5 minutes |
| `rate(...)` | How much did it grow each second? |
| `sum by (route)` | Add all copies of the app, but keep the routes separate |

> [!key] First rate, then sum
> A counter starts again at zero when a container restarts. `rate` understands this. If you `sum` first, the restart of one container looks like a crash of the numbers. Always: `sum(rate(...))`.

## Alert rules

```yaml file=rules.yml
groups:
  - name: shop
    rules:
      - alert: TooManyErrors
        expr: |
          sum(rate(http_request_duration_seconds_count{status=~"5.."}[5m]))
            / sum(rate(http_request_duration_seconds_count[5m])) > 0.02
        for: 5m
        labels:
          severity: page
        annotations:
          summary: "{{ $value | humanizePercentage }} of the requests fail"
          runbook: https://wiki.example.com/runbooks/too-many-errors

      - alert: DiskFullTomorrow
        expr: predict_linear(node_filesystem_avail_bytes{mountpoint="/"}[6h], 86400) < 0
        for: 1h
        labels:
          severity: ticket
        annotations:
          summary: "The disk of {{ $labels.instance }} will be full in one day"
```

`for: 5m` means: it must be true for 5 minutes. A short bump does not wake you up.

Check the file before you use it: `promtool check rules rules.yml`.

## Find your way in Grafana

```screen
cloud: plain
path: Home > Dashboards > Shop > Edit panel
title: Make a chart
menu: Dashboards | *Explore {1} | Alerting {2} | Connections {3}
bar: Requests for each second || Discard | !Save dashboard {4}
select: Time range = Last 1 hour {5}
select: Refresh = 10s
bars: 32,35,33,38,42,40,45,47,44,52,58,55 | Requests per second
panel: Query
select: Data source = Prometheus {6}
area: PromQL = sum by (route) (rate(http_request_duration_seconds_count[5m])) {7}
input: Legend = {{route}} {8}
side: Panel options
select: Visualization = Time series {9}
input: Title = Requests for each second
select: Unit = requests/sec (rps) {10}
end:
---
1. **Explore.** A place to try queries without a dashboard. Start here when you look for a problem.
2. **Alerting.** Grafana can also send alarms by itself.
3. **Connections.** Here you add data sources: Prometheus, CloudWatch, Loki, PostgreSQL and many more.
4. [!] **Save.** Your changes are lost if you leave without saving.
5. **Time range.** When a chart is empty, look here first.
6. **Data source.** Where the numbers come from.
7. **Query.** The PromQL question.
8. **Legend.** Shows only the route, not all the labels.
9. **Visualization.** Time series, one big number, table, heat map.
10. **Unit.** Choose it always. `0.25` is hard to read, `250 ms` is easy.
```

> [!tip] Do not start from zero
> On `grafana.com/dashboards` there are thousands of ready dashboards. Number **1860** shows a Linux server very well. Import, enter the number, done.

## On Kubernetes

One Helm chart installs everything: Prometheus, Alertmanager, Grafana, the exporters and good dashboards.

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm install monitoring prometheus-community/kube-prometheus-stack \
  --namespace monitoring --create-namespace
kubectl --namespace monitoring port-forward svc/monitoring-grafana 3000:80
```

Tell it to watch your app with a small file:

```yaml file=servicemonitor.yaml
apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata:
  name: shop-api
  labels:
    release: monitoring
spec:
  selector:
    matchLabels:
      app: shop-api
  endpoints:
    - port: http
      path: /metrics
      interval: 30s
```

> [!mistake] The label `release`
> Without `release: monitoring`, Prometheus does not see your ServiceMonitor, and there is no error message. This costs everybody one hour, once.

## On AWS

| Service | What AWS does | Price |
|---|---|---|
| **Amazon Managed Service for Prometheus** | Stores the metrics and runs the queries | About $0.90 for 10 million samples |
| **Amazon Managed Grafana** | Runs Grafana | $9 for each editor and month, $5 for each viewer |

> [!cost] Count your samples
> 10,000 time series, every 15 seconds: that is 1.7 billion samples a month, about **$155**. Every 60 seconds: about $39. Most metrics do not need 15 seconds.

> [!exercise] Think in PromQL
> Write a query for: 1. all requests with status 404, for each second. 2. the memory of the process in megabytes (`process_resident_memory_bytes`). 3. the p99 of the route `/checkout`.
>
> **Answers:**
> 1. `sum(rate(http_request_duration_seconds_count{status="404"}[5m]))`
> 2. `process_resident_memory_bytes / 1024 / 1024`
> 3. `histogram_quantile(0.99, sum by (le) (rate(http_request_duration_seconds_bucket{route="/checkout"}[5m])))`

## Summary

- Prometheus visits `/metrics`, stores the numbers and checks the rules. Grafana draws. Alertmanager sends.
- Use counters, gauges and histograms. Keep labels small.
- `rate` first, then `sum`.
- On Kubernetes, start with kube-prometheus-stack.

```quiz
Q: Prometheus pulls or your app pushes?
A: Prometheus pulls. It visits the page /metrics.
Q: Why do you need rate() for a counter?
A: A counter only goes up. rate shows how fast it grows, and it understands restarts.
Q: What does "for: 5m" do in an alert rule?
A: The condition must be true for 5 minutes before the alarm is sent.
Q: Why is user_id a bad label?
A: Each value makes a new time series. Too many of them break Prometheus.
```
