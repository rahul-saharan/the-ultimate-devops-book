# Google Cloud: How It Works and the Basic Services

**Google Cloud** (many people say **GCP**, Google Cloud Platform) runs on the same network as Google Search and YouTube. It is the third largest cloud. Data teams like it for **BigQuery**, developers like it for **Cloud Run**, and Kubernetes was born at Google.

## Projects are everything

In Google Cloud, the most important word is **project**. Everything lives in a project: servers, files, databases, permissions.

```arch
title: How Google Cloud is organized
size: 5.6x4.3
group: "Organization: your company" 0,0 5.6x4.3 soft
group: "Project: shop-test" 0.25,1.55 2.45x2.6 k8s
group: "Project: shop-prod" 2.9,1.55 2.45x2.6 k8s
node: bill "Billing account|has your card" 2.3,0.35 money:gcp
node: a "Cloud Run" 0.45,2 containers:gcp
node: b "Cloud SQL" 1.5,2 db:gcp
node: c "Cloud Storage" 1,3.1 bucket:gcp
node: d "Cloud Run" 3.1,2 containers:gcp
node: e "Cloud SQL" 4.15,2 db:gcp
node: f "Cloud Storage" 3.6,3.1 bucket:gcp
```

- A project has a **name** (any text), and an **ID** that is unique in the world, such as `shop-test-4821`. Commands use the ID.
- One **billing account** can pay for many projects.
- Delete a project, and everything in it stops. For 30 days you can still get it back.

> [!key] One project for each thing
> Make a new project for each experiment and for each environment (test, production). It is free, it is fast, and cleaning up is easy.

## The console

```screen
cloud: gcp
path: Welcome
region: My First Project {1}
title: The Google Cloud console
bar: Welcome || Activate Cloud Shell {2}
panel: You are working in project shop-test
info: Project number = 123456789012
info: Project ID = shop-test-4821 {3}
panel: Quick access
tiles: APIs & Services {4} | IAM & Admin {5} | Billing {6} | Compute Engine | Cloud Storage | Cloud Run
---
1. [!] **Project picker.** Always look here first. Google Cloud shows only the things of **one** project. If something is missing, you are in the wrong project.
2. **Activate Cloud Shell.** A terminal in your browser. The `gcloud` command is ready to use, and it is free.
3. **Project ID.** Copy this. You need it in almost every command.
4. **APIs & Services.** In Google Cloud, a service must be turned on before the first use. If you see "API not enabled", go here or press the **Enable** button.
5. **IAM & Admin.** Who may do what in this project.
6. [$] **Billing.** Costs, budgets and the account that pays.
```

## Twelve services to know

| Service | What it does | Like in AWS |
|---|---|---|
| **Compute Engine** | Virtual servers | EC2 |
| **Cloud Run** | Run a container. Goes to zero when nobody uses it. | ECS with Fargate, and Lambda |
| **Cloud Run functions** | Run small code on events | Lambda |
| **GKE** | Kubernetes | EKS |
| **Cloud Storage** | Files of any size | S3 |
| **Cloud SQL** | PostgreSQL, MySQL, SQL Server | RDS |
| **Firestore** | NoSQL for web and mobile apps | DynamoDB |
| **BigQuery** | Ask questions with SQL about very large data | Athena and Redshift |
| **VPC** | Your network. One VPC covers **all** regions. | VPC (one Region) |
| **Pub/Sub** | Messages and events | SQS and SNS |
| **Artifact Registry** | Container images and packages | ECR |
| **Cloud Logging and Monitoring** | Logs, metrics, alerts | CloudWatch |

> [!tip] Two services to try first
> **Cloud Run** is one of the easiest ways in any cloud to put a container online. **BigQuery** lets you search public data sets with SQL in minutes, and the first 1 TiB of queries each month is free.

## Permissions

The sentence is the same as in Azure: **who** gets **which role** on **what**.

> `anna@example.com` gets the role **Storage Object Viewer** on the project **shop-test**.

There are three kinds of roles:

| Kind | Example | Use it? |
|---|---|---|
| **Basic** | Owner, Editor, Viewer | Too wide. Only for small private tests. |
| **Predefined** | Cloud Run Admin, Storage Object Viewer | Yes, start here |
| **Custom** | Your own list | When the ready ones do not fit |

Programs use a **service account**. It is an identity for a machine, with an email address such as `web@shop-test-4821.iam.gserviceaccount.com`.

> [!mistake] Downloading a service account key
> The console lets you create a JSON key file. If it gets into GitHub, strangers can use your project. Connect the service account to your server or Cloud Run service, and no file is needed.

## How you pay

- Per second for servers, per GB for storage, per request for serverless.
- **Free trial:** $300 for 90 days. During the trial Google does not charge your card. You must press a button to change to a paid account.
- **Always free**, each month:

| Service | Free amount |
|---|---|
| Compute Engine | One `e2-micro` server in `us-west1`, `us-central1` or `us-east1`, with a 30 GB standard disk |
| Cloud Run | 2 million requests |
| Cloud Storage | 5 GB in US regions |
| BigQuery | 1 TiB of queries and 10 GiB of storage |
| Cloud Build | 2,500 build minutes |
| GKE | The management fee of one zonal or Autopilot cluster |

- Some servers become cheaper **automatically** when they run most of the month. This is a *sustained use discount*. Not all server types have it: E2, for example, does not.

> [!cost] Budgets
> A normal budget sends emails and does not stop anything. For some services Google also has a **spend cap budget**, which can stop the use in a project when the limit is reached. Check whether your service supports it.

> [!exercise] Think in projects
> 1. You open the console and your server is gone. Nobody deleted it. What is the first thing to look at?
> 2. You want one network for servers in Europe and in Asia. How many VPCs do you need in Google Cloud, and how many in AWS?
> 3. Your pipeline needs to deploy to Cloud Run. A guide says: "Download the JSON key of the service account." What do you do?
> 4. You try a service from a tutorial and get the error `API has not been used in project …`. Is your account broken?
>
> **Answers:** 1. The project picker at the top. You are probably in another project. 2. In Google Cloud one, because a VPC is global and only its subnets belong to a region. In AWS two, one for each Region, plus a connection. 3. Do not download it. Use Workload Identity Federation: the pipeline proves who it is, and gets a login for a short time. 4. No. You must switch on the API of this service one time for each project. The message has a link to the right page.

## Summary

- Everything lives in a project. Look at the project picker first.
- Turn on the API of a service before you use it.
- Cloud Run for containers and BigQuery for data are the stars.
- Use predefined roles, and do not download service account keys.

```quiz
Q: You cannot find your bucket in the Google Cloud console. What do you check first?
A: The project picker at the top. You may be in another project.
Q: What is different about a VPC in Google Cloud and in AWS?
A: In Google Cloud one VPC covers all regions. In AWS a VPC lives in one Region.
Q: What is a service account?
A: An identity for a program or server, not for a person.
```
