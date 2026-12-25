# Shell Scripts: Automate Small Jobs

A **shell script** is a text file with commands. Instead of typing ten commands every morning, you type one. Scripts are inside pipelines, Dockerfiles and server setups. You must be able to read them, and to write small ones safely.

## Your first script

```bash file=hello.sh
#!/usr/bin/env bash
set -euo pipefail

name="${1:-friend}"
echo "Hello, $name"
```

```bash
chmod +x hello.sh
./hello.sh Rina
```

```output
Hello, Rina
```

| Line | Meaning |
|---|---|
| `#!/usr/bin/env bash` | Run this file with Bash. It must be the first line. |
| `set -euo pipefail` | Stop when something fails. See below. |
| `$1` | The first word after the script name |
| `${1:-friend}` | If there is no first word, take `friend` |

## The most important line

Without `set -euo pipefail`, Bash **continues after an error**. This is dangerous:

```bash
cd /opt/shop/old
rm -rf ./*
```

If the folder does not exist, `cd` fails, and `rm` deletes everything **where you are now**.

| Part | Protects you from |
|---|---|
| `-e` | Going on after a command failed |
| `-u` | A variable that does not exist (often a typing mistake) |
| `-o pipefail` | An error that hides inside a pipe |

> [!key] Start every script with it
> Write `set -euo pipefail` in line two of every script. It is the seat belt of Bash.

## Variables and quotes

```bash
bucket="my-bucket-name"
today="$(date +%F)"
echo "Copy to s3://$bucket/$today/"
```

- No spaces around `=`.
- `$( ... )` takes the result of a command.
- **Always put variables in double quotes.** A file name such as `my photo.jpg` has a space. Without quotes, Bash sees two files.

| Quotes | Result for `name=Rina` |
|---|---|
| `"Hi $name"` | `Hi Rina` |
| `'Hi $name'` | `Hi $name` (nothing is replaced) |

## Decisions

```bash
if [[ -f "app.conf" ]]; then
  echo "the file exists"
elif [[ -z "${STAGE:-}" ]]; then
  echo "STAGE is not set"
else
  echo "nothing to do"
fi
```

| Test | True when |
|---|---|
| `-f path` | The file exists |
| `-d path` | The folder exists |
| `-z "$x"` | The text is empty |
| `"$a" == "$b"` | Same text |
| `"$n" -gt 80` | The number is greater than 80 |

You can also ask directly whether a command works:

```bash
if curl -fsS --max-time 5 https://example.com > /dev/null; then
  echo "site is up"
else
  echo "site is down"
fi
```

`-f` makes curl fail when the answer is an error such as 500. Without it, curl is happy with every answer.

## Loops

```bash
for region in us-east-1 eu-west-1 ap-south-1; do
  count="$(aws ec2 describe-instances --region "$region" \
    --filters Name=instance-state-name,Values=running \
    --query 'length(Reservations[].Instances[])' --output text)"
  echo "$region: $count running servers"
done
```

Read a file line by line:

```bash
while IFS= read -r line; do
  echo "user: $line"
done < users.txt
```

## Every command says how it went

After each command there is a number, the **exit code**. `0` means good. Everything else is an error.

```bash
grep -q ERROR app.log
echo $?
```

Pipelines use this number. If your script ends with `exit 1`, the pipeline stops and becomes red.

## A real script: backup of a database to S3

```bash file=backup.sh
#!/usr/bin/env bash
# Usage: backup.sh <database> <bucket>
set -euo pipefail

db="${1:?Usage: backup.sh <database> <bucket>}"
bucket="${2:?Usage: backup.sh <database> <bucket>}"
stamp="$(date -u +%Y-%m-%dT%H%M%SZ)"
file="$(mktemp)"

log()     { echo "$(date -u +%T) $*"; }
cleanup() { rm -f "$file"; }
trap cleanup EXIT

log "start backup of $db"
pg_dump --format=custom "$db" > "$file"

size="$(stat -c %s "$file")"
if [[ "$size" -lt 1000 ]]; then
  log "ERROR: the file has only $size bytes, this cannot be right"
  exit 1
fi

aws s3 cp "$file" "s3://$bucket/$db/$stamp.dump" --only-show-errors
log "done, $size bytes"
```

Look at the good ideas in it:

| Idea | Why |
|---|---|
| `${1:?text}` | Stops with a clear message when a word is missing |
| `mktemp` | A safe temporary file |
| `trap cleanup EXIT` | Cleans up at the end, **also after an error** |
| The size check | An empty backup is worse than no backup, because you believe that you have one |
| UTC in the name | No confusion with time zones |

> [!mistake] The backup that never worked
> Many companies find out on the worst day that their backups are empty. Test a **restore** every month. A backup that you never restored is only a hope.

## Do it again without damage

A good script can run two times, and the second time nothing bad happens. This is called **idempotent**.

| Fails the second time | Works every time |
|---|---|
| `mkdir data` | `mkdir -p data` |
| `ln -s a b` | `ln -sfn a b` |
| `rm old.log` | `rm -f old.log` |
| `echo "x=1" >> app.conf` | Check with `grep -q` first |

```bash
grep -qxF "x=1" app.conf || echo "x=1" >> app.conf
```

`||` means: if the left side fails, do the right side.

## Let a tool read it: ShellCheck

**ShellCheck** finds mistakes that you do not see:

```bash
shellcheck backup.sh
```

```output
In deploy.sh line 4:
rm -rf $dir/*
       ^--^ SC2086 (info): Double quote to prevent globbing and word splitting.
```

Install it in your editor too. It is also a great teacher.

## When to stop using Bash

Use Bash to start other programs. When you need lists, JSON, numbers or more than about 100 lines, change to [Python](#/ch/python-boto3). Nobody was ever happy with a Bash script of 800 lines.

> [!exercise] Write a disk check
> Write `disk-check.sh`. It prints `OK` when the disk is under 80% full, and otherwise prints a warning and ends with exit code 1.
>
> Help: `df --output=pcent / | tail -1 | tr -dc '0-9'` gives only the number.
>
> **One good answer** (ShellCheck finds no problem):
>
> ```bash file=disk-check.sh
> #!/usr/bin/env bash
> set -euo pipefail
>
> limit=${1:-80}
> used=$(df --output=pcent / | tail -1 | tr -dc '0-9')
>
> if (( used < limit )); then
>   echo "OK: the disk is ${used}% full"
> else
>   echo "WARNING: the disk is ${used}% full" >&2
>   exit 1
> fi
> ```
>
> How do you test the warning without filling your disk? Give a small limit: `./disk-check.sh 1; echo $?` prints the warning and `1`.

One possible answer:

```bash file=disk-check.sh
#!/usr/bin/env bash
set -euo pipefail

limit="${1:-80}"
used="$(df --output=pcent / | tail -1 | tr -dc '0-9')"

if [[ "$used" -ge "$limit" ]]; then
  echo "WARNING: disk is ${used}% full"
  exit 1
fi
echo "OK: ${used}%"
```

## Summary

- Start with `#!/usr/bin/env bash` and `set -euo pipefail`.
- Put variables in double quotes.
- Exit code 0 is good. All others are errors.
- Use `trap` to clean up, and make scripts that can run twice.
- Check with ShellCheck. Change to Python when it grows.

```quiz
Q: What does set -e do?
A: It stops the script when a command fails.
Q: Why do we write "$file" and not $file?
A: Without quotes, a name with a space becomes two words.
Q: What does it mean that a script is idempotent?
A: You can run it many times, and the result is the same. Nothing breaks the second time.
Q: Which exit code means success?
A: 0.
```
