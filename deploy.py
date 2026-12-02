"""Deploys the bug-report backend to the owner's free PythonAnywhere account.

    .venv\\Scripts\\python deploy.py          upload, configure, reload, check

Reads ~/.freally-bugs/secrets.json (the owner's: PythonAnywhere username and
API token, Gmail app password, the inbox for copies) and ~/.freally-bugs/keys.json
(made here on first run: one HMAC key per product, the admin token, the salt).
⛔ Neither file is ever committed, printed or uploaded anywhere but the server's
own config file in the owner's home directory.

Idempotent: run it again after changing the backend and it uploads the new code
and reloads.
"""

import json
import os
import secrets
import sys
import time

import requests

HERE = os.path.dirname(os.path.abspath(__file__))
PRIVATE = os.path.join(os.path.expanduser("~"), ".freally-bugs")
sys.path.insert(0, os.path.join(HERE, "backend"))
from reports import PRODUCTS  # noqa: E402  the one list, the backend's

BACKEND_FILES = ("flask_app.py", "reports.py", "emailcheck.py", "notify.py")
ORIGINS = ["https://freallyproducts.com", "https://mikesruthless12.github.io"]


def private(name):
    with open(os.path.join(PRIVATE, name), encoding="utf-8") as handle:
        return json.load(handle)


def keys():
    """The product keys, admin token and salt — made once, then reused.

    ⛔ A product added later gets its own key and **no existing key changes**:
    a key is built into that product's released apps, so replacing one would
    make every report from them fail the signature check."""
    path = os.path.join(PRIVATE, "keys.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as handle:
            made = json.load(handle)
    else:
        made = {"keys": {}, "admin_token": secrets.token_urlsafe(32), "salt": secrets.token_hex(16)}
    missing = [product for product in PRODUCTS if product not in made["keys"]]
    for product in missing:
        made["keys"][product] = {"k1": secrets.token_hex(32)}
    if missing:
        staged = path + ".tmp"
        with open(staged, "w", encoding="utf-8") as handle:
            json.dump(made, handle, indent=2)
        os.replace(staged, path)
        print(f"made keys for {', '.join(missing)} in ~/.freally-bugs/keys.json")
    return made


def looks_like_app_password(value):
    """A Google app password: 16 letters (Google shows it in four groups)."""
    value = (value or "").replace(" ", "")
    return len(value) == 16 and value.isalpha()


def main():
    owner = private("secrets.json")
    made = keys()
    user = owner["pythonanywhere_username"]
    api = f"https://www.pythonanywhere.com/api/v0/user/{user}"
    session = requests.Session()
    session.headers["Authorization"] = f"Token {owner['pythonanywhere_api_token']}"
    # ⚠ Paths keep the account's own capitals (/home/FreallyProducts) while the
    # web address is lowercase; ask the server which spelling it uses.
    listing = session.get(f"{api}/files/path/home/", timeout=60).json()
    user = next((name for name in listing if name.lower() == user.lower()), user)
    home = f"/home/{user}"
    domain = f"{user.lower()}.pythonanywhere.com"

    def upload(path, content):
        r = session.post(f"{api}/files/path{path}", files={"content": content}, timeout=60)
        if r.status_code not in (200, 201):
            sys.exit(f"upload {path}: HTTP {r.status_code} {r.text[:200]}")

    for name in BACKEND_FILES:
        with open(os.path.join(HERE, "backend", name), "rb") as handle:
            upload(f"{home}/freally-bugs/backend/{name}", handle.read())
    print(f"uploaded {len(BACKEND_FILES)} backend files")

    config = {
        "keys": made["keys"],
        "admin_token": made["admin_token"],
        "salt": made["salt"],
        "allowed_origins": ORIGINS,
        "data_dir": f"{home}/freally-bugs-data",
        "notify_to": owner.get("notify_to", ""),
    }
    # ⚠ Only a real app password goes to the server: anything else would only
    # make Gmail refuse a login every time a report arrives.
    if looks_like_app_password(owner.get("gmail_app_password")):
        config["gmail_app_password"] = owner["gmail_app_password"].replace(" ", "")
        print("email copies: on")
    else:
        print("email copies: off until secrets.json holds a 16-letter Gmail app password")
    upload(f"{home}/freally-bugs-config.json", json.dumps(config, indent=2).encode())

    apps = session.get(f"{api}/webapps/", timeout=60).json()
    existing = [app["domain_name"] for app in apps if app.get("domain_name", "").lower() == domain]
    if existing:
        # ⚠ The API names the app with the account's capitals.
        domain = existing[0]
    else:
        # ⚠ A free account may not create its web app through the API: the owner
        # makes it once on the Web tab (Manual configuration, newest Python).
        sys.exit("no web app yet: create it on the Web tab (Manual configuration), then run this again")

    wsgi = (
        "import os, sys\n"
        f"sys.path.insert(0, '{home}/freally-bugs/backend')\n"
        f"os.environ['FREALLY_BUGS_CONFIG'] = '{home}/freally-bugs-config.json'\n"
        "from flask_app import application  # noqa: E402,F401\n"
    )
    upload(f"/var/www/{domain.lower().replace('.', '_')}_wsgi.py", wsgi.encode())
    r = session.patch(f"{api}/webapps/{domain}/", data={"force_https": "true"}, timeout=60)
    if r.status_code != 200:  # never left serving plain HTTP (Gemini's review, S-8)
        sys.exit(f"force_https: HTTP {r.status_code} {r.text[:200]}")
    r = session.post(f"{api}/webapps/{domain}/reload/", timeout=120)
    if r.status_code != 200:
        sys.exit(f"reload: HTTP {r.status_code} {r.text[:200]}")
    print("reloaded")

    for _ in range(10):
        try:
            health = requests.get(f"https://{domain.lower()}/api/health", timeout=20)
            if health.status_code == 200 and health.json().get("ok"):
                print(f"live: https://{domain.lower()}/api/health")
                return
        except requests.RequestException:
            pass
        time.sleep(3)
    sys.exit("the backend did not answer /api/health — check the error log on PythonAnywhere")


if __name__ == "__main__":
    main()
