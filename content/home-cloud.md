# Build Your Own Cloud at Home

An old laptop in a drawer can do what a cloud server for $25 a month does. In this chapter, you turn it into a **real server**: it runs day and night, it is safe, and you can reach it from anywhere, without opening a door into your home.

You learn Linux, networks, security and backups on a machine that is yours. In a job interview, "I run my own server at home" opens the best conversations.

> [!key] The honest answer first
> **Good at home:** learning, your portfolio, a blog, your photos, tools for the family, test environments, a runner for your pipelines.
> **Not good at home:** a shop that people pay for, data of customers, your only email. If your internet is down, everything is down.

## The plan

```arch
title: From an old laptop to your own cloud
size: 6.4x4.2
group: "Your home: the router has no open door" 2.9,0 3.4x4.1 account
node: pub "Everybody|sees your blog" 0.1,0.3 globe
node: cf "Cloudflare|domain, HTTPS" 1.5,0.3 cloud:orange
node: me "You|on the way" 0.1,1.55 mobile
node: ts "Tailscale|private network" 1.5,1.55 lock:purple
node: tun "Tunnel|calls out" 3.2,0.3 door:green
node: srv "Old laptop|Ubuntu, Docker" 4.7,1.55 laptop:blue
node: disk "USB disk|copy 2" 4.7,2.95 disk
node: far "Cloud bucket|copy 3" 1.5,2.95 bucket:green
edge: pub > cf
edge: tun > cf
edge: tun > srv rt
edge: me > ts
edge: ts > srv
edge: srv > disk
edge: disk > far
step: pub > cf | **Visitors** open `blog.example.com`. They reach Cloudflare, not your home.
step: tun > cf | A small program at home **calls out** to Cloudflare and keeps the line open. Requests come back on this line. The router needs no open door.
step: me > ts | **You** reach everything else, SSH and private tools, over Tailscale. Nobody else can even see it.
step: srv > disk | **Backups** every night, on another disk, and in another place.
```

## Step 1: Which computer?

| Computer | Price | Power | My opinion |
|---|---|---|---|
| **Old laptop** (2015 or newer) | $0 | 5 to 15 W | **Best start.** The battery is a free emergency power supply, screen and keyboard are there. |
| **Used mini PC from an office** (Lenovo Tiny, Dell Micro, HP Mini) | About $80 to $200 | 6 to 15 W | **Best to buy.** Small, silent, strong. 8th generation Intel or newer. |
| **New mini PC** (Intel N100, N150) | From about $250 | 6 to 12 W | Good, but memory got very expensive in 2026 |
| **Raspberry Pi 5** | $45 to $385 without case, disk and power | 3 to 8 W | Fun, but for the same money a used mini PC is much faster |
| **Old desktop** | $0 | 40 to 100 W | Free to get, but not free to run, see below |
| **Old company server** | $100 to $300 | 100 to 300 W | Very loud, very hungry. Only for the cellar. |

What it needs:

- **64 bit**, at least 4 GB of memory. **8 GB** is comfortable, 16 GB is a dream.
- An **SSD**. If there is an old hard disk inside, a new 500 GB SSD is the best thing that you can buy.
- A **network cable** to the router. Wi-Fi works, but it is the reason for most strange problems.

> [!warning] Look at the battery first
> Is the bottom of the laptop bent? Does the touchpad stand up? Then the battery is swollen, and it can **burn**. Do not use it, do not press it. Bring the battery to a recycling place. The laptop also runs without it.

> [!cost] What does the power cost?
> `Watt × 8.76 × price for one kWh = price for one year`
>
> | Idle power | at $0.18 (USA) | at $0.30 (much of Europe) | at $0.40 (Germany) |
> |---|---|---|---|
> | 8 W, laptop or mini PC | $13 | $21 | $28 |
> | 15 W | $24 | $39 | $53 |
> | 60 W, old desktop | **$95** | **$158** | **$210** |
> | 150 W, old server | $237 | $394 | $526 |
>
> A small cloud server costs about $60 a year. So a laptop wins, and the "free" old desktop loses. A plug with a power meter costs $12 and tells you the truth.

## Step 2: Check it before you trust it

Start it once with a USB stick (next step), choose *Try* or open a terminal, and look:

```bash
free -h
lsblk -o NAME,SIZE,ROTA,MODEL
sudo smartctl -H -A /dev/sda
```

- `ROTA 1` means an old spinning disk, `0` means SSD.
- `smartctl` must say **PASSED**. Look at `Reallocated_Sector_Ct` and `Percentage Used`. Many bad sectors? Buy a new disk.
- Let the memory test run for one night. It is in the boot menu of many systems, or take [memtest86+](https://memtest.org).

In the **BIOS** (press F2, F10 or Del at the start), look for these three:

1. **After power loss: Power on.** After a power cut, the server comes back alone.
2. **Virtualization (VT-x or AMD-V): on.** You need it for virtual machines.
3. **Boot from USB: on.**

## Step 3: Which system?

| System | Take it if |
|---|---|
| **Ubuntu Server 26.04 LTS** | You start. Most guides, updates until 2031. **We take this one.** |
| **Debian 13** | You like it quiet and minimal |
| **Proxmox VE 9** | You have 16 GB or more and want several virtual machines, like your own EC2 |
| **TrueNAS** | You mainly want to store files on several disks |
| Windows or macOS | Better not. It works with Docker Desktop, but it restarts when it wants. |

Download the ISO file from `ubuntu.com/download/server`. Write it to a USB stick (4 GB or more) with **balenaEtcher** or **Rufus**. Everything on the stick is deleted.

> [!warning] The computer will be empty after this
> The installation deletes **everything** on the disk of the old computer. Copy your photos first. Really look into every folder.

```screen
cloud: plain
path: Ubuntu Server installer
title: The five important pages
h: Page by page
info: Type of installation = Ubuntu Server {1}
info: Network = enp0s25, 192.168.1.50 from the router {2}
info: Storage = Use an entire disk {3}
check: Set up this disk as an LVM group | Encrypt the LVM group {4}
input: Your server's name = home
input: Username = my-name
check: *Install OpenSSH server {5}
check: *Import SSH key from GitHub {6}
bar: Featured server snaps: choose nothing {7} || !Done
---
1. **Ubuntu Server.** Not "minimized". You need the normal tools to learn.
2. **Network.** Write this address down. You need it to connect.
3. [!] **Entire disk.** Look at the size: is it really the old computer's disk, and not your USB disk with photos?
4. **Encrypt.** If somebody steals the laptop, they cannot read it. But after each restart, somebody must type the password at the keyboard. For a server alone at home, most people leave it off.
5. **OpenSSH.** Yes! Without it, you cannot connect from your normal computer.
6. **Import key.** Type your GitHub name, and your public key is already there.
7. **Snaps.** Do **not** take Docker here. We install the original one later.
```

After the restart, you no longer need screen and keyboard. Close the lid later, not now: first tell the system that it must not sleep.

## Step 4: The first hour

From your normal computer:

```bash
ssh-copy-id my-name@192.168.1.50
ssh my-name@192.168.1.50
```

If you have no key yet: `ssh-keygen -t ed25519`. Now put this script on the server, **read it**, and run it:

```bash file=first-hour.sh
#!/usr/bin/env bash
# First hour with a new home server. Ubuntu Server 26.04. Run it as your normal user.
set -euo pipefail

HOME_NETWORK="192.168.1.0/24"     # look at your router: often 192.168.0.0/24 or 192.168.178.0/24

echo "== updates"
sudo apt-get update
sudo apt-get -y full-upgrade
sudo apt-get -y install curl git jq ufw unattended-upgrades smartmontools restic

echo "== never sleep, also with the lid closed"
sudo systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target
sudo mkdir -p /etc/systemd/logind.conf.d
printf '[Login]\nHandleLidSwitch=ignore\nHandleLidSwitchExternalPower=ignore\n' |
  sudo tee /etc/systemd/logind.conf.d/lid.conf > /dev/null

echo "== login only with a key"
if [[ ! -s ~/.ssh/authorized_keys ]]; then
  echo "STOP: first copy your key to this server with ssh-copy-id, or you lock yourself out." >&2
  exit 1
fi
printf 'PasswordAuthentication no\nPermitRootLogin no\n' |
  sudo tee /etc/ssh/sshd_config.d/10-home.conf > /dev/null
sudo sshd -t
sudo systemctl reload ssh

echo "== firewall: only SSH, only from home"
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow from "$HOME_NETWORK" to any port 22 proto tcp
sudo ufw --force enable

echo "== Docker"
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"

echo "Done. Log out and in again. Then: docker run --rm hello-world"
```

```bash
nano first-hour.sh
bash first-hour.sh
```

| Part | Why |
|---|---|
| `unattended-upgrades` | Security updates come by themselves, every day |
| `mask sleep.target` | The laptop never sleeps |
| `HandleLidSwitch=ignore` | It runs with a closed lid |
| `PasswordAuthentication no` | Robots try passwords all day. A key cannot be guessed. |
| `10-home.conf` | The number is important: the first setting wins, and Ubuntu has a file `50-cloud-init.conf` that allows passwords |
| `ufw` | Nothing comes in, only SSH, and only from your home network |

> [!mistake] Test before you log out
> Leave the first window open. Open a **second** one and try `ssh` again. If it does not work, you can still repair it in the first window.

**Always the same address:** open your router, look for *DHCP reservation* or *static lease*, and give this computer a fixed address. Otherwise it has another one after the next power cut, and you search for an hour.

> [!warning] Docker walks through the firewall
> A container with `ports: ["8080:8080"]` is open for the whole network, **also if ufw says no**. Docker writes its own rules. Always write `127.0.0.1:8080:8080`, or no port at all and use the tunnel. This surprises even experts.

## Step 5: The way in, without an open door

The old way is "port forwarding": you open a door in the router. Then your home address is public, robots knock all day, and with many providers it does not even work, because you share your address with others (CGNAT). There are two better ways, and you want **both**:

| | **Cloudflare Tunnel** | **Tailscale** |
|---|---|---|
| For whom? | Everybody: your blog, your portfolio | Only you and your family |
| Needs | A domain at Cloudflare | An account, a small app on each device |
| Price | $0 | $0, up to 6 people, unlimited devices |
| Good for | Websites | SSH, databases, admin pages, files |
| Take care | Cloudflare can read the traffic. No big video streaming. | Nothing is public |

### Tailscale: two minutes

On the server:

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up --ssh
sudo ufw allow in on tailscale0
```

It shows a link. Open it, and log in. Then install the app on your phone and your laptop, with the same account. From now on, `ssh my-name@home` works from everywhere: from the train, from the office.

In the admin page of Tailscale, click the server and choose **Disable key expiry**. Otherwise you are locked out after 180 days.

### Cloudflare Tunnel: ten minutes

You need a domain whose DNS is at Cloudflare. [Connect a Domain](#/ch/connect-domain) shows how. A `.com` costs about $10 a year, and this is the only thing you pay.

```screen
cloud: plain
path: Cloudflare › Networking › Tunnels › home
title: Tunnel "home"
bar: home || !Create Tunnel {1}
tabs: Overview | *Routes | Settings
bar: Published applications || Add route {2}
input: Subdomain = blog
select: Domain = example.com
input: Service URL = http://proxy:80 {3}
buttons: !Add route
h: Connector
info: Status = Healthy, 4 connections {4}
info: Token = eyJhIjoiNz... {5}
---
1. **Create Tunnel.** Give it a name, for example the name of the computer. Choose **Docker** as the way to install it.
2. **Add route.** Choose *Published application*. One line for each name. Cloudflare makes the DNS record and the HTTPS certificate by itself.
3. **Service URL.** Where should the requests go **inside** your home? Here: to the container with the name `proxy`.
4. **Healthy.** The program at home is connected. `Down` means: it does not run, or port 7844 to the outside is blocked.
5. [!] **Token.** Part of the command that you see there. Everybody who has it can answer for your domain. Into the file `.env`, never into Git.
```

In the [next chapter](#/ch/home-cloud-apps), you start this tunnel together with your first apps.

> [!tip] A door with a lock for private pages
> In Cloudflare under **Access**, you can put a login page in front of any name: "only my email address and my sister's". Free for up to 50 people. Your app needs no change.

## Step 6: Make it safe

At home, your server sits next to the computer with your bank papers. So:

- [ ] **Only keys** for SSH, no password.
- [ ] **No open port** in the router. Switch off **UPnP** too, it opens doors by itself.
- [ ] **Updates by themselves**, also for the containers.
- [ ] **A network of its own**, if your router can do it: many can put the server into the *guest network*. Then a hacked blog cannot see your laptop.
- [ ] **No admin page** on the internet. Portainer, databases, Proxmox: only over Tailscale.
- [ ] **A backup** that cannot be deleted from the server.
- [ ] **Physically:** air on all sides, not on a carpet, not in a closed cupboard. A smoke detector in the room.

## Step 7: Power and accidents

| What happens | What helps |
|---|---|
| Power is gone for a minute | A laptop does not notice it. For a mini PC: a small UPS, about $60 to $90. The router needs one too! |
| Power is gone for hours | BIOS: *power on after loss*. Everything starts alone, because of `restart: unless-stopped`. |
| The disk dies | It will happen. Backup, see next chapter. |
| The internet is gone | Nothing helps. This is why the shop is not at home. |
| Water, fire, thief | The copy that is **not** in your home |

## One computer is not enough?

After some months, many people have two or three. Then you can build a real cluster:

- **Proxmox** on each: virtual machines, snapshots, and you move a machine from one computer to the other.
- **k3s** on each: a real Kubernetes with several nodes, for the price of electricity. See [Create a Cluster](#/ch/k8s-clusters).

Do it to learn. Not because your blog needs it.

## Home, small server or big cloud?

| | At home | Small rented server | AWS, Azure, Google |
|---|---|---|---|
| 8 GB memory, 500 GB disk | $13 to $30 a year for power | $150 to $300 a year | $400 to $700 a year |
| Internet upload | 10 to 50 Mbit/s | 1 Gbit/s | Very fast, each GB costs |
| Who repairs it? | You | The company, but not your system | Mostly them |
| You learn | **Everything** | Linux and networks | What companies want |

Use all three: home for learning, a small server for things that must stay online, and the big cloud for the job.

> [!exercise] Check yourself
> 1. Pull the power plug of the server (a laptop: hold the power button). Does everything come back alone?
> 2. Go out, use the internet of your phone. Can you reach the server with `ssh my-name@home`?
> 3. From the phone internet, open `http://YOUR-HOME-ADDRESS`. Does anything answer?
>
> **Right answers:** yes, yes, **no**.

## Summary

- An old laptop or a used mini PC is the best home server. Watch the watts.
- Ubuntu Server, SSH only with a key, firewall, automatic updates: one hour.
- Nobody comes in through the router. The tunnel calls out.
- Cloudflare Tunnel for the public, Tailscale for you.
- Docker ignores `ufw`. Write `127.0.0.1` in front of each port.

```quiz
Q: How can visitors reach your blog if the router has no open port?
A: A small program at home calls Cloudflare and keeps the line open. Visitors talk to Cloudflare, and the requests come in over this line.
Q: Why is a free old desktop often not cheap?
A: It needs about 60 watts, day and night. In many countries that is $100 to $200 a year, more than a small rented server.
Q: ufw blocks everything, but your container is open for the whole network. Why?
A: Docker writes its own firewall rules for published ports. Use 127.0.0.1 in front of the port, or no port and a tunnel.
```
