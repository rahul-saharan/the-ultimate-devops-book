# Author guide

How a chapter is built. `content/vpc.md` is a good example to look at.

## The shape of a chapter

1. `# Title`. The script copies it into `toc.json`.
2. Two to four sentences: what is this, and why do I need it?
3. Sections with `##`. One idea in each. The simple case comes first.
4. At least one diagram or console drawing that shows something the text cannot show as well.
5. Something to do: commands or clicks, and what you should see after them.
6. What it costs, and how to delete it again.
7. `> [!exercise]` with two to five tasks **and the answers**.
8. `## Summary` with three to six points.
9. A `quiz` block with three to five questions.

The link to the next chapter comes by itself. The order in `toc.json` is the order in the book.

## Language

- **Very simple words.** Short sentences, at most about 25 words. Say "you".
- Explain every hard word when it comes the first time. Then add it to `content/appendix-glossary.md`.
- No emoji, no hype ("super powerful"), no jokes that need explaining.
- Say what is true and where it stops being true. If you measured something, say on what.
- Invented stories stay general: "A shop ...", never a real company.
- Use the placeholders `111122223333`, `us-east-1`, `my-name` and `example.com`. Never real account numbers, names or keys.

## Commands and numbers

- Try everything first. Commands and results come from a real terminal, not from memory.
- Write versions into the examples, such as `postgres:18`, not `latest`.
- Prices are in US dollars for US East (N. Virginia). Write when you checked them.
- Code is flat and short. Use Python, Bash or Node.js. There is a separate book for Go.

## Special blocks

| You write | You get |
|---|---|
| `> [!tip] Title`, then lines that start with `> ` | A box. Types: `key`, `tip`, `best`, `note`, `jargon`, `warning`, `mistake`, `cost`, `deep`, `exercise` |
| In an exercise: `> 1. Question`, an empty `>` line, then `> **Answers:** 1. ... 2. ...` | The answers are hidden and open with a click, one line for each number |
| ` ```quiz ` with `Q:` and `A:` lines | Questions with hidden answers |
| ` ```arch ` | An architecture diagram with AWS icons and steps. |
| ` ```screen ` | A drawing of a console page with numbered buttons. |
| ` ```mermaid ` | A flow chart, for example a decision. Colors: `:::hl` (orange), `:::ok` (green), `:::bad` (red) |
| ` ```json file=name.json ` | Code with a file name |
| ` ```output ` | Sample output |

## Architecture diagrams

````text
```arch
title: A small website
size: 5x2.6
group: "Your VPC" 1.5,0 3.4x2.5 vpc
node: u "Users" 0,0.6 users
node: web "Web server|t4g.small" 1.9,0.6 ec2
node: db "Database" 3.7,0.6 rds
edge: u > web "HTTPS"
edge: web > db
step: u > web | The browser asks for the page.
step: web > db | The server reads the data.
```
````

- Numbers are cells: `x,y` for the place and `WxH` for the size. Keep the width under 6.5.
- **Icons:** the ids in `assets/img/aws-icons.svg`, or a simple one with a color, such as `globe:blue`. The simple ones are in `G` in `assets/js/visuals.js`.
- **Groups:** `cloud region vpc az public private asg sg account soft azure k8s`
- **After an edge:** `dashed`, `both`, `ok`, `bad`, `hl`, or two letters for the sides. `bt` means: leave at the **b**ottom, enter at the **t**op. The letters are `l r t b`.
- `|` in a label starts the small second line.

## Console drawings

````text
```screen
path: EC2 > Instances
menu: Dashboard | *Instances
title: The list of your servers
bar: Instances || Connect {1} | !Launch instances {2}
table: Name | State
row: web-1 | (ok) Running
---
1. **Connect.** Opens a terminal in the browser.
2. [$] **Launch instances.** Creates a server. You pay from now on.
```
````

- `{1}` puts the red number 1. The text after `---` explains it. Start it with `[$]` if the button costs money, `[!]` if it is risky, and `[+]` if it is recommended.
- `!Button` is the main button, `-Button` is disabled, and `*Item` is selected.
- **Other lines:** `panel`, `h`, `p`, `buttons`, `input`, `select`, `area`, `info`, `radio`, `check`, `toggle`, `tiles`, `tabs`, `alert`, `bars`. For another cloud, add `cloud: azure`, `gcp` or `github`.

## Links to other chapters

Write `[VPC](#/ch/vpc)` or `[Subnets](#/ch/vpc#subnets)`. The part after the second `#` is the heading in lower case with `-` between the words. The script and the app turn this into the real address, `ch/vpc/#subnets`.

With `"more": ["vpc", "rds"]` in `toc.json` you add links under "Read more about this" at the end of the chapter.

## Colors

Only flat colors, no gradients. All of them are at the top of `assets/css/style.css`, for light and dark. Every page must be easy to read in both, and on a phone.

## The check

`python3 scripts/build.py` must say `Everything is fine.` It finds broken links, wrong JSON examples, unknown icons, lines through another icon, and numbers without a text.
