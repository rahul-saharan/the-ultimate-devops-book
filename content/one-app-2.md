# One App 2: The Pipeline

The app works on your computer. Now a machine must do the boring work: test every change, build an image, look for security holes, and save the image with a number.

From today, **nobody builds by hand**. What did not go through the pipeline does not go online.

## What will happen at every push

```arch
title: Two ways through the pipeline
size: 6.4x3.4
node: pr "Pull request|a question" 0.25,0.2 git:orange
node: main "Push to main|the decision" 0.25,2 git:green
node: test "Test|real database" 2.05,1.1 play
node: stop "Red: stop|nothing is saved" 2.05,2.45 bell:red
node: build "Build|one image" 3.55,1.1 container
node: scan "Scan|security holes" 5.05,0.2 search
node: reg "Registry|v7" 5.05,2 box:green
edge: pr > test
edge: main > test
edge: test > stop "" bad
edge: test > build "main only"
edge: build > scan
edge: scan > reg "" ok
step: pr > test | **A pull request is a question**: may this go in? The pipeline only tests.
step: main > test | **A push to main is a decision.** The pipeline tests again, and goes on.
step: test > stop | **One red test**, and everything ends here. No image exists.
step: test > build | **One image** is built. This same image later runs in test and in production.
step: scan > reg | **No bad holes?** Then the image gets its number and is saved.
```

## Step 1: Put the code on GitHub

With the [GitHub command line](https://cli.github.com):

```bash
gh auth login
gh repo create bookshop --public --source . --push
```

> [!note] Public or private?
> A public repository gets the pipeline for free without a limit. A private one has 2,000 free minutes each month. In a public repository everybody can read your code, so **no passwords in the files**. The password `test` in `compose.yaml` is fine: it opens only the database on your own computer.

## Step 2: The pipeline file

```yaml file=.github/workflows/build.yml
name: build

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
    services:
      db:
        image: postgres:17
        env:
          POSTGRES_PASSWORD: test
        ports: ["5432:5432"]
        options: >-
          --health-cmd "pg_isready -h 127.0.0.1"
          --health-interval 2s
          --health-retries 20
    env:
      DATABASE_URL: postgres://postgres:test@localhost:5432/postgres
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm audit --omit=dev --audit-level=high
      - run: npm run migrate
      - run: npm test

  image:
    needs: test
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    timeout-minutes: 15
    permissions:
      contents: read
      packages: write
    env:
      IMAGE: ghcr.io/${{ github.repository }}:v${{ github.run_number }}
    steps:
      - uses: actions/checkout@v7
      - name: Build
        run: docker build --build-arg VERSION=v${{ github.run_number }} -t "$IMAGE" .
      - name: Does it start?
        run: docker run --rm "$IMAGE" node --check src/main.mjs
      - name: Look for known security holes
        run: |
          docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
            aquasec/trivy:0.77.0 image --severity HIGH,CRITICAL \
            --ignore-unfixed --exit-code 1 "$IMAGE"
      - uses: docker/login-action@v4
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - name: Save the image
        run: docker push "$IMAGE"
```

The parts that matter:

| Lines | Why |
|---|---|
| `permissions: contents: read` | The pipeline may only read. The job `image` gets one more right: to save packages. |
| `services: db` | GitHub starts a real PostgreSQL next to the tests, and deletes it after. |
| `npm audit --omit=dev --audit-level=high` | Do our packages have known security holes? |
| `npm run migrate` | Tests also the migrations, on an empty database. |
| `if: github.event_name == 'push'` | Pull requests never create an image. |
| `v${{ github.run_number }}` | The number of this run: v1, v2, v3 ... It never comes twice. |
| `node --check` | A quick look: does the program exist in the image, and can Node read it? |
| `--ignore-unfixed --exit-code 1` | Stop only for holes that have a repair. You cannot do anything about the others. |
| `secrets.GITHUB_TOKEN` | GitHub makes this password itself, for one run. You store nothing. |

> [!best] A number, never "latest"
> `latest` means something else every day. If you see `v7` in production, you know which code it is: look at run number 7. The numbers may have gaps, because pull requests count too. That does not matter.

Send it:

```bash
git add .github
git commit -m "Add the pipeline"
git push
gh run watch
```

## Step 3: Look at the result

```screen
cloud: github
path: my-name/bookshop › Actions › build #1
title: Add the pipeline
bar: build || Re-run all jobs {1}
table: Job | Result | Time
row: (ok) test | Passed | 41 s {2}
row: (ok) image | Passed | 1 m 12 s
h: Click on a job to read every line {3}
info: Package = ghcr.io/my-name/bookshop:v1 {4}
---
1. **Re-run all jobs.** Runs the same code again. Good if a server at GitHub had a problem. If a test is red only sometimes, do not just press this. Find out why.
2. **Green or red.** The job `image` waits for `test`. If `test` is red, it does not even start.
3. **The log.** Red? Open the job, and read from the bottom to the top. The first error is what counts.
4. **The image.** You find it on the first page of your repository, on the right side under **Packages**.
```

Is the image public? Click on the package, then **Package settings**. For our cluster in the next chapter, it must be **public**, or the cluster needs a password.

Try it on your computer:

```bash
docker run --rm ghcr.io/my-name/bookshop:v1 node --version
```

## Step 4: Close the door of main

At the moment, everybody with access can push directly to `main`. Switch that off:

```screen
cloud: github
path: my-name/bookshop › Settings › Rules › Rulesets
menu: General | *Rules | Actions | Secrets
title: New branch ruleset
bar: protect main || !Create
input: Ruleset name = protect main
select: Enforcement status = Active {1}
info: Target branches = Default branch {2}
check: *Require a pull request before merging {3}
select: Required approvals = 0 {4}
check: *Require status checks to pass {5}
info: Status checks = test
check: *Block force pushes {6}
---
1. **Active.** With "Disabled", the rule exists but does nothing. A common mistake.
2. **Default branch.** This is `main`.
3. **Pull request.** Nobody pushes directly to main, also not you.
4. **Approvals.** You work alone? Leave 0, because you cannot approve your own request. In a team, take 1.
5. **Status checks.** Type `test` and choose it. Now the green button works only if the tests are green.
6. **Block force pushes.** Nobody can delete the history.
```

## Step 5: The first change, the right way

The boss wants to see how much we sold. We add a page `/sales`. First a **branch**:

```bash
git switch -c sales-page
```

In `src/app.mjs`, add this before the line `'POST /orders'`:

```js
  'GET /sales': async (db) => {
    const { rows: [sum] } = await db.query('SELECT count(*)::int AS orders, coalesce(sum(cents), 0)::int AS cents FROM orders');
    return { json: sum };
  },
```

And in `test/api.test.mjs`:

```js
test('sales grow with each order', async () => {
  const sales = async () => (await fetch(`${url}/sales`)).json();
  const before = await sales();
  await order({ bookId: 2, count: 1 });
  const now = await sales();
  assert.equal(now.orders, before.orders + 1);
  assert.equal(now.cents, before.cents + 1990);
});
```

The test does not say "there are 3 orders". It says "one more than before". So it is right on every computer, no matter what is already in the database.

```bash
npm test
git commit -am "Add a sales page"
git push -u origin sales-page
gh pr create --fill
gh pr checks --watch
gh pr merge --squash --delete-branch
```

After the merge, the pipeline runs again on `main`, and a new image is there.

> [!warning] A real shop would lock this page
> `/sales` shows the numbers of the company to everybody. For learning, that is fine. In real life it needs a login, or it must not be reachable from outside. See [Accounts and Login](#/ch/cognito).

## If it is red

| Message | Reason | What to do |
|---|---|---|
| `npm ci can only install ... when your package.json and package-lock.json are in sync` | You changed one file only | `npm install`, and commit both |
| `connect ECONNREFUSED 127.0.0.1:5432` | The database is not ready | Is `--health-cmd` there? Is the port the same? |
| `denied: permission_denied: write_package` | The job may not save packages | `packages: write` in the job. If the package was first made by hand: open its settings, and give the repository access |
| Trivy ends with exit code 1 | A hole with a repair exists | Build again: often the new `node:24-slim` already has it. Otherwise update the package. |
| `repository name must be lowercase` | Your GitHub name has big letters | Write the image name by hand, in small letters |

> [!cost] What does it cost?
> For a **public** repository: $0, without a limit. For a private one: about 2 minutes for each run. With 2,000 free minutes, that is 1,000 runs each month. Public images on GitHub cost nothing.
>
> Old images pile up. After some months, delete the ones that never went online: **Package settings**, or the action `actions/delete-package-versions`.

> [!exercise] Try it yourself
> 1. Make a branch and change the shipping price to 590 in `price.mjs`. Open a pull request. Which tests are red? Can you still press Merge?
> 2. Look into the log of the job `image`. How many lines say `CACHED`? Why?
>
> **Answers:** 1. "small orders pay for shipping" and "the coupon can bring shipping back" in one file, and the sales test in the other. Merge is locked. 2. None. Each run gets a fresh computer without memory. For a small app that is fine. For a big one, see `cache-from` in [GitHub Actions](#/ch/github-actions).

## Summary

- A pull request only tests. A push to `main` tests, builds, scans and saves.
- The image gets the run number. `latest` is not used.
- The same image goes everywhere. Nobody builds again for production.
- The rule on `main` makes sure that nothing goes around the tests.

```quiz
Q: Why does a pull request not create an image?
A: It is only a question. The code may still change or never be accepted. An image in the registry means: this went through everything.
Q: Why does the test not say "there are exactly 3 orders"?
A: Because it depends on what is already in the database. "One more than before" is always right.
Q: Where does the password for the registry come from?
A: GitHub creates it for each run and it dies after the run. You do not store any password.
```
