# Kubernetes: Settings, Health and Scaling

A pod that runs is not yet a pod for production. It needs settings, passwords, health checks, limits and a way to grow. This chapter adds them to the shop, one by one.

## Settings: ConfigMap and Secret

Do not write settings into the image. Kubernetes has two objects for them:

| | ConfigMap | Secret |
|---|---|---|
| For | Normal settings | Passwords, keys |
| Example | `LOG_LEVEL=info` | `API_KEY=...` |
| Is it encrypted? | No | **Not by itself.** It is only written in base64, which everybody can read. |

```yaml file=config.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: shop-config
data:
  REDIS_URL: redis://redis:6379
  LOG_LEVEL: info
---
apiVersion: v1
kind: Secret
metadata:
  name: shop-secret
type: Opaque
stringData:
  API_KEY: change-me
```

In the pod, take all of them as environment variables:

```yaml
envFrom:
  - configMapRef: { name: shop-config }
  - secretRef: { name: shop-secret }
```

> [!mistake] Secrets in Git
> `base64` is not encryption. Try it: `echo Y2hhbmdlLW1l | base64 -d`. Never commit a Secret file. On AWS, keep the password in Secrets Manager, and let the **External Secrets Operator** or the Secrets Store CSI driver bring it into the cluster.

> [!note] A changed ConfigMap does not restart pods
> Environment variables are read only at the start. After a change, run `kubectl rollout restart deployment/shop-api`.

## Health checks: three questions

```arch
title: Three probes, three different questions
size: 6x1.75
node: a "Startup|Are you ready to begin?" 0.4,0.1 clock:blue
node: b "Readiness|May I send you users?" 2.5,0.1 door:green
node: c "Liveness|Are you still alive?" 4.6,0.1 shield:red
edge: a > b "then"
edge: b > c "and"
step: a | **Startup probe:** for slow apps. Until it says yes, the other two wait.
step: b | **Readiness probe:** if it says no, the pod gets **no traffic**, but it keeps running. Good when the database is gone for a moment.
step: c | **Liveness probe:** if it says no, Kubernetes **restarts** the container. Good when a program hangs.
```

```yaml
readinessProbe:
  httpGet: { path: /ready, port: 8080 }
  periodSeconds: 5
livenessProbe:
  httpGet: { path: /health, port: 8080 }
  initialDelaySeconds: 10
  periodSeconds: 10
  failureThreshold: 3
```

> [!mistake] The database in the liveness check
> Your `/health` asks the database. The database is slow for one minute. All pods say "I am sick", and Kubernetes restarts **all of them** at the same time. A small problem becomes a big one. Liveness must check **only the app itself**. Ask about the database in readiness.

## Requests and limits

```yaml
resources:
  requests: { cpu: 100m, memory: 128Mi }
  limits: { memory: 256Mi }
```

| | Request | Limit |
|---|---|---|
| Meaning | "Reserve this for me" | "Never more than this" |
| Used for | Choosing a node | Stopping a greedy app |
| CPU over it | Allowed when the node has free CPU | The app becomes slow |
| Memory over it | Allowed until the limit | The container is **killed**: `OOMKilled` |

`100m` CPU is one tenth of a CPU. `128Mi` is 128 mebibytes.

> [!cost] Requests are your bill
> You pay for nodes, and nodes are filled by **requests**, not by real use. If 50 pods ask for 1 CPU each and use 0.05, you pay for 50 CPUs and use 2.5. Look at the real use with `kubectl top pods`, and set the request a little above it.

**A good start:** set requests for CPU and memory, set a limit for memory, and leave the CPU limit out unless you share the cluster with strangers.

## Grow by itself: the autoscaler

The **HPA** (Horizontal Pod Autoscaler) changes the number of pods:

```yaml file=hpa.yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: shop-api
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: shop-api
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 60
```

It means: keep the CPU at about 60% **of the request**. Without a CPU request, the HPA cannot calculate anything.

It needs the **metrics server**. In kind, install it like this:

```bash
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
kubectl patch -n kube-system deployment metrics-server --type=json \
  -p '[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
kubectl top pods
```

There are two kinds of growing:

| | Grows | Tool |
|---|---|---|
| More **pods** | When the app has more work | HPA, or KEDA for queues |
| More **nodes** | When the pods have no place | Karpenter, Cluster Autoscaler, EKS Auto Mode |

## Safe settings for the container

```yaml
securityContext:
  runAsNonRoot: true
  runAsUser: 1000
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities: { drop: [ALL] }
```

This says: do not run as root, do not get more rights later, do not write to the disk of the container. If an attacker comes in, they can do very little.

You can force this for a whole namespace:

```bash
kubectl create namespace prod
kubectl label namespace prod pod-security.kubernetes.io/enforce=restricted
```

## Do not lose all pods at once

Before a node is updated, Kubernetes moves its pods away. A **PodDisruptionBudget** says how many must stay:

```yaml file=pdb.yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: shop-api
spec:
  minAvailable: 1
  selector:
    matchLabels: { app: shop-api }
```

And spread the copies over zones:

```yaml
topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: topology.kubernetes.io/zone
    whenUnsatisfiable: ScheduleAnyway
    labelSelector:
      matchLabels: { app: shop-api }
```

## Everything together

This is a Deployment that you can use in production. Compare it with the first one:

```yaml file=deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shop-api
  labels: { app: shop-api }
spec:
  replicas: 3
  selector:
    matchLabels: { app: shop-api }
  strategy:
    rollingUpdate: { maxUnavailable: 0, maxSurge: 1 }
  template:
    metadata:
      labels: { app: shop-api }
    spec:
      automountServiceAccountToken: false
      terminationGracePeriodSeconds: 30
      topologySpreadConstraints:
        - maxSkew: 1
          topologyKey: topology.kubernetes.io/zone
          whenUnsatisfiable: ScheduleAnyway
          labelSelector:
            matchLabels: { app: shop-api }
      containers:
        - name: api
          image: shop-api:v1
          ports:
            - containerPort: 8080
          envFrom:
            - configMapRef: { name: shop-config }
            - secretRef: { name: shop-secret }
          readinessProbe:
            httpGet: { path: /ready, port: 8080 }
            periodSeconds: 5
          livenessProbe:
            httpGet: { path: /health, port: 8080 }
            initialDelaySeconds: 10
          resources:
            requests: { cpu: 100m, memory: 128Mi }
            limits: { memory: 256Mi }
          securityContext:
            runAsNonRoot: true
            runAsUser: 1000
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities: { drop: [ALL] }
```

`maxUnavailable: 0` means: during an update, never have fewer pods than wanted.

## Who may do what: RBAC

People and programs in the cluster have roles too:

| Object | Meaning |
|---|---|
| **Role** | A list of allowed actions in one namespace |
| **RoleBinding** | Gives the role to a person or a service account |
| **ClusterRole** | The same for the whole cluster |

```bash
kubectl create role reader --verb=get,list,watch --resource=pods,pods/log -n prod
kubectl create rolebinding omar-reads --role=reader --user=omar -n prod
kubectl auth can-i delete pods -n prod --as omar
```

```output
no
```

> [!exercise] Make it sick
> 1. Apply `config.yaml` and `deployment.yaml` in your kind cluster.
> 2. Stop the database: `kubectl scale deployment redis --replicas 0`.
> 3. Look at `kubectl get pods`. The column READY changes to `0/1`, but **RESTARTS** stays 0. Why?
> 4. Start the database again.
>
> **Answer:** readiness fails, so there is no traffic. Liveness is fine, so there is no restart. That is exactly what you want.

## Summary

- ConfigMap for settings, Secret for passwords, and never a Secret in Git.
- Readiness decides about traffic, liveness decides about a restart.
- Requests reserve space and decide your cost. Too much memory use kills the container.
- The HPA adds pods. Karpenter adds nodes.
- Run as a normal user, with a read-only disk.

```quiz
Q: The database is down for a minute. Which probe should fail, readiness or liveness?
A: Readiness. The pod gets no traffic but is not restarted.
Q: What does OOMKilled mean?
A: The container used more memory than its limit and was stopped.
Q: Is a Kubernetes Secret encrypted when you look at the YAML?
A: No. It is base64, which anybody can decode.
Q: The HPA shows `<unknown>` for CPU. Name two possible reasons.
A: No CPU request in the pod, or the metrics server is missing.
```
