# Build Your Own CI/CD From Zero

Many people copy a pipeline file from the internet, and it works, but they do not know why. So let us build a small CI/CD system **ourselves**: with one script and Git, on your own computer, for free. After that, every tool in the world will look familiar.

You need Git, Docker and Node.js. The commands are for Linux, or Windows with WSL. On a Mac, write `sed -i ''` in place of `sed -i`.

## What every pipeline does

```arch
title: Seven stations between your keyboard and the user
size: 6.2x2.9
node: a "Trigger|a push" 0.1,0.1 git:orange
node: b "Runner|a clean machine" 1.7,0.1 server:blue
node: c "Test|is it right?" 3.3,0.1 check:green
node: d "Build|one package" 4.9,0.1 package:purple
node: e "Store|with a version" 4.9,1.6 bucket:teal
node: f "Deploy|to the server" 3.3,1.6 cloud:blue
node: g "Check|is it alive?" 1.7,1.6 search:pink
node: h "Go back|if not" 0.1,1.6 cross:red
edge: a > b
edge: b > c
edge: c > d
edge: d > e
edge: e > f
edge: f > g
edge: g > h dashed
step: a > b | A **trigger** starts everything. Usually it is a push or a pull request.
step: b > c | A **runner** takes the job. It is a clean computer, so nothing depends on your laptop.
step: c > d | **Tests** run first. Red means: stop here.
step: d > e | One **artifact** is built. It is never built again.
step: e > f | It gets a **version** and is stored. Every environment uses this same package.
step: f > g | The **deploy** starts the new version.
step: g > h | A **check** asks if it is alive. If not, the old version comes back.
```

We will build all seven.

## Step 0: a small app

```bash
mkdir hello && cd hello && git init -b main
mkdir src test
```

```javascript file=src/server.mjs
import { createServer } from 'node:http';
import { greet } from './greet.mjs';

createServer((req, res) => {
  if (req.url === '/health') return res.end('ok\n');
  res.end(greet('world') + ` (version ${process.env.VERSION ?? 'local'})\n`);
}).listen(3000, () => console.log('ready'));

process.on('SIGTERM', () => process.exit(0));
```

```javascript file=src/greet.mjs
export const greet = (name) => `Hello, ${name}!`;
```

```javascript file=test/greet.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { greet } from '../src/greet.mjs';

test('greets by name', () => assert.equal(greet('Ada'), 'Hello, Ada!'));
```

```dockerfile file=Dockerfile
FROM node:24-alpine
ARG VERSION=local
ENV VERSION=$VERSION
WORKDIR /app
COPY src ./src
USER node
CMD ["node", "src/server.mjs"]
```

## Step 1: put the work into one script

Today you type five commands, and on Friday evening you forget one. So the first step to CI/CD is always the same: **one script does it all.**

```bash file=ci.sh
#!/usr/bin/env bash
set -euo pipefail                     # stop at the first error

version=${VERSION:-$(git rev-parse --short HEAD)}
image="hello:$version"

echo "== 1. test"
node --test --test-reporter=dot

echo "== 2. build $image"
docker build -q --build-arg VERSION="$version" -t "$image" .

echo "== 3. try the image before users see it"
id=$(docker run -d -p 127.0.0.1::3000 "$image")
trap 'docker rm -f "$id" >/dev/null' EXIT
curl -fs --retry 10 --retry-delay 1 --retry-all-errors "http://$(docker port "$id" 3000)/health"

echo "== 4. deploy"
./deploy.sh "$image"
```

And the deploy, with a way back:

```bash file=deploy.sh
#!/usr/bin/env bash
set -euo pipefail
new=$1
old=$(docker inspect --format '{{.Config.Image}}' hello 2>/dev/null || true)

start() {
  docker rm -f hello >/dev/null 2>&1 || true
  docker run -d --name hello --restart unless-stopped -p 8080:3000 "$1" >/dev/null
  curl -fs --retry 10 --retry-delay 1 --retry-all-errors http://localhost:8080/health >/dev/null
}

if start "$new"; then
  echo "online: $new"
elif [ -n "$old" ]; then
  echo "BROKEN: going back to $old"
  start "$old"
  exit 1
else
  echo "BROKEN, and there is no old version"
  exit 1
fi
```

```bash
chmod +x ci.sh deploy.sh
git add . && git commit -m "first version"
./ci.sh
curl localhost:8080
```

```output
== 1. test
.
== 2. build hello:3f1c2ab
sha256:9f0e...
== 3. try the image before users see it
ok
== 4. deploy
online: hello:3f1c2ab
Hello, world! (version 3f1c2ab)
```

This is already worth more than what many small companies have. The version is the **Git commit**, so you can always say exactly which code is online.

## Step 2: let Git start it

Until now, **you** must remember to start the script. Now Git does it.

Git can run a program when somebody pushes. It is called a **hook**. We make a second repository that plays the server:

```bash
git init --bare ../hello-server.git
```

```bash file=../hello-server.git/hooks/post-receive
#!/usr/bin/env bash
set -euo pipefail
while read -r _ commit branch; do
  if [ "$branch" != "refs/heads/main" ]; then echo "skip $branch"; continue; fi
  clean=$(mktemp -d)                              # the clean machine
  git archive "$commit" | tar -x -C "$clean"      # only what is in Git
  (cd "$clean" && VERSION=${commit:0:7} ./ci.sh)
  rm -rf "$clean"
done
```

```bash
chmod +x ../hello-server.git/hooks/post-receive
git remote add server ../hello-server.git
sed -i 's/Hello,/Good morning,/' src/greet.mjs test/greet.test.mjs
git commit -am "friendlier text"
git push server main
curl localhost:8080
```

```output
remote: == 1. test
remote: .
remote: == 2. build hello:8d2e7f0
remote: sha256:51c7...
remote: == 3. try the image before users see it
remote: ok
remote: == 4. deploy
remote: online: hello:8d2e7f0
Good morning, world! (version 8d2e7f0)
```

You pushed, and it is online. **You just built a CI/CD system.** For a hobby project on one server, you could really use it like this.

> [!note] Why the clean folder?
> The hook takes the files from **Git**, and not from your folder. If you forgot to commit a file, the build fails here, and not in production. Every real CI service works like this.

## Step 3: break it on purpose

A pipeline that was never red is not tested. First a wrong function:

```bash
sed -i 's/Good morning,/Goood morning,/' src/greet.mjs
git commit -am "a typing mistake" && git push server main
curl localhost:8080
```

The test fails, step 2 never starts, and the old version is still online. Now a mistake that no unit test can see: the app starts on the wrong port.

```bash
git revert --no-edit HEAD
sed -i 's/listen(3000/listen(3001/' src/server.mjs
git commit -am "wrong port" && git push server main
curl localhost:8080
```

Now step 3 stops it, because the finished image does not answer. This is why you should test the **package**, and not only the code.

Repair it, so that you can go on:

```bash
git revert --no-edit HEAD && git push server main
```

## Step 4: what is missing?

Our system has weak points. Each one is a reason why people use a real CI service:

| Problem of our system | What a real service gives you |
|---|---|
| The runner is the server itself | A fresh machine for each run |
| You only see text in your terminal | A page with history, logs and times |
| Bad code is already in `main` when we test it | Checks on the **pull request**, before the merge |
| Everybody who can push can deploy | Roles, environments and approvals |
| Passwords would lie on the server | A secret store, or OIDC with no password at all |
| One job after the other | Many jobs in parallel, and caches |
| If the disk dies, all is gone | It is stored for you |

But look at what stays the same: **your scripts**. Keep the real work in scripts or a `Makefile`, and let the CI file only call them. Then you can test everything on your laptop, and you can change the CI service in one day.

## Step 5: the same on GitHub

```yaml file=.github/workflows/ci.yaml
name: ci
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
      - run: node --test
      - run: docker build --build-arg VERSION="${GITHUB_SHA::7}" -t hello .
```

Push this file to GitHub, and open the tab **Actions**. Then comes the part that most people forget: **a red test must stop the merge.** By default, it does not!

```screen
cloud: github
path: hello > Settings > Rules > New ruleset
title: Protect the main branch, so that nobody can go around the tests
menu: General | Actions | *Rules | Environments | Secrets
panel: Ruleset
input: Name = protect main
select: Enforcement status {1} = Active
select: Target branches {2} = Include default branch
panel: Branch rules
check: *Require a pull request before merging {3}
input: Required approvals {4} = 1
check: *Require status checks to pass {5}
info: Status check = test
check: *Block force pushes {6}
buttons: !Create {7}
---
1. [!] **Enforcement status.** A new ruleset starts as **Disabled**. Set it to **Active**, or it does nothing.
2. **Target branches.** The rules are for `main`.
3. [+] **Pull request.** Nobody can push directly to `main`. Each change can be read and tested first.
4. **Approvals.** How many other people must say yes. Alone? Choose 0, but keep the pull request.
5. [+] **Status checks.** Type the name of the **job**, here `test`. Now the merge button stays grey until the test is green.
6. **Block force pushes.** Nobody can rewrite the history.
7. **Create.** On a private repository, rulesets need a paid plan. On a public one, they are free.
```

From here, continue with:

- [GitHub Actions, Step by Step](#/ch/github-actions) for the details
- [The Same Pipeline on Every Platform](#/ch/cicd-platforms) if your team uses something else
- [Deploy to Every Cloud From CI](#/ch/cicd-deploy) for the last station

## How good is your pipeline?

| Level | You have |
|---|---|
| 0 | Somebody copies files by hand |
| 1 | One script does everything |
| 2 | Tests run on each pull request, and red stops the merge |
| 3 | A merge deploys to a **test** environment automatically |
| 4 | Production needs one click, or none, and a check with a way back |
| 5 | New versions go to a few users first, and numbers decide if they continue |

Go up one level at a time. From 0 to 2 takes one day, and gives you the most.

## Ten rules that always help

1. Build once, deploy the same package everywhere.
2. The version is the Git commit. Never use only `latest`.
3. Quick checks first, slow checks later.
4. The pipeline answers in less than ten minutes.
5. No long-term cloud keys. Use OIDC.
6. Every job has a time limit.
7. Only one deploy to production at a time.
8. The way back is tested, and takes less than five minutes.
9. A red `main` branch is repaired first, before all other work.
10. The pipeline file is code: pull request, review, history.

## Clean up

```bash
docker rm -f hello
docker images --filter reference='hello' -q | sort -u | xargs -r docker rmi -f
cd .. && rm -rf hello hello-server.git
```

> [!exercise] Try it yourself
> 1. Your pipeline now has the levels 0 to 5 from above. On which level is your last project from work or school?
> 2. Write a test that is wrong on purpose, and push it. At which step does the pipeline stop, and what do your users see?
> 3. The build works, but the app dies after the start, because a setting is missing. Which step of the script finds it?
>
> **Answers:** 1. Most projects are on level 0 or 1. The step to 2 is one day of work. 2. It stops at the test. Users see nothing: the old version is still running. 3. The step that starts the finished image and asks `/health`.

## Summary

- Every pipeline has the same stations: trigger, runner, test, build, store, deploy, check, and a way back.
- Start with one script. Then let Git start it. Then move to a service.
- Test the finished package, not only the code.
- Protect `main`, or a red test means nothing.

```quiz
Q: Why does the hook copy the files from Git into an empty folder?
A: So that the build uses only what is really in Git, and not something that lies around on one computer.
Q: The unit tests are green, but the app listens on the wrong port. Which step finds it?
A: Step 3, which starts the finished image and asks for /health.
Q: Your tests are red, but a colleague merged anyway. What is missing?
A: A ruleset or branch protection that requires the status check before the merge.
```
