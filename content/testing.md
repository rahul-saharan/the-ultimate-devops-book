# Automatic Tests: Know That It Works

A pipeline without tests is a very fast way to bring bugs to your users. Tests are the reason why good teams dare to deploy ten times a day. This chapter shows the kinds of tests, one small example of each, and **when** to run which one.

> [!key] What a test is
> A small program that uses your program and checks the answer. If the answer is wrong, it ends with an error code, and the pipeline stops.

## The kinds of tests

| Kind | Question | Speed | How many |
|---|---|---|---|
| **Unit** | Is this one function right? | Milliseconds | Hundreds |
| **Integration** | Do my code and the real database work together? | Seconds | Dozens |
| **End-to-end** | Can a user buy something in a real browser? | Minutes | A few |
| **Load** | Is it still quick with 500 users? | Minutes | One or two |
| **Smoke** | Is the version that I just deployed alive? | Seconds | One |

```arch
title: Where each test looks
size: 6.4x3.6
node: u "User" 0.1,0.3 user
node: w "Page|in the browser" 1.8,0.3 browser:blue
node: a "Your code" 3.5,0.3 code:orange
node: d "Database" 5.2,0.3 db:purple
node: e "End-to-end|a robot clicks" 0.95,2.2 robot:teal
node: n "Unit|one function" 3.5,2.2 check:green
node: i "Integration|code + database" 5.2,2.2 check:green
edge: u > w
edge: w > a
edge: a > d
edge: n > a hl
edge: i > d hl
edge: e > w hl rb
step: n > a | **Unit test:** looks at one function. No network, no database. Milliseconds.
step: i > d | **Integration test:** your code talks to a **real** database in a container. Seconds.
step: e > w | **End-to-end test:** a robot opens the page like a user, and everything behind it must work. Minutes.
```

People draw this as a **pyramid**: many small tests at the bottom, few big ones at the top. Small tests are quick and tell you exactly where the error is. Big tests are slow, but they find problems **between** the parts.

## Unit test

A function that calculates the price of an order:

```javascript file=src/price.mjs
export function total(items, coupon) {
  if (items.some((i) => i.count < 1)) throw new Error('count must be 1 or more');
  const sum = items.reduce((s, i) => s + i.cents * i.count, 0);
  const off = coupon === 'BOOK10' ? Math.round(sum * 0.1) : 0;
  const shipping = sum - off >= 5000 ? 0 : 490;
  return sum - off + shipping;
}
```

Node.js has a test tool inside. You need no library:

```javascript file=test/price.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { total } from '../src/price.mjs';

test('adds shipping to a small order', () => {
  assert.equal(total([{ cents: 1000, count: 2 }]), 2490);
});

test('shipping is free from exactly 50 dollars', () => {
  assert.equal(total([{ cents: 5000, count: 1 }]), 5000);
  assert.equal(total([{ cents: 4999, count: 1 }]), 5489);
});

test('the coupon can bring shipping back', () => {
  assert.equal(total([{ cents: 5000, count: 1 }], 'BOOK10'), 4990);
});

test('refuses a count of zero', () => {
  assert.throws(() => total([{ cents: 1000, count: 0 }]), /count/);
});
```

```bash
node --test
```

```output
✔ adds shipping to a small order (0.63ms)
✔ shipping is free from exactly 50 dollars (0.11ms)
✔ the coupon can bring shipping back (0.08ms)
✔ refuses a count of zero (0.21ms)
ℹ tests 4
ℹ pass 4
ℹ fail 0
```

Look at the second test. Most errors live at the **borders**: exactly 50 dollars, zero items, an empty list, the last day of a month. Test these, and not ten normal cases.

> [!tip] Money is a whole number
> The code uses cents, not dollars. In many languages, `0.1 + 0.2` is `0.30000000000000004`.

The same idea in Python, with `pytest`:

```python file=test_price.py
import pytest


def total(items, coupon=None):
    if any(count < 1 for _, count in items):
        raise ValueError("count must be 1 or more")
    cents = sum(price * count for price, count in items)
    off = round(cents * 0.1) if coupon == "BOOK10" else 0
    return cents - off + (0 if cents - off >= 5000 else 490)


@pytest.mark.parametrize("cents, expected", [(1000, 1490), (4999, 5489), (5000, 5000)])
def test_shipping(cents, expected):
    assert total([(cents, 1)]) == expected


def test_refuses_zero():
    with pytest.raises(ValueError):
        total([(1000, 0)])
```

## Integration test: with a real database

Some people replace the database with a fake (a **mock**). It is quick, but the fake never says "column does not exist". For the code that talks to the database, use a real one. In a container, it starts in two seconds.

In a pipeline, the CI service starts it for you. In GitHub Actions this is called a **service**:

```yaml file=.github/workflows/test.yaml
name: test
on: pull_request
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    services:
      db:
        image: postgres:17
        env:
          POSTGRES_PASSWORD: test
        ports: ["5432:5432"]
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 2s --health-retries 15
    env:
      DATABASE_URL: postgres://postgres:test@localhost:5432/postgres
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm test
```

`options` is important. Without the health check, the tests start before the database is ready, and fail in one of five runs.

A complete example, with code, is in [One App 1: The App and Its Tests](#/ch/one-app-1).

## End-to-end test: a robot uses the browser

**Playwright** opens a real browser and clicks like a user:

```javascript file=e2e/buy.spec.mjs
import { test, expect } from '@playwright/test';

test('a visitor can buy a book', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'DevOps for Beginners' }).click();
  await page.getByRole('button', { name: 'Buy' }).click();
  await page.getByLabel('Email').fill('test@example.com');
  await page.getByRole('button', { name: 'Order now' }).click();
  await expect(page.getByText('Thank you')).toBeVisible();
});
```

Find buttons by the **text** that a user sees, and not by a technical name such as `#btn-3`. Then the test breaks only when the user would also have a problem.

Test only the paths that earn money: sign up, log in, search, buy. Five good ones are enough for most shops.

## Load test: many users at once

**k6** plays many users, and you say what is still acceptable:

```javascript file=load/shop.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '20s', target: 50 },   // grow to 50 users
    { duration: '30s', target: 50 },   // stay there
    { duration: '10s', target: 0 },    // go home
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],      // less than 1% errors
    http_req_duration: ['p(95)<300'],    // 95% faster than 300 ms
  },
};

export default function () {
  const res = http.get(`${__ENV.URL}/`);
  check(res, { 'status is 200': (r) => r.status === 200 });
  sleep(1);
}
```

```bash
docker run --rm -i --network host -e URL=http://localhost:3000 grafana/k6:2.4.0 run - < load/shop.js
```

If a **threshold** is broken, k6 ends with an error, so it can stop a pipeline.

> [!warning] Only your own systems, and watch the bill
> A load test against a system that is not yours is an attack. Against your own Lambda or Auto Scaling group, it costs real money. Use a small test environment, and set an end.

## Smoke test: is it alive?

After each deploy, ask three simple questions. This finds most of the big accidents, because many of them are wrong settings and not wrong code:

```bash file=smoke.sh
#!/usr/bin/env bash
set -euo pipefail
url=${1:?usage: smoke.sh https://shop.example.com}

curl -fsS --retry 10 --retry-delay 3 --retry-all-errors "$url/health" >/dev/null
echo "ok: health"
[[ $(curl -fsS "$url/") == *Welcome* ]] || { echo "the first page is wrong"; exit 1; }
echo "ok: the first page has content"
code=$(curl -s -o /dev/null -w '%{http_code}' "$url/this-page-does-not-exist")
[ "$code" = 404 ] || { echo "expected 404, got $code"; exit 1; }
echo "ok: unknown pages give 404"
```

If it fails, the pipeline goes back to the last version by itself.

## When do I run which test?

| Moment | Run | Must be ready in |
|---|---|---|
| While you type | Unit tests of this file | 1 second |
| Before a commit | Format and lint | 5 seconds |
| **Pull request** | Unit, integration, security scan | **10 minutes** |
| After the merge to `main` | The same, plus end-to-end in the test environment | 20 minutes |
| After each deploy | Smoke test | 1 minute |
| Each night or week | Load test, the slow rest | – |

> [!best] The ten-minute rule
> If the pull request waits longer than about ten minutes, people start something else, collect many changes, and skip tests. Run jobs in parallel, use caches, and move slow tests to the night.

## Flaky tests

A **flaky** test is sometimes green and sometimes red, without any change. It is worse than no test, because the team learns to press "run again" and to ignore red.

| Reason | Repair |
|---|---|
| `sleep(2)` and hope | Wait for a **condition**: "until the text is visible" |
| Tests use the same data | Each test makes its own user and order |
| The order of the tests matters | Run them in random order, and find the guilty one |
| Time and dates | Give the time to the function, do not read the clock inside |
| A real service on the internet | Use a fake for **foreign** services, for example payment |

A rule for teams: a flaky test is removed from the pipeline **the same day**, and gets a ticket.

## How much is enough?

**Coverage** tells you how many lines were executed by tests: `node --test --experimental-test-coverage`. A low number shows you what nobody tests. A high number proves nothing, because a line can run without a check of its result. Between 60% and 80% is fine for most apps. Test the parts that would wake you up at night.

> [!warning] When AI writes your tests
> AI writes tests in seconds, but it often tests what the code **does**, and not what it **should** do. Then a bug becomes a rule. Write the names of the tests yourself, from the wishes of the customer. Let the AI fill them. Then break the code on purpose, and see if a test becomes red.

## Setup needs tests too

| What | Tool |
|---|---|
| Terraform | `terraform validate`, `terraform test`, and Trivy for security. See [Terraform in a Team](#/ch/terraform-team). |
| Kubernetes files | `kubectl apply --dry-run=server`, `kubeconform` |
| Dockerfile | `hadolint` |
| Shell scripts | `shellcheck` |
| Workflows | `actionlint` |

> [!exercise] Your first red test
> 1. Make the two files `src/price.mjs` and `test/price.test.mjs`, and run `node --test`.
> 2. Change `>= 5000` to `> 5000`. Which test finds it?
> 3. Change `0.1` to `0.2`. Is a test red? What does that tell you?
>
> **Answers:** 2. The test "shipping is free from exactly 50 dollars": expected 5000, but it got 5490. Without this test, only customers with exactly $50.00 would find the mistake. 3. Yes: "the coupon can bring shipping back" is red, because it checks a price with the coupon. If you change a number and **no** test is red, this number is not protected.

## Summary

- Many unit tests, some integration tests, few end-to-end tests.
- Test the borders, and use a real database in a container.
- A pull request should have an answer in ten minutes.
- After each deploy, a smoke test asks: are you alive?
- Remove flaky tests at once, because they teach people to ignore red.

```quiz
Q: Why is a test with a mock of the database not enough?
A: The mock accepts everything. Only a real database tells you that a column or a table is missing.
Q: Which test is best after a deploy to production?
A: A smoke test. It is quick, and it finds wrong settings, dead apps and missing routes.
Q: Your coverage is 95%. Is the app free of bugs?
A: No. Coverage shows which lines were executed, not if the results were checked or right.
```
