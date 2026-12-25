# The Same Pipeline on Every Platform

You know what a pipeline does. Now you set it up on **eight** platforms, each time from zero, with the same small app. Read the first part, and then only the platform that you need. When you change your job, come back.

The app is the one from [Build Your Own CI/CD From Zero](#/ch/cicd-from-zero): `node --test` tests it, `docker build` packs it. Every pipeline here does the same three things:

1. Test each pull request.
2. After a merge to `main`: build the image and store it with the Git commit as version.
3. Stop when something is red.

```arch
title: The same three jobs, on every platform
size: 6.4x3.7
group: "The platform (it changes)" 1.6,0 3.2x3.6 region
node: d "You|git push" 0.1,1.3 user
node: r "Runner|a clean computer" 1.8,1.3 server:blue
node: t "1. Test|red stops here" 3.5,0.3 check:green
node: b "2. Build|one image" 3.5,2.2 containers:orange
node: s "Registry|hello:3f2a91c" 5.2,2.2 package:purple
node: x "Merge button|stays grey" 5.2,0.3 lock:red
edge: d > r
edge: r > t rl
edge: r > b rl
edge: t > x "red" bad
edge: b > s "green" ok
step: d > r | Your push wakes the platform up. It gives you a clean computer: the **runner**.
step: r > t | It runs the same command as on your laptop: `node --test`.
step: t > x | One test is red: nobody can merge.
step: r > b | After the merge: `docker build`.
step: b > s | The image goes to the store, with the Git commit as its version.
```

Only the file name and some words are different. **What** happens is the same eight times.

## Which one should I take?

| Your code or company is on | Take | Free each month |
|---|---|---|
| **GitHub** | GitHub Actions | Public: free. Private: 2,000 minutes. |
| **GitLab** | GitLab CI/CD | 400 minutes |
| **Bitbucket** and Jira | Bitbucket Pipelines | 50 minutes |
| **Azure DevOps** or much Microsoft | Azure Pipelines | 1,800 minutes, one job at a time |
| AWS, and rules forbid other services | CodePipeline and CodeBuild | 100 minutes each |
| Google Cloud | Cloud Build | 2,500 minutes |
| Any Git, and you want speed | CircleCI | 30,000 credits, up to 6,000 minutes on the smallest machine |
| Your own servers | [Jenkins or Forgejo](#/ch/cicd-own-server) | You pay for the server |

> [!key] Take the one next to your code
> The best tool is almost always the one that is built into the place where your code lives. A second tool means a second login, a second bill and a second place to look.

## The same words, everywhere

| GitHub Actions | GitLab | Bitbucket | Azure | CircleCI | Cloud Build |
|---|---|---|---|---|---|
| Workflow | Pipeline | Pipeline | Pipeline | Workflow | Build |
| Job | Job | Step | Job | Job | – |
| Step | `script` line | `script` line | Step or task | Step | Step |
| Runner | Runner | Runner | Agent | Executor | Worker |
| Action | Component | Pipe | Task | Orb | Builder |
| Secret | CI/CD variable | Repository variable | Variable group | Context | Secret Manager |

## 1. GitHub Actions

**Set up:** nothing to switch on. Push the file, then look at the tab **Actions**.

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

  image:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    timeout-minutes: 15
    permissions:
      contents: read
      packages: write
    steps:
      - uses: actions/checkout@v7
      - uses: docker/login-action@v4
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - run: |
          image="ghcr.io/${GITHUB_REPOSITORY,,}:$GITHUB_SHA"
          docker build --build-arg VERSION="$GITHUB_SHA" -t "$image" .
          docker push "$image"
```

- **Image goes to:** GitHub Container Registry. `GITHUB_TOKEN` exists by itself, only for this run.
- **Secrets:** repository, **Settings**, **Secrets and variables**, **Actions**.
- **Details:** [GitHub Actions, Step by Step](#/ch/github-actions).

`${GITHUB_REPOSITORY,,}` writes the name in small letters, because image names may not have capital letters.

## 2. GitLab CI/CD

**Set up:** nothing to switch on. Put the file into the repository, then look at **Build**, **Pipelines**.

```yaml file=.gitlab-ci.yml
stages: [test, build]

workflow:
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH

test:
  stage: test
  image: node:24-alpine
  timeout: 10 minutes
  script:
    - node --test

build-image:
  stage: build
  image: docker:29
  services: [docker:29-dind]
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
  script:
    - echo "$CI_REGISTRY_PASSWORD" | docker login -u "$CI_REGISTRY_USER" --password-stdin "$CI_REGISTRY"
    - docker build --build-arg VERSION="$CI_COMMIT_SHA" -t "$CI_REGISTRY_IMAGE:$CI_COMMIT_SHA" .
    - docker push "$CI_REGISTRY_IMAGE:$CI_COMMIT_SHA"
```

- **Image goes to:** the registry of GitLab, under **Deploy**, **Container registry**. The three `CI_REGISTRY` values are filled by GitLab.
- **Secrets:** **Settings**, **CI/CD**, **Variables**.
- **Be careful:** some names are reserved. A job may not be called `image`, `services` or `cache`.
- **First time:** GitLab.com may ask you to prove who you are before the free minutes work.

```screen
cloud: plain
path: my-group / hello > Settings > CI/CD > Variables
title: GitLab: how to add a secret in the right way
bar: Variables || !Add variable {1}
panel: Add variable
radio: Visible | Masked | *Masked and hidden {2}
check: *Protect variable {3} | Expand variable reference
input: Key = DEPLOY_KEY
input: Value {4} = ••••••••••••
select: Environments {5} = production
buttons: !Add variable
---
1. **Add variable.** Opens the form.
2. [+] **Masked and hidden.** The value never appears in logs, and nobody can read it again on this page.
3. [!] **Protect variable.** Only protected branches such as `main` get it. If a job on another branch says "variable is empty", this is the reason.
4. **Value.** For cloud access, do not store keys here. Use `id_tokens` (OIDC) instead.
5. **Environments.** Only jobs for `production` can use it.
```

## 3. Bitbucket Pipelines

**Set up:** repository, **Repository settings**, **Pipelines**, **Settings**, then switch on **Enable Pipelines**.

```yaml file=bitbucket-pipelines.yml
image: node:24

definitions:
  steps:
    - step: &test
        name: Test
        max-time: 10
        script:
          - node --test

pipelines:
  pull-requests:
    '**':
      - step: *test
  branches:
    main:
      - step: *test
      - step:
          name: Build the image
          services: [docker]
          script:
            - IMAGE="docker.io/$DOCKERHUB_USER/hello:$BITBUCKET_COMMIT"
            - echo "$DOCKERHUB_TOKEN" | docker login -u "$DOCKERHUB_USER" --password-stdin
            - docker build --build-arg VERSION="$BITBUCKET_COMMIT" -t "$IMAGE" .
            - docker push "$IMAGE"
```

- **Image goes to:** Docker Hub here. Make an access token there, not a password.
- **Secrets:** **Repository settings**, **Repository variables**. Tick **Secured**.
- **Useful:** `&test` and `*test` are YAML: write a step once, use it two times.
- **Be careful:** 50 free minutes are gone in a few days. Watch them under **Workspace settings**.

## 4. Azure Pipelines

**Set up:**

1. Create an organization and a project on `dev.azure.com`.
2. **Pipelines**, then **New pipeline**. Choose where the code is: Azure Repos, GitHub or Bitbucket.
3. Choose **Existing Azure Pipelines YAML file**.
4. For the registry: **Project settings**, **Service connections**, **New service connection**, **Docker Registry**, **Azure Container Registry**. Give it the name `my-registry`.

```yaml file=azure-pipelines.yml
trigger:
  branches:
    include: [main]
pr:
  branches:
    include: [main]

pool:
  vmImage: ubuntu-latest

stages:
  - stage: Test
    jobs:
      - job: test
        timeoutInMinutes: 10
        steps:
          - task: UseNode@1
            inputs:
              versionSource: spec
              version: 24.x
          - script: node --test
            displayName: Run the tests

  - stage: Build
    dependsOn: Test
    condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
    jobs:
      - job: image
        timeoutInMinutes: 15
        steps:
          - task: Docker@2
            displayName: Build and push
            inputs:
              command: buildAndPush
              containerRegistry: my-registry
              repository: hello
              dockerfile: Dockerfile
              tags: $(Build.SourceVersion)
```

- **Image goes to:** Azure Container Registry, through the service connection. No password in the file.
- **Secrets:** **Pipelines**, **Library**, **Variable groups**. They can read from Azure Key Vault.
- **First time:** the free Microsoft machines are not active in a new organization. You must **ask for the free grant** with a form, and wait some days. Your own machine as an agent works at once.
- **Be careful:** the part `pr:` works for GitHub and Bitbucket. For code in **Azure Repos**, set a **branch policy** with **Build validation** instead.

## 5. CircleCI

**Set up:** log in on `circleci.com` with GitHub, GitLab or Bitbucket, then **Projects**, **Create Project**, and choose the repository.

```yaml file=.circleci/config.yml
version: 2.1

jobs:
  test:
    docker:
      - image: cimg/node:24.24
    resource_class: small
    steps:
      - checkout
      - run: node --test

  image:
    docker:
      - image: cimg/base:current
    resource_class: small
    steps:
      - checkout
      - setup_remote_docker
      - run:
          name: Build and push
          command: |
            image="docker.io/$DOCKERHUB_USER/hello:$CIRCLE_SHA1"
            echo "$DOCKERHUB_TOKEN" | docker login -u "$DOCKERHUB_USER" --password-stdin
            docker build --build-arg VERSION="$CIRCLE_SHA1" -t "$image" .
            docker push "$image"

workflows:
  main:
    jobs:
      - test
      - image:
          requires: [test]
          context: dockerhub
          filters:
            branches:
              only: main
```

- **Secrets:** **Organization Settings**, **Contexts**. A context is a group of secrets that jobs can ask for. Here it is called `dockerhub`.
- **Good at:** `circleci tests` splits slow tests over many machines, and **Rerun job with SSH** lets you log in to a broken run.

## 6. AWS CodePipeline and CodeBuild

Two services work together. **CodeBuild** runs your commands in a container. **CodePipeline** is the line around it: source, build, approval, deploy.

**Set up:**

1. Create an ECR repository with the name `hello`.
2. CodePipeline, **Create pipeline**, **Build custom pipeline**.
3. Source: **GitHub (via GitHub App)**, then **Connect to GitHub**. This makes a *connection*, so AWS stores no password of GitHub.
4. Build: **Other build providers**, **AWS CodeBuild**, **Create project**.
5. In the CodeBuild project, switch on **Privileged**. Without it, `docker build` does not work.
6. Give the role of the project the right to push to ECR.

```yaml file=buildspec.yml
version: 0.2
env:
  shell: bash
phases:
  install:
    runtime-versions:
      nodejs: 24
  pre_build:
    commands:
      - node --test
      - ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
      - REGISTRY="$ACCOUNT.dkr.ecr.$AWS_REGION.amazonaws.com"
      - aws ecr get-login-password | docker login --username AWS --password-stdin "$REGISTRY"
  build:
    commands:
      - IMAGE="$REGISTRY/hello:$CODEBUILD_RESOLVED_SOURCE_VERSION"
      - docker build --build-arg VERSION="$CODEBUILD_RESOLVED_SOURCE_VERSION" -t "$IMAGE" .
      - docker push "$IMAGE"
```

```screen
path: Developer Tools > CodePipeline > hello
title: CodePipeline: watch a change travel
menu: Source | Build | *Pipeline | Settings
bar: hello || Edit {1} | Stop execution {2} | !Release change {3}
panel: Source
table: Action | Provider | Status
row: Source | GitHub (via GitHub App) | (ok) Succeeded
buttons: Disable transition {4}
panel: Build
table: Action | Provider | Status
row: Build | AWS CodeBuild | (bad) Failed
buttons: View details {5} | Retry stage {6}
---
1. **Edit.** Add stages, for example a **manual approval** before production.
2. [!] **Stop execution.** *Stop and wait* lets the current work finish. *Abandon* leaves it half done.
3. **Release change.** Runs the newest commit again, without a push.
4. **Disable transition.** Closes the gate between two stages. Good before a holiday: builds still run, but nothing goes on.
5. **View details.** Opens the log of CodeBuild. Read from the bottom to the top.
6. **Retry stage.** Runs only this stage again. Try it once when the network failed. If it fails two times, it is a real problem.
```

- **Secrets:** Secrets Manager or Parameter Store, in the part `env: secrets-manager:` of the buildspec.
- **Alternative:** keep GitHub Actions, and let the jobs run on CodeBuild machines inside your VPC: `runs-on: codebuild-myproject-${{ github.run_id }}-${{ github.run_attempt }}`.

## 7. Google Cloud Build

**Set up:** Cloud Build, **Repositories**, **Connect repository**. Then **Triggers**, **Create trigger**: event *Push to a branch*, branch `^main$`, configuration `cloudbuild.yaml`. Create the storage for the images one time:

```bash
gcloud artifacts repositories create apps --repository-format=docker --location=us-central1
```

```yaml file=cloudbuild.yaml
steps:
  - id: test
    name: node:24-alpine
    entrypoint: node
    args: ["--test"]

  - id: build
    name: gcr.io/cloud-builders/docker
    args:
      - build
      - --build-arg
      - VERSION=$COMMIT_SHA
      - -t
      - us-central1-docker.pkg.dev/$PROJECT_ID/apps/hello:$COMMIT_SHA
      - .

images:
  - us-central1-docker.pkg.dev/$PROJECT_ID/apps/hello:$COMMIT_SHA

timeout: 900s
options:
  logging: CLOUD_LOGGING_ONLY
```

- **Idea:** each step is a container, and all steps share the folder `/workspace`. This is the simplest model of all.
- **Secrets:** Secret Manager, with `availableSecrets` in the file.
- **Try it from your laptop:** `gcloud builds submit --substitutions=COMMIT_SHA=$(git rev-parse HEAD)`.
- For pull requests, make a second trigger with the event *Pull request*, and a file that has only the first step.

## 8. Jenkins

Jenkins is not a service that you rent. You run it yourself. How to install it in ten minutes, with everything as code, is in [Run Your Own CI/CD Server](#/ch/cicd-own-server). The pipeline:

```groovy file=Jenkinsfile
pipeline {
  agent any
  options {
    timeout(time: 15, unit: 'MINUTES')
    disableConcurrentBuilds()
  }
  stages {
    stage('Test') {
      agent { docker { image 'node:24-alpine'; reuseNode true } }
      steps { sh 'node --test' }
    }
    stage('Image') {
      when { branch 'main' }
      steps {
        sh 'docker build --build-arg VERSION=$GIT_COMMIT -t hello:$GIT_COMMIT .'
      }
    }
  }
}
```

## Platforms that do it for you

For a website or a small app, you may need no pipeline file at all. These platforms build and deploy each push, and give each pull request its own address:

| Platform | Good for | You must still do |
|---|---|---|
| **Vercel**, **Netlify**, **Cloudflare** | Websites and frontends | Tests. They only build. |
| **Render**, **Railway**, **Fly.io**, **Heroku** | Small backends with a database | Tests, and a plan for the database |
| **AWS Amplify**, **Firebase App Hosting** | Frontends close to AWS or Google | Tests |

> [!best] Tests on GitHub, deploy on the platform
> In Render, set **Auto-Deploy** to **After CI Checks Pass**. In Vercel, use **Deployment Checks**. Then the platform waits until your GitHub Actions are green.

## Move from one to another

Since the real work is in your scripts, only the frame changes. Do it like this:

1. Let both pipelines run side by side for one week. The new one only tests, and does not deploy.
2. Compare: same tests, same image?
3. Move the secrets. Better: do not move them, but switch to OIDC now.
4. Move the deploy. Delete the old pipeline, **and its keys**.

> [!mistake] Two pipelines deploy the same app
> If both are active, the older one may win by accident, and an old version goes online. At any moment, only **one** pipeline may deploy.

> [!exercise] Same app, second platform
> Put the small app on GitHub **and** GitLab, with both files. Break the test in one pull request. Compare: Where do you see the reason faster? Which one is quicker?
>
> **What people usually find:** Both show the same error. GitHub shows it with fewer clicks inside the pull request. GitLab shows the whole pipeline as a picture, and its test report is directly in the merge request, if you add `artifacts: reports: junit`. The times differ by some seconds, and most of it is waiting for a free runner. The words are different: job and stage, runner, artifact. The idea is the same.

## Summary

- All platforms have the same parts with other names.
- Take the one that is next to your code.
- Keep the real commands in scripts, and the pipeline file stays short.
- Know where secrets live, and use OIDC for clouds.
- Only one pipeline may deploy.

```quiz
Q: Your code is on GitLab, and your team asks for "the best CI tool". What do you say?
A: GitLab CI/CD. It is already there, with the same login, the same permissions and a registry.
Q: In GitLab, a job on a feature branch says that the variable is empty. What is the likely reason?
A: The variable is protected, so only protected branches get it.
Q: In CodeBuild, docker build says that it cannot connect to the Docker daemon. What do you check?
A: The option Privileged in the project. It must be on.
```
