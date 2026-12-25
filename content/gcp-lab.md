# Google Cloud Hands-On: Your First Hour

You will put a container online, store a file, create a server, and then delete the whole project. With the free trial this costs nothing.

## What you build

```arch
title: One project with three things in it
size: 5.6x1.9
group: "Project: book-lab-4821" 1.4,0 4.2x1.9 k8s
node: u "You" 0,0.5 user:blue
node: r "Cloud Run|a web app" 1.8,0.5 containers:gcp
node: s "Cloud Storage|a file" 3.1,0.5 bucket:gcp
node: v "Compute Engine|a server" 4.4,0.5 server:gcp
edge: u > r "HTTPS"
```

## Step 1: a project and Cloud Shell

1. Go to `console.cloud.google.com`.
2. Click the project picker at the top, then **New project**. Name: `book-lab`.
3. Select the new project.
4. Press the icon **Activate Cloud Shell** at the top right.

Now set some values. Use your own project ID:

```bash
PROJECT=book-lab-4821
REGION=us-central1
gcloud config set project $PROJECT
gcloud config set run/region $REGION
```

`gcloud` commands have this form:

```text
gcloud  run      deploy    hello --region us-central1
        what?    do what?  details
```

## Step 2: a budget

Open **Billing**, then **Budgets & alerts**, then **Create budget**:

```screen
cloud: gcp
path: Billing > Budgets & alerts > Create budget
region: book-lab
title: A budget with email alerts
panel: Scope
input: Name = lab-budget
select: Time range = Monthly
select: Projects = book-lab {1}
panel: Amount
select: Budget type = Specified amount {2}
input: Target amount = $10
panel: Actions
table: Percent of budget | Amount | Trigger on
row: 50 % | $5 | Actual {3}
row: 100 % | $10 | Forecasted {4}
check: *Email alerts to billing admins and users {5}
buttons: Cancel | !Finish
---
1. **Projects.** Watch only this project, or leave all projects selected.
2. **Specified amount.** A fixed number. The other choice compares with last month.
3. **Actual.** Email when you really spent $5.
4. [+] **Forecasted.** Email when Google thinks that you will reach $10 this month.
5. [!] **Email alerts.** Without this check mark, nobody gets an email.
```

## Step 3: a container online in one minute

First turn on the service. Then deploy a sample container from Google:

```bash
gcloud services enable run.googleapis.com

gcloud run deploy hello \
  --image us-docker.pkg.dev/cloudrun/container/hello \
  --region $REGION \
  --allow-unauthenticated
```

```output
Service [hello] revision [hello-00001-abc] has been deployed and is serving 100 percent of traffic.
Service URL: https://hello-123456789012.us-central1.run.app
```

Open the address. It has HTTPS, it grows by itself, and when nobody visits it runs zero containers and costs nothing.

`--allow-unauthenticated` means that everybody may open it. Leave it out for a private service.

> [!tip] Your own code, without a Dockerfile
> Go to the folder of a Node.js, Python, Go or Java app and run `gcloud run deploy my-app --source .`. Google builds the container for you.

In the console, the same form looks like this:

```screen
cloud: gcp
path: Cloud Run > Services > Create service
region: book-lab
title: Deploy a container in the console
panel: Configure
radio: *Deploy one revision from an existing container image {1} | Continuously deploy from a repository {2}
input: Container image URL = us-docker.pkg.dev/cloudrun/container/hello
input: Service name = hello
select: Region = us-central1 (Iowa)
panel: Authentication
radio: *Allow public access {3} | Require authentication
panel: Service scaling
radio: *Auto scaling | Manual scaling
input: Minimum number of instances = 0 {4}
input: Maximum number of instances = 3 {5}
buttons: Cancel | !Create {6}
---
1. **Existing container image.** You already have an image. Google only runs it.
2. **From a repository.** Connect GitHub. Each push builds and deploys a new version.
3. [!] **Allow public access.** Everybody on the internet can open it. Right for a website, wrong for an internal tool.
4. [$] **Minimum 0.** Costs nothing when idle, but the first visitor waits a moment. With 1, there is no waiting, and you pay all day.
5. [+] **Maximum.** A limit for your bill. If a robot sends a million requests, only 3 containers run.
6. **Create.** The service is online after about a minute.
```

## Step 4: store a file

```bash
gcloud storage buckets create gs://$PROJECT-photos \
  --location $REGION --uniform-bucket-level-access

echo "hello google" > hello.txt
gcloud storage cp hello.txt gs://$PROJECT-photos/
gcloud storage ls gs://$PROJECT-photos/
```

Old guides use a command named `gsutil`. `gcloud storage` is newer and faster.

## Step 5: a small server

```bash
gcloud services enable compute.googleapis.com

gcloud compute instances create web-1 \
  --zone $REGION-a \
  --machine-type e2-micro \
  --image-family debian-12 --image-project debian-cloud
```

Connect to it. Google makes the SSH key for you:

```bash
gcloud compute ssh web-1 --zone $REGION-a
```

> [!note] Zone, not only region
> In Google Cloud you say the **zone** (`us-central1-a`) when you create a server. In AWS you choose a subnet, and the subnet decides the zone.

## Step 6: clean up

Delete the whole project:

```bash
gcloud projects delete $PROJECT
```

Everything stops now. For 30 days you can change your mind with `gcloud projects undelete`.

If you want to keep the project, delete the parts:

```bash
gcloud run services delete hello --region $REGION
gcloud compute instances delete web-1 --zone $REGION-a
gcloud storage rm --recursive gs://$PROJECT-photos
```

## Compare the three clouds

| Task | AWS | Azure | Google Cloud |
|---|---|---|---|
| Command | `aws` | `az` | `gcloud` |
| Log in | `aws login` | `az login` | `gcloud auth login` |
| Folder for a lab | A separate account, or tags | Resource group | Project |
| Easiest way for a container | ECS Express Mode | Container Apps | Cloud Run |
| Delete all | Delete the stacks one by one | `az group delete` | `gcloud projects delete` |

> [!exercise] Same thing, new name
> Deploy a second Cloud Run service with your own image. Then write down which AWS services you would need for the same result. Look at [Same Service, Three Names](#/ch/service-map).
>
> **Answers:** Cloud Run is closest to ECS with Fargate and a load balancer, or to Lambda with a container image. The image is in Artifact Registry, in AWS in ECR. The logs are in Cloud Logging, in AWS in CloudWatch Logs. The big difference: Cloud Run gives you an HTTPS address at once and goes down to zero. Fargate does not do this by itself.

## Summary

- Make a project for each experiment, and delete the project after.
- Enable the API of a service first.
- Cloud Run puts a container online with one command and costs nothing when idle.
- Set a maximum number of instances to protect your bill.

```quiz
Q: What does minimum instances = 0 mean in Cloud Run?
A: When nobody uses the app, no container runs and you pay nothing. The first request waits a little.
Q: A command says "API not enabled". What do you do?
A: Turn it on with gcloud services enable and the name of the service.
Q: How do you delete everything from a lab in Google Cloud?
A: Delete the project.
```
