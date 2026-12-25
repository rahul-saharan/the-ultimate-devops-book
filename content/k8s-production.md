# Kubernetes in Production: The Second Day

The first day is exciting: the app runs! Then comes the second day, and the next thousand: updates, full nodes, expired certificates, backups, and a bill. This chapter is about these days.

## Are we ready?

| Question | Good answer |
|---|---|
| A node dies now. What happens? | At least 2 copies of each app, on different nodes and in different zones |
| The cluster is deleted by mistake | A new one from Terraform and Git in about an hour, data from the backup |
| Who may change production? | Only Git. People have read access. |
| When is the next update? | It is in the calendar, every 3 to 4 months |
| What does the app "shop" cost? | We know it, because everything has labels |

## Nodes that come and go

The [autoscaler for Pods](#/ch/k8s-config) starts more Pods. But if all nodes are full, the new Pods wait. Somebody must also add **nodes**:

| Tool | Where | How it thinks |
|---|---|---|
| **Karpenter** | AWS, also Azure | "These Pods wait. Which server is the cheapest that fits?" Takes about a minute. |
| **EKS Auto Mode**, **AKS Automatic** | AWS, Azure | Karpenter inside, run by the cloud |
| **GKE Autopilot** | Google | You do not see nodes at all |
| **Cluster Autoscaler** | Everywhere | Makes existing groups bigger or smaller |

```arch
title: A new node appears, an old one goes
size: 6.4x3.7
group: "Your cluster" 1.6,0 4.7x3.6 k8s
node: u "Many visitors" 0.1,0.4 users
node: h "Pod autoscaler|wants 6 copies" 1.9,0.4 autoscaling
node: p "2 Pods wait|no place" 3.6,0.4 clock:red
node: k "Karpenter|looks for a server" 5.1,0.4 search:purple
node: n "New node|after one minute" 5.1,2.2 ec2
node: o "Old node|nearly empty" 1.9,2.2 server
node: e "Pods move" 3.6,2.2 container:teal
edge: u > h
edge: h > p
edge: p > k
edge: k > n
edge: o > e dashed
edge: e > n
step: u > h | More visitors come. Kubernetes wants more copies of your app.
step: h > p | All nodes are full. Two Pods must wait.
step: p > k | Karpenter sees the waiting Pods and asks: which is the cheapest server that fits?
step: k > n | About one minute later the new node is there, and the Pods start.
step: o > e | At night the opposite happens: a nearly empty node is cleaned out, and **your Pods must move**.
```

They also remove empty nodes, and move Pods together to save money. This means: **your Pods will be moved, at any time.** So the next part is important for everybody.

## Move Pods without pain

Practice it on a cluster with two workers. First an app with two copies, and a rule that one must always live:

```yaml file=app.yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: shop }
spec:
  replicas: 2
  selector:
    matchLabels: { app: shop }
  template:
    metadata:
      labels: { app: shop }
    spec:
      topologySpreadConstraints:
        - maxSkew: 1
          topologyKey: kubernetes.io/hostname
          whenUnsatisfiable: ScheduleAnyway
          labelSelector:
            matchLabels: { app: shop }
      containers:
        - name: web
          image: nginx:1.29-alpine
          readinessProbe:
            httpGet: { path: /, port: 80 }
          resources:
            requests: { cpu: 50m, memory: 32Mi }
            limits: { memory: 64Mi }
          lifecycle:
            preStop:
              sleep: { seconds: 5 }
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: shop }
spec:
  minAvailable: 1
  selector:
    matchLabels: { app: shop }
```

```bash
kubectl apply -f app.yaml
kubectl rollout status deployment/shop
kubectl get pods -l app=shop -o wide
kubectl drain book-worker --ignore-daemonsets --delete-emptydir-data
kubectl get pods -l app=shop -o wide
kubectl uncordon book-worker
```

**Drain** means: "I will repair this server. Please go to another one, politely." If both copies were on this node, the budget lets only one go, and the second waits until the first is ready somewhere else.

> [!mistake] A budget that blocks everything
> One copy and `minAvailable: 1` means: this Pod may never be moved. Then `drain` waits forever, and the update of your cluster stops at 3 in the morning. The solution is a second copy, not a smaller budget.

Why the `preStop` sleep? When a Pod is stopped, the network needs a moment to forget it. In these seconds, new requests still arrive. A pause of 5 seconds avoids the small errors that you see at each deploy.

## Update the cluster

Kubernetes brings a new version about every four months, and each lives about 14 months. If you wait too long, EKS costs six times more, and then updates you anyway.

The order is always the same:

1. **Read** the release notes. Is an old API removed? Tools: `kubent` or `pluto`, and the upgrade insights in EKS.
2. **Test cluster first.** Wait a week.
3. **Control plane**, one version at a time: 1.36, then 1.37. You cannot jump.
4. **Add-ons:** network, DNS, storage, metrics.
5. **Nodes:** new ones with the new version come, the old ones are drained.
6. Watch your alarms for a day.

The control plane cannot go back to the old version so easily. So the test cluster is not a luxury.

## Limits for each team

In a shared cluster, one team can take everything. Two small objects stop it:

```yaml file=team.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: team-blue
  labels: { team: blue }
---
apiVersion: v1
kind: ResourceQuota
metadata: { name: quota, namespace: team-blue }
spec:
  hard:
    requests.cpu: "4"
    requests.memory: 8Gi
    limits.memory: 16Gi
    persistentvolumeclaims: "10"
    services.loadbalancers: "1"
---
apiVersion: v1
kind: LimitRange
metadata: { name: defaults, namespace: team-blue }
spec:
  limits:
    - type: Container
      defaultRequest: { cpu: 100m, memory: 128Mi }
      default: { memory: 256Mi }
```

The **quota** is the limit for the whole namespace. The **LimitRange** gives normal values to containers that forgot them. `services.loadbalancers: "1"` protects your bill, because each load balancer costs about $20 a month.

```bash
kubectl apply -f team.yaml
kubectl create deployment demo --image=nginx:1.29-alpine -n team-blue
sleep 3
kubectl get pod -n team-blue -o jsonpath='{.items[0].spec.containers[0].resources}{"\n"}'
kubectl describe quota -n team-blue
```

## The web door and certificates

For many years, everybody used **Ingress NGINX**. This project **ended in March 2026**: no updates, also no security updates. If you still have it, this is your most urgent task.

```bash
kubectl get pods --all-namespaces --selector app.kubernetes.io/name=ingress-nginx
```

If this shows something, move to the **Gateway API** with one of these: Envoy Gateway, Traefik, Cilium, Istio, NGINX Gateway Fabric, or the one from your cloud. How it works is in [Network and Storage](#/ch/k8s-network-storage).

**cert-manager** gets the certificates. The Gateway API must be in the cluster **before** it, or cert-manager stops at the start:

```bash
kubectl get crd gateways.gateway.networking.k8s.io
helm install cert-manager oci://quay.io/jetstack/charts/cert-manager \
  --namespace cert-manager --create-namespace --set crds.enabled=true \
  --set config.enableGatewayAPI=true
kubectl -n cert-manager get pods
```

```yaml file=issuer.yaml
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata: { name: letsencrypt }
spec:
  acme:
    server: https://acme-v02.api.letsencrypt.org/directory
    privateKeySecretRef: { name: letsencrypt-key }
    solvers:
      - http01:
          gatewayHTTPRoute:
            parentRefs: [{ name: web, namespace: gateway, kind: Gateway }]
```

After that, one line in your Gateway is enough: `cert-manager.io/cluster-issuer: letsencrypt`.

## Jobs that run once or every night

Not everything is a server. A **Job** runs until it is done. A **CronJob** starts one on a schedule:

```yaml file=report.yaml
apiVersion: batch/v1
kind: CronJob
metadata: { name: report }
spec:
  schedule: "0 3 * * *"
  timeZone: Europe/Berlin
  concurrencyPolicy: Forbid
  startingDeadlineSeconds: 3600
  successfulJobsHistoryLimit: 3
  failedJobsHistoryLimit: 3
  jobTemplate:
    spec:
      backoffLimit: 2
      activeDeadlineSeconds: 1800
      ttlSecondsAfterFinished: 86400
      template:
        spec:
          restartPolicy: Never
          containers:
            - name: report
              image: busybox:1.37
              command: [sh, -c, "echo report of $(date)"]
              resources:
                requests: { cpu: 50m, memory: 32Mi }
                limits: { memory: 64Mi }
```

```bash
kubectl apply -f report.yaml
kubectl create job test-run --from=cronjob/report
kubectl wait --for=condition=complete job/test-run --timeout=60s
kubectl logs job/test-run
```

- `concurrencyPolicy: Forbid`: if yesterday's job still runs, do not start a second one.
- `activeDeadlineSeconds`: after 30 minutes, stop it. A job that hangs forever costs money and says nothing.
- Always test it with `--from=cronjob/…`, and do not wait until 3 at night.

## Backup

What do you need to build the cluster again?

| Part | Where is the safe copy? |
|---|---|
| Deployments, Services, all YAML | In **Git**. This is the big gift of GitOps. |
| The cluster itself | In **Terraform** |
| Volumes (databases, uploads) | Snapshots. **Velero** makes them on a schedule, together with the objects. |
| Databases | A real database backup, or better: a managed database outside of the cluster |
| Secrets | In the secret store of the cloud |

> [!key] A backup that you never restored is only a hope
> Once every three months: make a new, empty cluster, connect Argo CD, bring back the data, and measure the time. The first time, something is always missing.

## Where does the money go?

In most clusters, more than half of the reserved CPU is never used. People ask for "1 CPU" to be safe.

1. **See it.** Compare requests with real use: `kubectl top pods`, or the dashboards of [kube-prometheus-stack](#/ch/k8s-monitoring). **OpenCost** shows dollars for each namespace.
2. **Right size.** Request what the app uses on a busy day, plus about 20%. The Vertical Pod Autoscaler can suggest numbers (mode `Off`).
3. **Spot nodes** for everything stateless: up to 90% cheaper. Your Pods can move already, because you did the work above.
4. **Arm nodes** (Graviton, Ampere, Axion): about 20% cheaper. Your images must be built for both.
5. **Sleep.** Scale test environments to zero at night. Saves about two thirds of the hours.
6. **One load balancer** for all apps, with a Gateway, and not one for each.

## The calendar of a healthy cluster

| How often | What |
|---|---|
| Each day | Look at Pods that restart, and at waiting Pods |
| Each week | Scan the images, look at the cost by team |
| Each month | Update node images and add-ons |
| Every 3 to 4 months | A new Kubernetes version. A restore test. |
| Each year | Do we still need Kubernetes? A serious question. |

## Clean up

```bash
kubectl delete -f app.yaml -f report.yaml -f team.yaml
kubectl delete job test-run --ignore-not-found
```

> [!exercise] The blocked drain
> Change `app.yaml` to `replicas: 1` and leave `minAvailable: 1`. Drain the node where the Pod lives, with `--timeout=30s`. Read the message. Then repair it without touching the budget.
>
> **What you should see:** "Cannot evict pod as it would violate the pod's disruption budget", every 5 seconds, and after 30 seconds the drain gives up. The budget wants at least one Pod, and there is only one. Repair: `kubectl scale deployment shop --replicas=2`. Wait until the second Pod is ready on another node, and drain again. Now it works in a few seconds.

## Summary

- Two copies, spread out, with a budget. Then nodes may come and go.
- Update every three to four months: test first, control plane, add-ons, nodes.
- Quotas and defaults protect teams from each other, and protect your bill.
- Ingress NGINX is dead. Move to the Gateway API.
- Git, Terraform and data backups together are your insurance. Practice the restore.

```quiz
Q: kubectl drain waits forever. What is the most likely reason?
A: A PodDisruptionBudget that allows no disruption, for example one copy with minAvailable 1.
Q: Can you update a cluster from 1.35 directly to 1.37?
A: No. The control plane goes one minor version at a time.
Q: Why is concurrencyPolicy: Forbid useful for a nightly job?
A: If the last run is still active, a second one does not start and work on the same data.
```
