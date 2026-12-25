# EKS: Kubernetes on AWS

**Kubernetes** (also written **K8s**) is a free, open-source system that runs containers on many servers. It works on every cloud and in your own data center. **EKS** (Elastic Kubernetes Service) is Kubernetes with AWS managing the difficult part.

> [!key] Read this first
> Kubernetes is powerful and hard. If your team is small and does not already know it, choose [ECS](#/ch/ecs-fargate). You can build a very large product with ECS.

## When does EKS make sense?

| Good reason | Weak reason |
|---|---|
| Your team already knows Kubernetes | "Everyone uses it" |
| You must run the same setup on AWS and in your own building | "We may change cloud one day" |
| You need tools that work only on Kubernetes | "It looks good on a CV" |
| You have dozens of services and a platform team | We have two containers |

## Words to know

| Word | Meaning | In ECS |
|---|---|---|
| **Cluster** | The whole system | Cluster |
| **Control plane** | The brain. AWS runs it. | Hidden |
| **Node** | A server that runs containers | EC2 instance |
| **Pod** | One or more containers together | Task |
| **Deployment** | Keeps a number of pods running | Service |
| **Service** | A fixed name for a group of pods | Target group |
| **Ingress** | Lets the internet in | Load balancer rules |

```arch
title: What AWS does, and what you do
size: 6.2x3.4
group: "AWS runs this: $73 a month" 0,0 2x3.2 cloud
group: "Your servers in your VPC" 2.2,0 4x3.2 vpc
group: "Node 1" 2.4,0.4 1.75x2.6 k8s
group: "Node 2" 4.3,0.4 1.75x2.6 k8s
node: cp "Control plane|the brain" 0.5,1 eks
node: a "Pod" 2.8,0.7 container:k8s
node: b "Pod" 2.8,1.8 container:k8s
node: c "Pod" 4.7,0.7 container:k8s
node: d "Pod" 4.7,1.8 container:k8s
```

## Hands-on with Auto Mode

With **EKS Auto Mode**, AWS also manages the nodes: it adds, removes and updates them. The tool `eksctl` creates everything:

```bash
eksctl create cluster --name demo --region us-east-1 --enable-auto-mode
```

This takes about 15 minutes. Then use `kubectl`, the Kubernetes command:

```yaml file=hello.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: hello
spec:
  replicas: 2
  selector:
    matchLabels: { app: hello }
  template:
    metadata:
      labels: { app: hello }
    spec:
      containers:
        - name: web
          image: 111122223333.dkr.ecr.us-east-1.amazonaws.com/hello:v1
          ports:
            - containerPort: 8080
          resources:
            requests: { cpu: 100m, memory: 128Mi }
            limits: { memory: 256Mi }
```

```bash
kubectl apply -f hello.yaml
kubectl get pods
kubectl logs deployment/hello
kubectl scale deployment hello --replicas 5
```

> [!jargon] Requests and limits
> **Request:** how much CPU and memory the pod needs. Kubernetes uses this to choose a node. **Limit:** the most it can use. `100m` means one tenth of a CPU.

## Pods need AWS access

A pod that reads S3 needs a role, the same as everything else. Use **EKS Pod Identity**: it connects one IAM role to one Kubernetes service account. Do not put access keys in the cluster.

## What does it cost?

| Item | Price |
|---|---|
| Control plane | **$0.10 per hour**, about **$73 a month** for each cluster |
| Control plane on an **old version** (extended support) | **$0.60 per hour**, about **$438 a month** |
| Nodes | Normal EC2 or Fargate price |
| Auto Mode | An extra fee on top of the EC2 price of each node |
| Load balancers, disks, NAT gateway, logs | Normal prices |

> [!cost] The old version trap
> A Kubernetes version has standard support for 14 months in EKS. After that, the price for the control plane becomes **six times higher**. Plan an upgrade at least once a year. For five forgotten clusters, the difference is about $1,825 a month.

Pay less on EKS:

- **Share one cluster** between small teams, with a namespace for each. One cluster for each developer is very expensive.
- **Set requests close to real use.** Pods that ask for 2 CPUs and use 0.1 force you to buy big nodes.
- Use **Karpenter** (built into Auto Mode) to choose cheap nodes and remove empty ones.
- Use **Spot** nodes for work that can be interrupted, and Graviton nodes.
- Turn on **split cost allocation data** to see the cost of each namespace.

## Clean up

```bash
kubectl delete -f hello.yaml
eksctl delete cluster --name demo --region us-east-1
```

Then look in the EC2 console for load balancers and disks that stayed behind.

> [!exercise] Do we need Kubernetes?
> 1. Three people, four containers, one cloud. The boss read an article about Kubernetes. What do you say?
> 2. A company has five clusters, because each team wanted its own. What do only the control planes cost?
> 3. A Pod must read from S3. Somebody gave the permission to the role of the **node**. What is the problem?
> 4. The cluster has version 1.33, and its standard support has ended. What happens to the bill?
>
> **Answers:** 1. "ECS does the same for us, with less work and no $73 a month for the cluster. If we have 30 services or need tools from the Kubernetes world, we look at it again." 2. 5 × $73 = $365 a month. One cluster with a namespace for each team is often enough. 3. **All** Pods on this node get the permission. Use Pod Identity, one role for each app. 4. The control plane costs $0.60 instead of $0.10 an hour: $438 instead of $73 a month. Update.

## Summary

- EKS is managed Kubernetes. Use it if you already need Kubernetes.
- AWS runs the control plane, and Auto Mode also runs the nodes.
- Each cluster costs about $73 a month before any app runs.
- Upgrade on time, or the control plane costs six times more.

```quiz
Q: Your team of three has two containers and does not know Kubernetes. ECS or EKS?
A: ECS with Fargate. It is simpler and has no fee per cluster.
Q: What is a pod?
A: The smallest thing Kubernetes runs: one or more containers together.
Q: What happens to the price when your cluster version is too old?
A: The control plane goes from $0.10 to $0.60 per hour.
```
