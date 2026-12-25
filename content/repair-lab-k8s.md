# Repair Lab 2: Eight Broken Clusters

You know how to start a Deployment. But in the job, people call you when it does **not** start, or when it runs and still nobody can use it. This lab breaks a small shop in Kubernetes in eight ways. Some of them show a clear error. The hard ones show **nothing**, and all lights are green.

Do [the first repair lab](#/ch/repair-lab) before this one, and read [When Pods Do Not Start](#/ch/k8s-debug). The rules are the same: 15 minutes, one idea at a time, and write down what you found.

## The shop

```arch
title: What should happen. In each case, one line is broken.
size: 6.2x2.8
group: "Namespace lab" 0,0 6.2x2.8 k8s
node: t "tester|asks the shop" 0.2,0.8 search:grey
node: s "Service shop|port 80" 1.9,0.8 network:blue
node: p "Pod shop|port 8000" 3.4,0.8 container:green
node: c "catalog|another service" 5,0.4 book:orange
node: a "Kubernetes API" 5,1.6 k8s:k8s
edge: t > s
edge: s > p
edge: p > c rl
edge: p > a rl dashed
step: t > s | The Pod **tester** plays the customer. The check asks `http://shop` from there.
step: s > p | The Service sends the request to the Pod.
step: p > c | In some cases, the shop needs another service.
step: p > a | In one case, it asks Kubernetes itself which Pods exist.
```

## Set up

You need a cluster with **kind**, and `kubectl`. [Kubernetes From Zero](#/ch/k8s-basics) shows how to install them.

```bash
kind create cluster --name lab
```

Save this script as `klab.sh` in `~/book/repair`. Again: do not read the functions `start_1` to `start_8` before you are done.

```bash file=klab.sh
#!/usr/bin/env bash
# The Kubernetes repair lab:   ./klab.sh start 3   repair it   ./klab.sh check 3   ./klab.sh stop
set -euo pipefail
k() { kubectl -n lab "$@"; }
ask() { k exec tester -- wget -qO- -T 4 "http://$1" | grep -q "$2"; }

stop() {
  k delete pod --all --grace-period=1 --ignore-not-found >/dev/null 2>&1 || true
  kubectl delete namespace lab --ignore-not-found >/dev/null
}

base() {
  kubectl create namespace lab --dry-run=client -o yaml | kubectl apply -f - >/dev/null
  k run tester --image=nginx:1.29-alpine --command -- sleep 1d >/dev/null
  k create configmap code --from-literal=app.py='
import os, socket, ssl, time, urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer

def work():
    mode = os.environ.get("MODE", "simple")
    if mode == "catalog":
        return urllib.request.urlopen("http://catalog/", timeout=3).status
    if mode == "pay":
        call = urllib.request.Request("http://catalog/", headers={"X-Key": os.environ["PAY_KEY"]})
        return urllib.request.urlopen(call, timeout=3).status
    if mode == "pods":
        folder = "/var/run/secrets/kubernetes.io/serviceaccount/"
        call = urllib.request.Request("https://kubernetes.default.svc/api/v1/namespaces/lab/pods",
            headers={"Authorization": "Bearer " + open(folder + "token").read()})
        return urllib.request.urlopen(call, timeout=3, context=ssl.create_default_context(cafile=folder + "ca.crt")).status

class Shop(BaseHTTPRequestHandler):
    def do_GET(self):
        status, text = 200, "shop is open"
        try:
            if self.path != "/health": work()
        except Exception as error:
            status, text = 500, f"{type(error).__name__}: {error}"
            print("ERROR", text, flush=True)
        self.send_response(status); self.end_headers(); self.wfile.write((text + "\n").encode())
    def log_message(self, *args): pass

time.sleep(int(os.environ.get("START_SECONDS", "0")))
print("listening on port 8000", flush=True)
HTTPServer(("0.0.0.0", 8000), Shop).serve_forever()' >/dev/null
  k create deployment catalog --image=nginx:1.29-alpine >/dev/null
  k expose deployment catalog --port=80 >/dev/null
}

# shop <mode> <extra lines for the container> <extra lines for the pod>
shop() {
  k apply -f - >/dev/null <<EOF
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shop
spec:
  replicas: 1
  selector:
    matchLabels: {app: shop}
  template:
    metadata:
      labels: {app: shop}
    spec:
      terminationGracePeriodSeconds: 1
      containers:
        - name: shop
          image: python:3.14-slim
          command: [python, /code/app.py]
          ports: [{containerPort: 8000}]
          env:
            - {name: MODE, value: $1}
          volumeMounts: [{name: code, mountPath: /code}]
$2
$3
      volumes: [{name: code, configMap: {name: code}}]
---
apiVersion: v1
kind: Service
metadata:
  name: shop
spec:
  selector: {app: shop}
  ports: [{port: 80, targetPort: 8000}]
EOF
}

start_1() {
  shop simple "" ""
  k patch service shop -p '{"spec":{"selector":{"app":"shop-web"}}}' >/dev/null
}

start_2() {
  k create quota team --hard=limits.memory=1Gi,pods=10 >/dev/null
  shop simple "" ""
}

start_3() { shop simple "" "      nodeSelector: {disk: ssd}"; }

start_4() {
  shop simple "" ""
  k rollout status deployment shop --timeout=90s >/dev/null
  k set image deployment shop shop=python:3.14-slimm >/dev/null
}

start_5() {
  shop simple "          livenessProbe:
            httpGet: {path: /health, port: 8000}
            periodSeconds: 3
            failureThreshold: 2" ""
  k set env deployment shop START_SECONDS=15 >/dev/null
}

start_6() {
  shop catalog "" ""
  k apply -f - >/dev/null <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: shop-out
spec:
  podSelector:
    matchLabels: {app: shop}
  policyTypes: [Egress]
  egress:
    - to:
        - podSelector:
            matchLabels: {app: catalog}
      ports: [{port: 80}]
EOF
}

start_7() {
  k create serviceaccount shop >/dev/null
  k create role shop --verb=get --resource=pods >/dev/null
  k create rolebinding shop --role=shop --serviceaccount=lab:shop >/dev/null
  shop pods "" "      serviceAccountName: shop"
}

start_8() {
  k apply -f - >/dev/null <<EOF
apiVersion: v1
kind: Secret
metadata:
  name: pay
data:
  key: $(echo 'live-key-1234' | base64)
EOF
  shop pay "" ""
  k set env deployment shop --from=secret/pay --prefix=PAY_ >/dev/null
}

ready() { k rollout status deployment shop --timeout="${WAIT:-60}s" >/dev/null 2>&1; }

n="${2:-0}"
case "${1:-}-$n" in
  start-[1-8])
    stop
    base
    "start_$n"
    echo "Case $n is broken. Look at it with: kubectl -n lab get all" ;;
  check-[1-8])
    if ready && ask shop "shop is open"; then echo "REPAIRED. Well done!"; else echo "Still broken."; exit 1; fi ;;
  stop-*) stop; echo "All clean." ;;
  *) echo "usage: ./klab.sh start 1..8 | check 1..8 | stop"; exit 2 ;;
esac
```

```bash
chmod +x klab.sh
./klab.sh start 1
kubectl config set-context --current --namespace lab
```

The last line makes `lab` your normal namespace, so that you do not need `-n lab` each time. To ask like a customer:

```bash
kubectl exec tester -- wget -qO- -T 4 http://shop
```

> [!tip] Four commands before you think
> `kubectl get pods -o wide`, `kubectl describe pod NAME`, `kubectl logs NAME --previous`, and `kubectl get events --sort-by=.lastTimestamp`. If there is no Pod at all, `describe` the **ReplicaSet**.

## Case 1: All green, and nobody can buy

> "The Pod is *Running* and *1/1*. The log says *listening*. But the shop does not answer."

```quiz
Q: Hint 1: Where do you look?
A: Between the customer and the Pod stands the Service. Does it know any Pod? `kubectl get endpointslices`. Compare the line of catalog with the line of shop.
Q: Hint 2: What does it mean?
A: The shop has no endpoints. A Service finds its Pods by labels. Compare `kubectl get service shop -o wide` (column SELECTOR) with `kubectl get pods --show-labels`.
Q: Solution
A: The Service looks for `app=shop-web`, but the Pod has `app=shop`. Repair the Service: `kubectl patch service shop -p '{"spec":{"selector":{"app":"shop"}}}'`. No component reports an error here, because a Service without Pods is allowed. An alarm for "Service without endpoints" finds it.
```

## Case 2: Where are my Pods?

> "I created the Deployment. `kubectl get pods` does not show any Pod of the shop. Not *Pending*, not *Error*. Nothing!"

```quiz
Q: Hint 1: Where do you look?
A: A Deployment makes a ReplicaSet, and the ReplicaSet makes the Pods. If there is no Pod, ask the ReplicaSet: `kubectl describe replicaset`.
Q: Hint 2: What does it mean?
A: The event says "FailedCreate ... is forbidden: failed quota: team: must specify limits.memory". Somebody gave this namespace a limit: `kubectl describe quota`.
Q: Solution
A: Every container must now say how much memory it may use: `kubectl set resources deployment shop --limits=memory=128Mi`. In real life, write it into the YAML file. A LimitRange can give a default to everybody who forgets it.
```

## Case 3: It waits for ever

> "The Pod is *Pending* since one hour. The cluster is almost empty."

```quiz
Q: Hint 1: Where do you look?
A: Pending means that no node was found. The scheduler writes the reason: `kubectl describe pod`, last lines.
Q: Hint 2: What does it mean?
A: "node(s) didn't match Pod's node affinity/selector". The Pod wants a special node. Which one? `kubectl get deployment shop -o yaml`, and look for `nodeSelector`. Then: `kubectl get nodes --show-labels`.
Q: Solution
A: The Pod wants a node with the label `disk=ssd`, and no node has it. Two ways: give a fitting node the label (`kubectl label node NAME disk=ssd`), if it really has such a disk. Or remove the wish: `kubectl patch deployment shop --type=json -p '[{"op":"remove","path":"/spec/template/spec/nodeSelector"}]'`.
```

## Case 4: The new version does not arrive

> "I deployed the new version ten minutes ago. The shop works. But users still see the old one."

```quiz
Q: Hint 1: Where do you look?
A: `kubectl rollout status deployment shop`. It waits. Then `kubectl get pods`: there is an old Pod that runs, and a new one with a problem.
Q: Hint 2: What does it mean?
A: ErrImagePull or ImagePullBackOff: this image does not exist, or the node may not read it. `kubectl describe pod` shows the exact name. Read it letter by letter.
Q: Solution
A: The tag has a typing mistake: `3.14-slimm`. First bring back a clean state: `kubectl rollout undo deployment shop`. Then deploy the right tag. Good to see: Kubernetes did not stop the old Pod before the new one was ready. This is why nobody complained loudly. Your pipeline must wait for `kubectl rollout status`, or it says "done" while nothing was deployed.
```

## Case 5: It starts, and starts, and starts

> "On my laptop the app needs 15 seconds to start. That is fine. In the cluster, it never comes up."

```quiz
Q: Hint 1: Where do you look?
A: `kubectl get pods`: RESTARTS goes up. `kubectl logs NAME --previous` is empty: the app did not even come to its first message. So who ends it? `kubectl describe pod`.
Q: Hint 2: What does it mean?
A: "Liveness probe failed ... connection refused", and then "Container shop failed liveness probe, will be restarted". The probe asks every 3 seconds, and after two failures the container is ended. The app needs 15 seconds.
Q: Solution
A: Give it a startupProbe: the same question, with failureThreshold: 20 and periodSeconds: 3. That is up to 60 seconds for the start. The livenessProbe waits until the startupProbe was successful once. Making the livenessProbe itself slower would also help, but then a really dead app is found later.
```

For the solution of case 5, use `kubectl edit deployment shop`, and add this next to `livenessProbe`:

```yaml
startupProbe:
  httpGet: {path: /health, port: 8000}
  periodSeconds: 3
  failureThreshold: 20
```

## Case 6: The security team was here

> "Since yesterday we have network rules. The rule for the shop is right: it may talk to `catalog` on port 80. But the shop shows an error."

```quiz
Q: Hint 1: Where do you look?
A: Read the whole error of the shop: `kubectl logs deploy/shop`. It does not say "refused" and not "timeout of the connection". It says something about a name.
Q: Hint 2: What does it mean?
A: "Temporary failure in name resolution": before the shop can talk to catalog, it must ask DNS for the address. DNS is a Pod too, in the namespace `kube-system`, on port 53. Does the rule allow this? `kubectl describe networkpolicy`.
Q: Solution
A: Add a rule that allows port 53, UDP and TCP, to the DNS Pods. You find it below. This is the most common mistake with network rules, in every company.
```

```yaml file=allow-dns.yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns
  namespace: lab
spec:
  podSelector:
    matchLabels: {app: shop}
  policyTypes: [Egress]
  egress:
    - to:
        - namespaceSelector:
            matchLabels: {kubernetes.io/metadata.name: kube-system}
          podSelector:
            matchLabels: {k8s-app: kube-dns}
      ports:
        - {port: 53, protocol: UDP}
        - {port: 53, protocol: TCP}
```

Try to write this rule yourself before you copy it.

## Case 7: I am not allowed to look

> "The shop shows a list of all Pods to the administrators. It gets *403 Forbidden* from Kubernetes. But it has a role!"

```quiz
Q: Hint 1: Where do you look?
A: 403 means: known, but no right. So who is the Pod? `kubectl get deployment shop -o jsonpath='{.spec.template.spec.serviceAccountName}'`. And what may this account do? Ask Kubernetes directly: `kubectl auth can-i list pods --as=system:serviceaccount:lab:shop`.
Q: Hint 2: What does it mean?
A: `can-i get pods` says yes, `can-i list pods` says no. Look at the role: `kubectl describe role shop`. There are two different words for "one Pod" and "all Pods".
Q: Solution
A: get reads one thing whose name you know. list reads all of them. The role has only get. Add list: `kubectl edit role shop`. Do not give the account cluster-admin "to make it work". That is the key to the whole house for a person who wants to read the doorbell.
```

## Case 8: The key is right!

> "I put the payment key into the Secret, exactly as the company sent it. I compared it letter by letter. The shop still fails."

```quiz
Q: Hint 1: Where do you look?
A: `kubectl logs deploy/shop` shows the value that the app really got: Invalid header value b'live-key-1234\n'. Look at the end of it.
Q: Hint 2: What does it mean?
A: There is an invisible line break at the end. How did it get in? Compare: echo 'live-key-1234' | base64 and `echo -n` 'live-key-1234' | base64. The results are different.
Q: Solution
A: echo adds a line break, and it was encoded together with the key. Create it without base64 by hand: `kubectl create secret generic pay --from-literal=key=live-key-1234 --dry-run=client -o yaml | kubectl apply -f -`. Then `kubectl rollout restart deployment shop`, because running Pods keep the old environment variable. And one more lesson: the app wrote a secret into its log. This must be repaired too.
```

## The map in your head

After eight cases, you can see where each problem lives:

| What you see | Where the reason is | First command |
|---|---|---|
| No Pod | ReplicaSet: quota, rights, policy | `kubectl describe replicaset` |
| `Pending` | Scheduler: size, labels, disk | `kubectl describe pod` |
| `ImagePullBackOff` | Name, tag, or login of the registry | `kubectl describe pod` |
| Restarts go up | App, memory limit, or liveness probe | `kubectl logs --previous` |
| Running, `0/1` | Readiness probe | `kubectl describe pod` |
| Running, `1/1`, no answer | Service, labels, ports | `kubectl get endpointslices` |
| "name resolution" | DNS or a network rule | `kubectl get networkpolicy` |
| 403 from the API | Role | `kubectl auth can-i` |

> [!key] Green does not mean good
> In cases 1, 6, 7 and 8, all Pods were green. Kubernetes checks only what you ask it to check. The best alarm looks from the side of the **customer**: "Can I open the shop?"

> [!exercise] Now without a net
> 1. Ask a friend, or an AI assistant, to choose a case with `./klab.sh start N >/dev/null` and not to tell you the number. Find it.
> 2. For case 2, write the three lines of YAML that belong into the Deployment, so that it never happens again.
> 3. Which of the eight cases would a pipeline have found before production, and how?
>
> **Answers:** 2. In the container: `resources:`, then `limits:`, then `memory: 128Mi`. Better also a `requests` line. 3. Cases 2, 3, 4 and 5: `kubectl rollout status --timeout=2m` in the pipeline fails. Cases 1, 6, 7 and 8: only a real request after the deploy finds them, a *smoke test*. It is one line with `curl`, and it is worth more than ten dashboards.

## Clean up

```bash
./klab.sh stop
kind delete cluster --name lab
```

## Summary

- If there is no Pod, ask the ReplicaSet. If it is Pending, ask the scheduler.
- A Service without endpoints is silent. Compare the labels.
- Network rules must allow DNS. A slow start needs a `startupProbe`.
- `kubectl auth can-i` answers questions about rights.
- Test like a customer after each deploy.

```quiz
Q: The Deployment exists, but there is no Pod. Where is the error message?
A: In the events of the ReplicaSet: `kubectl describe replicaset`.
Q: After a new network rule, an app says "Temporary failure in name resolution". What is missing?
A: A rule that allows DNS, port 53 with UDP and TCP, to the Pods in `kube-system`.
Q: Why is echo dangerous for secrets?
A: It adds an invisible line break at the end. Use `echo -n` or `printf`, or let `kubectl` create the secret.
```
