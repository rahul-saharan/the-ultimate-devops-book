# When a Server Is Slow: Look Inside Linux

"The server is slow." You log in, and now? Many people type `top`, look at the numbers and restart everything. The problem comes back the next day. This chapter gives you a fixed order of questions, and then you catch four sick programs, each with another illness.

You need [the Linux basics](#/ch/linux-basics) and [users, services and disks](#/ch/linux-admin).

## Four things can be missing

A computer has only four things to give: **processor, memory, disk and network**. A slow program waits for one of them, or for somebody else. For each one, ask three questions. This is the **USE method** by Brendan Gregg:

- **U**tilization: how busy is it?
- **S**aturation: does somebody wait in line?
- **E**rrors: does it report problems?

```arch
title: The order of questions. Do not jump.
size: 6.2x3.5
node: q "Server is slow" 0,1.2 clock:red
node: c "Processor|uptime, top" 1.7,0 cpu:orange
node: m "Memory|free -m" 1.7,1.2 server:blue
node: d "Disk|iostat, df -h" 1.7,2.4 disk:purple
node: n "Network|ss, curl" 3.4,0 network:teal
node: p "One program|pidstat, ps" 3.4,1.2 search:k8s
node: w "What does it do?|strace, py-spy" 5.1,1.2 code:pink
edge: q > c rl
edge: q > m
edge: q > d rl
edge: c > n
edge: m > p
edge: p > w
step: q > c | First the whole computer. Is the **processor** the problem?
step: q > m | Is there enough **memory**, or does the server use the disk in place of memory (*swap*)?
step: q > d | Is a **disk** full or very busy?
step: c > n | Is the **network** fine, and do other systems answer?
step: m > p | Then find the **one program** that is behind it.
step: p > w | Only now look **inside** the program: what does it do at this moment?
```

## The first 60 seconds

Type these in this order. All of them only look, they change nothing:

| Command | Look at |
|---|---|
| `uptime` | The three *load* numbers: 1, 5 and 15 minutes |
| `dmesg -T \| tail` | Messages of the kernel: `Out of memory`, disk errors |
| `free -m` | The column **available**, not "free" |
| `df -h` and `df -i` | A full disk, or too many small files |
| `vmstat 1 5` | `r`: waiting for the processor. `si`, `so`: swap. `wa`: waiting for the disk. |
| `iostat -xz 1 3` | `%util` and `await` of each disk |
| `top` | Who uses most? Press <kbd>M</kbd> for memory, <kbd>P</kbd> for processor |
| `ss -s` | How many connections? |
| `journalctl -p err --since -1h` | Errors of the last hour |

`iostat` and `pidstat` come with the package `sysstat`: `sudo apt install sysstat`.

> [!jargon] Load
> **Load** is the number of programs that work or wait. Compare it with the number of processors (`nproc`). Load 8 with 16 processors is relaxed. Load 40 with 4 processors is a long line. In Linux, programs that wait for the **disk** count too. So a high load with an idle processor means: look at the disk.

> [!mistake] "Only 187 MB free, we need more memory!"
> Linux uses empty memory to keep copies of files, because it is faster. It gives this memory back at once when a program needs it. So "free" is always small. The right number is **available**.

## The laboratory

Four sick programs in one file. You do not have to read the code now. That would be cheating.

```python file=sick.py
"""Four sick programs. Start one: python3 sick.py cpu | memory | files | wait"""
import os
import re
import socket
import sys
import time


def cpu():
    """A regular expression that needs almost for ever."""
    def check_email(text):
        return re.match(r"^([a-z0-9]+)+@example\.com$", text)
    while True:
        check_email("a" * 27 + "!")


def memory():
    """A cache that only grows."""
    cache = {}
    number = 0
    while True:
        number += 1
        cache[number] = "x" * 100_000
        time.sleep(0.005)


def files():
    """Opens files and never closes them."""
    opened = []
    while True:
        opened.append(open("/etc/hostname"))
        time.sleep(0.01)


def wait():
    """Asks a server that never answers."""
    quiet = socket.create_server(("127.0.0.1", 9009))
    while True:
        with socket.create_connection(("127.0.0.1", 9009)) as s:
            s.sendall(b"hello?")
            s.recv(100)
    quiet.close()


print("I am process", os.getpid(), flush=True)
{"cpu": cpu, "memory": memory, "files": files, "wait": wait}[sys.argv[1]]()
```

Start a small Linux with limits, so that your own computer stays healthy:

```bash
docker run -it --rm --name lab --memory 1g --cap-add SYS_PTRACE \
  -v "$PWD:/w:ro" -w /w ubuntu:24.04 bash
apt update && apt install -y procps strace lsof sysstat iproute2 python3 python3-pip
pip install --break-system-packages py-spy
```

`SYS_PTRACE` allows one program to look into another. For a second window, use `docker exec -it lab bash`.

### Patient 1: the processor is at 100%

```bash
python3 sick.py cpu &
pidstat 1 3
```

```output
UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
  0      4310   98.00    0.00    0.00    0.00   98.00     -  python3
```

`%usr` is high: the program calculates. `%system` would mean that the kernel works for it. **What** does it calculate? A *profiler* can look into a running program, without a restart:

```bash
py-spy dump --pid 4310
```

```output
Thread 4310 (active+gil)
    match (re/__init__.py:167)
    cpu.<locals>.check_email (sick.py:12)
    cpu (sick.py:14)
    <module> (sick.py:46)
```

Read it from the bottom to the top. Line 12, in `check_email`, inside a regular expression. This one has a `+` inside another `+`. For a wrong text, it tries millions of ways. One visitor with a strange email address can stop a whole server like this. It is a known attack, named *ReDoS*.

> [!tip] A profiler for each language
> Python: `py-spy`. Java: `jstack` and `async-profiler`. Node.js: `node --cpu-prof`. All languages and the kernel: `perf top`. The result is often a **flame graph**: a picture where the widest bar uses the most time.

### Patient 2: memory goes up and up

```bash
python3 sick.py memory &
for i in 1 2 3; do grep VmRSS /proc/4311/status; sleep 1; done
```

```output
VmRSS:    126080 kB
VmRSS:    144256 kB
VmRSS:    162432 kB
```

`/proc/<number>/` is a folder with the truth about each process. **VmRSS** is the memory that it really uses. It grows by 18 MB each second and never goes down. This is a **memory leak**. Here it is a cache without a limit, the most common reason in real life.

What happens in the end? The kernel ends the program, and `dmesg` says `Out of memory: Killed process 4311 (python3)`. In a container, you see code 137.

- **Now:** restart it, and set a memory limit, so that it cannot hurt the others.
- **Then:** compare the graph with the deploys. Since which version does it grow? Give the cache a limit and an end time.

### Patient 3: "Too many open files"

```bash
python3 sick.py files &
ls /proc/4312/fd | wc -l
lsof -p 4312 | tail -n 3
grep "open files" /proc/4312/limits
```

```output
903
python3 4312 root  903r   REG   8,48   13 33766603 /etc/hostname
python3 4312 root  904r   REG   8,48   13 33766603 /etc/hostname
python3 4312 root  905r   REG   8,48   13 33766603 /etc/hostname
Max open files            1024                 1024                 files
```

Everything that a program opens gets a number, a **file descriptor**: files, but also network connections. The limit is often 1,024. At 1,024, the program can open nothing more, and also no new visitor:

```output
OSError: [Errno 24] Too many open files: '/etc/hostname'
```

`lsof` shows **what** is open. The same file 900 times means that somebody forgets to close it. A thousand connections to the database mean that there is no pool. A higher limit only moves the crash to another day.

### Patient 4: it does nothing

```bash
python3 sick.py wait &
ps -o pid,stat,cmd -p 4313
```

```output
    PID STAT CMD
   4313 S    python3 sick.py wait
```

No processor, no memory, no error. And no work. `S` means *sleeping*: it waits for something. **strace** shows each question that a program asks the kernel:

```bash
strace -p 4313
```

```output
strace: Process 4313 attached
recvfrom(4,
```

It stands in `recvfrom`: "receive from connection number 4". Nothing comes. Who is number 4?

```bash
ss -tnp | grep 4313
```

```output
ESTAB 0  0   127.0.0.1:59808   127.0.0.1:9009  users:(("python3",pid=4313,fd=4))
```

A connection to port 9009. The program is healthy, but the **other side** does not answer, and there is no timeout in the code. In real life, this is a payment service or a database. The solution is a timeout, not a restart.

| Letter in `STAT` | Means |
|---|---|
| `R` | Works, or wants to |
| `S` | Waits. Normal for most programs. |
| `D` | Waits for the disk, and cannot even be ended. Look at the disk or a network drive. |
| `Z` | *Zombie*. Finished, but its parent did not notice. A few are harmless. |
| `T` | Stopped |

## strace finds missing files too

A program says only "configuration error". Which file does it want?

```bash
strace -f -e trace=openat cat /etc/shop.conf 2>&1 | grep ENOENT
```

```output
openat(AT_FDCWD, "/etc/shop.conf", O_RDONLY) = -1 ENOENT (No such file or directory)
```

`-e trace=openat` shows only opened files, and `-f` follows child processes. This works with every program, also when you do not have its code.

> [!warning] strace slows a program down
> A busy program can become many times slower while you look. Use it for a few seconds, and in production only when you know why. Tools with **eBPF**, such as `opensnoop` and `execsnoop` from the package `bpfcc-tools`, see the same almost for free.

## In a container or in Kubernetes

Small images have no tools inside, and this is good. Bring the tools with you:

```bash
docker run --rm -it --pid container:web --network container:web \
  --cap-add SYS_PTRACE nicolaka/netshoot
kubectl debug -it web-6d5f --image=nicolaka/netshoot --target=web
```

Both start a second container **in the same walls**, with all tools. Your app is not changed. How these walls work, you see in [Inside a Container](#/ch/container-inside).

## Do not fix it before you saved the evidence

A restart helps the users. It also destroys everything that you could learn. If you have 30 seconds, take this first:

```bash file=evidence.sh
#!/usr/bin/env bash
# Usage: ./evidence.sh <process number>   Saves the most important facts before a restart.
set -uo pipefail
pid="${1:?give a process number}"
out="evidence-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$out"
uptime                              > "$out/uptime.txt"
free -m                             > "$out/memory.txt"
df -h                               > "$out/disk.txt"
ps aux --sort=-%cpu | head -n 20    > "$out/processes.txt"
ss -tnp                             > "$out/connections.txt" 2>&1
cat "/proc/$pid/status"             > "$out/status.txt"
ls -l "/proc/$pid/fd"               > "$out/open-files.txt" 2>&1
command -v py-spy >/dev/null && py-spy dump --pid "$pid" > "$out/stack.txt" 2>&1
echo "saved in $out"
```

> [!cost] Find it, or pay for it
> "Take a bigger server" is the most expensive answer. From `m7g.large` to `m7g.2xlarge` is about $180 more **each month**, for every server. With Patient 1, a few more visitors with a strange email address fill the big server too. Patient 2 would also fill 32 GB, half an hour later.

> [!exercise] Name the illness
> 1. Load 35 with 4 processors. `top` shows 5% processor use, and `wa` is 90. What do you look at?
> 2. An app is fast in the morning and slow in the evening. After a restart, it is fast again.
> 3. The log says `Too many open files`. A colleague sets the limit from 1,024 to 100,000. What do you say?
> 4. Every request needs exactly 5.0 seconds since today. The processor is idle.
>
> **Answers:** 1. The disk. Programs wait for it, and this counts as load. `iostat -xz 1` shows which disk, `pidstat -d 1` which program. 2. Something grows: a memory leak, open files, or a table without an index. Draw memory and open files over the day. 3. It helps for some days. Look with `lsof` at what is open, and close it in the code. 4. Exactly 5 seconds is almost always a timeout, very often DNS: the first name server does not answer, and after 5 seconds the second is asked. Check with `time getent hosts example.com`.

## Clean up

Type `exit` in the lab. The container and all sick programs are gone.

## Summary

- Processor, memory, disk, network: ask for each one how busy it is, who waits, and which errors there are.
- Then find the one program, and look inside with a profiler or `strace`.
- "Available" memory counts, not "free".
- Save the evidence before you restart.

```quiz
Q: The load is high, but the processor is idle. What is a probable reason?
A: Programs wait for a slow disk or a network drive. They count as load in Linux too.
Q: How do you find out what a hanging program waits for?
A: strace -p with its number shows the last question to the kernel. ss or lsof shows which connection it is.
Q: Why should you not restart at once?
A: The restart destroys the evidence, and the problem will come back. Save the facts first, it needs only seconds.
```
