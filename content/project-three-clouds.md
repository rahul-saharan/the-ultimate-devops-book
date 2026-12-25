# Project 10: One App on Three Clouds

You put **the same container** online on AWS, Azure and Google Cloud. In one evening you see what is the same, what is different, and which one you like. In an interview, this sentence is gold: "I have run the same app on all three."

| | |
|---|---|
| **Time** | 90 minutes |
| **Cost** | Azure and Google: $0. AWS: about 5 cents per hour. |
| **You need** | An account on each cloud. See [Azure](#/ch/azure-lab) and [Google Cloud](#/ch/gcp-lab). |
| **You learn** | A public image, three CLIs, and how to compare fairly |

```arch
title: One image, three homes
size: 6.2x4.2
node: d "You|docker push" 0,1.6 laptop:blue
node: r "GitHub registry|one public image" 1.7,1.6 package:purple
node: a "ECS Express Mode|AWS" 4,0.1 fargate
node: z "Container Apps|Azure" 4,1.6 containers:azure
node: g "Cloud Run|Google Cloud" 4,3.1 containers:gcp
edge: d > r
edge: r > a
edge: r > z
edge: r > g
step: d > r | Build the image one time, for Intel **and** Arm, and push it to a public registry.
step: r > a | AWS makes a load balancer, HTTPS and a service with at least one container.
step: r > z | Azure makes an environment and an address. With no visitors, it goes down to zero.
step: r > g | Google makes an address with HTTPS in some seconds. It also goes down to zero.
```

## Step 1: the image

```javascript file=three-clouds/server.js
const http = require("node:http");
const os = require("node:os");

const start = Date.now();
const cloud = process.env.CLOUD ?? "my laptop";
const port = Number(process.env.PORT ?? 8080);

http
  .createServer((req, res) => {
    const facts = {
      cloud,
      cpu: os.arch(),
      memory_mb: Math.round(os.totalmem() / 1024 / 1024),
      seconds_alive: Math.round((Date.now() - start) / 1000),
    };
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(facts) + "\n");
  })
  .listen(port, () => console.log(`${cloud}: port ${port}`));

process.on("SIGTERM", () => process.exit(0));
```

```dockerfile file=three-clouds/Dockerfile
FROM node:24-slim
COPY server.js /app/server.js
USER node
CMD ["node", "/app/server.js"]
```

The app reads the port from `PORT`. Cloud Run sets it by itself. It is a good habit for every container.

Push it to the GitHub registry (**GHCR**). Use your own GitHub name, in small letters:

```bash
IMAGE=ghcr.io/my-name/three-clouds:v1

echo "$GITHUB_TOKEN" | docker login ghcr.io -u my-name --password-stdin
docker buildx build --platform linux/amd64,linux/arm64 -t $IMAGE --push .
```

The token needs the right `write:packages`. After the first push, open the package on GitHub, then **Package settings**, and change it to **Public**. A public image never contains secrets!

> [!tip] Several platforms at once
> If buildx says that it does not support several platforms, run `docker buildx create --use` first.

## Step 2: Google Cloud

```bash
gcloud run deploy three-clouds --image $IMAGE --region us-central1 \
  --set-env-vars CLOUD=google --allow-unauthenticated --max-instances 2
```

```output
Service URL: https://three-clouds-123456789012.us-central1.run.app
```

> [!note] If Cloud Run does not accept the address
> It loads public images from Docker Hub directly. For other registries, it wants a **remote repository** in Artifact Registry. Then it is easier to push there: `gcloud run deploy --source .` builds and saves the image for you.

## Step 3: Azure

```bash
az group create --name three-clouds --location eastus
az containerapp up --name three-clouds --resource-group three-clouds \
  --location eastus --image $IMAGE --ingress external --target-port 8080 \
  --env-vars CLOUD=azure
```

At the end, you see the address `https://three-clouds.....eastus.azurecontainerapps.io`.

## Step 4: AWS

If you did not use ECS Express Mode before, make the two roles first. The easy way: open **Amazon ECS, Express mode** in the console, and let it create them. Then:

```bash
aws ecs create-express-gateway-service \
  --service-name three-clouds \
  --execution-role-arn arn:aws:iam::111122223333:role/ecsTaskExecutionRole \
  --infrastructure-role-arn arn:aws:iam::111122223333:role/ecsInfrastructureRoleForExpressServices \
  --primary-container "{\"image\":\"$IMAGE\",\"containerPort\":8080,
    \"environment\":[{\"name\":\"CLOUD\",\"value\":\"aws\"}]}" \
  --health-check-path /
```

It takes some minutes, because AWS builds a load balancer. The address is in the answer, under `ingressPaths`.

## Step 5: compare

```bash
for URL in https://google-address https://azure-address https://aws-address; do
  curl -s $URL
  curl -s -o /dev/null -w "  %{time_total} seconds\n" $URL
done
```

Now wait 20 minutes, and ask again. Two clouds have stopped your container, and must start it again. This is a **cold start**. Look at `seconds_alive`.

Write your own numbers into this table:

| Question | AWS | Azure | Google |
|---|---|---|---|
| How many minutes until the address worked? | | | |
| How many commands? | | | |
| First answer after 20 minutes of sleep | | | |
| How easy was it to find the logs? | | | |
| What runs when nobody visits? | Load balancer and 1 container | Nothing | Nothing |

### And the money?

| | AWS ECS Express | Azure Container Apps | Google Cloud Run |
|---|---|---|---|
| No visitors at all | About $30 a month | $0 | $0 |
| Free each month | Nothing | 180,000 vCPU-seconds, 2 million requests | 180,000 vCPU-seconds, 2 million requests |
| Busy all day | Similar on all three | | |

> [!key] What this shows
> For a small app that sleeps a lot, Cloud Run and Container Apps are cheaper than ECS. On AWS, the service with the same idea is **Lambda**: it also costs nothing when it sleeps. So do not ask "Which cloud is cheaper?". Ask "Which **service** fits to my traffic?".

## Step 6: find the logs

A good engineer finds the logs in one minute, on any cloud:

```bash
gcloud run services logs read three-clouds --region us-central1 --limit 5
az containerapp logs show --name three-clouds --resource-group three-clouds --tail 5
aws logs describe-log-groups --query 'logGroups[?contains(logGroupName, `three-clouds`)].logGroupName'
```

## Clean up

```bash
gcloud run services delete three-clouds --region us-central1 --quiet
az group delete --name three-clouds --yes
aws ecs delete-express-gateway-service \
  --service-arn arn:aws:ecs:us-east-1:111122223333:service/default/three-clouds
```

Look in the EC2 console under **Load Balancers**. The load balancer must be gone too. It is the expensive part.

> [!exercise] Write about it
> Write a page with your table, and two sentences for each cloud: what was good, what was bad. Put it into the README. Many people say "I know several clouds". You can **show** it.
>
> **Two sentences that help an employer:** "Google Cloud Run was the fastest way: from the image to an HTTPS address in three minutes. In Azure, the resource group made cleaning up easy, but the names of the services took me the longest." Say what **you** measured, not what a blog says.

## Summary

- A container runs everywhere. The commands around it are different.
- Read the port from `PORT`, and the settings from the environment.
- Cloud Run and Container Apps go to zero. ECS Express always keeps a load balancer.
- Compare services, not clouds.

```quiz
Q: What is a cold start?
A: The first request after a pause must wait, because the container has to start again.
Q: Why build for amd64 and arm64?
A: You do not know which processors a service uses. With both in one image, it runs everywhere.
Q: An app gets five visitors a day. Which kind of service is the cheapest?
A: One that goes down to zero: Cloud Run, Container Apps or Lambda.
```
