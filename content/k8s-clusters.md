# Create a Cluster Everywhere: Laptop, Own Server, AWS, Azure, Google

The files that you write for Kubernetes work on every cluster in the world. Only the **creation** of the cluster is different. This chapter shows it on seven platforms, from zero, always with the same test app and with the command to delete it all.

## Which one do I need?

| You want to | Take | Cost |
|---|---|---|
| Learn and test | **kind** on your laptop | $0 |
| Run small things on one own server | **k3s** | The server |
| Understand every screw, or pass the CKA exam | **kubeadm** | Two or three servers |
| Work in AWS | **EKS** | $73 a month for the control plane, plus nodes |
| Work in Azure | **AKS** | Control plane $0 (Free) or $73 (Standard), plus nodes |
| Work in Google Cloud | **GKE** | $73, but one small cluster is covered by a free credit, plus Pods or nodes |
| A cheap managed one | **DigitalOcean** and others | Control plane $0, nodes from about $12 a month |

The control plane costs $0.10 an hour at all three big clouds. It is never the big part of the bill. The nodes are.

```arch
title: Who does the work?
size: 6.4x3.7
group: "Own server: all of it is your work" 0,0 3x3.6 account
group: "Cloud: the brain is not your work" 3.3,0 3x3.6 region
node: c1 "Brain|k3s, kubeadm" 0.95,0.4 k8s
node: n1 "Node|you update it" 0.2,2.2 server:orange
node: n2 "Node|you update it" 1.7,2.2 server:orange
node: c2 "Brain|EKS, AKS, GKE" 4.25,0.4 k8s:green
node: n3 "Node|starts when needed" 3.5,2.2 ec2
node: n4 "Node|stops when empty" 5,2.2 ec2
edge: c1 > n1 lt
edge: c1 > n2 rt
edge: c2 > n3 lt
edge: c2 > n4 rt
step: c1 | The **control plane** is the brain. On your own server, you update it, save it and repair it.
step: n1 | The **nodes** do the work. On your own server, you buy them.
step: c2 | In the cloud, the brain has a price per hour, and the cloud repairs it at night.
step: n3 | With Auto Mode, Automatic or Autopilot, the cloud also takes care of the nodes.
```

Your YAML files are the **same** on both sides. That is the big gift of Kubernetes.

> [!warning] A forgotten cluster costs more than a forgotten server
> Cluster, nodes, load balancers, disks, NAT gateway: easily $150 a month and more. In the cloud, always set a budget alert first, and delete the cluster on the same day.

## The test app, the same for all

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
        - name: hello
          image: registry.k8s.io/e2e-test-images/agnhost:2.53
          args: [netexec, --http-port=8080]
          ports:
            - containerPort: 8080
          resources:
            requests: { cpu: 50m, memory: 64Mi }
            limits: { memory: 128Mi }
---
apiVersion: v1
kind: Service
metadata:
  name: hello
spec:
  selector: { app: hello }
  ports:
    - port: 80
      targetPort: 8080
```

Every time, you do the same three things:

```bash
kubectl apply -f hello.yaml
kubectl rollout status deployment/hello
kubectl port-forward service/hello 8080:80 &
sleep 2; curl localhost:8080/hostname; kill %1
```

The answer is the name of a Pod. `port-forward` makes a tunnel from your laptop, so you need no public address and no load balancer.

## 1. Laptop: kind

Install [kind](https://kind.sigs.k8s.io/) and `kubectl`. A cluster with three nodes:

```yaml file=kind.yaml
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
  - role: control-plane
  - role: worker
  - role: worker
```

```bash
kind create cluster --name book --config kind.yaml
kind delete cluster --name book
```

Similar tools: **minikube**, **k3d**, and the Kubernetes button in Docker Desktop.

## 2. One Linux server: k3s

**k3s** is a complete, certified Kubernetes in one small file. It needs about 2 GB of memory for the first server. It is perfect for an old computer at home or a small VPS.

```bash
curl -sfL https://get.k3s.io | sh -
sudo k3s kubectl get nodes
sudo cat /var/lib/rancher/k3s/server/node-token
```

A second computer joins with the token:

```bash
curl -sfL https://get.k3s.io | K3S_URL=https://192.168.1.10:6443 K3S_TOKEN=the-token sh -
```

To work from your laptop, copy `/etc/rancher/k3s/k3s.yaml`, and change `127.0.0.1` to the address of the server. k3s already has **Traefik** as the door for web traffic, and it can keep data on the local disk.

Delete it: `/usr/local/bin/k3s-uninstall.sh`, or on the second computer `k3s-agent-uninstall.sh`.

## 3. By hand: kubeadm

This is how clusters are really made. It is work, but you see each part. You need at least two Ubuntu servers with 2 CPUs and 2 GB of memory. On **all** servers:

```bash
sudo swapoff -a && sudo sed -i '/ swap / s/^/#/' /etc/fstab
printf 'overlay\nbr_netfilter\n' | sudo tee /etc/modules-load.d/k8s.conf
sudo modprobe -a overlay br_netfilter
echo 'net.ipv4.ip_forward = 1' | sudo tee /etc/sysctl.d/k8s.conf && sudo sysctl --system

sudo apt-get update && sudo apt-get install -y containerd apt-transport-https ca-certificates curl gpg
sudo mkdir -p /etc/containerd /etc/apt/keyrings
containerd config default | sed 's/SystemdCgroup = false/SystemdCgroup = true/' \
  | sudo tee /etc/containerd/config.toml >/dev/null
sudo systemctl restart containerd

V=v1.38
curl -fsSL "https://pkgs.k8s.io/core:/stable:/$V/deb/Release.key" \
  | sudo gpg --dearmor -o /etc/apt/keyrings/kubernetes.gpg
echo "deb [signed-by=/etc/apt/keyrings/kubernetes.gpg] https://pkgs.k8s.io/core:/stable:/$V/deb/ /" \
  | sudo tee /etc/apt/sources.list.d/kubernetes.list
sudo apt-get update && sudo apt-get install -y kubelet kubeadm kubectl
sudo apt-mark hold kubelet kubeadm kubectl
```

On the **first** server only:

```bash
sudo kubeadm init --pod-network-cidr=10.244.0.0/16
mkdir -p ~/.kube && sudo cp /etc/kubernetes/admin.conf ~/.kube/config && sudo chown "$(id -u)" ~/.kube/config
kubectl apply -f https://github.com/flannel-io/flannel/releases/latest/download/kube-flannel.yml
```

`kubeadm init` prints a `kubeadm join …` command. Run it on the other servers. After a minute, `kubectl get nodes` shows them as *Ready*.

| Step | Why |
|---|---|
| Swap off | The kubelet wants exact memory limits |
| `SystemdCgroup = true` | The kubelet and containerd must count memory in the same way. The most common mistake! |
| Flannel | Kubernetes has no Pod network of its own. You must choose one: Flannel, Calico or Cilium. |
| `apt-mark hold` | A cluster must be updated step by step, not by accident |

After that, **you** are responsible for updates, certificates, backups of etcd, and a second and third control plane. This is why most companies pay $73 a month.

## 4. AWS: EKS

`eksctl` is the easiest tool. **Auto Mode** also takes care of the nodes:

```bash
eksctl create cluster --name book --region us-east-1 --enable-auto-mode
kubectl get nodes
kubectl apply -f hello.yaml
```

It takes about 15 minutes. At first you see no nodes. They appear when your first Pod needs one.

```bash
kubectl delete -f hello.yaml
eksctl delete cluster --name book --region us-east-1 --wait
```

More in [EKS: Kubernetes on AWS](#/ch/eks), and with Terraform in [One App 6](#/ch/one-app-6).

In the console, the same thing looks like this:

```screen
path: Amazon EKS > Clusters > Create cluster
title: Create a cluster in the EKS console
radio: *Quick configuration (with EKS Auto Mode) {1} | Custom configuration {2}
input: Name = book
select: Kubernetes version = 1.37 {3}
select: Cluster IAM role = AmazonEKSAutoClusterRole {4}
select: Node IAM role = AmazonEKSAutoNodeRole
select: VPC = vpc-0abc (my-vpc)
select: Subnets = private-a, private-b {5}
bar: || Cancel | !Create {6}
---
1. [+] **Quick configuration.** Auto Mode: AWS starts, updates and removes the servers for you. You pay a small extra price for each server.
2. **Custom configuration.** You choose each part: add-ons, network, who may reach the API. Later, do this with Terraform.
3. **Version.** Take the newest one that is offered. An old version costs six times more after its normal time ends.
4. **Roles.** *Create recommended role* makes them with one click, if the list is empty.
5. **Subnets.** Two private ones, in two zones.
6. [$] **Create.** From now on $0.10 an hour, also without any app. It takes about 10 minutes.
```

## 5. Azure: AKS

```bash
az group create --name book-rg --location eastus
az aks create -g book-rg -n book --node-count 1 --generate-ssh-keys
az aks get-credentials -g book-rg -n book
kubectl get nodes
kubectl apply -f hello.yaml
```

```bash
az group delete --name book-rg --yes --no-wait
```

- `--tier standard` buys a promise of availability for the control plane. For learning, the free one is right.
- **AKS Automatic** (`--sku automatic`) manages the nodes for you, similar to Auto Mode in EKS.

```screen
cloud: azure
path: Kubernetes services > book
title: AKS: the page of a cluster
menu: *Overview | Workloads {1} | Services and ingresses | Node pools {2} | Cluster configuration | Insights {3}
bar: book || Connect {4} | Start {5} | Stop {5} | -Delete {6}
info: Status = Succeeded (Running)
info: Kubernetes version = 1.36
info: Node pools = 1
info: Pricing tier = Free
---
1. **Workloads.** Your Deployments and Pods. Good for a quick look. Make changes in files, not here.
2. [$] **Node pools.** Groups of servers. **This is where the money goes.** Here you change the size or switch on automatic scaling.
3. **Insights.** Memory, CPU and logs. The logs cost extra for each GB.
4. [+] **Connect.** Shows the exact `az aks get-credentials` command for this cluster.
5. [+] **Stop** and **Start.** Azure can switch off the whole cluster. You pay only for the disks. AWS and Google have no such button.
6. [!] **Delete.** Also delete the resource group, or disks and IP addresses may stay.
```

## 6. Google Cloud: GKE

Kubernetes comes from Google, and GKE is often called the most comfortable one. In **Autopilot** mode you see no nodes and pay for what your Pods request:

```bash
gcloud services enable container.googleapis.com
gcloud container clusters create-auto book --location=us-central1
gcloud container clusters get-credentials book --location=us-central1
kubectl apply -f hello.yaml
```

```bash
gcloud container clusters delete book --location=us-central1 --quiet
```

If `kubectl` says that a plugin is missing: `gcloud components install gke-gcloud-auth-plugin`.

## 7. DigitalOcean

```bash
doctl kubernetes cluster create book --count 1 --size s-1vcpu-2gb --region fra1
kubectl apply -f hello.yaml
doctl kubernetes cluster delete book --dangerous
```

`--dangerous` sounds bad, but it is helpful: it also deletes the load balancers and disks that belong to the cluster. Similar offers exist at Akamai (Linode), Civo, OVHcloud, Scaleway and Oracle.

## Many clusters, one kubectl

Each cluster adds a **context** to the file `~/.kube/config`:

```bash
kubectl config get-contexts
kubectl config use-context kind-book
kubectl config set-context --current --namespace=shop
```

> [!mistake] The right command in the wrong cluster
> Almost everyone has deleted something in production because the terminal was still connected to it. Three things help: show the context in your prompt (**kube-ps1**), use `kubectx` to switch, and do not have write access to production on your laptop. Changes go through [GitOps](#/ch/helm-gitops).

## What is really different between the clouds?

| | EKS | AKS | GKE |
|---|---|---|---|
| Nodes without work | Auto Mode, Fargate | Automatic | Autopilot |
| Cloud rights for Pods | Pod Identity | Workload Identity | Workload Identity Federation |
| Door for web traffic | AWS load balancer | Application Gateway for Containers | GKE Gateway |
| Old versions | Up to 26 months, the last 12 cost 6 times more | Long-term support in the Premium tier | Extended channel |
| Updates | You start them | Automatic channels | Automatic |

Your Deployments, Services and Helm charts stay the same. What changes: storage classes, the web door, the rights, and the node settings. Keep these in separate small files, and you can move a cluster in days.

> [!exercise] Two clusters, same files
> Create two kind clusters, `test` and `prod`. Install `hello.yaml` in both, with 1 copy in `test` and 3 in `prod`. Switch between them with `kubectl config use-context`. Then delete `test` and check that `prod` is still alive.
>
> **What you should see:** After `kubectl config use-context kind-test`, one Pod. After `kind-prod`, three. The files are the same, only the number is different. The danger is clear too: one wrong context, and you delete in `prod`. Always look at `kubectl config current-context` before you delete.

## Summary

- Learn on kind. Use k3s for one own server. Use the managed service in the cloud.
- kubeadm shows how a cluster is built, and why people pay others to do it.
- The control plane costs about $73 a month. The nodes cost more.
- The app files are the same everywhere. Watch your context.

```quiz
Q: You have one old computer with 8 GB of memory and want Kubernetes on it. What do you install?
A: k3s. It is a complete Kubernetes, but small and easy.
Q: A new kubeadm cluster shows its nodes as NotReady. What did you probably forget?
A: The Pod network, for example Flannel, Calico or Cilium.
Q: In which mode does GKE charge for what the Pods request, and not for nodes?
A: Autopilot.
```
