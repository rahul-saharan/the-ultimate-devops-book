# WAF, Shield, GuardDuty, Inspector and Macie

These five services have strange names, but each does one simple job. Think of a shop:

| Service | In the shop | What it does |
|---|---|---|
| **Shield** | A strong door against crowds | Stops attacks that send huge traffic |
| **WAF** | A guard who checks each visitor | Blocks bad web requests |
| **GuardDuty** | An alarm with sensors | Notices strange behavior |
| **Inspector** | A safety inspector | Finds old software with known holes |
| **Macie** | Someone who checks open papers | Finds personal data in S3 |

```arch
title: Guards in front, and guards inside
size: 6.2x3
node: u "Visitors" 0,0.1 users
node: s "Shield|against floods" 1.6,0.1 shield
node: w "WAF|checks each request" 3.2,0.1 waf
node: a "Your app" 5,0.1 container:blue
node: g "GuardDuty|strange behavior" 3.2,1.65 guardduty
node: i "Inspector|old software" 5,1.65 inspector
edge: u > s
edge: s > w
edge: w > a
edge: g > a dashed rl
edge: i > a dashed
step: u > s | **Shield** stops floods of traffic. The basic version is free and always on.
step: s > w | **WAF** looks at each request, and blocks known attacks.
step: g > a | **GuardDuty** watches the logs: is a server talking to a known bad address?
step: i > a | **Inspector** looks for old software with known holes.
```

## Shield

A **DDoS** attack sends so much traffic that real users cannot reach you.

- **Shield Standard** is **free and always on** for everyone.
- **Shield Advanced** costs **$3,000 a month**, with a one-year promise. It is for large companies.

> [!warning] Do not turn on Shield Advanced to "try it"
> It is $3,000 each month for a year: **$36,000**. Read every page before you accept.

The best free protection is a good design: CloudFront in front, and servers in private subnets.

## WAF

**Web Application Firewall** looks at each web request and decides: allow or block. You connect it to CloudFront, an Application Load Balancer, or API Gateway.

What it can block:

- Known attacks, such as **SQL injection** and **cross-site scripting**
- Too many requests from one IP address
- Requests from certain countries
- Known bad IP addresses and simple bots

You do not write this alone. AWS has ready **managed rule groups**. Three good ones to start:

1. `AWSManagedRulesCommonRuleSet` – the most common attacks
2. `AWSManagedRulesAmazonIpReputationList` – known bad addresses
3. A **rate-based rule** – for example, at most 1,000 requests in 5 minutes from one address

> [!tip] First count, then block
> Set new rules to **Count** for some days. Look at which requests would be blocked. If real users are not in the list, change it to **Block**.

### The price changes in February 2027

| | Until 31 January 2027 | From 1 February 2027 |
|---|---|---|
| Base | $5 per month for each web ACL | $0.01 per hour for each protected resource (about $7.30 a month) |
| Rules | $1 per month for each | Included |
| Requests | $0.60 per million | $0.60 per million |

Example with one website, three rules, 5 million requests: now $5 + $3 + $3 = **$11**. Later: $7.30 + $3 = **$10.30**. CloudFront flat-rate plans already include WAF.

## GuardDuty

GuardDuty reads your logs (CloudTrail, network and DNS) and looks for strange things:

- Your server talks to an address that is known for crypto mining.
- An access key is used from a country where you have nobody.
- Someone tries many API calls to see what they can do.

It installs nothing on your servers and does not slow them down. One click turns it on:

```bash
aws guardduty create-detector --enable
```

Do this in **each Region** that you use. It is better to do it in all Regions, because attackers like the ones you do not watch.

The first **30 days** are free. After that, the price depends on the amount of logs. A small account often pays only a few dollars a month. In the trial, the console shows what you **would** pay. Look at it before day 30.

> [!key] If you use only one paid security service
> Choose GuardDuty. It finds stolen keys and crypto mining early, and this can save you thousands of dollars.

## Inspector

Inspector looks for **known holes** in software: on EC2 servers, in container images and in Lambda functions. It gives a list, with the worst first.

You pay for each server, image and function that it scans. There is a 15-day trial. It is useful when you have many servers. For one or two servers, install updates each week.

## Macie

Macie reads S3 buckets and finds sensitive data: names, card numbers, passports, keys. It also tells you which buckets are public.

You pay for each GB that it reads. **Do not run it on 50 TB without looking at the price.** Use sampling, or choose a few buckets.

## Security Hub

When you have several of these tools, **AWS Security Hub** collects the results on one page and shows which problems are most urgent. It is useful with many accounts. For one small account, you can wait.

## IAM Access Analyzer

This helper is **free** for its main job: it shows which of your resources can be used by someone **outside** your account, such as a public bucket or a role that another account can use.

```bash
aws accessanalyzer create-analyzer --analyzer-name outside-access --type ACCOUNT
```

## What should I turn on?

| Your situation | Turn on |
|---|---|
| **Learning** | Shield Standard (already on), Access Analyzer (free), GuardDuty trial |
| **Small public website** | The above + GuardDuty + CloudFront with WAF |
| **Company with customer data** | The above + Security Hub, Inspector, and Macie for some buckets |
| **Bank, large shop** | All of these, and Shield Advanced after a cost discussion |

## Clean up

```bash
aws guardduty delete-detector --detector-id 12abc34d567e8fa901bc2d34e56789f0
```

If you tried WAF, delete the web ACL after you disconnect it from CloudFront or the load balancer.

> [!exercise] Who finds it?
> Which service tells you, or stops it?
>
> 1. A server talks to a known address of crypto miners.
> 2. A container image has an old OpenSSL with a known hole.
> 3. A robot tries 5,000 passwords on your login page.
> 4. A bucket can be read from another AWS account.
> 5. A file with 20,000 passport numbers is in the wrong bucket.
>
> **Answers:** 1. GuardDuty. 2. Inspector. 3. WAF, with a rate-based rule for the path of the login. 4. IAM Access Analyzer. 5. Macie. Only the third one **stops** something. The others only tell you. So somebody must read the messages, and they must arrive where people look.

## Summary

- Shield Standard is free and always on.
- WAF filters web requests. Use the managed rules, and count before you block.
- GuardDuty finds strange behavior and is the best first paid service.
- Inspector finds old software. Macie finds personal data.
- Shield Advanced costs $3,000 a month. Do not click it by accident.

```quiz
Q: Which service blocks a SQL injection attempt?
A: WAF.
Q: Which service tells you that a server is mining crypto coins?
A: GuardDuty.
Q: Why should a new WAF rule start in Count mode?
A: To see if it would block real users before it really blocks anything.
```
