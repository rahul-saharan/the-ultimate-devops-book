# Build a Real Tool in Python

A script on your laptop helps you. A **tool** helps the whole team: everybody can install it, it has tests, and a pipeline checks each change. The way from one to the other is short, and it is always the same. In this chapter you go it one time, with a log report that you can use at work.

You need [Python From Zero](#/ch/python-start) and [Files, APIs and Errors](#/ch/python-files-apis).

## What we build

In [Text Tools](#/ch/text-tools) you found out with `awk` that one page of the shop makes the most errors. Now it becomes a command:

```bash
logreport access.log --max-errors 5
```

```output
path           requests  errors  p95 ms
/api/orders          54      22    4828
/login               61       7    3306
/shop                65       5      88
...

11.5% errors
too many errors: the limit is 5.0%
```

With exit code 1 at the end, a pipeline can use it after a deploy: too many errors, so go back.

```arch
title: From your folder to every colleague
size: 6.4x3.2
node: c "Code and tests|src, tests" 0.05,1 code:blue
node: l "Checks|ruff, pytest" 1.35,1 check:green
node: p "Pipeline|on every push" 2.65,1 gear:orange
node: w "Package|a wheel file" 3.95,1 package:purple
node: i "Image|for servers" 5.3,0.1 container:azure
node: m "Laptops|uv tool install" 5.3,2 laptop:grey
edge: c > l
edge: l > p
edge: p > w
edge: w > i rl
edge: w > m rl
step: c > l | You write code and tests together. Two tools check them in one second.
step: l > p | The pipeline does the same checks, so nobody can forget them.
step: p > w | The result is a **wheel**, one file that everybody can install.
step: w > i | For servers and Kubernetes, the wheel goes into a container **image**.
step: w > m | Colleagues install the wheel with one command.
```

## One tool for everything: uv

**uv** is a fast program that replaces `venv`, `pip` and some others. It also installs Python itself. Most new projects use it.

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
uv --version
```

(On a Mac: `brew install uv`.) If your company uses `pip` or **Poetry**, the ideas are the same.

## The folder

```text
logreport/
├── pyproject.toml          who am I, what do I need
├── README.md
├── src/logreport/
│   ├── __init__.py         empty, says "this is a package"
│   ├── report.py           the thinking
│   └── cli.py              the outside: options, files, printing
└── tests/
    └── test_report.py
```

```bash
mkdir -p logreport/src/logreport logreport/tests && cd logreport
touch src/logreport/__init__.py
echo "# logreport" > README.md
```

`pyproject.toml` is the identity card of the project:

```toml file=pyproject.toml
[project]
name = "logreport"
version = "0.1.0"
description = "Short report about a web server log"
readme = "README.md"
requires-python = ">=3.10"
dependencies = []

[project.scripts]
logreport = "logreport.cli:main"

[dependency-groups]
dev = ["pytest>=9", "ruff>=0.17"]

[build-system]
requires = ["hatchling"]
build-backend = "hatchling.build"

[tool.ruff]
line-length = 100

[tool.ruff.lint]
select = ["E", "F", "B", "I", "UP"]
```

- `[project.scripts]` creates the command `logreport`. It starts the function `main` in `cli.py`.
- `dependencies` is empty. Each package that you do not need is one less to update.
- `dev` are tools that only developers need.

## The thinking and the outside

> [!key] Keep them apart
> One file **thinks**: it gets data and gives back data. The other file knows about files, options and printing. Then you can test the thinking without any file, in milliseconds.

```python file=src/logreport/report.py
"""The thinking part: no files, no printing. This makes it easy to test."""

import re
from collections.abc import Iterable
from dataclasses import dataclass, field

LINE = re.compile(r'"(?P<method>[A-Z]+) (?P<path>\S+) [^"]+" (?P<status>\d{3}) \S+ (?P<ms>\d+)$')


@dataclass
class Page:
    path: str
    errors: int = 0
    times: list[int] = field(default_factory=list)

    @property
    def p95(self) -> int:
        ordered = sorted(self.times)
        return ordered[int((len(ordered) - 1) * 0.95)]


def read(lines: Iterable[str]) -> tuple[dict[str, Page], int]:
    """Return the pages, and how many lines could not be read."""
    pages: dict[str, Page] = {}
    strange = 0
    for line in lines:
        match = LINE.search(line.strip())
        if not match:
            strange += 1
            continue
        page = pages.setdefault(match["path"], Page(match["path"]))
        page.times.append(int(match["ms"]))
        if match["status"].startswith("5"):
            page.errors += 1
    return pages, strange


def error_rate(pages: dict[str, Page]) -> float:
    """Errors in percent of all requests."""
    requests = sum(len(p.times) for p in pages.values())
    return 100 * sum(p.errors for p in pages.values()) / requests if requests else 0.0
```

What is new here?

- `(?P<path>\S+)` is a piece of a regular expression **with a name**. Later you read it with `match["path"]`.
- `@dataclass` makes a small box with names: a page has a path, errors and times.
- `read` returns also the number of **strange lines**. A tool that silently ignores what it does not understand gives you wrong numbers one day.

```python file=src/logreport/cli.py
"""The outside: options, files, printing, exit code."""

import argparse
import sys

from logreport.report import error_rate, read


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="logreport", description="Short report about a web server log."
    )
    parser.add_argument("file", help="log file, or - for standard input")
    parser.add_argument(
        "--max-errors",
        type=float,
        metavar="PERCENT",
        help="exit with code 1 if more requests failed",
    )
    args = parser.parse_args(argv)

    try:
        with sys.stdin if args.file == "-" else open(args.file) as lines:
            pages, strange = read(lines)
    except OSError as error:
        print(f"cannot read the log: {error}", file=sys.stderr)
        return 2

    print(f"{'path':<14}{'requests':>9}{'errors':>8}{'p95 ms':>8}")
    for page in sorted(pages.values(), key=lambda p: p.errors, reverse=True):
        print(f"{page.path:<14}{len(page.times):>9}{page.errors:>8}{page.p95:>8}")

    rate = error_rate(pages)
    print(f"\n{rate:.1f}% errors")
    if strange:
        print(f"{strange} line(s) not understood", file=sys.stderr)
    if args.max_errors is not None and rate > args.max_errors:
        print(f"too many errors: the limit is {args.max_errors}%", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

A minus `-` as the file name means "read from the pipe". This is a custom on Linux, and it makes your tool a good neighbor: `kubectl logs web | logreport -`.

## The tests

```python file=tests/test_report.py
import pytest

from logreport.cli import main
from logreport.report import error_rate, read


def line(path="/shop", status=200, ms=20):
    return f'203.0.113.7 - - [21/Dec/2026:10:00:00 +0000] "GET {path} HTTP/1.1" {status} 512 {ms}'


def test_counts_requests_and_errors():
    pages, strange = read([line(), line(status=502), line(path="/cart")])
    assert len(pages["/shop"].times) == 2
    assert pages["/shop"].errors == 1
    assert strange == 0


def test_strange_lines_do_not_stop_the_report():
    pages, strange = read(["", "hello", line()])
    assert strange == 2
    assert len(pages) == 1


@pytest.mark.parametrize("status, expected", [(200, 0), (404, 0), (500, 100), (503, 100)])
def test_only_5xx_is_an_error(status, expected):
    pages, _ = read([line(status=status)])
    assert error_rate(pages) == expected


def test_empty_log():
    pages, _ = read([])
    assert error_rate(pages) == 0


def test_exit_code(tmp_path):
    log = tmp_path / "access.log"
    log.write_text("\n".join([line(), line(status=500)]))
    assert main([str(log)]) == 0
    assert main([str(log), "--max-errors", "10"]) == 1
```

Read only the **names** of the tests. They tell you what the tool promises. A good name is a sentence.

- `line()` makes a log line with good defaults. Each test shows only what is important for it.
- `parametrize` runs one test with several values.
- `tmp_path` is an empty folder that pytest makes for each test, and removes later.

## Run the checks

```bash
uv sync
uv run pytest -q
uv run ruff check .
uv run ruff format .
```

```output
........                                                                 [100%]
8 passed in 0.01s
All checks passed!
5 files left unchanged
```

| Command | What it does |
|---|---|
| `uv sync` | Makes `.venv`, installs everything, writes `uv.lock` |
| `uv run X` | Runs X inside the environment. No `activate` needed. |
| `ruff check` | Finds mistakes: unused imports, dangerous code |
| `ruff format` | Makes the code look the same for everybody. No more discussions in reviews. |

> [!note] What the checks found in this book
> In my first version, the option used `argparse.FileType`. It worked. But pytest showed a warning: this function will disappear from Python. Warnings in tests are news from the future. Read them.

Now try the real thing with the log from [Text Tools](#/ch/text-tools):

```bash
uv run logreport ~/book/text/access.log --max-errors 5
echo $?
```

## The pipeline

```yaml file=.github/workflows/test.yml
name: test
on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        python: ["3.10", "3.14"]
    steps:
      - uses: actions/checkout@v7
      - uses: astral-sh/setup-uv@v10
        with:
          python-version: ${{ matrix.python }}
      - run: uv sync --locked
      - run: uv run ruff check .
      - run: uv run ruff format --check .
      - run: uv run pytest -q
```

`matrix` starts two jobs: the oldest Python that you support, and the newest. `--locked` stops if somebody forgot to update `uv.lock`. More about pipelines comes in [GitHub Actions](#/ch/github-actions).

## Give it to others

| Way | Command | For |
|---|---|---|
| From Git | `uv tool install git+https://github.com/my-name/logreport` | A small team. Start with this. |
| As a file | `uv build` makes `dist/logreport-0.1.0-py3-none-any.whl` | Send it, or attach it to a release |
| Package store | `uv publish`, to PyPI or your company registry | Many users |
| Container | see below | Servers, Kubernetes, pipelines |

```dockerfile file=Dockerfile
FROM python:3.14-slim AS build
RUN pip install --no-cache-dir uv
WORKDIR /src
COPY . .
RUN uv build --wheel --out-dir /dist

FROM python:3.14-slim
COPY --from=build /dist /dist
RUN pip install --no-cache-dir /dist/*.whl && useradd --system app
USER app
ENTRYPOINT ["logreport"]
```

```bash
printf '.venv\ndist\n__pycache__\n' | tee .gitignore > .dockerignore
docker build -t logreport .
docker run --rm -i logreport - < ~/book/text/access.log
```

The first part of the Dockerfile builds the package. The second takes only the result. The tool does not run as root. [Docker in Practice](#/ch/docker-deep) explains each line.

## Run it every day

A tool that nobody starts does not help. Three places to start it:

- **cron** or a systemd timer on a server. See [Linux: Users, Services, Disks](#/ch/linux-admin).
- A **pipeline** with `on: schedule`, if it needs only Git and the internet.
- **Lambda** with a schedule for AWS tasks, or a **CronJob** in Kubernetes.

> [!cost] What does a small tool cost?
> A Lambda function that runs once a day for 10 seconds is inside the free limit. A server that exists only for a nightly script costs $7 or more a month. Do not start a server for a cron job.

> [!mistake] The tool that only one person understands
> Before you share it, let a colleague use it with only the README. Where they get stuck, your text is missing something. Three things must be in it: what it does, how to install it, and one example with its output.

> [!exercise] Add an option
> Add `--top N`, which shows only the N pages with the most errors. Write the **test first**, see it fail, and then write the code.
>
> **Answers:** The test can use `capsys`, which catches the printed text:
>
> ```python
> def test_top_shows_only_some_pages(tmp_path, capsys):
>     log = tmp_path / "access.log"
>     log.write_text("\n".join([line("/a", 500), line("/b"), line("/c")]))
>     main([str(log), "--top", "1"])
>     out = capsys.readouterr().out
>     assert "/a" in out
>     assert "/b" not in out
> ```
>
> In `main`, add `parser.add_argument("--top", type=int, help="show only the first N pages")`. In the loop, put the sorted list into a name, and use `for page in ordered[: args.top]:`. If `--top` is missing, `args.top` is `None`, and `[:None]` gives the whole list.

## Clean up

```bash
docker image rm logreport
```

## Summary

- Keep the thinking apart from files and printing. Then tests are easy.
- `pyproject.toml` describes the project, `uv.lock` fixes the versions.
- `ruff` and `pytest` run on your laptop and in the pipeline.
- Share it from Git first. Use a container for servers.

```quiz
Q: Why does the tool count lines that it does not understand?
A: So that you notice when the log has another form. Otherwise the report looks fine, but the numbers are wrong.
Q: Why are report.py and cli.py two files?
A: report.py works only with data, so it is easy to test. cli.py knows about files, options and printing.
Q: What does uv sync --locked do in the pipeline?
A: It installs exactly the versions from uv.lock, and it stops if the lock file is not up to date.
```
