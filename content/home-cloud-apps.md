# Put Apps Online From Home, for Free

Your home server runs and is safe. Now it gets something to do. This chapter shows three ways to put apps online, from simple to professional, and the things without which no server should live: **HTTPS, backups, monitoring, updates**.

## Three ways

```arch
title: Which way fits you?
size: 6.3x2.6
node: a "Docker Compose|you see everything" 0.4,0.5 containers:blue
node: b "Coolify|click and deploy" 2.6,0.5 cloud:purple
node: c "k3s|like in a company" 4.8,0.5 k8s:k8s
edge: a > b dashed
edge: b > c dashed
```

| | A. Docker Compose | B. Coolify or Dokploy | C. k3s |
|---|---|---|---|
| Feels like | One file | Your own Vercel or Heroku | Kubernetes at work |
| Needs | 1 GB of memory | 2 GB only for itself | 1 GB only for itself |
| New app | Write 8 lines | Choose a Git repository, click | Write YAML or use Argo CD |
| You learn | How it really works | Little, but you are fast | What companies pay for |
| My advice | **Start here** | When you have five apps | When you learn for a job |

## Way A: One file for everything

This one folder is your whole cloud. Make it on the server:

```bash
sudo mkdir -p /srv/home && sudo chown "$USER" /srv/home
cd /srv/home && git init
```

```yaml file=compose.yaml
services:
  tunnel:
    image: cloudflare/cloudflared:2026.12.2
    restart: unless-stopped
    command: tunnel --no-autoupdate run
    environment:
      TUNNEL_TOKEN: ${TUNNEL_TOKEN:?get it from the Cloudflare dashboard}

  proxy:
    image: caddy:2
    restart: unless-stopped
    volumes: ["./Caddyfile:/etc/caddy/Caddyfile:ro"]

  blog:
    image: nginx:alpine
    restart: unless-stopped
    mem_limit: 128m
    volumes: ["./blog:/usr/share/nginx/html:ro"]

  notes:
    image: ghcr.io/my-name/notes:v1
    restart: unless-stopped
    mem_limit: 512m
    environment:
      DATABASE_URL: postgres://notes:${DB_PASSWORD}@db:5432/notes
    depends_on:
      db: { condition: service_healthy }

  db:
    image: postgres:17
    restart: unless-stopped
    environment:
      POSTGRES_USER: notes
      POSTGRES_DB: notes
      POSTGRES_PASSWORD: ${DB_PASSWORD:?write it into .env}
    volumes: ["db:/var/lib/postgresql/data"]
    healthcheck:
      test: pg_isready -U notes -h 127.0.0.1
      interval: 5s
      retries: 20

volumes:
  db:
```

```text file=Caddyfile
{
	auto_https off
}

http://blog.example.com {
	reverse_proxy blog:80
}

http://notes.example.com {
	reverse_proxy notes:8080
}
```

```text file=.env
TUNNEL_TOKEN=eyJhIjoiNz...
DB_PASSWORD=write-a-long-one-here
```

```text file=.gitignore
.env
dumps/
```

```arch
title: The way of one request
size: 6.4x3.2
group: "Your server, no open port" 2.6,0 3.7x3.1 account
node: v "Visitor" 0.1,1 user
node: cf "Cloudflare|HTTPS ends here" 1.35,1 cloud:orange
node: t "tunnel" 2.7,1 door:green
node: p "proxy|which name?" 3.9,1 split:purple
node: b "blog" 5.2,0 file:blue
node: n "notes|and its db" 5.2,1.9 container:teal
edge: v > cf
edge: cf > t
edge: t > p
edge: p > b rl
edge: p > n rl
```

Do you see what is **missing** in `compose.yaml`? There is no `ports:` anywhere. Nothing is open, not even in your own network. Only the tunnel comes in.

In Cloudflare, add two routes, both to `http://proxy:80`: `blog.example.com` and `notes.example.com`. Then:

```bash
mkdir blog && echo '<h1>Hello from my living room</h1>' > blog/index.html
docker compose up -d
docker compose ps
```

You have no app `notes`? Take these lines out, or put in any image that you built. Open `https://blog.example.com` on your phone. **It is online**, with HTTPS, for $0.

A third app is always the same: 6 lines in `compose.yaml`, 3 lines in the `Caddyfile`, one route in Cloudflare.

### New versions without your hands

You push to GitHub, a pipeline builds the image ([One App 2](#/ch/one-app-2)). How does it get home? GitHub cannot reach your server, and that is good. So your server **asks**, every five minutes:

```bash file=update.sh
#!/usr/bin/env bash
set -euo pipefail
cd /srv/home
git pull --quiet --ff-only
docker compose pull --quiet
docker compose up -d --quiet-pull --remove-orphans
docker image prune -f > /dev/null
```

```bash
chmod +x update.sh backup.sh
crontab -e
```

```text
*/5 * * * *  /srv/home/update.sh >> /srv/home/update.log 2>&1
30 3 * * *   /srv/home/backup.sh >> /srv/home/backup.log 2>&1
```

This is GitOps with six lines: what is in Git runs at home. You change the number of a version in Git, from the beach, and five minutes later it is online.

## Way B: Coolify, your own Heroku

**Coolify** is a free program with a web page. You give it a Git repository, and it does the rest: build, start, domain, HTTPS, database, backups. **Dokploy** is very similar.

It needs a fresh server with 2 CPU cores, 2 GB of memory and 10 GB of disk **only for itself**. So take a machine with 4 GB or more. It wants ports 80 and 443, so do not run it next to way A.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash
```

> [!warning] Open it at once
> Go to `http://SERVER-ADDRESS:8000` **immediately** after the installation, and make your account. The first person who opens this page becomes the administrator. And never put this page on the internet: use Tailscale.

```screen
cloud: plain
path: Coolify › Projects › My Apps › New Resource
title: A new app from Git
menu: Dashboard | *Projects | Servers | Sources | Settings
tiles: Public Repository | *Private Repository (GitHub App) | Dockerfile | Docker Compose | Docker Image {1}
input: Branch = main
select: Build Pack = Nixpacks {2}
input: Ports Exposes = 3000 {3}
input: Domains = http://shop.example.com {4}
check: *Auto Deploy | Preview Deployments {5}
bar: Database: + New || PostgreSQL {6} | !Deploy {7}
---
1. **Where is the code?** With the GitHub App, Coolify hears about each push. Without a public address, choose *Public Repository* and deploy by a click or by its API.
2. **Build Pack.** *Nixpacks* looks at your code and guesses how to build it. If you have a Dockerfile, choose *Dockerfile*: then nobody guesses.
3. **Port.** The port on which your app listens **inside** the container. If it is wrong, you see "502 Bad Gateway".
4. **Domain.** With a Cloudflare Tunnel, write `http://`, because HTTPS already ended at Cloudflare. With `https://` you get a loop of redirects.
5. **Preview.** Each pull request gets its own address. Wonderful, but each one needs memory.
6. **Database.** One click, with a backup plan to a bucket. The address goes into your app as `DATABASE_URL`.
7. **Deploy.** You see each line of the build. The old version runs until the new one is healthy.
```

With a tunnel: add a route `*.example.com` to `http://localhost:80`. Then each new name works at once.

## Way C: k3s, for the job

**k3s** is a complete Kubernetes in one small program:

```bash
curl -sfL https://get.k3s.io | sh -
sudo k3s kubectl get nodes
```

Everything from [the Kubernetes part](#/ch/k8s-basics) works here. The best project that you can build at home is the complete part **[One App, From Code to Production](#/ch/one-app-1)**, with this cluster in place of kind. Argo CD asks GitHub, so it works behind your router without any open door.

## Backups: the only part that you must not skip

The rule is **3-2-1**: three copies, on two kinds of devices, one of them in another place.

```arch
title: 3-2-1
size: 6.2x2.7
node: s "Server|copy 1" 0.2,0.6 server:blue
node: r "restic|encrypts, at night" 2,0.6 lock:green
node: u "USB disk|copy 2" 4.4,0 disk
node: c "Cloud bucket|copy 3, far away" 4.4,1.45 bucket:orange
edge: s > r
edge: r > u rl
edge: r > c rl
```

**restic** is a small free program. It encrypts everything before it leaves your home, and it saves only what is new. As the far place, take any bucket: Backblaze B2, Cloudflare R2 (10 GB free) or S3.

```text file=/etc/restic.env
RESTIC_REPOSITORY=s3:https://ACCOUNT.r2.cloudflarestorage.com/home-backup
RESTIC_PASSWORD=a-very-long-password
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
```

```bash file=backup.sh
#!/usr/bin/env bash
# Every night: database and files, encrypted, to another place
set -euo pipefail
cd /srv/home

# shellcheck disable=SC1091
source /etc/restic.env          # RESTIC_REPOSITORY, RESTIC_PASSWORD and the keys of the bucket
export RESTIC_REPOSITORY RESTIC_PASSWORD AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY

mkdir -p dumps
docker compose exec -T db pg_dump -U notes --clean --if-exists notes > dumps/notes.sql
test -s dumps/notes.sql

restic backup --quiet compose.yaml Caddyfile .env blog dumps
restic forget --quiet --keep-daily 7 --keep-weekly 4 --keep-monthly 6 --prune
restic check --quiet --read-data-subset=5%

# Tell the monitoring: I was here. If this call is missing one day, you get an alarm.
if [[ -n "${PING_URL:-}" ]]; then curl -fsS -m 10 "$PING_URL" > /dev/null; fi
echo "backup ok: $(date)"
```

First time:

```bash
sudo chown root:"$USER" /etc/restic.env && sudo chmod 640 /etc/restic.env
set -a; source /etc/restic.env; set +a
restic init
./backup.sh
restic snapshots
```

> [!warning] The password belongs on paper
> restic says it itself: without the password, your data is **irrecoverably lost**. If it is only on the server, and the server burns, the backup is worthless. Write it on paper, and put it to your important documents.

**Why `pg_dump`, and not just copy the folder of the database?** The database writes all the time. A copy of its files is a photo of a moving car. `pg_dump` gives you a clean state.

### The fire drill

A backup that you have never restored is only a hope. I did it with exactly these files. First the accident: delete the table and the page. Then:

```bash
restic restore latest --target back
docker compose exec -T db psql -U notes < back/dumps/notes.sql
cp back/blog/index.html blog/
```

```output
 1 | buy milk
 2 | write a book
```

Everything was back in less than a minute. Do this once **now**, and once every three months. Put it into your calendar.

## Monitoring: who watches the watcher?

A program on the server cannot tell you that the server is dead. You need an eye **outside**:

| What | How | Price |
|---|---|---|
| Is the page online? | A free check from outside: UptimeRobot, Better Stack, or [Uptime Kuma](#/ch/monitoring-tools) at a friend's home | $0 |
| Did the backup run? | [healthchecks.io](https://healthchecks.io): the script calls an address at the end (`PING_URL`). If the call is missing, you get a message. | $0 for 20 jobs |
| Is the disk full, is it hot? | **Beszel** or **Netdata** on the server, look over Tailscale | $0 |

The second line is clever: you do not wait for bad news. You wait for **missing good news**.

## Apps that many people run at home

| For | App | In place of |
|---|---|---|
| Photos | Immich | Google Photos |
| Files, calendar | Nextcloud | Google Drive |
| Passwords | Vaultwarden | 1Password |
| No ads in the whole network | AdGuard Home, Pi-hole | |
| Movies and music | Jellyfin | |
| Smart home | Home Assistant | |
| Your own GitHub, with pipelines | [Forgejo](#/ch/cicd-own-server) | GitHub |
| Your own AI | [Ollama](#/ch/ai-devops) | ChatGPT, but smaller |

> [!best] Passwords and photos last
> Start with things that may break: a blog, a test app. When your backup has worked for three months and you did two fire drills, then bring your photos.

## Free places that are not at home

Sometimes you do not need a server at all. These are free for small things (December 2026):

| Service | What is free | The catch |
|---|---|---|
| **GitHub Pages** | Static pages, 1 GB | Only files, public repository |
| **Cloudflare Pages and Workers** | Static pages without limit, 100,000 function calls a day | No normal containers |
| **Vercel, Netlify** | Static pages and functions | Vercel's free plan is not for business |
| **Render** | One small app | Sleeps after 15 minutes, first visit is slow |
| **Google Cloud Run** | 2 million requests a month | Needs a credit card |
| **AWS Lambda, DynamoDB** | 1 million calls, 25 GB | Needs a credit card, set a budget |
| **Oracle Cloud** | A small Arm server for ever | Accounts sometimes get closed, keep a backup |
| **Neon, Supabase** | A small PostgreSQL | Sleeps when nobody uses it |

**A good mix for $10 a year** (only the domain): the page on Cloudflare, the API at home behind the tunnel, the database at home with a backup in R2.

## The complete list

Print it. If all boxes are checked, your home cloud is better than many company servers:

- [ ] SSH only with a key, no open port in the router
- [ ] Fixed address in the router, *power on after loss* in the BIOS
- [ ] Automatic security updates
- [ ] All settings in Git, all secrets in `.env`, not in Git
- [ ] `restart: unless-stopped` and a memory limit for each app
- [ ] Public only through the tunnel, private only over Tailscale
- [ ] Backup each night, in another place, encrypted, password on paper
- [ ] One restore tried, date: __________
- [ ] A check from outside that sends to your phone
- [ ] One page with notes: what runs where, and how to build it again

> [!cost] The whole bill
> | | A year |
> |---|---|
> | Old laptop | $0 |
> | Power, 10 W | $16 to $35 |
> | Domain | about $10 |
> | Cloudflare, Tailscale, Coolify, checks | $0 |
> | Backup, 20 GB in R2 (10 GB free) | about $2 |
> | **Together** | **about $30 to $50** |
>
> The same in a big cloud, two apps with a database, would be $400 and more.

> [!exercise] The final exam
> Take another old computer, or a virtual machine. Build everything again, only from Git and the backup. Measure the time. My goal for you: **under one hour**. If you can do this, you understood the most important idea of DevOps: servers are not pets.

## Summary

- Compose is enough for most homes. Coolify is comfortable, k3s is for learning the job.
- The server asks for news, nobody comes in.
- 3-2-1, encrypted, tested. The password on paper.
- Wait for missing good news: the backup reports each night.
- Everything in Git, so that you can build it again in an hour.

```quiz
Q: GitHub cannot reach your server at home. How does a new version get there?
A: The server asks every few minutes: git pull and docker compose pull. Argo CD does the same in Kubernetes.
Q: Why is a copy of the database folder not a good backup?
A: The database writes all the time, so the copy may be half old and half new. pg_dump gives a clean state.
Q: How do you notice that the backup did not run for two weeks?
A: The script calls an address at the end. If the call is missing, the service outside sends you a message.
```
