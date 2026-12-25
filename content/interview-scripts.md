# Twelve Small Scripts for the Interview

Many DevOps interviews have a coding part. It is not about difficult algorithms. You get 30 to 45 minutes, a log file or some JSON, and somebody watches how you think. Here are twelve tasks of this kind, with tests, so that your computer can tell you if you are right. If Python is new for you, read [Python From Zero](#/ch/python-start) first.

## What do they look at?

```arch
title: The same five steps for every task
size: 6.4x1.4
node: ask "1. Ask|size? empty? errors?" 0.05,0.1 chat:blue
node: ex "2. Example|input and result" 1.35,0.1 file:blue
node: easy "3. Easy way|it works" 2.65,0.1 code:orange
node: test "4. Try it|and strange input" 3.95,0.1 check:green
node: talk "5. Improve|big files? speed?" 5.25,0.1 chart:purple
edge: ask > ex
edge: ex > easy
edge: easy > test
edge: test > talk
step: ask | "Can the file be bigger than the memory? Can lines be broken?" Good questions are half of the points.
step: ex | Write one small input and the result that you expect. Now both of you mean the same thing.
step: easy | Write the simple version first, and say aloud what you do.
step: test | Run it. Then try an empty input and one broken line.
step: talk | Say what you would do with more time. You do not have to build it.
```

> [!key] A simple program that works wins
> A half-finished clever program loses against a simple one that runs. Say "I start with the easy way and make it better later". This is also what good teams do at work.

You may normally look things up. Ask at the start: "Can I use the documentation?" And ask about AI helpers too. Some companies want to see how you use them. For others, it is cheating.

## The twelve tasks

| | Write a function | The trap |
|---|---|---|
| 1 | `top_visitors(lines, n)`: the addresses with the most requests | Empty lines |
| 2 | `errors_per_minute(lines)`: count the 5xx answers in each minute | A `500` can also be the size of the answer |
| 3 | `group_by(items, name)`: servers for each team | A server without a team |
| 4 | `balanced(text)`: are all brackets closed? | `(]` and a single `)` |
| 5 | `newest(versions)`: the newest version | `1.10` is newer than `1.9` |
| 6 | `differences(old, new)`: what changed in the settings? | Settings inside settings |
| 7 | `start_order(needs)`: which service starts first? | A circle: a needs b, b needs a |
| 8 | `RateLimit(limit, seconds)`: allow only some requests | How do you test time? |
| 9 | `retry(work)`: try again after an error | Wait longer each time, and give up at the end |
| 10 | `in_network(address, networks)`: in which network is this address? | Do not compare text |
| 11 | `tail(path, n)`: the last lines of a very big file | Do not load all of it |
| 12 | `bad_pods(text)`: which Pods restarted often? | A new Pod has no status yet |

## First you, then the solution

Here are the tests. Save them, write your own `tasks.py`, and run `pytest` until everything is green. Do not read the solutions before you tried for 20 minutes.

```bash
mkdir interview && cd interview
python3 -m venv .venv && source .venv/bin/activate
pip install pytest
pytest -x          # -x: stop at the first error
```

```python file=test_tasks.py
import json

import pytest

from tasks import (
    RateLimit,
    bad_pods,
    balanced,
    differences,
    errors_per_minute,
    group_by,
    in_network,
    newest,
    retry,
    start_order,
    tail,
    top_visitors,
)

LOG = ['1.1.1.1 - - [21/Dec/2026:10:00:01 +0000] "GET / HTTP/1.1" 200 1 1',
       '1.1.1.1 - - [21/Dec/2026:10:00:09 +0000] "GET / HTTP/1.1" 502 1 1',
       '2.2.2.2 - - [21/Dec/2026:10:01:01 +0000] "GET / HTTP/1.1" 500 1 1', ""]


def test_logs():
    assert top_visitors(LOG, 1) == [("1.1.1.1", 2)]
    assert errors_per_minute(LOG) == {"21/Dec/2026:10:00": 1, "21/Dec/2026:10:01": 1}


def test_small_ones():
    assert group_by([{"name": "a", "team": "x"}, {"name": "b"}], "team") == {"x": ["a"], "none": ["b"]}
    assert balanced("{[()]}") and not balanced("(]") and not balanced("((") and not balanced(")")
    assert newest(["1.9.0", "1.10.0", "1.2.11"]) == "1.10.0"
    assert list(differences({"a": 1, "db": {"port": 1}}, {"a": 1, "db": {"port": 2}, "c": 3})) == [
        ("c", None, 3), ("db.port", 1, 2)]
    assert in_network("10.0.1.7", ["10.0.0.0/16", "10.1.0.0/16"]) == ["10.0.0.0/16"]


def test_order():
    assert start_order({"web": ["api"], "api": ["db", "cache"]}) == ["db", "cache", "api", "web"]
    with pytest.raises(ValueError):
        start_order({"a": ["b"], "b": ["a"]})


def test_rate_limit():
    now = [0.0]
    limit = RateLimit(2, 10, clock=lambda: now[0])
    assert [limit.allow(), limit.allow(), limit.allow()] == [True, True, False]
    now[0] = 10
    assert limit.allow()


def test_retry():
    waits, calls = [], []

    def work():
        calls.append(1)
        if len(calls) < 3:
            raise ConnectionError
        return "ok"

    assert retry(work, sleep=waits.append) == "ok"
    assert waits == [1.0, 2.0]


def test_files(tmp_path):
    (tmp_path / "x").write_text("1\n2\n3\n4\n")
    assert tail(tmp_path / "x", 2) == ["3", "4"]
    pods = {"items": [{"metadata": {"name": "web"}, "status": {"containerStatuses": [{"restartCount": 9}]}},
                      {"metadata": {"name": "new"}, "status": {}}]}
    assert list(bad_pods(json.dumps(pods))) == [("web", 9)]
```

Tip: when you have only one or two functions, delete the other names from the `import` line and the other tests.

## The solutions

The four code blocks below belong into one file, one after the other.

### 1 to 3: count and group

```python file=tasks.py
"""Twelve small tasks from DevOps interviews."""
import ipaddress
import json
import re
import time
from collections import Counter, defaultdict, deque


def top_visitors(lines, n=3):
    """1. The n addresses with the most requests."""
    return Counter(line.split()[0] for line in lines if line.strip()).most_common(n)


def errors_per_minute(lines):
    """2. How many 5xx answers in each minute?"""
    result = Counter()
    for line in lines:
        found = re.search(r"\[(.{17}).*?\" (5\d\d) ", line)
        if found:
            result[found[1]] += 1
    return dict(result)


def group_by(items, name):
    """3. Servers for each team."""
    groups = defaultdict(list)
    for item in items:
        groups[item.get(name, "none")].append(item["name"])
    return dict(groups)
```

`Counter` counts, and `most_common` sorts. This one tool solves half of all log questions. Task 2 uses a regular expression: the date with its first 17 signs (up to the minute), then the end of the text in quotes, then `5` and two more digits.

**The same in Bash**, because they like to ask this too. (More in [Text Tools](#/ch/text-tools).)

```bash
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -3
```

### 4 to 7: think in small steps

```python file=tasks.py
def balanced(text):
    """4. Are all brackets closed in the right order?"""
    pairs, open_ones = {")": "(", "]": "[", "}": "{"}, []
    for sign in text:
        if sign in pairs.values():
            open_ones.append(sign)
        elif sign in pairs and (not open_ones or open_ones.pop() != pairs[sign]):
            return False
    return not open_ones


def newest(versions):
    """5. The newest version. 1.10 is newer than 1.9."""
    return max(versions, key=lambda v: [int(part) for part in v.split(".")])


def differences(old, new, path=""):
    """6. What changed between two settings files?"""
    for key in sorted(old.keys() | new.keys()):
        here = f"{path}.{key}" if path else key
        a, b = old.get(key), new.get(key)
        if isinstance(a, dict) and isinstance(b, dict):
            yield from differences(a, b, here)
        elif a != b:
            yield here, a, b


def start_order(needs):
    """7. In which order do services start? needs = {service: [must run before]}"""
    order, busy = [], set()

    def visit(name):
        if name in order:
            return
        if name in busy:
            raise ValueError(f"circle at {name}")
        busy.add(name)
        for other in needs.get(name, []):
            visit(other)
        order.append(name)

    for name in needs:
        visit(name)
    return order
```

- **4** uses a *stack*: put each open bracket on top. Each closing one must fit to the top one.
- **5**: as text, `"1.9"` is bigger than `"1.10"`, because `9` is bigger than `1`. So compare lists of numbers. Ask if versions such as `1.2.0-rc1` can come. This solution cannot read them.
- **6**: the function calls itself for settings inside settings. This is *recursion*.
- **7**: this is what Terraform, Compose and package managers do inside. The proper name is *topological sort*. Python has it ready in `graphlib.TopologicalSorter`. Say that you know it, and then ask if you should still write it.

### 8 and 9: time

```python file=tasks.py
class RateLimit:
    """8. Allow only `limit` requests in `seconds`."""

    def __init__(self, limit, seconds, clock=time.monotonic):
        self.limit, self.seconds, self.clock, self.times = limit, seconds, clock, deque()

    def allow(self):
        now = self.clock()
        while self.times and now - self.times[0] >= self.seconds:
            self.times.popleft()
        if len(self.times) >= self.limit:
            return False
        self.times.append(now)
        return True


def retry(work, tries=4, wait=1.0, sleep=time.sleep):
    """9. Try again with longer and longer waits."""
    for attempt in range(tries):
        try:
            return work()
        except ConnectionError:
            if attempt == tries - 1:
                raise
            sleep(wait * 2 ** attempt)
```

Look at `clock=time.monotonic` and `sleep=time.sleep`. The function gets the clock from outside. So the test can use a false clock and does not have to wait ten seconds. **This is the point that makes you look experienced.**

Two good things to say aloud: "This limit works only for one process. With several servers I would keep the count in [Redis](#/ch/elasticache)." And: "In real life I would add a small random time to each wait, so that not all clients come back in the same second."

### 10 to 12: everyday work

```python file=tasks.py
def in_network(address, networks):
    """10. In which network is this address?"""
    ip = ipaddress.ip_address(address)
    return [net for net in networks if ip in ipaddress.ip_network(net)]


def tail(path, n=3):
    """11. The last n lines of a very big file, with little memory."""
    with open(path) as file:
        return [line.rstrip("\n") for line in deque(file, maxlen=n)]


def bad_pods(text):
    """12. Pods that restarted often, from: kubectl get pods -o json"""
    for pod in json.loads(text)["items"]:
        for box in pod["status"].get("containerStatuses", []):
            if box["restartCount"] > 5:
                yield pod["metadata"]["name"], box["restartCount"]
```

- **10**: never compare addresses as text. `10.0.1.7` starts with `10.0.1`, but so does `10.0.100.7`.
- **11**: the file is read line by line, and the `deque` forgets old lines by itself. For a file of 100 GB, a faster way is to start at the end and read backwards.
- **12**: `.get("containerStatuses", [])`, because a Pod that just started does not have this field.

## What do they ask next?

| They ask | A good short answer |
|---|---|
| "The file is 200 GB." | "I read line by line, so memory is no problem. Only the counter grows, with one entry for each address." |
| "How slow is it?" | "I look at each line one time. Double the lines, double the time." |
| "It runs every minute as a job." | "Then it needs a time limit, a clear exit code, and a log. And two runs must not disturb each other." |
| "How would you put it into production?" | "Tests in the pipeline, a container, settings from outside, and an alarm when it fails." |
| "Would you really write this yourself?" | "No. For logs I would first use the tools that we have, such as Loki or CloudWatch Logs Insights." |

> [!mistake] Five ways to lose points
> 1. You are silent for ten minutes.
> 2. You start to type before you understood the question.
> 3. You never run the program.
> 4. You catch all errors with `except: pass`.
> 5. You say "I know this" when you do not. "I don't know, but I would look here" is a good answer.

> [!exercise] Three more, without tests
> 1. Write `slowest(lines, n)`: each line is `path milliseconds`, and you need the slowest paths by their average.
> 2. Write `missing(numbers)`: a list should have all numbers from 1 to n, but one is missing.
> 3. In Bash: print the five biggest files under `/var/log`.
>
> **Answers:** 1. Two dictionaries, or one with lists: `times[path].append(float(ms))`, then `sorted(times, key=lambda p: sum(times[p]) / len(times[p]), reverse=True)[:n]`. Then say that the average hides slow requests, and that p95 is better. 2. `set(range(1, len(numbers) + 2)) - set(numbers)`. 3. `sudo find /var/log -type f -printf '%s %p\n' | sort -rn | head -5`

## Summary

- Ask, make an example, take the easy way, try it, improve it. And talk while you do it.
- `Counter`, `defaultdict`, `deque`, `set` and `sorted(key=…)` solve most tasks.
- Empty input, missing fields and versions as text are the usual traps.
- Give clocks and waiting times from outside, so that you can test them.

```quiz
Q: Why is max(["1.9", "1.10"]) wrong?
A: Text is compared sign by sign, and 9 is bigger than 1. Compare lists of numbers instead.
Q: How do you test a function that waits?
A: Give it the clock or the sleep function as a parameter. The test then uses a false one and does not wait.
Q: What should you do in the first two minutes of a coding interview?
A: Ask questions, and write one small example with the expected result.
```
