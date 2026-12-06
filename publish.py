"""Publishes the four Freally docs sites to the public site repository.

    .venv\\Scripts\\python publish.py            build, commit and push if anything changed
    .venv\\Scripts\\python publish.py --dry      build only, and say what would change

The products are private (owner, 2026-09-30); their docs sites are public
(owner, 2026-10-01) through ONE public repository,
`MikesRuthless12/mikesruthless12.github.io`, served by GitHub Pages:

    /                          the main site, from MikesRuthless12/freally-home
    /freally-<product>/        each product's site, from its own repository
    /freally-<product>/report/ the bug-report page for that product
    /report-kit/               the report page's script, styles and 18 languages

⛔ Each site is taken from what its repository has PUSHED (`git archive` of the
ref below), never from a working tree, so nothing uncommitted is ever public.
MIDI Master's internal runbooks stay out, and so does every planning doc
(`private()`): since 2026-11-30 they are in the repositories too.
"""

import fnmatch
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile

HERE = os.path.dirname(os.path.abspath(__file__))
WORKSPACE = os.path.dirname(HERE)
KIT = os.path.join(HERE, "site-kit")
PAGES = os.path.join(os.path.expanduser("~"), ".freally-bugs", "pages")
PUBLIC_REPO = "MikesRuthless12/mikesruthless12.github.io"
PUBLIC = f"https://github.com/{PUBLIC_REPO}.git"
DOMAIN = "freallyproducts.com"

# The main site at the domain root (owner, 2026-10-02): its own private
# repository, published from what it has pushed like every product's site.
HOME = {
    "name": "Freally Products",
    "repo": os.path.join(WORKSPACE, "Freally Home"),
    "branch": "main",
    "path": "",
    "exclude": ("README.md", ".gitignore", ".gitattributes"),
}

# ⛔ RETIRED: products whose site is gone from freallyproducts.com. The owner,
# 2026-12-05: of Flipcopy, "just delete the site from freallyproducts.com" ("the
# flipcopy repo can remain private forever"); then of the whole site, "not all
# 10 ... "Freally OS", "Freally Teleprompt", "Freally Sourcerer", "Freally File
# Manager", "Freally Capture" and "Freally Wavelyne" and that is it". The five
# below are no longer published (each was a SITES entry built from its own
# repository: Flipcopy's `docs` repo, MIDI Master's `docs` on
# v1/expansions-and-mp3, Unloop's and Takelight's `docs`, Handscore's
# `docs/site`), and until the site kit's FAMILY drops them, `drop_retired()`
# takes their entries out of every page's family strip and footer. A page that
# still links to one of their folders refuses the publish.
RETIRED = {
    "midi-master": "Freally MIDI Master",
    "flipcopy": "Freally Flipcopy",
    "unloop": "Freally Unloop",
    "handscore": "Freally Handscore",
    "takelight": "Freally Takelight",
}

SITES = {
    # 2026-10-30 (owner: "update the docs site with Wavelyne's new changelog";
    # "update this on the Home site for Wavelyne"): off the shelved
    # rc/1.0.0 and onto the merge's newest pushed branch: Phase M5's
    # (lessons), whose first commit marks v0.6.0 and v0.6.5 done (owner,
    # 2026-11-04), and whose close (Phases M5 and M6, one closeout) was the
    # rung v0.12.0. Since 2026-11-10 (owner: "yes publish it"): Phases M7 to
    # M10's branch, closed as the rung v0.16.0 (c8db7456). Since 2026-11-12
    # (owner, TASK-600 (h): "publish it when green"): Phase M11's branch,
    # closed as the rung v0.17.0 (e67a7e84): the changelog through 0.17.0 and
    # the ladder to v0.24.0, in 18 languages. Each later rung moves this to
    # its own branch.
    "wavelyne": {
        "name": "Freally Wavelyne",
        "repo": os.path.join(WORKSPACE, "Freally Wavelyne"),
        # 2026-12-01 (owner: "update Wavelyne's new name everywhere including the
        # freallyproducts.com site and it's docs site"): the renamed repository's
        # newest integrated branch, whose site is current in 18 languages.
        # 2026-12-04 (Wavelyne's session): `merge/m12-eq-dynamics`, the one line once
        # the integration line is merged into it (the AGPL footer, the current kit).
        "branch": "merge/m12-eq-dynamics",
        "path": "docs",
        # what its check-docs-site.mjs publishes on purpose: the licence proofs, the crash page
        "markdown": ("legal/*.md", "runbooks/crash.md"),
        "exclude": ("legal/collaboration.md",),  # internal (owner, 2026-10-12)
    },
    # The four newer apps move here from HOLDING as their sites are rebuilt in
    # Flipcopy's design (owner, 2026-10-02).
    "teleprompt": {
        "name": "Freally Teleprompt",
        "repo": os.path.join(WORKSPACE, "Freally Teleprompt"),
        "branch": "main",
        "path": "docs",
        "exclude": (),
        # public since 2026-11-30: its reports go to its own issues
        "issues": "MikesRuthless12/freally-teleprompt",
    },
    # ⚠ Each excludes what sits in its docs/ but isn't the site: internal notes
    # and the raw Markdown its pages are generated from.
    "sourcerer": {
        "name": "Freally Sourcerer",
        "repo": os.path.join(WORKSPACE, "Freally Sourcerer"),
        "branch": "main",
        "path": "docs",
        "exclude": ("CHANGELOG.md", "EVERYTHING_MIGRATION_GUIDE.md", "MENU_REFERENCE.md"),
        # public since 2026-12-06 (a fresh repository; the old one is the private
        # freally-sourcerer-archive): its reports go to its own issues
        "issues": "MikesRuthless12/freally-sourcerer",
    },
    "file-manager": {
        "name": "Freally File Manager",
        "repo": os.path.join(WORKSPACE, "Freally File Manager"),
        "branch": "main",
        "path": "docs",
        # keeps mobile/ (the companion's web app) and spec/ (the public format)
        "markdown": ("spec/*.md",),
        "exclude": ("MANUAL-UAC-TEST.md",),
        # public since 2026-12-06: its reports go to its own issues
        "issues": "MikesRuthless12/freally-file-manager",
    },
    "capture": {
        "name": "Freally Capture",
        "repo": os.path.join(WORKSPACE, "Freally Capture"),
        "branch": "main",
        "path": "docs",
        "exclude": ("local-security-tooling.md", "manual.md"),
        # public since 2026-12-04: its reports go to its own issues
        "issues": "MikesRuthless12/freally-capture",
    },
    # 2026-11-18 (owner, after Phases 0–3 closed at v0.4.0: "publish the docs
    # site"; asked, "Yes, edit and publish"). Its own private repository, as
    # Flipcopy's is; the OS's code is public, the site's repository holds only
    # the site.
    "os": {
        "name": "Freally OS",
        "repo": os.path.join(WORKSPACE, "Freally OS Site"),  # its own clone since the 2026-11-26 recovery; Freally OS/site is now an ignored leftover
        "branch": "main",
        "path": "",
        "exclude": (".gitignore", ".gitattributes"),
    },
}

# ⛔ Reports with no server (the owner, 2026-12-03): a report page fills in a GitHub
# issue and an email, and the person sends them. A public product's issues go to its
# own repository ("issues" in its entry, added the day it goes public); a private
# one's to the fleet's public inbox, since nobody else can file in a private repository.
ISSUES_DEFAULT = "MikesRuthless12/freally-bugs"

# What /report-kit/ holds: the report page's script, its composer, its styles, and
# the holding page's script (the cursor and the languages are added beside them).
# emailcheck.js is no longer loaded (the page has no email field since 2026-12-03),
# and stays published: nothing is taken down without the owner's word.
REPORT_KIT = ("report.js", "report-compose.js", "report.css", "holding.js", "emailcheck.js")


def report_page(template, product, spec):
    """A product's report page: its id, its name, and where its issues go."""
    name = spec["name"] if isinstance(spec, dict) else spec
    issues = spec.get("issues", ISSUES_DEFAULT) if isinstance(spec, dict) else ISSUES_DEFAULT
    return (
        template.replace("{{PRODUCT}}", product)
        .replace("{{PRODUCT_NAME}}", name)
        .replace("{{ISSUES}}", issues)
    )


# ⚠ Products whose docs site is not built yet (owner, 2026-10-01): a holding
# page — the product's name and "documentation is coming soon; there are no
# downloads yet" — in the visitor's language.
HOLDING = {
    # each moves to SITES when its site is published
}

# The 18 languages, English first, as the apps ship them.
LANGS = [
    ("en", "English"),
    ("ar", "العربية"),
    ("zh-CN", "简体中文"),
    ("nl", "Nederlands"),
    ("fr", "Français"),
    ("de", "Deutsch"),
    ("hi", "हिन्दी"),
    ("id", "Bahasa Indonesia"),
    ("it", "Italiano"),
    ("ja", "日本語"),
    ("ko", "한국어"),
    ("pl", "Polski"),
    ("pt-BR", "Português (Brasil)"),
    ("ru", "Русский"),
    ("es", "Español"),
    ("tr", "Türkçe"),
    ("uk", "Українська"),
    ("vi", "Tiếng Việt"),
]


# ⛔⛔ NO PLANNING DOC ON A SITE. Since 2026-11-30 every doc lives in its product's
# repository (owner: every doc on GitHub, after the folder that kept them only on
# one PC was lost on 2026-11-26), and many sit in the docs/ a site is built from.
# None reaches a site (owner, 2026-10-12: "you must never publish private docs to
# the docs sites"), whatever git carries: a site publishes no Markdown but what
# its own "markdown" names (its legal pages, a public spec), and none of these.
PRIVATE_SHAPES = re.compile(
    r"(^|/)(vision\.json|[^/]*\.records-\d{4}-\d{2}-\d{2}[^/]*|[^/]*\.bak)$|(^|/)(private|research|\.claude|\.agents)/",
    re.I,
)


def private(name, spec):
    """True when `name`, a path inside a site, is a planning doc that site must not publish."""
    if name.lower().endswith(".md") and not any(fnmatch.fnmatchcase(name, p) for p in spec.get("markdown", ())):
        return True
    return bool(PRIVATE_SHAPES.search(name))


def git(*args, cwd=None, binary=False):
    result = subprocess.run(["git", *args], cwd=cwd, capture_output=True, check=True)
    return result.stdout if binary else result.stdout.decode("utf-8", "replace")


def strings():
    """report-strings.js: every language complete, every placeholder kept."""
    folder = os.path.join(KIT, "i18n")
    english = json.load(open(os.path.join(folder, "en.json"), encoding="utf-8"))
    placeholders = lambda text: sorted(re.findall(r"\{\w+\}", text))  # noqa: E731
    table = {}
    problems = []
    for code, _ in LANGS:
        path = os.path.join(folder, f"{code}.json")
        if not os.path.exists(path):
            problems.append(f"site-kit/i18n/{code}.json is missing")
            continue
        data = json.load(open(path, encoding="utf-8"))
        for key, text in english.items():
            got = data.get(key)
            if not isinstance(got, str) or not got.strip():
                problems.append(f"{code}: no {key}")
            elif placeholders(got) != placeholders(text):
                problems.append(f"{code}: {key} lost a placeholder")
        problems += [f"{code}: stale {key}" for key in data if key not in english]
        table[code] = data
    if problems:
        sys.exit("the report page's languages are not complete:\n  " + "\n  ".join(problems))
    langs = [{"code": code, "name": name} for code, name in LANGS]
    return (
        "/* GENERATED by publish.py from site-kit/i18n/*.json — do not edit. */\n"
        f"window.FREALLY_REPORT_STRINGS = {json.dumps(table, ensure_ascii=False)};\n"
        f"window.FREALLY_REPORT_LANGS = {json.dumps(langs, ensure_ascii=False)};\n"
    )


# ⛔⛔ THE SITE KIT (owner, 2026-10-04: "ensure all docs sites are the same
# across the board"): every site carries site-kit/kit whole, byte for byte
# (text compared with CRLF folded to LF, as kit/build.mjs hashes it). A site
# whose kit differs is refused here — re-sync it (site-kit/sync-kit.mjs),
# rebuild, commit and push — so the public pages can never drift apart.
KIT_MANIFEST = os.path.join(HERE, "site-kit", "kit", "manifest.json")
KIT_TEXT = re.compile(r"\.(css|js|mjs|json|svg|txt|md|html)$")


def kit_hash(name, data):
    if KIT_TEXT.search(name):
        data = data.replace(b"\r\n", b"\n")
    return hashlib.sha256(data).hexdigest()


def check_kit(product, files):
    with open(KIT_MANIFEST, encoding="utf-8") as fh:
        manifest = json.load(fh)
    for name, digest in manifest["files"].items():
        got = files.get("kit/" + name)
        if got is None:
            sys.exit(f"{product}: its site has no kit/{name} — sync the site kit and push")
        if kit_hash(name, got) != digest:
            sys.exit(
                f"{product}: kit/{name} differs from the site kit {manifest['version']} — sync it and push"
            )


def site(product, spec):
    """(files, ref) for one product: {relative path: bytes} from its pushed branch."""
    git("fetch", "-q", "origin", spec["branch"], cwd=spec["repo"])
    # a "ref" holds a site at a pushed commit while its branch's tip isn't fit to publish
    ref = spec.get("ref") or f"origin/{spec['branch']}"
    git("merge-base", "--is-ancestor", ref, f"origin/{spec['branch']}", cwd=spec["repo"])
    commit = git("rev-parse", "--short", ref, cwd=spec["repo"]).strip()
    args = ["archive", ref] + ([spec["path"]] if spec["path"] else [])
    archive = tarfile.open(fileobj=io.BytesIO(git(*args, cwd=spec["repo"], binary=True)))
    files = {}
    prefix = spec["path"] + "/" if spec["path"] else ""
    for member in archive.getmembers():
        if not member.isfile():
            continue
        name = member.name[len(prefix):] if member.name.startswith(prefix) else member.name
        if any(fnmatch.fnmatchcase(name, p) for p in spec["exclude"]) or private(name, spec):
            continue
        files[name] = archive.extractfile(member).read()
    if "index.html" not in files:
        sys.exit(f"{product}: {ref} has no docs/index.html")
    check_kit(product, files)
    return files, commit


# ⛔⛔ NO DOWNLOADS (owner, 2026-10-05: "do not publish the download links"; no
# site offers one before its product's 1.0). Whatever a site's own gates say,
# the public tree is refused when anything in it links an installer or an
# archive, a GitHub release, an <a download>, a download page, or a link or
# button labelled Download. A sentence saying there are no downloads is not a
# link, and passes.
DOWNLOAD_LINKS = (
    (
        "an installer or archive",
        re.compile(
            rb"""(?:href|src|url)\s*[=:(]\s*["'`]?[^"'`)\s>]*\.(?:exe|msi|msix|dmg|pkg|zip|7z|tar\.gz|tgz|appimage|deb|rpm|vst3|clap|component|snap|flatpak)(?:[?#][^"'`)\s>]*)?["'`)\s>]""",
            re.I,
        ),
    ),
    ("a GitHub release", re.compile(rb"github\.com/[^\"'`\s<>)]*/releases", re.I)),
    ("an <a download>", re.compile(rb"<a\b[^>]*\sdownload(?:\s*=|[\s>])", re.I)),
    ("a download page", re.compile(rb"""href\s*=\s*["'][^"']*download[^"']*["']""", re.I)),
    ("a Download button", re.compile(rb"<(?:a|button)\b[^>]*>\s*(?:<[^>]+>\s*)*download\b", re.I)),
)
# Markdown and SVG too: sites publish both, and a link in either reached the
# no-downloads gate unread (Gemini's review, S-5).
PAGE_TEXT = re.compile(r"\.(html?|js|mjs|json|css|txt|xml|webmanifest|md|svg)$", re.I)


def retired_entries(slug):
    """The site kit's two family entries for one product (build.mjs: familyLinks, familyStrip)."""
    link = re.escape(f"https://{DOMAIN}/freally-{slug}/")
    here = r'(?: aria-current="true")?'
    return (
        re.compile(rf'<li><a href="{link}"{here}>[^<]*</a></li>'.encode()),
        re.compile(
            rf'<a (?:tabindex="-1" )?class="marquee__item" href="{link}"{here}><img [^>]*/>[^<]*</a>'.encode()
        ),
    )


def drop_retired(root):
    """Take the retired products out of every page's family strip and footer;
    refuse the publish if any page under `root` still links to their folders."""
    patterns = [pattern for slug in RETIRED for pattern in retired_entries(slug)]
    leftover = re.compile(
        rb"freally-(?:" + b"|".join(re.escape(s.encode()) for s in RETIRED) + rb")/"
    )
    for folder, dirs, names in os.walk(root):
        dirs[:] = [d for d in dirs if d != ".git"]
        for name in names:
            if not PAGE_TEXT.search(name):
                continue
            path = os.path.join(folder, name)
            with open(path, "rb") as handle:
                data = handle.read()
            kept = data
            for pattern in patterns:
                kept = pattern.sub(b"", kept)
            if kept != data:
                with open(path, "wb") as handle:
                    handle.write(kept)
            match = leftover.search(kept)
            if match:
                git("checkout", "-q", "--", ".", cwd=PAGES)
                git("clean", "-q", "-fd", cwd=PAGES)
                start = max(match.start() - 60, 0)
                sys.exit(
                    f"{os.path.relpath(path, root)} still links to a retired site "
                    f"({kept[start:match.end() + 20]!r}): nothing is published"
                )


def check_no_downloads(root):
    """Refuse the whole publish if any page under `root` offers a download."""
    for folder, dirs, names in os.walk(root):
        dirs[:] = [d for d in dirs if d != ".git"]
        for name in names:
            if not PAGE_TEXT.search(name):
                continue
            path = os.path.join(folder, name)
            with open(path, "rb") as handle:
                data = handle.read()
            for what, pattern in DOWNLOAD_LINKS:
                match = pattern.search(data)
                if match:
                    git("checkout", "-q", "--", ".", cwd=PAGES)
                    git("clean", "-q", "-fd", cwd=PAGES)
                    sys.exit(
                        f"{os.path.relpath(path, root)} offers a download ({what}: "
                        f"{match.group(0)[:80]!r}): nothing is published"
                    )


def write(path, content):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as handle:
        handle.write(content if isinstance(content, bytes) else content.encode("utf-8"))


def main():
    dry = "--dry" in sys.argv
    report_strings = strings()
    template = open(os.path.join(KIT, "report.html"), encoding="utf-8").read()

    if not os.path.isdir(os.path.join(PAGES, ".git")):
        git("clone", "-q", PUBLIC, PAGES)
    git("pull", "-q", "--ff-only", cwd=PAGES)
    for entry in os.listdir(PAGES):
        if entry != ".git":
            target = os.path.join(PAGES, entry)
            shutil.rmtree(target) if os.path.isdir(target) else os.remove(target)

    write(os.path.join(PAGES, ".nojekyll"), "")
    # The custom domain (owner, 2026-10-01): GitHub Pages serves the sites there,
    # and the github.io address redirects to it.
    write(os.path.join(PAGES, "CNAME"), DOMAIN + chr(10))
    home, home_commit = site("home", HOME)
    for name, content in home.items():
        write(os.path.join(PAGES, *name.split("/")), content)
    print(f"home: {len(home)} files from {HOME['branch']} @ {home_commit}")
    # the company's own icon at the root: the domain's favicon (owner, 2026-10-01)
    root_icons = os.path.join(KIT, "icons", "freally")
    for icon in sorted(os.listdir(root_icons)):
        shutil.copy(os.path.join(root_icons, icon), os.path.join(PAGES, icon))
    shutil.copy(os.path.join(KIT, "pages-README.md"), os.path.join(PAGES, "README.md"))
    os.makedirs(os.path.join(PAGES, "report-kit"), exist_ok=True)
    for name in REPORT_KIT:
        shutil.copy(os.path.join(KIT, name), os.path.join(PAGES, "report-kit", name))
    # the fleet cursor (owner, 2026-10-23) on the report and holding pages too,
    # the site kit's own copy
    for name in ("cursor.js", "cursor.css"):
        shutil.copy(os.path.join(KIT, "kit", name), os.path.join(PAGES, "report-kit", name))
    write(os.path.join(PAGES, "report-kit", "report-strings.js"), report_strings)

    sources = [f"home {home_commit}"]
    for product, spec in SITES.items():
        files, commit = site(product, spec)
        folder = os.path.join(PAGES, f"freally-{product}")
        for name, content in files.items():
            write(os.path.join(folder, *name.split("/")), content)
        write(os.path.join(folder, "report", "index.html"), report_page(template, product, spec))
        sources.append(f"{product} {commit}")
        print(f"{product}: {len(files)} files from {spec['branch']} @ {commit}")

    holding = open(os.path.join(KIT, "holding.html"), encoding="utf-8").read()
    for product, name in HOLDING.items():
        folder = os.path.join(PAGES, f"freally-{product}")
        page = holding.replace("{{PRODUCT}}", product).replace("{{PRODUCT_NAME}}", name)
        write(os.path.join(folder, "index.html"), page)
        # its report page: the apps report before their docs exist (owner, 2026-10-01)
        write(os.path.join(folder, "report", "index.html"), report_page(template, product, name))
        # the icons site-kit/icons.py derived from the owner's masters
        icons = os.path.join(KIT, "icons", product)
        for icon in sorted(os.listdir(icons)):
            shutil.copy(os.path.join(icons, icon), os.path.join(folder, icon))
        print(f"{product}: holding page")

    drop_retired(PAGES)
    check_no_downloads(PAGES)
    git("add", "-A", cwd=PAGES)
    changed = git("status", "--porcelain", cwd=PAGES).strip()
    if not changed:
        print("nothing changed")
        return
    print(f"{len(changed.splitlines())} files changed")
    if dry:
        git("reset", "-q", cwd=PAGES)
        print("--dry: nothing committed")
        return
    git(
        "commit",
        "-q",
        "-m",
        "Publish the docs sites [skip ci]\n\n" + "\n".join(sources),
        cwd=PAGES,
    )
    git("push", "-q", "origin", "main", cwd=PAGES)
    # [skip ci] on every commit (owner, 2026-10-05: "[skip ci] for all repos")
    # does not stop GitHub's own Pages build of the push: c1d3d64 carried it
    # and was built and deployed (2026-10-05). So nothing more is asked for.
    print("pushed; GitHub Pages rebuilds in a minute")


if __name__ == "__main__":
    main()
