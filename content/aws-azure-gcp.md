# AWS, Azure and Google Cloud Compared

Three companies sell most of the cloud in the world. This chapter shows you how they differ, and helps you to choose the one to learn first.

> [!key] The short answer
> They sell **the same eight blocks** with different names. Learn **one** of them well. The second one then takes weeks, not years.

## Who is how big?

The research company Synergy looks at this every three months. Its numbers for July to September 2026:

| Cloud | Owner | Share of the world market | Started |
|---|---|---|---|
| **AWS** | Amazon | About 26% | 2006 |
| **Azure** | Microsoft | About 19% | 2010 |
| **Google Cloud** (GCP) | Google | About 16% | 2008 |
| All others together | Oracle, Alibaba and many more | About 39% | |

AWS is still the largest. Microsoft and Google grow faster.

## What is each one known for?

| | AWS | Azure | Google Cloud |
|---|---|---|---|
| **Strong at** | The most services, the most guides and answers online | Companies that use Microsoft: Windows, Office, Active Directory | Data, AI and Kubernetes (Google invented it) |
| **Loved by** | Startups, web companies, everyone | Large companies, governments, schools | Data teams, AI teams, developers |
| **Hard part** | Many choices, and a confusing console | Names change often, the portal is full | Fewer companies use it, so fewer jobs |
| **Free start** | Up to $200 in credits for new accounts | $200 for 30 days, then free amounts | $300 for 90 days, then free amounts |
| **Locations** | 40 Regions | Over 70 regions | 43 regions |

> [!note] More regions does not mean better
> The companies count in different ways. In AWS, each Region has at least three separate zones. In Azure, some regions have no zones. Look only at this: is there a region near **your** users, with the services that **you** need?

## How each cloud is organized

This is the biggest difference for beginners. Each cloud puts your things into other boxes:

```arch
title: Where does a server live? Three clouds, three ways of sorting
size: 6x4.6
group: "AWS" 0,0 2x4.6 cloud
group: "Azure" 2,0 2x4.6 azure
group: "Google Cloud" 4,0 2x4.6 cloud
node: a1 "Organization|many accounts" 0.5,0.3 organizations
node: a2 "Account|its own bill" 0.5,1.4 user
node: a3 "Region|choose first" 0.5,2.5 globe
node: a4 "Server|EC2" 0.5,3.6 ec2
node: b1 "Subscription|its own bill" 2.5,0.3 money:azure
node: b2 "Resource group|a folder" 2.5,1.4 files:azure
node: b3 "Region|a setting" 2.5,2.5 globe:azure
node: b4 "Server|Virtual Machine" 2.5,3.6 server:azure
node: c1 "Organization|folders" 4.5,0.3 office:gcp
node: c2 "Project|a container" 4.5,1.4 package:gcp
node: c3 "Zone|a setting" 4.5,2.5 globe:gcp
node: c4 "Server|Compute Engine" 4.5,3.6 server:gcp
edge: a1 > a2
edge: a2 > a3
edge: a3 > a4
edge: b1 > b2
edge: b2 > b3
edge: b3 > b4
edge: c1 > c2
edge: c2 > c3
edge: c3 > c4
```

- **AWS:** you see one Region at a time. To separate two projects well, you use two accounts.
- **Azure:** everything must be in a **resource group**, a folder. Delete the folder, and all inside is gone. This is very good for practice.
- **Google Cloud:** everything is in a **project**. You see all regions at the same time. Delete the project to clean up.

## The same small server, three prices

All three have 2 vCPUs. Linux, in the eastern or central USA, paid by the hour, checked in December 2026:

| Server | Memory | Price per hour | About per month (730 hours) |
|---|---|---|---|
| AWS `t4g.micro` | 1 GiB | $0.0084 | $6.13 |
| Azure `B2pts v2` | 1 GiB | $0.0084 | $6.13 |
| Google `e2-micro` | 1 GiB | $0.0084 | $6.11 |
| AWS `t4g.large` | 8 GiB | $0.0672 | $49.06 |
| Google `e2-standard-2` | 8 GiB | $0.0670 | $48.92 |

Look at the numbers. They are almost the same! The price of a server is **not** a reason to choose a cloud. What makes the difference is how well you use it: the right size, turned off at night, no forgotten things.

| Other prices | AWS | Azure | Google Cloud |
|---|---|---|---|
| Object storage, per GB a month | $0.023 | $0.0208 | $0.020 |
| Public IPv4 address, per hour | $0.005 | $0.005 | $0.005 on a normal server |
| Managed Kubernetes, per cluster | $0.10 an hour | Free tier, or $0.10 an hour with a guarantee | $0.10 an hour, about one small cluster free |

## The free offers

| | AWS | Azure | Google Cloud |
|---|---|---|---|
| **Credit** | $100 at the start, up to $100 more for small tasks | $200 | $300 |
| **How long** | Up to 6 months on the free plan | 30 days | 90 days |
| **Card needed** | Yes | Yes | Yes |
| **Can it charge you by surprise?** | Not on the free plan | Not until you move to pay-as-you-go | Not until you activate the full account |
| **Free after that** | Always-free amounts, such as 1 million Lambda requests | 12 months of small servers, and 65+ services always free | One `e2-micro` server in some US regions, 2 million Cloud Run requests, and more |

> [!cost] The safe rule is the same everywhere
> On the first day, **before** you build anything: set a budget with an email alert. Then look at the bill after each practice day.

## Which one should I learn first?

```mermaid
flowchart TB
    A{Do you already work<br/>in a company?} -->|Yes| B[Learn the cloud<br/>that they use]:::ok
    A -->|No| C{What do job ads<br/>in your city say?}
    C -->|Mostly AWS, or mixed| D[AWS]:::hl
    C -->|Mostly Microsoft| E[Azure]:::ok
    C -->|Data and AI teams| F[Google Cloud]:::ok
```

One study looked at 6,645 job ads for DevOps and platform engineers in 2026. This is how often each cloud was named:

| Cloud | Named in job ads |
|---|---|
| AWS | 53% |
| Azure | 39% |
| Google Cloud | 23% |

Many ads name more than one. So: **AWS first** is a good choice for most people, and basic Azure is a strong second.

> [!exercise] Look at your own market
> 1. Open a job site and search for "cloud engineer" in your city or country.
> 2. Open 20 ads. Count AWS, Azure and Google Cloud.
> 3. Also count: Terraform, Kubernetes, Docker, Linux, Python, CI/CD.
> 4. The numbers tell you what to learn, better than any blog.
>
> **How to read the result:** If one cloud has half of the ads, learn this one first. Usually it is AWS, or Azure in places with many banks, big companies and public offices. The second list is often more important: Terraform, Kubernetes, Linux and CI/CD appear with **every** cloud. What you learn there is never lost.

## What is the same everywhere?

These skills work in all three clouds. They never get old:

- Linux, networks, HTTP, DNS
- Git, Docker, Kubernetes
- Terraform (the idea and the language, not the resource names)
- SQL
- Permissions: give only what is needed
- Reading a bill

That is why this book has a full part about them.

## Summary

- AWS is the largest, Azure is strong in Microsoft companies, Google Cloud is strong in data and AI.
- They have the same blocks, similar prices and different names.
- AWS separates with accounts, Azure with resource groups, Google Cloud with projects.
- Look at job ads near you, choose one, and go deep.

```quiz
Q: A company uses Windows servers, Office and Active Directory. Which cloud do they probably like?
A: Azure, because it works closely with these Microsoft products.
Q: Is one of the three clouds much cheaper for a small server?
A: No. The prices are almost the same. How you use the cloud matters much more.
Q: What is a resource group in Azure?
A: A folder for things that belong together. When you delete it, everything inside is deleted.
```
