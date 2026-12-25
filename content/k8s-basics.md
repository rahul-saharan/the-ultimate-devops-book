# Kubernetes From Zero, on Your Own Laptop

Your app runs in one container. Now you want ten copies on five servers, new versions without a pause, and broken copies replaced by themselves. **Kubernetes** does this. People write it **K8s**, because there are 8 letters between K and s.

You do not need AWS for this chapter. Everything runs on your computer and costs nothing.

> [!note] Do you need Kubernetes?
> For your own small app, usually not: [ECS](#/ch/ecs-fargate) is simpler. For a **job**, very often yes. In a study of 6,645 job ads for DevOps and platform engineers in 2026, 59% asked for it.

## The big idea: say what you want

You do not tell Kubernetes *how* to do something. You write what you **want**: "three copies of version 2". Kubernetes looks at what is there, and changes it until it is right. It never stops looking.

If a server dies at night, two copies are missing. Kubernetes sees "I should have three, but I have one" and starts two new ones. You sleep.

> [!key] Wanted and real
> This loop is called **reconciliation**: compare what is wanted with what is real, and repair the difference. Understand this, and you understand Kubernetes.

## What is inside a cluster?

```arch
title: A Kubernetes cluster
size: 6x3.7
group: "Control plane: the brain" 1.3,0 4.7x1.35 k8s
group: "Node 1: a server" 1.3,1.45 2.3x2.2 soft
group: "Node 2: a server" 3.7,1.45 2.3x2.2 soft
node: u "You|kubectl" 0,0.2 terminal:blue
node: api "API server|the front door" 1.6,0.2 k8s:k8s
node: et "etcd|the memory" 3.1,0.2 db:k8s
node: sch "Scheduler|chooses a node" 4.7,0.2 search:k8s
node: p1 "Pod|shop-api" 1.45,1.9 container:green
node: p2 "Pod|redis" 2.45,1.9 container:red
node: p3 "Pod|shop-api" 3.85,1.9 container:green
node: p4 "Pod|shop-api" 4.85,1.9 container:green
edge: u > api "I want 3"
edge: api > et
edge: api > p1 bt
step: u > api | You send a file to the **API server**: "I want three copies of shop-api."
step: api > et | It saves your wish in **etcd**, the memory of the cluster.
step: sch | The **scheduler** looks for servers with enough free CPU and memory, and gives each pod a place.
step: api > p1 | On each node, a helper named **kubelet** starts the containers and reports back.
```

| Word | In simple words |
|---|---|
| **Cluster** | All servers together |
| **Node** | One server |
| **Pod** | The smallest thing. One container, sometimes with a helper container. |
| **Deployment** | "Always keep N copies of this pod" |
| **Service** | One fixed address for a group of pods |
| **Namespace** | A folder, for example `test` and `prod` |
| **kubectl** | The command that talks to the cluster |

## Start a cluster on your laptop

You need Docker ([how to install it](#/ch/your-computer)) and two small programs. `kubectl` talks to the cluster. **kind** means "Kubernetes in Docker": each node is a container.

On Linux or Windows with WSL:

```bash
VERSION=$(curl -Ls https://dl.k8s.io/release/stable.txt)
curl -Lo kubectl "https://dl.k8s.io/release/$VERSION/bin/linux/amd64/kubectl"
curl -Lo kind https://kind.sigs.k8s.io/dl/latest/kind-linux-amd64
sudo install kubectl kind /usr/local/bin/
```

On a Mac: `brew install kubectl kind`. Is your Linux computer an ARM computer (`uname -m` says `aarch64`)? Then write `arm64` instead of `amd64`.

Now start the cluster:

```bash
kind create cluster --name book
kubectl get nodes
```

```output
NAME                 STATUS   ROLES           AGE   VERSION
book-control-plane   Ready    control-plane   40s   v1.37.0
```

Build the image from [the Docker chapter](#/ch/docker-deep), and put it into the cluster:

```bash
docker build -t shop-api:v1 .
kind load docker-image shop-api:v1 --name book
```

## The first deployment

First the database, then the app. Write both into one file. The line `---` separates them.

```yaml file=shop.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: redis
spec:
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
          ports:
            - containerPort: 6379
---
apiVersion: v1
kind: Service
metadata:
  name: redis
spec:
  selector: { app: redis }
  ports:
    - port: 6379
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shop-api
spec:
  replicas: 3
  selector:
    matchLabels: { app: shop-api }
  template:
    metadata:
      labels: { app: shop-api }
    spec:
      containers:
        - name: api
          image: shop-api:v1
          ports:
            - containerPort: 8080
          env:
            - name: REDIS_URL
              value: redis://redis:6379
            - name: VERSION
              value: v1
---
apiVersion: v1
kind: Service
metadata:
  name: shop-api
spec:
  selector: { app: shop-api }
  ports:
    - port: 80
      targetPort: 8080
```

```bash
kubectl apply -f shop.yaml
kubectl get pods
```

```output
NAME                        READY   STATUS    RESTARTS   AGE
redis-6b8f7c9d4-x2k8p       1/1     Running   0          12s
shop-api-5f6d8b7c9-4hj2k    1/1     Running   0          12s
shop-api-5f6d8b7c9-8sdf3    1/1     Running   0          12s
shop-api-5f6d8b7c9-zq9wl    1/1     Running   0          12s
```

Open a way from your laptop to the service:

```bash
kubectl port-forward service/shop-api 8080:80
```

Now `curl http://localhost:8080` answers.

### How to read such a file

Every Kubernetes file has the same four parts:

| Part | Question |
|---|---|
| `apiVersion` and `kind` | **What** is it? A Deployment, a Service... |
| `metadata` | What is its **name**, and which labels does it have? |
| `spec` | What do I **want**? |
| `status` | What is **real**? Kubernetes writes this, not you. |

### Labels hold everything together

How does the Service know its pods? By **labels**. The Service says: "All pods with `app: shop-api`". A Deployment finds its pods in the same way.

```arch
title: The label is the glue
size: 6x3.1
node: d "Deployment|wants 3" 0.1,1.05 files:blue
node: p1 "Pod|app: shop-api" 2.2,0 container:green
node: p2 "Pod|app: shop-api" 2.2,1.05 container:green
node: p3 "Pod|app: shop-api" 2.2,2.1 container:green
node: s "Service|app: shop-api" 4.4,1.05 split:purple
edge: d > p1
edge: d > p2
edge: d > p3
edge: s > p1
edge: s > p2
edge: s > p3
```

> [!mistake] One wrong letter in a label
> The Service has `app: shop-api`, and the pods have `app: shopapi`. There is no error message. The Service simply has no pods, and nothing answers. Check with `kubectl get endpointslices`.

## Break it and watch

Delete a pod and look at once:

```bash
kubectl delete pod -l app=shop-api --wait=false
kubectl get pods -w
```

New pods appear in seconds. Press <kbd>Ctrl</kbd> + <kbd>C</kbd> to stop watching.

Change the number of copies:

```bash
kubectl scale deployment shop-api --replicas 5
```

> [!tip] Better in the file
> `kubectl scale` is good for an experiment. In real life, change `replicas` in the file, commit it to Git, and `kubectl apply` again. Then the file and the cluster are always the same.

## A new version without a pause

```bash
docker build -t shop-api:v2 .
kind load docker-image shop-api:v2 --name book
kubectl set image deployment/shop-api api=shop-api:v2
kubectl rollout status deployment/shop-api
```

Kubernetes starts a new pod, waits until it is ready, and then stops an old one. Step by step, until all are new. This is a **rolling update**.

The new version is bad? Go back:

```bash
kubectl rollout undo deployment/shop-api
kubectl rollout history deployment/shop-api
```

## Ten commands for every day

| Command | What it does |
|---|---|
| `kubectl get pods` | List pods. Also: `deployments`, `services`, `nodes`, `all` |
| `kubectl get pods -A` | In all namespaces |
| `kubectl describe pod NAME` | Everything about one pod. **Read the events at the end.** |
| `kubectl logs NAME` | Logs. `-f` follows, `--previous` shows the crashed one. |
| `kubectl exec -it NAME -- bash` | A shell inside the container |
| `kubectl apply -f FILE` | Make it like the file |
| `kubectl delete -f FILE` | Delete everything from the file |
| `kubectl diff -f FILE` | What would change? |
| `kubectl explain deployment.spec` | Help for a field |
| `kubectl config get-contexts` | Which cluster am I talking to? |

> [!warning] Which cluster?
> Many people deleted something in production because they thought they were in the test cluster. Check `kubectl config current-context` before each `delete`. Put the name of the cluster into your prompt, for example with the tool `kube-ps1`.

## Clean up

```bash
kind delete cluster --name book
```

Keep it if you continue with [Inside Kubernetes](#/ch/k8s-inside) now.

> [!exercise] Play for fifteen minutes
> 1. Start the cluster and the shop.
> 2. Scale to 10 copies. Look at `kubectl get pods -o wide`.
> 3. Call the address ten times. Look at `host` in the answer. Why does it stay the same with `port-forward`?
> 4. Change the label of the Service to something wrong, apply, and see what happens. Repair it.
>
> **Answers:** 2. The Pods are on different nodes, if you have more than one. 3. `port-forward` connects you to **one** Pod only, also when you name the Service. A request inside the cluster goes through the Service and reaches all of them. 4. `kubectl get endpointslices` shows no address for the Service. All Pods are `Running`, and nothing reports an error, but nobody can reach the shop. A Service with a wrong label is one of the most common mistakes in Kubernetes.

## Summary

- You write what you want. Kubernetes makes it real, and repairs it again and again.
- A Deployment keeps N pods. A Service gives them one address. Labels connect the two.
- `get`, `describe`, `logs`, `apply` are 80% of the work.
- Rolling updates change versions without a pause, and `rollout undo` goes back.

```quiz
Q: A server with two of your pods dies. What does Kubernetes do?
A: It sees that pods are missing, and starts new ones on other nodes.
Q: What does a Service do?
A: It gives a group of pods one fixed name and address, and shares the traffic between them.
Q: How does a Service find its pods?
A: By their labels.
Q: Which command do you run before you delete something?
A: kubectl config current-context, to see which cluster you are using.
```
