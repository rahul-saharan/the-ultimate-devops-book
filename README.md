# The Ultimate DevOps Book

A free book about DevOps and the cloud, written in simple English. It starts from zero and ends at the level of a DevOps or cloud job. The main cloud in it is AWS. It has 192 chapters: the theory, daily tools and teamwork, domains and DNS, AWS, Azure and Google Cloud, databases, Python, Docker, Kubernetes, CI/CD on every big platform, Terraform, monitoring, security, architecture designs, a cloud at home on an old computer, and a large part about billing. There are ten projects, two repair labs with sixteen broken systems, one app that goes the whole way from code to production, more than 200 architecture diagrams, and more than 80 drawings of consoles that explain each button.

Read it online: <https://rahul-saharan.github.io/the-ultimate-devops-book/>

## What is inside

| Part | Chapters | Contents |
|---|---|---|
| The Theory: Start From Zero | 14 | what DevOps is, your computer, servers, containers, the cloud |
| Daily Tools and Teamwork | 8 | Linux, text tools, YAML and JSON, Git, tickets and Scrum |
| Domains, DNS and HTTPS | 3 | DNS in detail, a domain on every famous platform, certificates |
| Azure, Google Cloud and Others | 9 | the three big clouds compared, first hours, work with Azure and Google Cloud |
| Start With AWS, Users and Permissions (IAM) | 8 | a safe account, the console, the CLI, users, roles, policies |
| Networking, Servers with EC2, Storage | 17 | VPC, load balancers, CloudFront, EC2, auto scaling, S3, backups |
| Databases | 7 | SQL, RDS, Aurora, DynamoDB, speed, locks and backups |
| Python for DevOps | 4 | from zero to a real tool with tests |
| Serverless and Messaging | 7 | Lambda, API Gateway, SQS, RabbitMQ, Kafka, email |
| Containers, Kubernetes | 16 | Docker, inside a container, ECS, Kubernetes from a laptop to production |
| CI/CD: From Code to Users | 11 | tests, GitHub Actions, the same pipeline on every platform, releases |
| Terraform and Setup as Code | 8 | CloudFormation, CDK, Terraform on every cloud, Ansible |
| Monitoring and Reliability | 10 | Prometheus, Grafana, logs, traces, alarms, incidents |
| Security | 8 | secrets, login and SSO, security rules, checklists |
| Billing and Cost: Keep Your Bill Small | 14 | how AWS charges you, budgets, savings, a monthly routine |
| Good Architecture | 9 | from one server to big systems, high availability |
| Your Own Cloud at Home | 2 | an old computer as a server, apps online for free |
| Projects and Repair Labs, One App, From Code to Production | 18 | ten projects, sixteen broken systems, one app the whole way |
| Data, AI and Platforms | 4 | analytics, Bedrock, AI in DevOps, platform engineering |
| Your Cloud Career | 9 | jobs, a plan for 24 weeks, certificates, CV, interviews |
| Appendices | 6 | services, commands, prices, glossary, old advice |

## What you can do in it

- **Follow the diagrams** step by step, and see what every console button does before you click it.
- **Practice:** exercises and questions with hidden answers, ten projects, and two repair labs.
- **Calculate:** a cost calculator, a network (CIDR) calculator and a policy builder.
- **Search** the whole book with `/`.
- **Keep track** of what you have read, and set bookmarks. This is stored only in your browser.
- Read in light or dark, on a computer or a phone.

## Read it on your computer

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` directly with a double click does not work, because browsers do not let a local page load the chapter files.

It is a normal static website without a framework. One small Python script prepares the pages. The result is already in the folder, so you can put it online as it is.

## Publish it

On GitHub Pages: push the folder to a repository, then choose **Settings → Pages → Deploy from a branch**, branch `main`, folder `/ (root)`. Any other host for static files works as well. The empty file `.nojekyll` must stay. It tells GitHub to publish the files as they are.

Two addresses are at the top of `toc.json`. If the book moves, change them and run `python3 scripts/build.py` again:

| Key | What it does |
|---|---|
| `site` | The address of the book, with `/` at the end. The script writes it into every page and creates `sitemap.xml`. Shared links show the picture `assets/og-cover.png`. |
| `repo` | The address of the repository. Shows the GitHub link, and "Tell us" and "repair it yourself" at the end of each chapter. |

### Tell Google about it

1. Open [Google Search Console](https://search.google.com/search-console) and add a property of the type **URL prefix** with the full address of the book.
2. Google wants to know that the book is yours. Choose **HTML file**, download the file, put it next to `index.html`, and push it. Then press **Verify**. The file must stay there.
3. Open **Sitemaps**, write `sitemap.xml`, and press **Submit**.

Google then knows the address of every chapter. It can take from a few days to a few weeks until they appear in the search, and Google decides itself which pages it shows.

## Change a chapter

1. Edit the file in `content/`.
2. Run `python3 scripts/build.py`. It updates the titles, the reading times, the search, the sitemap and the pages in `ch/`, and it looks for broken links and broken examples.

For a **new** chapter, create the file and add it to `toc.json`. The [AUTHOR_GUIDE.md](AUTHOR_GUIDE.md) explains the boxes, diagrams and console drawings.

## Update the prices

Prices are for US East (N. Virginia) and were checked in December 2026.

- **Cost calculator:** `data/prices.json`
- **Price list:** `content/appendix-prices.md`
- **Examples in the chapters:** search for the old number in `content/`

The four examples in "Estimate a Cost Before You Build" use the same numbers as the buttons in the calculator. If you change one, change the other.

## Folders

| Path | What it is |
|---|---|
| `index.html` | The page |
| `toc.json` | The list of parts and chapters |
| `content/` | The chapters, in Markdown. **Edit here.** |
| `ch/` | One page for each chapter, made by the script. Do not edit. |
| `assets/css/style.css` | All colors and sizes. The colors are at the top. |
| `assets/js/` | `app.js` (pages, search, progress), `markdown.js` (chapters), `visuals.js` (diagrams and console drawings), `tools.js` (the three tools) |
| `assets/og-cover.png` | The preview picture for shared links, 1200 x 630 |
| `assets/vendor/` | marked, Prism and Mermaid, saved here so that the book needs no other website |
| `data/` | Prices and the search index |
| `scripts/` | `build.py` checks the book and prepares it. `pages.py` writes the pages in `ch/`. |
| `sitemap.xml` | The list of all pages for search engines, made by the script |
| `404.html` | The page for a wrong address |

## Contributing

Corrections are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), the [AUTHOR_GUIDE.md](AUTHOR_GUIDE.md) and the [code of conduct](CODE_OF_CONDUCT.md).

## Licence

The text and the code are licensed under [CC BY-SA 4.0](LICENSE). You may share and change the book, also for money, if you name the author and keep the same licence. The libraries in `assets/vendor/` and the AWS icons have their own terms, see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

This book is independent. It is not made or approved by Amazon, Microsoft, Google or any other company in it.
