# Monitoring in Kubernetes: Prometheus, Grafana and Alarms on Your Phone

A cluster changes all the time. Pods come and go, and nobody can watch them by hand. In this chapter you install the monitoring system that most companies use, you learn the ten numbers that matter, and an alarm arrives on your phone.

Everything runs in [kind](#/ch/k8s-clusters) on your computer. It needs about 1.5 GB of memory.

## What you get with one command

```arch
title: kube-prometheus-stack
size: 6.5x3.9
group: "Namespace monitoring" 1.5,0 5x3.8 k8s
node: nodes "Every node|CPU, disk" 0.1,0.2 server
node: k8s "Kubernetes|what should run?" 0.1,1.4 k8s
node: app "Your apps|/metrics" 0.1,2.6 container:orange
node: ne "node-exporter|on each node" 1.8,0.2 chart
node: ks "kube-state-metrics|counts objects" 1.8,1.4 chart
node: pr "Prometheus|collects, 7 days" 3.4,1.4 prometheus
node: gr "Grafana|25 dashboards" 5.1,0.2 grafana
node: am "Alertmanager|sorts alarms" 5.1,2.5 bell:red
node: op "Operator|reads your rules" 3.4,2.6 gear:purple
edge: ne > nodes
edge: ks > k8s
edge: pr > ne
edge: pr > ks
edge: gr > pr
edge: pr > am
edge: op > pr
edge: op > app "ServiceMonitor" dashed
step: ne > nodes | **node-exporter** runs on every server and measures the machine.
step: ks > k8s | **kube-state-metrics** asks Kubernetes: how many copies should run, how many do?
step: pr > ne | **Prometheus** collects all numbers every 30 seconds.
step: gr > pr | **Grafana** draws them.
step: pr > am | If a rule is broken, **Alertmanager** decides who hears about it.
step: op > pr | The **Operator** reads your own small files (ServiceMonitor, PrometheusRule), and tells Prometheus.
```

## Step 1: Install it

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

> [!key] The three "false" lines
> Without them, Prometheus only looks at rules that belong to its **own** Helm package. Your own ServiceMonitor is then silently ignored. This is the most common question about this package on the internet.

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm install mon prometheus-community/kube-prometheus-stack \
  -n monitoring --create-namespace -f values.yaml --wait --timeout 10m
kubectl -n monitoring get pods
```

```output
NAME                                                    READY   STATUS
alertmanager-mon-kube-prometheus-stack-alertmanager-0   2/2     Running
mon-grafana-6ffbf5bc8b-ngdz4                            3/3     Running
mon-kube-prometheus-stack-operator-558cb5cf66-bzb7q     1/1     Running
mon-kube-state-metrics-6d8cc8bb44-jlkbp                 1/1     Running
mon-prometheus-node-exporter-9k767                      1/1     Running
prometheus-mon-kube-prometheus-stack-prometheus-0       2/2     Running
```

## Step 2: Open Grafana

```bash
kubectl -n monitoring get secret mon-grafana -o jsonpath='{.data.admin-password}' | base64 -d; echo
kubectl -n monitoring port-forward svc/mon-grafana 3000:80
```

Open `http://localhost:3000`, user `admin`, and the password from the first line.

```screen
cloud: plain
path: Grafana › Dashboards
title: The dashboards to know
menu: Home | *Dashboards | Explore | Alerting
input: Search = Kubernetes
table: Dashboard | It answers
row: Compute Resources / Cluster {1} | Who uses the most?
row: Compute Resources / Namespace (Pods) {2} | What happens in one team?
row: Compute Resources / Pod {3} | What is wrong with this one?
row: Networking / Cluster | Who sends the most data?
row: Persistent Volumes {4} | Which disk is almost full?
row: USE Method / Node {5} | Is the machine itself the problem?
---
1. **Cluster.** Start here. Look at the table *Requests vs. usage*: who books 4 CPUs and uses 0.1?
2. **Namespace.** Choose a namespace at the top. In most companies, one namespace is one team.
3. **Pod.** Memory against its limit. If the line goes up and never down, the app has a memory leak.
4. **Persistent Volumes.** A full disk stops a database at once.
5. **USE.** Use, saturation, errors: the three questions for each machine.
```

## Step 3: The ten numbers that matter

You can write these in **Explore**, or in Prometheus itself:

| Question | Query |
|---|---|
| Who restarts again and again? | `increase(kube_pod_container_status_restarts_total[1h]) > 0` |
| Who waits and cannot start? | `kube_pod_status_phase{phase="Pending"} == 1` |
| Who was killed because of memory? | `kube_pod_container_status_last_terminated_reason{reason="OOMKilled"} == 1` |
| Who uses the most CPU? | `topk(5, sum by (namespace, pod) (rate(container_cpu_usage_seconds_total{container!=""}[5m])))` |
| Memory of each namespace | `sum by (namespace) (container_memory_working_set_bytes{container!=""})` |
| How full are the nodes with bookings? | `sum by (node) (kube_pod_container_resource_requests{resource="cpu"}) / sum by (node) (kube_node_status_allocatable{resource="cpu"})` |
| How full is the memory of each node? | `1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes` |
| Which disk is almost full? | `kubelet_volume_stats_used_bytes / kubelet_volume_stats_capacity_bytes > 0.8` |
| **Who books much and uses little?** | `sum by (namespace) (kube_pod_container_resource_requests{resource="cpu"}) - sum by (namespace) (rate(container_cpu_usage_seconds_total{container!=""}[5m]))` |
| How many of my requests fail? | Your own number, see the next step |

> [!cost] The ninth query pays your salary
> It shows CPUs that are booked, paid, and not used. In most clusters it is more than half. Go to the team with the biggest number, look at the real use of the last 14 days, and make the `requests` smaller. That is often 30% of the bill, in one afternoon. More in [Save on Servers](#/ch/save-compute).

## Step 4: Watch your own app

Your app shows its numbers at `/metrics`, as in [Prometheus and Grafana](#/ch/prometheus-grafana). A **ServiceMonitor** tells Prometheus where:

```yaml file=bookshop-monitor.yaml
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

Three names must fit together. This is where most people lose an hour:

```mermaid
flowchart LR
    A["ServiceMonitor<br/>matchLabels: app: bookshop"] --> B["Service<br/><b>labels</b>: app: bookshop"]
    A --> C["ServiceMonitor<br/>port: http"]
    C --> D["Service<br/>ports: name: http"]
    B --> E["Pods with /metrics"]:::ok
    D --> E
```

The label must be on the **Service** itself, not only in its `selector`. And `port` is the **name**, not the number.

Is it working? Open Prometheus, then **Status > Target health**:

```bash
kubectl -n monitoring port-forward svc/mon-kube-prometheus-stack-prometheus 9090:9090
```

Your app must be there with the state **UP**.

## Step 5: Alarms on your phone

The package brings more than 100 finished alarms: Pod restarts all the time, disk almost full, node not ready. But at first, they go **nowhere**. Now you give them a door.

```arch
title: Not every alarm may wake you up
size: 6.2x3.3
node: pr "Prometheus|139 rules" 0,1.1 prometheus
node: am "Alertmanager|looks at severity" 2,1.1 bell:red
node: ph "Telegram|page: wake me up" 4.7,0 mobile:red
node: ch "Discord|warning: read it tomorrow" 4.7,1.1 chat:blue
node: no "Nobody|Watchdog, info" 4.7,2.2 lock
edge: pr > am
edge: am > ph
edge: am > ch
edge: am > no
```

**Telegram**, for your phone: write to `@BotFather`, send `/newbot`, and you get a token. Write one message to your new bot. Then open `https://api.telegram.org/bot<TOKEN>/getUpdates`, and copy the number after `"chat":{"id":`.

**Discord**, for the team: *Channel settings > Integrations > Webhooks > New Webhook > Copy URL*.

Both are secrets. They go into the cluster, not into Git:

```bash
kubectl -n monitoring create secret generic alarm-doors \
  --from-literal=telegram='123456:ABC...' \
  --from-literal=discord='https://discord.com/api/webhooks/...'
```

```yaml file=alarm.yaml
alertmanager:
  config:
    route:
      receiver: chat
      group_by: [alertname, namespace]
      group_wait: 30s
      group_interval: 5m
      repeat_interval: 12h
      routes:
        - receiver: nobody
          matchers: ['alertname =~ "Watchdog|InfoInhibitor"']
        - receiver: phone
          matchers: ['severity =~ "page|critical"']
          repeat_interval: 1h
    receivers:
      - name: nobody
      - name: chat
        discord_configs:
          - webhook_url_file: /etc/alertmanager/secrets/alarm-doors/discord
      - name: phone
        telegram_configs:
          - bot_token_file: /etc/alertmanager/secrets/alarm-doors/telegram
            chat_id: 123456789
            message: '{{ range .Alerts }}{{ .Status }}: {{ .Annotations.summary }}{{ "\n" }}{{ end }}'
  alertmanagerSpec:
    secrets: [alarm-doors]
```

| Line | Meaning |
|---|---|
| `group_by` | 40 Pods are broken? One message, not 40. |
| `group_wait: 30s` | Wait a moment, perhaps more belongs to it |
| `repeat_interval` | Still broken? Say it again after this time. |
| `Watchdog` | An alarm that is **always** on. If it ever stops, the monitoring itself is dead. |

```bash
helm upgrade mon prometheus-community/kube-prometheus-stack \
  -n monitoring -f values.yaml -f alarm.yaml
```

**Test it.** An alarm that you have never heard is not an alarm:

```bash
kubectl -n monitoring port-forward svc/mon-kube-prometheus-stack-alertmanager 9093:9093 &
curl -X POST localhost:9093/api/v2/alerts -H 'content-type: application/json' -d '[
  {"labels":{"alertname":"Test","severity":"page"},"annotations":{"summary":"This is only a test"}}]'
```

After 30 seconds your phone says: `firing: This is only a test`.

Slack, Microsoft Teams, email, PagerDuty and Opsgenie work the same way, with `slack_configs`, `msteamsv2_configs`, `email_configs` and so on.

> [!mistake] Everything is critical
> If ten messages come every day, you stop reading them, and you miss the one that matters. Rule: **a phone alarm needs a person, now**. If you could also do it tomorrow, it belongs in the chat. If nobody ever does anything, delete it.

## Step 6: Logs

Prometheus has only numbers. For logs, add [Loki](#/ch/logs-traces). A small program on each node, **Alloy**, reads the output of all containers and sends it there. In a managed cluster, start with what is already there: CloudWatch for EKS, Azure Monitor for AKS, Cloud Logging for GKE.

And for a quick look, without any installation:

```bash
kubectl top nodes
kubectl top pods -A --sort-by=memory | head
kubectl get events -A --sort-by=.lastTimestamp | tail -20
kubectl logs deploy/bookshop --since=10m --all-pods --prefix
```

`kubectl top` needs the **metrics-server**. AKS and GKE have it. In kind and EKS, install it first.

## In production

| Question | Answer |
|---|---|
| Where do the numbers live? | Give Prometheus a disk, with `storageSpec`. Without it, everything is gone after a restart. |
| How long? | 15 days are enough to repair things. For a year, send them to Mimir, Thanos, or a cloud service with `remoteWrite`. |
| What if the cluster dies? | Then your monitoring dies too. Something **outside** must look at your page: see [Uptime Kuma](#/ch/monitoring-tools). |
| How much memory? | About 2 to 3 GB for each million number series. Our small cluster has about 60,000. |
| Dashboards | As files in Git (ConfigMaps with the label `grafana_dashboard: "1"`), not clicked by hand |

> [!cost] Own or managed?
> On your own, you pay only the servers: for a small cluster about $15 to $30 a month, plus a day of work every few months. Managed Prometheus of AWS, Google or Azure takes the work away. For a small cluster that costs about the same. For a big one with millions of series, do the math before.

## Clean up

```bash
helm uninstall mon -n monitoring
kubectl delete namespace monitoring
```

> [!exercise] Try it yourself
> 1. Start a Pod that always dies: `kubectl run bad --image=busybox -- sh -c 'exit 1'`. Which alarm comes, and after how long?
> 2. Your ServiceMonitor is there, but the app is not in *Target health*. Name three possible reasons.
> 3. Find the namespace that wastes the most CPU in your cluster.
>
> **Answers:** 1. `KubePodCrashLooping`, after about 15 minutes. That is long on purpose: short trouble repairs itself. 2. The label is not on the Service. The port has no name, or another one. The three lines `NilUsesHelmValues: false` are missing. 3. The ninth query. In a new cluster it is `kube-system`.

## Summary

- One Helm package brings Prometheus, Grafana, Alertmanager, dashboards and alarms.
- ServiceMonitor and PrometheusRule are small files. They live next to your app in Git.
- Labels on the Service and the **name** of the port must fit.
- Page only for things that need a person now. Everything else goes to the chat.
- Booked but unused CPU is the biggest waste. You can see it in one query.

```quiz
Q: Your ServiceMonitor is ignored. What do you check first?
A: serviceMonitorSelectorNilUsesHelmValues: false in the values. Then the label on the Service, and the name of the port.
Q: What is the Watchdog alarm good for?
A: It is always on. If it stops, the monitoring itself is broken. Without it, silence could mean "all good" or "all dead".
Q: Why is monitoring inside the cluster not enough?
A: If the cluster dies, the monitoring dies with it, and nobody calls you. A small check from outside is needed.
```
