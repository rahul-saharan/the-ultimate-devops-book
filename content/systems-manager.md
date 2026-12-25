# Systems Manager: Control Many Servers Without SSH

You have 20 servers. An update must be installed on all of them today. Do you log in 20 times? No. **AWS Systems Manager** (short: **SSM**) does it for you.

It is a box with many tools. Four of them are worth learning first:

| Tool | What it does |
|---|---|
| **Session Manager** | Opens a terminal on a server, without SSH, keys or open ports |
| **Run Command** | Runs one command on many servers |
| **Parameter Store** | Keeps settings and small secrets |
| **Patch Manager** | Installs security updates on a schedule |

## How it works

A small program, the **SSM Agent**, runs on each server. It asks AWS again and again: "Is there work for me?" So the server calls **out**. Nobody needs to come **in**.

```arch
title: Session Manager opens no door to your server
size: 5.8x2.8
group: "VPC" 3,0 2.8x2.75 vpc
group: "Private subnet, no open ports" 3.3,0.4 2.2x2.1 private
node: u "You|browser or CLI" 0,0.85 user:blue
node: iam "IAM|may you?" 1.6,0 iam
node: ssm "Systems Manager" 1.6,1.7 ssm
node: s "Server|with SSM Agent" 3.9,0.85 ec2
edge: u > iam "1" rl
edge: u > ssm "2" rl
edge: s > ssm "3 calls out" lr
step: u > iam | You ask for a session. **IAM** checks whether you may connect to this server.
step: u > ssm | Your terminal talks to **Systems Manager**, not to the server.
step: s > ssm | The agent on the server already has a connection **out** to Systems Manager. Your keys and the answers travel through it. Port 22 stays closed.
```

> [!key] Why this is better than SSH
> - No port 22 open, so robots cannot attack it.
> - No key files that people lose or copy.
> - IAM decides who may connect. When a person leaves the company, the access ends.
> - Every session can be saved in a log.

## Get a server ready

The server needs two things:

1. **The agent.** Amazon Linux 2023 and most AWS images for Ubuntu already have it.
2. **Permission.** The role of the server needs the policy `AmazonSSMManagedInstanceCore`.

```bash
aws iam create-role --role-name web-server \
  --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ec2.amazonaws.com"},"Action":"sts:AssumeRole"}]}'

aws iam attach-role-policy --role-name web-server \
  --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore

aws iam create-instance-profile --instance-profile-name web-server
aws iam add-role-to-instance-profile --instance-profile-name web-server \
  --role-name web-server
```

> [!jargon] Instance profile
> A small wrapper around a role, so that a server can wear it. The console creates it for you. On the command line you do it yourself.

Which servers can Systems Manager see?

```bash
aws ssm describe-instance-information \
  --query 'InstanceInformationList[].[InstanceId,PingStatus,PlatformName]' --output table
```

## Session Manager: open a terminal

```screen
path: EC2 > Instances > i-0abc1234 > Connect to instance
title: Connect without SSH
tabs: EC2 Instance Connect | *Session Manager {1} | SSH client | EC2 serial console
p: Connect to your instance without SSH keys, a bastion host, or opening any inbound ports. {2}
buttons: Cancel | !Connect {3}
---
1. [+] **Session Manager.** Choose this tab. The other tabs need an open port or a key.
2. **No open ports.** The security group of the server can be empty for incoming traffic.
3. **Connect.** A new browser tab opens with a terminal. If the button is grey, the agent or the role is missing. After adding a role, wait a few minutes.
```

From your own computer (you need the small Session Manager plugin):

```bash
aws ssm start-session --target i-0abc1234
```

You can even reach a private database through a server, as if it were on your laptop:

```bash
aws ssm start-session --target i-0abc1234 \
  --document-name AWS-StartPortForwardingSessionToRemoteHost \
  --parameters '{"host":["shop.abc.us-east-1.rds.amazonaws.com"],"portNumber":["5432"],"localPortNumber":["5432"]}'
```

Now connect your database tool to `localhost:5432`.

## Run Command: one command, many servers

This checks the free disk space on all servers with the tag `env = test`:

```bash
aws ssm send-command \
  --document-name AWS-RunShellScript \
  --targets Key=tag:env,Values=test \
  --parameters 'commands=["df -h /","uptime"]' \
  --max-concurrency 5 --max-errors 1
```

- `--max-concurrency 5` works on five servers at a time.
- `--max-errors 1` stops when more than one fails. This protects the rest.

See the results:

```bash
aws ssm list-command-invocations --details \
  --query 'CommandInvocations[].[InstanceId,Status,CommandPlugins[0].Output]' --output text
```

## Parameter Store: settings in one place

Do not write settings into your code. Keep them here:

```bash
aws ssm put-parameter --name /shop/prod/db-host --type String \
  --value shop.abc.us-east-1.rds.amazonaws.com

aws ssm put-parameter --name /shop/prod/api-key --type SecureString \
  --value 'change-me'

aws ssm get-parameters-by-path --path /shop/prod --with-decryption
```

`SecureString` is encrypted with a key. The names look like folders, so a role can get access to `/shop/prod/*` only.

| | Parameter Store | Secrets Manager |
|---|---|---|
| Price | Standard parameters are free | $0.40 per secret each month |
| Changes passwords automatically | No | Yes |
| Good for | Settings, simple secrets | Database passwords |

Read more in [KMS and Secrets Manager](#/ch/kms-secrets).

## Patch Manager: updates while you sleep

Old software is one of the most common ways into a server. Patch Manager looks for missing updates and installs them.

1. Open **Systems Manager**, then **Patch Manager**, then **Create patch policy**.
2. First choose **Scan** only, and look at the report for a week.
3. Then choose **Scan and install**, for example Sunday at 03:00.
4. Start with the test servers. Production follows some days later.

> [!warning] Updates can restart a server
> Allow a restart only at a quiet time, and with at least two servers behind a load balancer. Or do it the modern way: do not repair servers. Build a new image each month, and replace them.

## What does it cost?

For your EC2 servers, Session Manager, Run Command, Patch Manager and standard parameters are **free**. Since September 2026, servers **outside** AWS cost $0.05 per session and $0.002 per command.

> [!cost] The hidden part
> A server in a private subnet must reach the Systems Manager address. That needs a NAT gateway (about $33 a month) or VPC endpoints (about $7 a month for each, in each zone, and you need two or three). If you already have a NAT gateway, there is nothing extra to pay for, only a little traffic.

## Problems

| Problem | Look at |
|---|---|
| The server is not in the list | Role with `AmazonSSMManagedInstanceCore`? Agent running? Way out to port 443? |
| **Connect** is grey | Wait five minutes after you add the role, or restart the agent |
| `TargetNotConnected` | The server is stopped, or in another Region |
| `SessionManagerPlugin is not found` | Install the plugin on your computer |

## Clean up

```bash
aws ssm delete-parameters --names /shop/prod/db-host /shop/prod/api-key
```

> [!exercise] A day without SSH
> 1. A server is running, but it does not appear in Systems Manager. It is in a private subnet without NAT. Name three possible reasons.
> 2. You must update a program on 80 servers. How do you do it so that a mistake does not stop all of them?
> 3. Where do you put the address of the database, and where its password?
> 4. The security team asks: "Who was on this server on Tuesday?" Where is the answer?
>
> **Answers:** 1. No role with `AmazonSSMManagedInstanceCore`. No way to AWS: it needs the endpoints `ssm` and `ssmmessages` (old agents also `ec2messages`), or a NAT. Or the agent is not running. 2. Run Command with a tag, `max-concurrency` 10% and `max-errors` 1. Try it with the test servers first. 3. The address: Parameter Store, free. The password: a `SecureString` in Parameter Store, or Secrets Manager if it should change by itself. 4. In CloudTrail (who opened a session) and in the session log in S3 or CloudWatch, if you switched it on.

## Summary

- Session Manager gives you a terminal without open ports and keys.
- Run Command does one thing on many servers. Choose them by tag.
- Parameter Store keeps settings for free.
- The server needs the agent, a role and a way out to AWS.

```quiz
Q: Which port must be open in the security group for Session Manager?
A: None. The agent on the server connects out to AWS.
Q: The server does not appear in Systems Manager. What are the first two things to check?
A: The role with AmazonSSMManagedInstanceCore, and a way out to the internet or VPC endpoints.
Q: Why use max-errors with Run Command?
A: If the command breaks something, it stops before it reaches all servers.
```
