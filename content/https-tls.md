# HTTPS and Certificates in Simple Words

The small **S** in `https://` means that nobody between you and the server can read or change your data. The technology is called **TLS**. Older people, and many buttons, still say **SSL**. It is the same idea.

An expired certificate is one of the most common reasons for an outage, even at very big companies. After this chapter, it will not happen to you.

## What does TLS give you?

| Promise | Without it |
|---|---|
| **Secret:** nobody can read it | The Wi-Fi in the café sees your password |
| **Not changed:** nobody can edit it | Somebody puts advertising, or worse, into your page |
| **Real:** you talk to the right server | A copy of your bank takes your money |

For the third promise you need a **certificate**.

> [!jargon] Certificate
> A small file that says: "The owner of this key controls the name `shop.example.com`." A company that browsers trust, a **certificate authority** (CA), has signed it.

A certificate does **not** say that the owner is honest. A thief can also have a certificate for the domain of the thief.

## The two keys

Each server has a pair of keys:

- The **public key** is inside the certificate. Everybody may have it.
- The **private key** stays on the server. Whoever has it can pretend to be you.

## What happens in the first milliseconds

```arch
title: The TLS handshake: from "hello" to a secret line
size: 5.6x2.2
node: b "Browser" 0.3,0.5 browser:blue
node: s "Server|has the private key" 2.5,0.5 server:orange
node: ca "Authority|for example Let's Encrypt" 4.4,0.5 check:green
edge: ca > s "signed the certificate" lr dashed
edge: b > s "1. hello, shop.example.com" tt
edge: s > b "2. certificate" lr
edge: b > s "3. secret data" bb ok
step: ca > s | Some weeks ago: the authority checked that the owner really controls the domain. Then it signed the certificate.
step: b > s | The browser says hello, and says **which name** it wants. One server can have hundreds of names.
step: s > b | The server sends its certificate, and proves that it has the private key.
step: b | The browser checks three things: Is it signed by an authority that I trust? Is the name right? Is the date right?
step: b > s | Both make a new secret key together, only for this visit. From now on, everything is encrypted.
```

This costs one extra trip to the server. That is one more reason to be close to your users.

## How do you get a certificate?

Free and automatic. That is the only good way today.

| Where your app runs | What you do |
|---|---|
| Vercel, Netlify, GitHub Pages, Render, Cloudflare | Nothing. Add the domain, and they make it. |
| AWS load balancer, CloudFront, API Gateway | Ask **ACM** (Certificate Manager). It renews itself. |
| Azure and Google Cloud | "Managed certificate" |
| Your own server | **Caddy** does it alone. Nginx needs **Certbot**. See [Reverse Proxy](#/ch/reverse-proxy). |
| Kubernetes | **cert-manager** |

Most of these use **Let's Encrypt**, a free authority that is run by a non-profit organization. A program talks to it with a protocol called **ACME**.

### How do they know that the domain is yours?

| Test | You must show | Good for |
|---|---|---|
| **HTTP-01** | A special file on port 80 of your server | One normal website |
| **DNS-01** | A special TXT record in your DNS | Wildcards such as `*.example.com`, and servers that are not public |

## Certificates live shorter and shorter

The browser makers decided that certificates must be renewed more often, so that a stolen key is useful for less time:

| From | Longest life of a public certificate |
|---|---|
| Until March 2026 | 398 days |
| 15 March 2026 | 200 days |
| 15 March 2027 | 100 days |
| 15 March 2029 | 47 days |

Let's Encrypt goes faster: 90 days today, 64 days from February 2027, and 45 days from February 2028.

> [!key] By hand is over
> Nobody can renew 50 certificates every six weeks by hand. If one of your certificates is still in a calendar ("renew in May!"), automate it this month. And do not write "every 60 days" in a script. Let the tool decide.

## Look at a certificate

```bash
echo | openssl s_client -connect github.com:443 -servername github.com 2>/dev/null \
  | openssl x509 -noout -subject -issuer -dates
```

```output
subject=CN=github.com
issuer=C=GB, O=Sectigo Limited, CN=Sectigo Public Server Authentication CA DV E36
notBefore=Nov 10 00:00:00 2026 GMT
notAfter=Feb  8 23:59:59 2027 GMT
```

Will it live 14 more days? This is a useful check for a script, because it gives an error code:

```bash
echo | openssl s_client -connect github.com:443 -servername github.com 2>/dev/null \
  | openssl x509 -noout -checkend $((14 * 86400)) \
  && echo "fine" || echo "RENEW NOW"
```

> [!best] Watch it from outside
> Let a monitoring tool test the date of every certificate each day, and warn you 14 days before the end. Automatic renewal sometimes breaks silently. The blackbox exporter in [Project 9](#/ch/project-monitoring) and tools such as Uptime Kuma can do it.

## Where does the encryption end?

The question is simple: which machine has the private key?

1. **At the edge.** The load balancer or CDN opens the encryption, and talks to your app inside the private network with plain HTTP. Easy and very common.
2. **All the way.** The load balancer encrypts again for the way to your app. Banks and hospitals often need this.
3. **Both sides show a certificate.** This is **mTLS** (mutual TLS). The server also checks who the client is. Services inside a big company use it with each other.

> [!mistake] Endless redirects
> Your app says "use HTTPS!" and sends the user away. But the load balancer talks to your app with HTTP, so the app says it again, forever. Let the app read the header `X-Forwarded-Proto`. It tells you what the **user** used. With Cloudflare, set the encryption mode to **Full (strict)**, and not to **Flexible**.

## Errors and what they mean

| The browser says | Reason | Solution |
|---|---|---|
| `NET::ERR_CERT_DATE_INVALID` | It is too old, or the clock of your computer is wrong | Renew it, and repair the automation |
| `NET::ERR_CERT_COMMON_NAME_INVALID` | The certificate is for another name | Add the name. `*.example.com` does **not** include `example.com` or `a.b.example.com`. |
| `NET::ERR_CERT_AUTHORITY_INVALID` | Nobody known has signed it, or a middle certificate is missing | Send the **full chain**, not only your own certificate |
| `ERR_SSL_PROTOCOL_ERROR` | Port 443 answers, but not with TLS | Your app speaks HTTP on the HTTPS port |
| "Mixed content" | The page is HTTPS, but one picture is `http://` | Change the link to `https://` |

The second error in the middle row is tricky: it works in your browser, but `curl` or an app fails. The reason is almost always the missing middle certificate. Browsers can find it alone. Other programs cannot.

## Three small settings with a big effect

- **Redirect** port 80 to 443. People still type names without `https`.
- **HSTS:** a header that tells browsers "use only HTTPS with me for the next year". Start with a short time, because you cannot take it back quickly.
- **CAA record** in DNS: only the authorities on this list may make certificates for your domain.

## HTTP 1, 2 and 3

| Version | What is new | You need |
|---|---|---|
| HTTP/1.1 | One question after the other on each line | – |
| HTTP/2 | Many questions at the same time on one line | HTTPS |
| HTTP/3 | Works over UDP, and is better on bad mobile networks | UDP port 443 must be open |

CDNs and modern web servers switch these on for you.

> [!exercise] Be your own authority
> Make a certificate for your laptop and look inside. The browser will warn you, because no authority has signed it:
>
> ```bash
> openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj "/CN=localhost" \
>   -addext "subjectAltName=DNS:localhost" -keyout key.pem -out cert.pem
> openssl x509 -in cert.pem -noout -text | head -15
> ```
>
> **What you should see:** `Issuer: CN = localhost` and `Subject: CN = localhost`. Both are the same: you signed for yourself. In a real certificate, the issuer is an authority such as Let's Encrypt. You also see the dates *Not Before* and *Not After*, 30 days apart. `curl` refuses such a certificate with "self-signed certificate". For a test, tell it whom to trust: `curl --cacert cert.pem https://localhost:8443`.

## Summary

- TLS makes the line secret, protects it from changes, and proves the name of the server.
- Certificates are free and automatic today. By hand is a future outage.
- Their life becomes shorter each year: 47 days from 2029.
- Watch the end date from outside.

```quiz
Q: Does a valid certificate mean that a website is honest?
A: No. It only proves that the owner controls this name, and that the line is encrypted.
Q: You need one certificate for all names under example.com. Which test do you use with Let's Encrypt?
A: DNS-01, because wildcard certificates need a TXT record in DNS.
Q: The site opens in the browser, but curl reports a certificate problem. What is likely missing?
A: The middle certificate. The server must send the full chain.
```
