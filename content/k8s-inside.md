# Inside Kubernetes: What Happens After "apply"

You type `kubectl apply`, and some seconds later your app runs on three servers. Who did that? If you know the answer, Kubernetes stops being magic, and you find errors much faster. We follow one command from your keyboard to the running container, and at the end we write our **own** small controller.

You need the cluster from [Kubernetes Basics](#/ch/k8s-basics).

## The one idea: loops that never stop

Kubernetes is a group of small programs. Each of them does the same thing, forever:

```mermaid
flowchart LR
  A["Look:<br/>what is wanted?"] --> B["Look:<br/>what is there?"]
  B --> C{"Different?"}
  C -->|yes| D["Do one small step"]:::hl
  C -->|no| A
  D --> A
```

This is called a **reconcile loop** or **controller**. The heating at home works in the same way: you say 21 degrees, and it does not matter **why** it is cold.

> [!key] You never give orders
> You do not say "start a container". You write a **wish**: "there should be three". Loops make it true, and they do it again when a server dies at night. That is why Kubernetes repairs itself.

## The parts

| Part | Where | Job |
|---|---|---|
| **API server** | Control plane | The only door. Checks who you are, checks the file, saves it. |
| **etcd** | Control plane | The database with all wishes and all facts |
| **Controller manager** | Control plane | Many loops: for Deployments, Jobs, nodes and more |
| **Scheduler** | Control plane | Chooses a node for each new Pod |
| **kubelet** | Each node | Starts and watches the containers of this node |
| **Container runtime** | Each node | Runs containers. Usually **containerd**. |
| **kube-proxy** or the network plugin | Each node | Sends traffic for a Service to a real Pod |
| **CoreDNS** | Two Pods | Names inside the cluster |

You can see most of them. They are Pods too:

```bash
kubectl get pods -n kube-system
```

Look closely at the picture: no part talks to another part directly. Everybody talks **only to the API server**.

## The journey of one Deployment

```arch
title: From one file to a running container
size: 6.2x3.7
node: u "You" 0,0.1 terminal:blue
node: api "API server" 1.7,0.1 k8s:k8s
node: et "etcd" 0,1.3 db:k8s
node: dc "Deployment controller" 3.6,0.1 gear:teal
node: rc "ReplicaSet controller" 5.2,0.1 gear:teal
node: sc "Scheduler" 3.6,1.35 search:purple
node: kl "kubelet|on node 2" 1.7,2.5 server:orange
node: ct "Container" 3.6,2.5 container:green
edge: u > api "1. apply"
edge: api > et "2. save" bt
edge: dc > api "3. ReplicaSet" lr
edge: rc > dc
edge: sc > api "5. node 2" lr
edge: kl > api "6. any work?" tb
edge: kl > ct "7. start"
step: u > api | `kubectl` sends your file. The API server checks: Who are you? May you do this? Is the file correct?
step: api > et | It saves the wish in **etcd**. At this moment, `kubectl` says "created". **Nothing runs yet!**
step: dc > api | The Deployment controller sees a new Deployment. Its only job: make a **ReplicaSet** for this version.
step: rc > dc | The ReplicaSet controller sees: 3 Pods wanted, 0 there. It writes three Pod objects. They have no node yet, so they are *Pending*.
step: sc > api | The **scheduler** sees Pods without a node. It chooses one for each, and writes the name into the Pod.
step: kl > api | The **kubelet** on node 2 sees: "A Pod with my name!"
step: kl > ct | It pulls the image, connects the network, starts the container, and reports: *Running*.
```

Watch it live. In a first terminal:

```bash
kubectl get events --watch
```

In a second one:

```bash
kubectl create deployment web --image=nginx:alpine --replicas=2
kubectl get deployment,replicaset,pod -l app=web
```

```output
LAST SEEN   TYPE     REASON              OBJECT                      MESSAGE
0s          Normal   ScalingReplicaSet   deployment/web              Scaled up replica set web-6b7f675859 from 0 to 2
0s          Normal   SuccessfulCreate    replicaset/web-6b7f675859   Created pod: web-6b7f675859-8xk2p
0s          Normal   Scheduled           pod/web-6b7f675859-8xk2p    Successfully assigned default/web-6b7f675859-8xk2p to book-worker
0s          Normal   Pulling             pod/web-6b7f675859-8xk2p    Pulling image "nginx:alpine"
0s          Normal   Started             pod/web-6b7f675859-8xk2p    Container started
```

Each line comes from another program. So the events also tell you **who** has a problem:

| No event after… | Ask |
|---|---|
| Deployment, no Pods | The ReplicaSet: `kubectl describe rs`. Often a quota or a policy forbids it. |
| Pod is *Pending* | The scheduler: no node has enough space, or none fits the rules |
| *ContainerCreating* for a long time | The kubelet: image, network or volume |

## The owner chain

A Pod knows who made it:

```bash
kubectl get pod -l app=web \
  -o custom-columns='POD:.metadata.name,OWNER:.metadata.ownerReferences[0].kind,NAME:.metadata.ownerReferences[0].name'
```

If you delete a Pod, its owner makes a new one. If you delete the Deployment, everything below it goes too. That is why "delete the Pod" is a restart, and "delete the Deployment" is the end.

## Labels are the glue

How does a Service know its Pods? Not by name. By **label**:

```bash
kubectl expose deployment web --port=80
kubectl get endpointslices -l kubernetes.io/service-name=web
```

The Service says `selector: app=web`. A controller looks for all **ready** Pods with this label, and writes their addresses into a list, the **EndpointSlice**. The network part of each node reads the list.

Take the label away from one Pod, and see what happens:

```bash
POD=$(kubectl get pod -l app=web -o name | head -1)
kubectl label "$POD" app-
kubectl get pods --show-labels
```

The Pod still runs, but it belongs to nobody. The ReplicaSet counts only one, and starts a new one. This is a real trick in an emergency: you take a sick Pod out of the traffic, a healthy one takes its place, and you can examine the sick one in peace.

## How the scheduler decides

First it removes all nodes that do not fit. Then it gives points to the rest.

| Rule | In simple words |
|---|---|
| `resources.requests` | Is enough **reserved** space free? It does not look at the real use. |
| `nodeSelector`, `affinity` | "I want a node with a GPU" or "in zone a" |
| `taints` and `tolerations` | The node says: "Only special guests" |
| `topologySpreadConstraints` | "Do not put all my copies in one place" |
| `podAntiAffinity` | "Not next to that one" |

> [!mistake] The node is almost idle, but the Pod does not fit
> The scheduler counts **requests**, not use. If ten Pods ask for 1 CPU each and use nothing, a node with 8 CPUs is full. `kubectl describe node` shows it under **Allocated resources**.

## What if a part dies?

| Dead part | Your running apps | What does not work |
|---|---|---|
| API server | Go on | You cannot change or see anything |
| etcd | Go on | The same. Without a backup, all wishes are lost. |
| Controller manager | Go on | A dead Pod is not replaced |
| Scheduler | Go on | New Pods stay *Pending* |
| kubelet on one node | Go on for now | After about 5 minutes, its Pods are started on other nodes |
| CoreDNS | Go on | Names do not work. For users, it looks like everything is broken. |

The good news: a broken control plane does not stop your website. In EKS, AKS and GKE, the cloud takes care of the control plane for you.

## Write your own controller

A controller is only a loop. So here is one in Bash. The rule of our company: **every namespace with the label `team` must have a limit for memory.** People forget it, so a loop does it:

```bash file=controller.sh
#!/usr/bin/env bash
set -euo pipefail
echo "watching namespaces..."
while true; do
  for ns in $(kubectl get ns -l team -o jsonpath='{.items[*].metadata.name}'); do   # wanted
    if ! kubectl -n "$ns" get quota team-quota >/dev/null 2>&1; then                # there?
      kubectl -n "$ns" create quota team-quota --hard=limits.memory=4Gi,pods=20     # do it
    fi
  done
  sleep 3
done
```

Start it, and in a second terminal:

```bash
kubectl create namespace red
kubectl label namespace red team=red
sleep 4
kubectl get quota -n red
kubectl delete quota team-quota -n red
sleep 4
kubectl get quota -n red
```

You delete the quota, and four seconds later it is back. That is Kubernetes, in ten lines.

## Your own kinds of objects

Real controllers bring their own words. With a **CRD** (Custom Resource Definition), you teach the API server a new kind, for example `Certificate` or `PostgresCluster`. A CRD plus a controller that knows how to run this thing is an **operator**.

| Operator | You write | It does |
|---|---|---|
| **cert-manager** | `Certificate` | Gets and renews certificates |
| **CloudNativePG** | `Cluster` | Runs PostgreSQL with copies and backups |
| **Argo CD** | `Application` | Keeps the cluster equal to Git |
| **Prometheus Operator** | `ServiceMonitor` | Collects metrics |

See what your cluster knows: `kubectl api-resources`. And read about any field without leaving the terminal: `kubectl explain deployment.spec.strategy`.

## Clean up

```bash
kubectl delete deployment,service web
kubectl delete pod -l pod-template-hash
kubectl delete namespace red
```

The second line removes the Pod without an owner.

> [!exercise] Find the guilty program
> Create a Deployment with the image `nginx:does-not-exist`, and another one with `resources.requests.cpu: "500"`. Look only at the events. Which program reports the first problem, and which the second?
>
> **Answer:** The kubelet cannot pull the image. The scheduler finds no node with 500 CPUs.

## Summary

- Kubernetes is a group of loops that compare the wish with the reality.
- Everybody talks only to the API server. `etcd` is the memory.
- Deployment makes ReplicaSet, ReplicaSet makes Pods, scheduler chooses the node, kubelet starts the container.
- Labels connect things. Events tell you which program has a problem.
- An operator is a new kind of object with its own loop.

```quiz
Q: kubectl says "created". Is your app running?
A: Not yet. It only means that your wish was saved in etcd.
Q: The API server is down for ten minutes. What do the users of your website see?
A: Nothing special. The running containers go on. You only cannot change anything.
Q: A Pod is Pending, but the nodes are only 10% busy. Why?
A: The scheduler counts the requested CPU and memory, not the real use. The nodes may be fully reserved.
```
