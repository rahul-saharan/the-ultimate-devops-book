# Types of Cloud: IaaS, PaaS, SaaS

People use three short names to say **how much work the cloud does for you**. They sound hard, but pizza makes them easy.

## The pizza example

| Way to eat pizza | You do | Someone else does | Cloud name |
|---|---|---|---|
| Make it at home | Everything | Nothing | On-premises |
| Rent a kitchen | Cook | The oven, gas and building | **IaaS** |
| Give your recipe to a cook | Only the recipe | All the cooking | **PaaS** |
| Eat in a restaurant | Just eat | Everything | **SaaS** |

## IaaS: Infrastructure as a Service

You rent the basic parts: servers, disks and networks. You install and update the software yourself.

- **AWS example:** EC2 (virtual servers), VPC (networks).
- **Good:** full control.
- **Bad:** more work. You install security updates.

## PaaS: Platform as a Service

You bring your code or data. The cloud runs the servers, the operating system and the updates.

- **AWS example:** Elastic Beanstalk, RDS (databases), Lambda (functions).
- **Good:** less work, so you go faster.
- **Bad:** less control.

> [!jargon] Serverless
> **Serverless** does not mean "no servers". It means you never see or manage them, and you usually pay nothing when nobody uses your app. Lambda, S3 and DynamoDB are serverless.

## SaaS: Software as a Service

You just use a finished product in the browser.

- **Examples:** Gmail, Zoom, Dropbox.
- **Good:** nothing to manage.
- **Bad:** you can change only what the product allows.

## Who does the work?

```arch
title: Orange is your work. Grey is done for you.
size: 6x5.1
group: "On-premises" 0,0 1.5x5.1 soft
group: "IaaS" 1.5,0 1.5x5.1 soft
group: "PaaS" 3,0 1.5x5.1 soft
group: "SaaS" 4.5,0 1.5x5.1 soft
node: a1 "Your data" 0.25,0.3 db:orange
node: a2 "Your app" 0.25,1.25 code:orange
node: a3 "System|updates" 0.25,2.2 terminal:orange
node: a4 "Servers" 0.25,3.15 server:orange
node: a5 "Building" 0.25,4.1 office:orange
node: b1 "Your data" 1.75,0.3 db:orange
node: b2 "Your app" 1.75,1.25 code:orange
node: b3 "System|updates" 1.75,2.2 terminal:orange
node: b4 "Servers" 1.75,3.15 server
node: b5 "Building" 1.75,4.1 office
node: c1 "Your data" 3.25,0.3 db:orange
node: c2 "Your app" 3.25,1.25 code:orange
node: c3 "System|updates" 3.25,2.2 terminal
node: c4 "Servers" 3.25,3.15 server
node: c5 "Building" 3.25,4.1 office
node: d1 "Your data" 4.75,0.3 db:orange
node: d2 "App" 4.75,1.25 code
node: d3 "System|updates" 4.75,2.2 terminal
node: d4 "Servers" 4.75,3.15 server
node: d5 "Building" 4.75,4.1 office
```

> [!key] The simple rule
> Choose the option where AWS does the most work, unless you have a clear reason to need more control. Less work for you means fewer mistakes and more time for your product.

## Public, private and hybrid cloud

This is a different question: **where** are the computers?

| Type | Meaning | Example |
|---|---|---|
| **Public cloud** | You share a big cloud with other customers. Your data stays separate. | AWS |
| **Private cloud** | A cloud used by only one company | A bank's own data center |
| **Hybrid cloud** | Some systems in your building, some in the public cloud, connected together | A factory with local machines and AWS reports |
| **Multi-cloud** | You use two or more clouds | AWS for the app, Google Cloud for data |

> [!mistake] Using many clouds too early
> Multi-cloud sounds safe, but you must learn everything twice, and moving data between clouds costs money. Small teams should learn one cloud well first.

> [!exercise] IaaS, PaaS or SaaS?
> 1. You upload a ZIP file with your code, and the service starts it for you.
> 2. You rent an empty Linux server.
> 3. Your team writes documents in the browser.
> 4. A bank keeps customer data in its own building, and uses the cloud for its website.
> 5. It is Saturday night. A hole in Linux becomes public. In which of 1, 2 and 3 do **you** have work?
>
> **Answers:** 1. PaaS. 2. IaaS. 3. SaaS. 4. Hybrid cloud. 5. Only in number 2. In the others, the provider repairs Linux. This is the real reason why managed services are worth their price.

## Summary

- **IaaS:** rent the parts. **PaaS:** bring your code. **SaaS:** just use it.
- The more AWS manages, the less you have to do.
- Public, private and hybrid describe where the computers are.

```quiz
Q: You install security updates on your EC2 server. Is that IaaS, PaaS or SaaS?
A: IaaS. You rent the server and look after the software on it.
Q: Is Gmail IaaS, PaaS or SaaS?
A: SaaS. It is a finished product that you just use.
Q: Does serverless mean there are no servers?
A: No. There are servers, but AWS manages them and you never see them.
```
