# Azure: How It Works and the Basic Services

**Microsoft Azure** is the second largest cloud. Many big companies, banks, schools and governments use it, because they already use Windows and Office.

This chapter explains how Azure is organized and shows the twelve services you should know. In the next chapter you build something.

## Four levels

In Azure, everything has a place. You must understand four levels:

```arch
title: The four levels of Azure
size: 5.6x4.4
group: "Tenant: your company (Microsoft Entra ID)" 0,0 5.6x4.4 soft
group: "Subscription: gets the bill" 0.25,0.45 5.1x3.7 azure
group: "Resource group: shop-test" 0.5,0.95 2.25x3 k8s
group: "Resource group: shop-prod" 2.85,0.95 2.25x3 k8s
node: a "Virtual machine" 0.65,1.4 server:azure
node: b "Database" 1.65,1.4 db:azure
node: c "Storage|account" 1.15,2.6 bucket:azure
node: d "Virtual machine" 3,1.4 server:azure
node: e "Database" 4,1.4 db:azure
node: f "Storage|account" 3.5,2.6 bucket:azure
```

| Level | What it is | Similar in AWS |
|---|---|---|
| **Tenant** | Your company, with all its users | The organization with its login system |
| **Subscription** | The thing that gets a bill | An account |
| **Resource group** | A folder for things that live and die together | Nothing exact. A CloudFormation stack is close. |
| **Resource** | One server, one database, one network | A resource |

> [!key] The best thing about resource groups
> When you finish practicing, delete the resource group. Everything inside is deleted, and you stop paying. You cannot forget a disk in a corner.

## The portal

The website is `portal.azure.com`. This is the home page:

```screen
cloud: azure
path: Home
title: The Azure portal
bar: Azure services || +Create a resource {1}
tiles: Virtual machines | Storage accounts | Resource groups {2} | Subscriptions | Cost Management {3} | Microsoft Entra ID {4}
panel: Resources
tabs: *Recent | Favorite
table: Name | Type | Last viewed
row: web-1 | Virtual machine | 5 minutes ago
row: shop-test | Resource group {5} | 1 hour ago
---
1. [$] **Create a resource.** Opens the store with all services. After you press the last **Create** button there, you can start to pay.
2. [+] **Resource groups.** Your folders. Start here when you want to see everything of one project, or to delete it all.
3. [$] **Cost Management.** Shows what you spend. Make a budget here on your first day.
4. [!] **Microsoft Entra ID.** Users, groups and login. Its old name is Azure Active Directory, and many guides still use that name.
5. **A resource group in the list.** Click it to see what is inside.
```

The **search box** at the top is the fastest way to everything. The icon `>_` next to it opens **Cloud Shell**, a terminal in your browser that already has the `az` command.

## Twelve services to know

| Service | What it does | Like in AWS |
|---|---|---|
| **Virtual Machines** | Servers, Linux or Windows | EC2 |
| **App Service** | Put a web app online without managing servers | Elastic Beanstalk |
| **Functions** | Run small code on events | Lambda |
| **Container Apps** | Run containers without servers | ECS with Fargate |
| **AKS** | Kubernetes | EKS |
| **Blob Storage** | Files of any size | S3 |
| **Azure SQL Database** | Microsoft SQL Server, managed | RDS |
| **Cosmos DB** | Fast NoSQL, worldwide | DynamoDB |
| **Virtual Network** | Your private network | VPC |
| **Entra ID** | Users and login | IAM Identity Center |
| **Key Vault** | Passwords, keys, certificates | Secrets Manager and KMS |
| **Azure Monitor** | Metrics, logs, alerts | CloudWatch |

## Permissions in Azure

Two parts work together:

1. **Microsoft Entra ID** answers: *who are you?*
2. **RBAC** (role-based access control) answers: *what may you do, and where?*

You give a **role** to a **person** at a **level**:

> "Anna gets the role **Contributor** on the resource group **shop-test**."

| Role | May do |
|---|---|
| **Reader** | Look, but not change |
| **Contributor** | Change everything, but not give permissions to others |
| **Owner** | Everything |

The permission goes down: a role on the subscription works for all resource groups inside.

For programs, Azure has the **managed identity**. A virtual machine gets its own identity, so there is no password in your code. It is the same idea as an [IAM role](#/ch/iam-roles).

> [!mistake] Owner for everybody
> New teams often make everyone an Owner of the subscription. Give **Contributor** on one resource group. It is enough for daily work.

## Names that you will hear

| Word | Meaning |
|---|---|
| **Azure DevOps** | A product for teams: code, tasks, pipelines. It is not the same as "DevOps". |
| **Bicep** | Microsoft's language for setup as code |
| **Microsoft Foundry** | Build with AI models. It had the name Azure AI Foundry before. |
| **Hybrid Benefit** | Use a Windows license that you already own, and pay less |
| **NSG** | The firewall rules for a network, similar to a security group |

## How you pay

- Per second or per hour for servers, per GB for storage. Same idea as AWS.
- **Free account:** $200 for the first 30 days. Some services stay free for 12 months, for example 750 hours a month of a small `B2pts v2` server. More than 65 services have an amount that is always free.
- When the $200 is used up or 30 days are over, Azure stops your things. You pay only if you choose to move to **pay-as-you-go**.

> [!cost] Stopped is not always stopped
> If you shut down a virtual machine **inside** Linux or Windows, Azure keeps the computer reserved for you, and **you still pay**. The state is "Stopped". Press **Stop** in the portal, or run `az vm deallocate`. Then the state is "Stopped (deallocated)", and you pay only for the disk and a fixed IP address.

> [!exercise] Put it in the right place
> 1. A company has two apps, each with a test and a production environment. How many resource groups do you propose?
> 2. Rina must restart servers in `shop-test`, but must not give permissions to others. Which role, and at which level?
> 3. A web app needs a password from Key Vault. A colleague puts a login into the settings of the app. What is better?
> 4. You "stopped" a server from inside Linux on Friday. On Monday the bill grew. Why?
>
> **Answers:** 1. Four: one for each app and environment. Then you can delete a whole test environment without fear. 2. **Contributor** on the resource group `shop-test`, or even less: **Virtual Machine Contributor**. 3. A managed identity. Then there is no password for the password. 4. The state is "Stopped", but not "deallocated". The computer is still reserved for you. Use the button in the portal or `az vm deallocate`.

## Summary

- Azure has four levels: tenant, subscription, resource group, resource.
- Put every small project in its own resource group. Delete the group to clean up.
- Entra ID says who you are. RBAC roles say what you may do.
- Stop virtual machines with the portal or `az vm deallocate`, not from inside.

```quiz
Q: What is the fastest way to clean up after a practice day in Azure?
A: Delete the resource group. Everything in it is deleted.
Q: What was the old name of Microsoft Entra ID?
A: Azure Active Directory (Azure AD).
Q: You shut down Linux inside an Azure VM. Do you still pay for the server?
A: Yes. You must stop it in the portal or with az vm deallocate, so that it is deallocated.
```
