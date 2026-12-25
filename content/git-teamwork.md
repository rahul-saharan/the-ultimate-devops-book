# Git and Teamwork: From First Commit to Pull Request

**Git** remembers every version of your files. You can go back, you can see who changed what and why, and many people can work at the same time. In DevOps, **everything** is in Git: code, server setup, pipelines and documents.

> [!jargon] Git and GitHub
> **Git** is the tool on your computer. **GitHub**, **GitLab** and **Bitbucket** are websites that keep a copy and add teamwork: pull requests, issues, pipelines.

## Four places

This picture explains 90% of Git:

```arch
title: Where your change is, and how it moves
size: 6x1.7
node: w "Working folder|you edit files" 0,0.2 file:blue
node: s "Staging area|chosen changes" 1.65,0.2 package:orange
node: l "Local history|on your computer" 3.3,0.2 git:purple
node: r "GitHub|for the team" 4.95,0.2 cloud:green
edge: w > s "add"
edge: s > l "commit"
edge: l > r "push"
step: w > s | `git add` says: "This change should be in the next version." You can choose only some files.
step: s > l | `git commit` saves a version with a message. It is only on **your** computer.
step: l > r | `git push` sends your versions to GitHub. Now the team can see them.
```

`git pull` goes the other way: it brings the changes of the others to you.

## The first ten minutes

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
git config --global init.defaultBranch main

mkdir notes && cd notes
git init
echo "# My notes" > README.md
git add README.md
git commit -m "Add a README"
git log --oneline
```

```output
3f2a91c (HEAD -> main) Add a README
```

`3f2a91c` is the ID of this version.

The command that you will type most is:

```bash
git status
```

It tells you where you are, what changed and what you can do next. When you are confused, type this first.

## Branches: work without disturbing others

A **branch** is your own line of work. `main` is the version that runs in production.

```mermaid
gitGraph
    commit id: "shop v1"
    commit id: "fix price"
    branch add-search
    checkout add-search
    commit id: "search box"
    commit id: "search tests"
    checkout main
    commit id: "fix footer"
    merge add-search id: "merge search"
```

```bash
git switch -c add-search
# edit files
git add -A
git commit -m "Add a search box to the product page"
git push -u origin add-search
```

## The pull request

You do not change `main` directly. You ask: "Please take my change." This is a **pull request** (PR). In GitLab it is called a *merge request*.

```screen
cloud: github
path: my-team > shop > Pull requests > Add a search box #42
title: A pull request
bar: Add a search box #42 || Edit | -Merge pull request {5}
tabs: *Conversation {1} | Commits 2 | Checks 3 {2} | Files changed 4 {3}
panel: rina wants to merge 2 commits into main from add-search
p: Adds a search box. Works with the keyboard too. Tested with 10,000 products.
panel: Status
table: Check | Result
row: tests | (ok) Passed in 2 minutes
row: security scan | (ok) No problems
row: terraform plan | (ok) 0 to destroy
panel: Review {4}
info: omar = Changes requested
p: "Please add a test for an empty search."
---
1. **Conversation.** Explain **what** changes and **why**. A good text saves questions.
2. **Checks.** The pipeline tests your branch automatically. Red means: repair it first.
3. **Files changed.** Read your own change here before you ask others. You will find your own mistakes.
4. **Review.** A second person reads the change. They can approve it, or ask for changes.
5. [!] **Merge.** Grey until all checks are green and somebody approved. After it, your change is in `main`, and in many teams it goes to production at once.
```

> [!tip] How to review kindly
> Ask questions and do not give orders: "What happens when the list is empty?" is better than "This is wrong." Praise good ideas too. A review should be short, and it should be the same day.

## Protect the main branch

In GitHub, open **Settings**, then **Rules**, then **Rulesets**. For `main`, choose:

- [ ] Changes only through a pull request
- [ ] At least one approval
- [ ] All checks must be green
- [ ] Nobody may force push

Do this on the first day of every project.

## Conflicts

Two people changed the same line. Git cannot decide, and it asks you:

```text
<<<<<<< HEAD
price = 39
=======
price = 35
>>>>>>> add-sale
```

1. Open the file. The part above is your version, the part below is the other.
2. Keep what is right, and delete the three lines with the signs.
3. `git add` the file, and `git commit`.

A conflict is not a mistake. It is a question. Small branches that live for one or two days have few conflicts.

## Oh no! How to go back

| Problem | Command |
|---|---|
| I changed a file and want the old one back | `git restore file.txt` |
| I added a file to the next commit by mistake | `git restore --staged file.txt` |
| The message of my last commit is wrong (not pushed yet) | `git commit --amend` |
| A commit that is already on `main` broke something | `git revert 3f2a91c` |
| I lost a commit | `git reflog` shows everything of the last weeks |
| I am in the middle of work and need to change the branch | `git stash`, later `git stash pop` |

> [!warning] revert is safe, force push is not
> `git revert` makes a **new** commit that undoes the old one. History stays. `git push --force` on a shared branch deletes the work of others. If you must do it on your own branch, use `--force-with-lease`.

## What must never go into Git

- Passwords, access keys, `.env` files
- The Terraform state
- Large files, `node_modules`, build results

Write their names into `.gitignore`:

```text
.env
*.pem
node_modules/
dist/
.terraform/
*.tfstate*
```

> [!mistake] "I deleted the key in the next commit"
> Git remembers **everything**. The key is still in the history, and robots read public repositories within minutes. If a key was pushed, it is lost: **turn it off at once** and make a new one. Then clean the history.

## Good commit messages

| Bad | Good |
|---|---|
| `fix` | `Fix wrong tax for orders from Norway` |
| `changes` | `Raise the timeout of the payment call to 10 seconds` |
| `asdf` | `Delete unused NAT gateway in test` |

Say what the change does, in one line. If the **why** is not clear, add it below. In one year, at 3 in the morning, somebody will thank you. It will be you.

## How teams use branches

| Way | How | Good for |
|---|---|---|
| **Trunk-based** | Very short branches, many merges into `main` each day | Teams with good tests |
| **GitHub Flow** | One branch for each change, a pull request, deploy after the merge | Most teams. Start here. |
| **GitFlow** | Extra branches for develop, release and hotfix | Products with fixed versions, for example a desktop app |

> [!exercise] Practice alone as if you were two people
> 1. Create a repository on GitHub, and protect `main`.
> 2. Make a branch, change the README, push, and open a pull request.
> 3. Make a second branch from the old `main`, and change the **same line**.
> 4. Merge the first. Solve the conflict in the second.
>
> **What you should see:** In step 1, a direct push to `main` is refused. In step 4, GitHub says "This branch has conflicts that must be resolved". On your computer, `git merge origin/main` puts the signs `<<<<<<<`, `=======` and `>>>>>>>` into the file. Your version is above the middle line, the other one below. Keep what is right, delete the three signs, then `git add` and `git commit`.

## Summary

- A change moves from the folder to staging, to local history, to GitHub: `add`, `commit`, `push`.
- Work in small branches and open pull requests. Protect `main`.
- `git status` when you are confused. `git revert` to go back safely.
- Never put secrets into Git. If it happens, turn the key off.

```quiz
Q: What is the difference between commit and push?
A: Commit saves a version on your computer. Push sends it to GitHub.
Q: A bad commit is already on main. How do you undo it safely?
A: git revert with its ID. It makes a new commit and keeps the history.
Q: You pushed an AWS key by mistake and deleted it in the next commit. Are you safe?
A: No. It is still in the history. Turn the key off and create a new one.
Q: What is a pull request?
A: A question to the team to take your branch into main, with checks and a review.
```
