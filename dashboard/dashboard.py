"""The owner's triage dashboard — on this machine only.

    .venv\\Scripts\\python dashboard\\dashboard.py

Opens http://127.0.0.1:8765 in the browser. It shows the reports waiting on the
server for each product, and every report triaged here. Triaging one — Fixed,
Investigating, Won't fix, Duplicate or Spam — keeps it in a database on this
machine (~/.freally-bugs/triage.db) and **deletes it from the server** (owner,
2026-10-01). Fixed writes the line you give it into that product's
CHANGELOG.md, under [Unreleased] → Fixed.

⛔ Bound to 127.0.0.1, and every call needs the key printed in the URL it opens,
so no web page in the browser can drive it. The admin token never reaches the
browser: this process calls the server.
"""

import json
import os
import secrets
import sqlite3
import sys
import time
import urllib.error
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import changelog  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
PRIVATE = os.path.join(os.path.expanduser("~"), ".freally-bugs")
WORKSPACE = os.path.dirname(os.path.dirname(HERE))
PORT = 8765

PRODUCTS = {
    "flipcopy": ("Freally Flipcopy", os.path.join(WORKSPACE, "Freally Flipcopy", "CHANGELOG.md")),
    "midi-master": ("Freally MIDI Master", os.path.join(WORKSPACE, "Freally MIDI Master", "CHANGELOG.md")),
    "wavelyne": ("Freally Wavelyne", os.path.join(WORKSPACE, "Freally Wavelyne", "CHANGELOG.md")),
    "unloop": ("Freally Unloop", os.path.join(WORKSPACE, "Freally Unloop", "CHANGELOG.md")),
    "sourcerer": ("Freally Sourcerer", os.path.join(WORKSPACE, "Freally Sourcerer", "docs", "CHANGELOG.md")),
    "teleprompt": ("Freally Teleprompt", os.path.join(WORKSPACE, "Freally Teleprompt", "CHANGELOG.md")),
    # ⚠ File Manager has no changelog yet: the first fixed report starts one.
    "file-manager": ("Freally File Manager", os.path.join(WORKSPACE, "Freally File Manager", "CHANGELOG.md")),
    "capture": ("Freally Capture", os.path.join(WORKSPACE, "Freally Capture", "CHANGELOG.md")),
    # The backend has taken their reports since 2026-10-14; they had no tab.
    "handscore": ("Freally Handscore", os.path.join(WORKSPACE, "Freally Handscore", "CHANGELOG.md")),
    "takelight": ("Freally Takelight", os.path.join(WORKSPACE, "Freally Takelight", "CHANGELOG.md")),
}
STATUSES = ("investigating", "fixed", "wontfix", "duplicate", "spam")

SCHEMA = """
CREATE TABLE IF NOT EXISTS triaged (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product TEXT NOT NULL,
  crash_id TEXT NOT NULL,
  received INTEGER NOT NULL,
  app TEXT NOT NULL,
  what TEXT NOT NULL,
  steps TEXT NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  changelog TEXT NOT NULL DEFAULT '',
  triaged_at INTEGER NOT NULL,
  fixed_at INTEGER
);
"""


def private(name):
    with open(os.path.join(PRIVATE, name), encoding="utf-8") as handle:
        return json.load(handle)


class Server:
    """The backend, as the owner sees it."""

    def __init__(self, base, token):
        self.base = base
        self.token = token

    def call(self, method, path):
        request = urllib.request.Request(
            self.base + path, method=method, headers={"Authorization": f"Bearer {self.token}"}
        )
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.load(response)

    def reports(self, product):
        return self.call("GET", f"/api/admin/reports/{product}")["reports"]

    def delete(self, product, report_id):
        try:
            self.call("DELETE", f"/api/admin/reports/{product}/{report_id}")
        except urllib.error.HTTPError as error:
            if error.code != 404:  # already gone is fine
                raise


class Triage:
    """The reports triaged on this machine."""

    def __init__(self, path, server, changelogs=None):
        self.path = path
        self.server = server
        self.changelogs = changelogs or {p: spec[1] for p, spec in PRODUCTS.items()}
        with self.db() as db:
            db.executescript(SCHEMA)

    def db(self):
        db = sqlite3.connect(self.path)
        db.row_factory = sqlite3.Row
        return db

    def waiting(self):
        """The reports still on the server, per product."""
        out = {}
        for product in PRODUCTS:
            try:
                out[product] = self.server.reports(product)
            except (OSError, urllib.error.URLError, ValueError) as error:
                out[product] = {"error": str(error)}
        return out

    def done(self):
        with self.db() as db:
            rows = db.execute("SELECT * FROM triaged ORDER BY id DESC").fetchall()
        return [dict(row, app=json.loads(row["app"])) for row in rows]

    def write_changelog(self, product, line):
        path = self.changelogs[product]
        try:
            with open(path, encoding="utf-8", newline="") as handle:
                text = handle.read()
        except FileNotFoundError:
            # A product with no changelog yet: its first fixed report starts one.
            text = "# Changelog" + chr(10)
        with open(path, "w", encoding="utf-8", newline="") as handle:
            handle.write(changelog.add_fixed(text, line))

    def triage(self, product, report, status, note="", line=""):
        """Keeps `report` here with `status`, writes the changelog for Fixed, then
        deletes it from the server — in that order, so nothing is lost if a step fails."""
        if product not in PRODUCTS or status not in STATUSES:
            raise ValueError("unknown product or status")
        if status == "fixed" and not line.strip():
            raise ValueError("a fixed report needs its changelog line")
        now = int(time.time())
        with self.db() as db:
            db.execute(
                "INSERT INTO triaged (product, crash_id, received, app, what, steps, email,"
                " status, note, changelog, triaged_at, fixed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                (
                    product,
                    report["crash_id"],
                    report["received"],
                    json.dumps(report["app"], ensure_ascii=False),
                    report.get("what", ""),
                    report.get("steps", ""),
                    report.get("email", ""),
                    status,
                    note,
                    line.strip(),
                    now,
                    now if status == "fixed" else None,
                ),
            )
        if status == "fixed":
            self.write_changelog(product, line)
        self.server.delete(product, report["id"])

    def mark_fixed(self, local_id, line):
        """A report triaged earlier (Investigating) is fixed now."""
        if not line.strip():
            raise ValueError("a fixed report needs its changelog line")
        with self.db() as db:
            row = db.execute("SELECT product FROM triaged WHERE id = ?", (local_id,)).fetchone()
            if row is None:
                raise ValueError("no such report")
            db.execute(
                "UPDATE triaged SET status = 'fixed', changelog = ?, fixed_at = ? WHERE id = ?",
                (line.strip(), int(time.time()), local_id),
            )
        self.write_changelog(row["product"], line)


def expiry(secrets_json):
    """The free web app's 'disabled on' date, from PythonAnywhere."""
    user = secrets_json.get("pythonanywhere_username", "")
    request = urllib.request.Request(
        f"https://www.pythonanywhere.com/api/v0/user/{user}/webapps/",
        headers={"Authorization": f"Token {secrets_json.get('pythonanywhere_api_token', '')}"},
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            apps = json.load(response)
        return apps[0].get("expiry") if apps else None
    except (OSError, urllib.error.URLError, ValueError, IndexError):
        return None


def serve():
    owner = private("secrets.json")
    made = private("keys.json")
    base = f"https://{owner['pythonanywhere_username'].lower()}.pythonanywhere.com"
    triage = Triage(os.path.join(PRIVATE, "triage.db"), Server(base, made["admin_token"]))
    key = secrets.token_urlsafe(24)
    ui = open(os.path.join(HERE, "ui.html"), encoding="utf-8").read()
    names = {product: spec[0] for product, spec in PRODUCTS.items()}

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def send(self, status, body, kind="application/json"):
            data = body.encode("utf-8") if isinstance(body, str) else json.dumps(body).encode()
            self.send_response(status)
            self.send_header("Content-Type", kind + "; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            # the page's address carries this run's key: never passed on (S-7)
            self.send_header("Referrer-Policy", "no-referrer")
            self.end_headers()
            self.wfile.write(data)

        def allowed(self):
            return secrets.compare_digest(self.headers.get("X-Dashboard-Key", ""), key)

        def do_GET(self):
            url = urlparse(self.path)
            if url.path == "/":
                given = parse_qs(url.query).get("k", [""])[0]
                if not secrets.compare_digest(given, key):
                    return self.send(403, "Open the address the dashboard printed.", "text/plain")
                return self.send(200, ui, "text/html")
            if not self.allowed():
                return self.send(403, {"ok": False})
            if url.path == "/api/state":
                return self.send(
                    200,
                    {
                        "names": names,
                        "waiting": triage.waiting(),
                        "done": triage.done(),
                        "expiry": expiry(owner),
                    },
                )
            return self.send(404, {"ok": False})

        def do_POST(self):
            if not self.allowed():
                return self.send(403, {"ok": False})
            length = int(self.headers.get("Content-Length", "0"))
            body = json.loads(self.rfile.read(length) or b"{}")
            try:
                if self.path == "/api/triage":
                    triage.triage(
                        body["product"], body["report"], body["status"], body.get("note", ""), body.get("line", "")
                    )
                elif self.path == "/api/fixed":
                    triage.mark_fixed(int(body["id"]), body.get("line", ""))
                else:
                    return self.send(404, {"ok": False})
            except (ValueError, KeyError, OSError, urllib.error.URLError) as error:
                return self.send(400, {"ok": False, "reason": str(error)})
            return self.send(200, {"ok": True})

    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    address = f"http://127.0.0.1:{PORT}/?k={key}"
    print(f"Freally bug dashboard: {address}  (Ctrl+C to stop)")
    webbrowser.open(address)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    serve()
