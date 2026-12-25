# Deploy to Every Cloud From CI

The test is green and the image is stored. Now comes the last station: put it online. This chapter has a ready recipe for each place: your own server, AWS, Azure, Google Cloud, Kubernetes, and the small platforms.

The examples use GitHub Actions. On GitLab, Bitbucket or Azure Pipelines, the commands are the same. Only the login part looks different.

## The most important question: how does the pipeline log in?

Your pipeline must have rights in your cloud. There are two ways:

| | Long-term key | OIDC |
|---|---|---|
| What is it? | A password, saved as a secret | A short ticket, new for each run |
| If somebody steals it | Works for years | Useless after some minutes |
| Do you have to change it? | Every few months | Never |
| Use it for | Only if there is no other way | **Everything that can do it** |

```arch
title: Login without a password (OIDC)
size: 6x2.9
node: g "Your pipeline" 0.3,0.6 git:orange
node: i "GitHub|signs the ticket" 0.3,1.7 key:purple
node: c "Cloud login|AWS, Azure, Google" 2.7,0.6 shield:blue
node: r "Your app|deploy" 5,0.6 cloud:green
edge: i > g "ticket"
edge: g > c "shows the ticket"
edge: c > r "15 to 60 minutes"
step: i > g | GitHub gives the job a signed ticket: "This is the repository `my-name/shop`, branch `main`."
step: g > c | The pipeline shows the ticket to the cloud.
step: c | The cloud checks the signature, and then your rule: only **this** repository, only **this** branch.
step: c > r | It gives back rights that end after a short time. Nothing is saved anywhere.
```

You set it up **once** for each cloud. The rule about the repository is the lock on the door. New repositories have numbers in the name of the ticket. Get your exact line with the GitHub CLI, you need it below:

```bash
gh api repos/my-name/shop \
  --jq '"repo:\(.owner.login)@\(.owner.id)/\(.name)@\(.id):ref:refs/heads/main"'
```

```output
repo:my-name@123456/shop@456789:ref:refs/heads/main
```

> [!note] If a job uses an environment
> With `environment: production` in the job, the ticket ends with `:environment:production`, and not with the branch. The rule in the cloud must say exactly the same. This is the most common reason for a failed login.

## 1. Your own server, with SSH

For a VPS, an EC2 server or a computer at home. The server needs Docker, and a `compose.yaml` that says `image: ghcr.io/my-name/shop:${VERSION}`.

**Once, on the server:** make a user only for deploys, and a key only for this job:

```bash
sudo adduser --disabled-password --gecos "" deploy
sudo usermod -aG docker deploy
ssh-keygen -t ed25519 -f deploy_key -N "" -C "github-deploy"
sudo install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
sudo install -m 600 -o deploy -g deploy deploy_key.pub /home/deploy/.ssh/authorized_keys
ssh-keyscan -t ed25519 shop.example.com
```

Save three secrets in GitHub: `SSH_KEY` (the file `deploy_key`), `SSH_HOST`, and `SSH_KNOWN_HOSTS` (the output of the last command). Then delete `deploy_key` from your computer.

```yaml file=.github/workflows/server.yaml
name: deploy to my server
on:
  push:
    branches: [main]
permissions:
  contents: read
concurrency: production
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    timeout-minutes: 10
    env:
      HOST: ${{ secrets.SSH_HOST }}
    steps:
      - uses: actions/checkout@v7
      - name: Prepare SSH
        run: |
          install -d -m 700 ~/.ssh
          echo "${{ secrets.SSH_KEY }}" > ~/.ssh/id_ed25519
          echo "${{ secrets.SSH_KNOWN_HOSTS }}" > ~/.ssh/known_hosts
          chmod 600 ~/.ssh/id_ed25519
      - name: Deploy
        run: |
          scp compose.yaml "deploy@$HOST:shop/compose.yaml"
          ssh "deploy@$HOST" "cd shop && echo VERSION=$GITHUB_SHA > .env \
            && docker compose pull -q && docker compose up -d --wait --wait-timeout 60"
```

`--wait` waits until the health checks of your containers are green, and gives an error if not. To go back, run the workflow of an older commit again.

> [!warning] A user in the group docker is like root
> Whoever has this key owns the server. Keep it only in the environment `production`, and let the firewall accept SSH only where you need it. A safer way for a server without an open SSH port is a self-hosted runner, or a [tunnel](#/ch/home-cloud).

## 2. AWS

**Once:** the OIDC provider and a role. The complete steps are in [CI/CD: Deploy Without Fear](#/ch/cicd). In short:

```bash
aws iam create-open-id-connect-provider \
  --url https://token.actions.githubusercontent.com --client-id-list sts.amazonaws.com
```

Then a role with the trust rule for your repository, and small rights for the job. Every AWS job begins with this login:

```yaml file=.github/workflows/aws.yaml
name: deploy to aws
on:
  push:
    branches: [main]
permissions:
  id-token: write
  contents: read
concurrency: production
jobs:
  deploy:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: arn:aws:iam::111122223333:role/github-deploy
          aws-region: us-east-1
      - run: ./deploy.sh
```

What is in `deploy.sh`? It depends on the service:

| Target | Commands |
|---|---|
| **Website** (S3 and CloudFront) | `aws s3 sync dist/ s3://my-site --delete`, then `aws cloudfront create-invalidation --distribution-id E1EXAMPLE --paths "/*"` |
| **Lambda** (zip) | `aws lambda update-function-code --function-name orders --zip-file fileb://app.zip --publish` |
| **Lambda** (container) | `aws lambda update-function-code --function-name orders --image-uri "$IMAGE" --publish` |
| **ECS Fargate** | The two actions `amazon-ecs-render-task-definition` and `amazon-ecs-deploy-task-definition`. See [Project 6](#/ch/project-container-pipeline). |
| **CloudFormation** or **SAM** | `aws cloudformation deploy --stack-name shop --template-file app.yaml` |
| **EC2 servers** | `aws ssm send-command` to all servers with one tag, or a new AMI with an instance refresh |
| **EKS** | `aws eks update-kubeconfig --name shop`, then as in part 5 |

> [!mistake] The command is done, but the deploy is not
> `aws ecs update-service` returns after one second. The new version may still crash after that, and your pipeline is green. Always wait and check: `aws ecs wait services-stable --cluster shop --services api`, then a smoke test.

## 3. Azure

**Once:** an app registration that trusts your repository.

```bash
APP=$(az ad app create --display-name github-shop --query appId -o tsv)
az ad sp create --id "$APP"

cat > cred.json <<'JSON'
{
  "name": "main",
  "issuer": "https://token.actions.githubusercontent.com",
  "subject": "repo:my-name@123456/shop@456789:ref:refs/heads/main",
  "audiences": ["api://AzureADTokenExchange"]
}
JSON
az ad app federated-credential create --id "$APP" --parameters cred.json

SUB=$(az account show --query id -o tsv)
az role assignment create --assignee "$APP" --role Contributor \
  --scope "/subscriptions/$SUB/resourceGroups/shop-rg"
echo "client: $APP  tenant: $(az account show --query tenantId -o tsv)  subscription: $SUB"
```

Save the three values as **variables** in GitHub. They are not secret. The rights are only for one resource group.

```yaml file=.github/workflows/azure.yaml
name: deploy to azure
on:
  push:
    branches: [main]
permissions:
  id-token: write
  contents: read
concurrency: production
jobs:
  deploy:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: azure/login@v2
        with:
          client-id: ${{ vars.AZURE_CLIENT_ID }}
          tenant-id: ${{ vars.AZURE_TENANT_ID }}
          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
      - name: Update the container app
        run: |
          az containerapp update -g shop-rg -n shop \
            --image "ghcr.io/my-name/shop:$GITHUB_SHA" \
            --query properties.configuration.ingress.fqdn -o tsv
```

| Target | Command |
|---|---|
| **Container Apps** | `az containerapp update` (above) |
| **App Service** | `az webapp deploy -g shop-rg -n shop --src-path app.zip`, or the action `azure/webapps-deploy` |
| **Functions** | `az functionapp deployment source config-zip -g shop-rg -n shop --src app.zip` |
| **Static Web Apps** | The portal writes a workflow file for you when you connect the repository |
| **AKS** | `az aks get-credentials -g shop-rg -n shop`, then as in part 5 |

## 4. Google Cloud

**Once:** a *workload identity pool* that trusts GitHub, and a service account that the pipeline may use.

```bash
PROJECT=$(gcloud config get-value project)
NUMBER=$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')

gcloud iam workload-identity-pools create github --location=global
gcloud iam workload-identity-pools providers create-oidc github \
  --location=global --workload-identity-pool=github \
  --issuer-uri="https://token.actions.githubusercontent.com/" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository" \
  --attribute-condition="assertion.repository_id == '456789' && assertion.ref == 'refs/heads/main'"

gcloud iam service-accounts create deployer
SA="deployer@$PROJECT.iam.gserviceaccount.com"
for role in roles/run.developer roles/iam.serviceAccountUser roles/artifactregistry.writer; do
  gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$SA" --role="$role"
done
gcloud iam service-accounts add-iam-policy-binding "$SA" --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/github/attribute.repository/my-name/shop"
```

`--attribute-condition` is the lock. `456789` is the number of your repository, from the command at the start.

```yaml file=.github/workflows/google.yaml
name: deploy to google
on:
  push:
    branches: [main]
permissions:
  id-token: write
  contents: read
concurrency: production
jobs:
  deploy:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: google-github-actions/auth@v3
        with:
          workload_identity_provider: projects/123456789012/locations/global/workloadIdentityPools/github/providers/github
          service_account: deployer@my-project.iam.gserviceaccount.com
      - id: deploy
        uses: google-github-actions/deploy-cloudrun@v3
        with:
          service: shop
          region: us-central1
          image: us-central1-docker.pkg.dev/my-project/apps/shop:${{ github.sha }}
      - run: curl -fsS "${{ steps.deploy.outputs.url }}/health"
```

| Target | How |
|---|---|
| **Cloud Run** | The action above, or `gcloud run deploy shop --image "$IMAGE" --region us-central1` |
| **Cloud Run functions** | `gcloud functions deploy` |
| **Firebase Hosting** | `npx firebase-tools deploy --only hosting` |
| **GKE** | `gcloud container clusters get-credentials shop --location us-central1`, then as in part 5 |

> [!tip] A new version without visitors
> `gcloud run deploy --no-traffic --tag next` starts the new version under its own address. Test it there, and then send the users: `gcloud run services update-traffic shop --to-latest`.

## 5. Any Kubernetes cluster

There are two directions, and this is an important decision:

| | **Push:** the pipeline goes to the cluster | **Pull:** the cluster looks at Git (GitOps) |
|---|---|---|
| Who has the rights? | The CI service needs a key for the cluster | Nobody outside. The cluster reads Git. |
| Is the cluster private? | Difficult | No problem |
| Somebody changed something by hand | Nobody notices | Argo CD shows it, and can repair it |
| Go back | Run an old pipeline | `git revert` |
| Good for | One small cluster, learning | Teams and production |

**Push** in its simplest form:

```yaml file=.github/workflows/k8s.yaml
name: deploy to kubernetes
on:
  push:
    branches: [main]
permissions:
  contents: read
concurrency: production
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: azure/setup-helm@v5
      - name: Log in to the cluster
        run: |
          install -m 600 /dev/null "$RUNNER_TEMP/kube"
          echo "${{ secrets.KUBECONFIG }}" > "$RUNNER_TEMP/kube"
          echo "KUBECONFIG=$RUNNER_TEMP/kube" >> "$GITHUB_ENV"
      - run: |
          helm upgrade --install shop ./chart --namespace shop --create-namespace \
            --set image.tag="$GITHUB_SHA" --rollback-on-failure --timeout 5m
```

`--rollback-on-failure` goes back by itself, if the new Pods do not become ready. In Helm 3, this option was called `--atomic`.

**Pull** is what most companies want today. The pipeline only changes **one line in Git**, the version, and Argo CD does the rest. We build it completely in [One App 3: GitOps](#/ch/one-app-3).

## 6. Small platforms

| Platform | In the pipeline | Secret |
|---|---|---|
| **Vercel** | `npx vercel deploy --prod --token "$VERCEL_TOKEN"` | Token |
| **Netlify** | `npx netlify-cli deploy --prod --dir dist` | `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID` |
| **Cloudflare** | The action `cloudflare/wrangler-action@v4` with `command: deploy` | API token |
| **Fly.io** | `flyctl deploy --remote-only` | `FLY_API_TOKEN` |
| **Render** | `curl -fsS "$RENDER_DEPLOY_HOOK"` | The address itself is the secret |
| **GitHub Pages** | `actions/upload-pages-artifact` and `actions/deploy-pages` | None |

## Test first, then production

Real teams deploy the same image two times:

```yaml file=.github/workflows/two-steps.yaml
name: test, then production
on:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  test-env:
    runs-on: ubuntu-latest
    environment: test
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - run: ./deploy.sh "$GITHUB_SHA"
        env:
          TARGET: ${{ vars.TARGET }}
      - run: ./smoke.sh "${{ vars.URL }}"

  production:
    needs: test-env
    runs-on: ubuntu-latest
    environment: production
    concurrency: production
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - run: ./deploy.sh "$GITHUB_SHA"
        env:
          TARGET: ${{ vars.TARGET }}
      - run: ./smoke.sh "${{ vars.URL }}"
```

`TARGET` and `URL` have the same name in both environments, but another value. If you add a **required reviewer** to the environment `production`, the pipeline waits there until a person says yes.

## If the login fails

| Message | Look at |
|---|---|
| AWS: `Not authorized to perform sts:AssumeRoleWithWebIdentity` | The `sub` line in the trust policy. Branch or environment? With or without numbers? |
| AWS: `Could not load credentials from any providers` | `permissions: id-token: write` is missing |
| Azure: `AADSTS70021` or `AADSTS700213` "No matching federated identity record" | The `subject` in `cred.json` must be the same, letter by letter |
| Google: `Unauthorized … rejected by the attribute condition` | Number of the repository, or the branch |
| `denied` when you push an image | `packages: write` for GitHub, or the role of the registry |

> [!exercise] The smallest real deploy
> Take a small website, and publish it with GitHub Pages **from a workflow**. You need no cloud account and no secret. Then add one test that must be green before the deploy job starts (`needs: test`).
>
> **What to look for:** In the settings of the repository, under **Pages**, the source must be **GitHub Actions**. The deploy job needs `permissions: pages: write` and `id-token: write`. If the test is red, the deploy job shows "skipped", and the old page stays online. This is exactly what you want.

## Summary

- Set up OIDC once for each cloud. Then no key is stored.
- The rule about repository and branch is the lock. Make it narrow.
- After the deploy, **wait** until the new version is healthy, then run a smoke test.
- For Kubernetes in a team, let the cluster pull from Git.
- The same image goes to test, and then to production.

```quiz
Q: Why is OIDC safer than an access key in the secrets of GitHub?
A: Nothing is stored. Each run gets rights for some minutes, and only for one repository and branch.
Q: Your pipeline is green, but the new ECS version crashes. What was missing?
A: The pipeline did not wait until the service was stable, and it had no smoke test.
Q: What is the difference between push and pull deploys in Kubernetes?
A: Push: the pipeline has a key and changes the cluster. Pull: a tool inside the cluster reads Git and changes the cluster itself.
```
