# CI/CD: Deploy Without Fear

**Deploy** means to put a new version of your app online. If you do it by hand, it is slow and scary. With **CI/CD**, a machine does it the same way each time.

- **CI, continuous integration:** each change is built and **tested** automatically.
- **CD, continuous delivery:** each tested change can go online automatically.

```arch
title: From your keyboard to the users
size: 6.2x2.9
node: a "git push" 0,0.1 git:orange
node: b "Build" 1.7,0.1 package:purple
node: c "Test" 3.4,0.1 check:teal
node: d "Test system" 5.1,0.1 cloud:blue
node: e "OK?|person or machine" 5.1,1.6 search:orange
node: f "Production" 2.6,1.6 cloud:green
edge: a > b
edge: b > c
edge: c > d
edge: d > e
edge: e > f "yes" ok
step: a > b | You push your code. The pipeline starts by itself.
step: b > c | It builds the app one time, and runs all tests.
step: c > d | The result goes to a **test system** that looks like production.
step: d > e | Is everything fine? Small teams let a machine decide. Others want a click from a person.
step: e > f | The **same** build goes to production.
```

If a step fails, the line stops. Users never see the broken version.

## Which tool?

| Tool | Good when |
|---|---|
| **GitHub Actions** | Your code is on GitHub. Most small teams start here. |
| **GitLab CI** | Your code is on GitLab |
| **AWS CodePipeline + CodeBuild** | You want everything inside AWS |

> [!note] CodeCatalyst and CodeCommit
> Amazon CodeCatalyst is closed to new customers. For new projects, use GitHub or GitLab, or CodePipeline.

## GitHub Actions without secret keys

Old guides tell you to save an AWS access key in GitHub. **Do not do this.** If it leaks, your account is open.

Use **OIDC**: GitHub proves who it is, and AWS gives it a role for one hour. No key is saved anywhere.

### Step 1: tell AWS to trust GitHub (once)

```bash
aws iam create-open-id-connect-provider \
  --url https://token.actions.githubusercontent.com \
  --client-id-list sts.amazonaws.com
```

### Step 2: a role that only your repository can use

```json file=trust.json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:my-name@123456/my-site@456789:ref:refs/heads/main"
        }
      }
    }
  ]
}
```

The two numbers are the ID of your GitHub account and the ID of your repository. Get your own line with the GitHub CLI:

```bash
gh api repos/my-name/my-site \
  --jq '"repo:\(.owner.login)@\(.owner.id)/\(.name)@\(.id):ref:refs/heads/main"'
```

> [!note] Old guides show it without the numbers
> Repositories that were created **after 15 July 2026** use the form with numbers. If somebody deletes an account, and a stranger takes the same name, the stranger still has another number. Older repositories use the short form `repo:my-name/my-site:ref:refs/heads/main`, until you rename, move or change them. If AWS says *Not authorized to perform sts:AssumeRoleWithWebIdentity*, this line is the first thing to check.

> [!warning] The sub line is the lock
> Without the `sub` condition, **any** GitHub repository in the world could try to use your role. Always write your own repository and branch.

```bash
aws iam create-role --role-name github-deploy \
  --assume-role-policy-document file://trust.json
```

Then give the role only the permissions that it needs, for example to write to one bucket.

### Step 3: the workflow

```yaml file=.github/workflows/deploy.yml
name: deploy
on:
  push:
    branches: [main]

permissions:
  id-token: write
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: npm ci
      - run: npm test
      - run: npm run build
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: arn:aws:iam::111122223333:role/github-deploy
          aws-region: us-east-1
      - run: aws s3 sync dist/ s3://my-site-bucket --delete
      - run: aws cloudfront create-invalidation --distribution-id E1EXAMPLE --paths "/*"
```

Now each push to `main` tests the site and puts it online.

## The AWS way: CodeBuild

**CodeBuild** runs commands in a container. You describe them in `buildspec.yml`:

```yaml file=buildspec.yml
version: 0.2
phases:
  install:
    runtime-versions:
      nodejs: 22
  pre_build:
    commands:
      - npm ci
      - npm test
  build:
    commands:
      - npm run build
artifacts:
  base-directory: dist
  files:
    - "**/*"
```

**CodePipeline** connects the steps: source, build, a person who approves, deploy.

## Deploy without breaking things

| Way | How it works | Risk |
|---|---|---|
| **All at once** | Replace everything | High: all users see an error |
| **Rolling** | A few servers at a time | Medium |
| **Blue/green** | A full second copy. Switch when it is good. | Low, easy to go back |
| **Canary** | 10% of users first, then everyone | Lowest |

Lambda can do a canary with an **alias**: version 5 gets 90% and version 6 gets 10%.

```bash
aws lambda update-alias --function-name orders --name live \
  --function-version 5 --routing-config '{"AdditionalVersionWeights":{"6":0.1}}'
```

If the errors go up, set it back. For ECS, you can choose rolling, blue/green, linear or canary in the service settings.

## Database changes: be careful

Code can go back in one minute. A deleted column cannot. Use small steps:

1. **Add** the new column. The old code still works.
2. Deploy code that writes to **both**.
3. Copy the old data.
4. Deploy code that reads the new column.
5. A week later, **remove** the old one.

## A good small pipeline

- [ ] Tests run on every change
- [ ] A second person looks at the change
- [ ] It goes to a test environment first
- [ ] The same package goes to production, not a new build
- [ ] You know how to go back, and you tried it once
- [ ] An alarm watches errors after each deploy

> [!tip] Small and often
> Ten small deploys are safer than one big one. If something breaks, you know which change did it.

## What does it cost?

| Service | Price |
|---|---|
| **GitHub Actions** | Free for public repositories. Private ones have free minutes each month. |
| **CodeBuild** | 100 small build minutes free a month, then about $0.005 per minute |
| **CodePipeline** | One pipeline (V1 type) free, then $1 each a month. V2 type: 100 minutes free, then $0.002 per minute. |

> [!exercise] Read the trust policy
> A role for GitHub Actions has this condition: `"token.actions.githubusercontent.com:sub": "repo:my-org/*"`.
>
> 1. Who may use this role?
> 2. The role has `AdministratorAccess`. What do you propose?
> 3. A canary deploy sends 10% of the users to the new version. The error rate goes from 0.1% to 4%. What should happen?
> 4. You want to rename a column in the database from `name` to `full_name`. How many deploys do you need?
>
> **Answers:** 1. **Every** repository and every branch of the organization, also a small test repository of an intern. Better: `repo:my-org/shop:ref:refs/heads/main`, or an environment. 2. Only what the deploy needs, for example "update this one service". 3. An alarm stops the deploy, and all users go back to the old version, without a person. 4. At least three: add the new column and write both, copy the old data and read the new one, delete the old column.

## Summary

- CI tests every change. CD puts it online.
- Use OIDC and a role. Never save AWS keys in GitHub.
- The `sub` condition limits the role to your repository.
- Canary and blue/green reduce the risk.
- Change databases in small steps.

```quiz
Q: Why is OIDC better than an access key in GitHub?
A: No long-term key is stored, so there is nothing to steal. The role works only for a short time.
Q: What does a canary deployment do?
A: It sends a small part of the users to the new version first.
Q: Why should you not delete a database column in the same deploy as the new code?
A: If you must go back to the old code, it needs that column.
```
