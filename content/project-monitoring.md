# Project 9: Build a Monitoring System

You build a complete monitoring system on your laptop: a small shop API, fake customers, Prometheus, Grafana, alerts, and a mailbox where the alarms arrive. Then you **break the shop on purpose**, and watch what happens. It is the best way to understand [Prometheus and Grafana](#/ch/prometheus-grafana).

- **Time:** 1 to 2 hours
- **Cost:** $0. Everything runs in Docker.
- **You learn:** metrics in an app, PromQL, dashboards, alert rules, how an incident feels

## The plan

```arch
title: What you build
size: 6.2x3.1
group: "Docker Compose on your laptop" 0,0 6.2x3.1 soft
node: load "Fake customers" 0.1,0.2 users
node: api "Shop API|:8080 /metrics" 1.6,0.2 container:blue
node: p "Prometheus|:9090" 1.6,1.8 prometheus
node: g "Grafana|:3000" 0.1,1.8 grafana
node: bb "Blackbox|visits like a user" 3.4,0.2 globe:teal
node: am "Alertmanager|:9093" 3.4,1.8 bell:red
node: mail "Mailpit|:8025 mailbox" 5.1,1.8 mail:purple
edge: load > api
edge: p > api "scrape" tb
edge: g > p
edge: p > am "alert"
edge: am > mail "email"
edge: bb > api "GET /" lr
step: load > api | A small program plays customers. It makes some requests each second.
step: p > api | Prometheus reads `/metrics` every 5 seconds.
step: bb > api | The **blackbox exporter** visits the site from outside, like a user, and measures.
step: g > p | Grafana draws the numbers.
step: p > am | When a rule is true, the alarm goes to the Alertmanager.
step: am > mail | You get an email. **Mailpit** is a pretend mailbox, so no real email is sent.
```

Make a folder `monitoring` with this structure:

```text
monitoring/
  compose.yaml
  api/           Dockerfile  package.json  server.js  load.js
  prometheus/    prometheus.yml  rules.yml
  alertmanager/  alertmanager.yml
  grafana/       datasource.yaml  dashboards.yaml  shop.json
```

## Step 1: a shop that you can break

```json file=monitoring/api/package.json
{
  "name": "monitored-shop",
  "version": "1.0.0",
  "private": true,
  "dependencies": {
    "prom-client": "^15.1.3"
  }
}
```

```javascript file=monitoring/api/server.js
const http = require("node:http");
const { setTimeout: sleep } = require("node:timers/promises");
const client = require("prom-client");

client.collectDefaultMetrics();

const duration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "How long requests take",
  labelNames: ["route", "method", "status"],
  buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
});
const orders = new client.Counter({ name: "shop_orders_total", help: "Orders" });

const trouble = { errors: 0, slow: 0 };
const routes = { "/": 5, "/products": 30, "/checkout": 80 };

async function answer(url) {
  if (url.pathname === "/break") {
    trouble.errors = Number(url.searchParams.get("errors") ?? 0);
    trouble.slow = Number(url.searchParams.get("slow") ?? 0);
    return [200, trouble];
  }
  const normal = routes[url.pathname];
  if (normal === undefined) return [404, { error: "not found" }];

  await sleep(normal * (0.5 + Math.random()) + trouble.slow * Math.random());
  if (Math.random() * 100 < trouble.errors) return [500, { error: "broken on purpose" }];
  if (url.pathname === "/checkout") orders.inc();
  return [200, { ok: true }];
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/metrics") {
    res.setHeader("Content-Type", client.register.contentType);
    return res.end(await client.register.metrics());
  }
  const stop = duration.startTimer();
  const [status, body] = await answer(url);
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body) + "\n");
  stop({
    route: url.pathname in routes ? url.pathname : "other",
    method: req.method,
    status,
  });
});

server.listen(8080, () => console.log("shop on port 8080"));
process.on("SIGTERM", () => server.close(() => process.exit(0)));
```

Open `/break?errors=30&slow=2000`, and 30% of the requests fail, and all become slow. (Never build this into a real shop!)

The fake customers:

```javascript file=monitoring/api/load.js
const { setTimeout: sleep } = require("node:timers/promises");
const target = process.env.TARGET ?? "http://localhost:8080";
const visit = ["/", "/", "/", "/products", "/products", "/checkout"];

async function customer() {
  for (;;) {
    const path = visit[Math.floor(Math.random() * visit.length)];
    await fetch(target + path)
      .then((res) => res.arrayBuffer())
      .catch(() => {});
    await sleep(200 + Math.random() * 800);
  }
}

for (let i = 0; i < 10; i++) customer();
```

```dockerfile file=monitoring/api/Dockerfile
FROM node:24-slim
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY server.js load.js ./
USER node
CMD ["node", "server.js"]
```

## Step 2: Prometheus

```yaml file=monitoring/prometheus/prometheus.yml
global:
  scrape_interval: 5s
  evaluation_interval: 5s

rule_files: [rules.yml]

alerting:
  alertmanagers:
    - static_configs:
        - targets: ["alertmanager:9093"]

scrape_configs:
  - job_name: shop
    static_configs:
      - targets: ["api:8080"]

  - job_name: outside
    metrics_path: /probe
    params:
      module: [http_2xx]
    static_configs:
      - targets: ["http://api:8080/"]
    relabel_configs:
      - source_labels: [__address__]
        target_label: __param_target
      - source_labels: [__param_target]
        target_label: instance
      - target_label: __address__
        replacement: blackbox:9115
```

The `relabel_configs` part looks strange. It says: "Do not visit the address yourself. Ask the blackbox exporter to visit it."

```yaml file=monitoring/prometheus/rules.yml
groups:
  - name: shop
    rules:
      - alert: ShopDown
        expr: probe_success{job="outside"} == 0 or up{job="shop"} == 0
        for: 15s
        labels:
          severity: page
        annotations:
          summary: The shop does not answer
          todo: "docker compose ps, then docker compose logs api"

      - alert: TooManyErrors
        expr: |
          sum(rate(http_request_duration_seconds_count{status=~"5.."}[1m]))
            / sum(rate(http_request_duration_seconds_count[1m])) > 0.05
        for: 30s
        labels:
          severity: page
        annotations:
          summary: "{{ $value | humanizePercentage }} of the requests fail"
          todo: Was there a deploy? Go back to the last version.

      - alert: CheckoutSlow
        expr: |
          histogram_quantile(0.95, sum by (le)
            (rate(http_request_duration_seconds_bucket{route="/checkout"}[1m]))) > 0.5
        for: 30s
        labels:
          severity: ticket
        annotations:
          summary: "p95 of the checkout is {{ $value | humanizeDuration }}"
          todo: Look at the database first.
```

The times are short here, so you do not wait. In real life, use `for: 5m`.

## Step 3: alarms by email

```yaml file=monitoring/alertmanager/alertmanager.yml
global:
  smtp_smarthost: mailpit:1025
  smtp_from: alarm@shop.example
  smtp_require_tls: false

route:
  receiver: team
  group_by: [severity]
  group_wait: 10s
  group_interval: 30s
  repeat_interval: 1h

receivers:
  - name: team
    email_configs:
      - to: oncall@shop.example
        send_resolved: true

inhibit_rules:
  - source_matchers: [alertname = ShopDown]
    target_matchers: [alertname =~ "TooManyErrors|CheckoutSlow"]
```

- `group_by` puts several alarms into one email.
- `send_resolved` tells you also when it is **over**.
- `inhibit_rules`: when the shop is down, do not also complain that it is slow.

## Step 4: Grafana with a ready dashboard

Do not click your dashboards together. Keep them as files in Git.

```yaml file=monitoring/grafana/datasource.yaml
apiVersion: 1
datasources:
  - name: Prometheus
    uid: prom
    type: prometheus
    url: http://prometheus:9090
    isDefault: true
    jsonData:
      timeInterval: 5s
```

```yaml file=monitoring/grafana/dashboards.yaml
apiVersion: 1
providers:
  - name: book
    type: file
    options:
      path: /var/lib/grafana/dashboards
```

```json file=monitoring/grafana/shop.json
{
  "uid": "shop",
  "title": "Shop",
  "refresh": "5s",
  "time": { "from": "now-15m", "to": "now" },
  "panels": [
    {
      "id": 1, "type": "stat", "title": "Is the shop up?",
      "gridPos": { "x": 0, "y": 0, "w": 6, "h": 5 },
      "datasource": { "type": "prometheus", "uid": "prom" },
      "targets": [{ "refId": "A", "expr": "probe_success{job=\"outside\"}" }],
      "fieldConfig": { "defaults": {
        "mappings": [{ "type": "value", "options": {
          "0": { "text": "DOWN", "color": "red" },
          "1": { "text": "UP", "color": "green" } } }]
      }, "overrides": [] }
    },
    {
      "id": 2, "type": "stat", "title": "Orders in 5 minutes",
      "gridPos": { "x": 6, "y": 0, "w": 6, "h": 5 },
      "datasource": { "type": "prometheus", "uid": "prom" },
      "targets": [{ "refId": "A", "expr": "sum(increase(shop_orders_total[5m]))" }],
      "fieldConfig": { "defaults": { "decimals": 0,
        "color": { "mode": "fixed", "fixedColor": "blue" } }, "overrides": [] }
    },
    {
      "id": 3, "type": "timeseries", "title": "Requests for each second",
      "gridPos": { "x": 12, "y": 0, "w": 12, "h": 9 },
      "datasource": { "type": "prometheus", "uid": "prom" },
      "targets": [{ "refId": "A", "legendFormat": "{{route}}",
        "expr": "sum by (route) (rate(http_request_duration_seconds_count[1m]))" }],
      "fieldConfig": { "defaults": { "unit": "reqps" }, "overrides": [] }
    },
    {
      "id": 4, "type": "timeseries", "title": "Errors in percent",
      "gridPos": { "x": 0, "y": 5, "w": 12, "h": 13 },
      "datasource": { "type": "prometheus", "uid": "prom" },
      "targets": [{ "refId": "A", "legendFormat": "errors",
        "expr": "(sum(rate(http_request_duration_seconds_count{status=~\"5..\"}[1m])) or vector(0)) / sum(rate(http_request_duration_seconds_count[1m]))" }],
      "fieldConfig": { "defaults": { "unit": "percentunit", "min": 0 }, "overrides": [] }
    },
    {
      "id": 5, "type": "timeseries", "title": "p95: 95 of 100 requests are faster",
      "gridPos": { "x": 12, "y": 9, "w": 12, "h": 9 },
      "datasource": { "type": "prometheus", "uid": "prom" },
      "targets": [{ "refId": "A", "legendFormat": "{{route}}",
        "expr": "histogram_quantile(0.95, sum by (le, route) (rate(http_request_duration_seconds_bucket[1m])))" }],
      "fieldConfig": { "defaults": { "unit": "s", "min": 0 }, "overrides": [] }
    }
  ]
}
```

## Step 5: start everything

```yaml file=monitoring/compose.yaml
name: book-monitoring

services:
  api:
    build: ./api
    ports: ["127.0.0.1:8080:8080"]

  load:
    build: ./api
    command: ["node", "load.js"]
    environment:
      TARGET: http://api:8080
    depends_on: [api]

  blackbox:
    image: prom/blackbox-exporter:v0.30.0

  prometheus:
    image: prom/prometheus:v3.17.0
    volumes:
      - ./prometheus:/etc/prometheus:ro
      - prometheus:/prometheus
    ports: ["127.0.0.1:9090:9090"]

  alertmanager:
    image: prom/alertmanager:v0.35.1
    volumes:
      - ./alertmanager:/etc/alertmanager:ro
    ports: ["127.0.0.1:9093:9093"]

  mailpit:
    image: axllent/mailpit:v1.35
    ports: ["127.0.0.1:8025:8025"]

  grafana:
    image: grafana/grafana:13.4.0
    environment:
      GF_AUTH_ANONYMOUS_ENABLED: "true"
      GF_AUTH_ANONYMOUS_ORG_ROLE: Editor
    volumes:
      - ./grafana/datasource.yaml:/etc/grafana/provisioning/datasources/book.yaml:ro
      - ./grafana/dashboards.yaml:/etc/grafana/provisioning/dashboards/book.yaml:ro
      - ./grafana/shop.json:/var/lib/grafana/dashboards/shop.json:ro
    ports: ["127.0.0.1:3000:3000"]

volumes:
  prometheus:
```

```bash
cd monitoring
docker compose up -d --build
docker compose ps
```

> [!warning] No login, only for your laptop
> Grafana is open for everybody here. That is okay, because all ports begin with `127.0.0.1`, so only your computer can reach them. Never do this on a server.

Open these pages:

| Page | What you see |
|---|---|
| `http://localhost:3000/d/shop` | Your dashboard |
| `http://localhost:9090/targets` | Does Prometheus reach everything? All should be **UP**. |
| `http://localhost:9090/alerts` | The rules: green, yellow (*pending*) or red (*firing*) |
| `http://localhost:8025` | The mailbox |

Wait two minutes until the charts have some data.

## Step 6: break it

Keep the dashboard and the mailbox open next to each other.

### Test 1: errors

```bash
curl "localhost:8080/break?errors=30"
```

Watch the time:

1. The error chart climbs to 30%.
2. On the page *Alerts*, `TooManyErrors` becomes yellow, and after 30 seconds red.
3. After some more seconds, the email arrives.

Repair it: `curl "localhost:8080/break"`. About one minute later, you get the email **[RESOLVED]**.

### Test 2: slow

```bash
curl "localhost:8080/break?slow=2000"
```

Look at the charts: there are **no errors**. The shop is up. Only p95 shows the problem. With a normal "is it running?" check, you would see nothing.

And look at the chart with requests: it falls. The customers wait, so they make fewer requests. Slow costs you money.

### Test 3: dead

```bash
docker compose stop api
```

`ShopDown` arrives. The other alarms are quiet, because of `inhibit_rules`. Start it again:

```bash
docker compose start api
```

## Step 7: ask questions yourself

Open `http://localhost:9090` and try:

```text
up
rate(shop_orders_total[1m]) * 60
process_resident_memory_bytes{job="shop"} / 1024 / 1024
topk(3, sum by (route) (rate(http_request_duration_seconds_count[5m])))
```

> [!mistake] "No data" in Grafana
> Check in this order: 1. the time range at the top right, 2. `localhost:9090/targets`, 3. the query in Prometheus itself, 4. does the name of the metric really exist in `localhost:8080/metrics`?

## Clean up

```bash
docker compose down --volumes --rmi local
```

> [!exercise] Go on
> 1. Add a rule `NoOrders`: no order for 2 minutes. Test it with `errors=100`. Why is this alarm so valuable?
> 2. Add a panel for the memory of the app.
> 3. Add `node_exporter` to see the numbers of your computer.
> 4. Write a runbook of ten lines for `TooManyErrors`.
> 5. Put the project on GitHub with a picture of the dashboard during test 1. This is a very good project for your CV.
>
> **Answers:** 1. `sum(increase(shop_orders_total[2m])) == 0`. It finds **every** reason: a broken payment company, a wrong price, a dead button. The other rules only know the errors that you thought of. 2. `process_resident_memory_bytes`. 4. What does the alarm mean, where do I look first, how do I go back, whom do I call?

## Summary

- You built the same system that many companies use, only smaller.
- An alarm goes through three stations: rule in Prometheus, group in Alertmanager, message to a person.
- A shop can be up, without errors, and still too slow.
- Dashboards and rules are files in Git.

```quiz
Q: The email came one minute after the problem started. Where does the time go?
A: Scrape every 5 seconds, the rate over 1 minute, "for: 30s", and group_wait of 10 seconds.
Q: Why do we need the blackbox exporter when the app has /metrics?
A: It looks from outside, like a user. If the app is dead, it cannot tell you anything itself.
Q: What do inhibit_rules do?
A: They silence small alarms when a bigger one explains them.
```
