# One App 4: A Bad Day

All tests are green. The version goes online. And then **no customer can buy anything**.

This happens in every company. The question is not *if*, but: how fast do you see it, and how fast are you back? In this chapter you break your own shop, on purpose, and measure both.

## What we do

```arch
title: From "broken" to "good again"
size: 6.4x2.9
node: bad "Bad version|all tests green" 0.15,0.3 box:red
node: err "Orders fail|500, 500, 500" 1.85,0.3 bug:red
node: prom "Prometheus|counts every 30 s" 3.55,0.3 chart
node: am "Alarm|after 1 minute" 5.15,0.3 bell:orange
node: you "You|look at last merge" 5.15,1.8 user
node: git "git revert|one line back" 3.55,1.8 git
node: argo "Argo CD|old version again" 1.85,1.8 gear:orange
node: good "Good again|orders work" 0.15,1.8 check:green
edge: bad > err "" bad
edge: err > prom
edge: prom > am
edge: am > you
edge: you > git
edge: git > argo
edge: argo > good "" ok
step: bad > err | **The mistake** that no test has seen.
step: err > prom | **Prometheus counts** all answers with 500.
step: prom > am | **More than 5% errors for one minute**: that is no accident.
step: am > you | **You ask only one question**: what was the last change?
step: you > git | **First go back**, then search for the reason. Not the other way around.
```

## Step 1: Watch the shop

You need [Helm](#/ch/helm-gitops). This installs Prometheus, Grafana and Alertmanager together. [Monitoring in Kubernetes](#/ch/k8s-monitoring) explains each part.

```yaml file=values.yaml
# Take rules and monitors from every namespace, not only from this chart
prometheus:
  prometheusSpec:
    serviceMonitorSelectorNilUsesHelmValues: false
    podMonitorSelectorNilUsesHelmValues: false
    ruleSelectorNilUsesHelmValues: false
    retention: 7d
    resources:
      requests: { cpu: 100m, memory: 400Mi }

grafana:
  sidecar:
    dashboards:
      searchNamespace: ALL

# kind and most managed clusters do not show these four. Without this, you get false alarms.
kubeControllerManager: { enabled: false }
kubeScheduler: { enabled: false }
kubeEtcd: { enabled: false }
kubeProxy: { enabled: false }
```

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm install mon prometheus-community/kube-prometheus-stack \
  -n monitoring --create-namespace -f values.yaml --wait --timeout 10m
```

Now Prometheus must know our app. In the repository `bookshop-deploy`:

```yaml file=base/monitoring.yaml
apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata:
  name: bookshop
spec:
  selector:
    matchLabels: { app: bookshop }
  endpoints:
    - port: http
      path: /metrics
      interval: 15s
```

```yaml file=base/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [db.yaml, migrate.yaml, api.yaml, monitoring.yaml]
```

A **ServiceMonitor** says: every 15 seconds, get the numbers from `/metrics` of each copy.

## Step 2: The alarm

Only production gets one. Nobody wants to wake up because of a test.

```yaml file=envs/prod/alarm.yaml
apiVersion: monitoring.coreos.com/v1
kind: PrometheusRule
metadata:
  name: bookshop
spec:
  groups:
    - name: bookshop
      rules:
        - record: bookshop:requests:rate2m
          expr: |
            sum by (route, code) (
              rate(http_request_duration_seconds_count{namespace="bookshop-prod", job="bookshop", route!~"GET /(health|ready|metrics)"}[2m])
            )
        - alert: BookshopErrors
          expr: |
            sum by (route) (bookshop:requests:rate2m{code=~"5.."})
              / sum by (route) (bookshop:requests:rate2m) > 0.05
          for: 1m
          labels: { severity: page }
          annotations:
            summary: "{{ $value | humanizePercentage }} of {{ $labels.route }} fail in production"
            runbook: Look at the last merge in bookshop-deploy. If it is younger than this alarm, revert it first.
```

In `envs/prod/kustomization.yaml`, change one line:

```yaml
resources: [../../base, alarm.yaml]
```

Read the alarm like a sentence: *"If more than 5% of the requests to one address fail, and this goes on for one minute, wake somebody up."*

| Detail | Why |
|---|---|
| `route!~"GET /(health\|ready\|metrics)"` | Kubernetes asks all the time, and these questions are always fine. They would hide the errors of real people. |
| `by (route)` | If only orders fail and 1,000 people look at books, the average looks healthy. So count each address alone. |
| `code=~"5.."` | Only our own mistakes. A customer with wrong input gets 400, and that is no reason to wake up. |
| `for: 1m` | One bad second is no alarm. |
| `runbook` | At 3 in the morning, nobody thinks well. Write down the first step. |

```bash
git add .
git commit -m "Watch the bookshop"
git push
```

Let people buy, so that there is something to count. Leave this running in its own window for the whole chapter (3600 seconds are one hour):

```bash
node tools/shop.mjs http://localhost:8080 3600
```

Look at Prometheus:

```bash
kubectl -n monitoring port-forward svc/mon-kube-prometheus-stack-prometheus 9090:9090
```

Open `http://localhost:9090`, click **Alerts**, and search for `BookshopErrors`. It must be green (**inactive**).

```screen
cloud: plain
path: Prometheus > Alerts
tabs: *Alerts {1} | Graph | Status {2}
title: Find your alarm in Prometheus
check: *Inactive (112) {3} | *Pending (0) {4} | *Firing (1) {5}
input: Filter by name or labels = BookshopErrors
panel: bookshop.rules
table: Alarm | State | Active since
row: (ok) BookshopErrors {6} | inactive |
row: (wait) Watchdog {7} | firing | 2 hours
end:
---
1. **Alerts.** All alarm rules, and their state at this moment.
2. **Status.** Under *Targets* you see if Prometheus can read your app. Look here first if a number is missing.
3. **Inactive.** The question is asked every few seconds, and the answer is "all fine".
4. **Pending.** The answer is bad, but not long enough. It waits for the time in `for: 1m`.
5. [!] **Firing.** Now somebody gets a message.
6. **Your alarm.** Click it to see the question, and the answer of this second.
7. [+] **Watchdog.** This one fires **always**. If it is quiet, your alarm system itself is dead.
```

## Step 3: Build the mistake

The boss says: "The shipping price changes often. I do not want a new version each time." Good idea: a **setting**. In the repository `bookshop`, on a new branch, `src/price.mjs`:

```diff
+const shipping = Number(process.env.SHIPPING_CENTS);
+
 export function total(cents, count, coupon) {
   ...
-  return sum - off + (sum - off >= 5000 ? 0 : 490);
+  return sum - off + (sum - off >= 5000 ? 0 : shipping);
 }
```

The tests are red now, because the setting is missing. So you add it to the pipeline, in `build.yml` under `env:` of the job `test`:

```yaml
      SHIPPING_CENTS: "490"
```

And on your computer: `export SHIPPING_CENTS=490`. All green! Pull request, merge, test, production.

**Do you see the mistake?** The setting is in the pipeline. It is not in the cluster.

> [!note] Why does nobody see it in "test"?
> Because nobody bought a book there. The page opens, the health check is green, everybody is happy. An environment in which nobody does anything finds nothing. In [Testing](#/ch/testing) you learn the **smoke test**: a small script that really buys something after each release.

## Step 4: What happens now

These are the real numbers from my own test, with 20 orders each second:

```mermaid
sequenceDiagram
    participant G as Git
    participant S as Shop
    participant P as Prometheus
    participant Y as You
    G->>S: 0 s: merge v3
    Note over S: 17 s: v3 is online, all green
    S-->>P: every order gives 500
    Note over P: 50 s: alarm is "pending"
    P->>Y: 110 s: alarm "firing"
    Y->>G: git revert
    G->>S: 18 s later: v2 is back
```

All health checks were green the whole time. `/ready` asks only: "is the database there?" It was. That is why you need an alarm on **what customers feel**.

The alarm says:

```output
100% of POST /orders fail in production
```

## Step 5: First go back

Do not search for the reason now. Every minute costs 1,200 orders. What was the last change?

```bash
cd bookshop-deploy
git pull
git log --oneline -3
```

```output
031d844 prod: bookshop v3
9950a1b Watch the bookshop
f5e7070 prod: bookshop v2
```

```bash
git revert --no-edit 031d844
git push
```

After about 20 seconds, v2 is online again. Look into the window with `shop.mjs`, or into Prometheus: the alarm turns green.

> [!best] Why not "rollback" with kubectl?
> `kubectl rollout undo` works for one second. Then Argo CD puts the bad version back, because Git still says v3. In GitOps there is one truth, so you change the truth.

How much did it cost? About 130 seconds × 20 orders = **2,600 lost orders**. Without an alarm, you hear it from an angry customer after an hour: 72,000.

## Step 6: Now find the reason

The bad version is gone, but its log tells you everything. In a real cluster it is in [Loki or CloudWatch](#/ch/logs-traces). In your test, start v3 alone on your computer and buy a book:

```output
{"level":"error","route":"POST /orders","msg":"invalid input syntax for type integer: \"NaN\""}
```

`NaN` means "not a number". `Number(undefined)` is `NaN`, and the database refused it. We had **luck**: with a different calculation, the shop would sell books for a wrong price, without any error.

## Step 7: Repair it so that it can never happen again

A quick person adds the setting and goes home. A good engineer asks: **how do I make this kind of mistake impossible?**

The app must stop **at the start** if a setting is missing, not at the first customer:

```js file=src/settings.mjs
function need(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`the setting ${name} is missing`);
    process.exit(1);
  }
  return value;
}

export const databaseUrl = need('DATABASE_URL');
export const shippingCents = Number(need('SHIPPING_CENTS'));
```

```js file=src/price.mjs
import { shippingCents } from './settings.mjs';

export function total(cents, count, coupon) {
  if (!Number.isInteger(count) || count < 1) throw new Error('count must be 1 or more');
  const sum = cents * count;
  const off = coupon === 'BOOK10' ? Math.round(sum * 0.1) : 0;
  return sum - off + (sum - off >= 5000 ? 0 : shippingCents);
}
```

```js file=src/db.mjs
import pg from 'pg';
import { databaseUrl } from './settings.mjs';

export const db = new pg.Pool({ connectionString: databaseUrl, max: 5, connectionTimeoutMillis: 3000 });
db.on('error', (e) => console.log(JSON.stringify({ level: 'error', msg: `database: ${e.message}` })));
```

Release this version **without** adding the setting to the cluster. I want you to see what happens:

```bash
kubectl -n bookshop-prod get pods
kubectl -n bookshop-prod logs job/migrate
```

```output
NAME                       READY   STATUS
bookshop-57b96bc56-45nd2   1/1     Running
bookshop-57b96bc56-zdjsl   1/1     Running
db-0                       1/1     Running
migrate-4z4tj              0/1     Error

the setting SHIPPING_CENTS is missing
```

The migration runs first, and it uses the same settings file. It stops, and Argo CD does not touch the app. In my test: **792 orders, none lost**. The same mistake as before, but no customer noticed it.

```arch
title: The same mistake, two versions
size: 6.2x3
group: "v3: finds out at the first customer" 0.1,0.1 6x1.3 private
group: "v4: finds out at the start" 0.1,1.6 6x1.3 public
node: a1 "v3 starts|says: ready" 0.45,0.2 box
node: a2 "Customer buys|" 2.55,0.2 user
node: a3 "Error 500|3,432 times" 4.65,0.2 bug:red
node: b1 "v4 starts|setting missing" 0.45,1.7 box
node: b2 "Stops at once|says why" 2.55,1.7 lock:orange
node: b3 "v2 goes on|0 errors" 4.65,1.7 check:green
edge: a1 > a2
edge: a2 > a3 "" bad
edge: b1 > b2
edge: b2 > b3 "" ok
```

Now add the setting, in `bookshop-deploy`:

```yaml file=base/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [db.yaml, migrate.yaml, api.yaml, monitoring.yaml]
configMapGenerator:
  - name: bookshop
    literals:
      - SHIPPING_CENTS=490
```

And in `base/api.yaml` **and** `base/migrate.yaml`, just above `env:`

```yaml
          envFrom:
            - configMapRef: { name: bookshop }
```

Push it. 20 seconds later, v4 is online. The boss gets what they wanted: to change the shipping price, change one number in Git.

> [!tip] A new number starts new Pods
> Kustomize gives the ConfigMap a name with a code at the end, like `bookshop-kgfc92mbbh`. If the content changes, the name changes, and Kubernetes starts new copies. With a plain ConfigMap, the old copies would go on with the old price.

## Step 8: Write it down, without blame

One page, on the same day:

```text file=2026-12-22-orders-failed.md
What happened?   No orders from 14:03 to 14:06. About 2,600 lost.
How did we see?  Alarm BookshopErrors, 93 seconds after the release.
How did we stop? git revert of "prod: bookshop v3".
Why?             The setting SHIPPING_CENTS was in the pipeline, not in the cluster.
What went well?  The alarm. Going back took 20 seconds.
What we change:
  [x] The app stops at the start if a setting is missing     (done, v4)
  [ ] After each release, a script buys one book in test     (Anna, Friday)
  [ ] Show a new version to 10% of the customers first       (Ben, next month)
```

The name of the person who forgot the setting is not there. It does not matter. If one person can break the shop with a small mistake, then the **way** is wrong, not the person. More in [Incidents](#/ch/incidents).

> [!deep] Could we lose even less?
> Yes. With a **canary**, only 10% of the customers get the new version at first. A robot looks at the errors, and goes back alone. In Kubernetes, [Argo Rollouts](#/ch/deploy-strategies) does this. We would have lost about 200 orders and not 2,600. It is the next step after you have good alarms, not before. A robot without good numbers cannot decide anything.

> [!exercise] Try it yourself
> 1. Change the alarm to `for: 5m`, and calculate: how many orders do you lose now?
> 2. Stop the database: `kubectl -n bookshop-prod scale statefulset db --replicas=0`. What happens, and why?
> 3. Write an alarm for "slow": 95% of all requests must be faster than half a second. Tip: `histogram_quantile(0.95, ...)`, see [Prometheus and Grafana](#/ch/prometheus-grafana).
>
> **Answers:** 1. 4 more minutes × 1,200 = 4,800 more. 2. Almost nothing: Argo CD puts it back to 1 at once. For a few seconds, `/ready` fails and orders are lost. 3. Put this rule under `BookshopErrors`, with the same distance from the left:
>
> ```yaml
> - alert: BookshopSlow
>   expr: |
>     histogram_quantile(0.95, sum by (le, route) (
>       rate(http_request_duration_seconds_bucket{namespace="bookshop-prod", job="bookshop", route!~"GET /(health|ready|metrics)"}[5m])
>     )) > 0.5
>   for: 5m
>   labels: { severity: ticket }
>   annotations:
>     summary: "{{ $labels.route }} is slow: 5% of the requests need more than {{ $value | humanizeDuration }}"
> ```
>
> The label is `ticket`, not `page`: slow is annoying, but nobody must get up at night for it.

## Summary

- Green tests and green health checks do not mean that customers can buy.
- An alarm looks at what customers feel: how many real requests fail?
- First go back, then search. With GitOps, going back is `git revert`.
- Settings are checked at the start. A program that stops at once and says why is a friendly program.
- After each accident: one page, no blame, and one change that makes it impossible next time.

```quiz
Q: Why were all health checks green while no order worked?
A: /ready asks only if the database answers. It does not buy a book. Health checks help Kubernetes. For customers you need an alarm on real errors.
Q: Why do you not use kubectl rollout undo here?
A: Git still says v3. Argo CD would bring the bad version back at once. git revert changes the truth.
Q: What is the best repair, after the shop works again?
A: Not only adding the setting. The app must stop at the start if any setting is missing. Then a whole group of mistakes can never reach a customer again.
```
