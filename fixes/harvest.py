"""Every bug a repository fixed, from its history, in its docs/bug-fixes.md.

The owner, 2026-12-03: "i need all my repos/apps bug fixes to be somewhere and how i
fixed them, like the cause and everything as a part of my changelogs". The fleet's
commits already say what broke, why and how it was fixed; this gathers the ones that
fix something, newest first, in the words of the commit, with its hash and date.

    .venv\\Scripts\\python fixes\\harvest.py [--redact <names.json>] [--out <path>]
        [--with "<Product>=<repo folder>" ...] <repo folder> [<repo folder> ...]

`--with` gathers another repository's fixes into the same file, each marked with
that product's name: a product's stock plugins whose past lives in their own
(private) histories (the owner, 2026-12-04: MIDI Master and Takelight become
Freally Wavelyne's stock plugins, and Wavelyne's page carries their bug fixes).

The same history always writes the same file, so it is run again after each fix (or
at each closeout); a fix is told by its subject (fix, bug, crash, panic, regression,
"owner's bug", "Gemini's review", a red test) or by a `Bug-fix:` line in its message.
"""

import json
import os
import re
import subprocess
import sys

STORY = 1200  # the most of a commit's message an entry keeps, cut at a paragraph

FIX = re.compile(
    r"\bfix(e[sd])?\b|\bfixing\b|\bbugs?\b|\bcrash(es|ed)?\b|\bpanic(s|ked)?\b|\bregression\b"
    r"|owner['’]s bug|Gemini['’]s review|\bred\)|\bred (test|gate|spec)s?\b"
    r"|\b(was|went|stayed) red\b|\bbroke(n)?\b|\bno longer (crash|hang|fail|lose|drop)"
    r"|\bnever (crash|hang|lose|drop)",
    re.I,
)
# Bookkeeping that mentions fixes without being one.
NOT_A_FIX = re.compile(
    r"^(roadmap|docs?|handoff|live-to-do|merge|publish|site kit|format|lockfile|release|version"
    r"|changelog|legal|readme|revert|record|bug fixes)\b",
    re.I,
)
TRAILER = re.compile(r"^(Co-Authored-By|Signed-off-by|Bug-fix):", re.I)
BUG_FIX = re.compile(r"^Bug-fix:", re.I | re.M)


TAKEN_OUT = "[a name taken out]"
WORD = re.compile(r"\w+")


def load_names(path):
    """The former roster's names, from the private list (never in a repository): no real
    or stage name in any doc (the owner, 2026-12-01). One pattern: the names of two words
    or more with a capital, as written; and the ids (`two-words`) only as code, between
    backticks. Lowercase aliases and ids in prose are everyday words ("too short", "no
    limit", a "too-short FFT length"), and are left alone."""
    with open(path, encoding="utf-8") as handle:
        models = json.load(handle)["models"]
    shown, ids = set(), set()
    for model in models:
        for name in [model.get("old_name"), *(model.get("aliases") or [])]:
            if isinstance(name, str) and len(WORD.findall(name)) >= 2 and any(c.isupper() for c in name):
                shown.add(r"[\s\-_]+".join(re.escape(t) for t in WORD.findall(name)))
        old_id = model.get("old_id")
        if isinstance(old_id, str) and re.fullmatch(r"\w+([-_]\w+)+", old_id):
            ids.add(re.escape(old_id))
    alternatives = []
    if shown:
        alternatives.append(r"(?<![\w-])(?:" + "|".join(sorted(shown, key=len, reverse=True)) + r")(?![\w-])")
    if ids:
        alternatives.append(r"(?<=`)(?:" + "|".join(sorted(ids, key=len, reverse=True)) + r")(?=`)")
    return re.compile("|".join(alternatives)) if alternatives else None


def redact(text, names):
    return names.sub(TAKEN_OUT, text) if names else text


def is_fix(subject, body):
    """True when a commit fixes a bug."""
    if BUG_FIX.search(body or ""):
        return True
    return not NOT_A_FIX.search(subject) and bool(FIX.search(subject))


def clean_subject(subject):
    return re.sub(r"\s*\[skip ci\]\s*", " ", subject).strip()


def story(body):
    """A commit's message without its trailers, cut at a paragraph after STORY characters."""
    lines = [line for line in (body or "").replace("\r\n", "\n").split("\n") if not TRAILER.match(line)]
    paragraphs = [p.strip("\n") for p in re.split(r"\n\s*\n", "\n".join(lines)) if p.strip()]
    kept, size = [], 0
    for paragraph in paragraphs:
        if kept and size + len(paragraph) > STORY:
            return kept, True
        if not kept and len(paragraph) > STORY:
            cut = paragraph[:STORY].rsplit(" ", 1)[0]
            return [cut + " …"], True
        kept.append(paragraph)
        size += len(paragraph)
    return kept, False


def entry(short, date, subject, body, product=None):
    """One fix: its subject as the heading, its hash and date, and its story. A fix
    from another product's history (`product`) says so, in its heading and its hash."""
    paragraphs, cut = story(body)
    if product:
        parts = [f"### {product}: {clean_subject(subject)}", f"`{short}` in {product}'s history, {date}"]
    else:
        parts = [f"### {clean_subject(subject)}", f"`{short}`, {date}"]
    parts += paragraphs
    if cut:
        where = f" in {product}'s history" if product else ""
        parts.append(f"(the rest: `git show {short}`{where})")
    return "\n\n".join(parts) + "\n"


def commits(repo, ref="HEAD"):
    out = subprocess.run(
        ["git", "log", "--no-merges", "--date=short", "--format=%h%x1f%ad%x1f%s%x1f%b%x1e", ref],
        cwd=repo,
        capture_output=True,
        check=True,
    ).stdout.decode("utf-8", "replace")
    for record in out.split("\x1e"):
        record = record.strip("\n")
        if not record:
            continue
        short, date, subject, body = (record.split("\x1f") + ["", "", "", ""])[:4]
        yield short, date, subject, body


def listed(names):
    """`a`, `a and b`, `a, b and c`."""
    names = list(names)
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + " and " + names[-1]


def render(name, fixes, carried=()):
    head = [
        f"# Bug fixes: {name}",
        "",
        f"Every bug fixed in {name}, newest first: what broke, why, and how it was fixed, in the",
        "words of the commit that fixed it, with its hash and date. Part of the changelog.",
        "",
        "Gathered from the history by Freally Bugs' `fixes/harvest.py` (the owner, 2026-12-03:",
        "*\"i need all my repos/apps bug fixes to be somewhere and how i fixed them, like the",
        "cause and everything as a part of my changelogs\"*). It is run again after each fix;",
        "a fix's commit says what broke, why, and how it was fixed.",
        "",
    ]
    if carried:
        head += [
            f"With the fixes of {listed(carried)}, part of {name}: each is marked with its",
            "name, from its own history.",
            "",
        ]
    if not fixes:
        return "\n".join(head + ["No bug fix in the history yet.", ""])
    head += [f"{len(fixes)} fixes, the newest on {fixes[0][1]}.", ""]
    body, month = [], None
    for short, date, subject, text, *product in fixes:
        if date[:7] != month:
            month = date[:7]
            body.append(f"## {month}\n")
        body.append(entry(short, date, subject, text, *product))
    return "\n".join(head) + "\n" + "\n".join(body)


def harvest(repo, ref="HEAD", names=None, out=os.path.join("docs", "bug-fixes.md"), extra=()):
    """Writes <repo>/<out> (docs/bug-fixes.md; Flipcopy's docs/ is its site's own repository)
    from the history at `ref`, any former roster name taken out (`names`, from
    load_names); returns its path and the count. `extra`: (product, repo folder) pairs
    whose fixes join the list, marked with the product's name, newest first with the
    rest (a stable sort by date: each history keeps its own order within a day)."""
    repo = os.path.abspath(repo)
    fixes = [(*c, None) for c in commits(repo, ref) if is_fix(c[2], c[3])]
    for product, folder in extra:
        fixes += [(*c, product) for c in commits(os.path.abspath(folder)) if is_fix(c[2], c[3])]
    fixes.sort(key=lambda fix: fix[1], reverse=True)
    path = os.path.join(repo, out)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as handle:
        text = render(os.path.basename(repo), fixes, [product for product, _ in extra])
        handle.write(redact(text, names))
    return path, len(fixes)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    args = sys.argv[1:]
    names, out, extra = None, os.path.join("docs", "bug-fixes.md"), []
    while args[:1] in (["--redact"], ["--out"], ["--with"]):
        if args[0] == "--redact":
            names = load_names(args[1])
        elif args[0] == "--out":
            out = args[1]
        else:
            product, sep, folder = args[1].partition("=")
            if not sep or not product or not folder:
                sys.exit(f'--with takes "<Product>=<repo folder>", not {args[1]!r}')
            extra.append((product, folder))
        args = args[2:]
    if not args or any(a.startswith("-") for a in args):
        sys.exit(__doc__)
    for folder in args:
        written, count = harvest(folder, names=names, out=out, extra=extra)
        print(f"{count:5} fixes  {written}")
