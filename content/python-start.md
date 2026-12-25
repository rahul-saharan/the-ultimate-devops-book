# Python From Zero, for DevOps

More than half of all DevOps job ads ask for **Python**. You do not have to become a software developer. You must be able to **read** a script of 100 lines, **change** it safely, and **write** a small tool that saves your team an hour each week. This chapter gives you the language. The next two make you useful with it.

## Bash or Python?

| Take Bash when | Take Python when |
|---|---|
| You start programs one after the other | You work with lists, JSON or numbers |
| It has less than about 30 lines | It has decisions inside decisions |
| It runs in a Dockerfile or a pipeline step | It must be tested, or it asks an API |

## Three ways to run it

```bash
python3 --version
python3
```

The second line opens the **interactive mode**. You see `>>>`, type `2 + 3`, and it answers `5`. Good for trying one line. Leave with `exit()`.

For everything else, write a file and start it:

```bash
mkdir -p ~/book/python && cd ~/book/python
echo 'print("Hello")' > hello.py
python3 hello.py
```

The third way is a **notebook**, a page with code and pictures. Data people love it. For tools, use files.

## Values and names

```python file=values.py
name = "shop"
port = 8080
price = 39.5
is_open = True
owner = None

print(f"{name} runs on port {port}")
print(f"two pairs cost {price * 2:.2f}")
```

```output
shop runs on port 8080
two pairs cost 79.00
```

| Kind | Example | Name in Python |
|---|---|---|
| Text | `"shop"` | `str` |
| Whole number | `8080` | `int` |
| Number with a point | `39.5` | `float` |
| True or false | `True` | `bool` |
| Nothing | `None` | `None` |

A text with an **f** in front of it, an *f-string*, puts values into the text. `:.2f` means: two decimals.

> [!mistake] "8080" is not 8080
> Everything that comes from outside is **text**: environment variables, files, arguments. `"8080" + "1"` gives `"80801"`, and `"port" + 8080` is an error. Change it first: `int("8080")`.

## Lists and dictionaries

These two carry almost all data in DevOps. JSON and YAML become exactly these.

```arch
title: A list has an order. A dictionary has names.
size: 6.2x2.7
node: l "servers|a list" 0,0.2 queue:blue
node: a "web-1|servers[0]" 1.7,0.2 server:blue
node: b "web-2|servers[1]" 3.2,0.2 server:blue
node: c "db-1|servers[-1]" 4.7,0.2 db:blue
node: d "server|a dictionary" 0,1.6 table:orange
node: e "name|web-1" 1.7,1.6 key:orange
node: f "cpu|91" 3.2,1.6 key:orange
node: g "tags|a list inside" 4.7,1.6 key:orange
edge: l > a
edge: a > b
edge: b > c
edge: d > e
edge: e > f
edge: f > g
step: l > a | A **list** is a row of things. Counting starts at **zero**. `-1` is the last one.
step: d > e | A **dictionary** has a value for each name. You ask with the name: `server["cpu"]`.
step: f > g | You can put one into the other. The answer of a cloud API is always a dictionary with lists of dictionaries.
```

```python file=lists.py
servers = ["web-1", "web-2", "db-1"]
servers.append("web-3")
print(servers[0], servers[-1], len(servers))

server = {"name": "web-1", "cpu": 91, "tags": ["prod"]}
print(server["name"])
print(server.get("owner", "nobody"))
```

```output
web-1 web-3 4
web-1
nobody
```

`server["owner"]` would stop the program with `KeyError`, because the name does not exist. `get` gives a second answer instead. Use `[ ]` when the value **must** be there, and `get` when it may be missing.

## Decisions and loops

```python file=loop.py
servers = ["web-1", "web-2", "db-1", "cache-1"]

for s in servers:
    if s.startswith("web"):
        print("web server:", s)
    elif s.startswith("db"):
        print("database:", s)
    else:
        print("unknown:", s)
```

> [!key] The spaces are the program
> Python has no brackets for blocks. The lines that belong to `if` or `for` start with **four spaces**, and the line before ends with a colon `:`. Your editor does it for you when you press Enter after the colon.

Comparing: `==` equal, `!=` not equal, `<`, `>=`. Together: `and`, `or`, `not`. Is it in the list? `"db-1" in servers`.

An empty list, an empty text, `0` and `None` count as false. So you can write `if not servers:` for "if there are no servers".

### The short form

You see this in every script, so you must be able to read it:

```python
web = [s.upper() for s in servers if "web" in s]
```

"Make a list of `s.upper()`, for each `s` in servers, but only if it contains *web*." The result is `["WEB-1", "WEB-2"]`.

## Functions: give a name to a piece of work

```python file=level.py
def level(cpu: int, limit: int = 80) -> str:
    """Say in one word how busy a server is."""
    if cpu >= limit:
        return "too busy"
    return "fine"


print(level(91))
print(level(70, limit=60))
```

- `limit: int = 80` has a default. If you do not give it, it is 80.
- `return` gives the result back and leaves the function.
- `: int` and `-> str` are **type hints**. Python does not check them, but your editor does, and people understand the function faster.
- The text in three quotes explains the function.

A good function does **one** thing, and you can say what in one sentence.

## Use the work of others: import

```python file=when.py
import os
from datetime import datetime, timedelta, timezone

now = datetime.now(timezone.utc)
print("one week ago:", (now - timedelta(days=7)).date())
print("home:", os.environ.get("HOME"))
```

Python has many modules inside. These help in DevOps: `json`, `pathlib` (files), `os`, `subprocess` (start programs), `datetime`, `re` (regular expressions), `argparse` (options), `logging`.

> [!tip] Always use UTC for times
> Servers stand in many countries. Save and compare times in UTC, and change them to local time only when you show them to a person.

### Packages from the internet

Other packages come from **PyPI**, with `pip`. Each project gets its own folder for them, a **virtual environment**:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install requests
```

Now your prompt starts with `(.venv)`. Without this, all projects share one set of packages, and an update for one breaks another. New Ubuntu versions do not even allow it: `error: externally-managed-environment`.

> [!warning] Look at the name twice
> Criminals upload packages with names that are almost right, such as `reqeusts`. Copy the name from the official page of the project.

## Read an error message

This is the skill that makes the difference. Save this program and start it:

```python file=broken.py
def average(numbers):
    return sum(numbers) / len(numbers)


def report(times):
    return f"average: {average(times):.0f} ms"


print(report([40, 60]))
print(report([]))
```

```output
average: 50 ms
Traceback (most recent call last):
  File "broken.py", line 10, in <module>
    print(report([]))
  File "broken.py", line 6, in report
    return f"average: {average(times):.0f} ms"
  File "broken.py", line 2, in average
    return sum(numbers) / len(numbers)
ZeroDivisionError: division by zero
```

Read it **from the bottom to the top**:

1. The **last line** says what happened: a division by zero.
2. The line above says **where**: line 2, in `average`.
3. The lines above that say **how we got there**: `report` called `average` with an empty list.

The place where it breaks is often not the place where the mistake is. Here, `average` must say what it does with an empty list: `if not numbers: return 0`.

| Error | Mostly means |
|---|---|
| `IndentationError` | Wrong spaces at the start of a line |
| `NameError` | A typing mistake, or a missing `import` |
| `KeyError: 'owner'` | This name is not in the dictionary |
| `TypeError` | Text and number mixed, or something is `None` |
| `ModuleNotFoundError` | Package not installed, or the virtual environment is not active |
| `AttributeError: 'NoneType' ...` | A function before gave back nothing |

> [!tip] The fastest way to find a bug
> Put `print(f"{times=}")` in front of the line that breaks. It shows the name and the value: `times=[]`. For more, write `breakpoint()`. The program stops there, and you can ask for every value.

## A small real program

Your monitoring gives you a list. Your boss wants to know: which servers are too busy, and which team must act?

```python file=busy.py
servers = [
    {"name": "web-1", "cpu": 91, "team": "shop"},
    {"name": "web-2", "cpu": 35, "team": "shop"},
    {"name": "db-1", "cpu": 88, "team": "data"},
    {"name": "job-1", "cpu": 97},
]

busy: dict[str, list[str]] = {}
for server in servers:
    if server["cpu"] < 80:
        continue
    team = server.get("team", "no team")
    busy.setdefault(team, []).append(server["name"])

for team, names in sorted(busy.items()):
    print(f"{team:<8} {', '.join(names)}")
```

```output
data     db-1
no team  job-1
shop     web-1
```

- `continue` jumps to the next round of the loop.
- `setdefault(team, [])` means: if this team is new, start with an empty list.
- `:<8` makes the column eight characters wide.

This pattern, **group by something**, is half of all small DevOps scripts. In SQL it is `GROUP BY`, in the shell it is `sort | uniq -c`.

> [!exercise] Five small tasks
> 1. Write a function `is_error(status)` that returns `True` for status codes from 500 to 599.
> 2. From `[200, 404, 502, 200, 500]`, make a list of only the errors, in one line, with your function.
> 3. Count how often each code comes: the result is a dictionary such as `{200: 2, ...}`.
> 4. Change `busy.py`, so that the limit comes from the environment variable `LIMIT`, and is 80 if it is not set.
> 5. What is wrong? `if server["cpu"] = 100:`
>
> **Answers:** 1. `def is_error(status: int) -> bool:` and in the next line `return 500 <= status <= 599`. 2. `[s for s in codes if is_error(s)]`. 3. A loop with `counts[s] = counts.get(s, 0) + 1`, or `from collections import Counter` and `Counter(codes)`. 4. `limit = int(os.environ.get("LIMIT", "80"))`. Do not forget `int` and `import os`. 5. One `=` gives a value to a name. To compare, you need `==`.

## Summary

- Text, numbers, lists and dictionaries are enough for most tools.
- Four spaces show what belongs together.
- Small functions with a clear name, and a virtual environment for each project.
- Read error messages from the bottom to the top.

```quiz
Q: What is the difference between server["owner"] and server.get("owner")?
A: The first stops with KeyError if the name is missing. The second gives back None, or a second answer that you choose.
Q: Why must you write int(os.environ["PORT"])?
A: Environment variables are always text. Without int you cannot calculate or compare with numbers.
Q: Where do you start to read a Python error message?
A: At the last line. It says what happened. The lines above say where.
```
