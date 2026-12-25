#!/usr/bin/env python3
"""Run this after you change a chapter:   python3 scripts/build.py

It does four things (no extra packages needed):
  1. Copies the title of each chapter, and its reading time, into toc.json
  2. Creates data/search-index.json, so that the search finds your new text
  3. Checks the book: missing files, broken links, broken JSON and Python examples,
     and the pictures: unknown icons, lines to nowhere, numbers without an explanation
  4. Writes one real page for each chapter, ch/<id>/index.html (see pages.py)
"""
import ast
import json
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True       # no __pycache__ folder in the book
from pages import write_pages  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
TOOLS = {"cost", "cidr", "iam"}
WORDS_PER_MINUTE = 180          # slow and careful reading

problems = []


def slug(text):
    """Must give the same result as slugify() in assets/js/markdown.js."""
    text = re.sub(r"[^\w\s-]", "", plain(text).lower())
    return re.sub(r"-+", "-", re.sub(r"\s+", "-", text.strip())).strip("-")


def plain(text):
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)      # links
    text = re.sub(r"[*`]|<[^>]+>", "", text)
    return text


def split_blocks(lines):
    """Yield (line number, language, info, text) for code, and language None for normal text."""
    text, code, start, lang, info, quote = [], None, 0, None, "", ""
    for number, line in enumerate(lines, 1):
        fence = re.match(r"^(>\s?)?```(\S*)\s*(.*)$", line)
        if code is None and fence:
            if text:
                yield 0, None, "", "\n".join(text)
                text = []
            quote, lang, info, code, start = fence[1] or "", fence[2], fence[3], [], number
        elif code is not None and re.match(r"^(>\s?)?```\s*$", line):
            yield start, lang, info, "\n".join(code)
            code = None
        elif code is not None:
            code.append(line[len(quote):] if quote else line)
        else:
            text.append(line)
    if code is not None:
        problems.append(f"code block from line {start} is never closed")
    if text:
        yield 0, None, "", "\n".join(text)


def check_code(name, line, lang, text):
    try:
        if lang == "json":
            json.loads(text if text.lstrip()[:1] in "{[" else "{" + text + "}")
        elif lang == "python":
            ast.parse(text)
    except (ValueError, SyntaxError) as error:
        problems.append(f"{name}:{line}: {lang} example is broken: {error}")


def icon_names():
    glyphs = re.search(r"var G = \{(.*?)\n  \};", (ROOT / "assets/js/visuals.js").read_text(encoding="utf-8"), re.S)[1]
    sprite = (ROOT / "assets/img/aws-icons.svg").read_text(encoding="utf-8")
    return set(re.findall(r"(?m)^    (\w+):", glyphs)) | set(re.findall(r'<symbol id="(\w+)"', sprite))


def check_arch(where, text, icons):
    """Check one ```arch diagram and return the text that a reader can see in it."""
    nodes, places, seen, size, edges, steps = {}, {}, [], (6, 3), [], []
    for row in (r.strip() for r in text.split("\n")):
        if not row or row.startswith("#"):
            continue
        node = re.match(r'^node:\s*([\w-]+)\s+"([^"]*)"\s+([\d.]+),([\d.]+)\s+(\w+)(?::(\w+))?$', row)
        if node:
            x, y = float(node[3]), float(node[4])
            if node[1] in nodes:
                problems.append(f"{where}: two nodes with the name '{node[1]}'")
            if node[5] not in icons:
                problems.append(f"{where}: unknown icon '{node[5]}'")
            if x > size[0] - 1 or y > size[1] - 0.9:
                problems.append(f"{where}: node '{node[1]}' is outside the picture")
            for other, (ox, oy) in places.items():
                if abs(ox - x) < 0.85 and abs(oy - y) < 0.85:
                    problems.append(f"{where}: nodes '{other}' and '{node[1]}' overlap")
            nodes[node[1]], places[node[1]] = node[2], (x, y)
            seen.append(node[2].replace("|", " "))
        elif row.startswith("size:"):
            size = tuple(float(v) for v in re.findall(r"[\d.]+", row))
            if size[0] > 6.6:
                problems.append(f"{where}: {size[0]} cells is too wide, the text becomes small")
        elif row.startswith("title:"):
            seen.append(row[6:].strip())
        elif row.startswith("edge:") or row.startswith("step:"):
            ends = re.match(r"^\w+:\s*([\w-]+)(?:\s*>\s*([\w-]+))?", row)
            for end in filter(None, ends.groups() if ends else ["?"]):
                if end not in nodes:
                    problems.append(f"{where}: '{end}' is not a node: {row}")
            if row.startswith("step:"):
                seen.append(plain(row.split("|", 1)[-1]).strip())
                steps.append((ends and ends[1], ends and ends[2]))
            elif ends and ends[1] in places and ends[2] in places:
                edges.append((ends[1], ends[2], re.findall(r"\b[lrtb]{2}\b", re.sub(r'"[^"]*"', "", row[ends.end():]))))
        elif not re.match(r'^group:\s*"[^"]*"\s+[\d.]+,[\d.]+\s+[\d.]+x[\d.]+\s+(cloud|region|vpc|az|public|private|asg|sg|account|soft|azure|k8s)$', row):
            problems.append(f"{where}: cannot read this line: {row}")
    for a, b in steps:
        if b and not any({a, b} == {c, d} for c, d, _ in edges):
            problems.append(f"{where}: the step '{a} > {b}' has no line")
    for a, b, sides in edges:
        check_line(where, a, b, sides[0] if sides else "", places)
    return ". ".join(seen)


def check_line(where, a, b, sides, places):
    """Does the line leave on the right side, and does it miss all other icons? Same rules as in visuals.js."""
    at = {n: (x * 116 + 58, y * 118 + 40) for n, (x, y) in places.items()}
    (ax, ay), (bx, by) = at[a], at[b]
    dx, dy = bx - ax, by - ay
    if sides:
        away = {"r": dx > 0, "l": dx < 0, "b": dy > 0, "t": dy < 0}
        into = {"l": dx > 0, "r": dx < 0, "t": dy > 0, "b": dy < 0}
        if sides[0] != sides[1] and not (away[sides[0]] and into[sides[1]]):
            problems.append(f"{where}: the line '{a} > {b}' uses the wrong side ({sides})")
    elif abs(dy) < 14 or (abs(dx) >= 14 and abs(dx) > 116 * 0.7):
        sides = "rl" if dx > 0 else "lr"
    else:
        sides = "bt" if dy > 0 else "tb"
    port = lambda x, y, s: {"l": (x - 31, y), "r": (x + 31, y), "t": (x, y - 31), "b": (x, y + 65)}[s]
    p, q = port(ax, ay, sides[0]), port(bx, by, sides[1])
    if sides[0] in "lr" and sides[1] in "lr":
        mid = (p[0] + q[0]) / 2
        points = [p, (mid, p[1]), (mid, q[1]), q]
    elif sides[0] in "tb" and sides[1] in "tb":
        mid = (p[1] + q[1]) / 2
        points = [p, (p[0], mid), (q[0], mid), q]
    else:
        points = [p, (q[0], p[1]) if sides[0] in "lr" else (p[0], q[1]), q]
    for name, (x, y) in at.items():
        if name in (a, b):
            continue
        for (x1, y1), (x2, y2) in zip(points, points[1:]):
            if min(x1, x2) < x + 24 and max(x1, x2) > x - 24 and min(y1, y2) < y + 24 and max(y1, y2) > y - 24:
                problems.append(f"{where}: the line '{a} > {b}' runs through '{name}'")
                break


def check_screen(where, text):
    """Check one ```screen drawing and return its explanations."""
    drawing, _, notes = text.partition("\n---")
    pins, legend = set(re.findall(r"\{(\d+)\}", drawing)), re.findall(r"(?m)^(\d+)\.\s*(?:\[[$!+]\]\s*)?(.*)$", notes)
    numbers = [n for n, _ in legend]
    if pins != set(numbers):
        problems.append(f"{where}: buttons {sorted(pins, key=int)} but explanations {numbers}")
    if numbers != [str(i + 1) for i in range(len(numbers))]:
        problems.append(f"{where}: the explanations are not numbered 1, 2, 3")
    known = "cloud path region menu title panel side end h p bar buttons input select area info radio check toggle tiles tabs table row alert bars"
    for row in filter(None, (r.strip() for r in drawing.split("\n"))):
        if ":" not in row or row.split(":")[0] not in known.split():
            problems.append(f"{where}: unknown screen line: {row}")
        if "||" in row and not row.startswith("bar:") or "*on " in row or re.search(r"\((?!ok\)|bad\)|wait\)|off\))(warn|info|good|error)\)", row):
            problems.append(f"{where}: this will show strange text: {row}")
    path = re.search(r"(?m)^path:\s*(.*)$", drawing)
    return " ".join([path[1].replace(">", " ") if path else ""] + [plain(t) for _, t in legend])


def main():
    icons = icon_names()
    toc_file = ROOT / "toc.json"
    toc = json.loads(toc_file.read_text(encoding="utf-8"))
    chapters = [(part["title"], c) for part in toc["parts"] for c in part["chapters"]]
    ids = [c["id"] for _, c in chapters]
    headings, links, index, words_total = {}, [], [], 0
    pictures = {"arch": 0, "screen": 0}

    for double in {i for i in ids if ids.count(i) > 1}:
        problems.append(f"toc.json: id '{double}' is used twice")
    for extra in {f.stem for f in CONTENT.glob("*.md")} - set(ids):
        problems.append(f"content/{extra}.md is not in toc.json")

    for _, chapter in chapters:
        for other in chapter.get("more", []):
            if other not in ids or other == chapter["id"]:
                problems.append(f"toc.json: 'more' of {chapter['id']} has a wrong id '{other}'")

    for part, chapter in chapters:
        path = CONTENT / chapter["file"]
        if not path.exists():
            problems.append(f"{chapter['file']} is missing")
            continue
        raw = path.read_text(encoding="utf-8")
        name = path.name
        if not raw.startswith("# "):
            problems.append(f"{name}: the first line must be '# Title'")

        chapter["title"] = raw.split("\n", 1)[0].lstrip("# ").strip()   # the chapter file decides
        route, title, body = f"#/ch/{chapter['id']}", chapter["title"], []
        found = headings.setdefault(chapter["id"], set())
        picture_words = 0

        def save():
            text = re.sub(r"\s+", " ", " ".join(body)).strip()
            if text:
                index.append({"t": title, "c": chapter["title"], "r": route, "x": text})

        for line, lang, info, text in split_blocks(raw.split("\n")):
            if lang is not None:
                check_code(name, line, lang, text)
                if lang == "quiz":
                    body.append(re.sub(r"(?m)^[QA]:\s*", "", text))
                elif lang in ("arch", "screen"):
                    where = f"{name}:{line}"
                    seen = check_arch(where, text, icons) if lang == "arch" else check_screen(where, text)
                    body.append(seen)
                    picture_words += len(seen.split())
                    pictures[lang] += 1
                elif lang != "mermaid":
                    body.append(text)
                continue
            for row in text.split("\n"):
                links += [(name, target) for target in re.findall(r"\]\((#/[^)\s]*)\)", row)]
                head = re.match(r"^(#{1,4})\s+(.*)$", row)
                if head:
                    if len(head[1]) == 2:
                        save()
                        title, body = plain(head[2]), []
                        route = f"#/ch/{chapter['id']}#{slug(head[2])}"
                    else:
                        body.append(plain(head[2]))
                    found.add(slug(head[2]))
                else:
                    clean = re.sub(r"^\s*(>\s?)*(\[!\w+\])?\s*([-*]|\d+\.)?\s*(\[[ x]\])?", "", row)
                    if not re.fullmatch(r"[\s|:-]*", clean):
                        body.append(plain(clean.replace("|", " ")))
        save()
        words = picture_words + len(re.sub(r"```(mermaid|arch|screen)\b.*?```", "", raw, flags=re.S).split())
        words_total += words
        chapter["time"] = f"{max(2, round(words / WORDS_PER_MINUTE))} min"

    for name, target in links:
        match = re.fullmatch(r"#/(?:ch/([\w-]+)(?:#(.+))?|tools/(\w+)|progress|)", target)
        if not match or (match[1] and match[1] not in ids) or (match[3] and match[3] not in TOOLS):
            problems.append(f"{name}: broken link {target}")
        elif match[2] and match[2] not in headings.get(match[1], ()):
            problems.append(f"{name}: no such heading {target}")

    if not problems:
        write_pages(ROOT, toc, slug, problems)
    toc_file.write_text(json.dumps(toc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (ROOT / "data" / "search-index.json").write_text(
        json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(f"{len(chapters)} chapters, {words_total:,} words, {len(index)} search entries, {len(links)} links, "
          f"{pictures['arch']} architecture diagrams, {pictures['screen']} console drawings")
    for problem in problems:
        print("PROBLEM:", problem)
    print("Everything is fine." if not problems else f"{len(problems)} problem(s) to fix.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
