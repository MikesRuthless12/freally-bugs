"""Bug reports: checked, signed, stored — one SQLite database per product.

A report starts in a Freally app, only when it shows an error message box or
crashes (owner, 2026-10-01). The app writes what it knows — where the code
failed, what kind of error, the version, the build — as JSON, base64url-encodes
it (`p`), signs those exact characters with HMAC-SHA-256 under the product's
key (`s`), and opens the product's report page with both in the URL fragment.

The page shows `p` read-only and adds what the person typed (`user`). It posts
`p`, `s` and `user` here. ⛔ Only `p` is signed: the person's words are theirs
to write, and the app's facts are not theirs to edit — any change to `p`, down
to a line number, fails the signature and the report is refused.

⚠ Signing the encoded string, not a re-serialised object, means no JSON
canonicalisation has to agree between Rust, TypeScript and Python.

⚠ Honest limit: the key ships inside the app, so someone who takes the app
apart can sign a report. The signature stops scripts and hand-made reports;
the rate limit, the crash-id dedupe and the dashboard's spam action are the
rest of the defence.
"""

import base64
import binascii
from contextlib import contextmanager
import hashlib
import hmac
import json
import os
import sqlite3
import time

import emailcheck

# Every Freally product that can file a report: one database each (owner,
# 2026-10-01: "add the crash report stuff to all of my products, including
# Freally Sourcerer, Freally File Manager, Freally Teleprompt, and Freally Capture").
PRODUCTS = (
    "flipcopy",
    "midi-master",
    "wavelyne",
    "unloop",
    "sourcerer",
    "teleprompt",
    "file-manager",
    "capture",
    # owner, 2026-10-13: "do the crash-report key" (Freally Handscore's SLUG)
    "handscore",
    # owner, 2026-10-14: "register + deploy" (Freally Takelight's SLUG)
    "takelight",
)
KINDS = ("crash", "panic", "error")

MAX_PAYLOAD = 8 * 1024
MAX_TEXT = 4000
MAX_FRAMES = 32
# A report is filed when the error happens; one older than this is a replay.
MAX_AGE = 90 * 24 * 3600
MAX_FUTURE = 24 * 3600
RATE_PER_HOUR = 20

SCHEMA = """
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  received INTEGER NOT NULL,
  crash_id TEXT NOT NULL UNIQUE,
  app TEXT NOT NULL,
  kind TEXT NOT NULL,
  version TEXT NOT NULL,
  location TEXT NOT NULL,
  error_type TEXT NOT NULL,
  message TEXT NOT NULL,
  what TEXT NOT NULL,
  steps TEXT NOT NULL,
  email TEXT NOT NULL,
  notified INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS seen (
  who TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS seen_who ON seen (who, at);
"""


class Refused(Exception):
    """A report that is not stored, with the HTTP status that says why."""

    def __init__(self, status, reason):
        super().__init__(reason)
        self.status = status
        self.reason = reason


def sign(key, p):
    """The signature the app sends with payload string `p` (hex)."""
    return hmac.new(key, p.encode("ascii"), hashlib.sha256).hexdigest()


def _no_constant(name):
    """NaN and Infinity are not JSON: Python reads them, and NaN compares false
    both ways, so a "time" of NaN slipped past the replay window (Gemini's
    review, S-2). Refused like any other bad payload."""
    raise ValueError(f"{name} is not JSON")


def decode(p):
    """The app's facts from the base64url payload."""
    try:
        padded = p + "=" * (-len(p) % 4)
        text = base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8")
        return json.loads(text, parse_constant=_no_constant)
    except (ValueError, UnicodeError, binascii.Error) as error:
        raise Refused(400, "the payload is not base64url JSON") from error


def _text(value, limit, what):
    if not isinstance(value, str) or len(value) > limit:
        raise Refused(400, f"{what} is not a string of at most {limit} characters")
    return value


def check(body, keys, now=None):
    """The report in `body`, verified, or Refused.

    `keys` is {product: {key_id: bytes}}.
    """
    now = time.time() if now is None else now
    if not isinstance(body, dict):
        raise Refused(400, "the body is not a JSON object")
    p = body.get("p")
    s = body.get("s")
    if not isinstance(p, str) or not p or len(p) > MAX_PAYLOAD:
        raise Refused(400, "no payload")
    if not isinstance(s, str) or len(s) != 64:
        raise Refused(403, "no signature")

    app = decode(p)
    if not isinstance(app, dict) or app.get("v") != 1:
        raise Refused(400, "an unknown payload version")
    product = app.get("product")
    if product not in PRODUCTS:
        raise Refused(400, "an unknown product")
    key = keys.get(product, {}).get(app.get("kid"))
    if key is None:
        raise Refused(403, "an unknown key")
    # ⛔ All 64 characters, compared in constant time.
    if not hmac.compare_digest(sign(key, p), s.lower()):
        raise Refused(403, "the signature does not match")

    if app.get("kind") not in KINDS:
        raise Refused(400, "an unknown kind")
    crash_id = _text(app.get("crash_id"), 64, "crash_id")
    if not crash_id:
        raise Refused(400, "no crash_id")
    when = app.get("time")
    if not isinstance(when, (int, float)) or when < now - MAX_AGE or when > now + MAX_FUTURE:
        raise Refused(400, "the report's time is out of range")
    frames = app.get("frames", [])
    if not isinstance(frames, list) or len(frames) > MAX_FRAMES:
        raise Refused(400, "too many frames")
    for field in ("version", "build", "os", "host", "type", "message", "location"):
        _text(app.get(field, ""), MAX_TEXT, field)

    user = body.get("user") or {}
    if not isinstance(user, dict):
        raise Refused(400, "user is not an object")
    what = _text(user.get("what", ""), MAX_TEXT, "what happened").strip()
    steps = _text(user.get("steps", ""), MAX_TEXT, "the steps").strip()
    email = emailcheck.clean(_text(user.get("email", ""), 254, "the email address"))
    if email and not emailcheck.is_valid(email):
        raise Refused(400, "the email address is not well formed")

    return {
        "product": product,
        "crash_id": crash_id,
        "app": app,
        "what": what,
        "steps": steps,
        "email": email,
    }


class Store:
    """The four databases, one file per product, under `folder`."""

    def __init__(self, folder):
        self.folder = folder
        os.makedirs(folder, exist_ok=True)

    @contextmanager
    def connect(self, product):
        """One product's database: committed on success, rolled back on error, always closed."""
        if product not in PRODUCTS:
            raise Refused(400, "an unknown product")
        db = sqlite3.connect(os.path.join(self.folder, f"{product}.db"))
        db.row_factory = sqlite3.Row
        try:
            db.executescript(SCHEMA)
            yield db
            db.commit()
        except BaseException:
            db.rollback()
            raise
        finally:
            db.close()

    def throttle(self, product, who, now=None):
        """Refuses a sender past RATE_PER_HOUR reports to one product."""
        now = int(time.time() if now is None else now)
        with self.connect(product) as db:
            db.execute("DELETE FROM seen WHERE at < ?", (now - 3600,))
            count = db.execute("SELECT COUNT(*) FROM seen WHERE who = ?", (who,)).fetchone()[0]
            if count >= RATE_PER_HOUR:
                raise Refused(429, "too many reports from here; try again later")
            db.execute("INSERT INTO seen (who, at) VALUES (?, ?)", (who, now))

    def add(self, report, now=None):
        """Stores `report`; returns (id, created) — created is False for a resend."""
        now = int(time.time() if now is None else now)
        app = report["app"]
        with self.connect(report["product"]) as db:
            row = db.execute(
                "SELECT id FROM reports WHERE crash_id = ?", (report["crash_id"],)
            ).fetchone()
            if row is not None:
                return row["id"], False
            cursor = db.execute(
                "INSERT INTO reports (received, crash_id, app, kind, version, location,"
                " error_type, message, what, steps, email) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (
                    now,
                    report["crash_id"],
                    json.dumps(app, ensure_ascii=False),
                    app["kind"],
                    app.get("version", ""),
                    app.get("location", ""),
                    app.get("type", ""),
                    app.get("message", ""),
                    report["what"],
                    report["steps"],
                    report["email"],
                ),
            )
            return cursor.lastrowid, True

    def list(self, product):
        with self.connect(product) as db:
            rows = db.execute("SELECT * FROM reports ORDER BY id").fetchall()
        return [dict(row, app=json.loads(row["app"])) for row in rows]

    def delete(self, product, report_id):
        with self.connect(product) as db:
            return db.execute("DELETE FROM reports WHERE id = ?", (report_id,)).rowcount == 1

    def unnotified(self, product):
        with self.connect(product) as db:
            rows = db.execute("SELECT * FROM reports WHERE notified = 0 ORDER BY id").fetchall()
        return [dict(row, app=json.loads(row["app"])) for row in rows]

    def mark_notified(self, product, report_id):
        with self.connect(product) as db:
            db.execute("UPDATE reports SET notified = 1 WHERE id = ?", (report_id,))
