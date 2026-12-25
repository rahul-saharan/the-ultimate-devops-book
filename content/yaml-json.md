# YAML and JSON: The Two Languages of Settings

A DevOps engineer writes more **settings** than code. Pipelines, Kubernetes, Docker Compose and Ansible use **YAML**. Cloud permissions, APIs and logs use **JSON**. Both look simple, and both have traps that cost beginners whole evenings. After this chapter, they will not cost yours.

## The same data, two forms

Here is one small shop in YAML:

```yaml file=shop.yaml
# the shop in the test environment
name: shop
port: 8080
debug: false
regions:
  - us-east-1
  - eu-west-1
database:
  host: db.example.com
  pool: 10
```

And the same in JSON:

```json file=shop.json
{
  "name": "shop",
  "port": 8080,
  "debug": false,
  "regions": ["us-east-1", "eu-west-1"],
  "database": {
    "host": "db.example.com",
    "pool": 10
  }
}
```

There are only three forms of data, and you can put one into the other:

```arch
title: All settings are made of these three things
size: 6.2x3
node: r "The shop|a map" 0.1,1 box:blue
node: v "port: 8080|a value" 2.4,0 key:green
node: l "regions|a list" 2.4,1 queue:orange
node: m "database|a map" 2.4,2 box:purple
node: l1 "us-east-1|item 0" 4.9,0 check:orange
node: l2 "eu-west-1|item 1" 4.9,1 check:orange
node: m1 "host, pool|two values" 4.9,2 key:purple
edge: r > v rl
edge: r > l
edge: r > m rl
edge: l > l1 rl
edge: l > l2
edge: m > m1
step: r > v | A **value** has a name: `port` is `8080`. Values are text, numbers, `true` or `false`.
step: r > l | A **list** has several things in an order. In YAML, each one starts with a dash.
step: r > m | A **map** is a group of names with values. The whole file is a map too.
step: m > m1 | A map can contain maps and lists. This is how deep settings are built.
```

| | YAML | JSON |
|---|---|---|
| Structure | Spaces at the start of the line | Brackets `{ }` and `[ ]` |
| Comments | Yes, with `#` | No |
| Quotes | Mostly not needed | Always around names and text |
| Made for | People who write | Programs that talk to each other |

Every JSON file is also correct YAML. The other way does not work.

## The rules of JSON

1. Names and text have **double** quotes. Single quotes are wrong.
2. A comma between two things, and **no comma after the last one**.
3. No comments.

One small mistake makes the whole file wrong. Let a tool check it:

```bash
echo '{"a": 1,}' | jq .
```

```output
parse error: Expected another key-value pair at line 1, column 9
```

## The rules of YAML

1. **Spaces show what belongs together.** Use two spaces for each step.
2. **Never use the Tab key.** YAML does not allow tabs at the start of a line.
3. After the colon comes **one space**: `port: 8080`.
4. Things on the same level start in the **same column**.

This file has one space too few in front of `ports`:

```yaml
services:
  web:
    image: nginx
   ports:
      - "8080:80"
```

```output
Error: bad file 'bad.yaml': (while parsing a block mapping) at L2.C3-L4.C4:
did not find expected key
```

Read the numbers: `L4.C4` is line 4, column 4. The mistake is there or **one line above**.

> [!mistake] The worst mistake gives no error
> If `ports` has two spaces too few, the file can still be correct YAML. But now `ports` belongs to something else, and your setting is silently ignored. So always look at the **structure**, not only for errors: `yq -o=json file.yaml` shows how the computer understands it.

## The famous traps

YAML tries to guess what you mean. Look at this file:

```yaml file=traps.yaml
country: NO
version: 1.10
time: 12:30
zip: 01234
yes: on
```

This is what the common Python library PyYAML reads:

```output
{"country": false, "version": 1.1, "time": 750, "zip": 668, "true": true}
```

Every line is wrong!

| You wrote | It became | Why |
|---|---|---|
| `NO` (Norway) | `false` | In old YAML, `no`, `off` and `yes`, `on` are true or false |
| `1.10` | `1.1` | It looks like a number, and the last zero is lost |
| `12:30` | `750` | Old YAML counts in groups of 60: 12 × 60 + 30 |
| `01234` | `668` | A zero in front means an old way of counting, with eight digits |

Different programs guess in different ways, because there are two versions of YAML. So do not learn the list. Learn the rule:

> [!key] When in doubt, use quotes
> Put quotes around versions, times, port pairs, phone numbers, IDs, and `yes`, `no`, `on`, `off`: `version: "1.10"`. This is why you see `python-version: "3.10"` and `"8080:80"` in good examples.

## Long text

| Sign | What happens | For |
|---|---|---|
| `\|` | Line breaks stay | Scripts, certificates |
| `>` | Lines become one long line | A long sentence |

```yaml
script: |
  echo "line one"
  echo "line two"
note: >
  This is one long
  sentence.
```

You see `run: |` in every pipeline. Now you know why.

## Several documents in one file

Three dashes `---` begin a new document in the same file. Kubernetes uses this all the time:

```yaml file=two.yaml
kind: Service
metadata:
  name: web
---
kind: Deployment
metadata:
  name: web
```

## jq: ask questions to JSON

You installed `jq` in [Prepare Your Computer](#/ch/your-computer). Save this file:

```json file=orders.json
[
  {"id": 1, "customer": "Rina", "total": 39.0, "paid": true,  "items": ["shoes"]},
  {"id": 2, "customer": "Omar", "total": 12.5, "paid": false, "items": ["cap", "socks"]},
  {"id": 3, "customer": "Rina", "total": 80.0, "paid": true,  "items": ["jacket"]}
]
```

| Question | Command | Answer |
|---|---|---|
| How many? | `jq 'length' orders.json` | `3` |
| The first one | `jq '.[0]' orders.json` | order 1 |
| All customers | `jq -r '.[].customer' orders.json` | Rina, Omar, Rina |
| Only paid | `jq '.[] \| select(.paid)' orders.json` | orders 1 and 3 |
| The sum | `jq 'map(.total) \| add' orders.json` | `131.5` |

- `.` is the whole data. `.name` goes into a map. `.[0]` takes one thing from a list, and `.[]` takes **all**, one after the other.
- `-r` means *raw*: text without quotes. You need it when another command uses the result.
- `|` works as in the shell: the result of the left side goes into the right side.

Two that you will use at work:

```bash
jq -r 'group_by(.customer)[] | "\(.[0].customer): \(map(.total) | add)"' orders.json
jq -r '.[] | [.id, .customer, .total] | @csv' orders.json > orders.csv
```

```output
Omar: 12.5
Rina: 119
```

The first makes a sum for each customer. The second writes a file that opens in Excel.

> [!tip] The AWS CLI has its own way
> `aws ... --query` does a similar job, with a language named JMESPath. Use what is there, and take `jq` when it becomes difficult. See [The Console, the CLI and SDKs](#/ch/console-cli).

## yq: the same for YAML

`yq` is like `jq`, but for YAML. There are two programs with this name. This book uses the one by *mikefarah*, which is one single file:

```bash
curl -fsSLo yq https://github.com/mikefarah/yq/releases/latest/download/yq_linux_amd64
sudo install -m 755 yq /usr/local/bin/yq     # macOS: brew install yq
yq --version
```

```bash
yq '.database.host' shop.yaml
yq '.port = 9090 | .regions += "ap-south-1"' shop.yaml
yq 'select(.kind == "Deployment") | .metadata.name' two.yaml
yq -o=json shop.yaml
```

- The first line reads one value: `db.example.com`.
- The second changes the port and adds a region. The comments stay. With `-i`, it writes the change into the file.
- The third looks through several documents and takes only the Deployment.
- The last makes JSON from YAML. Good for checking what the computer sees.

This is the safe way to change an image version in a pipeline. `sed` would only see text, and `yq` sees the structure:

```bash
yq -i '.spec.template.spec.containers[0].image = "shop:1.4.2"' deployment.yaml
```

## Check before you push

| Tool | What it finds |
|---|---|
| Your editor, with the extension **YAML** | Wrong spaces and unknown names, while you type |
| `yamllint file.yaml` | Mistakes in form |
| `docker compose config` | Is this a correct Compose file? |
| `kubectl apply --dry-run=server -f file.yaml` | Does Kubernetes accept it? |
| `actionlint` | Is this a correct GitHub Actions file? |

A **schema** is a description of which names are allowed. With a schema, the editor knows that `imagee:` is wrong. The extension has the schemas for the famous tools already.

## Other formats you will meet

| Format | Where | Looks like |
|---|---|---|
| **TOML** | Python and Rust projects, GitLab Runner | `port = 8080`, `[database]` |
| **INI**, **conf** | Older Linux programs, AWS CLI | `[default]`, `region = us-east-1` |
| **HCL** | Terraform | `resource "aws_s3_bucket" "logs" { }` |
| **.env** | Docker, small apps | `PORT=8080` |
| **CSV** | Excel, exports | `id,name,total` |

`yq -p toml -o yaml file.toml` reads TOML too.

> [!warning] Settings files are not a place for passwords
> YAML and JSON files go into Git, and Git never forgets. Write only the **name** of the secret into the file. [Secrets](#/ch/secrets-vault) shows how to do it well.

> [!exercise] Repair and ask
> This Compose file has one error and three traps. Find all four.
>
> ```yaml
> services:
>   web:
>     image:nginx:1.29-alpine
>     ports:
>       - 8080:80
>     environment:
>       COUNTRY: NO
>       VERSION: 1.20
> ```
>
> Then answer with `jq` and the file `orders.json`: 1. Which customers have not paid? 2. Show each order as `id: number of items`.
>
> **Answers:** The error: the space after `image:` is missing. The three traps need quotes: `"8080:80"`, `"NO"` and `"1.20"`. 1. `jq -r '.[] | select(.paid | not) | .customer' orders.json` gives Omar. 2. `jq -r '.[] | "\(.id): \(.items | length)"' orders.json`.

## Summary

- There are three forms: value, list and map. Everything else is a combination.
- In YAML, spaces are the structure. Two spaces, no tabs.
- YAML guesses. Use quotes for versions, times, ports, and yes or no.
- `jq` and `yq` read and change data safely. `sed` does not know the structure.

```quiz
Q: Why does a pipeline with python-version: 3.10 install Python 3.1?
A: YAML reads 3.10 as a number, and the number 3.10 is the same as 3.1. Write "3.10" with quotes.
Q: What does the sign | mean after a name in YAML?
A: The next lines are one long text, and the line breaks stay. It is used for scripts.
Q: How do you see how a program understands your YAML file?
A: Change it to JSON, for example with yq -o=json. There the structure is clear.
```
