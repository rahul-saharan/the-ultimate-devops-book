# Repair Lab 1: Eight Broken Systems

Tutorials always work. Real systems do not. The fastest way to become good is to **repair broken things**, many times, without fear. In this lab, a script breaks a small shop in eight ways that I see again and again in real teams. You find the reason and repair it. Then the script checks your work.

Everything runs in Docker on your computer. It costs nothing, and you cannot destroy anything else.

## How to work

```arch
title: The same round for each case. Do not guess.
size: 6.2x1.7
node: a "Start a case|lab.sh start 1" 0,0.2 terminal:grey
node: b "Look|status, logs" 1.3,0.2 search:blue
node: c "One idea|what would prove it?" 2.6,0.2 chat:purple
node: d "Test it|one command" 3.9,0.2 check:orange
node: e "Repair|and check" 5.1,0.2 gear:green
edge: a > b
edge: b > c
edge: c > d
edge: d > e
step: a > b | First look, and touch nothing. What does the user see? What do the logs say?
step: b > c | Say **one** idea aloud: "I think the port is wrong."
step: c > d | Find a command that shows if you are right. If not, take the next idea.
step: d > e | Change one thing. Then run the check.
```

- Set a clock: **15 minutes** for each case. Then open the first hint.
- Write down for each case: *what I saw, what it was, how I found it*. After eight cases, you have your own small book of problems. This is also perfect for an interview.
- Do not read the script before. It would be like reading the last page of a crime novel first.

> [!tip] Five commands solve most of these cases
> `docker compose ps -a`, `docker compose logs`, `docker compose exec NAME sh`, `docker inspect NAME`, and `curl -v`.

## Set up

You need Docker with Compose, from [Prepare Your Computer](#/ch/your-computer). Make a folder `~/book/repair`, and save this script there. It is long, because it holds all eight cases:

```bash file=lab.sh
#!/usr/bin/env bash
# The repair lab:   ./lab.sh start 3   then repair it   ./lab.sh check 3   ./lab.sh stop
set -euo pipefail
cd "$(dirname "$0")"

compose() { docker compose -p lab -f "case-$1/compose.yaml" "${@:2}"; }
file() { cat > "case-$n/$1"; }          # writes the text after it into a file of this case
ask() { curl -fsS -m 5 "$@" | grep -q "shop is open"; }

app() {
  file app.py <<'EOF'
import os
import socket
from http.server import BaseHTTPRequestHandler, HTTPServer


class Shop(BaseHTTPRequestHandler):
    def do_GET(self):
        status, text = 200, "shop is open"
        if os.environ.get("DB_HOST"):
            try:
                socket.create_connection((os.environ["DB_HOST"], 5432), 2).close()
            except OSError as error:
                status, text = 500, f"no database: {error}"
        self.send_response(status)
        self.end_headers()
        self.wfile.write(f"{text}\n".encode())


HTTPServer((os.environ.get("HOST", "0.0.0.0"), 8000), Shop).serve_forever()
EOF
}

case_1() {
  app
  file compose.yaml <<'EOF'
services:
  shop:
    image: python:3.14-slim
    command: python -u /app.py
    volumes: ["./app.py:/app.py:ro"]
    environment:
      HOST: "127.0.0.1"
    ports: ["127.0.0.1:8001:8000"]
EOF
}

case_2() {
  app
  file nginx.conf <<'EOF'
server {
  listen 80;
  location / { proxy_pass http://shop:8080; }
}
EOF
  file compose.yaml <<'EOF'
services:
  shop:
    image: python:3.14-slim
    command: python -u /app.py
    volumes: ["./app.py:/app.py:ro"]
  proxy:
    image: nginx:1.29-alpine
    volumes: ["./nginx.conf:/etc/nginx/conf.d/default.conf:ro"]
    ports: ["127.0.0.1:8001:80"]
    depends_on: [shop]
EOF
}

case_3() {
  app
  file compose.yaml <<'EOF'
services:
  shop:
    image: python:3.14-slim
    command: python -u /app.py
    volumes: ["./app.py:/app.py:ro"]
    environment:
      DB_HOST: db
    ports: ["127.0.0.1:8001:8000"]
    networks: [front]
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: learn
    networks: [back]
networks:
  front:
  back:
EOF
}

case_4() {
  file compose.yaml <<'EOF'
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: old-password
    volumes: ["data:/var/lib/postgresql/data"]
    healthcheck:
      test: pg_isready -U postgres -h 127.0.0.1
      interval: 1s
      retries: 30
volumes:
  data:
EOF
  compose 4 up -d --wait --quiet-pull 2>/dev/null
  sed -i 's/old-password/new-password/' case-4/compose.yaml
}

case_5() {
  file worker.py <<'EOF'
import os
import time

log = open("/data/app.log", "w")
log.write("x" * 20_900_000)
log.flush()
os.remove("/data/app.log")          # somebody "cleaned up" while the program runs
while True:
    try:
        with open("/data/orders.txt", "w") as orders:
            orders.write("order\n" * 40_000)
        print("order saved")
    except OSError as error:
        print("cannot save the order:", error)
    time.sleep(1)
EOF
  file compose.yaml <<'EOF'
services:
  worker:
    image: python:3.14-slim
    command: python -u /worker.py
    volumes: ["./worker.py:/worker.py:ro"]
    tmpfs: ["/data:size=20m"]
EOF
}

case_6() {
  printf '#!/bin/sh\r\necho "shop is open"\r\nexec sleep 3600\r\n' | file start.sh
  chmod +x case-6/start.sh
  file compose.yaml <<'EOF'
services:
  shop:
    image: nginx:1.29-alpine
    command: /start.sh
    volumes: ["./start.sh:/start.sh:ro"]
EOF
}

case_7() {
  file compose.yaml <<'EOF'
services:
  uploads:
    image: python:3.14-slim
    user: "1000"
    command: sleep infinity
    init: true
    volumes: ["photos:/uploads"]
volumes:
  photos:
EOF
}

case_8() {
  file make-cert.sh <<'EOF'
# usage: sh make-cert.sh <first day> <last day>     for example 20260101 20260201
openssl req -x509 -newkey rsa:2048 -nodes -subj /CN=localhost -addext subjectAltName=DNS:localhost \
  -not_before "${1}000000Z" -not_after "${2}000000Z" -keyout /certs/key.pem -out /certs/cert.pem 2>/dev/null
chmod 644 /certs/key.pem
EOF
  file nginx.conf <<'EOF'
server {
  listen 443 ssl;
  ssl_certificate /certs/cert.pem;
  ssl_certificate_key /certs/key.pem;
  location / { return 200 "shop is open\n"; }
}
EOF
  file compose.yaml <<'EOF'
services:
  proxy:
    image: nginx:1.29-alpine
    volumes:
      - ./nginx.conf:/etc/nginx/conf.d/default.conf:ro
      - ./certs:/certs
      - ./make-cert.sh:/make-cert.sh:ro
    ports: ["127.0.0.1:8001:443"]
EOF
  mkdir -p case-8/certs
  compose 8 run --rm -T --quiet-pull proxy sh -c 'apk add -q openssl && sh /make-cert.sh 20260101 20260201' 2>/dev/null
}

check_1() { ask http://localhost:8001; }
check_2() { ask http://localhost:8001; }
check_3() { ask http://localhost:8001; }
check_4() { compose 4 exec -T -e PGPASSWORD=new-password db psql -h db -U postgres -tc "SELECT 'in'" | grep -q in; }
check_5() { sleep 2; compose 5 logs --tail 1 worker | grep "order"; compose 5 logs --tail 1 worker | grep -q "order saved"; }
check_6() { sleep 1; compose 6 logs shop | grep -q "shop is open"; }
check_7() { compose 7 exec -T uploads sh -c 'echo photo > /uploads/a.jpg'; }
check_8() { ask --cacert case-8/certs/cert.pem https://localhost:8001; }

stop() { docker compose -p lab down -v -t 1 --remove-orphans 2>/dev/null; }

n="${2:-0}"
case "${1:-}-$n" in
  start-[1-8])
    stop
    mkdir -p "case-$n"
    "case_$n"
    compose "$n" up -d --quiet-pull 2>/dev/null || true
    echo "Case $n is ready, and broken. Look into the folder case-$n." ;;
  check-[1-8])
    if "check_$n"; then echo "REPAIRED. Well done!"; else echo "Still broken."; exit 1; fi ;;
  stop-*) stop; echo "All clean." ;;
  *) echo "usage: ./lab.sh start 1..8 | check 1..8 | stop"; exit 2 ;;
esac
```

```bash
cd ~/book/repair
chmod +x lab.sh
./lab.sh start 1
```

```output
Case 1 is ready, and broken. Look into the folder case-1.
```

For each case, go into its folder in a second terminal. The project has the name `lab`, so say this one time in that terminal:

```bash
cd ~/book/repair/case-1
export COMPOSE_PROJECT_NAME=lab
docker compose ps -a
```

After you change `compose.yaml`, run `docker compose up -d` again. Then go back and check: `./lab.sh check 1`.

> [!note] When you are done
> `./lab.sh stop` removes all containers and data of the lab. `start` does this too, before each case.

## Case 1: Nobody comes in

> "The container runs. The log shows no error. But `http://localhost:8001` does not open."

```quiz
Q: Hint 1: Where do you look?
A: Test from two places: from your computer with curl, and from inside the container: `docker compose exec shop python -c "import urllib.request; print(urllib.request.urlopen('http://localhost:8000').read())"`. One works, one does not. What is the difference?
Q: Hint 2: What does it mean?
A: The app answers only to visitors from inside its own container. Look at the address on which it listens, in compose.yaml.
Q: Solution
A: HOST is 127.0.0.1. Inside a container, this means "only me". Change it to 0.0.0.0, which means "every network card", and run `docker compose up -d`. This is the most common mistake of people who are new to containers.
```

## Case 2: Error 502

> "Since the change of this morning, the shop shows *502 Bad Gateway*."

```quiz
Q: Hint 1: Where do you look?
A: 502 comes from the proxy. It says: "the one behind me did not answer". So the proxy is alive. Read its log: `docker compose logs proxy`.
Q: Hint 2: What does it mean?
A: The log says "connect() failed (111: Connection refused) while connecting to upstream", with an address and a port. Refused means: the computer is there, but nobody listens on this port. On which port does the shop listen?
Q: Solution
A: The app listens on 8000, but `nginx.conf` sends to `shop:8080`. Change it to 8000, and run `docker compose restart proxy`. Nginx reads its settings only at the start or after a reload.
```

## Case 3: No database

> "The shop says: *no database*. But the database runs, I can see it in `docker compose ps`!"

```quiz
Q: Hint 1: Where do you look?
A: Read the complete error: `curl http://localhost:8001`. It speaks about a name, not about a password. Can the shop find the name "db"? Test it: `docker compose exec shop python -c "import socket; print(socket.gethostbyname('db'))"`.
Q: Hint 2: What does it mean?
A: "Name or service not known" means that DNS does not know the name. Containers find each other by name only if they are in the same network. Look at docker inspect lab-shop-1, or at the networks in compose.yaml.
Q: Solution
A: The shop is only in the network front, and the database only in back. Give the shop both: `networks: [front, back]`. Then `docker compose up -d`. The idea of two networks is good, because visitors never reach the database. But somebody must stand in both.
```

## Case 4: The new password does not work

> "Security wanted a new database password. I changed it in `compose.yaml` and started again. Now: *password authentication failed*. The file is right, I checked it five times!"

```quiz
Q: Hint 1: Where do you look?
A: Read the first lines of `docker compose logs db`. One line says: "PostgreSQL Database directory appears to contain a database; Skipping initialization".
Q: Hint 2: What does it mean?
A: POSTGRES_PASSWORD is used only one time, when the database is empty. Where does the old password live? Not in the file, but in the data, and the data is in a volume that survives.
Q: Solution
A: Change the password inside the database: `docker compose exec db psql -U postgres -c "ALTER USER postgres PASSWORD 'new-password'"`. Inside the container, this works without a password. Deleting the volume would "help" too, but then all data is gone. Many people learned this the hard way.
```

## Case 5: The disk is full, but there is nothing on it

> "Orders are not saved: *No space left on device*. I looked into `/data`. The folder is almost empty!"

```quiz
Q: Hint 1: Where do you look?
A: Compare two answers: `docker compose exec worker df -h /data`, and `docker compose exec worker du -sh /data`. One says "full", the other says "almost nothing". Who uses the space?
Q: Hint 2: What does it mean?
A: A deleted file keeps its space as long as a program has it open. Look for it: `docker compose exec worker ls -l /proc/1/fd`. One line ends with "(deleted)".
Q: Solution
A: Empty the open file through its number: `docker compose exec worker sh -c ': > /proc/1/fd/3'`. On a server, a restart of the program helps too. The real repair: do not delete logs by hand. Use logrotate, or write to standard output, so that Docker or the cloud takes care of it. On a normal server, sudo lsof +L1 lists all such files.
```

## Case 6: The file is there, but it is "not found"

> "The container starts and stops. The log says that my script was not found. But I can see it in the folder!"

```quiz
Q: Hint 1: Where do you look?
A: `docker compose logs shop` says "exec /start.sh: no such file or directory" or "not found". The file is there, so who is missing? Look at the first line of the script, with all invisible signs: `cat -A start.sh`.
Q: Hint 2: What does it mean?
A: Each line ends with ^M$. The file was saved on Windows, with other line ends. Linux now looks for a program with the name "/bin/sh" plus an invisible sign. This program does not exist.
Q: Solution
A: Remove the signs: `sed -i 's/\r$//' start.sh`, and then `docker compose up -d`. So that it never comes back, put a file `.gitattributes` into the repository, with the line: `*.sh text eol=lf`.
```

## Case 7: Permission denied

> "Uploading photos worked on my laptop. On the server it says *Permission denied*. I will just run it as root."

```quiz
Q: Hint 1: Where do you look?
A: Who am I, and to whom does the folder belong? `docker compose exec uploads id`, and `docker compose exec uploads ls -ld /uploads`.
Q: Hint 2: What does it mean?
A: The app runs as user 1000. The folder belongs to root, and others may only read. New volumes belong to root if the image has no such folder.
Q: Solution
A: Give the folder to the user of the app, one time: `docker compose exec -u root uploads chown 1000 /uploads`. Better for ever: in the Dockerfile, write `RUN mkdir /uploads && chown 1000 /uploads`. A new volume then takes these rights. Running as root is not a repair. It makes a small problem into a big one.
```

## Case 8: Yesterday it worked

> "Nobody changed anything! But since this morning, all browsers show a big red warning."

Look at `https://localhost:8001`. In the folder of this case, there is also a small script `make-cert.sh`.

```quiz
Q: Hint 1: Where do you look?
A: "Nobody changed anything" often means: something ended by itself. Ask for the certificate: openssl s_client -connect localhost:8001 </dev/null 2>/dev/null | openssl x509 -noout -dates.
Q: Hint 2: What does it mean?
A: notAfter is in the past. The certificate is expired. You need a new one, and the proxy must load it.
Q: Solution
A: `docker compose exec proxy sh`, then `apk add openssl`, then sh /make-cert.sh with a start day of yesterday and an end day in three months, for example `sh /make-cert.sh 20261224 20270324`, and `nginx -s reload`. Many people forget the reload: the new file is there, but nginx still has the old one in memory. In real life, Caddy, Certbot or ACM renews it. And an alarm tells you 20 days before the end.
```

## What did you see?

Look at your notes. Most of the eight cases have the same roots as real incidents:

| Root | Cases | A good first question |
|---|---|---|
| The address or port is wrong | 1, 2 | Who listens where? |
| Two things cannot see each other | 3 | Can I find the name? Can I reach the port? |
| The data remembers more than the file | 4 | What is really stored? |
| Something is invisible | 5, 6 | Do two tools say different things? |
| Rights | 7 | Who am I, and whose is it? |
| Time | 8 | What can end by itself? |

> [!key] "It does not work" is not a description
> Before you search, make the sentence exact: *what* do I do, *what* do I expect, *what* do I see? In half of the cases, the answer is already in the third part.

> [!exercise] Build case 9
> Think of a problem that you had yourself. Add it to the script: a function `case_9`, which writes the files, and a function `check_9`. Then give it to a friend, and watch in silence how they search. You will learn as much as they do.
>
> **Answers:** There is no single right answer. Good ideas: a wrong time zone in a cron job, a `.env` file with quotes around the value, a health check on the wrong path, two services that want the same port, or an image for another processor type. Change `[1-8]` to `[1-9]` in the last part of the script.

## Clean up

```bash
./lab.sh stop
```

## Summary

- First look, then one idea, then a test for this idea.
- 502 means that the proxy lives, and the one behind it does not answer.
- Volumes remember. Deleted files can still use space. Certificates end by themselves.
- Never "repair" with root or with deleting data.

```quiz
Q: df says that the disk is full, but du finds almost nothing. What is it?
A: A deleted file that a program still has open. Restart the program, or empty the file through /proc.
Q: A container answers inside, but not from outside. What do you check first?
A: The address on which the app listens. 127.0.0.1 is only for itself. It must be 0.0.0.0.
Q: What is better than "chmod 777" or "run as root"?
A: Find out which user the app has, and give exactly this user the folder.
```
