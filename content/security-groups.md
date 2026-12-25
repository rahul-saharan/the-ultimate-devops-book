# Security Groups and Network ACLs

AWS has two firewalls inside a VPC. You will use the first one every day and the second one rarely.

| | **Security group** | **Network ACL (NACL)** |
|---|---|---|
| Guards | One server, database or load balancer | A whole subnet |
| Rules | Only "allow" | "Allow" and "deny" |
| Remembers? | Yes. Replies are allowed by themselves. | No. You must allow both ways. |
| Start | New group: nothing in, everything out | Default one: everything allowed |
| Use it | **Always** | When you must block one bad address |

> [!jargon] Stateful
> A security group is **stateful**: it remembers. If it lets a question in, it lets the answer out. A NACL is **stateless**: it forgets, so you write a rule for each direction.

## How a security group rule looks

| Type | Port | Source | Meaning |
|---|---|---|---|
| HTTPS | 443 | `0.0.0.0/0` | Everyone can open the website |
| SSH | 22 | `203.0.113.7/32` | Only one computer can log in |
| PostgreSQL | 5432 | `sg-app` | Only servers in the group `sg-app` |

## The best trick: groups that point to groups

Do not write IP addresses for your own servers. Point to another **security group**.

```arch
title: Each group trusts only the one before it
size: 6.2x1.7
node: i "Internet" 0,0.15 globe
node: a "Load balancer|sg-lb" 1.7,0.15 elb
node: b "App servers|sg-app" 3.4,0.15 ec2
node: c "Database|sg-db" 5.1,0.15 rds
edge: i > a "443"
edge: a > b "8080"
edge: b > c "5432"
step: i > a | `sg-lb` allows port 443 from **everybody**.
step: a > b | `sg-app` allows port 8080 only from `sg-lb`. Not from an IP address, but from the **group**.
step: b > c | `sg-db` allows port 5432 only from `sg-app`. An attacker on the internet cannot even knock on the door of the database.
```

- `sg-lb` allows 443 from everyone.
- `sg-app` allows 8080 **from sg-lb only**.
- `sg-db` allows 5432 **from sg-app only**.

You can add ten more app servers, and no rule changes. A stranger cannot reach the database, even with the password.

## Hands-on

```bash
VPC=vpc-0abc1234

LB=$(aws ec2 create-security-group --group-name sg-lb \
  --description "Load balancer" --vpc-id $VPC --query GroupId --output text)
APP=$(aws ec2 create-security-group --group-name sg-app \
  --description "App servers" --vpc-id $VPC --query GroupId --output text)

# Everyone can reach the load balancer on HTTPS
aws ec2 authorize-security-group-ingress --group-id $LB \
  --protocol tcp --port 443 --cidr 0.0.0.0/0

# Only the load balancer can reach the app
aws ec2 authorize-security-group-ingress --group-id $APP \
  --protocol tcp --port 8080 --source-group $LB
```

> [!mistake] Opening SSH to the world
> Port 22 with `0.0.0.0/0` is scanned by robots within minutes. Do not open port 22 at all. Use **Session Manager**, which needs no open port. The chapter [Launch Your First Web Server](#/ch/ec2-launch) shows how.

> [!mistake] Opening a database "just for testing"
> Never open 3306, 5432, 6379 or 27017 to `0.0.0.0/0`. Attackers find it, copy the data, delete it, and ask for money.

## In the console

```screen
path: EC2 > Security Groups > sg-0web123 (web) > Edit inbound rules
title: Edit inbound rules
bar: Inbound rules || Add rule {1}
table: Type | Protocol | Port range | Source | Description
row: HTTPS {2} | TCP | 443 | Anywhere-IPv4: 0.0.0.0/0 {3} | Website
row: PostgreSQL | TCP | 5432 | Custom: sg-0app456 {4} | Only from the app
row: (bad) SSH {5} | TCP | 22 | Anywhere-IPv4: 0.0.0.0/0 | test, delete later
buttons: Delete {6} | Cancel | Preview changes | !Save rules {7}
---
1. **Add rule.** One rule opens one door. You can only **allow**. There is no "deny" here.
2. **Type.** Choose the name, and the port is filled in for you.
3. **Anywhere.** The whole world. Right for a website on port 443, and almost never for anything else.
4. [+] **Another security group.** Type `sg-` and choose it. This is better than IP addresses, because it still works when servers change.
5. [!] **SSH from anywhere.** Robots try passwords on port 22 within minutes. Delete this rule, and use Session Manager.
6. **Delete.** Removes one rule. Open connections may live a little longer.
7. [!] **Save rules.** Works **immediately**, on all servers that use this group. You do not need a restart.
```

## Find dangerous rules

This command lists every rule that is open to the whole internet:

```bash
aws ec2 describe-security-group-rules \
  --query "SecurityGroupRules[?CidrIpv4=='0.0.0.0/0' && !IsEgress].[GroupId,IpProtocol,FromPort,ToPort]" \
  --output table
```

You should see only 80 and 443, on load balancers or public web servers.

## "My page does not open": check in this order

A page that loads forever and then fails (a **timeout**) is nearly always a network rule. "Connection refused" means the network works, but no program is listening.

1. Is the server running?
2. Does the security group allow the port **from you**?
3. Does the server have a public IP, or are you using the load balancer address?
4. Does the subnet have a route to the internet gateway?
5. Did someone change the NACL?
6. Is the program inside the server really listening on that port?

> [!cost]
> Security groups and NACLs are free.

> [!exercise] Write the rules
> Three groups: `lb` for the load balancer, `web` for the servers (port 8080), `db` for PostgreSQL.
>
> 1. Write the inbound rules for all three.
> 2. The page does not open. The browser waits for a long time. Refused or timeout, and what does this tell you?
> 3. A colleague adds port 22 from `0.0.0.0/0`, "only for today". What do you propose?
>
> **Answers:** 1. `lb`: 443 (and 80, only to send people to 443) from `0.0.0.0/0`. `web`: 8080 from the group `lb`. `db`: 5432 from the group `web`. 2. A timeout. The packets are thrown away, so a rule or a route is missing. With "refused", you reach the server, but the program is not running. 3. Session Manager. It needs no open port. "Only for today" rules live for years, and robots find an open port 22 within minutes.

## Summary

- Use security groups for everything. Use NACLs only for special blocks.
- Point groups to groups, not to IP addresses.
- Open only 80 and 443 to the world.
- Timeout means a rule or route problem. Refused means the program is not running.

```quiz
Q: You allow port 443 in. Must you also allow the reply out?
A: Not with a security group. It is stateful, so replies are allowed by themselves.
Q: How should the database group allow the app servers?
A: Allow the database port with the app security group as the source.
Q: How can you log in to a server without opening port 22?
A: Use Session Manager.
```
