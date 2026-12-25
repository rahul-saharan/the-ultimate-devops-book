# Containers and ECR

"It works on my computer, but not on the server." Every developer has said this. **Containers** solve it.

A **container** is a package with your app and everything it needs: the right language version, libraries and settings. It runs the same everywhere.

Think of shipping containers. Before them, each box had a different shape and loading a ship took days. Then everyone agreed on one standard box. Trucks, trains and ships all can carry it, and nobody cares what is inside.

## Words to know

| Word | Meaning | In a kitchen |
|---|---|---|
| **Dockerfile** | Text file with the steps to build | Recipe |
| **Image** | The finished package, ready to copy | Frozen meal |
| **Container** | An image that is running | The meal on your plate |
| **Registry** | A store for images | Freezer |

## Containers and virtual machines

```mermaid
flowchart TB
    subgraph VM[Virtual machines]
        direction LR
        v1[App A + full Linux]
        v2[App B + full Linux]
    end
    VM ~~~ C
    subgraph C[Containers]
        direction LR
        c1[App A]:::hl
        c2[App B]:::hl
        c3[App C]:::hl
        c4[One shared Linux]
    end
```

A virtual machine has its own full operating system, so it is large and starts in about a minute. Containers share one, so they are small and start in seconds.

## Hands-on: build an image

A tiny web app:

```python file=app.py
import os
from http.server import BaseHTTPRequestHandler, HTTPServer

class Hello(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"Hello from a container\n")

port = int(os.environ.get("PORT", 8080))
HTTPServer(("0.0.0.0", port), Hello).serve_forever()
```

```dockerfile file=Dockerfile
FROM python:3.14-slim
WORKDIR /app
COPY app.py .
USER nobody
EXPOSE 8080
CMD ["python", "app.py"]
```

| Line | Meaning |
|---|---|
| `FROM` | Start with a small Linux that has Python |
| `COPY` | Put my file inside |
| `USER nobody` | Do not run as admin. This is safer. |
| `CMD` | What to run at the start |

```bash
docker build -t hello .
docker run --rm -p 8080:8080 hello
```

Open `http://localhost:8080`.

## ECR: the store for your images

**ECR** (Elastic Container Registry) keeps your images in AWS, private and close to your servers.

```bash
aws ecr create-repository --repository-name hello \
  --image-scanning-configuration scanOnPush=true

REG=111122223333.dkr.ecr.us-east-1.amazonaws.com
aws ecr get-login-password | docker login --username AWS --password-stdin $REG

docker tag hello $REG/hello:v1
docker push $REG/hello:v1
```

> [!mistake] Wrong processor type
> You build on a Mac with an M chip (ARM), and the server is Intel. The app fails with `exec format error`. Build for the right type: `docker build --platform linux/arm64 .` for Graviton, or `linux/amd64` for Intel.

## Make images small

Small images start faster, are safer, and cost less to store and move.

- Use `-slim` or `-alpine` base images.
- Add a `.dockerignore` file, so `.git` and test data are not copied.
- Build in one stage, and copy only the result into a clean second stage.

## What does it cost?

> [!cost]
> - Storage in ECR: **$0.10 per GB-month**.
> - Pulling an image in the same Region: free. Through a NAT gateway you still pay the NAT price per GB.
>
> Every push adds an image, and old ones stay. After a year of daily releases with a 500 MB image, you can have over 100 GB. That is about $10 to $18 a month for images nobody needs. Add a rule that keeps only the last 10:

```json file=keep10.json
{
  "rules": [
    {
      "rulePriority": 1,
      "description": "Keep only the last 10 images",
      "selection": {
        "tagStatus": "any",
        "countType": "imageCountMoreThan",
        "countNumber": 10
      },
      "action": { "type": "expire" }
    }
  ]
}
```

```bash
aws ecr put-lifecycle-policy --repository-name hello \
  --lifecycle-policy-text file://keep10.json
```

## Where can you run containers in AWS?

| Service | In one line |
|---|---|
| **ECS on Fargate** | Easiest for most teams. No servers. |
| **ECS on EC2** | You manage the servers. Can be cheaper at large size. |
| **EKS** | Kubernetes, for teams that need it |
| **Lambda** | Can run container images too, up to 15 minutes |

[ECS and Fargate](#/ch/ecs-fargate) and [EC2, Lambda or Containers?](#/ch/compute-choose) explain them. But first, learn to build good images.

## Clean up

```bash
aws ecr delete-repository --repository-name hello --force
```

> [!exercise] Find the reason
> 1. `docker run hello` works on your new Mac, but on the server it says `exec format error`.
> 2. You change your code, start the container again, and see the old version.
> 3. An app writes uploads into the folder `/uploads` inside the container. After an update, all of them are gone.
> 4. In ECR there are 400 old images of 300 MB each, and $0.10 a GB. What does this cost, and what do you do?
>
> **Answers:** 1. The Mac has an ARM processor, the server an Intel or AMD one. Build with `--platform linux/amd64`, or for both. 2. The code is **inside** the image. Build a new image, and start a container from it. 3. A container is thrown away with its files. Use a volume, or better S3. 4. 120 GB × $0.10 = $12 a month. In reality less, because images share layers. A lifecycle rule keeps only the last ten.

## Summary

- A container packs an app with everything it needs.
- Dockerfile makes an image, and an image runs as a container.
- Store images in ECR and keep only the last few.
- Keep images small, and build for the right processor.

```quiz
Q: What is the difference between an image and a container?
A: An image is the finished package. A container is that image running.
Q: You see exec format error. What is wrong?
A: The image was built for a different processor type, such as ARM and not Intel.
Q: Why add a lifecycle policy to ECR?
A: Each release leaves an old image. Without a rule, you pay to store all of them.
```
