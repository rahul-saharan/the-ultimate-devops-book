"""Creates one real page for each chapter: ch/<id>/index.html

Why: search engines, link previews and people without JavaScript see the full text,
and every chapter has its own address. With JavaScript, the app shows the same chapter
with diagrams, colors and buttons.

build.py calls write_pages(). You do not start this file yourself.
"""
import html
import json
import re

BOOK = "The Ultimate DevOps Book"
COVER = "assets/og-cover.png"      # 1200 x 630, for shared links
CALLOUTS = {"tip": ("Tip", "good"), "best": ("Good habit", "good"), "note": ("Note", ""), "jargon": ("Word meaning", ""),
            "warning": ("Warning", "bad"), "mistake": ("Common mistake", "bad"), "cost": ("Cost note", "cost"),
            "key": ("Main idea", "plain"), "deep": ("Extra detail", "plain"), "exercise": ("Try it yourself", "plain")}
ITEM = re.compile(r"^(\s*)([-*]|\d+\.)\s+(.*)$")
FENCE = re.compile(r"^```(\S*)\s*(.*)$")


def link(target):
    """#/ch/vpc#subnets becomes ../vpc/#subnets, because each page lives in ch/<id>/."""
    match = re.fullmatch(r"#/ch/([\w-]+)(#.*)?", target)
    if match:
        return f"../{match[1]}/{match[2] or ''}"
    return "../../" + target if target.startswith("#/") else target


def inline(text):
    """Code, links, bold, italic. The same small part of Markdown that the chapters use."""
    kept = []

    def keep(value):
        kept.append(value)
        return f"\0{len(kept) - 1}\0"

    text = re.sub(r"(?<!`)(`{1,2})(?!`)(.+?)(?<!`)\1(?!`)", lambda m: keep(f"<code>{html.escape(m[2].strip() if m[1] == '``' else m[2])}</code>"), text)
    text = re.sub(r"</?kbd>", lambda m: keep(m[0]), text)
    text = html.escape(text, quote=False)
    text = re.sub(r"\[([^\]]*)\]\(([^)\s]+)\)",
                  lambda m: keep(f'<a href="{html.escape(link(html.unescape(m[2])))}">') + m[1] + keep("</a>"), text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"(?<![\w*])\*([^*\s](?:[^*]*[^*\s])?)\*(?![\w*])", r"<em>\1</em>", text)
    text = re.sub(r"~~(.+?)~~", r"<del>\1</del>", text)
    while "\0" in text:
        text = re.sub(r"\0(\d+)\0", lambda m: kept[int(m[1])], text)
    return text


def numbered(text):
    """"1. ... 2. ..." becomes [(1, ...), (2, ...)]. Same rules as AB.numbered in markdown.js."""
    start = re.match(r"(\d{1,2})\. ", text)
    if not start:
        return None
    out, number, text = [], int(start[1]), text[start.end():]
    while found := next(((k, hit) for k in range(number + 1, number + 4)
                         if (hit := re.search(rf"\s{k}\. (?=\S)", text))), None):
        out.append((number, text[:found[1].start()]))
        number, text = found[0], text[found[1].end():]
    out.append((number, text))
    return out if len(out) > 1 else None


def answers(body):
    """In an exercise, the answers open with a click."""
    found = re.search(r"(?<=>)<p><strong>(.*?)</strong>\s*(.*?)</p>", body)
    if not found:
        return body
    rows = numbered(found[2])
    inside = ("<ol>" + "".join(f'<li value="{n}">{t}</li>' for n, t in rows) + "</ol>") if rows else f"<p>{found[2]}</p>" if found[2] else ""
    label = re.sub(r"[.:]\s*$", "", found[1])
    return f'{body[:found.start()]}<details class="answers"><summary>{label}</summary>{inside}{body[found.end():]}</details>'


def picture(lang, text):
    """A drawing as text: its title, and the explanation of each step or button."""
    title = re.search(r"(?m)^title:\s*(.+)$", text)
    head = f"<figcaption><strong>{inline(title[1])}</strong></figcaption>" if title else ""
    if lang == "arch":
        rows = [f"<li>{inline(s.split('|', 1)[1].strip())}</li>" for s in re.findall(r"(?m)^step:(.+)$", text) if "|" in s]
        if not rows:
            rows = [f"<li>{inline(n.replace('|', ': '))}</li>" for n in re.findall(r'(?m)^node:\s*\S+\s+"([^"]+)"', text)]
    else:
        rows = [f"<li>{inline(n)}</li>" for n in re.findall(r"(?m)^\d+\.\s*(?:\[[$!+]\]\s*)?(.+)$", text.partition("\n---")[2])]
    return f'<figure class="figure">{head}<ol>{"".join(rows)}</ol></figure>'


def code(lang, info, text):
    if lang in ("arch", "screen"):
        return picture(lang, text)
    if lang == "mermaid":       # the words in the boxes, without the arrows
        words = list(dict.fromkeys(w for w in re.findall(r'"([^"]+)"', re.sub(r"<br\s*/?>", " ", text)) if w.strip()))
        return f'<figure class="figure"><ul>{"".join(f"<li>{html.escape(w)}</li>" for w in words)}</ul></figure>' if words else ""
    if lang == "quiz":
        parts = re.findall(r"(?ms)^Q:\s*(.*?)\nA:\s*(.*?)(?=\nQ:|\Z)", text)
        return '<div class="quiz"><p>Check yourself</p>' + "".join(
            f"<details><summary>{inline(q)}</summary><p>{inline(a)}</p></details>" for q, a in parts) + "</div>"
    name = re.search(r"\bfile=(\S+)", info)
    top = f'<div class="code-top"><span class="filename">{html.escape(name[1])}</span></div>' if name else ""
    return f'<div class="code-block">{top}<pre><code>{html.escape(text, quote=False)}</code></pre></div>'


def table(rows):
    cells = [[c.strip().replace("\0", "|") for c in r.strip().replace("\\|", "\0").strip("|").split("|")] for r in rows]
    head, body = cells[0], cells[2:]
    top = f"<thead><tr>{''.join(f'<th>{inline(c)}</th>' for c in head)}</tr></thead>" if any(head) else ""
    return ('<div class="table-scroll"><table>' + top + "<tbody>" +
            "".join(f"<tr>{''.join(f'<td>{inline(c)}</td>' for c in row)}</tr>" for row in body) + "</tbody></table></div>")


def items(lines, slug):
    """A list. An item can have more paragraphs, code, or another list inside."""
    kind = "ol" if ITEM.match(lines[0])[2][0].isdigit() else "ul"
    first, result, now, width = lines[0], [], None, 0
    base = len(ITEM.match(first)[1])
    for row in lines:
        start = ITEM.match(row)
        if start and len(start[1]) <= base + 1:
            now, width = [start[3]], len(row) - len(start[3])
            result.append(now)
        else:
            now.append(row[min(width, len(row) - len(row.lstrip())):])
    out = []
    for part in result:
        part[0] = re.sub(r"^\[([ x])\]\s*", "", part[0])
        inner = blocks(part, slug)
        out.append(f"<li>{inner[3:-4] if inner.count('<p>') == 1 and inner.startswith('<p>') and inner.endswith('</p>') else inner}</li>")
    begin = f' start="{ITEM.match(first)[2][:-1]}"' if kind == "ol" and ITEM.match(first)[2] != "1." else ""
    return f"<{kind}{begin}>{''.join(out)}</{kind}>"


def blocks(lines, slug):
    out, i, used = [], 0, {}
    while i < len(lines):
        row = lines[i]
        fence, head = FENCE.match(row), re.match(r"^(#{1,4})\s+(.*)$", row)
        if not row.strip():
            i += 1
        elif fence:
            end = next(n for n in range(i + 1, len(lines)) if re.match(r"^```\s*$", lines[n]))
            out.append(code(fence[1], fence[2], "\n".join(lines[i + 1:end])))
            i = end + 1
        elif head:
            size, name = len(head[1]), slug(head[2])
            used[name] = used.get(name, 0) + 1
            mark = "" if size == 1 else f' id="{name if used[name] == 1 else f"{name}-{used[name]}"}"'
            out.append(f"<h{size}{mark}>{inline(head[2])}</h{size}>")
            i += 1
        elif row.startswith(">"):
            end = i
            while end < len(lines) and lines[end].startswith(">"):
                end += 1
            inside = [re.sub(r"^> ?", "", r) for r in lines[i:end]]
            kind = re.match(r"^\[!(\w+)\]\s*(.*)$", inside[0])
            if kind:
                name, style = CALLOUTS[kind[1]]
                text = blocks(inside[1:], slug)
                out.append(f'<div class="callout {style}"><p class="callout-title"><span>{inline(kind[2] or name)}</span></p>'
                           f"{answers(text) if kind[1] == 'exercise' else text}</div>")
            else:
                out.append(f"<blockquote>{blocks(inside, slug)}</blockquote>")
            i = end
        elif row.startswith("|") and i + 1 < len(lines) and re.fullmatch(r"[|\s:-]+", lines[i + 1]):
            end = i
            while end < len(lines) and lines[end].startswith("|"):
                end += 1
            out.append(table(lines[i:end]))
            i = end
        elif re.fullmatch(r"-{3,}", row.strip()):
            out.append("<hr>")
            i += 1
        elif ITEM.match(row):
            end, ordered, inside_code = i, ITEM.match(row)[2][0].isdigit(), False
            while end < len(lines):
                now, after = lines[end], next((x for x in lines[end + 1:] if x.strip()), "")
                if now.strip().startswith("```"):
                    inside_code = not inside_code
                item = ITEM.match(now)
                if not inside_code and end > i:
                    if not now.strip() and not (after.startswith("  ") or ITEM.match(after)):
                        break
                    if now.strip() and not now.startswith("  ") and not item and not lines[end - 1].strip():
                        break
                    if item and not item[1] and item[2][0].isdigit() != ordered:
                        break
                    if re.match(r"^(#|>|\||```)", now):
                        break
                end += 1
            out.append(items(lines[i:end], slug))
            i = end
        else:
            end = i + 1
            while end < len(lines) and lines[end].strip() and not re.match(r"^(#{1,4}\s|>|\||```)", lines[end]) and not ITEM.match(lines[end]):
                end += 1
            out.append(f"<p>{inline(' '.join(r.strip() for r in lines[i:end]))}</p>")
            i = end
    return "".join(out)


def shell(page, root):
    """The frame of index.html (header, sidebar, scripts) with paths that work two folders deeper."""
    page = re.sub(r'((?:href|src)=")(assets/|#/)', rf"\g<1>{root}\g<2>", page)
    return page


def ld(data):
    return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False).replace("</", "<\\/") + "</script>"


def put(page, name, text):
    """Replace what is between <!-- name --> and <!-- /name -->."""
    done, count = re.subn(rf"(<!-- {name} -->).*?(<!-- /{name} -->)", lambda m: m[1] + text + m[2], page, flags=re.S)
    if count != 1:
        raise SystemExit(f"index.html: the marks <!-- {name} --> and <!-- /{name} --> are missing")
    return done


def address_tags(site, address):
    """The address of a page, and the preview picture for shared links. Both need the full address of the book."""
    if not site:
        return ""
    return (f'<link rel="canonical" href="{address}" /><meta property="og:url" content="{address}" />'
            f'<meta property="og:image" content="{site}{COVER}" /><meta property="og:image:width" content="1200" />'
            f'<meta property="og:image:height" content="630" /><meta property="og:image:alt" content="{BOOK}: from code to a running app" />'
            '<meta name="twitter:card" content="summary_large_image" />')


def write(path, text):
    if not path.exists() or path.read_text(encoding="utf-8") != text:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")


def write_pages(root, toc, slug, problems):
    site = toc.get("site", "")
    if site and not re.fullmatch(r"https://[\w.-]+(/[\w./-]*)?/", site):
        problems.append("toc.json: 'site' must look like https://name.github.io/book/ with a / at the end")
        site = ""
    if not (root / COVER).exists():
        problems.append(f"{COVER}: the preview picture for shared links is missing")
    chapters = [(part["title"], c) for part in toc["parts"] for c in part["chapters"]]
    by_id = {c["id"]: c for _, c in chapters}

    # 1. The start page: a plain list of all chapters
    home = (root / "index.html").read_text(encoding="utf-8")
    count = len(chapters)
    home = put(home, "chapters", f"<h1>{BOOK}</h1><p>A free book in very simple words: DevOps, Linux, Docker, Kubernetes, CI/CD, Terraform, "
               f"AWS, Azure, Google Cloud, security and cost. It has {count} chapters, from zero to a DevOps or cloud job.</p>" + "".join(
        f"<h2>{html.escape(part['title'])}</h2><ol>" + "".join(
            f'<li><a href="ch/{c["id"]}/">{html.escape(c["title"])}</a>: {html.escape(c["summary"])}</li>' for c in part["chapters"])
        + "</ol>" for part in toc["parts"]))
    home = put(home, "address", address_tags(site, site))
    write(root / "index.html", home)

    # 2. One page for each chapter
    frame = shell(home, "../../")
    for number, (part, chapter) in enumerate(chapters):
        file = root / "content" / chapter["file"]
        if not file.exists():
            continue
        title, summary, address = html.escape(chapter["title"]), html.escape(chapter["summary"]), f"{site}ch/{chapter['id']}/"
        before = chapters[number - 1][1] if number else None
        after = chapters[number + 1][1] if number + 1 < len(chapters) else None
        body = blocks(file.read_text(encoding="utf-8").split("\n"), slug)
        if chapter.get("more"):
            body += "<h2>Read more about this</h2><ul>" + "".join(
                f'<li><a href="../{i}/">{html.escape(by_id[i]["title"])}</a>: {html.escape(by_id[i]["summary"])}</li>'
                for i in chapter["more"] if i in by_id) + "</ul>"
        body += '<nav class="chapter-nav" aria-label="Previous and next chapter">' + "".join(
            f'<a class="{name}" href="../{c["id"]}/"><div class="dir">{word}</div><div class="title">{html.escape(c["title"])}</div></a>'
            for c, name, word in ((before, "prev", "Previous"), (after, "next", "Next")) if c) + "</nav>"
        about = {"@context": "https://schema.org", "@type": "TechArticle", "headline": chapter["title"], "description": chapter["summary"],
                 "inLanguage": "en", "isAccessibleForFree": True, "license": "https://creativecommons.org/licenses/by-sa/4.0/", "articleSection": part, "author": {"@type": "Person", "name": "Rahul Saharan"},
                 "isPartOf": {"@type": "Book", "name": BOOK}}
        if site:
            about["url"], about["image"] = address, site + COVER
        page = put(frame, "chapters", body)
        page = put(page, "address", address_tags(site, address))
        page = put(page, "about", ld(about))
        page = re.sub(r"<title>.*?</title>", lambda _: f"<title>{title} - {BOOK}</title>", page, count=1)
        page = re.sub(r'(<meta name="description" content=")[^"]*', lambda m: m[1] + summary, page, count=1)
        page = re.sub(r'\s*<meta name="keywords"[^>]*>', "", page, count=1)
        page = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m[1] + title, page, count=1)
        page = re.sub(r'(<meta property="og:description" content=")[^"]*', lambda m: m[1] + summary, page, count=1)
        page = page.replace('<meta property="og:type" content="website" />', '<meta property="og:type" content="article" />', 1)
        write(root / "ch" / chapter["id"] / "index.html", page)

    # 3. Pages of chapters that do not exist any more
    for folder in (root / "ch").iterdir():
        if folder.name not in by_id and [f.name for f in folder.iterdir()] == ["index.html"]:
            (folder / "index.html").unlink()
            folder.rmdir()

    # 4. The list of all addresses for search engines. It needs the full address of the book.
    if site:
        write(root / "sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(
            f"  <url><loc>{a}</loc></url>\n" for a in [site] + [f"{site}ch/{c['id']}/" for _, c in chapters]) + "</urlset>\n")
        if site.count("/") == 3:        # robots.txt works only at the top of a domain
            write(root / "robots.txt", f"User-agent: *\nAllow: /\n\nSitemap: {site}sitemap.xml\n")
