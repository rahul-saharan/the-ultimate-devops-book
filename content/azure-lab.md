# Azure Hands-On: Your First Hour

You will create a budget, a Linux server, a storage account and a small container app. Then you delete everything. If you use the free account, this costs nothing. Without credits it costs a few cents.

> [!note] No Azure account?
> You can read this chapter without one. It is enough to understand the steps. You need a phone number and a card to open an account at `azure.microsoft.com/free`.

## What you build

```arch
title: One folder with three things in it
size: 5.6x2.9
group: "Resource group: book-lab" 1.4,0 4.2x2.9 azure
node: u "You" 0,1.05 user:blue
node: vm "Virtual machine|a web page" 1.8,0.4 server:azure
node: ca "Container app|no server" 3.1,0.4 containers:azure
node: st "Storage account|files" 4.4,0.4 bucket:azure
node: b "Budget|email alert" 1.8,1.7 bell:orange
edge: u > vm "HTTP 80"
edge: u > b [rl]
```

## Step 1: a budget, before anything else

```screen
cloud: azure
path: Subscriptions > My subscription > Budgets
menu: Overview | Cost analysis | *Budgets | Resource groups
title: Create a budget
bar: Budgets || +Add {1}
panel: Create budget
input: Name = lab-budget
select: Reset period = Billing month {2}
input: Amount ($) = 10 {3}
panel: Set alerts
table: Type | % of budget
row: Actual | 50 {4}
row: Forecasted | 100 {5}
input: Alert recipients (email) = you@example.com {6}
buttons: Previous | !Create
---
1. **Add.** Opens the form for a new budget.
2. **Reset period.** The budget starts again each month.
3. **Amount.** Your own limit. The number does not stop anything. It only decides when you get an email.
4. [+] **Actual, 50%.** You get an email when you really spent $5.
5. [+] **Forecasted, 100%.** You get an email when Azure thinks that you will reach $10 before the month ends. This warns you early.
6. [!] **Recipients.** Use an email address that you read every day.
```

## Step 2: open Cloud Shell

Press the icon `>_` at the top of the portal and choose **Bash**. You now have a terminal, and you are already logged in.

If you prefer your own computer, install the Azure CLI and run `az login`.

Every command has the same form:

```text
az  group   create   --name book-lab --location eastus
    what?   do what?  details
```

## Step 3: a resource group

```bash
az group create --name book-lab --location eastus
```

From now on, everything goes into `book-lab`.

## Step 4: a Linux server

```bash
az vm create \
  --resource-group book-lab \
  --name web-1 \
  --image Ubuntu2404 \
  --size Standard_B2ats_v2 \
  --admin-username azureuser \
  --generate-ssh-keys \
  --public-ip-sku Standard
```

```output
{
  "powerState": "VM running",
  "privateIpAddress": "10.0.0.4",
  "publicIpAddress": "203.0.113.25",
  "resourceGroup": "book-lab"
}
```

One command made the server, a disk, a network, a firewall and a public address. In AWS you make some of these yourself.

Now install a web server **without** logging in, and open port 80:

```bash
az vm run-command invoke -g book-lab -n web-1 \
  --command-id RunShellScript \
  --scripts "apt-get update && apt-get install -y nginx"

az vm open-port --resource-group book-lab --name web-1 --port 80
```

Open `http://` and your public address in the browser. You see the nginx page.

The same in the portal looks like this:

```screen
cloud: azure
path: Virtual machines > Create a virtual machine
title: The same server in the portal
tabs: *Basics | Disks | Networking | Management | Tags | Review + create {1}
panel: Project details
select: Subscription = My subscription
select: Resource group = (New) book-lab {2}
panel: Instance details
input: Virtual machine name = web-1
select: Region = (US) East US {3}
select: Availability options = No infrastructure redundancy required
select: Image = Ubuntu Server 24.04 LTS
select: Size = Standard_B2ats_v2 - 2 vcpus, 1 GiB memory {4}
panel: Administrator account
radio: *SSH public key {5} | Password
panel: Inbound port rules
radio: None | *Allow selected ports
select: Select inbound ports = HTTP (80), SSH (22) {6}
buttons: < Previous | Next : Disks > | !Review + create {7}
---
1. **Review + create.** Jumps to the last page and shows the price per hour.
2. [+] **Resource group.** Choose **Create new** for each project. This makes cleaning up easy.
3. **Region.** Near your users. Prices are different.
4. [$] **Size.** The biggest part of the price. The list starts with larger sizes, so look for the B series.
5. [+] **SSH public key.** Safer than a password. Azure gives you the key file **one time**. Save it.
6. [!] **SSH (22).** Open to the whole internet with this setting. For real servers, allow only your own address.
7. [$] **Review + create.** First Azure checks everything. Then you press **Create**, and you begin to pay.
```

## Step 5: store a file

```bash
NAME=booklab$RANDOM
az storage account create --name $NAME --resource-group book-lab \
  --location eastus --sku Standard_LRS

az storage container create --account-name $NAME --name photos --auth-mode login

echo "hello azure" > hello.txt
az storage blob upload --account-name $NAME --container-name photos \
  --name hello.txt --file hello.txt --auth-mode login
```

| Azure word | AWS word |
|---|---|
| Storage account | (no exact word: it groups containers) |
| Container | Bucket |
| Blob | Object (file) |

> [!mistake] "You do not have the required permissions"
> You are the Owner, and the upload still fails. Why? In Azure, being Owner lets you **manage** the storage account, but not read the **data** in it. Give yourself the role **Storage Blob Data Contributor** on the storage account, wait two minutes, and try again.

`Standard_LRS` keeps three copies in one data center. `Standard_ZRS` keeps them in three zones. It is safer and costs a little more.

## Step 6: a container without a server

```bash
az extension add --name containerapp --upgrade
az provider register --namespace Microsoft.App
az provider register --namespace Microsoft.OperationalInsights

az containerapp up --name hello --resource-group book-lab \
  --location eastus --ingress external --target-port 80 \
  --image mcr.microsoft.com/k8se/quickstart:latest
```

After a few minutes you get an `https://` address with a certificate. When nobody visits, it goes down to zero and costs nothing.

## Step 7: clean up

```bash
az group delete --name book-lab --yes --no-wait
```

One command, and the server, the disk, the network, the files and the app are gone.

```screen
cloud: azure
path: Resource groups > book-lab
title: Delete everything in the portal
bar: book-lab || +Create | Move ▾ | Delete resource group {1}
table: Name | Type
row: web-1 | Virtual machine
row: web-1_OsDisk | Disk
row: web-1PublicIP | Public IP address
side: Delete a resource group
alert: bad This will delete the resource group and all its resources.
input: Enter resource group name to confirm deletion = book-lab {2}
buttons: Cancel | !Delete {3}
---
1. [!] **Delete resource group.** Opens the question on the right side.
2. **Type the name.** This protects you from a wrong click.
3. [!] **Delete.** Cannot be undone. Check that this group has only practice things.
```

Look at **Cost analysis** the next day. You should see a few cents, or zero.

## Compare with AWS

| Task | Azure | AWS |
|---|---|---|
| Log in on the command line | `az login` | `aws login` |
| Create a server | `az vm create` | `aws ec2 run-instances` |
| Stop paying for a server | `az vm deallocate` | `aws ec2 stop-instances` |
| Upload a file | `az storage blob upload` | `aws s3 cp` |
| Delete a whole project | `az group delete` | `aws cloudformation delete-stack` |

> [!exercise] Do it again, faster
> 1. Build the whole lab a second time, but only with commands, and in another region. How long does it take?
> 2. Before you delete: `az resource list --resource-group YOUR-GROUP --output table`. How many things did one command `az vm create` make?
> 3. You delete only the virtual machine, not the group. What is left, and does it cost money?
>
> **Answers:** 1. Most people need 40 minutes the first time and under 10 minutes the second time. If a size is not available in the region, choose another size or region. This happens often with new accounts. 2. Not one but five or six: the server, a disk, a network card, a public address, a network and a firewall (NSG). 3. The disk and the public address stay, and both cost money. This is why you delete the group.

## Summary

- Budget first, then a resource group, then everything inside it.
- `az` commands have the form: what, do what, details.
- Managing a storage account and reading its data are two permissions.
- Delete the resource group, and look at the cost the next day.

```quiz
Q: Which command deletes everything from this chapter?
A: az group delete --name book-lab
Q: Does an Azure budget of $10 stop your resources at $10?
A: No. It only sends emails.
Q: What is a blob?
A: A file in Azure Blob Storage, like an object in S3.
```
