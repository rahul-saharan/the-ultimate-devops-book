# Run Your Own CI/CD Server

Most teams rent their CI. But there are good reasons to run it yourself: your network is closed, your builds are very large, your company has many Jenkins pipelines, or you want everything at home for free. This chapter sets up the three common ways from zero. All files here were tested.

## Three ways

| | You run | The website with buttons and logs is |
|---|---|---|
| **A. Your own runner** | Only the machine that does the work | GitHub or GitLab |
| **B. Forgejo** | Your own small "GitHub": Git, pull requests, pipelines | Yours |
| **C. Jenkins** | A CI server, next to any Git | Yours |

> [!key] Start with A
> With your own runner you get your own power and your own network, and you do not have to keep a server healthy that everybody needs. Take B if you want to own everything, and C if your company already has it.

## A. Your own runner

The **runner** is a small program. It asks the service: "Do you have work for me?" It does the job and sends back the log. It only makes connections **out**, so you do not have to open a port.

```arch
title: A runner in your own network
size: 6x2.3
group: "Your network, no open port" 2.6,0 3.3x2.2 vpc
node: g "GitHub|or GitLab" 0.2,0.7 git:orange
node: r "Runner|does the work" 2.9,0.7 server:blue
node: d "Private database|or cluster" 4.8,0.7 db:purple
edge: r > g "any work?" lr
edge: r > d
step: r > g | The runner calls out every few seconds: "Any work for me?"
step: g | The service has a job with `runs-on: self-hosted`. It gives it to your runner.
step: r > d | The runner is inside your network. It can reach private things that GitHub cannot see.
```

### For GitHub

1. Open the repository, **Settings**, **Actions**, **Runners**, **New self-hosted runner**.
2. Choose Linux. The page shows all commands, with a token that is valid for one hour. They look like this:

```bash
sudo useradd -m runner && sudo usermod -aG docker runner
sudo -iu runner
mkdir actions-runner && cd actions-runner
# download and unpack: copy these two lines from the page
./config.sh --url https://github.com/my-name/shop --token THE-TOKEN --labels home --unattended
exit
cd /home/runner/actions-runner && sudo ./svc.sh install runner && sudo ./svc.sh start
```

3. In the workflow, write `runs-on: [self-hosted, home]`.

### For GitLab

**Settings**, **CI/CD**, **Runners**, **Create project runner**. Give it a tag, and copy the token that starts with `glrt-`:

```bash
docker run -d --name gitlab-runner --restart always \
  -v gitlab-runner:/etc/gitlab-runner \
  -v /var/run/docker.sock:/var/run/docker.sock \
  gitlab/gitlab-runner:latest

docker exec gitlab-runner gitlab-runner register --non-interactive \
  --url https://gitlab.com --token "$RUNNER_TOKEN" \
  --executor docker --docker-image alpine:latest
```

> [!warning] Never for a public repository
> A stranger opens a pull request that changes the tests to "send me all files of this computer". Your runner does it. GitHub says the same in its documentation: use self-hosted runners almost never with **public** repositories. And even for private ones: no important data on this machine, and a fresh machine for each job if you can.

## B. Forgejo: Git, pull requests and pipelines at home

**Forgejo** is a free, complete Git server. It is light: together with its runner it used about 600 MB of memory in our test. Its pipelines look almost like GitHub Actions.

### 1. Start it

```yaml file=compose.yaml
services:
  forgejo:
    image: codeberg.org/forgejo/forgejo:17
    restart: unless-stopped
    environment:
      FORGEJO__server__ROOT_URL: http://forgejo:3000/
      FORGEJO__security__INSTALL_LOCK: "true"
      FORGEJO__service__DISABLE_REGISTRATION: "true"
    ports:
      - "127.0.0.1:3000:3000"
    volumes:
      - forgejo:/data

  docker:
    image: docker:29-dind
    restart: unless-stopped
    privileged: true
    command: ["dockerd", "-H", "tcp://0.0.0.0:2375", "--tls=false"]
    healthcheck:
      test: docker -H tcp://localhost:2375 info
      interval: 3s
      retries: 20

  runner:
    image: data.forgejo.org/forgejo/runner:13
    restart: unless-stopped
    depends_on:
      docker:
        condition: service_healthy
    environment:
      DOCKER_HOST: tcp://docker:2375
    volumes:
      - ./runner:/data
    command: forgejo-runner daemon --config /data/config.yaml

volumes:
  forgejo:
```

`docker` is a separate Docker only for the jobs, so a job does not see your other containers.

The address `http://forgejo:3000` must work in your browser **and** inside the jobs. On your own computer, add one line to `/etc/hosts`:

```bash
echo "127.0.0.1 forgejo" | sudo tee -a /etc/hosts
docker compose up -d forgejo
docker compose exec -u git forgejo forgejo admin user create \
  --admin --username ada --email ada@example.com --random-password
```

It prints a password. Open `http://forgejo:3000` and log in.

### 2. Connect the runner

The runner and the server share a secret. You make it yourself:

```bash
mkdir -p runner
SECRET=$(openssl rand -hex 20)
UUID=$(docker compose exec -T -u git forgejo \
  forgejo forgejo-cli actions register --name home-runner --secret "$SECRET" | tail -1)

cat > runner/config.yaml <<EOF
runner:
  capacity: 2
  timeout: 30m
  labels:
    - "docker:docker://node:24-bookworm"
container:
  network: host
server:
  connections:
    home:
      url: http://forgejo:3000/
      uuid: $UUID
      token: $SECRET
EOF

docker compose up -d
docker compose logs runner | tail -3
```

```output
runner-1  | level=info msg="runner: home-runner, with version: v13.3.0, with labels: [docker], declared successfully"
runner-1  | level=info msg="[poller] launched"
```

The label says: jobs with `runs-on: docker` run in the image `node:24-bookworm`.

### 3. The first pipeline

Make a new repository `hello` in the browser, and push the small app from [Build Your Own CI/CD From Zero](#/ch/cicd-from-zero) with this file:

```yaml file=.forgejo/workflows/ci.yaml
name: ci
on:
  pull_request:
  push:
    branches: [main]
jobs:
  test:
    runs-on: docker
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v6
      - run: node --test
```

Open **Actions** in the repository. The first run takes a few minutes, because the runner loads the image. The next ones take seconds.

> [!note] Real use
> For more than one computer, give Forgejo a real name with HTTPS, such as `https://git.example.com`, and put a [reverse proxy](#/ch/reverse-proxy) in front. Save the volume `forgejo` every night. It has all your code.

## C. Jenkins, everything as code

Many people install Jenkins by clicking, and after two years nobody dares to touch it. We do it differently: the server is made from **three files in Git**. If it dies, you start it again and it is the same.

```dockerfile file=Dockerfile
FROM jenkins/jenkins:lts-jdk21
USER root
RUN apt-get update && apt-get install -y --no-install-recommends docker-cli && rm -rf /var/lib/apt/lists/*
USER jenkins
ENV JAVA_OPTS="-Djenkins.install.runSetupWizard=false" CASC_JENKINS_CONFIG=/config/jenkins.yaml
RUN jenkins-plugin-cli --plugins configuration-as-code job-dsl workflow-aggregator git docker-workflow pipeline-graph-view timestamper
```

The plugin list is part of the image. Nobody clicks "install".

```yaml file=config/jenkins.yaml
jenkins:
  systemMessage: "This server is made from code. Do not change settings by hand."
  numExecutors: 2
  securityRealm:
    local:
      allowsSignup: false
      users:
        - id: admin
          password: "${ADMIN_PASSWORD}"
  authorizationStrategy:
    loggedInUsersCanDoAnything:
      allowAnonymousRead: false
unclassified:
  location:
    url: http://localhost:8081/
jobs:
  - script: |
      multibranchPipelineJob('hello') {
        branchSources {
          git {
            id('hello')
            remote('https://github.com/my-name/hello.git')
          }
        }
        triggers {
          periodicFolderTrigger { interval('5m') }
        }
        orphanedItemStrategy {
          discardOldItems { numToKeep(10) }
        }
      }
```

This file is read by the plugin **Configuration as Code**. It makes the user, closes the door for strangers, and creates one job, which looks for every branch with a `Jenkinsfile`.

```yaml file=compose.yaml
services:
  jenkins:
    build: .
    restart: unless-stopped
    ports:
      - "127.0.0.1:8081:8080"
    environment:
      ADMIN_PASSWORD: ${ADMIN_PASSWORD:?set it in the file .env}
    group_add:
      - ${DOCKER_GID:?set it in the file .env}
    volumes:
      - ./config:/config:ro
      - home:/var/jenkins_home
      - /var/run/docker.sock:/var/run/docker.sock

volumes:
  home:
```

Start it:

```bash
echo "ADMIN_PASSWORD=$(openssl rand -hex 12)" > .env
echo "DOCKER_GID=$(stat -c %g /var/run/docker.sock)" >> .env
echo ".env" >> .gitignore
docker compose up -d --build
```

The first build takes some minutes. Then open `http://localhost:8081`, and log in as `admin` with the password from `.env`. Jenkins finds the branch `main`, and runs the `Jenkinsfile` from [The Same Pipeline on Every Platform](#/ch/cicd-platforms).

```screen
cloud: plain
path: Jenkins > hello > main
title: Jenkins: the buttons of one branch
menu: Status | Changes | *Build Now {1} | Pipeline Overview {2} | Configure
panel: Last builds
table: Build | Result | Time
row: #12 {3} | (ok) Success | 1 min 4 s
row: #11 | (bad) Failure | 22 s
row: #10 | (ok) Success | 1 min 9 s
buttons: Console Output {4} | Replay {5} | Restart from Stage {6}
---
1. **Build Now.** Starts the pipeline by hand.
2. **Pipeline Overview.** Shows the stages as a picture. You see at once which one is red.
3. **Build number.** Click it to see who started it, the commits, and the time.
4. [+] **Console Output.** The complete log. Look here first when something is red.
5. [!] **Replay.** Runs again with a **changed** Jenkinsfile, without a commit. Good for testing, bad as a habit, because Git does not know the change.
6. **Restart from Stage.** Skips the stages before it.
```

> [!warning] The Docker socket is the key to the house
> With `/var/run/docker.sock`, every pipeline can control all containers of this machine. That is fine for learning, or for a small team that trusts each other, on a machine that does nothing else. In a company, builds run on separate **agents**, for example new Pods in Kubernetes for each build.

### Jenkins stays healthy if you

- Update it **every month**. Change the image, build, start. Old plugins are the biggest security risk of Jenkins.
- Never do anything by hand that is not in the files.
- Save the volume `home`. It has the history and the credentials.
- Do not run builds on the main server when the team grows.
- Do not show it to the internet. Put it behind a VPN.

## What does your own server cost?

| | Rented | Your own |
|---|---|---|
| Money for the machine | $0 at the beginning, then about $0.006 per minute | An old computer: only electricity. A server with 4 CPUs: from about $20 a month at a small provider, much more at AWS. |
| Your time | None | Updates, backups, full disks: some hours each month |
| When it breaks | Somebody else repairs it | The whole team waits for you |

**Do the math:** 10,000 minutes a month at GitHub cost about $60. If you spend only two hours a month on your own server, it is already more expensive.

## Clean up

```bash
docker compose down -v
docker rm -f gitlab-runner
docker volume rm gitlab-runner
```

`-v` deletes the volumes, and with them all repositories and the history.

> [!exercise] The restart test
> Start Jenkins from the files, let it run one build, then delete everything with `docker compose down -v`. Start it again. Is it the same without one click? If yes, you have understood "everything as code" better than many companies.
>
> **What it shows:** `down -v` deletes the volume with all settings. If Jenkins comes back with its job and its users, then everything is in your files. If something is missing, you clicked it by hand at some time. Put it into the file too. The only things that should be missing are the secrets and the old build numbers.

## Summary

- Your own runner is the easiest way to get your own power and network.
- Forgejo gives you Git, pull requests and pipelines on a small computer.
- Jenkins can be made completely from files. Never click.
- Never use your own runner for public repositories.
- Count your time, not only the server.

```quiz
Q: Why does a self-hosted runner not need an open port?
A: It calls out to the service and asks for work. Nobody has to call in.
Q: Why is a self-hosted runner dangerous for a public repository?
A: Anybody can open a pull request with new commands, and the runner executes them on your machine.
Q: Your Jenkins server is dead. What do you need to get it back?
A: The files in Git (Dockerfile, configuration, Compose file), the .env file, and the backup of the home volume for the history.
```
