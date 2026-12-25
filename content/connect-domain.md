# Connect Your Domain: A Guide for Every Famous Platform

Your app is online, but the address is `my-app-x7f3.vercel.app`. You want `example.com`. The steps are the same on every platform in the world. Only the values are different. Read the general part first, then jump to your platform.

## The four steps, everywhere

```arch
title: Three places work together
size: 6x2.95
node: reg "Registrar|you rent the name" 0.1,0.7 book:blue
node: dns "DNS provider|the records" 2.2,0.7 route53
node: plat "Platform|your app" 4.6,0.7 cloud:green
node: ca "Certificate|automatic" 4.6,1.85 lock:teal
edge: reg > dns "name servers"
edge: dns > plat "A, CNAME, TXT"
edge: plat > ca
step: plat | **1. Tell the platform.** Add the domain in the settings of your app. The platform shows you the records that it needs.
step: dns > plat | **2. Make the records.** Go to your DNS provider and create exactly these records.
step: plat > ca | **3. Wait for the check.** The platform sees the records, and gets a certificate. Usually minutes, sometimes hours.
step: reg > dns | **4. Choose the main address,** with or without `www`, and redirect the other one.
```

> [!key] Always add the domain to the platform first
> If you only make the DNS record, visitors arrive, but the platform says "I do not know this name", and shows a 404 or a certificate error.

## Where are my DNS records?

They are not always at the company where you paid. Ask DNS who is responsible:

```bash
dig +short NS example.com
```

| The answer contains | Go to | Menu |
|---|---|---|
| `cloudflare.com` | Cloudflare | Your domain, then **DNS**, then **Records** |
| `awsdns` | AWS Route 53 | **Hosted zones** |
| `domaincontrol.com` | GoDaddy | **My Products**, then **DNS** |
| `registrar-servers.com` | Namecheap | **Domain List**, **Manage**, **Advanced DNS** |
| `dns-parking.com` | Hostinger | **Domains**, **DNS / Nameservers** |
| `googledomains.com` or `squarespacedns.com` | Squarespace | **Domains**, **DNS Settings** |
| `vercel-dns.com` or `nsone.net` | Vercel or Netlify | You gave your DNS to the platform |

The page looks almost the same everywhere:

```screen
cloud: plain
path: Domains > example.com > DNS
title: The DNS page of a typical registrar
menu: Overview | *DNS records | Name servers | Email
bar: DNS records || Export {1} | !Add record {2}
table: Type | Name | Value | TTL
row: A {3} | @ {4} | 203.0.113.10 | 1 hour
row: CNAME | www | my-site.netlify.app {5} | 1 hour
row: MX {6} | @ | 10 mail.example.net | 1 hour
row: TXT | @ | v=spf1 include:mail.example.net -all | 1 hour {7}
---
1. [+] **Export.** Saves all records in a file. Do this before every change. If there is no button, take a screenshot.
2. **Add record.** Opens a small form with the same four fields.
3. **Type.** The platform tells you which one: A, AAAA, CNAME or TXT.
4. **Name** (or **Host**). `@` is the domain itself, `www` is `www.example.com`. Do not write the full name, or you get `www.example.com.example.com`.
5. **Value** (or **Points to**, **Target**). Copy it from the platform. No `https://` and no path.
6. [!] **MX.** This is your email. Never delete it when you connect a website.
7. **TTL.** How long others remember this record. 1 hour is fine. Use 5 minutes while you are changing things.
```

## With or without www?

Both must work, and one must redirect to the other. For the technique, `www` is easier, because a **CNAME** is allowed there. If your DNS provider can do ALIAS or CNAME flattening, choose what you like better.

> [!best] Cloudflare for the DNS, wherever your app is
> The DNS of Cloudflare is free, quick, and allows a CNAME at the apex. You can keep the domain at your registrar, and only change the name servers.

## All platforms in one table

These values were checked in December 2026. **Copy the values that your platform shows you.** Many of them are different for each project now.

| Platform | `www` or another subdomain | Apex `example.com` |
|---|---|---|
| **Vercel** | CNAME to your own target, such as `d1d4fc829fe7bc7c.vercel-dns-017.com` | A record from your project settings |
| **Netlify** | CNAME to `my-site.netlify.app` | ALIAS to `apex-loadbalancer.netlify.com`, or A `75.2.60.5` |
| **GitHub Pages** | CNAME to `my-name.github.io` | Four A records (below) |
| **Cloudflare Pages** | CNAME to `my-site.pages.dev` | The domain must use Cloudflare name servers |
| **Render** | CNAME to `my-app.onrender.com` | ALIAS to the same, or A `216.24.57.1` |
| **Railway** | CNAME **and** TXT, both from the dashboard | ALIAS or flattened CNAME only |
| **Fly.io** | CNAME from `fly certs setup` | A and AAAA of your app |
| **Heroku** | CNAME to your `…herokudns.com` target | ALIAS or flattened CNAME only |
| **DigitalOcean App Platform** | CNAME to `my-app.ondigitalocean.app` | Flattened CNAME, or the A records that it shows |
| **Firebase Hosting** | The records of the wizard | The records of the wizard |
| **Google Cloud Run** | CNAME from the domain mapping | A and AAAA from the domain mapping |
| **Azure App Service** | CNAME to `my-app.azurewebsites.net`, TXT `asuid.www` | A record, and TXT `asuid` |
| **Azure Container Apps** | CNAME to the app, TXT `asuid.www` | A of the environment, and TXT `asuid` |
| **AWS Amplify, CloudFront, load balancer** | CNAME, or alias in Route 53 | Alias in Route 53, or ALIAS at another provider |
| **Shopify** | CNAME to `shops.myshopify.com` | A `23.227.38.65` |
| **Your own server** | A to the IP address | A to the IP address |

## Websites and frontends

### Vercel

```screen
cloud: plain
path: my-site > Settings > Domains
title: Vercel: the domain page of a project
menu: General | *Domains | Environment Variables | Git
bar: Domains || !Add Domain {1}
alert: warn www.example.com: Invalid Configuration {2}
table: Type | Name | Value
row: CNAME | www | d1d4fc829fe7bc7c.vercel-dns-017.com {3}
buttons: Refresh {4} | Edit {5}
---
1. **Add Domain.** Type `example.com`. Vercel offers to add `www` too, and to redirect one to the other. Accept it.
2. **Invalid Configuration.** Normal at the beginning. It only means that the DNS record is not there yet.
3. [+] **Value.** This target belongs only to your project. Old guides show one shared value for everybody. Use this one.
4. **Refresh.** Checks the DNS again.
5. **Edit.** Here you choose the redirect, or connect the domain to a Git branch, such as `test.example.com` to the branch `dev`.
```

The same in the terminal:

```bash
vercel domains add example.com my-site
vercel domains verify example.com --project my-site
```

The second command prints the records that you need.

### Netlify

Open **Domain management**, then **Add a domain**. Make the CNAME for `www`. For the apex, use the ALIAS, because it is safer than the fixed address. Or press **Set up Netlify DNS** and move the name servers. Then Netlify does everything.

### GitHub Pages

In the repository: **Settings**, then **Pages**, then **Custom domain**. This creates a file with the name `CNAME` in your repository, if you publish from a branch. Records for the apex:

```text
@    A      185.199.108.153
@    A      185.199.109.153
@    A      185.199.110.153
@    A      185.199.111.153
www  CNAME  my-name.github.io
```

When the check is green, tick **Enforce HTTPS**. Also verify the domain in the settings of your **account**, under **Pages**. GitHub gives you a TXT record. After that, nobody else can use your domain on GitHub.

### Cloudflare Pages and Workers

If the domain is already on Cloudflare, it takes ten seconds: open the project, **Custom domains**, type the name, done. Cloudflare makes the record and the certificate alone.

## Apps and containers

### Render, Railway, Fly.io, Heroku

| Platform | Where | Be careful |
|---|---|---|
| **Render** | Service, **Settings**, **Custom Domains** | Remove old **AAAA** records. Render uses only IPv4. |
| **Railway** | Service, **Settings**, **Networking**, **Custom Domain** | Without the **TXT** record, you get a 404, even if the CNAME is right |
| **Fly.io** | `fly certs add www.example.com`, then `fly certs check www.example.com` | The AAAA record or a TXT record proves that the name is yours |
| **Heroku** | `heroku domains:add www.example.com -a my-app` | Each domain gets **its own** target. Do not point to `herokuapp.com`. |

### Your own server or VPS

A server from Hetzner, DigitalOcean, Hostinger, Lightsail or EC2 has an IP address:

```text
@    A   203.0.113.10
www  A   203.0.113.10
```

On AWS, take an **Elastic IP** first. Without it, the address changes when you stop the server. For the certificate, Caddy needs only two lines. The next steps are in [Reverse Proxy](#/ch/reverse-proxy).

A server **at home** often has no fixed public address. The solution is a tunnel. See [Your Cloud at Home](#/ch/home-cloud).

## The big clouds

### AWS

| Service | What you do |
|---|---|
| **CloudFront** | 1. Certificate in ACM, in the Region **us-east-1**. 2. Add the name to **Alternate domain names**. 3. DNS record to `d111111abcdef8.cloudfront.net`. |
| **Load balancer** | 1. Certificate in ACM in the **same Region**. 2. HTTPS listener on 443. 3. DNS record to the name of the load balancer. |
| **API Gateway** | **Custom domain names**, choose the certificate, map it to your API |
| **Amplify** | **Hosting**, **Custom domains**. It shows all records, or makes them in Route 53. |
| **S3 website** | S3 alone has no HTTPS for your domain. Put CloudFront in front of it, as in [Project 1](#/ch/project-static-site). |

If the DNS is in **Route 53**, use an **alias** record. It works at the apex, it is free, and it follows the address of the service. If the DNS is somewhere else, use a CNAME for `www`, and ALIAS or flattening for the apex.

> [!note] ACM also wants a record
> ACM gives you a strange CNAME such as `_3639ac514e785e898d2646601fa951d5.example.com`. It proves that the domain is yours. **Leave it there forever.** ACM needs it for each renewal.

### Azure

**App Service** needs a paid plan (not **Free F1**). Open **Custom domains**, then **Add custom domain**. Azure shows two records: the CNAME, and a TXT record with the name `asuid.www`. The TXT record protects you against a takeover.

**Container Apps**, in the terminal. First create the two DNS records, then:

```bash
az containerapp hostname add -g shop-rg -n shop --hostname www.example.com
az containerapp hostname bind -g shop-rg -n shop --environment shop-env \
  --hostname www.example.com --validation-method CNAME
```

### Google Cloud

Cloud Run has three ways:

| Way | Good for | Cost |
|---|---|---|
| **Domain mapping** | Small projects. It is still a preview, and works only in some Regions, for example `us-central1` and `europe-west1`. | Free |
| **Firebase Hosting** in front | Websites with some API | Free to start |
| **Application Load Balancer** | Real production. Google recommends it. | From about $18 a month |

```bash
gcloud beta run domain-mappings create --service shop \
  --domain www.example.com --region us-central1
```

The command prints the records. The first time, you must prove in Google Search Console that the domain is yours.

## Shops and website builders

| Platform | Records |
|---|---|
| **Shopify** | A `@` to `23.227.38.65`, AAAA `@` to `2620:0127:f00f:5::`, CNAME `www` to `shops.myshopify.com` |
| **Squarespace** | A `@` to `198.185.159.144`, `198.185.159.145`, `198.49.23.144` and `198.49.23.145`, CNAME `www` to `ext-cust.squarespace.com`, and one CNAME with your personal code |
| **WordPress.com** | Best with name servers: `ns1.wordpress.com`, `ns2.wordpress.com`, `ns3.wordpress.com` |
| **Wix** | Best with the name servers that Wix shows you |

If you give away the **name servers**, all records move to the new place. Then copy your **MX and TXT** records there first, or your email stops.

## Check that it works

```bash
D=www.example.com
dig +short "$D"
curl -sI "http://$D"  | grep -iE '^(HTTP|location)'
curl -sI "https://$D" | grep -iE '^(HTTP|location)'
```

You want to see: an address, then a redirect (301 or 308) to `https://`, then `200`.

| Problem | Reason and solution |
|---|---|
| `dig` shows nothing | The record is in the wrong place. Look at `dig +short NS example.com`. |
| `dig` shows two different companies | An old A or AAAA record is still there. Delete it. |
| Certificate does not come | A **CAA** record forbids it, an old `_acme-challenge` record is left over, or the orange cloud of Cloudflare hides you. Set it to "DNS only" until the certificate is there. |
| Too many redirects | Cloudflare is set to **Flexible**. Change it to **Full (strict)**. |
| 404, but DNS is right | You did not add the domain to the platform, or a TXT record is missing |
| Works for you, not for a friend | The old answer is still in a cache. Wait for the TTL. |
| Email is dead | You deleted MX or SPF. Put them back from your export. |

> [!cost] What does it cost?
> A `.com` name costs about $10 to $15 a year. Look at the price of the **second** year, not only the offer for the first one. DNS is free at Cloudflare and at most registrars. Route 53 costs $0.50 a month for each zone. The certificate is free everywhere.

> [!exercise] Practice without buying a name
> Put a small page on GitHub Pages or Netlify. Then find out with `dig` which records their free address uses. If you own a domain, connect only `test.example.com` to it. A subdomain is the safest way to learn, because nothing else can break.
>
> **What you should see:** `dig +short my-name.github.io` shows four addresses that begin with `185.199.`. Many websites share them. For `test.example.com` you need only one CNAME record, which points to the address of your host. After you saved it, `dig +short test.example.com` shows the CNAME and then the addresses.

## Summary

- Platform first, then DNS records, then wait for the certificate, then the redirect.
- Copy the values from **your** dashboard. Many platforms give each project its own.
- `www` uses a CNAME. The apex uses A, ALIAS or flattening.
- Export your records before you start, and never touch MX.

```quiz
Q: You made the right CNAME, but the platform shows a 404. What did you probably forget?
A: To add the domain in the settings of the platform, or its TXT record.
Q: In which Region must the certificate be for CloudFront?
A: In us-east-1, for every distribution.
Q: Why should the ACM record stay in your DNS after the certificate is ready?
A: ACM checks it again before each renewal. Without it, the certificate ends one day.
```
