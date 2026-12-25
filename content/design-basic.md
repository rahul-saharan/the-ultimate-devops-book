# Seven Basic Designs: From One Server to Three Layers

An architecture is only the answer to one question: **which parts are there, and who talks to whom?** This chapter shows the seven small designs that run most of the internet. Each one has a picture, a price, and its weak point.

Learn them in this order. Each one repairs the weak point of the one before.

> [!key] Start small, on purpose
> The best design is the **smallest one that does the job**. A shop with 50 visitors a day on a big Kubernetes system is not professional. It is expensive, and it breaks more often, because there are more parts that can break.

## How to read the pictures

| Question | Why it matters |
|---|---|
| What can the internet reach? | Only that must be protected very well |
| Where is the data? | Everything else can be made new in minutes |
| What stops if this box dies? | That is the weak point |
| What costs money when nobody comes? | That is your minimum price |

## 1. Everything on one server

```arch
title: One server
size: 6x2.6
group: "One server" 2.2,0 3.7x2.5 account
node: u "Visitors" 0.1,0.7 users
node: w "Web server|Caddy or Nginx" 2.4,0.7 door:green
node: a "Your app" 3.5,0.7 container:orange
node: d "Database|on the same disk" 4.6,0.7 db:purple
edge: u > w "HTTPS"
edge: w > a
edge: a > d
```

A web server takes the visitors, your app does the work, and a database keeps the data. All on one machine, usually with [Docker Compose](#/ch/docker-deep).

| | |
|---|---|
| **Good for** | A first product, a tool for your team, a blog, learning |
| **Price** | $5 to $20 a month. [At home](#/ch/home-cloud): almost $0 |
| **Can take** | More than you think: often 100 requests a second |
| **Weak point** | The server dies, and **everything** is gone, also the data |
| **Must have** | A backup every night, **to another place** |

Do not laugh about it. Many companies earn good money with exactly this picture.

## 2. App and database apart

```arch
title: The data moves out
size: 5.8x2.6
group: "Private network" 2.1,0 3.5x2.5 vpc
node: u "Visitors" 0.1,0.7 users
node: a "Server|web and app" 2.4,0.7 server:orange
node: d "Managed database|backups by itself" 4.4,0.7 rds
edge: u > a "HTTPS"
edge: a > d "private"
```

The first step that is worth it. The database goes to its own place, best to a managed service like [RDS](#/ch/rds).

| | |
|---|---|
| **Why** | You can delete and rebuild the app server at any time. The data stays. |
| **Price** | From about $28 a month: server $10, IP address $4, database $14 |
| **Weak point** | Still one app server. If it dies, the page is away, but nothing is lost. |
| **Take care** | The database has **no** address on the internet. Only the app may reach it. |

## 3. Static page and API

```arch
title: The page is only files
size: 6.2x3.3
node: u "Browser" 0.1,1.1 browser
node: c "CDN|all over the world" 2.1,0 cloudfront
node: s "Bucket|HTML, CSS, JS" 4.3,0 s3
node: a "API|only data" 2.1,2.2 code:orange
node: d "Database" 4.3,2.2 db:purple
edge: u > c "1. the page"
edge: c > s
edge: u > a "2. the data"
edge: a > d
step: u > c | The browser loads the page: finished files, from a place near the user.
step: u > a | Then the page asks the API for data, as JSON.
```

React, Vue, Svelte and others build a page into files. Files need no server. Only the **API** needs one.

| | |
|---|---|
| **Good for** | Apps with login, dashboards, everything that also has a mobile app: same API |
| **Price** | Page: about $0. API: $0 with [Lambda](#/ch/lambda), or $10 with a small server |
| **Weak point** | The browser must be allowed to ask the API (CORS). Google sees less of the page. |
| **Take care** | Everything in the page is public. **Never** a secret key in the JavaScript. |

## 4. One server, many small apps

```arch
title: One door, several apps
size: 6.2x3.4
group: "One server" 1.6,0 4.4x3.3 account
node: u "Visitors" 0.1,1.1 users
node: p "Reverse proxy|looks at the name" 2,1.1 door:green
node: a "Shop|shop.example.com" 4.3,0.1 container:orange
node: b "Blog|blog.example.com" 4.3,1.1 container:blue
node: c "Wiki|only for the team" 4.3,2.2 container:purple
edge: u > p
edge: p > a rl
edge: p > b
edge: p > c rl
```

You have five small things? They do not need five servers. A [reverse proxy](#/ch/reverse-proxy) takes everybody, looks at the name, and sends them to the right app.

| | |
|---|---|
| **Good for** | Agencies, side projects, tools inside a company |
| **Price** | One server for all: $10 to $25 a month |
| **Weak point** | One app that eats all the memory takes the others with it |
| **Take care** | Give each container a limit: `mem_limit: 512m` |

## 5. A worker for the slow things

```arch
title: Answer now, work later
size: 6.2x3.3
node: u "Customer" 0.1,0.3 user
node: a "App|answers in 50 ms" 1.9,0.3 container:orange
node: d "Database|orders and jobs" 3.7,1.2 db:purple
node: w "Worker|same code" 1.9,2.1 gear:teal
node: m "Email, PDF|slow services" 0.1,2.1 mail
edge: u > a "buy"
edge: a > d "write a job"
edge: w > d "any work?"
edge: w > m
step: u > a | The customer clicks *Buy*.
step: a > d | The app saves the order **and a job**: "send the invoice". It answers at once.
step: w > d | A second program asks the database for jobs.
step: w > m | It makes the PDF and sends the email. If the email service is down, it tries again later.
```

The first big idea of architecture: **what the customer does not wait for, you do later.** You do not even need a queue service. A table in your database is enough for the first years.

| | |
|---|---|
| **Good for** | Emails, PDF files, pictures, imports, calls to other companies |
| **Price** | $0 more, on the same server |
| **Weak point** | Nobody notices when the worker stands still. Set an alarm: "oldest job is older than 10 minutes" |

## 6. Three layers with two of everything

```arch
title: Three layers, two zones
size: 6.4x3.9
group: "Zone A" 2.6,0 3.7x1.8 az
group: "Zone B" 2.6,2 3.7x1.8 az
node: u "Visitors" 0.05,1.4 users
node: lb "Load balancer" 1.35,1.4 elb
node: a1 "App" 3,0.3 ec2
node: a2 "App" 3,2.3 ec2
node: d1 "Database" 5,0.3 rds
node: d2 "Copy|takes over" 5,2.3 r_standby
edge: u > lb
edge: lb > a1 rl
edge: lb > a2 rl
edge: a1 > d1
edge: a2 > d1 rl
edge: d1 > d2 dashed
```

The classic. Layer 1 takes visitors, layer 2 works, layer 3 keeps the data. Each layer exists **twice**, in two buildings.

| | |
|---|---|
| **Good for** | Real customers who are angry if it is down |
| **Price** | About $80 to $180 a month in AWS |
| **What it survives** | One server, or one whole building |
| **Weak point** | The app must be **stateless**: no files and no login on its own disk. See [Twelve Rules](#/ch/twelve-factor). |

You build this one in [Project 3](#/ch/project-three-tier).

## 7. The good monolith

```arch
title: One program, clear rooms inside
size: 6.2x3.4
group: "One app, one release" 1.4,0 3.3x3.3 account
node: u "Visitors" 0.1,1.1 users
node: s "Shop" 1.7,1.1 package:orange
node: p "Payment|own folder" 3.4,0.1 lock:green
node: k "Stock|own folder" 3.4,1.1 box:blue
node: m "Messages|own folder" 3.4,2.15 mail:purple
node: d "One database|a schema per room" 5.1,1.1 db:purple
edge: u > s
edge: s > p rl
edge: s > k
edge: s > m rl
edge: p > d rl
edge: k > d
edge: m > d rl
```

Many people think: big app = many **microservices**. For teams with fewer than about 30 developers, that is usually wrong. A **modular monolith** is one program with clear rooms inside:

- Each room has its own folder and its own tables.
- Rooms talk only through a **door**: a few public functions.
- Nobody reads the tables of another room directly.

| | |
|---|---|
| **Good** | One release, one log, one test, fast calls. Later you can cut out a room, because the walls are already there. |
| **Bad** | All teams release together |
| **When to cut** | A part needs a very different size, another language, or an own team that waits for others all the time |

## Which one do I take?

```mermaid
flowchart TB
    A{Must it be online,<br/>also when a server dies?} -->|No| B{Is the data important?}
    B -->|"No, or it is easy to restore"| C["1. One server"]:::ok
    B -->|Yes| D["2. App and database apart"]:::ok
    A -->|Yes| E["6. Three layers, two of everything"]:::ok
    D --> F{Do customers wait<br/>for slow things?}
    F -->|Yes| G["add 5. A worker"]:::ok
```

| Visitors a day | A good start |
|---|---|
| Up to 1,000 | Design 1 or 3 |
| Up to 50,000 | Design 2 with 5, perhaps two app servers |
| More | Design 6, then [the medium designs](#/ch/design-medium) |

## The same design on other clouds

| Part | AWS | Azure | Google Cloud | Cheap servers |
|---|---|---|---|---|
| Server | EC2, Lightsail | Virtual Machine | Compute Engine | Hetzner, DigitalOcean |
| App without a server | ECS Express, Lambda | Container Apps | Cloud Run | Coolify on your own server |
| Database | RDS | Azure Database | Cloud SQL | Managed database of the same company |
| Files and CDN | S3, CloudFront | Blob, Front Door | Cloud Storage, Cloud CDN | Cloudflare R2 |
| Load balancer | ALB | Application Gateway | Cloud Load Balancing | Load balancer, or Caddy |

> [!cost] The two steps that make it expensive
> From design 2 to design 6 the price goes up four times: a load balancer ($20), a second server, a second database, and often a NAT gateway ($37). Before you do it, ask: **what does one hour offline cost us?** If the answer is $50, and it happens twice a year, design 6 is a bad deal.

> [!exercise] Draw three real ones
> 1. A dentist wants a page with opening times and a contact form.
> 2. An online course: 3,000 students, videos, tests, certificates as PDF.
> 3. A tool for 20 colleagues in the office, with important data.
>
> **One good answer each:** 1. Static page, and one small function for the form. No server. 2. Design 3 with 5: page and videos from the CDN, an API, a managed database, and a worker for the PDFs. 3. Design 2, reachable only over VPN or with a company login.

## Summary

- Draw who talks to whom, where the data is, and what stops if a box dies.
- First split off the **data**. It is the only thing that you cannot build again.
- Slow things go to a worker.
- Two of everything costs four times as much. Take it when an hour offline is expensive.
- One good monolith beats ten bad services.

```quiz
Q: Which part do you take away from the single server first, and why?
A: The database. The app can be made new in minutes. The data cannot.
Q: The email service is slow, and customers wait 8 seconds after "Buy". What do you change?
A: Save a job and answer at once. A worker sends the email later and tries again if it fails.
Q: A start-up with four developers asks for microservices. What do you say?
A: Start with one app with clear rooms inside. It is one release and one log. If a part really needs its own life later, you cut it out along the wall.
```
