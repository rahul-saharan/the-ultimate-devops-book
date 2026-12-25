# What Happens When You Open a Website

Almost everything in the cloud exists for one reason: **a person opens an app or a website, and it must answer.** If you understand this one trip, all other chapters become easier.

So before we talk about the cloud, let us follow one click.

## The trip of one click

You type `shop.com` in your browser and press Enter. About half a second later, you see the shop. This happened:

```arch
title: One click, from your browser to the database and back
size: 6x3.2
node: you "You|browser" 0.2,1.1 browser:blue
node: dns "DNS|the phone book" 1.6,0 book:purple
node: web "Web server|sends pages" 3,1.1 server:orange
node: app "App code|the thinking" 4.6,1.1 code:teal
node: db "Database|remembers" 4.6,2.2 db:blue
node: files "File storage|pictures" 3,2.2 bucket:green
edge: you > dns "1. address?" tl
edge: you > web "2. request" both
edge: web > app both
edge: app > db both
edge: web > files both
step: you > dns | The browser knows only the name `shop.com`. Computers need a number. So it asks **DNS**, the phone book of the internet, and gets an address such as `203.0.113.10`.
step: you > web | The browser connects to that address and sends a **request**: "Please give me the home page." The connection is locked with **HTTPS**, so nobody on the way can read it.
step: web > app | The web server passes the request to your **app code**. The code decides what to show. Is this user logged in? What is in the cart?
step: app > db | The code asks the **database**: "Give me the 20 newest products." The database finds them in a few milliseconds.
step: web > files | Pictures and videos are large, so they are kept in **file storage**, not in the database.
step: web > you | The server sends back a **response**: text, style, code and pictures. The browser paints the page.
```

That is all. Every website and every mobile app works like this. The cloud only gives you good versions of these boxes.

## The words, one by one

### Client and server

The **client** asks. The **server** answers. Your browser is a client. A mobile app is also a client.

In a restaurant, you are the client. The waiter takes your order to the kitchen and brings the food back.

### IP address

Every computer on the internet has a number, called an **IP address**, for example `203.0.113.10`. It works like a street address for a house.

### DNS

People remember names. Computers need numbers. **DNS** (Domain Name System) changes `shop.com` into `203.0.113.10`.

### Port

One computer can run many programs. A **port** is a number that says which program you want. The IP address is the building, and the port is the door.

| Port | Used for |
|---|---|
| 80 | Normal web pages (HTTP) |
| 443 | Safe web pages (HTTPS) |
| 22 | Control a Linux server (SSH) |
| 5432 | PostgreSQL database |
| 3306 | MySQL database |

### HTTP and HTTPS

**HTTP** is the language that browsers and servers speak. **HTTPS** is the same language, but locked with encryption. Today every site should use HTTPS.

### Request, response and status code

Every answer has a number that says how it went:

| Code | Meaning | Whose problem? |
|---|---|---|
| **200** | OK | Nobody's |
| **301** / **302** | The page moved, look there | Nobody's |
| **400** | The request is wrong | The client |
| **401** / **403** | Who are you? / You may not do this | The client, or your permissions |
| **404** | Not found | The client, or a missing file |
| **500** | The app crashed | Your code |
| **502** / **504** | The server behind did not answer well, or was too slow | Your servers |

> [!tip] Learn these numbers now
> When something breaks in the cloud, the status code tells you where to look first. 4xx: look at the request. 5xx: look at your side.

### API

An **API** is a door for programs, not for people. A mobile app asks an API: `GET /products`. The answer is data, usually in **JSON**:

```json
{ "id": 7, "name": "Blue shoes", "price": 39.0, "in_stock": true }
```

JSON is only text with names and values. You will see it everywhere in this book.

## See it yourself

You can watch this trip from your own computer. Open [a terminal](#/ch/your-computer) and type:

```bash
curl -I https://example.com
```

```output
HTTP/2 200
content-type: text/html
```

`curl` is a small browser without pictures. `200` means OK.

And this asks the phone book:

```bash
nslookup example.com
```

> [!exercise] Look inside your browser
> 1. Open any website and press <kbd>F12</kbd>.
> 2. Open the tab **Network** and load the page again.
> 3. Each line is one request. Look at the status, the type and the time.
> 4. Find the slowest one. Is it a picture, or data from an API?
>
> **What you will see:** The first line is the page itself, normally with the status `200`. After it come many more lines: styles, scripts, pictures, fonts. On a news page, there can be more than 100 requests. The slowest is often a large picture or an answer from an API. If you load the page again, many files come from the browser cache and are much faster.

## Now look at it as an engineer

For each box, somebody must answer these questions. This is the real work of a cloud engineer:

| Box | What can go wrong? | What the cloud gives you |
|---|---|---|
| DNS | The name points to the wrong place | A managed DNS service |
| Web server | It crashes, or 10,000 people come at once | Many servers, and a load balancer that shares the work |
| App code | A new version has a bug | Automatic tests, and a fast way back |
| Database | The disk breaks and the data is lost | Automatic copies and backups |
| File storage | It fills up | Storage without a limit |
| All of it | Somebody attacks it | Firewalls and permissions |
| All of it | The bill is too high | Budgets and alerts |

Keep this table in mind. The rest of the book explains the right column.

## Summary

- A **client** asks and a **server** answers.
- **DNS** changes a name into an **IP address**. A **port** says which program.
- **HTTPS** is the locked version of HTTP.
- Most apps have the same parts: web server, app code, database, file storage.
- Status codes: 2xx is good, 4xx is a problem with the request, 5xx is a problem on the server side.

```quiz
Q: What does DNS do?
A: It changes a name such as shop.com into an IP address.
Q: You see error 502. Is it the visitor's fault?
A: No. A server behind the first one did not answer correctly. Look at your own servers.
Q: Which port does HTTPS use?
A: 443.
Q: Why are pictures not kept in the database?
A: They are large. File storage is cheaper and better for them, and the database stays small and fast.
```
