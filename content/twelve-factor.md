# Build Apps That Are Easy to Run

Some apps are easy to run: you can copy them, move them and update them at any time. Others need one special person who knows all the tricks. The difference is not the language. It is a few **habits**.

In 2011, people from Heroku looked at thousands of apps and wrote the habits down as **The Twelve-Factor App**. Containers, Kubernetes and every modern cloud are built around these ideas.

## The twelve habits

| | Habit | In simple words | If you ignore it |
|---|---|---|---|
| 1 | **One codebase** | One app, one Git repository, many deploys | Nobody knows which version is online |
| 2 | **Dependencies** | A file lists every library, with versions | "It works on my computer" |
| 3 | **Config** | Settings come from outside, not from the code | A new build for every environment |
| 4 | **Backing services** | A database is only an address in the settings | You cannot move or replace it |
| 5 | **Build, release, run** | Three separate steps | Somebody repairs code on the server |
| 6 | **Processes** | The app keeps nothing in its own memory or disk | You cannot add a second copy |
| 7 | **Port binding** | The app opens a port by itself | It needs a special web server |
| 8 | **Concurrency** | Need more power? Start more copies | One huge, expensive server |
| 9 | **Disposability** | Start fast, stop cleanly | Lost requests at every update |
| 10 | **Same everywhere** | Test and production are alike | Surprises in production |
| 11 | **Logs** | Write lines to the screen, not to files | Full disks, and lost logs |
| 12 | **Admin tasks** | One-time jobs run with the same code | A strange script changes real data |

```arch
title: An app that is easy to run
size: 6.4x3.7
group: "Any server, any cloud" 1.7,0 2.9x3.6 cloud
node: git "One repository|code + list" 0.1,1.3 git:orange
node: a "Copy 1|remembers nothing" 1.9,0.3 container:blue
node: b "Copy 2|the same package" 1.9,2.2 container:blue
node: s "Settings|from outside" 3.4,0.3 lock
node: l "Logs|lines to the screen" 3.4,2.2 r_logs
node: db "Database|only an address" 5.2,0.3 db:purple
node: q "Files, sessions|outside of the app" 5.2,2.2 bucket:green
edge: git > a rl
edge: git > b rl
edge: s > a
edge: s > db
edge: b > l
edge: a > b dashed
step: git > a | One repository, one package. The same package goes everywhere.
step: s > a | Test and production get different **settings**, not different code.
step: s > db | The database is only an address in the settings. You can replace it.
step: a > b | Copy 1 dies? Copy 2 takes over, because nothing important was **inside** of copy 1.
step: q | Uploads and logins live outside of the app too, so every copy sees them.
step: b > l | The app only writes lines. Somebody else collects them.
```

Most of them are easy. Four of them cause most of the real trouble. Let us look at these.

## Config: one package for all places

Bad, because production is written into the code:

```javascript
const db = connect('postgres://admin:secret@db-prod.example.com/shop');
```

Good:

```javascript
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is missing');
  process.exit(1);
}
const db = connect(url);
```

> [!tip] Fail early
> Check all settings at the start, and stop with a clear message. It is much better than an app that starts and breaks two hours later at the first order.

A simple test: could you publish your code today without showing a password? If not, your settings are in the wrong place.

## Processes: nothing important inside

Your app will be stopped. Because of an update, a broken server, or because it is night and you need fewer copies. What do you lose?

| Kept inside the app | Better place |
|---|---|
| Uploaded files on the disk | Object storage, such as S3 |
| Login sessions in memory | Redis, or a signed cookie |
| A counter in a variable | The database or Redis |
| A job that runs for 10 minutes | A queue with a worker |

## Disposability: stop cleanly

When a platform wants to stop your app, it first sends a polite signal, **SIGTERM**: "Please finish." After some seconds (30 in Kubernetes and Amazon ECS, 10 in Docker) comes **SIGKILL**: the end, at once.

Many apps ignore the first signal. Then every update cuts some users off in the middle of a request. This is how to do it right:

```javascript file=server.mjs
import { createServer } from 'node:http';

const server = createServer((req, res) => {
  setTimeout(() => res.end('finished\n'), 2000);   // slow work: 2 seconds
});
server.listen(3000, () => console.log('ready'));

process.on('SIGTERM', () => {
  console.log('SIGTERM: no new requests, finish the open ones');
  server.close(() => {
    console.log('all done, good bye');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 25000).unref();   // never wait forever
});
```

Test it. A user asks for the slow page, and in the middle of it you stop the app:

```bash
node server.mjs &
sleep 1
curl localhost:3000 &
sleep 1
kill -TERM %1
wait
```

```output
ready
SIGTERM: no new requests, finish the open ones
finished
all done, good bye
```

The user still gets the answer. Now delete the `process.on` part and try again: `curl` reports `Empty reply from server`.

> [!mistake] The signal never arrives
> In a Dockerfile, write `CMD ["node", "server.mjs"]` with brackets. If you write `CMD npm start`, the shell or `npm` gets the signal, and your app may never hear it.

## Logs: just write lines

The app should not care where logs go. It writes each event as one line to the screen (**standard output**). The platform collects the lines: Docker, Kubernetes, CloudWatch or Loki.

The best form is JSON, one object in each line, because machines can search it:

```json
{"time":"2026-12-22T09:14:02Z","level":"error","msg":"payment failed","order":"A-1042","ms":812}
```

> [!warning] Never log these
> Passwords, tokens, card numbers and complete personal data. Logs are copied to many places, and many people read them.

## Three habits that came later

The list is from 2011. Today, most teams add three more:

1. **Health checks.** The app has an address such as `/health` that says "I am fine". Load balancers and Kubernetes ask it every few seconds.
2. **Telemetry.** The app shows numbers and traces, not only logs. See [Observability](#/ch/observability).
3. **Security from the start.** No root user in the container, few permissions, and libraries that are up to date.

## Check your app in ten minutes

- [ ] Can a new colleague start it with **two commands**?
- [ ] Can you run **two copies** at the same time?
- [ ] Can you **delete** one copy at noon, and no user notices?
- [ ] Is the package in test **exactly** the one in production?
- [ ] Do you know, without a search, **where the logs are**?
- [ ] Could you change the database password **without a new build**?

Six times yes: every platform in this book can run your app.

> [!exercise] Repair one thing
> Take an old project of yours and answer the six questions. Choose the first "no" and repair only this one.
>
> **The usual first "no":** Passwords or addresses are in the code. Move them into environment variables, change the old password, and add the file `.env` to `.gitignore`. This takes one evening, and it makes every later step easier.

## Summary

- Good apps get settings from outside, keep nothing inside, and start and stop quickly.
- Finish open requests when SIGTERM arrives.
- Write logs as lines to the screen, best as JSON.
- Add health checks, telemetry and security.

```quiz
Q: What is the difference between SIGTERM and SIGKILL?
A: SIGTERM asks the app to finish, and the app can react. SIGKILL ends it at once.
Q: Your app saves uploads in the folder ./uploads. What breaks with three copies?
A: Each copy has its own folder, so a file is only found on one of three. Use object storage.
Q: Why should the app not write its own log files?
A: The disk can fill up, and the files disappear together with the container. The platform should collect the output.
```
