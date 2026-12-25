# What Is an App Made Of?

You cannot run something well if you do not know its parts. This chapter opens a normal web app and shows you each part. Developers know many of them. DevOps engineers must know **all** of them, because each part can break in its own way.

## The parts

```arch
title: The parts of a normal web app
size: 6.2x3.7
node: u "User" 0,1.2 user
node: fe "Frontend|in the browser" 1.4,1.2 browser:blue
node: be "Backend|your code" 2.9,1.2 code:orange
node: ca "Cache|fast copies" 4.8,0 cpu:red
node: db "Database|the truth" 4.8,1.2 db:purple
node: st "File storage|photos, PDFs" 4.8,2.4 bucket:green
node: q "Queue|work for later" 2.9,2.4 queue:pink
node: w "Worker|slow jobs" 1.4,2.4 gear:teal
node: x "Other services|payment, email" 2.9,0 globe:k8s
edge: u > fe
edge: fe > be "API"
edge: be > ca rl
edge: be > db
edge: be > st rl
edge: be > q
edge: q > w
edge: be > x
step: u > fe | The **frontend** is what you see: buttons, text and forms. It is HTML, CSS and JavaScript, and it runs in the browser of the user.
step: fe > be | The frontend asks the **backend** for data. The list of allowed questions is the **API**.
step: be > db | The **database** keeps the data that must never be lost: users, orders, prices.
step: be > ca | The **cache** keeps copies of popular answers in memory. If it is empty, the app is slow but still right.
step: be > st | Big files go to **file storage**, not to the database.
step: be > q | Slow work goes to a **queue**. The user gets an answer now, and the work happens later.
step: q > w | A **worker** takes the jobs, for example "make this photo smaller".
step: be > x | Some work is done by **other companies**: payment, email, maps, login.
```

A small app has only three parts: frontend, backend and database. Add the others when you need them, not before.

| Part | Common tools | If it is down |
|---|---|---|
| Frontend | React, Vue, Angular, plain HTML | Nobody sees anything |
| Backend | Node.js, Python, Java, Go, PHP, C# | The page opens, but shows an error |
| Database | PostgreSQL, MySQL, MongoDB | Almost nothing works |
| Cache | Redis, Valkey | Slow, or too much work for the database |
| File storage | S3, Azure Blob, Cloud Storage | Images are missing |
| Queue | SQS, RabbitMQ, Kafka | Emails and jobs come late |

## How code becomes a running program

Code is only text. This is the way to a running app:

```arch
title: From your text to a running program
size: 6.4x3.6
node: a "Source code|your text files" 0.6,0.3 code:blue
node: b "Dependencies|code from others" 2.7,0.3 package:teal
node: c "Build|make one package" 4.8,0.3 gear:orange
node: d "Artifact|the package" 4.8,2.2 box:purple
node: e "Settings|for this place" 2.7,2.2 lock
node: f "Process|a running program" 0.6,2.2 terminal:green
edge: a > b
edge: b > c
edge: c > d
edge: d > e
edge: e > f
step: a > b | You write text. Your code uses code from other people.
step: b > c | The build puts all of it together.
step: c > d | The result is **one** finished package.
step: d > e | On each computer you add the settings: which database, which password.
step: e > f | Now it runs, and it waits for requests.
```

- **Dependencies** are libraries that other people wrote. A file lists them: `package.json`, `requirements.txt`, `pom.xml` or `go.mod`. A **lock file** saves the exact versions, so that everybody gets the same.
- **Build** changes your code into something that a computer runs well. TypeScript becomes JavaScript, and Go becomes one program file.
- An **artifact** is the result of a build: a folder, a `.jar` file or a container image. Build it **once**, then use the same one everywhere.
- A **process** is a program that is running. A web app is a process that waits for requests on a **port**.

### See it yourself

Save this file. It needs only Node.js ([how to install it](#/ch/your-computer)), no libraries:

```javascript file=server.mjs
import { createServer } from 'node:http';

const port = process.env.PORT ?? 3000;
const name = process.env.SHOP_NAME ?? 'no name';

createServer((req, res) => {
  console.log(new Date().toISOString(), req.method, req.url);
  if (req.url === '/health') return res.end('ok\n');
  res.end(`Welcome to ${name}\n`);
}).listen(port, () => console.log(`listening on port ${port}`));
```

Start it two times, with different settings. The `&` starts a program in the background:

```bash
PORT=3001 SHOP_NAME="Test shop" node server.mjs &
PORT=3002 SHOP_NAME="Real shop" node server.mjs &
sleep 1
curl localhost:3001
curl localhost:3002
kill %1 %2
```

```output
listening on port 3001
listening on port 3002
2026-12-22T09:12:40.120Z GET /
Welcome to Test shop
2026-12-22T09:12:40.131Z GET /
Welcome to Real shop
```

One code, two processes, two behaviors. This is one of the most important ideas in DevOps: **the code stays the same, and the settings change.**

## Environments: practice first

An **environment** is one complete copy of the app, with its own settings and its own data.

| Environment | Who uses it | Data |
|---|---|---|
| **Local** | One developer, on the laptop | Invented |
| **Test** or **dev** | The team, and automatic tests | Invented |
| **Staging** | The team, for a last look | Similar to real |
| **Production** or **prod** | Real users | Real |

A change moves from left to right. If staging is very different from production, your last look tells you nothing. So build both with the same code and the same tools.

> [!mistake] Test and production share a database
> Then one wrong test deletes real orders. Give each environment its own database, its own passwords and, in the cloud, its own account.

## Settings and secrets

**Settings** are values that change between environments: a database address, a log level, a feature that is on or off. The normal way is **environment variables**, as with `PORT` above.

**Secrets** are settings that must stay hidden: passwords, API keys, tokens.

- Never write a secret in the code, and never put it in Git. Robots search GitHub for keys all day.
- On your laptop, use a file `.env`, and write `.env` into `.gitignore`.
- In the cloud, use a secret store. See [Secrets and Encryption](#/ch/kms-secrets).

## Stateless and stateful

A part is **stateless** if it remembers nothing between two requests. You can delete it, and a new one does the same job. A part is **stateful** if it keeps data that matters.

| Stateless | Stateful |
|---|---|
| Backend, worker, frontend | Database, file storage, queue |
| Easy to copy, replace and update | Needs backups and care |

So the rule is: **make as many parts stateless as possible, and put the state in a few safe places.** A login that lives in the memory of one server is a classic mistake. With two servers, the user is logged out on every second click.

## One big app or many small ones?

A **monolith** is one app with all functions. **Microservices** are many small apps that talk over the network.

| | Monolith | Microservices |
|---|---|---|
| Start | Fast | Slow, a lot to set up |
| Deploy | Everything together | Each part alone |
| Find an error | One log | Many logs, over the network |
| Good for | Small teams, new products | Many teams that wait for each other |

> [!key] Start with one app
> Keep it well ordered inside, with clear modules. Split it when **teams** block each other, not because a famous company does it.

> [!exercise] Draw your own app
> Take an app that you use or build. Draw its parts on paper. Write next to each one: stateless or stateful? What does the user see if it stops? This drawing is the first thing that a good DevOps engineer asks for in a new job.
>
> **Example, a food delivery app:** The website and the API are stateless: if one copy stops, another one works on. The database is stateful: if it stops, nobody can order, and if it is lost, the company has a big problem. The photos are stateful too, but the shop still works without them. The queue for emails: orders work, the emails come later. So the database needs the best backup, and the API needs a second copy.

## Summary

- A web app is a frontend, a backend and a database. Cache, storage, queue and worker come later.
- Build one artifact, and run it everywhere with different settings.
- Test, staging and production are separate copies with separate data.
- Keep the state in a few safe places, and everything else stateless.

```quiz
Q: Why should you not build the app again for production?
A: A second build can contain other library versions. Then you run something that nobody tested.
Q: Users are logged out all the time since you added a second server. Why?
A: The login is kept in the memory of one server. Put it into a cache or a database that both servers use.
Q: Where does the database password belong?
A: In a secret store or an environment variable. Never in the code or in Git.
```
