# Project 8: Kubernetes on Your Laptop

A real system in a real cluster, for zero dollars: an API with several copies, a Redis that keeps its data, settings for test and production, automatic scaling, and a new version without a pause. Then you kill things, and watch Kubernetes repair them.

| | |
|---|---|
| **Time** | 2 hours |
| **Cost** | $0 |
| **You need** | Docker, `kubectl`, `kind`, 4 GB of free memory |
| **You learn** | Everything from the Kubernetes chapters, in one piece, and Kustomize |

```arch
title: What you build
size: 6.4x3.3
group: "kind cluster on your laptop" 1.3,0 5.1x3.3 k8s
group: "namespace shop-prod" 1.45,0.35 4.8x2.8 soft
node: u "You|localhost:8080" 0,1 browser:blue
node: s "Service|api" 1.7,1 network:k8s
node: a1 "Pod|api" 3.2,0.5 container:k8s
node: a2 "Pod|api" 3.2,1.9 container:k8s
node: r "StatefulSet|redis-0" 4.9,0.5 db:red
node: v "Volume|1 GB" 4.9,1.9 disk:orange
edge: u > s
edge: s > a1
edge: s > a2
edge: a1 > r
edge: a2 > r
edge: r > v
step: u > s | Port 8080 of your laptop goes into the cluster, to the **Service**.
step: s > a1 | The Service gives each request to one **healthy** Pod.
step: a1 > r | The Pods count the visits in **Redis**. A NetworkPolicy lets only the API talk to it.
step: r > v | Redis writes to a **volume**. The data stays when the Pod dies.
```

## Step 1: a cluster with an open port

```yaml file=k8s-shop/kind.yaml
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
name: shop
nodes:
  - role: control-plane
    extraPortMappings:
      - containerPort: 30080
        hostPort: 8080
        listenAddress: 127.0.0.1
  - role: worker
  - role: worker
```

```bash
cd k8s-shop
kind create cluster --config kind.yaml
kubectl get nodes
```

Three nodes. Each is a container on your laptop.

Now the image. Take the folder `shop-api` from [the Docker chapter](#/ch/docker-deep), build two versions, and put them into the cluster:

```bash
docker build -t shop-api:base ../shop-api
for V in v1 v2; do
  printf "FROM shop-api:base\nENV VERSION=$V\n" | docker build -t shop-api:$V -
done
kind load docker-image shop-api:v1 shop-api:v2 --name shop
```

## Step 2: the base

**Kustomize** is built into `kubectl`. You write the YAML once (the **base**), and then only the differences for each environment (an **overlay**). It is simpler than Helm, because there are no templates.

```text
k8s-shop/
  base/          api.yaml  redis.yaml  policy.yaml  kustomization.yaml
  overlays/
    test/        kustomization.yaml
    prod/        kustomization.yaml  scale.yaml
```

```yaml file=k8s-shop/base/api.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 1
  selector:
    matchLabels: { app: api }
  strategy:
    rollingUpdate: { maxUnavailable: 0, maxSurge: 1 }
  template:
    metadata:
      labels: { app: api }
    spec:
      securityContext:
        runAsNonRoot: true
        runAsUser: 1000
        seccompProfile: { type: RuntimeDefault }
      containers:
        - name: api
          image: shop-api:v1
          ports: [{ name: http, containerPort: 8080 }]
          envFrom: [{ configMapRef: { name: api } }]
          resources:
            requests: { cpu: 50m, memory: 64Mi }
            limits: { memory: 128Mi }
          startupProbe:
            httpGet: { path: /health, port: http }
            periodSeconds: 1
            failureThreshold: 30
          readinessProbe:
            httpGet: { path: /ready, port: http }
            periodSeconds: 3
          livenessProbe:
            httpGet: { path: /health, port: http }
          lifecycle:
            preStop: { sleep: { seconds: 5 } }
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities: { drop: [ALL] }
---
apiVersion: v1
kind: Service
metadata:
  name: api
spec:
  type: ClusterIP
  selector: { app: api }
  ports: [{ name: http, port: 80, targetPort: http }]
```

The line `preStop: sleep 5` is small and important. When a Pod must stop, it waits 5 seconds. In this time, the Service learns that it should send no more requests there. Without it, some users get errors during each update.

```yaml file=k8s-shop/base/redis.yaml
apiVersion: v1
kind: Service
metadata:
  name: redis
spec:
  clusterIP: None
  selector: { app: redis }
  ports: [{ port: 6379 }]
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: redis
spec:
  serviceName: redis
  replicas: 1
  selector:
    matchLabels: { app: redis }
  template:
    metadata:
      labels: { app: redis }
    spec:
      securityContext: { fsGroup: 999, runAsUser: 999, runAsNonRoot: true }
      containers:
        - name: redis
          image: redis:8
          args: ["redis-server", "--appendonly", "yes"]
          ports: [{ containerPort: 6379 }]
          resources:
            requests: { cpu: 50m, memory: 64Mi }
            limits: { memory: 256Mi }
          readinessProbe:
            exec: { command: ["redis-cli", "ping"] }
          volumeMounts: [{ name: data, mountPath: /data }]
  volumeClaimTemplates:
    - metadata: { name: data }
      spec:
        accessModes: [ReadWriteOnce]
        resources: { requests: { storage: 1Gi } }
```

```yaml file=k8s-shop/base/policy.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: redis-only-from-api
spec:
  podSelector:
    matchLabels: { app: redis }
  policyTypes: [Ingress]
  ingress:
    - from: [{ podSelector: { matchLabels: { app: api } } }]
      ports: [{ port: 6379 }]
```

```yaml file=k8s-shop/base/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [api.yaml, redis.yaml, policy.yaml]
configMapGenerator:
  - name: api
    literals:
      - REDIS_URL=redis://redis:6379
```

> [!tip] What does configMapGenerator do?
> It makes a ConfigMap with a hash in its name, such as `api-7g2k9m`. If you change a value, the name changes, and Kubernetes starts new Pods by itself. This solves the old problem "I changed the config, but nothing happened".

## Step 3: test and production

```yaml file=k8s-shop/overlays/test/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: shop-test
resources: [../../base]
```

```yaml file=k8s-shop/overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: shop-prod
resources: [../../base, scale.yaml]
images:
  - name: shop-api
    newTag: v1
patches:
  - target: { kind: Service, name: api }
    patch: |
      - op: replace
        path: /spec/type
        value: NodePort
      - op: add
        path: /spec/ports/0/nodePort
        value: 30080
  - target: { kind: Deployment, name: api }
    patch: |
      - op: remove
        path: /spec/replicas
```

We remove `replicas`, because in production the autoscaler decides.

```yaml file=k8s-shop/overlays/prod/scale.yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: api }
  minReplicas: 2
  maxReplicas: 6
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: { type: Utilization, averageUtilization: 60 }
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: api
spec:
  minAvailable: 1
  selector:
    matchLabels: { app: api }
```

Look at the result before you send it, then compare it with the cluster, then apply:

```bash
kubectl kustomize overlays/prod | less
kubectl create namespace shop-test
kubectl create namespace shop-prod
kubectl apply -k overlays/test
kubectl apply -k overlays/prod
kubectl -n shop-prod rollout status deployment/api
curl localhost:8080
```

```output
{"visits":1,"version":"v1","host":"api-5d8f7c9b6d-2xkqp"}
```

The autoscaler needs numbers. Install the metrics server. The second command is only for kind:

```bash
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
kubectl patch deployment metrics-server -n kube-system --type json \
  -p '[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
kubectl -n shop-prod get hpa --watch
```

## Step 4: break it

Keep this running in a second terminal. It shows a dot for each good answer:

```bash
while true; do
  curl -sf -m 2 localhost:8080 > /dev/null && printf . || printf X
  sleep 0.2
done
```

| Try this | What should happen |
|---|---|
| `kubectl -n shop-prod delete pod -l app=api` | New Pods start at once. In our test: only dots, although **all** Pods were killed. The old ones answer 5 seconds longer, and the new ones are ready before that. |
| Delete only **one** Pod by its name | Only dots |
| `kubectl -n shop-prod delete pod redis-0` | `X` for some seconds, then it goes on. The visit counter did **not** start at 1 again. |
| `docker stop shop-worker` | A "server" dies. After about 5 minutes, the Pods of the API start on another node. Kubernetes waits first, in case the node comes back. If **Redis** was on this node, it cannot move, because its disk is there. Then `docker start shop-worker` repairs it. |

> [!mistake] The bug that this test found in our own app
> The first version of `shop-api` had no `try` around the Redis call. When Redis died in the middle of a request, the **whole app** crashed. No unit test saw it. Killing Redis under load showed it in one minute. This is why we break things.

> [!note] Do you want to see an X?
> Remove `preStop` and the readiness check, apply, and delete the Pods again. Now you see what these few lines do for your users.

## Step 5: a new version, and back

Change `newTag: v1` to `newTag: v2` in the prod overlay:

```bash
kubectl diff -k overlays/prod
kubectl apply -k overlays/prod
kubectl -n shop-prod rollout status deployment/api
```

Look at the dots: no `X`. Now a bad version. Write `newTag: v99`, which does not exist, and apply:

```bash
kubectl -n shop-prod get pods
```

```output
NAME                   READY   STATUS             RESTARTS   AGE
api-5d8f7c9b6d-2xkqp   1/1     Running            0          3m
api-5d8f7c9b6d-9wz4t   1/1     Running            0          3m
api-7c6b5d4f8-lm2vn    0/1     ImagePullBackOff   0          20s
redis-0                1/1     Running            0          9m
```

The users notice nothing, because `maxUnavailable: 0` keeps the old Pods until the new ones are ready. Go back:

```bash
kubectl -n shop-prod rollout undo deployment/api
```

And correct the file too. **Git and the cluster must say the same.** This is why teams like [GitOps](#/ch/helm-gitops): there, you only change Git.

## Step 6: make it work hard

```bash
kubectl -n shop-prod run load --image=busybox:1.37 --restart=Never -- \
  sh -c 'while true; do wget -qO- http://api > /dev/null; done'
kubectl -n shop-prod get hpa,pods --watch
```

After one or two minutes, the number of Pods grows from 2 to more. Stop the load, and after 5 minutes it goes down again:

```bash
kubectl -n shop-prod delete pod load
```

## Clean up

```bash
kind delete cluster --name shop
```

> [!exercise] Go further
> 1. Put the folder in Git, install Argo CD, and let it deploy the overlay `prod`.
> 2. Replace the NodePort with a Gateway.
> 3. Install kube-prometheus-stack, and draw the visits.
> 4. Use this for your portfolio: a README with the picture, and a small video of the dots during an update.
>
> **Hints:** 1. The Application points to the folder of the overlay. Your cluster on the laptop can read a public repository without a login. 2. The `HTTPRoute` points to the same Service as before. 3. The app needs `/metrics`, and the cluster a `ServiceMonitor` whose label `release` fits to the Helm release. 4. The first ten seconds of the video must show the dots during the update.

## Summary

- kind gives you a real cluster with several nodes on your laptop.
- Kustomize: one base, small differences for each environment.
- Probes, `preStop` and `maxUnavailable: 0` together make updates without errors.
- StatefulSet and volume keep the data when a Pod dies.
- Breaking things on purpose teaches more than any video.

```quiz
Q: What is the difference between Helm and Kustomize?
A: Helm uses templates with values and has releases. Kustomize takes normal YAML and adds small changes. It is built into kubectl.
Q: Why is preStop with a short sleep useful?
A: The Service gets time to stop sending requests to the Pod, so users see no errors.
Q: Why do we remove replicas in production?
A: The autoscaler decides the number. If the file also has a number, each apply would reset it.
```
