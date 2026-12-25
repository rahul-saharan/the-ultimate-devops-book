# Network Tools: Why Can I Not Connect?

"It does not connect." This is the most common problem in the cloud. Good engineers do not guess. They test one step after the other with small tools, and after five minutes they know where it stops.

## The five steps of a connection

```arch
title: Each step can fail, and each has its own test
size: 6x2
node: a "1. Name|DNS" 0,0.25 book:purple
node: b "2. Way|routes" 1.25,0.25 network:teal
node: c "3. Door|firewall, port" 2.5,0.25 door:red
node: d "4. Lock|TLS certificate" 3.75,0.25 lock:blue
node: e "5. App|HTTP" 5,0.25 code:green
edge: a > b
edge: b > c
edge: c > d
edge: d > e
step: a > b | **Name:** does `shop.example.com` give an IP address? Test: `dig +short shop.example.com`
step: b > c | **Way:** is there a route to this address? In AWS: route tables, internet gateway, NAT gateway.
step: c > d | **Door:** is the port open, and does a program listen? Test: `nc -zv shop.example.com 443`
step: d > e | **Lock:** is the certificate right? Test: `curl -v https://shop.example.com`
step: e | **App:** what does the program answer? Test: `curl -i https://shop.example.com/health`
```

Start at step 1. If a step works, go to the next. The first step that fails is your problem.

## Step 1: the name, with dig

```bash
dig +short shop.example.com
```

```output
203.0.113.10
```

| You see | Meaning |
|---|---|
| An IP address | Good. Is it the **right** one? |
| Nothing | The record is missing, or you made a typing mistake |
| An old address | The old answer is still remembered. Wait for the TTL. |
| `10.0.3.15` | A private address. You can reach it only from inside the VPC. |

Ask another DNS server, to see whether only yours has an old answer:

```bash
dig +short shop.example.com @1.1.1.1
```

If `dig` is not installed, use `nslookup` or `getent hosts shop.example.com`.

## Step 3: the door, with nc

`nc` (netcat) knocks on a port:

```bash
nc -zv -w 3 10.0.3.15 5432
```

There are only three possible answers, and the difference between the last two is **the most useful thing in this chapter**:

| Answer | Meaning | Look at |
|---|---|---|
| **succeeded** / open | The door is open, and a program listens | Go to step 4 |
| **Connection refused** (at once) | The computer answered: "Nobody is here." The network is fine. | Is the program running? Does it listen on this port, and on the right address? |
| **Timed out** (after waiting) | Nobody answered at all. A firewall throws your request away, or there is no way. | Security group, network ACL, route table, wrong IP |

> [!key] Refused or timeout?
> **Refused** is fast: look at the **program**. **Timeout** is slow: look at the **network**, and in AWS almost always at the **security group** first.

No `nc` on the server? Bash can do it alone:

```bash
timeout 3 bash -c '</dev/tcp/10.0.3.15/5432' && echo open || echo closed
```

## On the server: who listens?

```bash
sudo ss -tlnp
```

```output
State   Local Address:Port   Process
LISTEN  127.0.0.1:8080       users:(("node",pid=4121))
LISTEN  0.0.0.0:22           users:(("sshd",pid=801))
```

Here is a classic mistake. The app listens on `127.0.0.1:8080`. This address means **"only from this same computer"**. From outside you get *refused*. The app must listen on `0.0.0.0:8080`, which means "from everywhere".

> [!mistake] 127.0.0.1 in a container
> In a container, `127.0.0.1` is the container itself, not your laptop. If an app in a container listens only on `127.0.0.1`, nobody can reach it, not even with `-p 8080:8080`.

## Steps 4 and 5: curl

```bash
curl -v https://shop.example.com/health
```

`-v` shows everything: the address, the certificate, the request, the answer.

| Command | What it shows |
|---|---|
| `curl -I url` | Only the headers and the status code |
| `curl -sS -o /dev/null -w '%{http_code} %{time_total}s\n' url` | Status and time in one line |
| `curl --max-time 5 url` | Give up after 5 seconds |
| `curl -H 'Host: shop.example.com' http://10.0.1.20/` | Ask one server directly, behind the load balancer |
| `curl --resolve shop.example.com:443:203.0.113.10 https://shop.example.com/` | Test a new server **before** you change the DNS |

Where does the time go?

```bash
curl -sS -o /dev/null https://example.com \
  -w 'dns %{time_namelookup}  connect %{time_connect}  tls %{time_appconnect}  first byte %{time_starttransfer}  total %{time_total}\n'
```

If *connect* is fast and *first byte* is slow, your **app** or its database is slow, not the network.

When does the certificate end?

```bash
echo | openssl s_client -connect example.com:443 -servername example.com 2>/dev/null \
  | openssl x509 -noout -dates -subject
```

## ping and traceroute

`ping` is famous, but not so useful in the cloud. Security groups block it by default. **No answer to a ping does not mean that the server is down.** Test the port with `nc` instead.

`traceroute` (or `mtr`) shows the stations on the way. It is good for finding slow connections between an office and AWS.

## The same in AWS

Inside a VPC, AWS gives you two more tools:

**Reachability Analyzer** reads your settings and tells you exactly what blocks the way. It costs $0.10 for each check.

```screen
path: VPC > Network Manager > Reachability Analyzer > Create and analyze path
title: Let AWS find what blocks the way
panel: Path configuration
input: Name tag = web-to-db
select: Source type = Instances {1}
input: Source = i-0abc1234 (web-1)
select: Destination type = Network Interfaces
input: Destination = eni-0def5678 (database)
select: Protocol = TCP
input: Destination port = 5432 {2}
buttons: Cancel | !Create and analyze path {3}
panel: Result
info: Reachability status = Not reachable {4}
alert: bad Security group sg-0db: no inbound rule allows TCP 5432 from 10.0.1.20
---
1. **Source.** Where the connection starts, for example your web server.
2. [!] **Port.** Without the port, the check only looks at the way, and not at the door.
3. [$] **Create and analyze.** Costs $0.10 for each analysis. It sends no real traffic. It only reads your settings.
4. **Result.** It names the exact thing that blocks. This saves hours.
```

**VPC Flow Logs** write down each connection with `ACCEPT` or `REJECT`. See [Security Groups](#/ch/security-groups).

## A full example

The web server cannot reach the database. You are on the web server:

```bash
dig +short db.shop.internal
nc -zv -w 3 db.shop.internal 5432
```

1. `dig` gives `10.0.21.7`. The name is fine.
2. `nc` waits 3 seconds: **timeout**. So it is the network.
3. The security group of the database allows port 5432 from `sg-0old`. But the new web server uses `sg-0web`.
4. Change the rule: allow 5432 from `sg-0web`.
5. `nc` says **succeeded**. The app works.

Five minutes, no guessing.

> [!exercise] Feel the difference
> On your own computer:
>
> 1. `nc -zv -w 3 localhost 9999`. Nothing listens there. You get **refused**, at once.
> 2. `nc -zv -w 3 10.255.255.1 80`. This address does not exist. You get a **timeout**.
> 3. Start a small server with `python3 -m http.server 9999`, and do number 1 again. Now it **succeeds**.
>
> **What it teaches:** *Refused* comes back in milliseconds: the computer is there, but no program listens. So look at the program. *Timeout* takes the full 3 seconds: nobody answers at all. So look at the firewall, the security group or the route. This one difference saves you hours.

## Summary

- Test in order: name, way, door, lock, app.
- **Refused** means that the program does not listen. **Timeout** means that the network blocks.
- `127.0.0.1` can be reached only from the same computer. Use `0.0.0.0` in servers and containers.
- `curl -v` shows the certificate and the answer. Reachability Analyzer finds the block in a VPC.

```quiz
Q: nc says "Connection refused" immediately. Is it the security group?
A: Probably not. A security group causes a timeout. The program does not run, or listens on another port or address.
Q: The app listens on 127.0.0.1:8080. Who can connect?
A: Only programs on the same computer.
Q: ping gives no answer. Is the server down?
A: Not necessarily. Many firewalls block ping. Test the real port with nc or curl.
Q: How can you test a new server with HTTPS before you change the DNS?
A: With curl --resolve, which uses the IP address that you give it.
```
