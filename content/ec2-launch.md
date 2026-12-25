# Launch Your First Web Server

In this chapter you start a server, open its page in your browser, connect to it, and delete it. It takes about 15 minutes and costs less than one cent if you clean up.

> [!note] Before you start
> You need an account with an alert ([Open Your AWS Account Safely](#/ch/aws-account)). If you use CloudShell, the CLI is ready.

## Way 1: with the console

```screen
path: EC2 > Instances > Launch an instance
title: The page Launch an instance
panel: Name and tags
input: Name = my-first-server {1}
panel: Application and OS Images (Amazon Machine Image)
tiles: *Amazon Linux::free {2} | Ubuntu::free | Windows::costs more | Red Hat::costs more
select: Architecture = 64-bit (Arm) {3}
panel: Instance type
select: Instance type = t4g.micro: 2 vCPU, 1 GiB memory {4}
panel: Key pair (login)
select: Key pair name = Proceed without a key pair {5}
panel: Network settings
check: Allow SSH traffic from {6} | Allow HTTPS traffic from the internet | *Allow HTTP traffic from the internet {7}
panel: Configure storage
input: 1x = 8 GiB, gp3 {8}
panel: Advanced details {9}
side: Summary
input: Number of instances = 1 {10}
info: Instance type = t4g.micro
info: Storage = 1 volume, 8 GiB
buttons: Cancel | !Launch instance {11}
end:
---
1. **Name.** Only a tag, for people. Always give one. "What is this server?" is a question that costs companies money.
2. **Amazon Linux.** The system on the disk. Amazon Linux and Ubuntu are free. Windows and Red Hat add a price for each hour.
3. [+] **Arm.** Servers with Graviton processors. About 20% cheaper. Most programs work.
4. [$] **Instance type.** The size, and the most important choice for your bill. **Compare instance types** opens a list with prices.
5. [+] **Key pair.** You do not need one with Session Manager. If you choose one, download the file now. You cannot do it later.
6. [!] **SSH.** Leave it off. If you need it, choose **My IP**, never **Anywhere**.
7. **HTTP.** Opens port 80, so that people can see your page.
8. [$] **Storage.** You pay for the size, not for what you use. You can make it bigger later, but not smaller.
9. **Advanced details.** Closed at first. Here you find the IAM role, **User data** and **Termination protection**.
10. [!] **Number of instances.** Look at it. A `10` in place of `1` is ten times the price.
11. [$] **Launch instance.** Now it starts, and now you pay.
```

The same in short steps:

1. Check the **Region** at the top right.
2. Open **EC2**, then **Launch instance**.
3. **Name:** `my-first-server`.
4. **Image:** Amazon Linux 2023, architecture **64-bit (Arm)**.
5. **Instance type:** `t4g.micro`.
6. **Key pair:** choose **Proceed without a key pair**. You will use Session Manager.
7. **Network settings:** allow **HTTP traffic from the internet**. Remove **SSH**.
8. **Storage:** 8 GB gp3.
9. Open **Advanced details** and paste this in **User data**:

```bash
#!/bin/bash
dnf install -y nginx
echo "<h1>Hello from my first server</h1>" > /usr/share/nginx/html/index.html
systemctl enable --now nginx
```

10. Choose **Launch instance**.

> [!jargon] User data
> **User data** is a script that runs one time, when the server starts for the first time. Use it to install software by itself.

Wait about two minutes. Copy the **Public IPv4 address** and open `http://` and that address in your browser. You should see your message.

> [!mistake] Using https by habit
> Your browser may open `https://`. This small server has no certificate, so that will fail. Type `http://` yourself.

## Way 2: with commands

```bash
# Find the newest Amazon Linux 2023 image for ARM
AMI=$(aws ssm get-parameter \
  --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 \
  --query Parameter.Value --output text)

# Create a firewall that allows only HTTP
SG=$(aws ec2 create-security-group --group-name web-demo \
  --description "HTTP only" --query GroupId --output text)
aws ec2 authorize-security-group-ingress --group-id $SG \
  --protocol tcp --port 80 --cidr 0.0.0.0/0

# Save the start script
cat > start.sh <<'END'
#!/bin/bash
dnf install -y nginx
echo "<h1>Hello from my first server</h1>" > /usr/share/nginx/html/index.html
systemctl enable --now nginx
END

# Start the server
ID=$(aws ec2 run-instances --image-id $AMI --instance-type t4g.micro \
  --security-group-ids $SG --user-data file://start.sh \
  --metadata-options HttpTokens=required \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=my-first-server}]' \
  --query "Instances[0].InstanceId" --output text)

aws ec2 wait instance-running --instance-ids $ID
aws ec2 describe-instances --instance-ids $ID \
  --query "Reservations[0].Instances[0].PublicIpAddress" --output text
```

`HttpTokens=required` turns on **IMDSv2**, a safer way for the server to read its own details. Always use it.

## Connect to the server

### Session Manager (best way)

No open port, no key file, and every login is recorded.

The server needs a role with one policy:

```bash
aws iam create-role --role-name ec2-ssm \
  --assume-role-policy-document '{
    "Version": "2012-10-17",
    "Statement": [{
      "Effect": "Allow",
      "Principal": { "Service": "ec2.amazonaws.com" },
      "Action": "sts:AssumeRole"
    }]
  }'
aws iam attach-role-policy --role-name ec2-ssm \
  --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore
aws iam create-instance-profile --instance-profile-name ec2-ssm
aws iam add-role-to-instance-profile \
  --instance-profile-name ec2-ssm --role-name ec2-ssm
aws ec2 associate-iam-instance-profile \
  --instance-id $ID --iam-instance-profile Name=ec2-ssm
```

Wait a few minutes. Then choose your server in the console, choose **Connect**, then **Session Manager**.

### SSH (old way)

SSH needs a **key pair** and an open port 22. If you must use it, allow only your own IP address (`/32`), never `0.0.0.0/0`.

## If the page does not open

| What you see | Reason | Fix |
|---|---|---|
| It loads for a long time, then fails | Firewall | Allow port 80 in the security group |
| "Connection refused" | nginx is not running yet | Wait two minutes, then check the script |
| Certificate or secure connection error | You used `https://` | Use `http://` |
| No public IP | The subnet does not give one | Launch again with **Auto-assign public IP** on |

To see what the start script did, connect and run:

```bash
sudo cat /var/log/cloud-init-output.log
```

## The buttons for a running server

```screen
path: EC2 > Instances > my-first-server
title: Instance state: what each button does
bar: my-first-server || Connect {1} | Instance state ▾ {2} | Actions ▾ {3}
panel: Instance state
p: Stop instance {4}
p: Start instance {5}
p: Reboot instance {6}
p: Hibernate instance
p: Terminate (delete) instance {7}
tabs: *Details | Status and alarms {8} | Monitoring | Security | Storage | Tags
info: Public IPv4 address = 203.0.113.10
info: Private IPv4 address = 10.0.1.25
info: IAM Role = -
---
1. **Connect.** Opens the ways to log in. Take the tab **Session Manager**.
2. **Instance state.** The menu below.
3. **Actions.** More: change the size, change the role, make an image, look at the system log.
4. [$] **Stop.** Like shutting down a computer. You do not pay for the server, but you **still pay for the disk**. The public IP address will be a new one next time.
5. **Start.** Starts it again, often on another machine in the data center. The disk is the same.
6. **Reboot.** A quick restart. Address and disk stay.
7. [!] **Terminate.** Deletes the server **and its first disk** for ever. There is no recycle bin.
8. **Status checks.** `3/3 checks passed` is good. If the first check fails, the problem is at AWS: stop and start the server, and it moves to another machine.
```

| | Stop | Terminate |
|---|---|---|
| Can I start it again? | Yes | **No** |
| Server price | $0 | $0 |
| Disk price | You pay | $0, the disk is gone |
| Public IP | New after start | Gone |

## Clean up

> [!warning] Do not skip this
> A forgotten `t4g.micro` with a public IP and disk costs about $10 a month, every month.

```bash
aws ec2 terminate-instances --instance-ids $ID
aws ec2 wait instance-terminated --instance-ids $ID
aws ec2 delete-security-group --group-id $SG
```

Then check that nothing is left:

```bash
aws ec2 describe-instances --query "Reservations[].Instances[].[InstanceId,State.Name]" --output table
aws ec2 describe-volumes --query "Volumes[].[VolumeId,Size,State]" --output table
aws ec2 describe-addresses --query "Addresses[].PublicIp" --output table
```

A terminated server stays in the list for about an hour. That is normal and free.

## Summary

- An image, a size, a firewall and a disk make a server.
- User data installs software at the first start.
- Connect with Session Manager and keep port 22 closed.
- Terminate the server and check disks and IP addresses.

> [!exercise] Try it yourself
> Change the message in the user data to your name. Launch, look, and terminate. Then do it a second time using only commands.
>
> **What to look for:** Your name is on the page about one minute after the start. If it is not: user data runs only at the **first** start, so a restart of an old server does not help. Read `/var/log/cloud-init-output.log`. At the end, the state must be `terminated`, and `aws ec2 describe-volumes` must show no disk that is left.
