# Freally Bugs

How bug reports for the ten Freally apps that file them (Flipcopy, MIDI Master,
Wavelyne, Unloop, Sourcerer, File Manager, Teleprompt, Capture, Handscore and
Takelight) reach the developer, and the kits every Freally app and site is built
with. Free software under the GNU Affero General Public License, version 3 only
([`LICENSE`](LICENSE)); the Freally name, marks and icons stay the owner's
([`TRADEMARKS.md`](TRADEMARKS.md)); what others made is listed in
[`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md), and what was checked in
[`docs/legal-review.md`](docs/legal-review.md). Free, forever.

**Licence: [AGPL-3.0-only](LICENSE), dual-licensed.** Free for everyone, forever. A closed-source commercial
licence is available on request: freallyproducts@gmail.com.

**Dual licensing.** Whoever shares a changed version, or lets people use one over a network, offers them its
source under the same licence. For anyone who wants to use it in a closed-source product instead, a
commercial licence is available on request from freallyproducts@gmail.com; it covers the author's own work
only, never third-party parts or the Freally names and icons. Versions published before 2026-12-04 stay
GPL-3.0-only. Code from others can't be merged until a contributor licence agreement exists
([`CONTRIBUTING.md`](CONTRIBUTING.md)).

## The design: no server (owner, 2026-12-03)

The owner, 2026-12-03: *"see if we can do another free alternative instead of
something i have to keep reminding myself to keep doing"*, *"as long as the subject
line, app name, image, etc. is the same on both and you at least auto-fill it for
them"*; the same in every app. Nothing to renew, pay for or keep running.

- **From the app, or from the site.** When an app shows an error message box or
  crashes, its Report button opens the product's report page on the public docs site
  (`https://freallyproducts.com/freally-<product>/report/`) with what it knows in the
  URL fragment (`p`, base64url JSON): where the code failed (`file:line:col`), what
  kind of error, the message, version, build, system, host, a crash id and the time.
  The page also works opened on its own, as a plain report with no facts.
- **Filled in, never sent.** The person adds what happened and the steps; the page
  (`site-kit/report-compose.js`) fills in **a GitHub issue** and **an email to
  `freallyproducts@gmail.com`** (in Gmail, or in their own mail app), with **the same
  subject** — `[Freally <App> <version>] Crash: <message> · R-XXXXXXXX` — and the
  same words in both. They read it, change what they like, paste a picture (the page
  shows them how), and send it themselves. The page talks to no server
  (`connect-src 'none'`).
- **The report's number** (`R-` and eight characters) comes from what the app sent,
  so the same report opened twice has the same number and its issue and its email
  pair up. The user's home folder's name is taken out of every detail before it
  leaves (`C:\Users\<you>\…`); a GitHub issue is public, and the page says so.
- **Where the issues go:** a public app's own repository (`"issues"` in its
  `publish.py` entry, added the day it goes public; Teleprompt's today); a private
  app's go to this public repository, `MikesRuthless12/freally-bugs`, since nobody
  else can file in a private one.
- **Fixed:** each fix goes into the product's `docs/bug-fixes.md` (what broke, the
  cause, the fix, the commit), part of its changelog.
- An `s` (the old HMAC signature) beside `p`, from an app not yet changed, is
  ignored: there is no server left to check it.

### Before 2026-12-03 (kept, no longer run)

The page posted to a Flask backend on the owner's free PythonAnywhere account, which
checked the app's HMAC signature, stored the report in SQLite, emailed a copy, and
was triaged in a local dashboard. The free app had to be renewed by hand every month,
and stopped on 2026-11-01. `backend/`, `dashboard/`, `deploy.py` and `live_check.py`
are kept as they were (nothing is deleted without the owner's word), and are not
deployed or used.

## Layout

| Path | What |
|---|---|
| `backend/` | ⛔ retired 2026-12-03 (kept, not deployed): the Flask app PythonAnywhere ran: `reports.py` (check, sign, store), `emailcheck.py`, `notify.py`, `flask_app.py`, `tests/` |
| `shared/email-cases.json` | the email rules' cases, shared by the backend and the report page |
| `deploy.py` | ⛔ retired 2026-12-03: uploaded the backend and its config, reloads, checks `/api/health` |
| `site-kit/` | the report page (`report.html`, `report.js`, `report-compose.js` — the subject, the body and the three links — and `report.css`; `emailcheck.js` is no longer loaded) and its 18 languages (`i18n/`), plus the holding page (`holding.html`, `holding.js`) for a product whose docs aren't built yet. The main site at the domain root is its own repository, `MikesRuthless12/freally-home`. Their icons are in `icons/<product>/` |
| `icons/make_icons.py` | every app's icon set from the owner's icon masters: Tauri desktop (png, ico, icns), the Windows Store tiles, Android, iOS and web favicons. It writes them into each app's repo and into the holding pages' icons. Run `python icons/make_icons.py` after a master changes |
| `publish.py` | rebuilds the public site repo (`mikesruthless12.github.io`, served at freallyproducts.com) from the main site's and each product's pushed branch plus the report kit, and pushes |
| `dashboard/` | ⛔ retired 2026-12-03: the triage dashboard: `dashboard.py` serves it on 127.0.0.1; triage keeps the report locally, writes Fixed into the product's CHANGELOG.md, and deletes it from the server |
| `live_check.py` | ⛔ retired 2026-12-03: filed a signed report per product on the live server, proves a tampered one is refused, deletes them |

## Secrets — never in this repository

Since 2026-12-03 the report path needs none. The retired backend's are kept:
`~/.freally-bugs/secrets.json` (the owner's: PythonAnywhere username and API token,
Gmail app password, the inbox for copies) and `~/.freally-bugs/keys.json` (made by
`deploy.py`: one HMAC key per product, the admin token, the salt). The server's copy
is `~/freally-bugs-config.json` in the PythonAnywhere home directory.

## Running it

```
python -m venv .venv
.venv\Scripts\python -m pip install flask pytest requests
.venv\Scripts\python -m pytest tests backend/tests dashboard/tests -q
node --test site-kit/
.venv\Scripts\python publish.py          # the docs sites + report pages
```

Nothing to renew: since 2026-12-03 no report goes through a server.
