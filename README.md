# Freally Bugs

How bug reports for the ten Freally apps that file them (Flipcopy, MIDI Master,
Wavelyne, Unloop, Sourcerer, File Manager, Teleprompt, Capture, Handscore and
Takelight) reach the developer, and the kits every Freally app and site is built
with. Free software under the GNU General Public License, version 3 only
([`LICENSE`](LICENSE)); the Freally name, marks and icons stay the owner's
([`TRADEMARKS.md`](TRADEMARKS.md)); what others made is listed in
[`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md), and what was checked in
[`docs/legal-review.md`](docs/legal-review.md). Free, forever.

## The design (owner, 2026-10-01)

- **Only from the app.** A report starts only when an app shows an error message
  box or crashes. The app opens the product's report page on the public docs site
  (`https://mikesruthless12.github.io/freally-<product>/report/`) with what it
  knows in the URL fragment: where the code failed (`file:line:col`), what kind of
  error, the message, version, build, system, host, a crash id and the time.
- **Signed.** The app base64url-encodes those facts (`p`) and signs that exact
  string with HMAC-SHA-256 under the product's key (`s`). The page shows them
  read-only; the person adds what happened, the steps and, if they like, an email
  address — checked as typed, never mailed. The backend checks all 64 characters of
  the signature: change one character of a line number and the report is refused.
  ⚠ The key ships inside the app, so a determined reverser could still sign a
  report; the rate limit, crash-id dedupe and the dashboard's spam action cover that.
- **Stored** on the owner's free PythonAnywhere account
  (`https://freallyproducts.pythonanywhere.com`), one SQLite database per product.
- **A copy is emailed** to the owner from `freallyproducts@gmail.com` (needs a Gmail
  app password); the report is stored first, so a mail failure loses nothing.
- **Triaged** in the dashboard on the owner's machine — fixed entries go into the
  product's `CHANGELOG.md` — and **deleted from the server** once triaged.

## Layout

| Path | What |
|---|---|
| `backend/` | the Flask app PythonAnywhere runs: `reports.py` (check, sign, store), `emailcheck.py`, `notify.py`, `flask_app.py`, `tests/` |
| `shared/email-cases.json` | the email rules' cases, shared by the backend and the report page |
| `deploy.py` | uploads the backend and its config, reloads, checks `/api/health` |
| `site-kit/` | the report page (`report.html`, `report.js`, `report.css`, `emailcheck.js`) and its 18 languages (`i18n/`), plus the holding page (`holding.html`, `holding.js`) for a product whose docs aren't built yet. The main site at the domain root is its own repository, `MikesRuthless12/freally-home`. Their icons are in `icons/<product>/` |
| `icons/make_icons.py` | every app's icon set from the owner's icon masters: Tauri desktop (png, ico, icns), the Windows Store tiles, Android, iOS and web favicons. It writes them into each app's repo and into the holding pages' icons. Run `python icons/make_icons.py` after a master changes |
| `publish.py` | rebuilds the public site repo (`mikesruthless12.github.io`, served at freallyproducts.com) from the main site's and each product's pushed branch plus the report kit, and pushes |
| `dashboard/` | the triage dashboard: `dashboard.py` serves it on 127.0.0.1; triage keeps the report locally, writes Fixed into the product's CHANGELOG.md, and deletes it from the server |
| `live_check.py` | files a signed report per product on the live server, proves a tampered one is refused, deletes them |

## Secrets — never in this repository

`~/.freally-bugs/secrets.json` (the owner's: PythonAnywhere username and API token,
Gmail app password, the inbox for copies) and `~/.freally-bugs/keys.json` (made by
`deploy.py`: one HMAC key per product, the admin token, the salt). The server's copy
is `~/freally-bugs-config.json` in the PythonAnywhere home directory.

## Running it

```
python -m venv .venv
.venv\Scripts\python -m pip install flask pytest requests
.venv\Scripts\python -m pytest backend/tests -q
.venv\Scripts\python deploy.py
.venv\Scripts\python live_check.py
.venv\Scripts\python publish.py          # the docs sites + report pages
.venv\Scripts\python dashboard\dashboard.py  # triage
```

⚠ **Once a month** the free web app must be renewed: PythonAnywhere → Web →
**Run until 1 month from today** (it emails a week before it stops).
