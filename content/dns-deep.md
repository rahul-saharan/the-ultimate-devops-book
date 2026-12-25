# DNS in Detail: Names, Records and Waiting

"It is always DNS." You will hear this joke in every team, because DNS is behind so many outages. The idea is easy: DNS changes a **name** into an **address**. The details are where people lose a day.

## Read a name from right to left

```mermaid
flowchart LR
  R[". <br/>root"] --> T["com<br/>top-level domain"] --> D["example<br/>your domain"]:::hl --> S["shop<br/>your subdomain"]
```

`shop.example.com` has levels. Each level knows only who is responsible for the next one.

| Word | Meaning |
|---|---|
| **Registry** | Runs a whole ending. Verisign runs `.com`. |
| **Registrar** | The shop where you rent the name: Cloudflare, Namecheap, GoDaddy, Route 53 |
| **DNS provider** | The servers that **answer** for your name. Often the registrar, but it can be somebody else. |
| **Zone** | The list of all records of your domain |
| **Apex** or **root** | The name without anything in front: `example.com` |
| **Resolver** | The helper that searches for you: from your internet provider, `1.1.1.1` or `8.8.8.8` |

> [!key] You rent a name, you do not buy it
> You pay each year, about $10 to $15 for a `.com`. If you forget, the name goes away, together with your website **and your email**. Switch on automatic renewal and use two people for the contact.

## How a name is found

```arch
title: Four questions for one address
size: 6x3.4
node: you "Your computer" 0,1.1 laptop:blue
node: res "Resolver|1.1.1.1" 2,1.1 search:teal
node: root "Root servers|who knows .com?" 4.6,0 globe
node: tld "Servers of .com|who knows example?" 4.6,1.1 globe:purple
node: auth "Your DNS provider|the address?" 4.6,2.2 route53
edge: you > res "shop.example.com?"
edge: res > root rl
edge: res > tld
edge: res > auth rl
step: you > res | Your computer looks into its own memory first. If the name is not there, it asks the **resolver**.
step: res > root | The resolver asks a root server: "Who is responsible for `.com`?"
step: res > tld | Then the servers of `.com`: "Who is responsible for `example.com`?" The answer is your **name servers**.
step: res > auth | At last it asks your DNS provider, and gets the record: `203.0.113.10`.
step: res > you | It gives you the answer, and **remembers** it for some time.
```

See it with your own eyes. `+trace` shows all the steps:

```bash
dig +trace github.com
dig +short github.com
dig github.com MX +short
```

If `dig` is missing: `sudo apt install dnsutils` on Ubuntu, `sudo dnf install bind-utils` on Amazon Linux. On Windows, `nslookup github.com` shows the simple answer.

## The records

| Type | Says | Example |
|---|---|---|
| **A** | The IPv4 address of a name | `shop → 203.0.113.10` |
| **AAAA** | The IPv6 address | `shop → 2001:db8::10` |
| **CNAME** | "This name is a nickname for that name" | `www → my-site.netlify.app` |
| **MX** | Where email goes | `@ → 10 mail.example.net` |
| **TXT** | Any text. Used to prove things. | `@ → "v=spf1 include:... -all"` |
| **NS** | Who answers for this zone | `@ → ada.ns.cloudflare.com` |
| **CAA** | Which authority may make certificates | `@ → 0 issue "letsencrypt.org"` |
| **SRV** | Name, port and weight of a service | Used by some games, chats and databases |
| **PTR** | From address back to name | Important for email servers |

`@` means the apex, your domain without anything in front.

## The two rules of CNAME

**Rule 1: a CNAME lives alone.** If `www` has a CNAME, it can have no other records.

**Rule 2: no CNAME at the apex.** The apex always has NS records, and by rule 1 that does not fit. So `example.com → my-site.netlify.app` is not allowed as a CNAME.

This is a real problem, because many platforms give you only a **name**, and not an address. There are three ways out:

| Way | How | Who offers it |
|---|---|---|
| **ALIAS**, **ANAME**, "CNAME flattening" | Your DNS provider looks up the name itself and answers with the address | Cloudflare, Route 53 (alias), DNSimple, Porkbun, Namecheap and others |
| **A record** | The platform gives you fixed addresses | Netlify, GitHub Pages, Render, Vercel |
| **Redirect** | `example.com` only sends people to `www.example.com` | Many registrars |

## TTL, and the myth of "propagation"

**TTL** (time to live) is a number of seconds. It tells every resolver how long it may remember an answer. TTL 3600 means: for up to one hour, people can still get the **old** address.

People say "DNS needs 48 hours to propagate". Nothing is spreading. Old answers are only **expiring**, one resolver after the other. If you know the TTL, you know how long you must wait:

- A changed record: wait the **old** TTL.
- A new name: works at once. But if somebody asked **before** you made it, the answer "does not exist" is also remembered, often for some minutes up to an hour.
- Changed name servers: up to 48 hours, because the servers of `.com` use a TTL of two days.

> [!best] Move a website without a pause
> 1. **Two days before:** set the TTL to 300 (five minutes).
> 2. Start the new server, and test it with `curl --resolve shop.example.com:443:203.0.113.99 https://shop.example.com/`. This uses the new address only for this one command.
> 3. Change the record. After five to ten minutes, almost everyone is on the new server.
> 4. Let the old server run for one more day. Look at its log. When nobody comes, delete it.
> 5. Set the TTL back to 3600.

## Email needs DNS too

If you connect a domain and delete the wrong record, your email stops, and often nobody notices for a day. These belong to email:

| Record | Job |
|---|---|
| **MX** | Where to deliver |
| **TXT with `v=spf1`** | Which servers may send in your name |
| **TXT or CNAME with `_domainkey`** | DKIM: the key for the signature |
| **TXT at `_dmarc`** | What to do with fake mail |

Copy the complete list of records **before** you change anything. A screenshot is enough. More about sending mail is in [Send Email With SES](#/ch/ses-email).

## Private DNS

Inside a network, names can have other answers than outside:

- In a **VPC**, a private hosted zone can say `db.internal → 10.0.2.15`.
- In **Kubernetes**, CoreDNS gives each service a name such as `api.shop.svc.cluster.local`.
- In **Docker Compose**, the service name is the DNS name.
- On your laptop, the file `/etc/hosts` wins against everything. Many people have searched for hours because of one old line in it.

## DNS and security

> [!warning] Subdomain takeover
> `blog.example.com` is a CNAME to a page at a hosting company. You delete the page, but you forget the record. Now a stranger can make a page with the same name there, and it appears under **your** domain. So delete the DNS record **first**, and the resource after it.

- Protect the account at your registrar with MFA. Whoever has it owns your website and your email.
- Switch on the **transfer lock**.
- **DNSSEC** signs the answers, so nobody can fake them. It is one click at many providers. Switch it off before you move to other name servers, or the domain goes dark.

## When it does not work

| You see | Meaning | Look at |
|---|---|---|
| `NXDOMAIN` | The name does not exist | A typing mistake, or the record is in the wrong zone |
| `SERVFAIL` | The resolver got no good answer | Broken DNSSEC, or dead name servers |
| Old address | A cache | `dig @1.1.1.1` and `dig @8.8.8.8`, then compare |
| Right in `dig`, wrong in the browser | A cache on your computer | Try another browser, or your phone without Wi-Fi |
| `example.com.example.com` | Your provider adds the domain by itself | Write only `www`, not `www.example.com` |

Ask the source itself, without any cache in between:

```bash
dig +short NS example.com
dig +short www.example.com @$(dig +short NS example.com | head -1)
```

> [!exercise] Be a detective
> Choose three websites that you use. With `dig`, find out: Who is their DNS provider (NS)? Who does their email (MX)? Which tools do they use (TXT)? You will be surprised how much a company shows in public.
>
> **What you often see:** Name servers such as `ns-123.awsdns-15.com` (Route 53) or `anna.ns.cloudflare.com` (Cloudflare). MX records with `google.com` (Gmail for companies) or `mail.protection.outlook.com` (Microsoft 365). TXT records such as `atlassian-domain-verification=…` or `docusign=…` tell you which tools the company uses. Attackers read this too. Delete the TXT records of tools that you no longer use.

## Summary

- A resolver asks root, then the ending, then your DNS provider. Then it remembers the answer for the TTL.
- A CNAME lives alone and cannot be at the apex. Use ALIAS or an A record there.
- "Propagation" is only waiting for old answers to expire. Lower the TTL before a move.
- Save all records before you change something, because email depends on them.

```quiz
Q: Why can you not use a CNAME for example.com itself?
A: The apex always has NS records, and a CNAME may not live together with other records.
Q: You changed an A record with a TTL of 86400. How long can some users see the old server?
A: Up to one day, because 86,400 seconds are 24 hours.
Q: You delete a website at a hosting company. What must you also delete, and in which order?
A: The DNS record, and first. Otherwise a stranger can take over the subdomain.
```
