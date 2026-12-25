# Text Tools: grep, sed, awk and Regular Expressions

On a server, everything is text: logs, settings, the results of commands. If you can **search, cut and count text**, you find a problem in one minute while others still scroll. This chapter takes the four tools from job ads and uses them on one real question: **why is the shop slow?**

You know `grep` and the pipe `|` from [the first Linux chapter](#/ch/linux-basics). Now you go deeper.

## The four tools

```arch
title: Each tool does one job, and the pipe connects them
size: 6.2x1.9
node: l "Log file|400 lines" 0,0.3 file:grey
node: g "grep|keep some lines" 1.3,0.3 search:blue
node: a "awk|take columns, count" 2.6,0.3 table:orange
node: s "sort, uniq|order, and group" 3.9,0.3 split:purple
node: r "Answer|five lines" 5.1,0.3 check:green
edge: l > g
edge: g > a
edge: a > s
edge: s > r
step: l > g | The log has too many lines for a person.
step: g > a | **grep** keeps only the lines that match, for example all errors.
step: a > s | **awk** takes the columns that you need. It can also add and count.
step: s > r | **sort** and **uniq -c** put the same lines together and count them. The rest is a short answer.
```

| Tool | Question |
|---|---|
| `grep` | Which **lines** match? |
| `sed` | How do I **change** text in many lines? |
| `awk` | What is in **column** 7, and how much is it together? |
| `sort`, `uniq`, `cut`, `tr`, `head` | Small helpers |

## Make a log to practice

You need no server. This small program writes a log file with 400 lines. You do not need to understand it yet.

```python file=make_log.py
import random

random.seed(7)          # the same "random" numbers for everybody
ips = ["203.0.113.7", "198.51.100.23", "192.0.2.44", "192.0.2.81", "198.51.100.9"]
paths = ["/", "/shop", "/shop/7", "/cart", "/api/orders", "/login", "/img/a.png"]

with open("access.log", "w") as log:
    for i in range(400):
        ip = random.choices(ips, [8, 3, 2, 2, 1])[0]
        path = random.choice(paths)
        status = random.choices([200, 301, 404, 500, 502], [85, 3, 6, 4, 2])[0]
        if path == "/api/orders" and random.random() < 0.3:
            status = 502
        ms = random.randint(4, 90) if status != 502 else random.randint(3000, 5000)
        method = "POST" if path == "/api/orders" else "GET"
        time = f"21/Dec/2026:10:{i // 10:02d}:{(i * 7) % 60:02d} +0000"
        log.write(f'{ip} - - [{time}] "{method} {path} HTTP/1.1" {status} {random.randint(200, 9000)} {ms}\n')
```

```bash
mkdir -p ~/book/text && cd ~/book/text
python3 make_log.py
head -n 2 access.log
```

```output
203.0.113.7 - - [21/Dec/2026:10:00:00 +0000] "GET /shop HTTP/1.1" 200 1386 10
192.0.2.81 - - [21/Dec/2026:10:00:07 +0000] "GET / HTTP/1.1" 200 8513 11
```

One line is one request. The last three numbers are the **status**, the **size** and the **time in milliseconds**.

## Regular expressions: a pattern for text

Sometimes you do not search for one word, but for a **form**: "a number with three digits", "a line that starts with ERROR". A **regular expression**, in short *regex*, describes this form.

Nine signs are enough for 95% of the work:

| Sign | Means | Example | Finds |
|---|---|---|---|
| `.` | Any one character | `c.t` | cat, cut, c3t |
| `*` | The one before, 0 or more times | `lo*g` | lg, log, loooog |
| `+` | The one before, 1 or more times | `[0-9]+` | 7, 42, 5021 |
| `?` | The one before, 0 or 1 time | `colou?r` | color, colour |
| `[ ]` | One of these | `[aeiou]`, `[0-9]` | One vowel, one digit |
| `{3}` | Exactly three times | `[0-9]{3}` | 404 |
| `^` | Start of the line | `^ERROR` | Lines that start with ERROR |
| `$` | End of the line | `ms$` | Lines that end with ms |
| `a\|b` | a or b | `error\|timeout` | Both words |

To search for a real point, write `\.`, because a point alone means "any character".

> [!jargon] Three kinds of regex
> `grep` alone uses an old style, where `+` and `|` do not work as you expect. Always write **`grep -E`** for the normal style. **`grep -P`** has even more, but it does not exist on a Mac.

> [!tip] Use quotes
> Put a regex in **single quotes**: `grep -E '^ERROR'`. Without them, the shell changes signs such as `*` and `$` before grep sees them.

## grep: find lines

How many requests failed with 502?

```bash
grep -c ' 502 ' access.log
```

```output
32
```

All server errors, which means 500 to 599:

```bash
grep -E '" 5[0-9]{2} ' access.log | head -n 2
```

```output
198.51.100.23 - - [21/Dec/2026:10:01:45 +0000] "POST /api/orders HTTP/1.1" 502 4622 3191
203.0.113.7 - - [21/Dec/2026:10:02:23 +0000] "GET / HTTP/1.1" 502 2859 3902
```

Why the `" ` in front? Without it, a file of 512 bytes would match too. **Give the pattern a little of the text around it.** Then it finds only what you mean.

`-o` shows only the part that matches, not the whole line:

```bash
echo 'user=rina id=42 took=128ms' | grep -oE 'took=[0-9]+'
```

```output
took=128
```

## awk: columns and sums

`awk` cuts each line into words. `$1` is the first word, `$7` the seventh, and `$NF` is the **last** one.

```text
203.0.113.7 - - [21/Dec/2026:10:00:00 +0000] "GET /shop HTTP/1.1" 200  1386  10
$1          $2 $3 $4                   $5     $6   $7    $8        $9   $10   $NF
```

The form is always the same: `'condition {action}'`.

```bash
awk '$9 >= 500 {print $7}' access.log | sort | uniq -c | sort -rn
```

```output
     22 /api/orders
      7 /login
      5 /shop/7
      5 /shop
      3 /
      2 /img/a.png
      2 /cart
```

"If column 9 is 500 or more, print column 7." Then sort and count. **Almost half of all errors are in one place: `/api/orders`.**

Is it also slow? Add the times for each path, and divide by the number of requests:

```bash
awk '{sum[$7] += $NF; n[$7]++}
     END {for (p in sum) printf "%-12s %4d requests %6.0f ms\n", p, n[p], sum[p]/n[p]}' \
  access.log | sort -k4 -rn
```

```output
/api/orders    54 requests   1565 ms
/login         61 requests    295 ms
/shop          65 requests    233 ms
/              56 requests    195 ms
/shop/7        59 requests    123 ms
/cart          54 requests    118 ms
/img/a.png     51 requests     46 ms
```

- `sum[$7] += $NF` keeps one sum for each path.
- `END { }` runs one time, after the last line.

Now you can tell the developer: "`/api/orders` answers in 1.5 seconds on average, and almost half of all errors come from it." That is a sentence that helps. "The shop is slow" does not.

### The average lies

An average hides the unlucky users. Ask for the **percentiles**: p95 means "95 of 100 requests are faster than this".

```bash
awk '{print $NF}' access.log | sort -n |
  awk '{a[NR] = $1} END {print "p50", a[int(NR*0.5)], " p95", a[int(NR*0.95)], " p99", a[int(NR*0.99)]}'
```

```output
p50 47  p95 3567  p99 4828
```

Half of the users wait 47 ms. But 5 of 100 wait more than 3.5 seconds. You meet this idea again in [SLOs](#/ch/slo-sre).

## sed: change text

`sed` changes text while it goes through. The most used form is `s/old/new/`:

```bash
printf 'port=8080\nhost=old.example.com\n# debug=true\n' > app.conf
sed 's/old\.example\.com/new.example.com/' app.conf
```

```output
port=8080
host=new.example.com
# debug=true
```

The file itself is **not** changed. You see only the result. This is good: look first.

| Command | What it does |
|---|---|
| `sed 's/a/b/' file` | Change the first `a` in each line |
| `sed 's/a/b/g' file` | Change every `a` |
| `sed -n '2p' file` | Show only line 2 |
| `sed -n '10,20p' file` | Show lines 10 to 20 |
| `sed '/^#/d' file` | Leave out lines that start with `#` |
| `sed 's#/old/path#/new/path#' file` | Use another separator when the text has `/` |

When the result is right, write it into the file with `-i`. Keep a copy with `.bak`:

```bash
sed -i.bak 's/^port=.*/port=9090/' app.conf
diff app.conf.bak app.conf
```

```output
1c1
< port=8080
---
> port=9090
```

`^port=.*` means: the line starts with `port=`, and then anything. So it works for every old number.

The parts in round brackets come back as `\1`, `\2` and so on. This turns a date around:

```bash
echo '2026-12-21 shop' | sed -E 's/([0-9]{4})-([0-9]{2})-([0-9]{2})/\3.\2.\1/'
```

```output
21.12.2026 shop
```

> [!mistake] sed for YAML and JSON
> `sed` knows lines, not structure. In a YAML file with three `image:` lines, it changes all three. For these files use `yq` and `jq` from [the YAML chapter](#/ch/yaml-json).

## The small helpers

| Command | What it does | Example |
|---|---|---|
| `cut -d= -f1` | Cut at a sign and take part 1 | `port=8080` becomes `port` |
| `tr 'a-z' 'A-Z'` | Change characters | small to large letters |
| `sort -n`, `-r`, `-k2`, `-u` | By number, backwards, by column 2, without doubles | |
| `uniq -c` | Count equal lines. **Sort first.** | |
| `wc -l` | Count lines | |
| `tee file` | Show the text **and** write it into a file | `make test \| tee test.log` |
| `diff a b` | What is different? | |
| `xargs` | Give each line to another command | see below |

`xargs` turns text into work:

```bash
printf 'web-1\nweb-2\n' | xargs -I{} echo "restart {}"
```

```output
restart web-1
restart web-2
```

> [!tip] First echo, then do it
> Write `echo` in front of a command that changes something, as here. Read the list. Then take away the `echo`. This one habit saves many bad days.

## Which tool, when?

- The question is about **lines**: `grep`.
- You need **columns**, a sum or an average: `awk`.
- You want to **replace** text: `sed`.
- The data is JSON or YAML: `jq`, `yq`.
- The command has more than three pipes, or you use it every week: write [a small Python program](#/ch/python-files-apis).

In the cloud, logs are often in one central place, and you search there with a query language. The thinking is the same: filter, take fields, group, count. Compare with [CloudWatch](#/ch/cloudwatch) and [Logs and Traces](#/ch/logs-traces).

> [!exercise] The detective, part two
> Use your `access.log`.
>
> 1. Which visitor made the most requests, and how many?
> 2. In which minute was the first 502? Show only the time.
> 3. How many requests needed more than one second?
> 4. Write a regex for an IP address. It does not need to be perfect.
> 5. Print `app.conf` without the lines that start with `#`, and with all text in large letters.
>
> **Answers:** 1. `awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -n 1`. 2. `grep ' 502 ' access.log | head -n 1 | awk '{print $4}'` gives `[21/Dec/2026:10:01:45`. 3. `awk '$NF > 1000' access.log | wc -l` gives 32, the same number as the 502 errors. So all slow requests are failed ones. 4. `[0-9]{1,3}(\.[0-9]{1,3}){3}`. It also allows 999, but for a log this is enough. 5. `sed '/^#/d' app.conf | tr 'a-z' 'A-Z'`.

## Summary

- `grep -E` finds lines, `awk` works with columns, `sed` replaces text, and `sort | uniq -c | sort -rn` makes a top list.
- A regular expression describes the form of a text. Nine signs are enough.
- Look at percentiles, not only at the average.
- First look at the result, then change the file.

```quiz
Q: You want the ten most used pages from a log. Which four commands do you connect?
A: awk to take the column, sort, uniq -c to count, and sort -rn with head for the top ten.
Q: Why do you write sort before uniq -c?
A: uniq compares only lines that are next to each other. Equal lines must be together first.
Q: What does ^ERROR.*timeout$ find?
A: Lines that start with ERROR and end with timeout, with any text between.
```
