# A Tour of the AWS Console: What Every Button Does

The **console** is the AWS website where you click. At first it looks like the cockpit of a plane. In this chapter you learn the ten buttons that matter. The rest you can ignore for now.

> [!tip] You can follow along
> Log in at `console.aws.amazon.com` and find each part on your own screen. Looking around is free. Only **creating** things can cost money.

## The home page

```screen
path: Console Home
region: N. Virginia {4}
title: The first page after login
bar: Console Home || Reset to default layout | + Add widgets {1}
panel: Recently visited {2}
tiles: EC2 | S3 | Billing and Cost Management | IAM
panel: AWS Health
info: Open issues = 0 {3}
panel: Cost and usage {5}
info: Current month costs = $4.12
info: Forecasted month end costs = $6.90
bars: 2,3,2,4,5,6 | Cost for the last six months
---
1. **Add widgets.** Choose which boxes you see on this page.
2. **Recently visited.** The fastest way back to the services that you use.
3. **AWS Health.** Shows if AWS itself has a problem. When your app is down, look here for one minute, and then look at your own changes.
4. [!] **Region.** The most important button of the console. You see only the things of **this** Region. Many beginners think that their server is gone. They are only looking at another Region.
5. [$] **Cost and usage.** Your bill until now. Look at it every time you log in. The data is up to 24 hours old.
```

The black bar at the top stays on every page. From left to right:

| Part | What it does |
|---|---|
| **AWS logo** | Back to the home page |
| **Search box** | Type the name of a service, for example `S3`. The keyboard shortcut is <kbd>Alt</kbd> + <kbd>S</kbd>. |
| **CloudShell** icon `>_` | Opens a terminal with the AWS CLI. You are already logged in, and it is free. |
| **Bell** | Messages from AWS |
| **Question mark** | Help and support |
| **Gear** | Language, light or dark colors, default Region |
| **Region** | Where you work now |
| **Your name** | Account number, billing, security credentials, sign out |

> [!key] Three habits before every click
> 1. **Which account?** Look at the name at the top right. Test or production?
> 2. **Which Region?** Look next to it.
> 3. **Does this cost money?** Look for words like *Create*, *Launch* and *Allocate*.

## The account menu

Click your name at the top right:

```screen
path: Account menu
title: The menu under your name
panel: my-account
info: Account ID = 1111-2222-3333 {1}
info: Signed in as = AdministratorAccess/rina
p: Account {2}
p: Organization
p: Service Quotas {3}
p: Billing and Cost Management {4}
p: Security credentials {5}
buttons: Switch role {6} | !Sign out {7}
---
1. **Account ID.** Twelve digits. Support and other teams ask for this number. It is not a password, but do not post it everywhere.
2. [!] **Account.** Contact data, and at the end of the page the button **Close account**.
3. **Service Quotas.** The limits of your account, for example how many vCPUs you may run. Ask for more here.
4. [$] **Billing and Cost Management.** Bills, budgets, payment methods.
5. [!] **Security credentials.** Turn on MFA here. Do **not** create access keys for the root user.
6. **Switch role.** Change to another role or account without a new login.
7. **Sign out.** Always do this on a shared computer.
```

## Every service page looks the same

Learn one page, and you know them all. This is a typical list:

```screen
path: EC2 > Instances
menu: Dashboard | *Instances {1} | AMIs | Volumes | Security Groups | Load Balancers
title: The parts of a service page
bar: Instances (2) || ⟳ {2} | Connect | Instance state ▾ | Actions ▾ {3} | !Launch instances {4}
input: Find instance by attribute or tag = Name = web {5}
table: Name | Instance ID | State | Status check
row: *web-1 {6} | i-0abc1234 | (ok) Running | 3/3 checks passed
row: web-old | i-0def5678 | (off) Stopped | -
tabs: *Details | Status and alarms | Monitoring {7} | Security | Networking | Storage | Tags {8}
info: Public IPv4 address = 203.0.113.10
info: Instance type = t4g.micro
---
1. **Menu on the left.** The parts of this service. If it is hidden, press the three lines ☰.
2. **Refresh.** The list does not always update by itself. Press this before you think that something failed.
3. [!] **Actions.** Everything that you can do with the selected item. It is grey until you select a row.
4. [$] **The orange button.** Orange means: create something new. Think about the cost before you press it.
5. **Filter.** With hundreds of servers, search by name or tag. If your list looks empty, check whether an old filter is still active.
6. **The selected row.** Its details appear below the list.
7. **Monitoring.** Graphs for CPU, network and more. The first place to look when something is slow.
8. [+] **Tags.** Labels such as `project = shop`. They show later who spent the money.
```

> [!mistake] The empty list
> You see "No instances". Before you panic, check three things: the **Region**, an active **filter**, and the **account**.

## Words on the buttons

| Word | Meaning | Can cost money? |
|---|---|---|
| **Create**, **Launch** | Makes something new | Yes |
| **Allocate** | Takes something for you, for example an IP address | Yes |
| **Attach**, **Associate** | Connects two things | No |
| **Detach**, **Disassociate** | Takes them apart, but **both still exist** | You still pay for both |
| **Stop** | Turns off. The disk stays. | Less, but not zero |
| **Terminate**, **Delete** | Removes for ever | You stop paying |
| **Release** | Gives an IP address back | You stop paying |
| **Deregister** | Removes an image from the list. Its snapshots can stay. | Maybe |
| **Empty** | Deletes all files in a bucket | You stop paying for them |

> [!warning] Detach is not delete
> A disk that you detach from a server still costs the same price each month. After *detach* or *release* you must often do a second step. The chapter [25 Surprise Charges](#/ch/surprise-bills) shows the most common ones.

## Forms: the good habits

When you press **Create**, a long form opens. Do not be afraid. AWS fills in good values for most fields.

1. Give a clear **name**, such as `shop-test-web`, not `test1`.
2. Change only what you understand.
3. Open the parts with **Additional settings** or **Advanced**, and look once.
4. Add **tags**: `project`, `env`, `owner`.
5. Read the **Summary** on the right or at the end.
6. Look for the price, if the page shows one.

Some pages have a link **Info** next to a word. It opens a short explanation. Use it often.

## CloudShell: a free terminal

Press the icon `>_` in the top bar. After a few seconds you can type:

```bash
aws sts get-caller-identity
```

```output
{
    "UserId": "AROAEXAMPLE:rina",
    "Account": "111122223333",
    "Arn": "arn:aws:sts::111122223333:assumed-role/AdministratorAccess/rina"
}
```

This says who you are. You can do every command of this book here, without installing anything. You have 1 GB of storage for each Region, and AWS deletes it if you do not use CloudShell there for 120 days.

> [!exercise] Ten minutes of looking around
> 1. Search for `EC2` and open it. Look at the menu on the left.
> 2. Change the Region to Mumbai, and then back.
> 3. Open **Billing and Cost Management**. What is your cost this month?
> 4. Open **CloudShell** and run the command above.
> 5. Press the star next to a service in the search. It appears in your favorites bar.
>
> **Answers:** 2. After the change of Region, your servers seem to be gone. They are only in the other Region. This is the most common shock for beginners. 3. In a new account it is $0.00 or a few cents. 4. You see your account number and your user name.

## When should you not use the console?

The console is great for **learning** and for **looking**. It is bad for doing the same thing many times, because nobody remembers 40 clicks. Later you will write your setup as code. But even experts open the console every day to look at things.

## Summary

- Before each click: which account, which Region, does it cost money?
- Use the search box. Forget the long list of all services.
- Orange buttons create things. **Detach** does not delete.
- CloudShell is a free terminal with the CLI inside.

```quiz
Q: Your list of servers is empty, but you created one yesterday. Name three things to check.
A: The Region, an active filter, and the account.
Q: You detach a disk from a server. Do you still pay for the disk?
A: Yes. You must also delete it.
Q: Where do you turn on MFA for your login?
A: Your name at the top right, then Security credentials.
Q: What is CloudShell good for?
A: It gives you a terminal with the AWS CLI in the browser, already logged in and free.
```
