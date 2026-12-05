# Bug fixes: Freally Bugs

Every bug fixed in Freally Bugs, newest first: what broke, why, and how it was fixed, in the
words of the commit that fixed it, with its hash and date. Part of the changelog.

Gathered from the history by Freally Bugs' `fixes/harvest.py` (the owner, 2026-12-03:
*"i need all my repos/apps bug fixes to be somewhere and how i fixed them, like the
cause and everything as a part of my changelogs"*). It is run again after each fix;
a fix's commit says what broke, why, and how it was fixed.

12 fixes, the newest on 2026-12-04.

## 2026-12

### Intro kit: the logo is 470 px in any window, never a share of it (found switching File Manager, 2026-12-04)

`e2a057f`, 2026-12-04

intro window covers the whole monitor, so its logo would have been about
1,600 px wide instead of every Freally intro's 470 px. The frame is now
min(470px, 84vmin): 470 px in any window large enough, smaller only in a
window under 560 px. Its test, watched red first, pins it.

### harvest.py --with: a product's bug fixes carry its stock plugins', from their own histories (the owner, 2026-12-04)

`d4f38fd`, 2026-12-04

The owner: MIDI Master and Takelight become Freally Wavelyne's stock
plugins, Handscore and Unloop fold into it, and Wavelyne's product page
carries their bug fixes ("i want the main "freallyproducts.com" website
to inherit the bug fixes and everything that midi master and takelight
have had/will have, but through wavelyne"). Their past fixes stay in
their own private histories, so --with "<Product>=<repo folder>" gathers
them into the host's file, newest first with its own, each marked in its
heading and hash line; --redact covers them too.

Also: a stray option (--help) now prints the usage instead of being read
as a folder (it ran git in a folder called --help).

Tests: test_a_product_lists_its_stock_plugins_fixes_from_their_own_histories
(red first: harvest() took no extra) and the list wording. 7 passed. A
dry run over Wavelyne with the four: 335 fixes (MIDI Master 139,
Takelight 15, Handscore 31, Unloop 27).

### fixes/harvest.py: every repo's bug fixes from its history, in its docs/bug-fixes.md (the owner, 2026-12-03)

`24444de`, 2026-12-03

The owner: "i need all my repos/apps bug fixes to be somewhere and how i fixed
them, like the cause and everything as a part of my changelogs".

A fix is told by its subject (fix, bug, crash, panic, regression, owner's bug,
Gemini's review, a red test) or by a Bug-fix: line; bookkeeping that mentions
fixes (Roadmap, Docs, Site kit, Merge, Publish, Handoff) is not one. Each entry
keeps the commit's story without its trailers, cut at a paragraph past 1,200
characters, with where the rest is. --redact takes former roster names out,
from the private list (never in a repository): names of two words or more
with a capital, ids only as code, so everyday words stay. --out for Flipcopy,
whose docs/ is its site's repository.

Tests first: test_harvest.py failed before the tool existed; tests 8 passed.
Run over all 17 repositories: 729 fixes, every file scanned clean before its
commit.

### Freally Bugs is free software: GPL-3.0-only, the brand kept back, every third party credited, the legal review written (owner, 2026-11-30 / 2026-12-03)

`669446d`, 2026-12-03

The owner: every repo goes public under GPL-3.0, one by one, once its
audit is clean (2026-11-30); "whatever you need to do ... whether it's
making all my repos public" (2026-12-03).

- LICENSE: the GNU GPL v3 text (sha256 3972dc97..., the fleet's).
- TRADEMARKS.md: the Freally names, marks and product icons stay his
  (GPL-3.0 section 7(e)).
- THIRD-PARTY-NOTICES.md: Inter and JetBrains Mono (OFL-1.1, texts
  beside them), Anthropic's frontend-design skill (Apache-2.0).
- docs/legal-review.md: the register and the history audit of
  2026-12-03 (pushed refs: no secret, no key or token of
  ~/.freally-bugs, no personal data beyond his commit email, no pack
  name, no real name, no media).
- README: says so.

### Kits: Gemini's kit findings, held for the Freally OS soak, fixed (site kit 75861b2a6fdb, cursor kit ae6e8fc4d6f8, intro kit 59ff32a2f633)

`006ea31`, 2026-12-03

The soak came off the owner's list on 2026-12-03, so the kit changes it
held go ahead. Every fix has its test, watched failing first.

(the rest: `git show 006ea31`)

### Bug reports: every product's report is mailed; a line break reaches no header (Gemini's review, B-1, B-2)

`4f1af9d`, 2026-12-02

- notify.send_pending walked its own four-product list, so reports for Sourcerer,
  Teleprompt, File Manager, Capture, Handscore and Takelight were stored and never
  mailed to the owner. The list now names all ten the server takes, and a test
  holds it to reports.PRODUCTS.
- The Subject took the report's version, error type and message as they came. A
  line break in any of them made EmailMessage raise a ValueError nothing caught,
  and every later report and admin listing failed with it until the row was
  cleared. Each part is now one line (whitespace runs, line breaks included,
  become one space), so no header can be broken or added.

Test: every product the server takes is mailed; a line break in a report reaches
no header (both watched failing first; the second with the ValueError). Backend 60
of 60 and dashboard 14 of 14 (pytest in a scratch virtualenv: the reinstall left
none). Reviewed by Claude (simplify, code review, security review) before this
push.

### The intro demo server answers only this machine (Gemini's review, S-4)

`78f28bb`, 2026-12-02

demo/serve.mjs serves the Havoc Software folder on 127.0.0.1 so the demos load as in an
app, but it answered any Host, so a page elsewhere could rebind its own domain to
127.0.0.1 and read the folder, .git included. It now answers only 127.0.0.1:<port> and
localhost:<port> (403 otherwise), never a dot-folder or dot-file (.git, .env), and only
the file types a demo loads (no octet-stream fallback).

Not part of the kit: kit/ alone is sealed and synced, so no app and no site changes.

Test: demo/serve.test.mjs, watched failing first (a rebound name was served); the
kit's own tests 3 of 3. Reviewed by Claude (simplify, code review, security review)
before this push.

### Bug-report service and tools: the rest of Gemini's security findings, and two missing dashboard tabs (2026-12-02)

`807482c`, 2026-12-02

- S-2: a report's payload refuses NaN and Infinity. Python's json reads them, and NaN
  compares false both ways, so a signed "time": NaN slipped past the replay window and
  stored non-standard JSON.
- S-3: the dashboard's Contact link encodes the address: an address may hold ?, & and
  =, which let a reporter add recipients, a subject or a body to the owner's reply.
- S-5: the no-downloads gate reads published Markdown and SVG too. Scanned tonight:
  no site's publishable .md or .svg holds a download link (Freally OS's site skipped,
  it is soaking).
- S-7 (partly): every dashboard response sends Referrer-Policy: no-referrer, since the
  page's address carries the run's key. Not done: scrubbing the key from the address,
  which would make a reload of the local page answer 403.
- S-8: deploy.py stops if PythonAnywhere refuses force_https, instead of carrying on
  over plain HTTP.
- The dashboard had no tab for Freally Handscore and Freally Takelight, whose reports
  the backend has taken since 2026-10-14 (a test said so, red until now).

(the rest: `git show 807482c`)

### Bug-report server: refuse an oversized body before reading it (Gemini's review, S-1)

`340d20a`, 2026-12-01

POST /api/report parsed the whole request body as JSON before reports.check() applied
its 8 KiB payload limit, so an unauthenticated multi-hundred-MB body was buffered and
parsed first. Flask's MAX_CONTENT_LENGTH is now 64 KiB: such a body gets 413 unread.
It is the only route that reads a body.

Test: an oversized request is refused with 413 (watched failing first); backend tests
57 of 57 green. Not deployed: deploy.py waits for the owner.

## 2026-10

### Freally Takelight files crash reports: its slug on the backend

`3f2cb3f`, 2026-10-14

Owner, 2026-10-14: "register + deploy". takelight joins PRODUCTS;
deploy.py made its key (keys.takelight.k1, no existing key changed),
uploaded the backend and reloaded it, and live_check.py stored, refused a
tampered copy of, listed and deleted a signed report for every product,
takelight included. Backend tests: 56 passed.

### Freally Handscore files crash reports: its slug on the backend

`3761989`, 2026-10-13

Owner, 2026-10-13: "do the crash-report key". handscore joins PRODUCTS;
deploy.py made its key (keys.handscore.k1, no existing key changed),
uploaded the backend and reloaded it, and live_check.py stored, refused a
tampered copy of, listed and deleted a signed report for every product,
handscore included. Backend tests: 56 passed.

### The Freally bug-report backend: signed reports, four SQLite databases

`14dc643`, 2026-10-01

Reports come only from an app's error box or crash, signed with
HMAC-SHA-256 over the app's facts; one SQLite database per product on
the owner's free PythonAnywhere account; a copy emailed to the owner;
deleted from the server once triaged. 56 tests; live_check.py proves
the deployed server end to end.
