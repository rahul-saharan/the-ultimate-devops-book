# SES: Send Emails That Arrive

Almost every app sends emails: "Welcome!", "Your password", "Your invoice". **Amazon SES** (Simple Email Service) sends them for a very low price. The hard part is not the sending. It is to arrive in the **inbox** and not in the **spam** folder.

## Two kinds of email

| Kind | Example | Rule |
|---|---|---|
| **Transactional** | Password reset, invoice, order | The user did something and waits for it |
| **Marketing** | News, offers | The user must say yes first, and must be able to unsubscribe |

Send them from different addresses, for example `mail.shop.com` and `news.shop.com`. If people mark your news as spam, your password emails still arrive.

## How an email travels

```arch
title: What happens between your app and the inbox
size: 5.8x3
node: app "Your app" 0,0.3 lambda
node: ses "SES|signs and sends" 1.6,0.3 ses
node: mail "Gmail, Outlook" 3.3,0.3 mail:red
node: in "Inbox" 4.8,0 check:green
node: spam "Spam" 4.8,1.1 cross:red
node: dns "Your DNS|SPF, DKIM, DMARC" 3.3,1.8 route53
node: ev "Bounces and|complaints" 1.6,1.8 sns
edge: app > ses
edge: ses > mail
edge: mail > dns "really from you?" bt
edge: mail > in ok
edge: mail > spam bad
edge: ses > ev bt
step: app > ses | Your code calls SES with the sender, the receiver and the text.
step: ses > mail | SES adds a digital signature and sends the email to the server of the receiver.
step: mail > dns | Gmail asks your **DNS**: "Is SES allowed to send for this domain? Is the signature right?"
step: mail > in | Everything is right, and people like your emails: **inbox**.
step: mail > spam | A record is missing, or many people complained: **spam**.
step: ses > ev | Did the address not exist? SES tells you. You must stop writing to it.
```

## Three records that prove "it is really me"

| Record | In simple words |
|---|---|
| **SPF** | The list of servers that may send for my domain |
| **DKIM** | A signature on each email. Nobody can change the text on the way. |
| **DMARC** | What the receiver should do when SPF and DKIM fail: nothing, spam, or reject |

Since 2024, Google and Yahoo require these from everybody who sends many emails. In practice, always set all three.

## Set it up

### 1. Tell SES your domain

```bash
aws sesv2 create-email-identity --email-identity shop.example.com
```

```output
{
    "IdentityType": "DOMAIN",
    "VerifiedForSendingStatus": false,
    "DkimAttributes": {
        "Status": "NOT_STARTED",
        "Tokens": ["abc123...", "def456...", "ghi789..."]
    }
}
```

Now create three CNAME records in your DNS, one for each token:

| Name | Value |
|---|---|
| `abc123._domainkey.shop.example.com` | `abc123.dkim.amazonses.com` |

If your domain is in Route 53, the SES console can create them for you with one button.

### 2. Add DMARC

A TXT record with the name `_dmarc.shop.example.com`:

```text
v=DMARC1; p=none; rua=mailto:dmarc@shop.example.com
```

Start with `p=none` (only report). After some weeks without problems, change it to `p=quarantine`.

### 3. Leave the sandbox

New accounts are in the **sandbox**, a safe playground:

- You can send **only to addresses that you verified**.
- 200 emails in 24 hours, one per second.

To leave it, open SES, then **Account dashboard**, then **Request production access**. Explain in simple words **who** gets your emails, **why**, and **what you do with bounces**. A person at AWS reads it, usually within a day.

> [!tip] Write a good request
> Bad: "We want to send emails." Good: "We run an online shop. Customers get an order confirmation and password emails after they ask for them. About 500 a day. Bounces and complaints go to an SNS topic, and our code blocks these addresses."

## Send from code

```python file=send.py
import boto3

ses = boto3.client("sesv2")


def send_welcome(to: str, name: str) -> str:
    answer = ses.send_email(
        FromEmailAddress="Shop <hello@shop.example.com>",
        Destination={"ToAddresses": [to]},
        Content={
            "Simple": {
                "Subject": {"Data": "Welcome!"},
                "Body": {
                    "Text": {"Data": f"Hello {name},\nyour account is ready."},
                    "Html": {"Data": f"<p>Hello {name},<br>your account is ready.</p>"},
                },
            }
        },
    )
    return answer["MessageId"]
```

Always send a **text** version too. It helps old mail programs and the spam filters.

> [!warning] Names from users
> In the example, `name` comes from a user and goes into HTML. In real code, use `html.escape(name)`, so nobody can put their own HTML into your emails.

Put a queue in front: your app writes a message to [SQS](#/ch/sqs), and a Lambda function sends the email. If SES is slow, your user does not wait.

## Bounces and complaints: the most important part

- **Bounce:** the address does not exist.
- **Complaint:** a person pressed "This is spam".

If too many of your emails bounce or get complaints, AWS **stops** your sending. Keep bounces under 5% and complaints under 0.1%.

1. Turn on the **suppression list** of the account. SES then does not send again to an address that bounced.
2. Send bounce events to SNS, and mark these users in your database.
3. Never buy a list of addresses.

SES has test addresses, so you can try this without damage:

```text
success@simulator.amazonses.com
bounce@simulator.amazonses.com
complaint@simulator.amazonses.com
```

## What does it cost?

| Item | Price |
|---|---|
| Sending | $0.10 per 1,000 emails |
| Attachments | $0.12 per GB |

> [!cost] Example
> A shop sends 30,000 emails a month without attachments: 30 × $0.10 = **$3**. Other email companies take $15 to $35 for this, but they give you a nice editor and statistics.

## Common mistakes

| Mistake | Result |
|---|---|
| Still in the sandbox | `Email address is not verified` |
| Verified in one Region, sending from another | The same error. Identities belong to one Region. |
| No DKIM or DMARC | Spam folder |
| Sending from `@gmail.com` | Spam folder, because Gmail does not allow SES to send for it |
| 50,000 emails on the first day | Blocked. Start small and grow for some weeks. |

## Clean up

```bash
aws sesv2 delete-email-identity --email-identity shop.example.com
```

Also delete the DNS records.

> [!exercise] Why does nobody get my email?
> 1. `dig +short TXT my-shop.com` shows `v=spf1 include:_spf.google.com ~all`. You send with SES from `my-shop.com`. Is something missing?
> 2. Your emails arrive in the spam folder at Gmail. What do you check first?
> 3. After a big campaign, 8% of the emails bounce. What is the danger?
> 4. You send 50,000 emails a month at $0.10 for 1,000. What does it cost?
>
> **Answers:** 1. For SES, the most important record is DKIM: three CNAME records from the console. The SPF record belongs to the *MAIL FROM* domain, for example `mail.my-shop.com`. The record that you see is for Gmail, leave it. 2. Send one to yourself, choose **Show original**, and look for `SPF: PASS`, `DKIM: PASS` and `DMARC: PASS`. 3. AWS looks at your account from about 5% and can stop it at about 10%. Delete bad addresses at once, and never buy a list. 4. $5.

## Summary

- SES is cheap. The real work is to be trusted.
- Set SPF, DKIM and DMARC for your domain.
- Leave the sandbox with a clear request.
- Stop writing to addresses that bounce, or AWS stops you.

```quiz
Q: You get "Email address is not verified", but your domain is verified. What could it be?
A: You are still in the sandbox and the receiver is not verified, or you use another Region.
Q: What does DKIM do?
A: It signs each email, so the receiver can see that it is really from your domain and nobody changed it.
Q: Why should you react to bounces?
A: Too many bounces hurt your reputation, and AWS can stop your sending.
```
