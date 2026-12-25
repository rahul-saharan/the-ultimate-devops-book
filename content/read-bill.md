# Read Your Bill Line by Line

Many people see only the total and feel afraid. In this chapter you learn to find **what** cost money, **where**, and **why**. After it, no line on the bill should be a mystery.

## Where is the bill?

Open **Billing and Cost Management** in the console. You will use four pages:

| Page | It answers |
|---|---|
| **Home** | How much this month, and how much by the end of the month? |
| **Bills** | Which service, which Region, which exact charge? |
| **Payments** | Is there an unpaid invoice? Which card is used? |
| **Credits** | How many credits are left, and when do they expire? |

> [!tip] "You need permissions"
> If you see this message, you are not root and billing access is off. Log in as root once, open the **Account** page, and activate **IAM user and role access to Billing information**. Then give the user the `Billing` policy.

```screen
path: Billing and Cost Management > Home
region: Global
title: The first page of Billing
menu: *Home | Bills {1} | Payments {2} | Credits {3} | Cost Explorer | Budgets | Cost Anomaly Detection | Free Tier | Savings Plans
panel: Cost summary
info: Month-to-date cost = $81.42 {4}
info: Last month's cost for same time period = $52.10
info: Total forecasted cost for current month = $127.90 {5}
info: Last month's total cost = $78.33
panel: Cost monitor {6}
info: Budgets status = Over budget (1)
info: Cost anomalies status (MTD) = Anomalies detected (1)
panel: Recommended actions {7}
alert: warn 1 budget is over its threshold
alert: info Savings opportunities: $38.20 a month
bars: 48,52,61,55,78,81 | Cost trend for the last months
---
1. **Bills.** Every line of every month.
2. [!] **Payments.** If a payment failed, you see it here. Unpaid bills can close your account.
3. **Credits.** What is left, and **until when**.
4. **Month-to-date.** What you used so far. It can be one day old.
5. [+] **Forecast.** The most useful number on this page. Is it much higher than last month? Then look now, not at the end of the month.
6. **Cost monitor.** Budgets and strange jumps.
7. [+] **Recommended actions.** AWS shows how you can save, for example a disk that nobody uses.
```

## Four numbers that look similar

| Number | Meaning |
|---|---|
| **Month-to-date cost** | What you used so far this month |
| **Forecast** | What AWS thinks the full month will cost |
| **Last month total** | The final bill |
| **Amount due** | What you must pay now |

> [!key] The numbers are late
> Cost data is **not live**. It usually appears within 24 hours, and some services take longer. If you delete a server now, today's bill does not go down at once. Check again tomorrow.

## Open the bill, step by step

1. Open **Bills** and choose the month.
2. Go to **Charges by service**. Sort by amount, from big to small.
3. Open the top service. You see the **Regions**.
4. Open a Region. You see each **line**.

Example:

```output
Elastic Compute Cloud                                         $81.42
  US East (N. Virginia)                                       $48.57
    NatGateway
      $0.045 per NAT Gateway Hour            730.000 Hrs      $32.85
      $0.045 per GB Data Processed           114.000 GB        $5.13
    Elastic Block Store
      $0.08 per GB-month of gp3 storage      132.375 GB-Mo    $10.59
  Asia Pacific (Mumbai)                                       $32.85
    ...
```

Two surprises are here:

1. The big cost is under "Elastic Compute Cloud", but it is **not a server**. It is a NAT gateway.
2. There is a cost in **Mumbai**. Did you know that you had something there?

## How to read one line

```text
$0.045 per NAT Gateway Hour     730.000 Hrs     $32.85
   |            |                    |             |
 price       what it is          how much       price × how much
```

Each line has a price, a quantity and a total. If the quantity is **730 hours**, one thing ran all month. If it is **1,460 hours**, two things ran all month. This is a very useful trick: **hours ÷ 730 = how many**.

## Usage type: the secret code

In Cost Explorer and reports, each charge has a **usage type**. It looks strange, but it is easy to read.

| Usage type | Means |
|---|---|
| `BoxUsage:t3.micro` | A normal (on-demand) t3.micro server |
| `SpotUsage:m7g.large` | A Spot server |
| `EBS:VolumeUsage.gp3` | gp3 disk space |
| `EBS:SnapshotUsage` | Disk backups |
| `NatGateway-Hours`, `NatGateway-Bytes` | NAT gateway time, and data |
| `PublicIPv4:InUseAddress`, `PublicIPv4:IdleAddress` | Public IPs, used and unused |
| `LoadBalancerUsage`, `LCUUsage` | Load balancer time, and how busy it is |
| `DataTransfer-Out-Bytes` | Data to the internet |
| `DataTransfer-Regional-Bytes` | Data between zones |
| `TimedStorage-ByteHrs` | Stored data in S3 or CloudWatch Logs |
| `DataProcessing-Bytes` | Logs written to CloudWatch |
| `Requests-Tier1`, `Requests-Tier2` | S3 uploads and lists, and S3 downloads |

The start of the code is the **Region**. No letters means Virginia. `USE2` is Ohio, `USW2` is Oregon, `APS3` is Mumbai, `APS1` is Singapore, `EU` is Ireland. So `APS3-BoxUsage:t3.micro` is a small server in Mumbai.

> [!mistake] Mumbai is APS3, not APS1
> The Region code is `ap-south-1`, but the billing code is `APS3`. `APS1` is Singapore (`ap-southeast-1`).

## "EC2-Other": what is that?

In Cost Explorer, one of the biggest lines is often **EC2-Other**. It is everything around servers, but not the servers:

- EBS disks and snapshots
- NAT gateways
- Data between zones
- Elastic IP addresses that are not in use
- Extra CPU credits for T servers

To see which one, group by **usage type**. The chapter [Cost Explorer](#/ch/cost-explorer) shows how.

## Tax, currency and invoices

- **Tax** (VAT, GST or sales tax) is added on top. Add your tax number under **Tax settings**, so that the invoice is correct for your company.
- Prices are in US dollars. AWS can charge some cards in your own currency. You can choose it under **Payment preferences**. Your bank may add its own exchange fee.
- In some countries, the invoice comes from a local AWS company.
- Download the **PDF invoice** from **Bills** or **Payments** after the month is closed.

## If a payment fails

Do not ignore it. AWS sends emails, and after some time it can **suspend** the account. Then your website stops.

1. Open **Payments** and look for unpaid invoices.
2. Update your card under **Payment preferences**.
3. Choose **Complete payment** and pay again.
4. If you cannot pay now, open a support case about billing. It is free on every support plan.

> [!tip] Use a good email address
> AWS sends bill and security messages to the root email. For a company, use a shared address, such as `aws@company.com`, and add **alternate contacts** for billing and security on the Account page.

## Do this now: a 10-minute bill reading

1. Open last month's bill.
2. Write down the top five services.
3. For each one, write one sentence: "This is for ...".
4. If you cannot finish a sentence, you have found something to check.
5. Look at the Region list. Is there a Region you do not use?

> [!exercise] Read these lines
> 1. `APS3-BoxUsage:t3.micro   1,460 hours`
> 2. `EU-NatGateway-Bytes   900 GB`
> 3. `EBS:VolumeUsage.gp2   500 GB-Mo`, but you have only one server with 30 GB
> 4. `PublicIPv4:IdleAddress   2,190 hours`
> 5. "Month-to-date" is $40 on the 10th. The forecast says $120. Is this a problem?
>
> **Answers:** 1. Two small servers in Mumbai, the whole month: 1,460 ÷ 730 = 2. 2. 900 GB went through a NAT gateway in Ireland, about $40 to $45. 3. Old disks that belong to no server. Look for `available`. And `gp2` is the old type. 4. Three public addresses that nobody uses, $10.95 a month. Give them back. 5. No, the days are all the same: $4 a day, $120 a month. It is a problem if you expected $40. Then look for what is running.

## Summary

- **Bills** shows service, then Region, then each line.
- Hours ÷ 730 tells you how many things were running.
- "EC2-Other" is disks, NAT gateways and data, not servers.
- Cost data can be a day late.
- A failed payment can stop your account, so act quickly.

```quiz
Q: A line says 2,190 hours of db.t4g.micro in one month. How many databases ran all month?
A: Three. 2,190 ÷ 730 = 3.
Q: What does APS3-NatGateway-Hours mean?
A: Time for a NAT gateway in Mumbai.
Q: You deleted a server an hour ago, but the bill did not change. Is something wrong?
A: Probably not. Billing data can take 24 hours or more to update.
```
