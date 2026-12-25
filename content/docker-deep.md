# Docker in Practice: Good Images and Docker Compose

You know what a container is from [the last chapter](#/ch/containers-basics), and Docker is [on your computer](#/ch/your-computer). Now you learn to do it **well**: small images, fast builds, safe settings, and a whole system on your laptop with one command.

## The example: a small shop API

We use one little app in all chapters of this part. It counts visits in **Redis** (a fast memory database). Make a folder `shop-api` with these files:

```json file=package.json
{
  "name": "shop-api",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": { "start": "node server.js", "test": "node --test" },
  "dependencies": { "redis": "^5.0.0" }
}
```

```javascript file=server.js
import http from "node:http";
import { createClient } from "redis";

const port = Number(process.env.PORT ?? 8080);
const version = process.env.VERSION ?? "dev";
const redis = createClient({ url: process.env.REDIS_URL ?? "redis://localhost:6379" });
redis.on("error", (e) => console.error(JSON.stringify({ level: "error", msg: e.message || e.code })));
redis.connect().catch(() => {});

const server = http.createServer(async (req, res) => {
  res.setHeader("content-type", "application/json");
  if (req.url === "/health") return res.end('{"status":"ok"}');
  if (req.url === "/ready") {
    res.statusCode = redis.isReady ? 200 : 503;
    return res.end(JSON.stringify({ redis: redis.isReady }));
  }
  if (!redis.isReady) {
    res.statusCode = 503;
    return res.end('{"error":"no database"}');
  }
  try {
    const visits = await redis.incr("visits");
    console.log(JSON.stringify({ level: "info", path: req.url, visits }));
    res.end(JSON.stringify({ visits, version, host: process.env.HOSTNAME }));
  } catch {
    res.statusCode = 503;
    res.end('{"error":"no database"}');
  }
});

server.listen(port, "0.0.0.0", () => console.log(JSON.stringify({ level: "info", msg: "listening", port })));

process.on("SIGTERM", () => {
  console.log(JSON.stringify({ level: "info", msg: "stopping" }));
  server.close(() => process.exit(0));
});
```

Run `npm install` once. It creates `package-lock.json`, which fixes the exact versions.

Look at four things in the code. They make an app **ready for containers**:

| What | Why |
|---|---|
| All settings come from environment variables | The same image works in test and production |
| It listens on `0.0.0.0` | It can be reached from outside the container |
| Logs go to the screen, as JSON | The platform collects them |
| It reacts to `SIGTERM` | It finishes open requests before it stops |

## A good Dockerfile

```dockerfile file=Dockerfile
FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json server.js ./
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
```

The line with `rm -rf` removes the tool `npm` from the final image. The app needs only `node`. In our test, a security scan found 22 problems in the image, and **all** of them were inside `npm`. Without `npm`: zero.

And a `.dockerignore`, so that Docker does not copy everything:

```text
node_modules
.git
.env
*.md
```

### Layers: why the order matters

Each line makes a **layer**, like a cake. Docker keeps the layers of the last build. If nothing changed in a layer **and in all layers before it**, Docker uses the old one.

```arch
title: You change only server.js. What is built again?
size: 6x3.1
group: "Good order: 1 second" 0,0 2.9x3.1 soft
group: "Bad order: 40 seconds each time" 3.1,0 2.9x3.1 sg
node: a1 "package.json|from cache" 0.95,0.2 check:green
node: a2 "npm ci|from cache" 0.95,1.15 check:green
node: a3 "COPY server.js|new" 0.95,2.1 file:orange
node: b1 "COPY everything|new" 4.05,0.2 file:orange
node: b2 "npm ci|again!" 4.05,1.15 cross:red
node: b3 "CMD|new" 4.05,2.1 file:orange
edge: a1 > a2
edge: a2 > a3
edge: b1 > b2
edge: b2 > b3
```

> [!key] The rule
> Put things that change **rarely** at the top, and things that change **often** at the bottom. First the list of libraries, then install, then your code.

### Two stages: leave the tools behind

The first part (`AS deps`) installs the libraries. The second part takes only the result with `COPY --from=deps`. Compilers, caches and test tools stay out of the final image. For a Go or Java app, the difference can be 1 GB against 20 MB.

### Do not run as root

`USER node` runs the app as a normal user. If somebody breaks into your app, they are not the administrator.

> [!mistake] Secrets in an image
> Never write `ENV DB_PASSWORD=...` or `COPY .env`. Everybody who has the image can read it, **also when a later line deletes the file**, because the old layer still exists. Give secrets when the container starts.

## Build and run

```bash
docker build -t shop-api:v1 .
docker run --rm -p 8080:8080 --name shop shop-api:v1
```

In a second terminal:

```bash
curl http://localhost:8080/health
docker ps
docker logs shop
docker exec -it shop bash
docker stats --no-stream
docker stop shop
```

| Command | What it does |
|---|---|
| `docker ps -a` | All containers, also the stopped ones |
| `docker logs -f shop` | Follow the logs |
| `docker exec -it shop bash` | Open a shell **inside** the running container |
| `docker inspect shop` | All details |
| `docker images` | All images and their size |
| `docker system df` | How much disk Docker uses |

`-p 8080:8080` means: **my computer** : **container**. With `-p 3000:8080` you open `localhost:3000`.

## Data that stays

When a container is deleted, everything inside is gone. For a database you need a **volume**: a disk that lives longer than the container.

```bash
docker volume create shop-data
docker run -d --name cache -v shop-data:/data redis:8 redis-server --appendonly yes
```

| | Volume | Bind mount |
|---|---|---|
| Looks like | `-v shop-data:/data` | `-v ./src:/app/src` |
| Good for | Databases | Your source code while you develop |

## Docker Compose: the whole system with one command

An app has more than one part. **Compose** starts them all from one file:

```yaml file=compose.yaml
services:
  api:
    build: .
    ports:
      - "8080:8080"
    environment:
      REDIS_URL: redis://cache:6379
      VERSION: local
    depends_on:
      cache:
        condition: service_healthy
    restart: unless-stopped

  cache:
    image: redis:8
    command: ["redis-server", "--appendonly", "yes"]
    volumes:
      - cache-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 3s
      timeout: 2s
      retries: 10

volumes:
  cache-data:
```

```bash
docker compose up -d --build
curl http://localhost:8080
curl http://localhost:8080
docker compose logs -f api
docker compose down
```

```output
{"visits":1,"version":"local","host":"4c1d2f3a9b0e"}
{"visits":2,"version":"local","host":"4c1d2f3a9b0e"}
```

```arch
title: What Compose creates on your laptop
size: 5.4x1.7
group: "Private Docker network" 1.4,0 3.9x1.7 k8s
node: u "Browser|localhost:8080" 0,0.35 browser:blue
node: api "api|your code" 1.8,0.35 container:green
node: c "cache|Redis" 3.8,0.35 db:red
edge: u > api "port 8080"
edge: api > c "cache:6379"
step: u > api | Only the service `api` has a door to your computer, because it has `ports`.
step: api > c | The containers find each other by **name**. The name of the service, `cache`, is also its address. Redis has no door to the outside.
```

`docker compose down` removes the containers but keeps the volume. `docker compose down -v` also deletes the data.

> [!mistake] localhost in Compose
> `REDIS_URL: redis://localhost:6379` does not work. In a container, `localhost` is the container itself. Use the name of the other service.

## Tags: which version is this?

```bash
docker tag shop-api:v1 111122223333.dkr.ecr.us-east-1.amazonaws.com/shop-api:git-3f2a91c
```

> [!warning] Do not deploy "latest"
> `latest` is only a word. Tomorrow it can be another image, and you do not know what is running. Use the Git commit as the tag, and make tags in ECR **immutable**, so nobody can replace one.

## Is my image safe?

Old images have known security problems. A scanner finds them:

```bash
docker scout quickview shop-api:v1
trivy image --severity HIGH,CRITICAL shop-api:v1
```

Then: take a newer base image, build again, scan again. Do this every week, also when your code did not change. The chapter [Security in the Pipeline](#/ch/devsecops) makes it automatic.

## When it does not work

| You see | Reason | Fix |
|---|---|---|
| Container stops at once | The main program ended | `docker logs name` shows the error |
| `port is already allocated` | Another program uses the port | `-p 8081:8080` |
| Refused from outside, works inside | The app listens on `127.0.0.1` | Listen on `0.0.0.0` |
| `exec format error` | Wrong processor type | `docker build --platform linux/amd64` |
| `no space left on device` | Many old images | `docker system prune` |
| Exit code **137** | Out of memory, or killed | Give more memory, or find the leak |

## Clean up

```bash
docker compose down -v
docker rm -f cache
docker volume rm shop-data
```

> [!exercise] Make it faster and smaller
> 1. Build the image. Change one word in `server.js` and build again. How long does it take?
> 2. Now move `COPY package.json server.js ./` before `npm ci`, and change the code again. Compare.
> 3. Look at the size with `docker images`. Try `node:24-alpine` as the base image.
>
> **My numbers:** 1. About 1 second, because the layer with `npm ci` came from the cache. 2. About 3 seconds: now every change in the code starts `npm ci` again. In a project with 800 libraries, this is the difference between 5 seconds and 2 minutes. 3. 235 MB with `slim`, 176 MB with `alpine`. Alpine uses another C library, so some Node.js packages need extra work there. Do not change only because of 60 MB.

## Summary

- Settings from outside, logs to the screen, listen on `0.0.0.0`, react to `SIGTERM`.
- Rare changes at the top of the Dockerfile, your code at the bottom.
- Two stages, a normal user, no secrets in the image.
- Compose starts the whole system. Containers find each other by service name.
- Tag images with the Git commit, not with `latest`.

```quiz
Q: Why do we copy package.json before the rest of the code?
A: Then Docker can keep the layer with the installed libraries when only the code changes. The build is much faster.
Q: In Compose, how does the api reach Redis?
A: By the service name, for example redis://cache:6379.
Q: You delete a file with a secret in a later line of the Dockerfile. Is it safe?
A: No. It is still in an earlier layer.
Q: What does exit code 137 usually mean?
A: The container was killed, most often because it used too much memory.
```
