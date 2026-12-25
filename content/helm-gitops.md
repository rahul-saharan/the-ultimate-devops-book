# Helm and GitOps: Kubernetes for Teams

You have eight YAML files for test, and nearly the same eight for production. You change one, and forget the other. This chapter solves it in two steps:

1. **Helm** makes one template for all environments.
2. **GitOps** lets a robot in the cluster copy from Git. Nobody types `kubectl apply` anymore.

## Helm: a package manager

**Helm** is for Kubernetes what `apt` is for Linux. A package is a **chart**.

| Word | Meaning |
|---|---|
| **Chart** | A folder with templates |
| **Values** | The settings that you fill in |
| **Release** | One installed copy, with a name |
| **Repository** | A place with charts of other people |

### Use a chart from others

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm show values prometheus-community/kube-prometheus-stack | less
```

`helm show values` lists every setting. Read it before you install.

### Write your own

```text
chart/
  Chart.yaml          name and version
  values.yaml         the normal settings
  values-prod.yaml    what is different in production
  templates/
    app.yaml          Deployment and Service with placeholders
```

```yaml file=chart/Chart.yaml
apiVersion: v2
name: shop-api
description: The shop API
version: 0.1.0
appVersion: v1
```

```yaml file=chart/values.yaml
replicas: 1
image:
  repository: shop-api
  tag: v1
redisUrl: redis://redis:6379
resources:
  requests: { cpu: 50m, memory: 64Mi }
  limits: { memory: 128Mi }
```

```yaml file=chart/values-prod.yaml
replicas: 3
resources:
  requests: { cpu: 200m, memory: 128Mi }
  limits: { memory: 256Mi }
```

The template. Everything between `{{` and `}}` is filled in:

```yaml file=chart/templates/app.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}
  labels: { app: {{ .Release.Name }} }
spec:
  replicas: {{ .Values.replicas }}
  selector:
    matchLabels: { app: {{ .Release.Name }} }
  template:
    metadata:
      labels: { app: {{ .Release.Name }} }
    spec:
      containers:
        - name: api
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"
          ports:
            - containerPort: 8080
          env:
            - name: REDIS_URL
              value: {{ .Values.redisUrl | quote }}
            - name: VERSION
              value: {{ .Values.image.tag | quote }}
          readinessProbe:
            httpGet: { path: /ready, port: 8080 }
          resources:
            {{- toYaml .Values.resources | nindent 12 }}
---
apiVersion: v1
kind: Service
metadata:
  name: {{ .Release.Name }}
spec:
  selector: { app: {{ .Release.Name }} }
  ports:
    - port: 80
      targetPort: 8080
```

Look at the result before you install it:

```bash
helm lint chart
helm template shop chart -f chart/values-prod.yaml
```

Install, update, go back:

```bash
helm upgrade --install shop chart -n shop --create-namespace
helm upgrade --install shop chart -n shop --set image.tag=v2
helm history shop -n shop
helm rollback shop 1 -n shop
```

`upgrade --install` means: install it if it is new, and update it if it exists. It is the only form that you need.

> [!tip] Kustomize, the other way
> **Kustomize** is built into `kubectl`. It has no templates: you write normal YAML as a base, and small changes for each environment. Good for your own simple apps. Helm is better when you give the package to others. Both are fine. Use one.

## GitOps: Git is the boss

In the classic way, the pipeline runs `kubectl apply`. It needs a key to your cluster. And when somebody changes something by hand, nobody notices.

With **GitOps**, a program **inside** the cluster looks at Git every few minutes, and makes the cluster the same as Git.

```arch
title: The cluster pulls. Nobody pushes.
size: 6x3
group: "Cluster" 3.1,0 2.9x3 k8s
node: dev "Developer" 0,0 user:blue
node: git "Git|the wanted state" 1.6,0 git:orange
node: ci "Pipeline|tests, builds" 1.6,1.55 gear:teal
node: reg "Registry|images" 0,1.55 package:purple
node: argo "Argo CD|compares" 3.4,0.25 robot:red
node: app "Your app" 4.8,1.55 containers:green
edge: dev > git "merge"
edge: git > ci
edge: ci > reg "image"
edge: argo > git "looks" lr
edge: argo > app "makes equal" rt
step: dev > git | A pull request is approved and merged.
step: git > ci | The pipeline tests the code.
step: ci > reg | It builds an image and stores it. Then it writes the new tag into the Git repository with the setup.
step: argo > git | **Argo CD** in the cluster sees that Git changed.
step: argo > app | It makes the cluster like Git. If a person changed something by hand, Argo CD shows it, and can put it back.
```

What you win:

- **History:** each change in production is a commit, with name, time and reason.
- **Going back** is `git revert`.
- **Safety:** the pipeline has no key to the cluster.
- **Disaster:** new cluster, install Argo CD, show it the repository. Everything comes back.

The two common tools are **Argo CD** (with a good web page) and **Flux**.

### Argo CD

```bash
kubectl create namespace argocd
kubectl apply -n argocd --server-side --force-conflicts \
  -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
```

Then tell it what to watch:

```yaml file=application.yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: shop
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://github.com/my-name/shop-setup.git
    targetRevision: main
    path: chart
    helm:
      valueFiles: [values-prod.yaml]
  destination:
    server: https://kubernetes.default.svc
    namespace: shop
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
    syncOptions: [CreateNamespace=true]
```

| Setting | Meaning |
|---|---|
| `prune` | What was deleted in Git is deleted in the cluster |
| `selfHeal` | Changes by hand are put back |

```screen
cloud: plain
path: Applications > shop
title: The web page of Argo CD
bar: shop || App Diff {1} | !Sync {2} | History and Rollback {3} | Delete {4}
info: App health = Healthy {5}
info: Sync status = OutOfSync from main (3f2a91c) {6}
table: Kind | Name | Status
row: Deployment | shop | (wait) OutOfSync: image v1, Git says v2
row: Service | shop | (ok) Synced
row: Pod | shop-6c9d8-x7k2p | (ok) Healthy
---
1. **App Diff.** Shows line by line what is different between Git and the cluster.
2. **Sync.** Make the cluster like Git now. With automatic sync you do not need this button.
3. **History and Rollback.** Go back to an older version. Better: `git revert`, so that Git stays right.
4. [!] **Delete.** Can delete the app **and** everything that belongs to it in the cluster.
5. **Health.** Do the pods run and are they ready?
6. **Sync status.** Is the cluster the same as Git? *OutOfSync* means: something is different.
```

> [!mistake] Changing production by hand
> With GitOps, `kubectl edit` in production is useless: after some minutes Argo CD puts it back. That feels hard at first, and it is the best thing about it. If it is not in Git, it does not exist.

### Two repositories

Most teams keep the **code** and the **setup** in two repositories. The pipeline of the code builds the image, and then changes one line in the setup repository: the tag. So a new test does not start a new deploy, and only a few people can change production.

## What does it cost?

Helm, Argo CD and Flux are free. They need a little memory in the cluster (Argo CD about 1 GB). On EKS, AWS can also run Argo CD for you as an **EKS Capability**, for a fee per hour.

> [!exercise] Two environments from one chart
> 1. Write the chart above.
> 2. `helm upgrade --install shop-test chart -n test --create-namespace`
> 3. `helm upgrade --install shop-prod chart -n prod --create-namespace -f chart/values-prod.yaml`
> 4. Compare `kubectl get pods -n test` and `-n prod`.
>
> **What you should see:** One Pod in `test`, three in `prod`, from the same chart. `helm list -A` shows both releases. The two environments differ only in `values-prod.yaml`, so you see all differences in one short file.

(Both need a Redis in their namespace before they become ready.)

## Summary

- A Helm chart is a template, and values files make the difference between environments.
- `helm upgrade --install` for everything, `helm rollback` to go back.
- GitOps: Git says what is wanted, and Argo CD or Flux in the cluster makes it real.
- Nobody changes production by hand.

```quiz
Q: What is a values file?
A: The settings that fill the placeholders of a Helm chart, for example the number of copies.
Q: Why is GitOps safer than kubectl apply from the pipeline?
A: The pipeline needs no key to the cluster, and changes by hand are seen and put back.
Q: How do you undo a bad deploy with GitOps?
A: git revert. Argo CD then makes the cluster like the old version.
```
