# Linux: The First Commands

Most servers in the cloud run **Linux**. There is no mouse and no desktop, only text. After this chapter you can move around, read files, search in logs and edit a setting.

## Get a safe place to practice

You do not need a cloud server. If you followed [Prepare Your Computer](#/ch/your-computer), you have everything. If not, choose one:

| You have | Do this |
|---|---|
| **Windows** | Open PowerShell as administrator, run `wsl --install`, restart. You get Ubuntu. |
| **macOS** | Open the app **Terminal**. Most commands work. |
| **Docker** | `docker run -it --rm ubuntu:24.04 bash`. You cannot break anything: when you leave, it is gone. |
| **An AWS account** | Open [CloudShell](#/ch/console-tour). Free. |

> [!jargon] Shell, terminal, Bash
> **Terminal:** the window. **Shell:** the program that reads your commands. **Bash** is the most common shell on servers.

## The form of a command

```text
ls      -l        /var/log
what    how       where
```

- `ls` is the **command**: list files.
- `-l` is an **option**: in long form.
- `/var/log` is the **argument**: which folder.

Do not know an option? `ls --help` shows a short text. `man ls` shows the full manual (press `q` to leave).

## The tree of folders

There is no `C:\`. Everything starts at `/`, the **root**.

```arch
title: The important folders on a Linux server
size: 6x2.6
node: r "/" 2.5,0 disk:grey
node: h "/home|files of people" 0,1.4 user:blue
node: e "/etc|settings" 1.25,1.4 gear:teal
node: v "/var/log|logs" 2.5,1.4 file:orange
node: u "/usr/bin|programs" 3.75,1.4 code:purple
node: t "/tmp|can be deleted" 5,1.4 box:red
edge: r > h bt
edge: r > e bt
edge: r > v bt
edge: r > u bt
edge: r > t bt
```

## Move around

| Command | What it does |
|---|---|
| `pwd` | Where am I? |
| `ls` | What is here? |
| `ls -la` | The same, with details and hidden files |
| `cd /var/log` | Go to this folder |
| `cd ..` | One step up |
| `cd ~` or `cd` | To my home folder |
| `cd -` | Back to the last folder |

> [!tip] Three keys that save hours
> <kbd>Tab</kbd> completes names for you. <kbd>↑</kbd> brings back the last command. <kbd>Ctrl</kbd> + <kbd>R</kbd> searches in your old commands.

## Files and folders

```bash
mkdir -p shop/config
cd shop
echo "port=8080" > config/app.conf
cp config/app.conf config/app.conf.bak
mv config/app.conf.bak config/old.conf
cat config/app.conf
rm config/old.conf
```

| Sign | Meaning |
|---|---|
| `>` | Write into the file. **The old content is gone.** |
| `>>` | Add to the end of the file |

> [!warning] rm has no recycle bin
> `rm -r folder` deletes for ever. Before you delete, run `ls` with the same path and look. Never copy a command with `rm -rf` from the internet without reading every character.

## Read files

| Command | Good for |
|---|---|
| `cat file` | Short files |
| `less file` | Long files. Space: next page. `/word`: search. `q`: leave. |
| `head -n 20 file` | The first 20 lines |
| `tail -n 50 file` | The last 50 lines |
| `tail -f file` | Watch new lines arrive. <kbd>Ctrl</kbd> + <kbd>C</kbd> stops it. |

`tail -f` is what you do when something goes wrong: open the log, press the button in the app, and look at what appears.

## Search

Find **text inside** files:

```bash
grep "ERROR" app.log
grep -i "timeout" app.log
grep -rn "db_host" /etc/shop
grep -v "healthcheck" access.log
```

| Option | Meaning |
|---|---|
| `-i` | Large and small letters are the same |
| `-r` | Search in all files of the folder |
| `-n` | Show the line number |
| `-v` | Show the lines that do **not** have the word |
| `-C 3` | Also show 3 lines before and after |

Find **files** by name or size:

```bash
find /var/log -name "*.log"
find / -type f -size +100M 2>/dev/null
```

The second one finds files larger than 100 MB. Very useful when a disk is full. `2>/dev/null` hides the error messages.

## Pipes: small tools, together strong

The sign `|` sends the result of one command into the next. This is the best idea of Linux.

Example: which visitors open the site most often? A line in a web server log looks like this:

```text
203.0.113.7 - - [21/Dec/2026:10:00:01 +0000] "GET /shop HTTP/1.1" 200 5120
```

```bash
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -5
```

```output
   4210 203.0.113.7
    388 198.51.100.23
    120 192.0.2.44
```

Read it from left to right: take the first word of each line, sort, count the same ones, sort by number, show the top five. One visitor has 4,210 requests. That is probably a robot.

Which status codes?

```bash
awk '{print $9}' access.log | sort | uniq -c
```

For JSON logs, use `jq`:

```bash
echo '{"level":"error","msg":"no stock","id":7}' | jq -r '.level + ": " + .msg'
```

```output
error: no stock
```

## Edit a file

**nano** is the simple editor:

```bash
nano config/app.conf
```

Type your text. <kbd>Ctrl</kbd> + <kbd>O</kbd> and Enter saves. <kbd>Ctrl</kbd> + <kbd>X</kbd> leaves.

**vi** or **vim** is on every server, and one day you will be inside it by accident. This is how you survive:

| Key | What it does |
|---|---|
| `i` | Start to write |
| <kbd>Esc</kbd> | Stop to write |
| `:wq` and Enter | Save and leave |
| `:q!` and Enter | Leave without saving |

## Environment variables

These are small settings that programs can read:

```bash
export STAGE=test
echo "$STAGE"
env | grep AWS
```

They are gone when you close the terminal. Apps in the cloud get their settings like this, for example the address of the database.

> [!mistake] Passwords in your history
> The shell remembers your commands in the file `~/.bash_history`. If you type a password in a command, it is saved there as plain text. Use Secrets Manager, or a file that only you can read.

## Connect to a server

With **SSH**:

```bash
chmod 400 my-key.pem
ssh -i my-key.pem ec2-user@203.0.113.10
```

Copy a file to the server:

```bash
scp -i my-key.pem app.conf ec2-user@203.0.113.10:/tmp/
```

On AWS there is a better way without keys: [Session Manager](#/ch/systems-manager).

> [!exercise] Be a log detective
> Make a small log file and answer three questions.
>
> `printf '10:01 INFO start\n10:02 ERROR db timeout\n10:03 INFO ok\n10:04 ERROR db timeout\n10:05 ERROR disk full\n' > app.log`
>
> 1. How many errors are there? `grep -c ERROR app.log`
> 2. Which errors, and how often? `grep ERROR app.log | cut -d' ' -f3- | sort | uniq -c`
> 3. What was the last line? `tail -n 1 app.log`
>
> **Answers:** 1. `3`. 2. Two times `db timeout`, one time `disk full`. 3. `10:05 ERROR disk full`. A real detective now asks: is the full disk the reason for the database problem? The times say no. The database had trouble first.

## Summary

- A command has the form: what, how, where.
- `cd`, `ls`, `cat`, `less`, `tail -f`, `grep` and `find` are 80% of the daily work.
- The pipe `|` connects small tools.
- `rm` and `>` delete without asking.

```quiz
Q: How do you watch a log file while new lines arrive?
A: tail -f and the name of the file.
Q: What is the difference between > and >>?
A: > replaces the content of the file. >> adds to the end.
Q: You are stuck in vim and do not want to save. What do you type?
A: Escape, then :q! and Enter.
Q: How do you find all lines with "timeout" in a folder with many files?
A: grep -rn "timeout" and the folder.
```
