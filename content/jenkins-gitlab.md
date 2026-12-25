# Jenkins and GitLab CI: Read Any Pipeline

You like GitHub Actions. Then you get a job, and the company has 300 **Jenkins** jobs. Or everything is in **GitLab**. Do not worry: the ideas are the same. In this chapter you learn to read and to write both.

## The same words

| Idea | GitHub Actions | GitLab CI | Jenkins |
|---|---|---|---|
| File | `.github/workflows/*.yml` | `.gitlab-ci.yml` | `Jenkinsfile` |
| Machine | Runner | Runner | Agent (old name: slave) |
| Group of work | Job | Job, inside a **stage** | Stage |
| Order | `needs` | `stages`, `needs` | From top to bottom |
| Ready parts | Actions | Components, `include` | Plugins, shared libraries |
| Secrets | Secrets | CI/CD variables | Credentials |
| Approve by hand | Environment | `when: manual` | `input` |

## GitLab CI

The code, the pipeline, the image registry and the security scans are all in one product. Many companies run GitLab on their own servers.

```yaml file=.gitlab-ci.yml
stages: [test, build, deploy]

variables:
  IMAGE: $CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA

test:
  stage: test
  image: node:24-slim
  services:
    - name: redis:8
      alias: cache
  variables:
    REDIS_URL: redis://cache:6379
  cache:
    key:
      files: [package-lock.json]
    paths: [.npm/]
  script:
    - npm ci --cache .npm --prefer-offline
    - npm test

build:
  stage: build
  image: docker:29
  services: ["docker:29-dind"]
  script:
    - echo "$CI_REGISTRY_PASSWORD" | docker login -u "$CI_REGISTRY_USER" --password-stdin "$CI_REGISTRY"
    - docker build -t "$IMAGE" .
    - docker push "$IMAGE"
  rules:
    - if: $CI_COMMIT_BRANCH == "main"

.deploy:
  stage: deploy
  image: public.ecr.aws/aws-cli/aws-cli:latest
  id_tokens:
    AWS_TOKEN:
      aud: https://gitlab.com
  script:
    - echo "$AWS_TOKEN" > /tmp/token
    - export AWS_ROLE_ARN="$DEPLOY_ROLE" AWS_WEB_IDENTITY_TOKEN_FILE=/tmp/token
    - aws ecs update-service --cluster "$CLUSTER" --service shop-api --force-new-deployment
    - aws ecs wait services-stable --cluster "$CLUSTER" --services shop-api

deploy-test:
  extends: .deploy
  environment: test
  rules:
    - if: $CI_COMMIT_BRANCH == "main"

deploy-prod:
  extends: .deploy
  environment: production
  rules:
    - if: $CI_COMMIT_BRANCH == "main"
      when: manual
```

What to notice:

- **Stages** run one after the other. Jobs in the same stage run together.
- A name with a dot in front, such as `.deploy`, is a template. It does not run. `extends` uses it.
- `rules` decide when a job runs. `when: manual` shows a play button ▶.
- `$CI_...` variables come from GitLab: the commit, the branch, the registry.
- `id_tokens` is OIDC, as in GitHub. No AWS key is stored.

Check a file before you push: in GitLab, open **Build**, then **Pipeline editor**.

## Jenkins

**Jenkins** is the grandfather: free, very flexible, and older than most tools in this book. You run it on your own server. It can do everything, because it has almost 2,000 **plugins**. This is its strength and its problem.

```text file=Jenkinsfile
pipeline {
  agent { docker { image 'node:24-slim' } }

  options {
    timeout(time: 20, unit: 'MINUTES')
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '30'))
  }

  environment {
    REGION = 'us-east-1'
  }

  stages {
    stage('Test') {
      steps {
        sh 'npm ci'
        sh 'npm test'
      }
    }

    stage('Build image') {
      agent { label 'docker' }
      when { branch 'main' }
      steps {
        sh 'docker build -t shop-api:$GIT_COMMIT .'
      }
    }

    stage('Production?') {
      agent none
      when { branch 'main' }
      steps {
        input message: 'Deploy to production?', submitter: 'release-team'
      }
    }

    stage('Deploy') {
      agent { label 'docker' }
      when { branch 'main' }
      steps {
        sh './deploy.sh production $GIT_COMMIT'
      }
    }
  }

  post {
    failure { echo 'It failed. Tell the team.' }
    always  { echo 'Finished.' }
  }
}
```

| Part | Meaning |
|---|---|
| `agent` | On which machine |
| `stages` | The steps, from top to bottom |
| `when` | Only on some branches |
| `input` | Wait for a person |
| `post` | What happens at the end: always, on success, on failure |

This is the **declarative** style. In old companies you also find `node { ... }`, the **scripted** style. It is Groovy code and harder to read.

```screen
cloud: plain
path: Dashboard > shop-api > main > #128
title: A Jenkins build
menu: Status | Changes {1} | *Console Output {2} | Replay {3} | Pipeline Steps
bar: Build #128 || Rebuild | -Abort
table: Stage | Result
row: Test | (ok) 1 min 12 s
row: Build image | (ok) 2 min 40 s
row: Production? | (wait) Waiting for input {4}
row: Deploy | (off) Not started
buttons: Abort | !Proceed {5}
---
1. **Changes.** Which commits are in this build.
2. **Console Output.** The full log. Go to the end, and then search upwards for the first `ERROR`.
3. **Replay.** Run it again with a changed Jenkinsfile, without a commit. Good for looking for errors. Do not forget to commit the fix.
4. **Waiting.** The build stops here until a person decides.
5. [!] **Proceed.** Goes to production.
```

### Living with Jenkins

| Problem | Good habit |
|---|---|
| Old plugins with security holes | Update Jenkins and its plugins every month. Test the update first. |
| Jobs that somebody clicked together years ago | Everything in a `Jenkinsfile` in Git |
| Nobody knows how the server was made | **Configuration as Code** plugin, Jenkins in a container |
| Builds run on the main server | Use agents. The main server should only plan. |
| Open to the internet | Never. Put it behind a VPN. |

> [!cost] Free, but not cheap
> Jenkins has no license cost. But somebody must run the server, the disks, the updates and the backups. For a small team, that is easily more expensive than some dollars for GitHub Actions.

## Moving from Jenkins to something else

Many teams do this now. A good way:

1. Count the jobs. Many are dead. Delete those.
2. Move the build **logic** out of Jenkins, into scripts such as `./build.sh` and `./deploy.sh`.
3. Now the pipeline file is thin, and any tool can call the scripts.
4. Move one team at a time.

> [!key] Thin pipelines
> Keep the real work in scripts that you can run on your own computer. The pipeline only calls them. Then you can test without ten pushes, and you can change the tool.

> [!exercise] Translate
> Take `ci.yml` from [GitHub Actions](#/ch/github-actions), and write it for GitLab. You need: an image, a service, a cache and two commands. Then compare with the job `test` above.
>
> **One good answer:**
>
> ```yaml file=.gitlab-ci.yml
> test:
>   image: node:24
>   services: [redis:8]
>   variables:
>     REDIS_URL: redis://redis:6379
>   cache:
>     key: { files: [package-lock.json] }
>     paths: [.npm/]
>   script:
>     - npm ci --cache .npm --prefer-offline
>     - npm test
> ```
>
> The service has the name of its image. So the address is `redis`, not `localhost`. This is the mistake that almost everybody makes in the first try.

## Summary

- The ideas are the same everywhere: machine, steps, order, secrets, approval.
- GitLab CI has stages, rules and templates with `extends`.
- Jenkins has a `Jenkinsfile`, agents and plugins that need care.
- Put the logic into scripts, and keep the pipeline thin.

```quiz
Q: What is a Jenkins agent?
A: A machine that runs the builds, like a runner in GitHub or GitLab.
Q: How do you make a deploy wait for a click in GitLab?
A: when: manual in the rules of the job.
Q: Why should the build logic be in scripts and not in the pipeline file?
A: You can run it on your computer, and you can change the CI tool easily.
```
