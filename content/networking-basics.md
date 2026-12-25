# Networking in Simple Words

Networking scares many beginners. It should not. If you understand how a letter reaches a house, you can understand this chapter.

## IP address: the house address

Every computer on a network has an **IP address**. It looks like this: `10.0.1.25`. It has four numbers, each from 0 to 255. This type is called **IPv4**.

There are two kinds:

| Kind | Who can reach it | Like |
|---|---|---|
| **Private IP** | Only computers in the same network | A room number inside a hotel |
| **Public IP** | Anyone on the internet | The street address of the hotel |

These ranges are always private: `10.x.x.x`, `172.16.x.x` to `172.31.x.x`, and `192.168.x.x`. Your home Wi-Fi uses one of them.

> [!cost] Public IPv4 addresses cost money
> AWS charges **$0.005 per hour** for each public IPv4 address, used or not. That is about **$3.65 a month** each. Private IPs are free. IPv6 addresses are free.

> [!jargon] IPv6
> The world is running out of IPv4 addresses. **IPv6** is the newer, much longer type, like `2600:1f18:...`. There are enough for everyone.

## Port: the door number

One computer can run many programs. A **port** tells which program should get the message. Think of flat numbers in one building.

| Port | Used for |
|---|---|
| 22 | SSH (logging in to Linux servers) |
| 80 | HTTP (web, not encrypted) |
| 443 | HTTPS (web, encrypted) |
| 3306 | MySQL database |
| 5432 | PostgreSQL database |
| 6379 | Redis or Valkey cache |

`10.0.1.25:443` means "the HTTPS door of computer 10.0.1.25".

## DNS: the phone book

People remember names, not numbers. **DNS** turns `example.com` into an IP address.

```arch
title: How your browser finds a server
size: 6x2.9
node: y "Your browser" 0.2,0.75 browser:blue
node: d "DNS|the phone book" 4.4,0 route53
node: s "Server|93.184.215.14" 4.4,1.5 server:green
edge: y > d "1. where is it?" tl
edge: y > s "2. the page, please" bl
step: y > d | "Where is `example.com`?" DNS answers with a number: `93.184.215.14`.
step: y > s | The browser goes to this number, port 443, and asks for the page. The server sends it back.
```

## CIDR: a range of addresses

In AWS you often write a **range** of addresses, not only one. **CIDR** is the short way to write it.

`10.0.0.0/16` means: "all addresses that start with `10.0`".

The number after the slash says how many **bits** are fixed. You do not need the math. Remember this table:

| CIDR | What stays fixed | How many addresses | Use |
|---|---|---|---|
| `10.0.0.0/16` | `10.0` | 65,536 | A whole network |
| `10.0.1.0/24` | `10.0.1` | 256 | One subnet |
| `10.0.1.0/28` | first part of the last number | 16 | The smallest AWS subnet |
| `203.0.113.7/32` | everything | 1 | One exact computer |
| `0.0.0.0/0` | nothing | All of them | The whole internet |

> [!key] Two easy rules
> A **bigger** number after the slash means a **smaller** range.
> `0.0.0.0/0` means **everyone in the world**. When you see it in a firewall rule, stop and think.

Play with the [IP range calculator](#/tools/cidr). Type `10.0.0.0/16` and cut it into `/24` pieces.

## Subnet: a smaller part of the network

A **subnet** is one piece of a bigger network. If the network is a building, a subnet is one floor. You can have a public floor with a reception, and a private floor with a lock.

## Firewall: the guard at the door

A **firewall** checks each message: where does it come from, and which door does it want? Then it allows or blocks it. In AWS the main firewall is the [security group](#/ch/security-groups).

## HTTP and HTTPS

**HTTP** is the language of web pages. **HTTPS** is the same language, but locked, so nobody on the way can read it. The lock is called **TLS**. Always use HTTPS. AWS gives free certificates for load balancers and CloudFront.

## Follow one request

You type `https://shop.example.com` and press Enter:

1. DNS gives the IP address.
2. Your browser knocks on port **443**.
3. The firewall checks: is port 443 open for everyone? Yes.
4. The server sends the page.
5. To make the page, the server asks the database on its **private** IP, port 5432.
6. The database firewall allows only the web server. Strangers cannot reach it.

You just described the network of most websites in the world.

> [!exercise] Calculate and decide
> Try it in your head first, then use the [IP range calculator](#/tools/cidr).
>
> 1. How many addresses has a `/24`, and how many a `/26`?
> 2. Is `10.0.5.17` inside `10.0.4.0/23`?
> 3. Do `10.0.0.0/16` and `10.0.128.0/20` overlap?
> 4. Your laptop has the address `192.168.1.20`. Can a friend in another city reach it with this address?
>
> **Answers:** 1. 256 and 64. In a subnet, AWS keeps 5 for itself, so you can use 251 and 59. 2. Yes. A `/23` has 512 addresses: from `10.0.4.0` to `10.0.5.255`. 3. Yes, the second is a part of the first. 4. No. It is a private address. Thousands of homes use the same one.

## Summary

- An IP is an address. A port is a door. DNS is the phone book.
- Private IPs are free and hidden. Public IPv4 addresses cost about $3.65 a month.
- `/16` is big, `/24` is small, `/32` is one computer, `0.0.0.0/0` is everyone.

```quiz
Q: Which range is bigger, /16 or /24?
A: /16. A smaller number after the slash means a bigger range.
Q: A rule opens port 5432 to 0.0.0.0/0. Why is that bad?
A: It opens your PostgreSQL database to everyone on the internet.
Q: What does DNS do?
A: It turns a name like example.com into an IP address.
```
