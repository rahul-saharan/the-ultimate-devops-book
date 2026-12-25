# Open Your AWS Account Safely

In this chapter you open an account, protect it, and set a cost alert. Do all of this **before** you create any server. It takes about 20 minutes and it can save you a lot of money.

## Two ways to sign up

Since late 2026, AWS has two sign-up paths. AWS is opening the new one step by step, so you may not see it yet.

| | **Sign up (new)** | **Sign up (advanced)** |
|---|---|---|
| Best for | Beginners, small projects | Companies, people who need every service |
| Sign in with | Email, Google, GitHub, Apple or Amazon | Email and password |
| Region | AWS picks one for you | You choose |
| **Monthly spend limit that stops your project** | **Yes** (paid plan) | No |
| Savings Plans, AWS Marketplace, all settings | No, until you turn on advanced features | Yes |

> [!key] Which one should a beginner choose?
> If you can use the **new** sign-up, choose it. Its **spend limit** can pause your project when your cost reaches your limit. The classic account has no simple "stop at $20" switch. You can turn on advanced features later, but you cannot go back.

Some chapters in this book, such as building your own network in many Regions, need the advanced features. You can still read them and use the ideas.

## Free plan or paid plan

New customers start on the **free plan** in the new sign-up. In the advanced sign-up you choose.

| | Free plan | Paid plan |
|---|---|---|
| Credits for new customers | $100 at sign-up, and up to $100 more for small tasks | The same |
| Can you be charged? | **No**, until you upgrade | Yes, after credits are used |
| Ends | After 6 months, or when credits run out | Does not end |
| Services | Most, but not all | All |

> [!warning] When the free plan ends
> Your account is closed and you lose access. AWS keeps your data for **90 days**. If you upgrade to a paid plan in that time, you get it back. After that, it is deleted forever. Put a reminder in your calendar for month five.

All the details are in [The Free Tier, Explained](#/ch/free-tier).

## Steps to sign up

1. Go to [aws.amazon.com](https://aws.amazon.com) and choose **Create account**.
2. Enter your email, or choose Google or GitHub if you see that option. Use an email that you will not lose.
3. Verify the email with the code.
4. Create a strong password. Use a password manager.
5. Enter your name and address. The address is used for tax and for your Region.
6. Most new customers do not need a card for the free plan. AWS may ask for one to check who you are. It can hold about $1 for a few days, and then releases it.

## Protect the account

The first login is called the **root user**. It can do anything, including closing the account. Thieves want it, because they can start hundreds of big servers and leave you the bill.

> [!jargon] MFA
> **Multi-factor authentication** means you need two things to log in: your password, and a code or key from your phone or device. If someone steals your password, they still cannot get in.

**Turn on MFA now**, for your main login. Open the menu with your account name, then **Security credentials**, then **Assign MFA device**. A passkey or an authenticator app is fine.

```screen
path: IAM > Security credentials
region: Global
title: Protect the root user
bar: My security credentials (root user)
alert: warn You don't have MFA assigned. As a security best practice, we recommend you assign MFA. {1}
bar: Multi-factor authentication (MFA) (0) || Assign MFA device {2}
h: Assign MFA device
input: Device name = my-phone {3}
radio: *Passkey or security key {4} | Authenticator app {5} | Hardware TOTP token
bar: Access keys (0) || Create access key {6}
---
1. **The warning.** It disappears when you are finished.
2. [+] **Assign MFA device.** Start here. You can add up to 8 devices.
3. **Device name.** Any name, so that you know later which phone it is.
4. [+] **Passkey or security key.** Your fingerprint, your face, or a USB key. It is the easiest and the strongest way.
5. **Authenticator app.** An app on your phone shows a new number every 30 seconds. You scan a QR code, and type two numbers, one after the other.
6. [!] **Create access key.** Do **not** press this as root. If such a key leaks, the thief owns your account.
```

> [!best] Add two devices
> You lose your phone, and you cannot log in. Add a second device today: another phone, or a security key in a drawer.

Two more rules:

- **Never create access keys for the root user.** An access key is a password for programs.
- In an advanced account, create a separate admin user for daily work and stop using root. [IAM in Simple Words](#/ch/iam-basics) shows how.

## Set a cost alert right now

**On the new sign-up with a paid plan:** open [settings.aws.com](https://settings.aws.com), go to **Billing**, and set a **spend limit** for your project. The smallest limit is $20 a month. You get warnings at 50%, 75% and 90%.

**On any account:** create a budget. It is free.

1. In the console search bar, type **Billing** and open **Billing and Cost Management**.
2. Choose **Budgets**, then **Create budget**.
3. Choose the template **Zero spend budget**. It emails you as soon as you spend more than $0.01.
4. Enter your email and choose **Create**.
5. Create a second one with **Monthly cost budget**, for example $10.

> [!warning] A budget is an alarm, not a wall
> A normal budget only sends an email. It does **not** stop your servers. Also, cost data can be many hours late. You still need to turn things off yourself.

## Clean up after every practice

Most beginner bills come from one thing: a resource that was left running. After each practice, delete what you made. Every hands-on chapter in this book ends with a **Clean up** section. Please do it each time.

> [!exercise] Check your own account
> 1. Log out, and log in again. Were you asked for a second device?
> 2. Open **IAM** and look at the security recommendations. Is there an access key for root?
> 3. Open **Budgets**. Is there a budget, and is your email address right?
> 4. Imagine that your phone falls into the water tonight. How do you log in tomorrow?
>
> **Answers:** 1. It must be **yes**. If not, stop here and turn on MFA. 2. It must say that root has **no** active access keys. If there is one, delete it. 3. A good start is $5, with a warning at 80% and one for the forecast. 4. With your second device. If you do not have one, add it now. Without it, you must prove to AWS who you are, and this can take days.

## Summary

- Use the new sign-up if you can. Its spend limit is the best protection for beginners.
- The free plan cannot charge you, but it ends after 6 months or when credits finish.
- Turn on MFA. Never make access keys for root.
- Set a budget before you create anything.

```quiz
Q: What is the root user?
A: The first login of the account. It can do everything, so protect it with MFA and avoid daily use.
Q: Does an AWS Budget stop your servers when you pass the limit?
A: No. A normal budget only sends an alert. A spend limit in the new sign-up can pause the project.
Q: What happens to your data when the free plan ends?
A: You lose access, and AWS keeps the data for 90 days. Upgrade in that time to get it back.
```
