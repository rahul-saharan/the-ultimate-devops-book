# One App 1: The App and Its Tests

In this part, everything you learned comes together. You take **one small app** from the first line of code to real users. You build it, test it, ship it, watch it, break it, repair it, and change its database while people are buying.

It costs **nothing**: a free GitHub account and your own computer are enough. Only the very last chapter shows how to move to a real cloud.

## The whole way

```arch
title: What you build in this part
size: 6.4x4.4
group: "GitHub" 0.1,0.1 6.2x1.7 account
group: "Your cluster (Kubernetes)" 0.1,2.2 6.2x2.15 k8s
node: code "Code|bookshop" 0.25,0.4 code
node: ci "Pipeline|test, build, scan" 1.85,0.4 play
node: img "Image|v7" 3.45,0.4 container:blue
node: conf "Deploy repo|what should run" 4.95,0.4 git:orange
node: argo "Argo CD|compares" 4.85,2.6 gear:orange
node: test "Test|1 copy" 3.25,2.2 box
node: prod "Production|2 copies" 3.25,3.2 box:green
node: mon "Prometheus|watches" 1.55,2.6 chart
node: you "You|get an alarm" 0.15,2.6 user
edge: code > ci
edge: ci > img
edge: img > conf "new number"
edge: conf > argo
edge: argo > test
edge: argo > prod
edge: mon > you
edge: prod > mon
step: code > ci | **Chapter 1 and 2.** You push code. A pipeline runs the tests.
step: ci > img | **Chapter 2.** It builds an image, looks for security holes, and saves the image with a number.
step: img > conf | **Chapter 2.** It writes the new number into a second repository.
step: argo > prod | **Chapter 3.** Argo CD sees the change and brings the new version online.
step: mon > you | **Chapter 4.** Prometheus counts errors. A bad version wakes you up, and you go back.
```

| Chapter | What you learn |
|---|---|
| **1. The App and Its Tests** | A small app that is ready for production |
| [2. The Pipeline](#/ch/one-app-2) | From a push to a scanned image, by itself |
| [3. Online With GitOps](#/ch/one-app-3) | Test and production, run from Git |
| [4. A Bad Day](#/ch/one-app-4) | An alarm, a bad version, going back |
| [5. Change the Database](#/ch/one-app-5) | Rename a column while people buy |
| [6. Into the Real Cloud](#/ch/one-app-6) | The same on EKS with Terraform |

> [!key] Why a small app?
> Big example projects hide the idea behind 200 files. This app has about 100 lines. But it has everything that makes real life hard: a database, money, settings, health checks and numbers to watch.

## What you need

- [Node.js](https://nodejs.org) 24 or newer, [Docker](#/ch/containers-basics) and [Git](#/ch/git-teamwork).
- A free GitHub account.
- For chapter 3 to 5: a computer with 8 GB of memory.

You do not need to know JavaScript. Read the code like a recipe.

## The shop

People can look at books and order them. That is all:

| Address | What it does | Who uses it |
|---|---|---|
| `GET /` | Says welcome, and which version runs | You |
| `GET /books` | All books and prices | Customers |
| `POST /orders` | Buy a book | Customers |
| `GET /health` | "I am alive" | Kubernetes |
| `GET /ready` | "I am alive, **and** I can reach the database" | Kubernetes |
| `GET /metrics` | Numbers: how many requests, how fast | Prometheus |

Make a folder `bookshop`, and in it these files.

### The price

```js file=src/price.mjs
export function total(cents, count, coupon) {
  if (!Number.isInteger(count) || count < 1) throw new Error('count must be 1 or more');
  const sum = cents * count;
  const off = coupon === 'BOOK10' ? Math.round(sum * 0.1) : 0;
  return sum - off + (sum - off >= 5000 ? 0 : 490);
}
```

Money is always in **cents**, as a whole number. `0.1 + 0.2` is `0.30000000000000004` in most programming languages. You do not want that on a bill.

The rule: shipping costs $4.90, and it is free from $50. The coupon `BOOK10` takes off 10%.

### The database

```js file=src/db.mjs
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL is missing'); process.exit(1); }

export const db = new pg.Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 3000 });
db.on('error', (e) => console.log(JSON.stringify({ level: 'error', msg: `database: ${e.message}` })));
```

The address of the database comes from the **environment**, not from the code. If it is missing, the app stops at once and says why. A **pool** keeps a few connections open, so that not every request needs a new one.

### The app

```js file=src/app.mjs
import { createServer } from 'node:http';
import client from 'prom-client';
import { total } from './price.mjs';

const version = process.env.VERSION ?? 'local';
const seconds = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Time for one request',
  labelNames: ['method', 'route', 'code'],
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
});
const orders = new client.Counter({ name: 'orders_total', help: 'Orders that were saved' });

class BadRequest extends Error {}

async function readJson(req) {
  let text = '';
  for await (const part of req) {
    text += part;
    if (text.length > 10_000) throw new BadRequest('too long');
  }
  try { return JSON.parse(text); } catch { throw new BadRequest('not JSON'); }
}

const routes = {
  'GET /': async () => ({ text: `Welcome to the bookshop (${version})\n` }),
  'GET /health': async () => ({ text: 'ok\n' }),
  'GET /ready': async (db) => { await db.query('SELECT 1'); return { text: 'ready\n' }; },
  'GET /metrics': async () => ({ text: await client.register.metrics(), type: client.register.contentType }),
  'GET /books': async (db) => ({ json: (await db.query('SELECT id, title, cents FROM books ORDER BY id')).rows }),
  'POST /orders': async (db, req) => {
    const { bookId, count, coupon } = await readJson(req);
    const { rows: [book] } = await db.query('SELECT cents FROM books WHERE id = $1', [Number(bookId) || 0]);
    if (!book) throw new BadRequest('no such book');
    let cents;
    try { cents = total(book.cents, count, coupon); } catch (e) { throw new BadRequest(e.message); }
    const { rows: [order] } = await db.query(
      'INSERT INTO orders (book_id, count, cents) VALUES ($1, $2, $3) RETURNING id', [bookId, count, cents]);
    orders.inc();
    return { code: 201, json: { id: order.id, cents } };
  },
};

export function createApp(db) {
  return createServer(async (req, res) => {
    const start = process.hrtime.bigint();
    const name = `${req.method} ${req.url.split('?')[0]}`;
    const route = Object.hasOwn(routes, name) ? name : 'other';
    let out;
    try {
      out = route === 'other' ? { code: 404, text: 'not found\n' } : await routes[route](db, req);
    } catch (e) {
      const mine = !(e instanceof BadRequest);
      if (mine) console.log(JSON.stringify({ level: 'error', route, msg: e.message }));
      out = { code: mine ? 500 : 400, json: { error: mine ? 'something went wrong' : e.message } };
    }
    const code = out.code ?? 200;
    res.writeHead(code, { 'content-type': out.type ?? (out.json ? 'application/json' : 'text/plain') });
    res.end(out.json ? JSON.stringify(out.json) + '\n' : out.text);
    seconds.observe({ method: req.method, route, code }, Number(process.hrtime.bigint() - start) / 1e9);
  });
}
```

Look at these lines:

- **`$1, $2, $3`** in the SQL. The values travel separately from the command. So nobody can sneak a command into a value. This stops **SQL injection**, one of the oldest attacks.
- **400 or 500?** `BadRequest` means: the customer sent nonsense, answer 400. Everything else is our own fault: 500. This difference is important later. Alarms look only at 500.
- **The customer never sees the real error**, only "something went wrong". The real reason goes into the log, as JSON.
- **`seconds.observe(...)`** measures every request.

### Start and stop

```js file=src/main.mjs
import { createApp } from './app.mjs';
import { db } from './db.mjs';

const app = createApp(db);
app.listen(8080, () => console.log(JSON.stringify({ level: 'info', msg: 'ready' })));

process.on('SIGTERM', () => {
  // Answer what is still coming in, but tell each client: this was the last time
  app.prependListener('request', (req, res) => res.setHeader('connection', 'close'));
  app.close(async () => { await db.end(); process.exit(0); });
  app.closeIdleConnections();
  setTimeout(() => process.exit(1), 20_000).unref();
});
```

`SIGTERM` is the message "please stop". Kubernetes sends it at every new version. The app then takes no new requests, finishes the open ones, closes the database, and goes. Without these lines, customers get errors at each release.

### Database changes

```sql file=migrations/001-start.sql
CREATE TABLE books (
  id    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text    NOT NULL,
  cents integer NOT NULL CHECK (cents > 0)
);
CREATE TABLE orders (
  id      integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  book_id integer NOT NULL REFERENCES books (id),
  count   integer NOT NULL,
  cents   integer NOT NULL,
  at      timestamptz NOT NULL DEFAULT now()
);
INSERT INTO books (title, cents) VALUES
  ('DevOps for Beginners', 2900), ('The Quiet Server', 1500), ('Cooking With Containers', 3900);
```

```js file=src/migrate.mjs
import { readdir, readFile } from 'node:fs/promises';
import { db } from './db.mjs';

const c = await db.connect();
try {
  await c.query('SELECT pg_advisory_lock(42)');          // only one migration at a time
  await c.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, at timestamptz DEFAULT now())');
  const done = new Set((await c.query('SELECT name FROM migrations')).rows.map((r) => r.name));
  for (const name of (await readdir('migrations')).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(name)) continue;
    await c.query('BEGIN');
    await c.query(await readFile(`migrations/${name}`, 'utf8'));
    await c.query('INSERT INTO migrations (name) VALUES ($1)', [name]);
    await c.query('COMMIT');
    console.log(`done: ${name}`);
  }
  console.log('database is up to date');
} finally {
  c.release(true);
  await db.end();
}
```

A **migration** is a file with one change to the database. The table `migrations` remembers which files were already used. You can start this program ten times, and nothing happens twice.

`pg_advisory_lock` is a lock inside the database. If two copies start at the same moment, the second one waits.

### The package file

```json file=package.json
{
  "name": "bookshop",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "start": "node src/main.mjs",
    "migrate": "node src/migrate.mjs",
    "test": "node --test 'test/*.test.mjs'"
  },
  "dependencies": {
    "pg": "^8.16.0",
    "prom-client": "^15.1.0"
  }
}
```

```text file=.gitignore
node_modules
```

## Start it on your computer

A real database is one file away:

```yaml file=compose.yaml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: test
    ports: ["127.0.0.1:5432:5432"]
```

```bash
npm install
docker compose up -d --wait
export DATABASE_URL=postgres://postgres:test@localhost:5432/postgres
npm run migrate
npm start
```

```output
{"level":"info","msg":"ready"}
```

In a second window:

```bash
curl localhost:8080/books
curl -d '{"bookId":1,"count":2,"coupon":"BOOK10"}' localhost:8080/orders
```

```output
[{"id":1,"title":"DevOps for Beginners","cents":2900}, ...]
{"id":1,"cents":5220}
```

Two books cost $58.00. Minus 10% is $52.20. That is more than $50, so shipping is free.

> [!tip] Port 5432 is already used?
> Then another PostgreSQL runs on your computer. Change the first number: `"127.0.0.1:5433:5432"`, and use 5433 in `DATABASE_URL`.

## The tests

```mermaid
flowchart LR
    A["price.test.mjs<br/>only the calculation<br/>milliseconds"]:::ok --> B["api.test.mjs<br/>real app + real database<br/>1 second"]:::ok --> C["Chapter 4: the alarm<br/>real users"]
```

```js file=test/price.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { total } from '../src/price.mjs';

test('small orders pay for shipping', () => assert.equal(total(1500, 1), 1990));
test('shipping is free from exactly 50 dollars', () => assert.equal(total(5000, 1), 5000));
test('the coupon can bring shipping back', () => assert.equal(total(5000, 1, 'BOOK10'), 4990));
test('refuses strange counts', () => {
  for (const count of [0, -1, 1.5, '2', undefined]) assert.throws(() => total(1500, count), /count/);
});
```

The second test is the most important one. "Free from $50": is **exactly** $50 free? Mistakes live at such borders.

```js file=test/api.test.mjs
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';
import { db } from '../src/db.mjs';

let url;
const app = createApp(db);
before(async () => {
  await new Promise((ok) => app.listen(0, ok));
  url = `http://localhost:${app.address().port}`;
});
after(async () => { app.close(); await db.end(); });

const order = (body) => fetch(`${url}/orders`, { method: 'POST', body: JSON.stringify(body) });

test('lists the books', async () => {
  const books = await (await fetch(`${url}/books`)).json();
  assert.equal(books[0].title, 'DevOps for Beginners');
});

test('an order is really in the database', async () => {
  const res = await order({ bookId: 1, count: 2 });
  assert.equal(res.status, 201);
  const { id, cents } = await res.json();
  assert.equal(cents, 5800);
  const { rows } = await db.query('SELECT count, cents FROM orders WHERE id = $1', [id]);
  assert.deepEqual(rows, [{ count: 2, cents: 5800 }]);
});

test('bad input gives 400 and not 500', async () => {
  assert.equal((await order({ bookId: 999, count: 1 })).status, 400);
  assert.equal((await order({ bookId: 1, count: 0 })).status, 400);
  assert.equal((await order({ bookId: "1'; DROP TABLE books;--", count: 1 })).status, 400);
  assert.equal((await fetch(`${url}/orders`, { method: 'POST', body: 'hello' })).status, 400);
});

test('unknown pages give 404', async () => assert.equal((await fetch(`${url}/admin`)).status, 404));
```

These tests start the **real app** and use a **real PostgreSQL**. No fake database. One test even sends an attack: `1'; DROP TABLE books;--`. The answer is 400, and the table is still there.

```bash
npm test
```

```output
# tests 8
# pass 8
# fail 0
```

## Put it in an image

```docker file=Dockerfile
FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-slim
ARG VERSION=local
ENV NODE_ENV=production VERSION=$VERSION
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY migrations ./migrations
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
USER node
EXPOSE 8080
CMD ["node", "src/main.mjs"]
```

```text file=.dockerignore
node_modules
.git
test
```

| Line | Why |
|---|---|
| Two `FROM` lines | The first one gets the packages. The second one takes only the result. |
| `COPY package*.json` before `COPY src` | You change code often, packages rarely. Docker then takes the packages from its memory. |
| `npm ci` | Installs exactly what the lock file says. Same result today and in a year. |
| `ARG VERSION` | The pipeline puts the number in. |
| `rm -rf ... npm` | The finished app does not need npm. What is not there has no security holes. |
| `USER node` | The app is not root. |

```bash
docker build --build-arg VERSION=hand -t bookshop:hand .
docker run --rm --network host -e DATABASE_URL bookshop:hand
curl localhost:8080
```

```output
Welcome to the bookshop (hand)
```

> [!note] Mac and Windows
> `--network host` works in Docker Desktop only if you switch it on in the settings (Resources > Network). Or use `-p 8080:8080` and write `host.docker.internal` in place of `localhost` in `DATABASE_URL`.

## Save it in Git

```bash
git init -b main
git add .
git status
git commit -m "The bookshop"
```

Look at `git status` before the commit. `node_modules` must not be in the list, but `package-lock.json` must be.

> [!cost] Price so far: $0
> Everything runs on your computer. When you finish for today: `docker compose stop`. The orders stay. With `docker compose down -v` they are gone.

> [!exercise] Try it yourself
> 1. Stop the database with `docker compose stop db`. What do `/health` and `/ready` say now? Why are there two?
> 2. A customer orders 1 copy of "Cooking With Containers" (3900) with the coupon. Calculate the price first, then ask the app.
> 3. Change `>= 5000` into `> 5000` and run the tests. Which one gets red?
>
> **Answers:** 1. `/health` says `ok`, and `/ready` gives 500. The app is alive, so a restart does not help. But it should get no customers at the moment. 2. 3900 − 390 + 490 = 4000. 3. "shipping is free from exactly 50 dollars".

## Summary

- One small app, but ready for production: settings from outside, health checks, metrics, clean stop, no root.
- Money is in cents. SQL values go through `$1`.
- 400 is the customer's mistake, 500 is ours. Alarms look at 500.
- Database changes are numbered files, and a program uses each one exactly once.
- The tests use a real database.

```quiz
Q: Why does the app have both /health and /ready?
A: /health asks "is the program alive?" If not, Kubernetes starts it again. /ready asks "can it work now?" If the database is away, a restart does not help, but the app should get no customers.
Q: Why does the test use exactly 5000 cents?
A: Because mistakes happen at borders. "More than 50" and "50 or more" differ only for exactly 50 dollars.
Q: What happens if you start the migration program twice?
A: Nothing the second time. The table migrations remembers which files are done, and the lock lets only one program work at a time.
```
