# Security in the Pipeline (DevSecOps)

In the old way, a security team looked at the product one week before the release and found 200 problems. Too late. **DevSecOps** means: small, automatic checks at every step, from the first line of code.

People also say **"shift left"**: in a picture of the pipeline, move the checks to the left, to the beginning. A mistake that you find while typing costs one minute. The same mistake in production can cost the company.

## Where to check what

```arch
title: A check at every station
size: 6x3
node: a "Your computer|secrets" 0,0.2 laptop:blue
node: b "Pull request|code, libraries" 1.55,0.2 git:orange
node: c "Build|image scan, SBOM" 3.1,0.2 package:purple
node: d "Setup|Terraform scan" 4.7,0.2 files:teal
node: f "Production|watch all the time" 4.7,1.6 shield:green
node: e "Deploy|only signed images" 3.1,1.6 lock:red
edge: a > b
edge: b > c
edge: c > d
edge: d > f
edge: e > f
edge: c > e
step: a > b | On your computer, a small program stops you when you try to commit a **password**.
step: b > c | In the pull request, tools look for mistakes in your **code**, and for known holes in the **libraries** that you use.
step: c > d | The **image** is scanned. An SBOM lists everything inside.
step: d > f | The **Terraform** files are checked: is a bucket public? Is a disk not encrypted?
step: c > e | Only images from your own pipeline may run.
step: e > f | In **production**, GuardDuty, Inspector and Config keep watching.
```

| Check | Short name | Free tools |
|---|---|---|
| Secrets in the code | Secret scanning | gitleaks, GitHub secret scanning |
| Mistakes in your own code | **SAST** | CodeQL, Semgrep |
| Known holes in libraries | **SCA** | Dependabot, `npm audit`, Trivy |
| Images | Container scanning | Trivy, Grype, Amazon Inspector |
| Terraform, Kubernetes files | **IaC scanning** | Checkov, Trivy |
| Attack the running app | **DAST** | OWASP ZAP |

> [!jargon] CVE
> A **CVE** is a number for a known security problem, for example `CVE-2021-44228` (Log4Shell). The **CVSS** score from 0 to 10 says how bad it is.

## 1. No secrets in Git

```bash
gitleaks git .
gitleaks dir .
```

The first command looks through the whole history, the second only at the files.

Let it run before every commit, with the tool **pre-commit**:

```yaml file=.pre-commit-config.yaml
repos:
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.30.1
    hooks:
      - id: gitleaks
```

```bash
pip install pre-commit
pre-commit install
```

In GitHub, also turn on **Push protection** (Settings, Advanced Security). It refuses a push with a known kind of key.

## 2. Libraries: most of your app is not from you

A normal Node.js app has 20 lines in `package.json` and 600 packages in `node_modules`. **Dependabot** opens a pull request when one of them has a problem:

```yaml file=.github/dependabot.yml
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule: { interval: weekly }
    cooldown: { default-days: 7 }
    groups:
      small-updates:
        update-types: [minor, patch]
  - package-ecosystem: docker
    directory: /
    schedule: { interval: weekly }
  - package-ecosystem: github-actions
    directory: /
    schedule: { interval: weekly }
    cooldown: { default-days: 7 }
```

> [!key] Not too fast, not too slow
> Bad people sometimes put a virus into a popular package. It is usually found within a few days. `cooldown` waits 7 days before it suggests a new version. Real **security** fixes are not delayed.

Always use `npm ci` (not `npm install`) in the pipeline. It takes exactly the versions from the lock file.

## 3. The security workflow

```yaml file=.github/workflows/security.yml
name: security
on:
  pull_request:
  schedule:
    - cron: "17 5 * * 1"

permissions:
  contents: read

jobs:
  scan:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0

      - name: Secrets in the whole history
        run: docker run --rm -v "$PWD:/repo:ro" ghcr.io/gitleaks/gitleaks:v8.30.1 git /repo --redact

      - name: Libraries, Dockerfile and Terraform
        run: |
          docker run --rm -v "$PWD:/src:ro" aquasec/trivy:0.77.0 fs /src \
            --no-progress --scanners vuln,misconfig --severity HIGH,CRITICAL \
            --ignore-unfixed --exit-code 1

      - name: The image
        run: |
          docker build -t app:test .
          docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
            aquasec/trivy:0.77.0 image app:test \
            --no-progress --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1
```

- `--exit-code 1` makes the pipeline red.
- `--ignore-unfixed` hides problems for which there is no fix yet. You can do nothing about them today.
- The schedule runs every Monday. New holes appear also when your code does not change.

> [!tip] First look where a problem comes from
> When we tested the small Node.js image of this book, Trivy found 22 problems. All of them were in the tool `npm` inside the base image, and none in the app. The fix was one line: remove `npm` from the final image. Often the best fix is **less software**, not an update.

> [!mistake] 400 red lines on the first day
> You turn on all checks in an old project, and everything is red. After one week, somebody turns them off. Better: first **only show** the results. Then fail for **CRITICAL** only. Then add HIGH. Stop the bleeding first: no **new** problems.

## 4. Check the setup

```bash
trivy config terraform/
checkov -d terraform/
```

```output
AWS-0107 (HIGH): Security group rule allows unrestricted ingress from any IP address.
 main.tf:9
   9 [   cidr_ipv4         = "0.0.0.0/0"
  10     ip_protocol       = "tcp"
  11     from_port         = 22
```

Port 22 is open for the whole world. Fix it, or better, use Session Manager and close it.

Some findings are on purpose. For example, Trivy also reports a server that may talk to every address outside (`AWS-0104`). If you want this, write the reason next to it, so the next person understands:

```hcl
#trivy:ignore:AWS-0104 The server must download updates
cidr_ipv4 = "0.0.0.0/0"
```

## 5. SBOM and signature

An **SBOM** (Software Bill of Materials) is the list of ingredients of your image. When the next Log4Shell comes, the question is: "Where do we use it?" With SBOMs you answer in one minute. Without them, in one week.

```bash
trivy image --format cyclonedx --output sbom.json shop-api:v1
```

A **signature** proves that an image comes from your pipeline and nobody changed it. The tools are **cosign** and **AWS Signer**. ECR can sign images for you when they are pushed.

## 6. Keep watching in production

| Service | What it finds |
|---|---|
| **Amazon Inspector** | New holes in images and servers that already run |
| **GuardDuty** | Strange behavior: a server that talks to a known bad address |
| **Config, Security Hub** | Settings that became unsafe |

Read more in [Threat Protection](#/ch/threat-protection).

## What do I fix first?

You will always have more findings than time. Ask three questions:

1. **Can somebody reach it from the internet?**
2. **Is it already used by attackers?** The American agency CISA has a public list, the *Known Exploited Vulnerabilities*.
3. **What is behind it?** Customer data, or a test page?

Three times yes: today. No and no: next month, with the normal update. A CVSS of 9.8 in a tool that never runs in production can wait. A 6.5 on your login page cannot.

> [!cost] Prices
> Trivy, gitleaks, Checkov and Dependabot are free. CodeQL is free for public repositories. Amazon Inspector costs about $0.09 for the first scan of an image in ECR, and $0.01 for each new scan.

> [!exercise] Scan yourself
> 1. Run Trivy on the image of [the Docker chapter](#/ch/docker-deep): `docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:0.77.0 image shop-api:v1`
> 2. Remove the line with `rm -rf` from the Dockerfile, build again, and scan again. Where do the new findings come from?
> 3. Scan a very old image, for example `node:14`. Now you know why updates matter.
>
> **Answers:** 2. From **npm itself**. Its own libraries are inside the Node.js image, and your app does not need them. What is not in the image cannot have a hole. 3. Hundreds or thousands of findings. Node.js 14 gets no updates since April 2023, and its Linux is old too. You cannot repair this list one by one. The answer is a newer base image.

## Summary

- Many small, automatic checks are better than one big check at the end.
- Secrets before the commit, libraries and code in the pull request, images in the build, settings in Terraform.
- First show, then fail for critical, then more.
- Fix first what is reachable, really attacked and important.

```quiz
Q: What does "shift left" mean?
A: Do the security checks earlier, at the beginning of the work.
Q: What is an SBOM good for?
A: You can quickly find where a library with a new security problem is used.
Q: The scanner shows 300 findings on the first day. What do you do?
A: First only show them, then fail only for critical ones, and let no new ones in.
Q: Why scan every week, also when the code does not change?
A: New holes are found in old libraries all the time.
```
