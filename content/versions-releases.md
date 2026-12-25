# Versions, Releases and Package Stores

"Which version runs in production?" In a good team, everybody can answer this in ten seconds. In a bad team, the answer is: "the new one, I think." This chapter shows how to give versions a number, how to write down what changed, how one repository can hold many projects, and where finished packages live.

## What a version number tells you

Most software uses **semantic versioning**, in short *semver*: three numbers with points.

```arch
title: Each number is a promise
size: 6.2x1.6
node: a "2 . 0 . 0|MAJOR" 0.3,0.2 cross:red
node: b "1 . 5 . 0|MINOR" 2.5,0.2 package:blue
node: c "1 . 4 . 3|PATCH" 4.8,0.2 check:green
edge: c > b "bigger"
edge: b > a "bigger"
step: c | **Patch**: a bug is repaired. Update without fear.
step: b | **Minor**: something new was added. Everything old still works.
step: a | **Major**: something old does not work any more. Read the notes before you update.
```

From `1.4.2`, the next version is:

| Change | Next version |
|---|---|
| Repair a wrong price | `1.4.3` |
| Add a search | `1.5.0` |
| Remove an address of the API | `2.0.0` |

Three more forms you will see:

- `1.5.0-beta.1` is a test version **before** 1.5.0.
- `0.7.3` begins with zero: "still young, anything can change".
- `2026.11` uses the date. Good for apps and systems that nobody imports as a library, for example Ubuntu `24.04`.

### ^ and ~ in your files

In `package.json` you find signs in front of the version:

| You write | You allow |
|---|---|
| `^1.4.2` | `1.4.2` up to, but not including, `2.0.0` |
| `~1.4.2` | `1.4.2` up to, but not including, `1.5.0` |
| `1.4.2` | Only this one |

> [!key] The lock file decides
> `^1.4.2` can give you 1.4.2 today and 1.9.0 next month. The **lock file** (`package-lock.json`, `uv.lock`) keeps the exact versions. Put it into Git, and use `npm ci` in the pipeline, not `npm install`. Then everybody builds the same.

> [!mistake] 1.10 is newer than 1.9
> These are three separate numbers, not one decimal number. If you sort versions as text, 1.10 comes before 1.9. Use `sort -V` in the terminal.

## Versions of container images

One image can have several names, the **tags**:

| Tag | Moves? | Use it for |
|---|---|---|
| `shop:1.4.2` | Should never move | People who read it |
| `shop:1.4` | Moves to the newest 1.4 | Base images that you want to update |
| `shop:latest` | Moves always | Only for trying things |
| `shop:9f3c1ab` | Never. It is the Git commit. | Your deploys |
| `shop@sha256:a556…` | **Cannot** move | When it must be exactly this one |

The last one is the **digest**, a fingerprint of the content. A tag is a label that somebody can put on another image. A digest cannot lie.

## Write commits that a machine can read

If the commit messages follow a small rule, a machine can choose the next version and write the notes. The rule is named **Conventional Commits**:

| Message | Means | Changes |
|---|---|---|
| `fix: round prices correctly` | A repaired bug | Patch |
| `feat: add a search box` | Something new | Minor |
| `feat!: remove the old API` | Breaks something old | Major |
| `docs:`, `test:`, `chore:` | Nothing for users | No release |

You can add the area in brackets: `fix(cart): round prices correctly`.

### Hands-on: find the next version

This script does in 20 lines what the big tools do. Read it once, then you understand all of them.

```bash file=next-version.sh
#!/usr/bin/env bash
# Reads the commits since the last tag and prints the next version.
set -euo pipefail

last="$(git describe --tags --abbrev=0 --match 'v*' 2>/dev/null || echo v0.0.0)"
if [[ "$last" == "v0.0.0" ]]; then range="HEAD"; else range="$last..HEAD"; fi
commits="$(git log --format='%s%n%b' "$range")"
IFS=. read -r major minor patch <<< "${last#v}"

if grep -qE '^[a-z]+(\(.+\))?!:|^BREAKING CHANGE:' <<< "$commits"; then
  major=$((major + 1)); minor=0; patch=0
elif grep -qE '^feat(\(.+\))?:' <<< "$commits"; then
  minor=$((minor + 1)); patch=0
elif grep -qE '^fix(\(.+\))?:' <<< "$commits"; then
  patch=$((patch + 1))
else
  echo "no release needed" >&2
  exit 0
fi
echo "v$major.$minor.$patch"
```

Try it in an empty practice project:

```bash
git init -b main release-test && cd release-test
git commit --allow-empty -m "feat: first version"
git tag v1.0.0

git commit --allow-empty -m "fix(cart): round prices"
bash ../next-version.sh
git commit --allow-empty -m "feat: add search"
bash ../next-version.sh
git commit --allow-empty -m "feat!: new address of the API"
bash ../next-version.sh
```

```output
v1.0.1
v1.1.0
v2.0.0
```

A **tag** in Git is a name for one commit. `git push origin v1.1.0` sends it to GitHub.

## The changelog

A **changelog** is a page for **people**: what is new, what is repaired, what must I do? A list of commits is not a changelog.

```markdown file=CHANGELOG.md
# Changelog

## 2.0.0 (2026-12-10)

### You must do something
- The address `/api/v1/orders` is gone. Use `/api/v2/orders`.

### New
- Search in the shop, also with the keyboard.

### Repaired
- Prices with three decimals are rounded correctly (#125).
```

Put the line "You must do something" at the top. It is the only part that everybody needs.

## Let a robot make the release

**release-please** from Google reads your commits and keeps **one open pull request** with the next version and the changelog. When you merge it, the release is made:

```yaml file=.github/workflows/release.yml
name: release
on:
  push:
    branches: [main]

permissions:
  contents: write
  issues: write
  pull-requests: write

jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: googleapis/release-please-action@v5
        id: release
        with:
          release-type: node
      - name: Tell us
        if: ${{ steps.release.outputs.release_created }}
        env:
          TAG: ${{ steps.release.outputs.tag_name }}
        run: echo "Released $TAG"
```

In the settings of the repository, under **Actions**, then **General**, allow GitHub Actions to create pull requests. **semantic-release** is similar, but it makes a release after every merge, without asking.

> [!note] Do you need this?
> For a **library** that others use: yes, versions and notes are very important. For a **web app** that you deploy ten times a day, the Git commit is a good enough version. Many teams write a changelog only for the changes that users see.

## Branches for releases

| Way | How it works | For |
|---|---|---|
| **Trunk-based** | Short branches, everything goes to `main`, deploy from `main` | Web apps. Most teams today. |
| **Release branches** | `main` for new work, `release/1.4` gets only repairs | Software that customers install, with several versions alive |
| **Git Flow** | `develop`, `feature`, `release`, `hotfix`, `main` | Older projects. You will meet it. Do not start with it. |

With trunk-based work, unfinished features go to `main` too, but they are switched off. See feature flags in [Deploy Strategies](#/ch/deploy-strategies).

## One repository or many?

A **monorepo** is one repository with many projects: the website, the API, the workers, the Terraform code.

| | Monorepo | Many repositories |
|---|---|---|
| A change in three parts | One pull request | Three, in the right order |
| Shared code | Just import it | Publish it as a package |
| Pipeline | Must build only what changed | Simple, one for each |
| Permissions | Everybody sees everything | Separate for each |
| Good for | One product, teams that work together | Independent teams, open source |

The danger in a monorepo is a pipeline that builds all 20 projects for each small text change. Build only the parts that changed:

```yaml
on:
  pull_request:
    paths:
      - "api/**"
      - "shared/**"
```

> [!mistake] A required check that never starts
> If a check is **required** for the merge, and `paths` skips the whole workflow, the pull request waits for ever. Then let the workflow start always, and decide inside with an `if` on the job. A skipped **job** counts as passed.

Tools such as **Nx**, **Turborepo**, **Pants** and **Bazel** know which project uses which. They build only the changed ones, and they take the other results from a cache.

## Where packages live

The result of a build is an **artifact**. It needs a home: an **artifact registry**.

```arch
title: Build one time, keep it, use it everywhere
size: 6.2x3.3
node: g "Git|the source" 0,1 git:orange
node: c "Pipeline|test and build" 1.6,1 gear:blue
node: r "Registry|shop:1.4.2" 3.3,1 package:purple
node: t "Test" 5.1,0 server:teal
node: p "Production" 5.1,1 server:green
node: o "Old version|1.4.1, go back" 5.1,2 clock:grey
node: x "Public registry|Docker Hub, npm" 1.6,2.2 globe:grey
edge: g > c
edge: c > r "push"
edge: r > t rl
edge: r > p
edge: r > o rl
edge: x > r rb dashed
step: c > r | The pipeline builds the package **one time** and gives it a version.
step: r > t | The test environment takes it from there.
step: r > p | Production takes **the same package**. Nothing is built again.
step: r > o | The old versions are still there. This makes going back easy.
step: x > r | A good registry can also keep copies of public packages. Then your builds work when Docker Hub has a bad day.
```

| Registry | Good for |
|---|---|
| **GitHub Packages** (`ghcr.io`), **GitLab** registry | You already use the platform. Free for public projects. |
| **Amazon ECR**, **Azure Container Registry**, **Google Artifact Registry** | Images close to your servers, with cloud permissions |
| **AWS CodeArtifact** | npm, Python and Java packages inside AWS |
| **JFrog Artifactory**, **Sonatype Nexus** | Large companies. All kinds of packages in one place. Often in job ads. |
| **Harbor** | Your own image registry, open source, with scans |

### Hands-on: your own registry in one minute

```bash
docker run -d --name registry -p 127.0.0.1:5000:5000 registry:3
docker pull nginx:1.29-alpine
docker tag nginx:1.29-alpine localhost:5000/shop:1.4.2
docker push localhost:5000/shop:1.4.2
curl -s localhost:5000/v2/shop/tags/list
```

```output
{"name":"shop","tags":["1.4.2"]}
```

The name of an image has three parts: `localhost:5000` is the **registry**, `shop` the **repository**, and `1.4.2` the **tag**. When you write only `nginx`, Docker adds `docker.io/library/` in front and `:latest` at the end. (On a Mac, port 5000 is often taken by AirPlay. Use `5001:5000`.)

### Four rules for a registry

1. **Never write over a version.** In ECR, turn on *tag immutability*. Then 1.4.2 is always the same.
2. **Delete old ones by rule.** Keep the last 30, and everything that runs. In ECR this is a *lifecycle policy*.
3. **Scan them.** New holes are found in old images. See [Security in the Pipeline](#/ch/devsecops).
4. **Only the pipeline may push.** People may read.

> [!cost] Registries grow in silence
> ECR costs $0.10 for each GB a month. If every build adds 200 MB of new layers, 20 builds a day make 120 GB after one month: $12, and it grows every month. With a rule "keep the last 30", it stays at about 6 GB, or $0.60. Small images help twice, because they also start faster.

> [!warning] Limits of Docker Hub
> Without a login, Docker Hub allows only a certain number of downloads from one address, about 100 in six hours. In an office or in a pipeline, many people share one address. Then builds fail with `toomanyrequests`. Log in, or keep copies in your own registry. ECR can do it by itself with a *pull through cache*.

> [!exercise] Choose the number
> 1. Your version is `2.3.9`. You repair a bug and add a new filter in the same release. What is the next version?
> 2. You rename a field in the answer of your API. Is it a patch?
> 3. Sort: `1.9.0`, `1.10.0`, `1.10.0-beta.1`, `1.2.11`.
> 4. A colleague pushes a repaired image again as `shop:1.4.2`. What can go wrong?
>
> **Answers:** 1. `2.4.0`. The biggest change decides, and the last number starts again at zero. 2. No. Programs that read the old name break, so it is a major version. Better: keep both names for some time. 3. `1.2.11`, `1.9.0`, `1.10.0-beta.1`, `1.10.0`. 4. Some servers run the old 1.4.2, others the new one, and nobody can see it. Going back to 1.4.2 does not bring the old one. Call it `1.4.3`.

## Clean up

```bash
docker rm -f registry
docker image rm localhost:5000/shop:1.4.2
```

## Summary

- MAJOR breaks something, MINOR adds something, PATCH repairs something.
- With clear commit messages, a robot can find the version and write the changelog.
- Trunk-based work with short branches is the normal way today.
- In a monorepo, build only what changed.
- Build one time, store it with a version that never moves, and delete old ones by rule.

```quiz
Q: Your file says ^3.2.0. Can npm install version 4.0.0?
A: No. The sign ^ stays below the next major version. It can install 3.9.1.
Q: What is the difference between a tag and a digest of an image?
A: A tag is a name that can be moved to another image. A digest is the fingerprint of the content and always means the same image.
Q: Why should production not build the app again?
A: It could get other library versions. Take the package that was tested from the registry.
```
