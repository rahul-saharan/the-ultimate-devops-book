# Azure at Work: What Companies Really Use

About one of three DevOps job ads asks for Azure. In the first chapters you made one server in one resource group. In a company, you find hundreds of subscriptions, strict rules, private networks and logins without passwords. This chapter shows how this looks, and you build a small app that reads a secret without any password in the code.

Read [Azure: How It Works](#/ch/azure-basics) first.

## How a company sorts its subscriptions

A **management group** is a folder for subscriptions. Rules and permissions that you put on a folder work for everything inside. Microsoft has a ready plan for these folders, the **Azure landing zones**. Most large companies use it, or something close to it.

```arch
title: A landing zone: folders for subscriptions
size: 6.3x4.5
node: root "Company|the top folder" 2.65,0 office:grey
node: plat "Platform|cloud team" 0.95,1.15 gear:azure
node: lz "Landing zones|for the apps" 4.4,1.15 package:green
node: id "Identity|login" 0,2.3 users:azure
node: mg "Management|logs" 0.95,2.3 chart:azure
node: con "Connectivity|the hub" 2,2.3 network:azure
node: corp "Corp|private apps" 3.75,2.3 lock:green
node: onl "Online|public apps" 5.1,2.3 globe:green
node: s1 "Subscription|billing-prod" 3.2,3.45 billing:orange
node: s2 "Subscription|billing-test" 4.2,3.45 billing:orange
node: s3 "Subscription|shop-prod" 5.2,3.45 billing:orange
edge: root > plat bt
edge: root > lz bt
edge: plat > id bt
edge: plat > mg
edge: plat > con bt
edge: lz > corp
edge: lz > onl
edge: corp > s1
edge: corp > s2
edge: onl > s3
step: root | A rule here works for **everything**. For example: "Only regions in Europe".
step: plat | The **platform** team owns the things that everybody needs.
step: con | One subscription holds the central network, the firewall and the way to the office.
step: lz | The **app teams** get their own subscriptions here, one for each app and environment.
step: corp | *Corp* apps are private and connected to the office. *Online* apps talk to the internet.
```

As an app developer, you normally get one or two subscriptions, with the network and the rules already there. If something is forbidden, it is probably a rule from a folder above. That leads us to policies.

## Azure Policy: rules that nobody can forget

A policy checks each change **before** it happens.

```screen
cloud: azure
path: Policy > Assign policy
title: A rule for all resources
tabs: *Basics | Parameters | Remediation | Non-compliance messages | Review + create
select: Scope = Landing zones / Corp {1}
select: Policy definition = Allowed locations {2}
input: Assignment name = Only Europe
p: Policy enforcement {3}
radio: *Enabled | Disabled
select: Allowed locations = West Europe, North Europe
buttons: !Review + create {4} | Cancel | Next
---
1. **Scope.** The folder, subscription or resource group for which the rule works.
2. **Policy definition.** Microsoft has hundreds of ready rules: allowed regions, required tags, no public storage.
3. [+] **Disabled** only counts who breaks the rule. Always start with this for a week, and look at the list.
4. [!] **Review + create.** From now on, changes that break the rule are refused.
```

| Effect | What happens |
|---|---|
| **Audit** | It is allowed, but it appears in a list |
| **Deny** | The change is refused |
| **Modify** | The missing thing, for example a tag, is added |
| **DeployIfNotExists** | A second thing is created too, for example the log settings |

> [!mistake] "RequestDisallowedByPolicy"
> This message in your pipeline is not a missing permission. Even an Owner gets it. The text shows the name of the policy. Change your setup, or ask the platform team for an *exemption*.

## Entra ID: who may do what, and for how long

| You need | Use | Licence |
|---|---|---|
| Permissions for a team | A **group** gets the role, never single people | Free |
| MFA for everybody | **Security defaults** | Free |
| "Admins only from company laptops" | **Conditional Access** | P1, $7 a person each month |
| Admin rights only for two hours | **PIM** (Privileged Identity Management) | P2, $10 a person each month |

With PIM, nobody is an admin all day. You *may become* one when you need it:

```screen
cloud: azure
path: Privileged Identity Management > My roles > Azure resources
title: Ask for more rights, for a short time
tabs: *Eligible assignments | Active assignments | Expired assignments
table: Role | Resource | Membership | Action
row: Contributor | shop-prod | Direct | Activate {1}
row: Reader | billing-prod | Group | Activate
panel: Activate - Contributor
input: Duration (hours) = 2 {2}
input: Ticket number = SHOP-431
area: Reason = Restart the shop after the update {3}
buttons: !Activate {4} | Cancel
---
1. **Eligible** means: you have the right to ask for this role. Right now you do not have it.
2. [+] **Duration.** After this time, the role goes away by itself.
3. **Reason.** It is saved in the log. Another person can read it later.
4. [!] **Activate.** For important roles, a colleague must say yes first.
```

### A login for programs

| | Managed identity | App registration (service principal) |
|---|---|---|
| For | Programs **inside** Azure | Programs **outside**, and apps where people log in |
| Password | None. Azure cares for it. | A secret that expires, or better *federated credentials* |
| Example | A container reads a secret | GitHub Actions puts code online |

There are two kinds of managed identity. **System-assigned** belongs to one resource and dies with it. **User-assigned** is a thing of its own. You can give it its permissions **before** the app starts, so it is the better choice for setup as code.

For GitHub Actions, use federated credentials. This is the same idea as the [OIDC role in AWS](#/ch/cicd-deploy): GitHub proves who it is, and Azure gives a login for a short time. No secret is saved.

## The network: a hub and its spokes

```arch
title: Hub and spoke
size: 6.4x3.9
group: "Spoke: billing (private)" 3.1,0 3.2x1.75 vpc
group: "Hub: connectivity" 1.1,0.95 1.75x1.9 azure
group: "Spoke: shop" 3.1,2 3.2x1.8 vpc
node: off "Office|VPN" 0,1.4 office:grey
node: fw "Azure Firewall|checks traffic" 1.45,1.4 shield:red
node: a1 "Billing app|no public address" 3.25,0.45 container:blue
node: pe "Private|endpoint" 5.1,0.45 door:purple
node: a2 "Shop app|behind a gateway" 3.25,2.5 container:blue
node: db "Azure SQL|public access off" 5.1,2.5 db:azure
edge: off > fw both
edge: fw > a1 both
edge: fw > a2 both
edge: a1 > pe
edge: a2 > db
edge: pe > db
step: off > fw | People from the office come through the **hub**. There is one firewall for all.
step: fw > a1 | Each app has its own network, a **spoke**. Spokes are connected to the hub (*peering*), but not to each other.
step: a1 > pe | A **private endpoint** is a private address for a service such as Azure SQL or Storage.
step: pe > db | So the database can switch off its public address completely.
```

Three things cause most of the trouble:

1. **DNS for private endpoints.** The name `myshop.database.windows.net` must now give the private address. For this you need the *private DNS zone* `privatelink.database.windows.net`, **linked** to your network. If a connection fails after "public access off", run `nslookup` first. A public address in the answer means that the zone or the link is missing.
2. **The way out.** In new virtual networks, servers do not get a hidden way to the internet any more (since 31 March 2026). `apt update` hangs until you add a NAT gateway, a public address, or a route through the firewall.
3. **Peering is not passed on.** If A is connected to the hub, and B is connected to the hub, then A still cannot reach B. The traffic needs a route through the firewall.

| Azure word | In AWS |
|---|---|
| NSG (network security group) | Security group and network ACL in one. It has numbers and "deny" rules. |
| Application Gateway | ALB with WAF |
| Azure Front Door | CloudFront with WAF |
| ExpressRoute | Direct Connect |
| Virtual WAN | Transit Gateway and Cloud WAN |
| Azure Bastion | Session Manager, but with a price per hour |

## Build it: an app without a password

The app needs an API key. The key lives in **Key Vault**. The app has an identity, and the identity may read secrets.

```arch
title: Nobody writes the key into the app
size: 6.2x2.2
group: "Resource group: shop-test" 1.3,0 4.8x2.15 azure
node: you "You|main.bicep" 0.05,0.55 terminal:grey
node: app "Container App|shop" 1.6,0.55 container:blue
node: id "Managed|identity" 3.2,0.55 key:orange
node: kv "Key Vault|api-key" 4.8,0.55 lock:purple
edge: you > app
edge: app > id
edge: id > kv
step: you > app | One file describes everything.
step: app > id | The app **is** this identity. There is no password.
step: id > kv | The role *Key Vault Secrets User* allows reading, and nothing else.
```

**Bicep** is Microsoft's language for [setup as code](#/ch/terraform-start). Many companies with only Azure use it. Others use Terraform. The ideas are the same.

```bicep file=main.bicep
// One app that reads a secret, without any password in the code.
param location string = resourceGroup().location
param name string = 'shop${uniqueString(resourceGroup().id)}'

@secure()
param apiKey string

resource who 'Microsoft.ManagedIdentity/userAssignedIdentities@2024-11-30' = {
  name: '${name}-id'
  location: location
}

resource vault 'Microsoft.KeyVault/vaults@2024-11-01' = {
  name: take(name, 24)
  location: location
  properties: {
    tenantId: tenant().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    softDeleteRetentionInDays: 7
  }
}

resource key 'Microsoft.KeyVault/vaults/secrets@2024-11-01' = {
  parent: vault
  name: 'api-key'
  properties: { value: apiKey }
}

// "Key Vault Secrets User" may read secrets, nothing else
var secretsUser = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions', '4633458b-17de-408a-874b-0445c86b69e6')

resource mayRead 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(vault.id, who.id, secretsUser)
  scope: vault
  properties: {
    roleDefinitionId: secretsUser
    principalId: who.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: '${name}-logs'
  location: location
  properties: { retentionInDays: 30, workspaceCapping: { dailyQuotaGb: 1 } }
}

resource env 'Microsoft.App/managedEnvironments@2025-01-01' = {
  name: '${name}-env'
  location: location
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logs.properties.customerId
        sharedKey: logs.listKeys().primarySharedKey
      }
    }
  }
}

resource app 'Microsoft.App/containerApps@2025-01-01' = {
  name: 'shop'
  location: location
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${who.id}': {} } }
  dependsOn: [mayRead]
  properties: {
    environmentId: env.id
    configuration: {
      ingress: { external: true, targetPort: 80 }
      secrets: [{ name: 'api-key', keyVaultUrl: key.properties.secretUri, identity: who.id }]
    }
    template: {
      containers: [{
        name: 'shop'
        image: 'mcr.microsoft.com/k8se/quickstart:latest'
        resources: { cpu: json('0.25'), memory: '0.5Gi' }
        env: [{ name: 'API_KEY', secretRef: 'api-key' }]
      }]
      scale: { minReplicas: 0, maxReplicas: 2 }
    }
  }
}

output url string = 'https://${app.properties.configuration.ingress.fqdn}'
```

Run it in Cloud Shell. You need the role **Owner** in this subscription, because the file also gives a permission:

```bash
az group create --name shop-test --location eastus
read -rs API_KEY       # type any text; it is not shown

az deployment group what-if --resource-group shop-test \
  --template-file main.bicep --parameters apiKey="$API_KEY"

az deployment group create --resource-group shop-test \
  --template-file main.bicep --parameters apiKey="$API_KEY" \
  --query properties.outputs.url.value
```

`what-if` shows the changes first, similar to `terraform plan`. The last command prints the address of your app. The first visit takes some seconds, because the app sleeps when nobody uses it (`minReplicas: 0`).

> [!tip] Bicep has no state file
> Terraform remembers what it created. Bicep only sends the wish to Azure. If you delete a resource from the file, it **stays** in Azure. A **deployment stack** (`az stack group create`) solves this: it knows its resources and can delete the old ones. It can also forbid changes by hand.

## Look into the logs with KQL

All logs of Azure go into **Log Analytics**. You ask questions in **KQL**. Read it from top to bottom: each `|` passes the result to the next line, as in the terminal.

```kusto
// What did my app write in the last hour?
ContainerAppConsoleLogs_CL
| where TimeGenerated > ago(1h)
| where ContainerAppName_s == "shop"
| project TimeGenerated, Log_s
| order by TimeGenerated desc
```

```kusto
// Which pages fail most often?
AppRequests
| where TimeGenerated > ago(1d) and Success == false
| summarize errors = count() by Name, ResultCode
| top 10 by errors
```

```kusto
// Who deleted something this week?
AzureActivity
| where TimeGenerated > ago(7d) and OperationNameValue endswith "DELETE"
| project TimeGenerated, Caller, OperationNameValue, ResourceGroup
```

The words are close to SQL: `where` chooses rows, `project` chooses columns, `summarize … by` is `GROUP BY`. `AppRequests` is filled by **Application Insights**, `AzureActivity` only after you send the activity log to the workspace.

## What does it cost?

> [!cost] The big and the small prices (East US, December 2026)
> | Thing | Price | For a month |
> |---|---|---|
> | Azure Firewall Standard | $1.25 an hour | **about $913** |
> | Azure Firewall Basic | $0.395 an hour | about $288 |
> | VPN gateway (`VpnGw1AZ`) | $0.21 an hour | about $153 |
> | Bastion Basic | $0.19 an hour | about $139 |
> | NAT gateway | $0.045 an hour + $0.045 a GB | from $33 |
> | One private endpoint | $0.01 an hour + $0.01 a GB | from $7.30 |
> | Logs | First 5 GB free, then $2.30 a GB | 100 GB: about $219 |
> | Key Vault | $0.03 for 10,000 reads | cents |
>
> For learning, never create a firewall, a VPN gateway or a Bastion and forget it. A hub network with a firewall costs more than ten small apps. That is why companies share **one**.

You can read all prices without a login. This is good for your own scripts:

```bash
curl -sG https://prices.azure.com/api/retail/prices --data-urlencode \
  "\$filter=serviceName eq 'Azure Bastion' and armRegionName eq 'eastus' and skuName eq 'Basic'" |
  jq -r '.Items[] | "\(.meterName)\t\(.retailPrice)\t\(.unitOfMeasure)"'
```

```output
Basic Data Transfer Out   0       1 GB
Basic Data Transfer Out   0.083   1 GB
Basic Data Transfer Out   0.05    1 GB
Basic Data Transfer Out   0.087   1 GB
Basic Data Transfer Out   0.07    1 GB
Basic Gateway             0.19    1 Hour
```

Three ways to pay less: **reservations and savings plans** (1 or 3 years), the **Hybrid Benefit** for Windows and SQL licences that you already have, and **Dev/Test** subscriptions, where Windows costs no extra licence.

> [!exercise] Find the reason
> 1. A pipeline with the role Owner gets `RequestDisallowedByPolicy`. A colleague wants to give it more rights. Does this help?
> 2. You switched off the public access of a storage account and made a private endpoint. Now the app cannot connect. `nslookup` shows `20.60.…`. What is missing?
> 3. You remove a Container App from the Bicep file and deploy again. The app is still online. Why?
> 4. A new Linux server in a new network cannot download packages. The NSG allows everything to go out. Why?
> 5. In a small team of five, each app has its own Azure Firewall Standard. There are three apps. What do you propose?
>
> **Answers:** 1. No. A policy also stops an Owner. Read the name of the policy in the message, and change the setup or ask for an exemption. 2. The private DNS zone `privatelink.blob.core.windows.net`, or its link to the network. `20.60.…` is a public address. 3. Bicep only creates and changes. Delete the app by hand, or use a deployment stack. 4. New networks have no hidden way out. Add a NAT gateway. 5. One shared hub, or no firewall at all: NSGs and private endpoints are often enough for a small team. Three firewalls cost about $2,740 a month, without traffic.

## Clean up

```bash
KV=$(az keyvault list --resource-group shop-test --query "[0].name" -o tsv)
az group delete --name shop-test --yes
az keyvault purge --name "$KV"
```

A deleted Key Vault stays in a bin for some days, and its name is taken during this time. `purge` empties the bin.

## Summary

- Management groups are folders for subscriptions. Rules and permissions go down.
- Azure Policy refuses wrong changes, even for an Owner.
- Groups get roles, not people. PIM gives strong rights only for hours. Programs use managed identities.
- Hub and spoke: one shared firewall, one network for each app. Most errors are DNS for private endpoints.
- Bicep describes the wish. `what-if` shows the change. A deployment stack also deletes.

```quiz
Q: Why is a managed identity better than a service principal with a secret?
A: There is no password that can leak or expire. Azure cares for it. But it works only for programs inside Azure.
Q: What does "eligible" mean in PIM?
A: You do not have the role now, but you may ask for it for some hours, with a reason.
Q: A private endpoint exists, but the app still goes to the public address. What do you check first?
A: DNS: the private DNS zone with "privatelink" in its name, and its link to the network of the app.
```
