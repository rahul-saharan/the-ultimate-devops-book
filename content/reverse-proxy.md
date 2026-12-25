# Reverse Proxy: One Door for All Your Apps

You have one server and three apps. Each app listens on its own port: 3000, 4000, 5000. But visitors come only to port 443, and they expect HTTPS. You need somebody at the door who asks "Who do you want to see?" and shows the way. This is a **reverse proxy**.

You use one every day without knowing it. A load balancer, a CDN and a Kubernetes ingress are all reverse proxies.

## What does it do?

```arch
title: One public door, three private apps
size: 6x3.3
group: "One server" 1.6,0 4.3x3.2 account
node: u "Visitors" 0,1.1 users
node: p "Reverse proxy|ports 80 and 443" 2,1.1 door:green
node: a "Shop :3000|shop.example.com" 4.5,0.1 container:orange
node: b "API :4000|path /api" 4.5,1.1 container:blue
node: c "Blog :5000|blog.example.com" 4.5,2.1 container:purple
edge: u > p "HTTPS"
edge: p > a rl
edge: p > b
edge: p > c rl
step: u > p | All visitors come to the same address and port. The proxy has the **certificates**.
step: p > a | It reads the **name** that the visitor wants, and sends the request to the shop.
step: p > b | It can also choose by **path**: everything under `/api` goes to the API.
step: p > c | The blog is on the same server. The apps do not need to know anything about HTTPS or about each other.
```

It also takes other work from your apps: compress answers, send pictures, limit too many requests, write one common log, and hide the apps from the internet.

> [!jargon] Proxy and reverse proxy
> A normal **proxy** stands in front of the **users**, for example in an office. A **reverse** proxy stands in front of the **servers**.

## Which one?

| Tool | Good for | HTTPS |
|---|---|---|
| **Caddy** | Your own server. The shortest configuration. | Automatic |
| **Nginx** | Everything. The most used one, and in most job ads. | With Certbot |
| **Traefik** | Docker and Kubernetes. It finds containers by their labels. | Automatic |
| **HAProxy** | Very many connections | By hand or with a tool |
| **Envoy** | Service meshes and Kubernetes gateways | Controlled by other tools |
| **AWS load balancer** | Many servers in AWS | ACM |

My advice: **Caddy** for your own projects, and learn to **read** Nginx, because you will meet it.

## Caddy: HTTPS in two lines

You need a server with a public address, ports 80 and 443 open, and a DNS record that points to it. This is the complete configuration for the picture above:

```text file=Caddyfile
shop.example.com {
	encode zstd gzip
	handle /api/* {
		reverse_proxy api:4000
	}
	handle {
		reverse_proxy shop:3000
	}
}

blog.example.com {
	reverse_proxy blog:5000
}

www.example.com {
	redir https://shop.example.com{uri} permanent
}
```

Caddy gets the certificates from Let's Encrypt, renews them, and redirects HTTP to HTTPS. You do nothing.

The whole server with Docker Compose:

```yaml file=compose.yaml
services:
  caddy:
    image: caddy:2
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
      - "443:443/udp"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data

  shop:
    image: my-name/shop:1.4.0
    restart: unless-stopped

  api:
    image: my-name/shop-api:2.1.0
    restart: unless-stopped

  blog:
    image: ghost:6-alpine
    restart: unless-stopped
    environment:
      url: https://blog.example.com
      server__port: "5000"

volumes:
  caddy_data:
```

Only Caddy has `ports`. The other containers are not reachable from the internet, and this is what you want.

> [!mistake] The volume is missing
> Certificates live in `/data`. Without the volume, Caddy asks for new ones at each restart. After a few times, Let's Encrypt says **too many requests**, and you have no HTTPS for some days.

After a change:

```bash
docker compose exec caddy caddy validate --config /etc/caddy/Caddyfile
docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile
```

A reload does not cut off anybody. A restart does.

## Nginx: the same, with more words

```nginx file=/etc/nginx/conf.d/shop.conf
upstream shop_app {
    server 127.0.0.1:3000;
    server 127.0.0.1:3001;
    keepalive 32;
}

server {
    listen 80;
    server_name shop.example.com;

    client_max_body_size 20m;

    location / {
        proxy_pass http://shop_app;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    location /static/ {
        root /var/www/shop;
        expires 30d;
    }
}
```

Read it like this:

- **`upstream`** is a group of app copies. Nginx sends requests to them in turn. This is already a small load balancer.
- **`server_name`** is the name that this block is for.
- **`location`** chooses by path. `/static/` comes from the disk, all other requests go to the app.
- The four **`proxy_set_header`** lines tell the app who the visitor really is. Without them, your app thinks that every visitor is `127.0.0.1`.

Test, reload, and get the certificate:

```bash
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d shop.example.com
sudo certbot renew --dry-run
```

> [!mistake] WebSockets do not connect
> Chats and live pages need two other lines instead of `Connection ""`: `proxy_set_header Upgrade $http_upgrade;` and `proxy_set_header Connection "upgrade";`. Caddy does it alone.

## The errors of a proxy

These numbers come from the **proxy**, and they tell you about the **app** behind it:

| Code | Meaning | Usual reason |
|---|---|---|
| **502** Bad Gateway | "I called, and nobody answered in a good way" | The app is dead, has another port, or listens only on `127.0.0.1` inside its container |
| **503** Service Unavailable | "I have nobody to call" | All copies are unhealthy |
| **504** Gateway Timeout | "I waited, and nothing came" | The app or the database is slow |
| **413** | "The upload is too big" | `client_max_body_size` in Nginx |

> [!key] 502 is almost never a problem of the proxy
> Look at the log of the **app** first. The proxy only brings the bad news.

## Safe settings

- Apps listen only inside: in Docker without `ports`, on a server on `127.0.0.1:3000`.
- Limit the number of requests on the login page. In Nginx, the words are `limit_req_zone` and `limit_req`.
- Do not show admin pages to everyone. Put them behind a VPN or a password.
- Docker opens ports **past** the firewall `ufw`. A line `"5432:5432"` shows your database to the world, even if `ufw` says no. Write `"127.0.0.1:5432:5432"`.

> [!exercise] Try it on your laptop
> Start two copies of the small server from [What Is an App Made Of?](#/ch/app-parts) on the ports 3001 and 3002. Then start Caddy as a load balancer in front of both:
>
> ```bash
> docker run --rm --network host caddy:2 \
>   caddy reverse-proxy --from :8080 --to localhost:3001 --to localhost:3002
> ```
>
> On Mac and Windows, first switch on **host networking** in the settings of Docker Desktop. Call `curl localhost:8080` a few times. You see both names. Then stop one of the servers.
>
> **What you should see:** Both names, in a random order. After you stop one server, about **every second request fails** with 502! Caddy does not know yet that the server is dead. A load balancer needs a *health check*. In a Caddyfile, add `health_uri /health` and `lb_try_duration 2s` to the block `reverse_proxy`. Then it finds the living server.

## Summary

- A reverse proxy is one door for many apps. It holds the certificates and chooses by name or path.
- Caddy gives you HTTPS without work. Nginx is the one that you meet at work.
- 502, 503 and 504 tell you about the app behind the proxy.
- Only the proxy should be open to the internet.

```quiz
Q: The proxy shows 502. Where do you look first?
A: In the log of the app. It is dead, on another port, or it listens only on 127.0.0.1 in its container.
Q: Your app says that all visitors have the same IP address. Why?
A: It sees the address of the proxy. The proxy must send X-Forwarded-For, and the app must read it.
Q: Why is the /data volume of Caddy so important?
A: It holds the certificates. Without it, Caddy asks for new ones too often, and Let's Encrypt blocks you for a while.
```
