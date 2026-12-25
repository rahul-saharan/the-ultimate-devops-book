# Kubernetes Security: Close the Doors

A new cluster is friendly to everybody. Every Pod can talk to every other Pod, containers may run as root, and anybody who may create a Pod can often take over a whole server. We first **break in** ourselves, and then close door after door. Do this on your kind cluster.

## See how easy it is

This Pod looks harmless. It asks for the disk of the node:

```yaml file=attack.yaml
apiVersion: v1
kind: Pod
metadata:
  name: innocent
spec:
  containers:
    - name: tool
      image: busybox:1.37
      command: [sleep, "3600"]
      securityContext:
        privileged: true
      volumeMounts:
        - { name: node, mountPath: /node }
  volumes:
    - name: node
      hostPath: { path: / }
```

```bash
kubectl apply -f attack.yaml
kubectl wait --for=condition=Ready pod/innocent
kubectl exec innocent -- ls /node/etc/kubernetes /node/var/lib/kubelet/pods
```

You are inside a container, and you read the files of the **server**, with the secrets of all other Pods on it. If somebody steals the password of a developer who may create Pods, this is what they do.

```bash
kubectl delete pod innocent --now
```

## The doors, in the right order

```arch
title: Six doors between an attacker and your data
size: 6.2x2.9
node: a "Attacker" 0,0.1 bug:red
node: r "1. Rights|RBAC" 1.55,0.1 user:blue
node: p "2. Pod rules|no root" 3.1,0.1 container:orange
node: i "3. Images|only good ones" 4.7,0.1 package:teal
node: n "4. Network|walls" 4.7,1.6 network:purple
node: s "5. Secrets|outside of Git" 3.1,1.6 key:green
node: w "6. Watching|who did what" 1.55,1.6 search:pink
edge: a > r bad
edge: r > p
edge: p > i
edge: i > n
edge: n > s
edge: s > w
step: r | **Rights:** people and programs may do only what they need.
step: p | **Pod rules:** the cluster refuses dangerous Pods.
step: i | **Images:** only from your registry, scanned, with a real version.
step: n | **Network:** a Pod may talk only to the Pods that it needs.
step: s | **Secrets:** they live in a secret store, and are encrypted.
step: w | **Watching:** the audit log tells you who did what.
```

## Door 1: rights

Find out what an account can do. Start with yourself, and then with a program:

```bash
kubectl auth can-i --list
kubectl auth can-i create pods --as=system:serviceaccount:default:default
kubectl get clusterrolebindings -o json \
  | jq -r '.items[] | select(.roleRef.name=="cluster-admin") | .subjects[]? | "\(.kind) \(.name)"'
```

The last command shows everybody who is **cluster-admin**, the king of the cluster. The list should be very short.

A pipeline that deploys only one app needs only this:

```yaml file=deployer.yaml
apiVersion: v1
kind: ServiceAccount
metadata: { name: deployer, namespace: shop }
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata: { name: deployer, namespace: shop }
rules:
  - apiGroups: [apps]
    resources: [deployments]
    verbs: [get, list, watch, patch, update]
  - apiGroups: [""]
    resources: [pods, pods/log]
    verbs: [get, list]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata: { name: deployer, namespace: shop }
subjects:
  - { kind: ServiceAccount, name: deployer, namespace: shop }
roleRef: { apiGroup: rbac.authorization.k8s.io, kind: Role, name: deployer }
```

```bash
kubectl create namespace shop
kubectl apply -f deployer.yaml
kubectl auth can-i update deployments -n shop --as=system:serviceaccount:shop:deployer
kubectl auth can-i get secrets -n shop --as=system:serviceaccount:shop:deployer
kubectl create token deployer -n shop --duration=10m
```

The answers are `yes` and `no`. The last command gives a token that lives only ten minutes.

> [!mistake] Three rights that are stronger than they look
> - **create pods**: with it, you can use every Secret and every service account of this namespace.
> - **get secrets**: `list` also shows the content of all of them.
> - `verbs: ["*"]` or `resources: ["*"]`: nobody knows what it allows next year.

And if an app does not talk to the Kubernetes API (almost none does), take its key away: `automountServiceAccountToken: false`.

## Door 2: Pod rules

Kubernetes has three levels, the **Pod Security Standards**:

| Level | Allows |
|---|---|
| `privileged` | Everything. Only for system tools. |
| `baseline` | No obvious attacks: no privileged containers, no disk of the node |
| `restricted` | Also: no root, no extra rights. **For your apps.** |

You switch it on with a label. First only warn, then enforce:

```bash
kubectl label namespace shop pod-security.kubernetes.io/warn=restricted
kubectl label namespace shop pod-security.kubernetes.io/enforce=baseline
kubectl apply -n shop -f attack.yaml
```

```output
Error from server (Forbidden): error when creating "attack.yaml": pods "innocent" is
forbidden: violates PodSecurity "baseline:latest": hostPath volumes (volume "node"),
privileged (container "tool" must not set securityContext.privileged=true)
```

The attack is over, with one label. How to write a Pod that fits `restricted` is in [Kubernetes Settings](#/ch/k8s-config).

## Door 3: your own rules

Your company has more wishes: no image with the tag `latest`, only images from your registry, always a memory limit. Kubernetes can check this itself, with a **ValidatingAdmissionPolicy**. You need no extra tool:

```yaml file=policy.yaml
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata:
  name: good-containers
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
      - apiGroups: [apps]
        apiVersions: [v1]
        operations: [CREATE, UPDATE]
        resources: [deployments]
  validations:
    - expression: >-
        object.spec.template.spec.containers.all(c,
          c.image.contains('@sha256:') ||
          (c.image.split('/').reverse()[0].contains(':') && !c.image.endsWith(':latest')))
      message: "Write a real version. The tag latest, or no tag, is not allowed."
    - expression: >-
        object.spec.template.spec.containers.all(c,
          has(c.resources) && has(c.resources.limits) && 'memory' in c.resources.limits)
      message: "Every container needs a memory limit."
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata:
  name: good-containers
spec:
  policyName: good-containers
  validationActions: [Deny]
  matchResources:
    namespaceSelector:
      matchLabels: { rules: strict }
```

```bash
kubectl apply -f policy.yaml
kubectl label namespace shop rules=strict
sleep 5
kubectl create deployment bad --image=nginx -n shop
```

```output
error: failed to create deployment: deployments.apps "bad" is forbidden:
ValidatingAdmissionPolicy 'good-containers' with binding 'good-containers' denied
request: Write a real version. The tag latest, or no tag, is not allowed.
```

> [!tip] Start with a warning
> Write `validationActions: [Warn, Audit]` first. You see what **would** break, and nobody is angry. Change it to `[Deny]` after a week.

For many rules, or rules that **change** objects, teams use **Kyverno** or **OPA Gatekeeper**. They have large libraries of ready policies, and they can check the signature of images.

## Door 4: walls in the network

By default, a stolen blog can talk to your payment database. First forbid everything, then open what is needed:

```yaml file=walls.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: nothing-allowed, namespace: shop }
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: allow-dns, namespace: shop }
spec:
  podSelector: {}
  policyTypes: [Egress]
  egress:
    - to:
        - namespaceSelector:
            matchLabels: { kubernetes.io/metadata.name: kube-system }
      ports:
        - { protocol: UDP, port: 53 }
        - { protocol: TCP, port: 53 }
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: api-to-db, namespace: shop }
spec:
  podSelector:
    matchLabels: { app: db }
  policyTypes: [Ingress]
  ingress:
    - from:
        - podSelector:
            matchLabels: { app: api }
      ports:
        - { protocol: TCP, port: 5432 }
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: api-goes-out-to-db, namespace: shop }
spec:
  podSelector:
    matchLabels: { app: api }
  policyTypes: [Egress]
  egress:
    - to:
        - podSelector:
            matchLabels: { app: db }
      ports:
        - { protocol: TCP, port: 5432 }
```

> [!mistake] The two classic surprises
> 1. After "nothing allowed", even **names** do not work. That is why `allow-dns` is there.
> 2. A connection needs **two** permissions: the exit of the API, and the entrance of the database. If one is missing, it ends with a timeout.

In the cloud, close the way to `169.254.169.254` for normal Pods. At this address, a server gives its cloud rights to anybody who asks.

## Door 5: secrets

A Kubernetes Secret is only **encoded**, not encrypted. Everybody who may read it can read it:

```bash
kubectl create secret generic demo -n shop --from-literal=password=hunter2
kubectl get secret demo -n shop -o jsonpath='{.data.password}' | base64 -d
```

What good teams do:

| Step | How |
|---|---|
| Encrypt `etcd` | EKS, AKS and GKE do it. You can bring your own key. |
| Not in Git | Keep the truth in a secret store: AWS Secrets Manager, Azure Key Vault, Google Secret Manager, Vault |
| Bring it into the cluster | **External Secrets Operator** copies it from there, and updates it |
| Better: no password at all | **Pod Identity** or **Workload Identity**: the Pod itself has cloud rights |

```yaml
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata: { name: shop-db, namespace: shop }
spec:
  refreshInterval: 1h
  secretStoreRef: { name: aws, kind: ClusterSecretStore }
  target: { name: shop-db }
  data:
    - secretKey: password
      remoteRef: { key: prod/shop/db, property: password }
```

This file has no secret inside. You can put it in Git.

## Door 6: watch

- Switch on the **audit log** of the control plane. In EKS, it goes to CloudWatch, and it is **off** at the beginning.
- **Falco** reports strange behavior in containers, for example "somebody opened a shell in the payment Pod". GuardDuty does something similar for EKS.
- Scan the running cluster each week: `trivy k8s --report summary`.
- Alarm on three events: a new cluster-admin, a `kubectl exec` in production, and a denied Pod.

## The short checklist

- [ ] The API server is not open to the whole internet
- [ ] Not more than two or three cluster-admins, all with MFA through the cloud login
- [ ] `enforce=baseline` everywhere, `restricted` for your own apps
- [ ] No `latest`, only images from your registry, scanned in the pipeline
- [ ] "Nothing allowed" as first network policy in each namespace
- [ ] No secrets in Git, cloud rights through Pod Identity
- [ ] The cluster version is not older than about one year

## Clean up

```bash
kubectl delete -f policy.yaml
kubectl delete namespace shop
```

> [!exercise] Repair the innocent Pod
> Set `enforce=restricted` on a new namespace. Then change `attack.yaml`, step by step, until it is accepted. Which lines did you remove, and which did you add? The error messages tell you everything.
>
> **One good answer.** Removed: `privileged`, and the volume with `hostPath`. Added: who the program is, and what it may not do.
>
> ```yaml
> spec:
>   securityContext:
>     runAsNonRoot: true
>     runAsUser: 1000
>     seccompProfile: { type: RuntimeDefault }
>   containers:
>     - name: tool
>       image: busybox:1.37
>       command: [sleep, "3600"]
>       securityContext:
>         allowPrivilegeEscalation: false
>         capabilities: { drop: [ALL] }
> ```

## Summary

- Whoever may create Pods without rules can own the server.
- One label (`enforce=baseline`) stops the most dangerous Pods.
- ValidatingAdmissionPolicy checks your own rules, without an extra tool.
- Close the network first, then open single ways. Do not forget DNS.
- Secrets are only encoded. Keep the truth in a secret store.

```quiz
Q: What is the danger of a Pod with hostPath: / ?
A: It can read and change the disk of the node, including the secrets of other Pods.
Q: After a "deny all" network policy, your app cannot find its database by name. Why?
A: DNS is blocked too. Allow port 53 to kube-system.
Q: Is it safe to store a Kubernetes Secret file in a private Git repository?
A: No. It is only base64. Everybody who can read the repository can read the password.
```
