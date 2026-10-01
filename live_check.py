"""Checks the live backend end to end, then removes what it filed.

    .venv\\Scripts\\python live_check.py

For each product: a signed test report is stored (201), the same report with
one character of its location changed is refused (403), the docs site's origin
is allowed (CORS), the owner's token lists it, and it is deleted again.
"""

import base64
import hashlib
import hmac
import json
import os
import sys
import time
import uuid

import requests

PRIVATE = os.path.join(os.path.expanduser("~"), ".freally-bugs")
ORIGIN = "https://mikesruthless12.github.io"


def private(name):
    with open(os.path.join(PRIVATE, name), encoding="utf-8") as handle:
        return json.load(handle)


def main():
    owner = private("secrets.json")
    made = private("keys.json")
    base = f"https://{owner['pythonanywhere_username'].lower()}.pythonanywhere.com"
    admin = {"Authorization": f"Bearer {made['admin_token']}"}
    failures = []

    for product, kids in made["keys"].items():
        key = bytes.fromhex(kids["k1"])
        app = {
            "v": 1,
            "kid": "k1",
            "product": product,
            "version": "0.0.0-check",
            "build": "live-check",
            "os": "check",
            "host": "check",
            "kind": "error",
            "type": "LiveCheck",
            "message": "a test report from live_check.py; deleted straight away",
            "location": "live_check.py:1:1",
            "frames": [],
            "crash_id": f"live-check-{uuid.uuid4()}",
            "time": int(time.time()),
        }
        p = base64.urlsafe_b64encode(json.dumps(app).encode()).decode().rstrip("=")
        s = hmac.new(key, p.encode(), hashlib.sha256).hexdigest()

        r = requests.post(
            f"{base}/api/report",
            json={"p": p, "s": s, "user": {"what": "live check", "email": "check@example.com"}},
            headers={"Origin": ORIGIN},
            timeout=30,
        )
        if r.status_code != 201 or r.headers.get("Access-Control-Allow-Origin") != ORIGIN:
            failures.append(f"{product}: stored → {r.status_code} {r.text[:120]}")
            continue

        edited = json.loads(json.dumps(app))
        edited["location"] = "live_check.py:2:1"
        p2 = base64.urlsafe_b64encode(json.dumps(edited).encode()).decode().rstrip("=")
        bad = requests.post(f"{base}/api/report", json={"p": p2, "s": s}, timeout=30)
        if bad.status_code != 403:
            failures.append(f"{product}: an edited location was not refused ({bad.status_code})")

        rows = requests.get(f"{base}/api/admin/reports/{product}", headers=admin, timeout=30).json()
        mine = [row for row in rows.get("reports", []) if row["crash_id"] == app["crash_id"]]
        if len(mine) != 1:
            failures.append(f"{product}: the owner's list does not show it")
            continue
        gone = requests.delete(f"{base}/api/admin/reports/{product}/{mine[0]['id']}", headers=admin, timeout=30)
        if gone.status_code != 200:
            failures.append(f"{product}: delete → {gone.status_code}")
        print(f"{product}: stored, tamper refused, listed, deleted")

    if requests.get(f"{base}/api/admin/reports/flipcopy", timeout=30).status_code != 401:
        failures.append("the admin list answers without the token")
    if failures:
        sys.exit("\n".join(failures))
    print("live check: all green")


if __name__ == "__main__":
    main()
