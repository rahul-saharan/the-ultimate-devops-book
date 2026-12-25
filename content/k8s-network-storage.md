# Kubernetes: Network and Storage

Two questions are left. How do users from the internet reach my pods? And where do I keep data, when pods come and go?

## Part 1: how traffic comes in

Pods get a new IP address each time. So nobody talks to a pod directly. There is always a **Service** in front.

| Type of Service | Who can reach it | Use it for |
|---|---|---|
| **ClusterIP** (the default) | Only inside the cluster | Databases, internal APIs |
| **NodePort** | Everybody who can reach a node, on a high port such as 30080 | Tests |
| **LoadBalancer** | The internet. The cloud creates a load balancer. | One service with its own address |

> [!cost] One load balancer for each service?
> Each Service of type `LoadBalancer` on AWS creates a real load balancer, from about $16 a month. Ten services: $160. Use **one** entry for all, as you see next.

### Names inside the cluster

Kubernetes has its own DNS. A service is reachable as:

```text
redis                              in the same namespace
redis.shop                         in the namespace "shop"
redis.shop.svc.cluster.local       the full name
```

### One door for many services

```arch
title: One entry, many services
size: 6x3
group: "Cluster" 1.4,0 4.6x3 k8s
node: u "Users" 0,1.05 users
node: g "Gateway|one load balancer" 1.7,1.05 split:purple
node: s1 "Service|shop-api" 3.3,0.25 network:blue
node: s2 "Service|website" 3.3,1.75 network:blue
node: p1 "Pods" 4.8,0.25 containers:green
node: p2 "Pods" 4.8,1.75 containers:green
edge: u > g "HTTPS"
edge: g > s1 "/api"
edge: g > s2 "/"
edge: s1 > p1
edge: s2 > p2
step: u > g | All users come to one address. HTTPS ends here.
step: g > s1 | The path starts with `/api`? Then the request goes to the service `shop-api`.
step: g > s2 | Everything else goes to the website.
step: s1 > p1 | The Service shares the requests between the healthy pods.
```

There are two ways to write this:

| | Ingress | Gateway API |
|---|---|---|
| Age | Old, very common | New, the future |
| What it can do | Simple rules. The rest is in special notes for each product. | Paths, headers, shares of traffic, all in the standard |
| You need | An Ingress controller | A Gateway controller |

> [!warning] Ingress NGINX is retired
> For many years, most clusters used the controller **Ingress NGINX**. The project ended in March 2026: no more updates, also not for security problems. If you see it at work, plan the move. Good choices are the **AWS Load Balancer Controller** on EKS, or Envoy Gateway, NGINX Gateway Fabric, Traefik and others with the **Gateway API**. The `Ingress` object itself still exists.

### Hands-on: Gateway API in kind

Install a controller (here Envoy Gateway):

```bash
helm install eg oci://docker.io/envoyproxy/gateway-helm --version v1.10.1 \
  -n envoy-gateway-system --create-namespace --wait
```

Then the door and the rules:

```yaml file=gateway.yaml
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata:
  name: eg
spec:
  controllerName: gateway.envoyproxy.io/gatewayclass-controller
---
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: web
spec:
  gatewayClassName: eg
  listeners:
    - name: http
      protocol: HTTP
      port: 80
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: shop-api
spec:
  parentRefs:
    - name: web
  rules:
    - matches:
        - path: { type: PathPrefix, value: /api }
      filters:
        - type: URLRewrite
          urlRewrite:
            path: { type: ReplacePrefixMatch, replacePrefixMatch: / }
      backendRefs:
        - name: shop-api
          port: 80
```

```bash
kubectl apply -f gateway.yaml
kubectl wait --for=condition=Accepted gateway/web --timeout=60s
SVC=$(kubectl get service -n envoy-gateway-system \
  -l gateway.envoyproxy.io/owning-gateway-name=web -o jsonpath='{.items[0].metadata.name}')
kubectl port-forward -n envoy-gateway-system "service/$SVC" 8888:80
```

In a second terminal: `curl http://localhost:8888/api`. On EKS you do not need `port-forward`. The cloud gives the gateway a public address.

A **canary** is now easy. Send 10% to version 2:

```yaml
backendRefs:
  - { name: shop-api, port: 80, weight: 90 }
  - { name: shop-api-v2, port: 80, weight: 10 }
```

### Walls inside the cluster

By default, **every pod can talk to every pod**. If somebody breaks into the website, they can reach the database. A **NetworkPolicy** is a security group for pods:

```yaml file=policy.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: redis-only-from-api
spec:
  podSelector:
    matchLabels: { app: redis }
  policyTypes: [Ingress]
  ingress:
    - from:
        - podSelector:
            matchLabels: { app: shop-api }
      ports:
        - port: 6379
```

> [!mistake] A policy that nobody reads
> The cluster needs a network plugin that enforces policies. If it does not have one, Kubernetes accepts the file, and nothing happens. On EKS, turn on network policies in the VPC CNI settings. Always test: can a wrong pod still connect?

## Part 2: data that stays

The disk of a container is empty after each restart. For data you need a **volume**. Three objects work together:

| Object | In simple words | Who makes it |
|---|---|---|
| **StorageClass** | A kind of disk in the menu: "gp3" | The administrator |
| **PersistentVolumeClaim** (PVC) | An order: "20 GB of gp3, please" | You |
| **PersistentVolume** (PV) | The real disk | Kubernetes, automatically |

For databases, use a **StatefulSet** and not a Deployment. Each pod has a fixed name (`redis-0`) and keeps its own disk.

```yaml file=redis.yaml
apiVersion: v1
kind: Service
metadata:
  name: redis
spec:
  clusterIP: None
  selector: { app: redis }
  ports:
    - port: 6379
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
      containers:
        - name: redis
          image: redis:8
          args: ["redis-server", "--appendonly", "yes"]
          ports:
            - containerPort: 6379
          volumeMounts:
            - { name: data, mountPath: /data }
  volumeClaimTemplates:
    - metadata:
        name: data
      spec:
        accessModes: [ReadWriteOnce]
        resources:
          requests:
            storage: 1Gi
```

Replace the old Redis (delete the old Deployment and Service first) and test it:

```bash
kubectl delete deployment/redis service/redis
kubectl apply -f redis.yaml
kubectl rollout status statefulset/redis
kubectl exec redis-0 -- redis-cli set color blue
kubectl delete pod redis-0
kubectl wait --for=condition=Ready pod/redis-0 --timeout=60s
kubectl exec redis-0 -- redis-cli get color
kubectl get pvc
```

```output
blue
```

The pod is new, the data is old. That is what we want.

| Access mode | Meaning | On AWS |
|---|---|---|
| **ReadWriteOnce** | One node at a time | EBS disk |
| **ReadWriteMany** | Many nodes at a time | EFS |

> [!cost] Disks stay when pods go
> When you delete a StatefulSet, its PVCs **stay**, and you pay for the disks. Also when you delete a whole EKS cluster, EBS disks and load balancers can stay behind. Delete the PVCs and services **before** the cluster.

### Should a database live in Kubernetes?

| For | Against |
|---|---|
| Test environments: fast and cheap | Backups, updates and failover are your job |
| You have a team that knows it well | RDS does all of this for you |

For most teams: apps in Kubernetes, and the production database in **RDS**.

> [!exercise] Test the wall
> 1. Apply `policy.yaml`.
> 2. Start a stranger: `kubectl run test --rm -it --image=busybox --restart=Never -- nc -zv -w 3 redis 6379`.
> 3. Is it blocked? New versions of kind enforce policies. If yours does not, you see `open`.
>
> **What you should see:** `nc: redis (10.96.…:6379): Connection timed out`. It is a timeout, not "refused": the packets disappear. Now give the stranger the right label, and it may enter: `kubectl run test --rm -it --image=busybox --restart=Never --labels=app=shop-api -- nc -zv -w 3 redis 6379`. So a NetworkPolicy trusts labels. Whoever may create Pods can also set labels.

## Summary

- ClusterIP is for inside, LoadBalancer for one service, a Gateway for many.
- Ingress NGINX is retired. Learn the Gateway API.
- All pods can talk to each other until you add a NetworkPolicy.
- PVC orders a disk. StatefulSets give each pod its own disk and name.
- Disks and load balancers can stay after you delete the app. Check the bill.

```quiz
Q: You have ten services that need the internet. Ten LoadBalancer services?
A: Better one Gateway (or Ingress) that sends each path or host to the right service.
Q: What is the difference between a PVC and a PV?
A: The PVC is the order for a disk. The PV is the real disk.
Q: Can every pod talk to the database by default?
A: Yes. You must add a NetworkPolicy, and the network plugin must support it.
```
