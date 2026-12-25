# Inside a Container: Build One by Hand

Many people think that a container is a small virtual machine. It is not. **A container is a normal Linux program that cannot see the rest of the computer.** When you know this, strange problems become simple: why a container ends with code 137, why it needs ten seconds to stop, and why "root in the container" is dangerous.

In this chapter you build a container with your own hands, without Docker. This is also a favorite topic in interviews.

## Look behind the wall

Start a container, and look at it from outside (on Linux):

```bash
docker run -d --rm --name web nginx:1.29-alpine
docker exec web ps
docker inspect -f '{{.State.Pid}}' web
ps -o pid,cmd -p "$(docker inspect -f '{{.State.Pid}}' web)"
```

```output
PID   USER     TIME  COMMAND
    1 root      0:00 nginx: master process nginx -g daemon off;
   30 nginx     0:00 nginx: worker process
87015
    PID CMD
  87015 nginx: master process nginx -g daemon off;
```

Inside, nginx is number **1**. Outside, the same program is number **87015**, one of many programs of the computer. There is no second Linux, and nothing had to boot. (With Docker Desktop, the containers live in a small hidden Linux, so you do not see the second part.)

## Three ideas make a container

```arch
title: A normal program with three things around it
size: 6.2x3.6
group: "One Linux kernel, shared by all" 0,0 6.2x3.6 account
node: p "Your program|a normal process" 2.5,1.3 terminal:green
node: n "Namespaces|what it can see" 0.3,0.5 door:blue
node: c "Cgroups|how much it may use" 4.8,0.5 gear:orange
node: l "Layers|its own files" 2.5,2.5 files:purple
node: o "Other programs|not visible" 0.3,2.5 server:grey
node: h "Memory, CPU|of the computer" 4.8,2.5 cpu:red
edge: n > p "walls"
edge: c > p "limits"
edge: l > p "a disk"
edge: h > c
step: n > p | **Namespaces** are the walls. The program sees only its own processes, its own network and its own name.
step: c > p | **Cgroups** are the limits. The kernel counts memory and processor time, and says stop.
step: l > p | **Layers** give it a complete folder tree of its own, for example from Alpine Linux.
step: h > c | Without cgroups, one container could take all memory from the others.
```

> [!jargon] Kernel
> The **kernel** is the heart of Linux. It talks to the hardware and decides which program may do what. All containers on a computer share one kernel. A virtual machine has its own.

### The namespaces

| Namespace | The program has its own… |
|---|---|
| `pid` | List of processes. Its first one is number 1. |
| `net` | Network cards, addresses, ports |
| `mnt` | View of the disks and folders |
| `uts` | Host name |
| `ipc` | Shared memory |
| `user` | List of users. Root inside can be a normal user outside. |
| `cgroup` | View of its own limits |

This is why two containers can both use port 80: each has its own network.

## Build one without Docker

You need a Linux with root rights where you cannot break anything. A throwaway container is perfect for this. First, take the files of a tiny Linux named *busybox*:

```bash
mkdir -p ~/book/box/base && cd ~/book/box
docker create --name base busybox
docker export base | tar -x -C base
docker rm base
ls base
```

Look: an image is only **a folder with files**. Now save this script:

```bash file=box.sh
#!/usr/bin/env bash
# A container without Docker. Run it only inside the lab container.
set -euo pipefail

echo "1. layers: a read-only base, and an empty layer on top"
mkdir -p /box/upper /box/work /box/root
mount -t overlay overlay -o lowerdir=/base,upperdir=/box/upper,workdir=/box/work /box/root

echo "2. limits: a cgroup with 50 MB of memory and half a processor"
cd /sys/fs/cgroup
mkdir -p lab box
while read -r pid; do echo "$pid" > lab/cgroup.procs || true; done < <(cat cgroup.procs) 2>/dev/null
echo "+memory +cpu +pids" > cgroup.subtree_control
echo 50M > box/memory.max
echo 0 > box/memory.swap.max
echo "50000 100000" > box/cpu.max
echo 20 > box/pids.max

echo "3. walls: own processes, own network, own name, own disk"
echo $$ > box/cgroup.procs
exec unshare --pid --fork --uts --net --ipc --mount --cgroup \
  chroot /box/root /bin/sh -c '
    hostname box
    mount -t proc proc /proc
    mknod -m 666 /dev/null c 1 3
    exec /bin/sh'
```

Start the lab, and in it your own container:

```bash
docker run --rm -it --privileged --tmpfs /box \
  -v "$PWD/base:/base:ro" -v "$PWD/box.sh:/box.sh:ro" ubuntu:24.04 bash
bash /box.sh
```

```output
1. layers: a read-only base, and an empty layer on top
2. limits: a cgroup with 50 MB of memory and half a processor
3. walls: own processes, own network, own name, own disk
/ #
```

You are inside. Look around:

```bash
hostname
ps
echo secret > /new.txt
cat /proc/net/dev
```

```output
box
PID   USER     TIME  COMMAND
    1 root      0:00 /bin/sh
    5 root      0:00 ps
```

- Your shell is number 1, and it sees no other program.
- The only network card is `lo`. Docker would now connect a virtual cable to it.
- Try to start 30 programs at once: `for i in $(seq 30); do sleep 5 & done`. You get `can't fork: Resource temporarily unavailable`, because of the limit of 20.

Leave with `exit`. Now you are in the lab again:

```bash
find /box/upper -type f
ls /base/new.txt
```

```output
/box/upper/new.txt
ls: cannot access '/base/new.txt': No such file or directory
```

Your file is only in the **upper layer**. The base was never changed. Leave the lab with `exit` too.

> [!warning] What --privileged means
> It takes most of the walls away. We need it here to build walls ourselves. In real life, a container with `--privileged` can take over the whole computer. Never use it for an app.

## What this explains

### Layers: why the order in a Dockerfile matters

Each line in a Dockerfile makes one layer. An image is a stack of read-only layers, and each container gets one thin writable layer on top.

- Ten containers from one image share the same files on the disk. That is why they start so fast.
- A file that you delete in a **later** line is still in the earlier layer. The image does not get smaller, and a password in it can still be read.
- When you delete the container, its top layer is gone. Data that must stay goes into a **volume**.

### Code 137: the memory limit

```bash
docker run --rm --memory 50m --memory-swap 50m python:3.14-slim \
  python -c "x = bytearray(200 * 1024 * 1024)"
echo $?
```

```output
137
```

There is **no error message**. The kernel ended the program from outside (*OOM killer*, "out of memory"). 137 is 128 + 9, and 9 is the signal "kill". In Kubernetes you see `OOMKilled`. Give it more memory, or find out why it needs so much.

### Slow for no reason: the processor limit

```bash
docker run --rm --cpus 0.5 python:3.14-slim bash -c '
  timeout 3 python -c "while True: pass"
  grep -E "nr_periods|nr_throttled" /sys/fs/cgroup/cpu.stat'
```

```output
nr_periods 31
nr_throttled 30
```

A container over its processor limit is not ended. It must **wait**. Time is cut into pieces of 100 milliseconds. With `0.5`, the program may work for 50 of them and then stands still. Here it was stopped in 30 of 31 pieces. In a real app, you see answers that are sometimes slow for no reason, while the average processor use looks fine. In Kubernetes, look at the metric `container_cpu_cfs_throttled_periods_total`.

> [!mistake] The program sees the whole computer
> Inside that container, Python says that there are 16 processors, because the walls do not hide them. Some programs then start 16 workers in a box with half a processor. Set the number of workers yourself. New versions of Java, .NET and Node.js read the limits, but many libraries do not.

### Ten seconds to stop

```bash
docker run -d --name slow busybox sh -c 'while true; do sleep 1; done'
time docker stop slow
```

```output
real    0m10.285s
```

`docker stop` sends the signal **TERM**: "please finish". But program number 1 is special in Linux: it gets only the signals that it asks for. This shell did not ask. After ten seconds, Docker sends **KILL**.

| Solution | How |
|---|---|
| A small helper as number 1 | `docker run --init`. The same test takes 0.2 seconds. |
| Your app listens to TERM | It finishes open requests and closes the database. This is the best way. |
| The right form in the Dockerfile | `CMD ["node", "server.js"]`, not `CMD node server.js`. The second form puts a shell in between, and the signal does not arrive. |

This matters at each deploy. An app that ignores TERM cuts off the requests of real users.

### Root in the container

If nothing else is set, root in the container is **the same root** as outside. Only the walls hold it back. If there is a hole in the kernel or in your settings, the attacker is root on the server. So:

- `USER` in the Dockerfile, with a normal user.
- `--cap-drop ALL`: take away the special rights of root (*capabilities*).
- `--read-only`: the program cannot write to its own files.
- Never give `/var/run/docker.sock` to a container that you do not trust. Who has it, has the computer.

For code from strangers, a shared kernel is not enough. **gVisor** and **Firecracker** (this is what Lambda uses) put a stronger wall around it.

## Who does what: Docker, containerd, runc

```arch
title: What starts when you type "docker run"
size: 6.2x1.7
node: d "docker|you type here" 0,0.2 terminal:blue
node: e "dockerd|the service" 1.3,0.2 gear:blue
node: c "containerd|images, lifecycle" 2.6,0.2 package:purple
node: r "runc|makes the walls" 3.9,0.2 door:orange
node: p "Your program" 5.1,0.2 terminal:green
edge: d > e
edge: e > c
edge: c > r
edge: r > p
step: d > e | The command `docker` only sends your wish.
step: e > c | **containerd** gets the image and watches the containers. Kubernetes talks directly to it, without Docker.
step: c > r | **runc** does what your script did: namespaces, cgroups, a new root folder. Then it ends.
step: r > p | Only your program is left.
```

The form of images and the way to start them is a standard, named **OCI**. That is why an image built with Docker runs in Podman, in Kubernetes and in ECS.

> [!exercise] Explain the case
> 1. A Pod restarts every 20 minutes. The log just ends, without an error. The last code is 137. What do you check?
> 2. A developer writes `RUN rm /app/secret.key` in the last line of the Dockerfile. Is the key safe?
> 3. Two containers both listen on port 80. Why is this no problem, and when does it become one?
> 4. During each deploy, some users see error 502. The app stops exactly 30 seconds after the signal. What is the reason?
>
> **Answers:** 1. The memory. `kubectl describe pod` shows `OOMKilled`. Look at the memory curve: does it always go up? Then it is probably a leak. 2. No. It is still in the earlier layer. Anybody with the image can read it. Change the key, and use build secrets. 3. Each has its own network namespace. It becomes a problem when you connect both to the same port of the computer with `-p 80:80`. 4. The app ignores TERM, so Kubernetes ends it with KILL after 30 seconds, together with the open requests. Listen to TERM, and start the program without a shell in between.

## Clean up

```bash
docker rm -f web slow
```

Delete the folder `~/book/box` when you do not need it any more.

## Summary

- A container is a normal process with namespaces (what it sees), cgroups (what it may use) and layers (its files).
- 137 means ended by the kernel, mostly because of memory. Too little processor time makes it slow, not dead.
- Program number 1 must listen to TERM, or use `--init`.
- Root inside is dangerous. Use a normal user, and never `--privileged` for an app.

```quiz
Q: What is the main difference between a container and a virtual machine?
A: Containers share the kernel of the computer and are normal processes. A virtual machine starts its own kernel.
Q: A container ended with code 137. What happened?
A: It got the signal KILL. Mostly the kernel ended it because it wanted more memory than its limit.
Q: Why does deleting a file in a later Dockerfile line not make the image smaller?
A: Each line is its own layer. The file is still in the earlier layer, the later one only hides it.
```
