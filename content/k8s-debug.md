# Kubernetes: When Pods Do Not Start

Something is red. You have ten minutes. This chapter gives you a map from the word that you see to the reason and the fix.

## Always the same three commands

```bash
kubectl get pods
kubectl describe pod NAME
kubectl logs NAME --previous
```

1. **get** shows the word: `Pending`, `CrashLoopBackOff`...
2. **describe** shows the **events** at the end. Kubernetes writes there what it tried.
3. **logs** shows what your app said. `--previous` shows the container that already died.

> [!key] Events or logs?
> The container never started? Look at the **events**. It started and then died? Look at the **logs**.

## The map

```mermaid
flowchart TB
    A{What does the column<br/>STATUS say?} --> P[Pending]:::hl
    A --> I[ImagePullBackOff]:::hl
    A --> C[CrashLoopBackOff]:::hl
    A --> R[Running, but 0/1]:::hl
    A --> G[Running 1/1,<br/>no answer]:::hl
    P --> P1[No place:<br/>describe]
    I --> I1[Image name<br/>or login]
    C --> C1[App dies:<br/>logs --previous]
    R --> R1[Readiness<br/>probe fails]
    G --> G1[Service, labels,<br/>port]
```

## Pending: no place for the pod

```output
Events:
  Warning  FailedScheduling  0/3 nodes are available: 3 Insufficient memory.
```

| Event says | Reason | Fix |
|---|---|---|
| `Insufficient cpu` or `memory` | The request is too large, or the nodes are full | Smaller request, or more nodes |
| `didn't match node selector` | You asked for a special node that does not exist | Check `nodeSelector` |
| `had untolerated taint` | The nodes are reserved for others | Add a toleration, or use other nodes |
| `unbound PersistentVolumeClaims` | The disk could not be created | `kubectl describe pvc` |

## ImagePullBackOff: no image

| Reason | How you see it |
|---|---|
| Typing mistake in the name or tag | `not found` |
| Private registry, no login | `unauthorized` or `403` |
| In kind: you forgot to load it | `not found` for a local image |
| Node without a way to the internet | `i/o timeout` |

On EKS, the **node role** needs permission to read from ECR.

## CrashLoopBackOff: the app starts and dies

Kubernetes starts it again and again, and waits longer each time: 10 seconds, 20, 40, up to 5 minutes.

```bash
kubectl logs shop-api-5f6d8b7c9-4hj2k --previous
kubectl get pod shop-api-5f6d8b7c9-4hj2k \
  -o jsonpath='{.status.containerStatuses[0].lastState.terminated}'
```

| Exit code | Usual reason |
|---|---|
| **0** | The program ended normally. A server must not end. Is it the right command? |
| **1** | An error in your app. Read the logs: a missing setting, a wrong password. |
| **126 / 127** | The command cannot run, or does not exist |
| **137** | Killed. With `OOMKilled`: not enough memory. |
| **139** | The program crashed deep inside (segmentation fault) |
| **143** | It was asked to stop (`SIGTERM`), often after a failed liveness check |

> [!mistake] The liveness check that kills a healthy app
> The app needs 40 seconds to start. The liveness probe begins after 10 seconds, fails three times, and Kubernetes restarts the app. For ever. Look at the events: `Liveness probe failed`. Add a **startup probe**.

## Running, but 0/1

The app lives, but the readiness probe says no. Ask the pod yourself:

```bash
kubectl port-forward pod/shop-api-5f6d8b7c9-4hj2k 9000:8080
curl -i http://localhost:9000/ready
```

Common reasons: wrong path or port in the probe, or the database cannot be reached.

## Running 1/1, but nobody can connect

Go from the inside to the outside:

```arch
title: Test one step after the other
size: 6x1.5
node: a "1. Pod|port-forward pod" 0.1,0.1 container:green
node: b "2. Service|has endpoints?" 1.7,0.1 network:blue
node: c "3. Gateway|rules, class" 3.3,0.1 split:purple
node: d "4. Outside|DNS, firewall" 4.9,0.1 globe:orange
edge: a > b
edge: b > c
edge: c > d
```

```bash
kubectl get endpointslices -l kubernetes.io/service-name=shop-api
```

- **No addresses?** The labels do not match, or no pod is ready.
- **Addresses, but no answer?** `targetPort` is wrong. It must be the port on which the app listens.

From inside the cluster:

```bash
kubectl run test --rm -it --image=busybox --restart=Never -- wget -qO- http://shop-api
```

## A container without a shell

Small images have no `bash` and no `curl`. Bring your own tools with a **debug container**:

```bash
kubectl debug -it shop-api-5f6d8b7c9-4hj2k --image=busybox --target=api -- sh
```

It starts next to your app, in the same network. When you leave, your app was never changed.

## The whole cluster at a glance

```bash
kubectl get events -A --sort-by=.lastTimestamp | tail -20
kubectl get pods -A | grep -vE 'Running|Completed'
kubectl top nodes
kubectl describe node NAME | grep -A8 "Allocated resources"
```

## Five more classic problems

| You see | Reason |
|---|---|
| Pod stays in `Terminating` | The app ignores `SIGTERM`, or a volume does not let go |
| `CreateContainerConfigError` | A ConfigMap or Secret does not exist |
| The old version still runs | You used the same tag again. Use a new tag for each build. |
| Everything is slow after an update | No CPU request, so the pods sit on a full node |
| `the server could not find the requested resource` | An old `apiVersion`. Check it with `kubectl explain`. |

> [!tip] A better screen
> The free program **k9s** shows the cluster in the terminal, with keys for logs, shell and describe. You will love it.

> [!exercise] Break it five times
> In your kind cluster, make each error on purpose, look at the word, and find the message:
>
> 1. Image `shop-api:v99`
> 2. Memory limit `10Mi`
> 3. CPU request `100`
> 4. A readiness probe on port `9000`
> 5. Service with `targetPort: 9999`
>
> When you have seen them once in peace, you recognize them at night.
>
> **Answers:** 1. `ErrImagePull`, then `ImagePullBackOff`. 2. `Error` or `CrashLoopBackOff` with exit code 137, and no logs. With so little memory, the program dies before its first word. With a little more, you see `OOMKilled`. 3. `Pending`: "Insufficient cpu". 4. `Running`, but `0/1` ready: "Readiness probe failed … connection refused". It gets no visitors. 5. Everything is green, but the visitors get "connection refused". This one is the worst, because no Pod complains.

## Summary

- `get`, `describe`, `logs --previous`. In this order.
- Pending: no place. ImagePull: name or login. CrashLoop: the app dies. 0/1: readiness.
- 137 means killed, usually because of memory.
- No connection: pod, service, gateway, outside.

```quiz
Q: A pod is Pending. Are the logs useful?
A: No. The container never started. Read the events with kubectl describe.
Q: The exit code is 137 and the reason is OOMKilled. What do you do?
A: Give the container more memory, or find out why it uses so much.
Q: The Service has no endpoints. Name two reasons.
A: The labels do not match, or no pod is ready.
Q: How do you get tools into a container that has no shell?
A: kubectl debug adds a temporary container next to it.
```
