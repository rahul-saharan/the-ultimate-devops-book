# Platform Engineering

A company has twelve teams. Each team built its own pipeline, its own Dockerfile and its own dashboard. Three of them forgot the backups. A new developer needs two weeks before their first change is online.

**Platform engineering** means: a small team builds **one good road**, and everybody may drive on it.

```arch
title: One road for everybody
size: 6.4x3.6
node: d1 "Team Orders" 0.1,0.1 users:blue
node: d2 "Team Search" 0.1,1.25 users:blue
node: d3 "Team Payments" 0.1,2.4 users:blue
node: p "The door|portal or script" 1.9,1.25 door:purple
group: "The road, built by the platform team" 3.4,0 2.9x3.5 k8s
node: t "Template" 3.6,0.35 file
node: c "Pipeline" 5.1,0.35 gear:orange
node: g "Cluster|and rights" 3.6,1.95 k8s
node: m "Alarms and|dashboards" 5.1,1.95 chart:teal
edge: d1 > p rl
edge: d2 > p
edge: d3 > p rl
edge: p > t rl
edge: t > c
edge: p > g rl
edge: g > m
step: d2 > p | "I need a new service, its name is finder."
step: p > t | A repository appears, with code that already works.
step: t > c | Tests, scan and image build are inside. Nobody copies YAML.
step: p > g | A place in the cluster, with limits and safe settings.
step: g > m | A dashboard and an alarm exist before the first customer comes.
```

## Words that you need

| Word | Simple meaning |
|---|---|
| **Platform** | Everything that a team needs to run its app, as a product |
| **Golden path** | The recommended way. Well lit, with signs. You **may** leave it, but then you carry your own bag. |
| **Self-service** | You get it yourself in minutes. No ticket, no waiting. |
| **Portal** | A web page with a list of all services and a "Create" button |
| **Guardrail** | The fence at the side of the road. It stops you **before** the accident. |

## Do you need it?

| Developers | What is enough |
|---|---|
| 1 to 10 | One template repository and a good README. **Stop here.** |
| 10 to 50 | Shared pipelines, shared Terraform modules, a chart. One or two people care for them, part-time. |
| 50 to 200 | A real platform team with 3 to 6 people |
| More | Several platform teams, a portal, support hours |

> [!mistake] The portal first
> Many companies begin with a beautiful web page, and there is nothing behind it. Begin with the road. A script is a perfect first door.

## Build one

Now we build a small platform. It has five parts, and all of them are files in Git. We ran everything here in a local cluster with [Argo CD](#/ch/helm-gitops).

| Part | File | Who writes it? |
|---|---|---|
| 1. The template | `template/` | Platform team, once |
| 2. The pipeline | `.github/workflows/service.yml` | Platform team, once |
| 3. The chart | `chart/` | Platform team, once |
| 4. The service file | `services/hello.yaml` | **The developer: 4 lines** |
| 5. The door | `new-service.sh` | Platform team, once |

### 1. The template: an app that already works

```js file=template/server.mjs
import { createServer } from 'node:http'

const app = createServer((req, res) => {
  if (req.url === '/health') return res.end('ok')
  console.log(JSON.stringify({ method: req.method, path: req.url }))
  res.end(`${process.env.GREETING ?? 'Hello'} from __NAME__\n`)
})
app.listen(process.env.PORT ?? 8080)
process.on('SIGTERM', () => app.close(() => process.exit(0)))
```

`__NAME__` is a hole that gets filled later. Next to it are a test, a Dockerfile and a README. This is the whole pipeline of the new service:

```yaml file=template/.github/workflows/service.yml
name: service
on:
  pull_request:
  push:
    branches: [main]
    tags: ["v*"]
permissions:
  contents: read
  packages: write
jobs:
  road:
    uses: my-name/platform/.github/workflows/service.yml@v1
```

### 2. One pipeline for all

The real work is in the platform repository. All services **call** it:

```yaml file=platform/.github/workflows/service.yml
name: The road for every service
on:
  workflow_call:
jobs:
  test:
    runs-on: ubuntu-latest
    permissions: { contents: read }
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 24 }
      - run: node --test
  image:
    needs: test
    if: github.ref_type == 'tag'
    runs-on: ubuntu-latest
    permissions: { contents: read, packages: write }
    steps:
      - uses: actions/checkout@v7
      - uses: docker/login-action@v4
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - name: Name of the image, without the v
        id: name
        run: echo "image=ghcr.io/${GITHUB_REPOSITORY,,}:${GITHUB_REF_NAME#v}" >> "$GITHUB_OUTPUT"
      - uses: docker/build-push-action@v7
        with: { push: true, tags: "${{ steps.name.outputs.image }}" }
```

You want to add a security scan to 40 services? Add it **here**, once. (If the platform repository is private: *Settings > Actions > General > Access*, and allow your other repositories to use it.)

### 3. The service file: small on purpose

```yaml file=services/hello.yaml
name: hello
team: orders
image: ghcr.io/my-name/hello:1.0.0
size: small
```

No CPU numbers, no probes, no security settings. "small" is a word that people understand. The chart knows the rest:

```yaml file=chart/templates/service.yaml
{{- $sizes := dict "small" (dict "cpu" "50m" "memory" "128Mi") "medium" (dict "cpu" "250m" "memory" "512Mi") "large" (dict "cpu" "1" "memory" "2Gi") }}
{{- $size := index $sizes .Values.size }}
apiVersion: v1
kind: Service
metadata:
  name: {{ .Values.name }}
  labels: { app: {{ .Values.name }}, team: {{ .Values.team }} }
spec:
  selector: { app: {{ .Values.name }} }
  ports: [{ name: http, port: 80, targetPort: http }]
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Values.name }}
  labels: { app: {{ .Values.name }}, team: {{ .Values.team }} }
spec:
  replicas: {{ .Values.replicas }}
  selector:
    matchLabels: { app: {{ .Values.name }} }
  strategy:
    rollingUpdate: { maxUnavailable: 0, maxSurge: 1 }
  template:
    metadata:
      labels: { app: {{ .Values.name }}, team: {{ .Values.team }} }
    spec:
      automountServiceAccountToken: false
      topologySpreadConstraints:
        - maxSkew: 1
          topologyKey: kubernetes.io/hostname
          whenUnsatisfiable: ScheduleAnyway
          labelSelector: { matchLabels: { app: {{ .Values.name }} } }
      containers:
        - name: app
          image: {{ .Values.image }}
          ports: [{ name: http, containerPort: {{ .Values.port }} }]
          env:
            - { name: PORT, value: {{ .Values.port | quote }} }
            {{- range $k, $v := .Values.env }}
            - { name: {{ $k }}, value: {{ $v | quote }} }
            {{- end }}
          readinessProbe:
            httpGet: { path: /health, port: http }
            periodSeconds: 3
          lifecycle:
            preStop: { sleep: { seconds: 5 } }
          resources:
            requests: { cpu: {{ $size.cpu }}, memory: {{ $size.memory }} }
            limits: { memory: {{ $size.memory }} }
          securityContext:
            runAsNonRoot: true
            runAsUser: 1000
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities: { drop: [ALL] }
{{- if gt (int .Values.replicas) 1 }}
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: {{ .Values.name }}
spec:
  maxUnavailable: 1
  selector:
    matchLabels: { app: {{ .Values.name }} }
{{- end }}
```

Everything that you learned in the Kubernetes part is in this one file: [two copies, a budget](#/ch/k8s-production), no root user, a slow goodbye. Developers get it **without knowing it**.

### 4. The fence

What if somebody writes nonsense? A **schema** says what is allowed:

```json file=chart/values.schema.json
{
  "$schema": "https://json-schema.org/draft-07/schema#",
  "type": "object",
  "additionalProperties": false,
  "required": ["name", "team", "image"],
  "properties": {
    "name": { "type": "string", "pattern": "^[a-z][a-z0-9-]{1,30}$" },
    "team": { "enum": ["orders", "payments", "search"] },
    "image": { "type": "string", "pattern": "^ghcr\\.io/my-name/.+:[0-9]+\\.[0-9]+\\.[0-9]+$" },
    "port": { "type": "integer" },
    "size": { "enum": ["small", "medium", "large"] },
    "replicas": { "type": "integer", "minimum": 1, "maximum": 10 },
    "env": { "type": "object", "additionalProperties": { "type": "string" } }
  }
}
```

```bash file=check.sh
#!/usr/bin/env bash
# Runs in each pull request: is every service file correct?
set -uo pipefail
bad=0
for f in services/*.yaml; do
  if helm template check chart -f "$f" > /dev/null 2> error.txt; then echo "ok    $f"
  else echo "WRONG $f"; grep -E '^ *- ' error.txt; bad=1; fi
done
rm -f error.txt
exit "$bad"
```

We wrote a really bad file and ran the check:

```output
WRONG services/bad.yaml
- at '/image': 'nginx:latest' does not match pattern '^ghcr\\.io/my-name/.+:[0-9]+\\.[0-9]+\\.[0-9]+$'
- at '/name': 'Search_API' does not match pattern '^[a-z][a-z0-9-]{1,30}$'
- at '/size': value must be one of 'small', 'medium', 'large'
- at '/team': value must be one of 'orders', 'payments', 'search'
ok    services/hello.yaml
```

Put `bash check.sh` into a small workflow for pull requests (Helm is already on the runners of GitHub). The developer sees **four clear sentences after ten seconds**, and not an outage after a day.

### 5. The cluster watches the folder

```yaml file=appset.yaml
apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: services
  namespace: argocd
spec:
  goTemplate: true
  goTemplateOptions: [missingkey=error]
  generators:
    - git:
        repoURL: https://github.com/my-name/platform.git
        revision: main
        files: [{ path: "services/*.yaml" }]
        requeueAfterSeconds: 60
  template:
    metadata:
      name: "{{ .name }}"
      labels: { team: "{{ .team }}" }
    spec:
      project: default
      source:
        repoURL: https://github.com/my-name/platform.git
        targetRevision: main
        path: chart
        helm:
          releaseName: "{{ .name }}"
          valueFiles: ["/{{ .path.path }}/{{ .path.filename }}"]
      destination:
        server: https://kubernetes.default.svc
        namespace: "{{ .team }}"
      syncPolicy:
        automated: { prune: true, selfHeal: true }
        syncOptions: [CreateNamespace=true]
```

For each file in `services/`, Argo CD makes one app. A new file is a new service. A deleted file removes it.

### 6. The door

```bash file=new-service.sh
#!/usr/bin/env bash
# new-service.sh NAME TEAM : a new service, ready to use
set -euo pipefail
name=${1:?name of the service} team=${2:?name of the team}
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)

# 1. The repository, from the template
cp -R "$here/template" "$work/$name"
cd "$work/$name"
grep -rl -e __NAME__ -e __TEAM__ . | xargs sed -i "s/__NAME__/$name/g; s/__TEAM__/$team/g"
git init -q -b main
git add .
git commit -qm "Start $name from the template"
gh repo create "my-name/$name" --private --source . --push

# 2. The entry in the platform, as a pull request
git clone -q https://github.com/my-name/platform.git "$work/platform"
cd "$work/platform"
git switch -qc "add-$name"
printf 'name: %s\nteam: %s\nimage: ghcr.io/my-name/%s:1.0.0\nsize: small\n' \
  "$name" "$team" "$name" > "services/$name.yaml"
bash check.sh
git add .
git commit -qm "Add the service $name"
git push -qu origin "add-$name"
gh pr create --fill
echo "Done: https://github.com/my-name/$name"
```

```bash
bash new-service.sh finder search
```

## How fast is it?

We measured it on a laptop. Instead of GitHub we used a local Git server.

| Step | Time |
|---|---|
| The script: repository, first commit, pull request | 2 seconds |
| From the merge until two copies answer | 1.5 to 3 minutes |
| Change the chart once, until **all** services have it | about 3.5 minutes |

Most of this time is waiting, because Argo CD asks Git only from time to time. With a webhook it takes seconds.

The last line is the real power. We changed "wait 5 seconds before a stop" to 10 seconds. One line, one commit, and every service in every team was better.

> [!warning] One line can also break every service
> The same power works in the wrong direction. So treat the chart like a product: give it a version, let one friendly team test the new version for a day, and only then give it to all.

## The portal: a door with a face

With 100 services nobody knows who owns what. **Backstage** is a free portal, made by Spotify. It has a **catalog** (what exists, who owns it) and **templates** (make something new).

```screen
cloud: plain
title: Create a new service
path: Backstage > Create > New service
menu: Catalog {1} | *Create | Docs {2} | Search
h: About your service
input: Name = finder {3}
select: Your team = search {4}
p: Size {5}
radio: *small | medium | large
bar: Step 1 of 2 || Back | !Review {6}
h: After Create
table: Step | State
row: (ok) Fill in the template | 1 s
row: (ok) Create the repository | 3 s
row: (wait) Write it into the catalog {7} | running
---
1. **Catalog.** All services with owner, links, state. The most used page. "Who can help me with payments?"
2. **Docs.** The README files of all services in one place, with a search.
3. **Name.** Checked while you type, with the same rule as our schema.
4. **Your team.** Comes from the company login. Later it stands on each server and on each line of the bill.
5. [$] **Size.** The only question about money. Three words, and no list of 700 machine types.
6. **Review.** Shows everything once more. Nothing happened until now.
7. **Into the catalog.** So the new service cannot be forgotten.
```

Behind this page is a file. You will see your script again, step by step:

```yaml file=template.yaml
apiVersion: scaffolder.backstage.io/v1beta3
kind: Template
metadata:
  name: new-service
  title: New service
  description: A web service with tests, a pipeline, a dashboard and an entry in the platform
spec:
  owner: platform
  type: service
  parameters:
    - title: About your service
      required: [name, team]
      properties:
        name:
          title: Name
          type: string
          pattern: "^[a-z][a-z0-9-]{1,30}$"
        team:
          title: Your team
          type: string
          ui:field: OwnerPicker
        size:
          title: Size
          type: string
          enum: [small, medium, large]
          default: small
  steps:
    - id: copy
      name: Fill in the template
      action: fetch:template
      input:
        url: ./template
        values:
          name: ${{ parameters.name }}
          team: ${{ parameters.team }}
    - id: repo
      name: Create the repository
      action: publish:github
      input:
        repoUrl: github.com?owner=my-name&repo=${{ parameters.name }}
    - id: catalog
      name: Write it into the catalog
      action: catalog:register
      input:
        repoContentsUrl: ${{ steps.repo.output.repoContentsUrl }}
        catalogInfoPath: /catalog-info.yaml
  output:
    links:
      - title: The repository
        url: ${{ steps.repo.output.remoteUrl }}
```

And each service tells the catalog who it is:

```yaml file=template/catalog-info.yaml
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: __NAME__
  annotations:
    github.com/project-slug: my-name/__NAME__
    backstage.io/kubernetes-label-selector: app=__NAME__
spec:
  type: service
  lifecycle: production
  owner: __TEAM__
```

Try it on your computer. You need Node 24, Yarn, about 6 GB of memory and some patience:

```bash
npx @backstage/create-app@latest
cd my-backstage-app
yarn start
```

Then open `http://localhost:3000`. We checked both files with the official schemas of Backstage 1.58, but did not run them in a portal.

| Portal | Price | Good to know |
|---|---|---|
| **Backstage** | Free, but it is a **construction kit** in TypeScript | Plan at least one person who cares for it. Updates come each month. |
| **Roadie** | Paid | Backstage, run by others |
| **Port, Cortex, OpsLevel** | Paid | Ready products, quick start, less freedom |
| **A page in your wiki** with a table | Free | Honestly enough for 20 services |

## Databases by self-service

A service without a database is boring. How does a developer get one, without rights in AWS?

| Way | How it feels | Take it if |
|---|---|---|
| **Terraform module** and pull request | The developer adds 5 lines, the pipeline applies it | You already have [Terraform](#/ch/terraform-production). The best start. |
| **Crossplane** | A database is a Kubernetes object: `kind: Database, size: small` | You live in Kubernetes and Argo CD |
| **Operator** in the cluster (for example CloudNativePG) | The database runs in Kubernetes itself | Test environments, or a team with much knowledge |
| **Service Catalog** of AWS | A button in the AWS console | Companies that work mostly in the console |

The rule is the same each time: the developer says **what** ("small, with backup"), the platform decides **how** (which type, which network, encryption on, backup 14 days, delete protection on).

## Fence, not gate

| Gate (slow) | Fence (fast) |
|---|---|
| "Write a ticket, we look on Tuesday" | A check in the pull request, after 10 seconds |
| A meeting before each release | Automatic tests, a canary, a quick way back |
| A PDF with 40 pages of rules | The template already does it right |
| "You are not allowed" | "This is not allowed **because** ..., and this is the way that works" |

Checks belong in two places: in the **pull request** (friendly and early) and in the **cluster** (strict, for those who go around). For the second one see [Kubernetes Security](#/ch/k8s-security).

## Treat it like a product

Developers are your customers. They can leave.

- **Talk to them.** Sit next to a developer for one hour while they make a new service. Say nothing. Write down where they stop.
- **Do not force them.** If the road is good, they come. If nobody comes, the road is bad.
- **Write short docs.** One page: "From zero to online in 30 minutes".
- **Say no.** You cannot support five languages and three clouds with three people.
- **Be reachable.** One chat channel, one person per day who answers.

What do you measure?

| Question | Number |
|---|---|
| Is it quick for new people? | Days until the first change is online |
| Is it easy? | Minutes from "I want a new service" to "it answers" |
| Do they like it? | Share of the services that use the road **freely** |
| Do we deliver well? | The four [DORA](#/ch/what-is-devops) numbers |
| Are we a wall? | Tickets to the platform team per week. The number should go **down**. |

> [!cost] Does it pay off?
> Count hours, not feelings. An example: 60 developers lose 2 hours a week with pipelines and waiting. That is 120 hours a week, or **three full people**. If a platform team of two brings back half of it, you win 60 hours and spend 80. **Not yet!** With 150 developers, you win 150 hours for the same 80. The size decides.

The road also saves on the cloud bill: every service has a team name, a sensible size, and test environments that sleep at night. See [The Cost Routine](#/ch/cost-routine).

## Platform, DevOps, SRE: what is what?

| | The main question | A typical day |
|---|---|---|
| **DevOps** | How do we bring changes to users quickly and safely? A **way of working**. | Pipelines, automation, helping teams |
| **SRE** | Does it stay online? | Goals for uptime, alarms, learning from failures |
| **Platform engineer** | Is it easy for other developers? | Building templates, tools, a portal |

In job ads the words are mixed. The knowledge is 80% the same: Linux, network, containers, Terraform, CI/CD, monitoring. You have it.

## Clean up

```bash
kubectl -n argocd delete applicationset services
kubectl delete namespace orders search
gh auth refresh -s delete_repo # allows you to delete, only once
gh repo delete my-name/finder
```

> [!exercise] Try it yourself
> 1. Add the size `tiny` (25m CPU, 64Mi memory). Which two files do you change?
> 2. A team needs a service that answers only inside of the cluster, and one that is public. How could the service file look?
> 3. A team says: "Your road does not fit, we want Go." What do you do?
>
> **Answers:** 1. `chart/templates/service.yaml` (the list of sizes) and `chart/values.schema.json` (the allowed words). 2. Add one line `public: true`. The chart makes an `HTTPRoute` only if it is set, and the schema gives it the type boolean. The default is not public. 3. Listen first. The chart and the cluster part work for Go already, because they only know a container and a port. Only the template and the test step are for Node. One Go team: they write their own test step. Five Go teams: build a second template.

## Summary

- A platform is one good road with self-service. Developers are the customers.
- Start small: a template, a shared pipeline, a chart, and a script as the door.
- The developer writes **what** in a few lines. The platform knows **how**.
- Fences in the pull request are better than gates with tickets.
- One change reaches all services. That is great power, so use versions and test with one team.
- A portal comes last, when you have so many services that nobody knows them all.

```quiz
Q: A company with 8 developers wants to install Backstage. Good idea?
A: Not yet. A template repository and a README are enough. The portal needs a person who cares for it.
Q: What is a golden path?
A: The recommended, well supported way to build and run a service. You may leave it, but then you carry the work yourself.
Q: Why do developers write "size: small" and not CPU and memory?
A: Everybody understands it, wrong values are impossible, and the platform team can change the meaning for all services in one place.
```
