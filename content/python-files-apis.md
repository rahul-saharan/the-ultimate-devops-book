# Python at Work: Files, APIs and Errors

Most DevOps scripts do the same four things: **read a file, ask an API, decide, report**. In this chapter you build one that checks if your services are healthy. On the way, you learn what makes a script safe at 3 in the morning: timeouts, trying again, clear errors and exit codes.

You need the language from [Python From Zero](#/ch/python-start). No packages are needed. Everything here is inside Python.

## Files, JSON and CSV

```python file=notes.py
import csv
import json
from pathlib import Path

folder = Path("data")
folder.mkdir(exist_ok=True)

file = folder / "servers.json"
servers = [{"name": "web-1", "cpu": 91}, {"name": "web-2", "cpu": 35}]
file.write_text(json.dumps(servers, indent=2))

again = json.loads(file.read_text())
print(again[0]["name"])

with open(folder / "servers.csv", "w", newline="") as out:
    writer = csv.DictWriter(out, fieldnames=["name", "cpu"])
    writer.writeheader()
    writer.writerows(again)

for path in sorted(folder.glob("*")):
    print(path.name, path.stat().st_size, "bytes")
```

```output
web-1
servers.csv 30 bytes
servers.json 90 bytes
```

| Line | What it does |
|---|---|
| `Path("data") / "servers.json"` | Puts a path together. Works on Linux, Mac and Windows. |
| `json.dumps(x)` | From Python to text. The **s** is for *string*. |
| `json.loads(text)` | From text to Python |
| `with open(...) as out:` | Opens the file, and closes it for sure, also when an error happens |

For YAML, install the package `pyyaml` and use `yaml.safe_load(text)`. Never use `yaml.load` without *safe*: it can start programs that are hidden in the file.

For a very big log, do not read everything at once. Go through it line by line: `for line in open("access.log"):`. Then a file of 20 GB needs almost no memory.

## An API to practice with

Real services are sometimes slow and sometimes broken. So here is a small API that is slow and broken **on purpose**. You do not need to understand it. Start it in a second terminal, and let it run:

```python file=shaky.py
"""A small API to practice with. /orders fails two times, then it works."""
import json
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

calls = 0


class Api(BaseHTTPRequestHandler):
    def do_GET(self):
        global calls
        status, data = 404, {"error": "not found"}
        if self.path == "/health":
            status, data = 200, {"status": "ok", "version": "1.4.2"}
        elif self.path == "/orders":
            calls += 1
            if calls % 3 != 0:
                status, data = 503, {"error": "busy, try again"}
            else:
                status, data = 200, [{"id": 1, "total": 39.0}, {"id": 2, "total": 12.5}]
        elif self.path == "/slow":
            time.sleep(10)
            status, data = 200, {"status": "finally"}
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


ThreadingHTTPServer(("127.0.0.1", 8099), Api).serve_forever()
```

```bash
python3 shaky.py
```

## Ask an API

```python file=ask.py
import json
import urllib.request

with urllib.request.urlopen("http://localhost:8099/health", timeout=5) as answer:
    data = json.load(answer)

print(answer.status, data["version"])
```

```output
200 1.4.2
```

> [!mistake] No timeout
> Without `timeout=5`, your script waits for an answer that never comes. A script that runs every minute and never ends fills the server with hundreds of copies. **Every network call needs a timeout.**

Most teams use the package **requests**, because it is shorter. You will read it in many scripts:

```python
import os

import requests

answer = requests.get(
    "https://api.example.com/orders",
    headers={"Authorization": f"Bearer {os.environ['API_TOKEN']}"},
    params={"status": "paid"},
    timeout=5,
)
answer.raise_for_status()      # stop with an error for 4xx and 5xx
orders = answer.json()
```

The key comes from an environment variable, never from the code.

## Errors: decide what happens

An error in Python is an **exception**. You can catch it:

```python
try:
    sites = json.loads(Path("sites.json").read_text())
except FileNotFoundError:
    print("no such file: sites.json")
```

Three rules:

1. Catch only what you **expect** and can answer. Never write `except:` alone, because it hides typing mistakes too.
2. Say **what** and **where** in the message: the file, the address, the server.
3. If you cannot repair it, let the program stop with an error. A script that says "done" after a failure is worse than one that crashes.

### Try again, but politely

Networks have short problems. Many go away in a second. So try again, but wait longer each time. This is called **exponential backoff**.

```arch
title: What to do with each answer
size: 6.2x3
node: r "Request" 0.1,1 network:blue
node: a "2xx, 3xx|good" 2.3,0 check:green
node: b "4xx|my request is wrong" 2.3,1 cross:orange
node: c "5xx, no answer|their problem" 2.3,2 clock:red
node: d "Go on" 4.7,0 door:green
node: e "Stop, and tell|do not try again" 4.7,1 bell:orange
node: f "Wait, try again|0.4 s, 0.8 s" 4.7,2 clock:purple
edge: r > a rl ok
edge: r > b
edge: r > c rl bad
edge: a > d ok
edge: b > e
edge: c > f
step: a > d | The answer is fine.
step: b > e | 404 or 403 will be the same in one second. Trying again helps nobody. (One exception: **429** means "too many requests", so wait and try again.)
step: c > f | The server is busy or restarts. Wait a little, then more, then stop after a few times.
```

> [!warning] Not everything may be repeated
> Reading again is always safe. But "pay 50 euros" two times is a real problem. Repeat a change only when the API promises that a double is ignored. See [idempotency in Twelve Ideas](#/ch/system-ideas).

## The complete tool

Save the list of your services:

```json file=sites.json
[
  {"name": "health", "url": "http://localhost:8099/health"},
  {"name": "orders", "url": "http://localhost:8099/orders"},
  {"name": "slow", "url": "http://localhost:8099/slow"},
  {"name": "missing", "url": "http://localhost:8099/nothing"}
]
```

```python file=health.py
"""Check a list of addresses and say which ones are healthy."""
import argparse
import json
import logging
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

log = logging.getLogger("health")


def get(url: str, timeout: float) -> int:
    """Ask one address and return the status code. 0 means: no answer."""
    try:
        with urllib.request.urlopen(url, timeout=timeout) as answer:
            return answer.status
    except urllib.error.HTTPError as error:      # the server answered with 4xx or 5xx
        return error.code
    except (urllib.error.URLError, TimeoutError) as error:
        log.debug("%s: %s", url, error)
        return 0


def check(url: str, timeout: float = 2, tries: int = 3) -> int:
    """Try again when the problem can go away by itself."""
    status = 0
    for attempt in range(1, tries + 1):
        status = get(url, timeout)
        if status != 0 and status < 500:
            return status
        if attempt < tries:
            wait = 0.2 * 2 ** attempt            # 0.4 s, then 0.8 s
            log.info("%s gave %s, try again in %.1f s", url, status, wait)
            time.sleep(wait)
    return status


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path, help="JSON file with names and addresses")
    parser.add_argument("--timeout", type=float, default=2, help="seconds (default: 2)")
    parser.add_argument("-v", "--verbose", action="store_true", help="show more")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO if args.verbose else logging.WARNING,
                        format="%(levelname)s %(message)s")

    try:
        sites = json.loads(args.file.read_text())
    except FileNotFoundError:
        print(f"no such file: {args.file}", file=sys.stderr)
        return 2

    bad = 0
    for site in sites:
        status = check(site["url"], args.timeout)
        ok = 200 <= status < 400
        bad += not ok
        print(f"{'ok ' if ok else 'BAD'} {site['name']:<10} {status or 'no answer'}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
```

```bash
python3 health.py -v sites.json --timeout 1
echo "exit code $?"
```

```output
INFO http://localhost:8099/orders gave 503, try again in 0.4 s
INFO http://localhost:8099/orders gave 503, try again in 0.8 s
INFO http://localhost:8099/slow gave 0, try again in 0.4 s
INFO http://localhost:8099/slow gave 0, try again in 0.8 s
ok  health     200
ok  orders     200
BAD slow       no answer
BAD missing    404
exit code 1
```

Look what happened: `orders` failed two times and then worked, so nobody gets an alarm. `slow` did not answer in time. `missing` was asked only once.

### The parts that make it a tool

- **`argparse`** reads the options and writes the help for you. Try `python3 health.py --help`.
- **`logging`** has levels. Normally you see only warnings. With `-v` you see more. A `print` cannot do this.
- **Exit code**: 0 is good, 1 is "something is unhealthy", 2 is "you used it wrong". With this number, cron, a pipeline or another script can react:

```bash
python3 health.py sites.json || echo "send a message to the team"
```

- **`if __name__ == "__main__":`** means "only when somebody starts this file". When a test imports it, nothing runs.
- **`print` for results, `sys.stderr` for problems.** Then `health.py sites.json > result.txt` has only results in the file.

## Start other programs

Sometimes the best tool is a command that exists already:

```python file=disk.py
import subprocess

result = subprocess.run(["df", "-h", "/"], capture_output=True, text=True, check=True)
last = result.stdout.splitlines()[-1]
print("used:", last.split()[4])
```

```output
used: 5%
```

- `check=True` stops with an error if the command fails. Without it, Python goes on silently.
- Give the command as a **list**. Never use `shell=True` with text from outside. A file with the name `x; rm -rf ~` would become a command.

> [!tip] Is there a library?
> For AWS use **boto3**, for Kubernetes the package `kubernetes`, for GitHub `PyGithub`. They give you real data and not text that you must cut. The next step is [Python with AWS](#/ch/python-boto3).

> [!cost] Watch your loops
> A script that asks a paid API for each of 100,000 files makes 100,000 requests. In S3, 1,000 reads cost $0.0004, so that is cheap. A list of secrets, a language model or a maps service is not. Before you start a loop, multiply.

> [!exercise] Make it better
> 1. Add an option `--tries` with the default 3.
> 2. In `shaky.py`, change `ThreadingHTTPServer` to `HTTPServer` in both places, start it again, and run the check **two times**. Even `/health` fails now. Why?
> 3. Print the time that each check needed, in milliseconds.
> 4. A colleague writes `except Exception: pass` around everything, "so that it does not crash". What do you say in the review?
>
> **Answers:** 1. `parser.add_argument("--tries", type=int, default=3)`, and then `check(site["url"], args.timeout, args.tries)`. 2. `HTTPServer` answers only one request at a time. While `/slow` sleeps for ten seconds, everybody else waits. One slow request blocks a whole service. This happens in real apps too. 3. `start = time.perf_counter()` before, and `(time.perf_counter() - start) * 1000` after. 4. It hides every problem, also typing mistakes. The script then says "all fine" while nothing works. Catch only the errors that you expect, and write them to the log.

## Clean up

Stop `shaky.py` with <kbd>Ctrl</kbd> + <kbd>C</kbd>. Delete the folder `data`.

## Summary

- `pathlib` for files, `json` for data, `with` closes everything.
- Every network call has a timeout. Repeat 5xx and "no answer" with longer waits, but not 4xx.
- Catch only errors that you expect. Say what and where.
- Exit code 0 means good. Everything else tells a machine to react.

```quiz
Q: Why should you not try again after a 404?
A: The address is wrong. The answer will be the same. Only problems that go away, such as 503 or a timeout, are worth another try.
Q: What is the exit code good for?
A: Other programs read it. Cron, a pipeline or a script sees if it went well, without reading the text.
Q: Why do you give a command to subprocess as a list?
A: Then text from outside can never become a second command. With shell=True it could.
```
