# One App 3: Online With GitOps

You have an image with a number. Now it goes online: first in **test**, then in **production**. And you will never type a command to release something. You change **one line in Git**, and a robot does the rest.

## The idea in one picture

```arch
title: Git says what should run. Argo CD makes it true.
size: 6.4x3.8
group: "GitHub" 0.1,0.1 2.9x3.6 account
group: "Cluster" 3.4,0.1 2.9x3.6 k8s
node: pipe "Pipeline|of bookshop" 0.25,0.3 play
node: you "You|merge the request" 0.25,2.4 user
node: repo "bookshop-deploy|envs/test, envs/prod" 1.65,1.35 git:orange
node: argo "Argo CD|looks all the time" 3.65,1.35 gear:orange
node: test "Test|v8" 5.05,0.3 box
node: prod "Production|v7" 5.05,2.4 box:green
edge: pipe > repo "test: v8"
edge: you > repo "prod: v7"
edge: argo > repo
edge: argo > test
edge: argo > prod
step: pipe > repo | **The pipeline** writes the number of each new version into the folder for test. Nobody must agree.
step: you > repo | **For production**, a person decides. They merge a small pull request with one changed line.
step: argo > repo | **Argo CD asks Git**: has something changed? By itself about every three minutes.
step: argo > test | **It compares** Git with the cluster, and changes the cluster until both are the same.
```

Look at the arrow between Argo CD and GitHub. The cluster **asks**. GitHub never comes into your cluster, so you need no open door and no cluster password in GitHub.

> [!key] Two repositories
> `bookshop` has the **code**. `bookshop-deploy` says **what runs where**. Why not one? A changed number should not start all tests again. And the person who may write code is not always the person who may touch production.

## Step 1: A cluster on your computer

You need [kind](https://kind.sigs.k8s.io) and `kubectl`, see [Create a Cluster](#/ch/k8s-clusters). Stop the app from chapter 1 first, because we need port 8080.

```yaml file=kind.yaml
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
name: book
nodes:
  - role: control-plane
    extraPortMappings:
      - { containerPort: 30080, hostPort: 8080, listenAddress: 127.0.0.1 }
      - { containerPort: 30081, hostPort: 8081, listenAddress: 127.0.0.1 }
  - role: worker
  - role: worker
```

```bash
kind create cluster --config kind.yaml
kubectl get nodes
```

Two doors are open now: `localhost:8080` for production, and `localhost:8081` for test.

## Step 2: The second repository

```bash
mkdir bookshop-deploy && cd bookshop-deploy
git init -b main
mkdir -p base envs/test envs/prod
```

`base` has everything that is the same in both environments. `envs` has only the differences.

### The database

```yaml file=base/db.yaml
apiVersion: v1
kind: Service
metadata:
  name: db
spec:
  clusterIP: None
  selector: { app: db }
  ports: [{ port: 5432 }]
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: db
spec:
  serviceName: db
  replicas: 1
  selector:
    matchLabels: { app: db }
  template:
    metadata:
      labels: { app: db }
    spec:
      containers:
        - name: postgres
          image: postgres:17
          env:
            - name: POSTGRES_PASSWORD
              valueFrom: { secretKeyRef: { name: bookshop-db, key: password } }
            - name: PGDATA
              value: /data/pg
          ports: [{ containerPort: 5432 }]
          readinessProbe:
            exec: { command: [pg_isready, -h, 127.0.0.1, -U, postgres] }
            periodSeconds: 3
          resources:
            requests: { cpu: 100m, memory: 128Mi }
            limits: { memory: 512Mi }
          volumeMounts: [{ name: data, mountPath: /data }]
  volumeClaimTemplates:
    - metadata: { name: data }
      spec:
        accessModes: [ReadWriteOnce]
        resources: { requests: { storage: 1Gi } }
```

> [!warning] A database in the cluster is fine for learning
> For real customers, take a managed one like [RDS](#/ch/rds). It makes backups and updates by itself. In [chapter 6](#/ch/one-app-6) we do exactly that.

### The migration

```yaml file=base/migrate.yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: migrate
  annotations:
    argocd.argoproj.io/hook: Sync
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation
    argocd.argoproj.io/sync-wave: "1"
spec:
  backoffLimit: 1
  activeDeadlineSeconds: 300
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: ghcr.io/my-name/bookshop
          command: [node, src/migrate.mjs]
          env:
            - name: DB_PASSWORD
              valueFrom: { secretKeyRef: { name: bookshop-db, key: password } }
            - name: DATABASE_URL
              value: postgres://postgres:$(DB_PASSWORD)@db:5432/postgres
          resources:
            requests: { cpu: 50m, memory: 64Mi }
            limits: { memory: 256Mi }
```

This is a **Job**: it runs once and ends. The two lines with `argocd` are important:

- **`hook: Sync`**: run this Job at every release.
- **`sync-wave: "1"`**: waves run one after the other. The database is in wave 0, the migration in wave 1, the app in wave 2. If the migration fails, the app is **not touched**.

### The app

```yaml file=base/api.yaml
apiVersion: v1
kind: Service
metadata:
  name: bookshop
  labels: { app: bookshop }
spec:
  selector: { app: bookshop }
  ports: [{ name: http, port: 80, targetPort: 8080 }]
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: bookshop
  annotations:
    argocd.argoproj.io/sync-wave: "2"
spec:
  replicas: 1
  selector:
    matchLabels: { app: bookshop }
  strategy:
    rollingUpdate: { maxUnavailable: 0, maxSurge: 1 }
  template:
    metadata:
      labels: { app: bookshop }
    spec:
      automountServiceAccountToken: false
      containers:
        - name: api
          image: ghcr.io/my-name/bookshop
          env:
            - name: DB_PASSWORD
              valueFrom: { secretKeyRef: { name: bookshop-db, key: password } }
            - name: DATABASE_URL
              value: postgres://postgres:$(DB_PASSWORD)@db:5432/postgres
          ports: [{ name: http, containerPort: 8080 }]
          readinessProbe:
            httpGet: { path: /ready, port: http }
            periodSeconds: 3
          livenessProbe:
            httpGet: { path: /health, port: http }
            initialDelaySeconds: 10
          lifecycle:
            preStop:
              sleep: { seconds: 5 }
          resources:
            requests: { cpu: 50m, memory: 96Mi }
            limits: { memory: 256Mi }
          securityContext:
            runAsNonRoot: true
            runAsUser: 1000
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities: { drop: [ALL] }
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: bookshop
spec:
  maxUnavailable: 1
  selector:
    matchLabels: { app: bookshop }
```

| Lines | Why |
|---|---|
| `maxUnavailable: 0, maxSurge: 1` | First start a new copy, then stop an old one |
| `readinessProbe: /ready` | Customers come only when the database answers |
| `preStop: sleep 5` | The cluster needs a moment to send customers to the other copies |
| `$(DB_PASSWORD)` | Kubernetes puts the password into the address |
| `securityContext` | Not root, cannot write files, no special rights |
| `PodDisruptionBudget` | When a server is repaired, at most one copy may be away |

```yaml file=base/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources: [db.yaml, migrate.yaml, api.yaml]
```

### The differences

```yaml file=envs/test/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: bookshop-test
resources: [../../base]
images:
  - name: ghcr.io/my-name/bookshop
    newTag: v1
replicas:
  - { name: bookshop, count: 1 }
patches:
  - target: { kind: Service, name: bookshop }
    patch: |
      - { op: add, path: /spec/type, value: NodePort }
      - { op: add, path: /spec/ports/0/nodePort, value: 30081 }
```

```yaml file=envs/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: bookshop-prod
resources: [../../base]
images:
  - name: ghcr.io/my-name/bookshop
    newTag: v1
replicas:
  - { name: bookshop, count: 2 }
patches:
  - target: { kind: Service, name: bookshop }
    patch: |
      - { op: add, path: /spec/type, value: NodePort }
      - { op: add, path: /spec/ports/0/nodePort, value: 30080 }
```

One word is the heart of all this: **`newTag`**. This is the version that runs.

Replace `my-name` with your GitHub name in all files (in small letters), then look at the result:

```bash
grep -rl my-name . | xargs sed -i 's/my-name/YOUR-GITHUB-NAME/'
kubectl kustomize envs/prod
```

Everything is right? Then:

```bash
git add .
git commit -m "The bookshop in test and production"
gh repo create bookshop-deploy --public --source . --push
```

> [!mistake] Where is the password?
> Not in Git. Not in a private repository either. In the next step you create it by hand in the cluster. How big teams do it: [Kubernetes Security](#/ch/k8s-security) shows the External Secrets Operator.

## Step 3: Install Argo CD

```bash
kubectl create namespace argocd
kubectl apply -n argocd --server-side --force-conflicts \
  -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl -n argocd wait --for=condition=Available deploy --all --timeout=5m
```

Two namespaces and two passwords:

```bash
for env in test prod; do
  kubectl create namespace "bookshop-$env"
  kubectl -n "bookshop-$env" create secret generic bookshop-db \
    --from-literal=password="$(openssl rand -hex 16)"
done
```

Nobody has seen these passwords. Nobody needs to.

## Step 4: Tell Argo CD what to watch

```yaml file=bookshop.yaml
apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: bookshop
  namespace: argocd
spec:
  goTemplate: true
  goTemplateOptions: [missingkey=error]
  generators:
    - git:
        repoURL: https://github.com/my-name/bookshop-deploy.git
        revision: main
        directories: [{ path: envs/* }]
  template:
    metadata:
      name: "bookshop-{{ .path.basename }}"
    spec:
      project: default
      source:
        repoURL: https://github.com/my-name/bookshop-deploy.git
        targetRevision: main
        path: "{{ .path.path }}"
      destination:
        server: https://kubernetes.default.svc
        namespace: "bookshop-{{ .path.basename }}"
      syncPolicy:
        automated: { prune: true, selfHeal: true }
        retry: { limit: 2, refresh: true }
```

An **ApplicationSet** is a machine that makes Applications. It looks into `envs/`, finds two folders, and makes two Applications. If you add a folder `envs/demo` one day, a third one appears.

- **`prune: true`**: what is deleted in Git is deleted in the cluster.
- **`selfHeal: true`**: what somebody changes by hand goes back.
- **`refresh: true`**: if a release fails and you repair it in Git, the next try takes the repaired version.

```bash
kubectl apply --server-side -f bookshop.yaml
kubectl -n argocd get applications -w
```

```output
NAME            SYNC STATUS   HEALTH STATUS
bookshop-test   Synced        Healthy
bookshop-prod   Synced        Healthy
```

```bash
curl localhost:8080
curl localhost:8081/books
```

```output
Welcome to the bookshop (v1)
[{"id":1,"title":"DevOps for Beginners","cents":2900}, ...]
```

**You are online**, two times.

## Step 5: Look at it

```bash
kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d; echo
kubectl -n argocd port-forward svc/argocd-server 8443:443
```

Open `https://localhost:8443`. The browser warns you, because the certificate is self-made. User: `admin`.

```screen
cloud: plain
path: Argo CD › Applications › bookshop-prod
title: bookshop-prod
bar: main (3f2a91c) || Details | Diff {1} | !Sync {2} | History and rollback {3} | -Delete {4}
info: App health = Healthy {5}
info: Sync status = Synced to main
h: What is running
table: Thing | Kind | State
row: (ok) db | StatefulSet | Healthy
row: (ok) migrate | Job (hook) | Succeeded
row: (ok) bookshop | Deployment | Healthy, 2 of 2
row: (ok) bookshop | PodDisruptionBudget | Healthy
---
1. **Diff.** What is different between Git and the cluster? Empty means: all the same.
2. **Sync.** Do it now, do not wait for the next look. With automatic sync you rarely need it.
3. **History and rollback.** Goes back in the cluster, but **not in Git**. With automatic sync it is switched off. Use `git revert` instead, see the next chapter.
4. [!] **Delete.** Deletes the app from the cluster, with the database. Never click this in production.
5. **Two different words.** *Synced* means "same as Git". *Healthy* means "it works". An app can be synced and broken.
```

## Step 6: Try to cheat

Make production bigger by hand:

```bash
kubectl -n bookshop-prod scale deploy bookshop --replicas=5
sleep 3
kubectl -n bookshop-prod get deploy bookshop
```

```output
NAME       READY   UP-TO-DATE   AVAILABLE
bookshop   2/2     2            2
```

In my test it took **one second** until Argo CD had put it back to 2. This is the biggest gain of GitOps: the cluster looks like Git. Always.

## Step 7: Connect the pipeline

The pipeline of `bookshop` must write into `bookshop-deploy`. For this it needs a key that opens **only this one repository**:

```bash
ssh-keygen -t ed25519 -N "" -C "bookshop pipeline" -f key
gh repo deploy-key add key.pub --repo my-name/bookshop-deploy --title pipeline --allow-write
gh secret set DEPLOY_KEY --repo my-name/bookshop < key
rm key key.pub
```

In the repository `bookshop`, add this job at the **end** of `.github/workflows/build.yml`:

```yaml
  test-environment:
    needs: image
    runs-on: ubuntu-latest
    timeout-minutes: 5
    concurrency: deploy-repo
    env:
      TAG: v${{ github.run_number }}
    steps:
      - uses: actions/checkout@v7
        with:
          repository: ${{ github.repository_owner }}/bookshop-deploy
          ssh-key: ${{ secrets.DEPLOY_KEY }}
      - name: Write the new number
        run: |
          sed -i "s/newTag: .*/newTag: $TAG/" envs/test/kustomization.yaml
          git config user.name "bookshop pipeline"
          git config user.email "pipeline@example.com"
          git commit -am "test: bookshop $TAG"
          git push
```

`concurrency` makes sure that two runs never write at the same time.

From now on, each merge in `bookshop` is in **test** a few minutes later, without a hand.

## Step 8: The door to production

Production should be a decision. This workflow in `bookshop-deploy` copies the number from test, and asks with a pull request:

```yaml file=.github/workflows/promote.yml
name: to production

on:
  workflow_dispatch:

permissions:
  contents: write
  pull-requests: write

jobs:
  ask:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v7
      - name: Open a pull request with the version from test
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          tag=$(sed -n 's/.*newTag: //p' envs/test/kustomization.yaml)
          sed -i "s/newTag: .*/newTag: $tag/" envs/prod/kustomization.yaml
          git diff --quiet && { echo "Production already has $tag"; exit 0; }
          git config user.name "bookshop pipeline"
          git config user.email "pipeline@example.com"
          git switch -c "prod-$tag"
          git commit -am "prod: bookshop $tag"
          git push -u origin "prod-$tag"
          gh pr create --title "prod: bookshop $tag" --body "This version runs in test now."
```

And this one checks each request, before you merge it:

```yaml file=.github/workflows/check.yml
name: check

on: pull_request

permissions:
  contents: read

jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v7
      - name: Are the files correct?
        run: |
          for env in test prod; do
            kubectl kustomize "envs/$env" > "$env.yaml"
            docker run --rm -v "$PWD:/work:ro" ghcr.io/yannh/kubeconform:v0.8.0 \
              -strict -summary -ignore-missing-schemas "/work/$env.yaml"
          done
```

GitHub does not let workflows open pull requests until you allow it:

```screen
cloud: github
path: my-name/bookshop-deploy › Settings › Actions › General
title: Workflow permissions
radio: *Read repository contents and packages permissions | Read and write permissions {1}
check: *Allow GitHub Actions to create and approve pull requests {2}
buttons: !Save
---
1. **Read only.** This is the safe default. Our workflow asks for more in its own file, and only there.
2. **Allow.** Without this check, the last line of the workflow fails.
```

Now you release like this:

```bash
gh workflow run "to production" --repo my-name/bookshop-deploy
gh pr list --repo my-name/bookshop-deploy
gh pr diff 1 --repo my-name/bookshop-deploy
```

```output
-    newTag: v1
+    newTag: v2
```

One line. Everybody can read and understand it. You press **Merge**, and production gets the new version.

> [!note] The check does not start by itself here
> GitHub does not start workflows for things that another workflow did with `GITHUB_TOKEN`. This protects you from endless loops. Close the pull request and open it again, then the check runs. Big teams use a GitHub App for this.

> [!tip] You do not want to wait three minutes?
> Ask Argo CD to look now:
>
> ```bash
> kubectl -n argocd annotate application bookshop-prod \
>   argocd.argoproj.io/refresh=normal --overwrite
> ```
>
> With a cluster on the internet, GitHub can also knock at Argo CD itself, with a **webhook**.

## Does a customer notice the release?

I tried it. A small program bought 20 books each second, while version 2 went online. Make it too, you need it again in the next two chapters. In the repository `bookshop`:

```js file=tools/shop.mjs
// Buys books without a break and counts what goes wrong.
// Use: node tools/shop.mjs http://localhost:8080 60
const [url = 'http://localhost:8080', seconds = '60'] = process.argv.slice(2);
const seen = {};
const end = Date.now() + Number(seconds) * 1000;

async function buy() {
  let result;
  try {
    const res = await fetch(`${url}/orders`, {
      method: 'POST',
      body: JSON.stringify({ bookId: 2, count: 1 }),
      signal: AbortSignal.timeout(5000),
    });
    result = res.status;
    await res.text();
  } catch { result = 'no answer'; }
  seen[result] = (seen[result] ?? 0) + 1;
}

while (Date.now() < end) {
  buy();
  await new Promise((ok) => setTimeout(ok, 50));   // 20 orders each second
}
setTimeout(() => { console.log(seen); process.exit(0); }, 5500);
```

```bash
node tools/shop.mjs http://localhost:8080 60
```

```output
{ '201': 495 }
```

My run was 25 seconds long: 495 orders, 495 saved, **none lost**. The new version was online 19 seconds after the change in Git.

This is not luck. Four things work together:

```mermaid
flowchart LR
    A["maxUnavailable 0<br/>new copy first"]:::ok --> B["readinessProbe<br/>customers only when ready"]:::ok --> C["preStop 5 seconds<br/>nobody new comes"]:::ok --> D["SIGTERM<br/>finish what is open"]:::ok
```

Take one away, and you see errors in this list.

## If something does not work

| What you see | Reason | What to do |
|---|---|---|
| `ImagePullBackOff` | The package is private, or the name is wrong | Make the package public, compare the name letter by letter |
| `ComparisonError: ... not found` | Wrong address of the repository | Look at `repoURL` in `bookshop.yaml` |
| Everything waits at `migrate` | The database does not answer, or the migration has a mistake | `kubectl -n bookshop-test logs job/migrate` |
| `CreateContainerConfigError` | The Secret is missing | Step 3 |
| Synced, but the old version runs | The merge is not there yet | `git log` in `bookshop-deploy`, then ask with `refresh` |

> [!cost] Price: $0
> The cluster runs on your computer and needs about 2 GB of memory. `docker stop` on the three containers `book-...` puts it to sleep, `docker start` wakes it up.

> [!exercise] Try it yourself
> 1. Add a folder `envs/demo` with its own `kustomization.yaml`, version v1, port 30082. What must you create by hand?
> 2. Delete the PodDisruptionBudget with `kubectl`. What happens?
>
> **Answers:** 1. The namespace `bookshop-demo` with the Secret `bookshop-db`. Argo CD makes everything else. Port 30082 works only inside, because kind opened only two doors. 2. Argo CD makes it again after a moment.

## Summary

- Two repositories: one for the code, one for what runs where.
- Argo CD compares Git and the cluster all the time and repairs differences.
- Test gets each version by itself. Production gets it with one merged line.
- Waves: database, then migration, then app.
- A good release loses no order. Measure it, do not believe it.

```quiz
Q: Why does the cluster ask GitHub, and not the other way around?
A: Then the cluster needs no open door, and GitHub needs no password for the cluster. If somebody steals the GitHub account, they still do not have the keys of the cluster.
Q: A colleague changes something with kubectl in production. What happens?
A: Argo CD puts it back, because Git says something else. The right way is a change in Git.
Q: What is the difference between Synced and Healthy?
A: Synced: the cluster is the same as Git. Healthy: the app works. A broken version can be perfectly synced.
```
