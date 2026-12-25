# Smaller Clouds and When They Are Better

AWS, Azure and Google Cloud are not the only ones. For a small website, a smaller company can be **cheaper and simpler**. A good engineer knows them.

## Four families

```arch
title: Four families of cloud companies
size: 6x3.4
group: "Simple servers" 0,0 1.5x3.4 soft
group: "Big and special" 1.5,0 1.5x3.4 soft
group: "Edge and network" 3,0 1.5x3.4 soft
group: "Only bring code" 4.5,0 1.5x3.4 soft
node: a1 "DigitalOcean" 0.25,0.3 server:blue
node: a2 "Hetzner" 0.25,1.3 server:red
node: a3 "OVHcloud" 0.25,2.3 server:azure
node: b1 "Oracle Cloud" 1.75,0.3 db:red
node: b2 "IBM Cloud" 1.75,1.3 cpu:azure
node: b3 "Alibaba Cloud" 1.75,2.3 cloud:orange
node: c1 "Cloudflare" 3.25,0.3 globe:orange
node: c2 "Fastly" 3.25,1.3 globe:red
node: c3 "Bunny" 3.25,2.3 globe:teal
node: d1 "Vercel" 4.75,0.3 code
node: d2 "Netlify" 4.75,1.3 code:teal
node: d3 "Render, Fly.io" 4.75,2.3 container:purple
```

### Simple servers

**DigitalOcean, Hetzner, OVHcloud, Akamai (Linode), Vultr.** You rent a Linux server for a **fixed price per month**. Traffic is included up to a large amount. The website is easy to understand.

| Example (December 2026) | What you get | Price |
|---|---|---|
| DigitalOcean Droplet | 1 vCPU, 1 GiB memory, 25 GiB disk, 1 TB traffic | $6 a month |
| DigitalOcean Droplet | 2 vCPUs, 4 GiB memory, 80 GiB disk, 4 TB traffic | $24 a month |
| Hetzner Cloud, smallest shared server | Shared vCPUs, in Europe with a lot of traffic | From €5.49 a month, plus tax |
| AWS Lightsail | 2 vCPUs, 1 GB memory, 40 GB disk, 2 TB traffic | $7 a month |

Yes, AWS also has a simple product. You meet Lightsail in [Simple Hosting](#/ch/simple-hosting).

### Big and special

- **Oracle Cloud:** strong with Oracle databases. It has a generous **Always Free** offer: Arm servers with up to 2 CPUs and 12 GB of memory in total, for an unlimited time. Oracle can take back free servers that do nothing.
- **IBM Cloud:** large companies, banks, mainframes.
- **Alibaba Cloud, Tencent Cloud:** the largest in China.

### Edge and network

**Cloudflare** began as a shield and accelerator for websites. Now it also runs code (**Workers**) and stores files (**R2**).

> [!cost] R2 has no price for outgoing data
> When users download files from S3, you pay up to $0.09 per GB for the traffic, after 100 GB free. From Cloudflare R2, the outgoing traffic is **free**. You pay for storage: $0.015 per GB a month for older subscriptions, and $0.0185 for new ones from January 2027. For a site with a lot of downloads, this is a big difference.

### Only bring your code

**Vercel, Netlify, Render, Railway, Fly.io.** You connect your GitHub repository. Each push puts a new version online. You never see a server.

Good for a frontend, a prototype or a small startup. Vercel, for example, has a free plan for hobby projects and a plan for $20 a month for teams. With many visitors, these products can become more expensive than the big clouds, so set limits.

## Compare honestly

| | Big three | Small server company | "Bring your code" |
|---|---|---|---|
| Price for one small website | Medium | **Low and fixed** | Free or low |
| Easy to start | No | Yes | **Very easy** |
| Surprise bills | Possible | Almost never | Possible with high traffic |
| Managed databases, queues, AI | **Everything** | A few | A few |
| Fine permissions, audits, many teams | **Yes** | Basic | Basic |
| Useful for a job | **Yes** | A little | A little |

## Which one for which job?

| You want | Good choice |
|---|---|
| A personal blog or portfolio | Cloudflare Pages, Netlify, GitHub Pages, or [S3 with CloudFront](#/ch/project-static-site) |
| One server for hobby projects, fixed price | Hetzner, DigitalOcean, Lightsail |
| A Next.js app, today | Vercel or Netlify |
| Free practice with Linux | Oracle Always Free, or your own computer |
| An app that must grow, with many parts | AWS, Azure or Google Cloud |
| To learn for a cloud job | AWS, Azure or Google Cloud |

> [!key] It is fine to mix a little
> Many teams use AWS for the app and Cloudflare in front of it. Choose with care, but do not collect clouds like stamps. Each one is another login, another bill and another thing that can break.

## One server for ten dollars: what do you give up?

A single server is cheap. But **you** must do this work yourself:

- Install security updates
- Make backups, and test them
- Notice when it is down, and repair it
- Accept that the site is offline during a repair

For a hobby this is fine. For a shop, the managed services of a big cloud can be cheaper than your sleepless nights.

> [!exercise] Price a real case
> A website needs 2 vCPUs, 4 GB of memory, 50 GB of disk, and sends 1 TB of data to visitors each month.
>
> 1. DigitalOcean: $24, everything included.
> 2. AWS: `t4g.medium` $24.53 + disk 50 GB $4 + IPv4 address $3.65 + traffic (1,000 − 100 GB) × $0.09 = $81. Together about **$113**.
>
> Now you see: on AWS the **traffic** is expensive, not the server. With CloudFront in front, 1 TB a month is free, and the total falls to about $32.

## Summary

- Small clouds sell simple servers for a fixed price. This is great for small sites.
- Cloudflare is strong at the edge, and R2 has no fee for outgoing data.
- Vercel and Netlify are the fastest way to put a frontend online.
- For jobs and for large systems, learn one of the big three.

```quiz
Q: Why can a website with many downloads be cheaper on Cloudflare R2 than on S3?
A: R2 does not charge for data that goes out to the internet.
Q: You rent one cheap server. Name two jobs that are now yours.
A: For example security updates, backups, watching it, and repairing it.
Q: A friend wants to put a small Next.js site online today. What do you suggest?
A: Vercel or Netlify. Connect the repository and it is online.
```
