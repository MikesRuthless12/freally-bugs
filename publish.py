"""Publishes the eight Freally docs sites to the public site repository.

    .venv\\Scripts\\python publish.py            build, commit and push if anything changed
    .venv\\Scripts\\python publish.py --dry      build only, and say what would change

The products are private (owner, 2026-09-30); their docs sites are public
(owner, 2026-10-01) through ONE public repository,
`MikesRuthless12/mikesruthless12.github.io`, served by GitHub Pages:

    /                          the landing page (site-kit/landing.html)
    /freally-<product>/        each product's site, from its own repository
    /freally-<product>/report/ the bug-report page for that product
    /report-kit/               the report page's script, styles and 18 languages

⛔ Each site is taken from what its repository has PUSHED (`git archive` of the
branch below, fetched from GitHub into a bare mirror in ~/.freally-bugs/sources),
never from a working tree, so nothing uncommitted is ever public. The products'
internal documents stay out (each site's `exclude`).
"""

import io
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.join(HERE, "site-kit")
PAGES = os.path.join(os.path.expanduser("~"), ".freally-bugs", "pages")
# Where each product's repository is mirrored (bare, one commit deep): the site
# comes from GitHub itself, so the publisher needs no checkout of any product.
SOURCES = os.path.join(os.path.expanduser("~"), ".freally-bugs", "sources")
GITHUB = "https://github.com/MikesRuthless12/"
PUBLIC = GITHUB + "mikesruthless12.github.io.git"
DOMAIN = "freallyproducts.com"

SITES = {
    "flipcopy": {
        "name": "Freally Flipcopy",
        # Flipcopy's docs site is a repository of its own (its `docs/`).
        "repo": "freally-flipcopy-site",
        "branch": "main",
        "path": "",
        "exclude": (".gitignore", ".gitattributes"),
    },
    "midi-master": {
        "name": "Freally MIDI Master",
        "repo": "freally-midi-master",
        "branch": "main",
        "path": "docs",
        "exclude": ("runbooks/release.md", "runbooks/macos-typecheck.md"),
    },
    "oscillate": {
        "name": "Freally Oscillate",
        "repo": "freally-oscillate",
        "branch": "rc/1.0.0",
        "path": "docs",
        "exclude": (),
    },
    "unloop": {
        "name": "Freally Unloop",
        "repo": "freally-unloop",
        "branch": "main",
        "path": "docs",
        "exclude": (),
    },
    # ⛔ The four that had a holding page until their sites were rebuilt in
    # Flipcopy's design (owner, 2026-10-02: every Freally site is one design).
    "sourcerer": {
        "name": "Freally Sourcerer",
        "repo": "freally-sourcerer",
        "branch": "main",
        "path": "docs",
        "exclude": (),
    },
    "teleprompt": {
        "name": "Freally Teleprompt",
        "repo": "freally-teleprompt",
        "branch": "main",
        "path": "docs",
        "exclude": (),
    },
    "file-manager": {
        "name": "Freally File Manager",
        "repo": "freally-file-manager",
        "branch": "main",
        "path": "docs",
        "exclude": (),
    },
    "capture": {
        "name": "Freally Capture",
        "repo": "freally-capture",
        "branch": "main",
        "path": "docs",
        "exclude": (),
    },
}

# ⚠ A product whose docs site is not built yet gets a holding page — the
# product's name and "documentation is coming soon; there are no downloads
# yet" in the visitor's language — and its report page (owner, 2026-10-01).
# Every product has its site now; a new one starts here.
HOLDING = {}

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


def mirror(spec):
    """A bare mirror of the product's repository with its site's branch, fetched now."""
    path = os.path.join(SOURCES, spec["repo"] + ".git")
    if not os.path.isdir(path):
        os.makedirs(path)
        git("init", "-q", "--bare", path)
    branch = spec["branch"]
    git(
        "fetch",
        "-q",
        "--depth",
        "1",
        "--force",
        GITHUB + spec["repo"] + ".git",
        f"+refs/heads/{branch}:refs/heads/{branch}",
        cwd=path,
    )
    return path


def site(product, spec):
    """(files, commit) for one product: {relative path: bytes} from its pushed branch."""
    repo = mirror(spec)
    ref = f"refs/heads/{spec['branch']}"
    commit = git("rev-parse", "--short", ref, cwd=repo).strip()
    args = ["archive", ref] + ([spec["path"]] if spec["path"] else [])
    archive = tarfile.open(fileobj=io.BytesIO(git(*args, cwd=repo, binary=True)))
    files = {}
    prefix = spec["path"] + "/" if spec["path"] else ""
    for member in archive.getmembers():
        if not member.isfile():
            continue
        name = member.name[len(prefix):] if member.name.startswith(prefix) else member.name
        if name in spec["exclude"] or any(
            name.startswith(entry) for entry in spec["exclude"] if entry.endswith("/")
        ):
            continue
        files[name] = archive.extractfile(member).read()
    # The landing page and the report page both show the product's icon from here.
    for needed in ("index.html", "favicon-192.png"):
        if needed not in files:
            sys.exit(f"{product}: {spec['repo']} {spec['branch']} has no {prefix}{needed}")
    return files, commit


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
    shutil.copy(os.path.join(KIT, "landing.html"), os.path.join(PAGES, "index.html"))
    # the company's own icon at the root: the domain's favicon (owner, 2026-10-01)
    root_icons = os.path.join(KIT, "icons", "freally")
    for icon in sorted(os.listdir(root_icons)):
        shutil.copy(os.path.join(root_icons, icon), os.path.join(PAGES, icon))
    shutil.copy(os.path.join(KIT, "pages-README.md"), os.path.join(PAGES, "README.md"))
    os.makedirs(os.path.join(PAGES, "report-kit"), exist_ok=True)
    for name in ("report.js", "report.css", "emailcheck.js", "holding.js"):
        shutil.copy(os.path.join(KIT, name), os.path.join(PAGES, "report-kit", name))
    write(os.path.join(PAGES, "report-kit", "report-strings.js"), report_strings)

    sources = []
    for product, spec in SITES.items():
        files, commit = site(product, spec)
        folder = os.path.join(PAGES, f"freally-{product}")
        for name, content in files.items():
            write(os.path.join(folder, *name.split("/")), content)
        page = template.replace("{{PRODUCT}}", product).replace("{{PRODUCT_NAME}}", spec["name"])
        write(os.path.join(folder, "report", "index.html"), page)
        sources.append(f"{product} {commit}")
        print(f"{product}: {len(files)} files from {spec['branch']} @ {commit}")

    holding = open(os.path.join(KIT, "holding.html"), encoding="utf-8").read()
    for product, name in HOLDING.items():
        folder = os.path.join(PAGES, f"freally-{product}")
        page = holding.replace("{{PRODUCT}}", product).replace("{{PRODUCT_NAME}}", name)
        write(os.path.join(folder, "index.html"), page)
        # its report page: the apps report before their docs exist (owner, 2026-10-01)
        report = template.replace("{{PRODUCT}}", product).replace("{{PRODUCT_NAME}}", name)
        write(os.path.join(folder, "report", "index.html"), report)
        # the icons site-kit/icons.py derived from the owner's masters
        icons = os.path.join(KIT, "icons", product)
        for icon in sorted(os.listdir(icons)):
            shutil.copy(os.path.join(icons, icon), os.path.join(folder, icon))
        print(f"{product}: holding page")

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
        "Publish the docs sites\n\n" + "\n".join(sources),
        cwd=PAGES,
    )
    git("push", "-q", "origin", "main", cwd=PAGES)
    print("pushed; GitHub Pages rebuilds in a minute")


if __name__ == "__main__":
    main()
