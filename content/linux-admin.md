# Linux: Users, Services, Disks and Updates

In [the first Linux chapter](#/ch/linux-basics) you were a visitor on the server. Now you are the owner. This chapter covers the five things that an administrator does: permissions, programs, services, disks and updates.

## Who are you?

```bash
whoami
id
```

- **root** is the boss. Root can do everything, also destroy everything.
- **You** are a normal user. On Amazon Linux the name is `ec2-user`, on Ubuntu it is `ubuntu`.

`sudo` runs **one** command as root:

```bash
sudo dnf install -y nginx
```

> [!mistake] Living as root
> Do not work as root all day. One wrong space in a command, and the system is gone. Use `sudo` only for the one command that needs it.

## File permissions

```bash
ls -l config.yml
```

```output
-rw-r----- 1 shop web 220 Dec 21 10:00 config.yml
```

Read the first column like this:

| Part | Who | Here |
|---|---|---|
| `rw-` | The **owner** (`shop`) | May read and write |
| `r--` | The **group** (`web`) | May read |
| `---` | **Everybody else** | Nothing |

`r` is read, `w` is write, `x` is run (for a folder, `x` means: may go inside).

People write this as three numbers. Add them: read = 4, write = 2, run = 1.

| Number | Letters | Good for |
|---|---|---|
| `600` | `rw-------` | A file with a password |
| `400` | `r--------` | An SSH key |
| `644` | `rw-r--r--` | A normal file |
| `755` | `rwxr-xr-x` | A program or a folder |
| `777` | `rwxrwxrwx` | **Never** |

```bash
chmod 600 secret.conf
sudo chown shop:web config.yml
```

> [!mistake] chmod 777
> When something says `Permission denied`, many guides say `chmod 777`. It means: everybody may change this file. The real fix is to find out **which user** runs the program, and to give the file to this user with `chown`.

## Programs that run now

| Command | What it shows |
|---|---|
| `top` (or `htop`) | CPU and memory, live. `q` leaves. |
| `ps aux` | All programs that run |
| `ps aux \| grep nginx` | Only nginx |
| `free -h` | Memory. Look at the column **available**. |
| `uptime` | How long the server runs, and the load |

```output
 10:12:03 up 14 days,  2:03,  1 user,  load average: 3.90, 2.10, 0.80
```

The three numbers are the average work of the last 1, 5 and 15 minutes. Compare them with the number of CPUs (`nproc`). On a server with 2 CPUs, a load of 3.9 means that programs wait. Here the first number is the largest, so the problem started a few minutes ago.

Stop a program:

```bash
kill 4121
kill -9 4121
```

First the polite way. `-9` is the hard way: the program cannot clean up. Use it only when the first does not help.

## Services: programs that always run

A web server must start when the computer starts, and it must come back after a crash. **systemd** does this. Its command is `systemctl`:

| Command | What it does |
|---|---|
| `systemctl status nginx` | Does it run? Shows the last log lines too. |
| `sudo systemctl start nginx` | Start now |
| `sudo systemctl stop nginx` | Stop now |
| `sudo systemctl restart nginx` | After you changed a setting |
| `sudo systemctl enable --now nginx` | Start now **and** after each restart of the server |

> [!mistake] start without enable
> The app works for weeks. Then the server restarts at night, and the app does not come back. `start` is only for now. `enable` is for after a restart.

### Your own app as a service

```text
[Unit]
Description=Shop API
After=network-online.target
Wants=network-online.target

[Service]
User=shop
WorkingDirectory=/opt/shop
EnvironmentFile=/etc/shop/env
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

Save it as `/etc/systemd/system/shop.service`, and then:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now shop
```

`Restart=always` is the important line. If the app crashes, systemd starts it again after 3 seconds.

### Logs of a service

```bash
journalctl -u shop -n 50 --no-pager
journalctl -u shop -f
journalctl -u shop --since "10 minutes ago" -p err
```

| Option | Meaning |
|---|---|
| `-u shop` | Only this service |
| `-n 50` | The last 50 lines |
| `-f` | Follow, like `tail -f` |
| `-p err` | Only errors |

## Disks

```bash
df -h
```

```output
Filesystem      Size  Used Avail Use% Mounted on
/dev/nvme0n1p1  8.0G  7.7G  0.3G  97% /
```

97% is full in practice. A full disk creates strange errors: the database stops, you cannot log in, files are empty.

What uses the space?

```bash
sudo du -xh / --max-depth=2 2>/dev/null | sort -h | tail -15
```

The usual suspects:

| What | How to clean |
|---|---|
| Old logs of systemd | `sudo journalctl --vacuum-size=200M` |
| Docker images | `docker system prune` (reads out what it will delete) |
| Package cache | `sudo dnf clean all` or `sudo apt clean` |
| Your own app logs | Turn on `logrotate` |

> [!note] Deleted, but still full
> You deleted a 5 GB log file, and `df` shows no change. A program still has the file open. Find it with `sudo lsof +L1` and restart that program.

**Make the disk larger on AWS.** First change the size of the EBS volume in the console. Then tell Linux:

```bash
lsblk
sudo growpart /dev/nvme0n1 1
sudo xfs_growfs /
```

Ubuntu normally has another file system. There the last line is `sudo resize2fs /dev/nvme0n1p1`.

## Install and update software

| Task | Amazon Linux, Red Hat | Ubuntu, Debian |
|---|---|---|
| Install | `sudo dnf install -y nginx` | `sudo apt install -y nginx` |
| Update everything | `sudo dnf upgrade -y` | `sudo apt update && sudo apt upgrade -y` |
| Remove | `sudo dnf remove nginx` | `sudo apt remove nginx` |
| Search | `dnf search postgres` | `apt search postgres` |

> [!note] Amazon Linux 2023 waits for you
> It stays on one fixed version of its packages, so that all your servers are the same. `sudo dnf check-release-update` shows newer versions, and `sudo dnf upgrade --releasever=latest` goes to the newest.

## Jobs at a fixed time

**cron** starts a command at a time that you choose. Open your list with `crontab -e`:

```text
# minute hour day month weekday   command
30 3 * * *      /opt/shop/backup.sh >> /var/log/backup.log 2>&1
*/5 * * * *     /opt/shop/check.sh
0 8 * * 1       /opt/shop/report.sh
```

The lines mean: every day at 03:30, every 5 minutes, and Mondays at 08:00. The time zone of most cloud servers is **UTC**.

> [!tip] In the cloud, think twice about cron
> A cron job lives on **one** server. If the server dies, nobody notices that the backup stopped. [EventBridge Scheduler](#/ch/sns-eventbridge) with Lambda does not have this problem.

## Five minutes on a sick server

When someone says "the server is slow", run these commands first, in this order:

```bash
uptime
free -h
df -h
systemctl --failed
journalctl -p err -n 20 --no-pager
```

This shows load, memory, disk, broken services and the last errors. In most cases the reason is already on the screen.

> [!exercise] Break it and repair it
> On a practice server (not at work!):
>
> 1. Install nginx, and enable it.
> 2. Write a mistake into `/etc/nginx/nginx.conf`, for example remove one `;`.
> 3. Restart nginx. It fails.
> 4. Find the reason with `systemctl status nginx` and `sudo nginx -t`.
> 5. Repair it.
>
> **What you should see:** The restart says only "Job for nginx.service failed". The useful message comes from `sudo nginx -t`, for example `invalid number of arguments in "worker_processes" directive in /etc/nginx/nginx.conf:5`. The missing `;` is in line 5. Nginx reads the next line as a part of it, so the message can sound strange. Good habit: run `sudo nginx -t` **before** every restart, and use `systemctl reload`. A reload with a mistake keeps the old settings, and the website stays online.

## Summary

- Use `sudo` for one command. Do not live as root, and never use `chmod 777`.
- `systemctl enable --now` starts a service now and after each restart.
- `journalctl -u name` shows the logs of a service.
- `df -h` shows a full disk, and `du` shows why.
- Sick server: `uptime`, `free`, `df`, `systemctl --failed`, `journalctl`.

```quiz
Q: What does chmod 600 mean?
A: Only the owner may read and write the file. Nobody else may do anything.
Q: Your app works, but after a restart of the server it is gone. What did you forget?
A: systemctl enable.
Q: The load average is 7.5 on a server with 2 CPUs. Is this good?
A: No. More programs want to work than there are CPUs, so they wait.
Q: Where do you look first when a service does not start?
A: systemctl status and journalctl -u with the name of the service.
```
