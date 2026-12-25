# Prepare Your Computer

From the next chapter on, you will type commands. This chapter puts everything on your computer that you need: a terminal, an editor, Git, Node.js, Python and Docker. It takes about one hour, and you do it once.

Everything here is free. You do not need a cloud account or a credit card.

## What you need

- A computer with Windows 10 or 11, macOS, or Linux.
- 8 GB of memory. With 4 GB, everything works except the big Kubernetes parts.
- About 30 GB of free disk space.

> [!tip] This is a computer from work?
> Ask first. Many companies do not allow new programs. A cheap used laptop with Linux is perfect for learning, and later it can become [your own cloud](#/ch/home-cloud).

## The picture

Almost all servers in the cloud run **Linux**. So you want Linux on your desk too. On Windows, it runs inside Windows and is called **WSL**. A Mac is close enough to Linux.

```arch
title: What will be on your computer
size: 6.2x3.8
group: "Your computer" 0,0 6.2x3.8 account
group: "Linux (WSL on Windows)" 1.5,0.4 4.5x3.2 soft
node: ed "Editor|you write files" 0.2,1.4 code:blue
node: te "Terminal|you type here" 1.8,1.4 terminal:grey
node: gi "Git|remembers changes" 3.3,0.7 git:orange
node: no "Node and Python|run your code" 4.7,1.4 cpu:green
node: do "Docker|starts whole apps" 3.3,2.4 containers:azure
node: ap "Database, shop|in containers" 4.7,2.4 db:purple
edge: ed > te
edge: te > gi rl
edge: te > no
edge: te > do rl
edge: do > ap
step: ed > te | In the **editor** you write code and settings. In the **terminal** you start things. Good editors have a terminal inside.
step: te > gi | **Git** remembers every version of your files.
step: te > no | **Node.js** and **Python** are the two languages in this book. You need both only a little.
step: te > do | **Docker** starts finished programs, such as a database, with one command.
step: do > ap | When you are done, you delete them, and your computer is clean again.
```

## Step 1: Open a terminal

The **terminal** is a window for text. You type a command and press <kbd>Enter</kbd>. The computer answers with text.

### Windows

1. Click **Start**, type `PowerShell`, right-click it, and choose **Run as administrator**.
2. Type this and press Enter:

```powershell
wsl --install
```

3. Restart the computer.
4. A black window opens and asks for a **user name** and a **password**. Choose a short name in small letters. When you type the password, you see nothing. That is normal.

From now on, open **Ubuntu** from the Start menu. All commands in this book go there, **not** into PowerShell.

> [!mistake] The two worlds of Windows
> Keep your files inside Linux, in your home folder `~`. The Windows disk is at `/mnt/c`, but from Linux it is very slow. To see your Linux files in the Windows Explorer, type `explorer.exe .` with the dot.

### macOS

Press <kbd>Cmd</kbd> + <kbd>Space</kbd>, type `Terminal`, and press Enter. Then install **Homebrew**, the program that installs programs. The command is on the page `brew.sh`. At the end, it shows two or three lines under "Next steps". Copy them too.

### Linux

You have everything. Open **Terminal**. This book uses commands for Ubuntu and Debian.

## Your first five commands

Try them now. You cannot break anything with these.

```bash
pwd
mkdir -p ~/book
cd ~/book
echo "hello" > first.txt
ls
```

```output
/home/rina
first.txt
```

| Command | Meaning |
|---|---|
| `pwd` | Where am I? |
| `mkdir -p ~/book` | Make a folder. `~` is your home folder. |
| `cd ~/book` | Go into it |
| `echo "hello" > first.txt` | Write a word into a file |
| `ls` | Show the files here |

Four things that help from the first day:

- **Copy and paste** in most terminals is <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>C</kbd> and <kbd>V</kbd>. On a Mac it is <kbd>Cmd</kbd> + <kbd>C</kbd> and <kbd>V</kbd>.
- The key <kbd>Tab</kbd> finishes long names for you.
- The key <kbd>↑</kbd> brings back the last command.
- <kbd>Ctrl</kbd> + <kbd>C</kbd> stops a program that does not end.

> [!key] No answer is a good answer
> Many commands print nothing when all went well. If something is wrong, you get a message. Read it. It is written for you.

More about the terminal comes in [Linux: The First Commands](#/ch/linux-basics).

## Step 2: The small tools

### Windows (in Ubuntu) and Linux

```bash
sudo apt update
sudo apt install -y git curl unzip jq tree nano python3 python3-venv python3-pip
```

`sudo` means "do this as the administrator". It asks for the password that you chose.

### macOS

```bash
brew install git jq tree python node
```

Now test:

```bash
git --version
python3 --version
```

```output
git version 2.43.0
Python 3.12.3
```

Your numbers can be higher. For Python, 3.10 or newer is fine.

## Step 3: An editor

You need a program that writes **plain text**. Word does not work for code. Most people use **Visual Studio Code**, in short *VS Code*. It is free. Download it at `code.visualstudio.com`.

On Windows, install it in Windows, not in Ubuntu. It then offers the extension **WSL**. Say yes. Now go to your Ubuntu window and type:

```bash
cd ~/book
code .
```

```screen
cloud: plain
path: Visual Studio Code > book [WSL: Ubuntu]
title: The parts of the editor
menu: *Files {1} | Search {2} | Git {3} | Extensions {4}
bar: server.mjs || Split | -Run
panel: Files
table: Name | Changed
row: *server.mjs {5} | M
row: first.txt | U
panel: Terminal {6}
area: rina@laptop:~/book$ = node server.mjs\nlistening on port 3000
info: Bottom left {7} = WSL: Ubuntu
---
1. **Files.** The folder that you opened. Always open the whole **folder**, not one file.
2. **Search.** Finds a word in all files. Very useful in a strange project.
3. **Git.** Shows what you changed since the last commit, line by line.
4. **Extensions.** Install these: **Python**, **Docker**, **YAML**, **HashiCorp Terraform**. Install only extensions with many users and a known maker, because they can read your files.
5. **A dot or a letter** next to the name. A dot means "not saved yet". Press Ctrl + S.
6. **Terminal.** Open it with Ctrl + ` or in the menu **Terminal**, then **New Terminal**. It is the same Linux as before.
7. [!] **The green or blue corner.** On Windows, it must say **WSL**. If not, the editor works in the Windows world, and many commands of this book fail.
```

> [!tip] Three settings that save time
> Open the settings with <kbd>Ctrl</kbd> + <kbd>,</kbd>. Turn on **Auto Save** and **Format On Save**. Set **Render Whitespace** to *all*, so that you see spaces. In YAML files, one wrong space breaks everything.

## Step 4: Git and GitHub

Tell Git who you are. This text is written into every version that you save, and on GitHub everybody can read it.

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
git config --global init.defaultBranch main
```

Then open a free account at `github.com`. Turn on **two-factor authentication** in the settings on the same day.

> [!tip] Hide your email address
> In GitHub, open **Settings**, then **Emails**, and choose **Keep my email addresses private**. GitHub shows you an address that ends with `users.noreply.github.com`. Use that one in the command above.

The easiest way to connect your terminal with GitHub is the tool `gh`:

```bash
sudo apt install -y gh     # macOS: brew install gh
gh auth login
```

Choose **GitHub.com**, **HTTPS**, and **Login with a web browser**. It shows a code with eight letters and digits. Type the code on the page that opens. After this, `git push` works without a password.

## Step 5: Node.js

Node.js runs JavaScript outside of the browser. The small shop in this book is written for it. Use **nvm**, a tool that installs Node for you and can change the version later:

```bash
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh | bash
```

Close the terminal and open it again. Then:

```bash
nvm install 24
node --version
```

```output
v24.24.0
```

On a Mac, you already have Node from `brew`.

> [!warning] A command that ends with "| bash"
> It downloads a program and starts it at once. Do this only with projects that you know, and only with the address from the official page. If you are not sure, download the file first and read it.

## Step 6: Docker

Docker starts programs in small closed boxes, the **containers**. You learn it fully in [Containers](#/ch/containers-basics). Today you only install it.

| Your system | Do this |
|---|---|
| **Windows** | Install **Docker Desktop** from `docker.com`. In its settings, under **Resources**, then **WSL integration**, turn on **Ubuntu**. |
| **macOS** | Install **Docker Desktop** from `docker.com`. Choose Apple silicon or Intel. |
| **Linux** | Use the commands below. |

```bash
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker "$USER"
```

The last line lets you use Docker without `sudo`. Log out and log in again, and it works.

> [!warning] The group "docker" is like root
> Who can use Docker can read every file on that computer. On your own laptop this is fine. On a server, give it to nobody who should not be the administrator.

> [!cost] Is Docker Desktop free?
> Yes, for learning, for private use, and for small companies: fewer than 250 people **and** less than 10 million dollars a year. Bigger companies pay for each user. The Docker Engine on Linux is always free.

Test it:

```bash
docker run --rm hello-world
```

```output
Hello from Docker!
This message shows that your installation appears to be working correctly.
```

## Step 7: Check everything

This script looks at each tool and tells you what is missing. Save it as `check.sh` in your folder `~/book`:

```bash file=check.sh
#!/usr/bin/env bash
# Shows which tools of the book are ready.
missing=0

check() {
  local name="$1" command="$2" chapter="$3"
  if output="$($command 2>/dev/null | head -n 1)" && [[ -n "$output" ]]; then
    printf 'ok       %-8s %s\n' "$name" "$output"
  else
    printf 'MISSING  %-8s see %s\n' "$name" "$chapter"
    missing=$((missing + 1))
  fi
}

check git     "git --version"                     "step 2"
check curl    "curl --version"                    "step 2"
check jq      "jq --version"                      "step 2"
check python  "python3 --version"                 "step 2"
check node    "node --version"                    "step 5"
check docker  "docker version -f {{.Server.Version}}" "step 6, and start Docker"

echo
if (( missing == 0 )); then
  echo "Everything is ready. Have fun!"
else
  echo "$missing tool(s) missing."
fi
```

```bash
bash check.sh
```

```output
ok       git      git version 2.43.0
ok       curl     curl 8.5.0 (x86_64-pc-linux-gnu) libcurl/8.5.0
ok       jq       jq-1.7
ok       python   Python 3.12.3
ok       node     v24.24.0
MISSING  docker   see step 6, and start Docker

1 tool(s) missing.
```

Docker is a program that must **run**. If you see this result, open Docker Desktop, wait one minute, and try again.

## Tools for later

Do not install these today. Each chapter tells you when.

| Tool | For what | When |
|---|---|---|
| **AWS CLI** | Control AWS from the terminal | [The Console, the CLI and SDKs](#/ch/console-cli) |
| **kind** and **kubectl** | Kubernetes on your laptop | [Kubernetes From Zero](#/ch/k8s-basics) |
| **Terraform** | Your setup as code | [Terraform](#/ch/terraform-start) |

## When something does not work

| You see | Reason | Do this |
|---|---|---|
| `command not found` | Not installed, or the terminal was open before | Close the terminal, open it again |
| `Permission denied` | You need the administrator, or the file may not run | `sudo` in front, or `chmod +x file.sh` |
| `Cannot connect to the Docker daemon` | Docker is not running | Start Docker Desktop, or `sudo systemctl start docker` |
| WSL: `Virtual Machine Platform` or `0x80370102` | A switch in the BIOS is off | Search for your computer's name and "enable virtualization" |
| `port is already allocated` | Another program uses this port | Stop it, or use another number |
| Everything is slow on Windows | Your files are in `/mnt/c` | Move them to `~` in Linux |

> [!key] How to search for an error
> Copy the **exact** message without your own names and paths, and add the name of the tool. For example: `docker "port is already allocated"`. Read two answers, not only the first. This small habit is a large part of the job.

> [!exercise] Your first real result
> 1. In `~/book`, make a folder `day1` and a file `notes.md` with one sentence in it. Use only the terminal.
> 2. Start a small web server in this folder with `python3 -m http.server 8000`. Open `http://localhost:8000` in your browser.
> 3. Stop the server. Which keys?
> 4. Start the same server with Docker: `docker run --rm -p 8080:80 nginx:1.29-alpine`. Which address do you open now, and why?
>
> **Answers:** 1. `mkdir ~/book/day1`, `cd ~/book/day1`, `echo "My first note" > notes.md`. 3. <kbd>Ctrl</kbd> + <kbd>C</kbd>. 4. `http://localhost:8080`. The program in the container listens on port 80, and `-p 8080:80` connects your port 8080 to it.

## Clean up

Nothing here costs money, and nothing runs in the background except Docker. To free disk space later:

```bash
docker system df
docker system prune
```

The first command shows the space. The second deletes stopped containers and unused data. It asks before it starts.

## Summary

- On Windows, use Ubuntu in WSL. On a Mac, use Terminal and Homebrew.
- You have an editor, Git, Node.js, Python and Docker. All are free for you.
- Keep your files in your home folder.
- `check.sh` tells you what is missing.
- Read error messages. They usually say what to do.

```quiz
Q: You are on Windows. Where do you type the commands of this book?
A: In Ubuntu (WSL), not in PowerShell. Your files are in the Linux home folder too.
Q: A command prints nothing. Did it fail?
A: Usually not. Many commands are silent when everything went well. Errors print a message.
Q: What does "Cannot connect to the Docker daemon" mean?
A: Docker is installed but does not run. Start Docker Desktop or the Docker service.
```
