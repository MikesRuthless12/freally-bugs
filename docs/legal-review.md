# Legal review — Freally Bugs

Kept under the owner's rule *Always legal, always disclosed* (2026-11-30). Claude is not a lawyer: this records what was checked, against which licence or rule, and what was done. It is clean by construction: the owner's own work, others' only under a licence that already allows GPL-3.0, everything disclosed.

## The register (2026-12-03)

| What | Verdict | Why |
|---|---|---|
| `backend/` (the bug-report service), `dashboard/`, `publish.py`, `deploy.py`, `live_check.py` | cleared | the owner's own code; Flask and Requests are installed, not shipped. The backend, dashboard, `deploy.py` and `live_check.py` are retired since 2026-12-03 (kept, not deployed) |
| The report page with no server (`site-kit/report-compose.js`, `report.js`, `report.html`; 2026-12-03) | cleared | the owner's own code. **Data and privacy:** the page sends nothing and talks to no server (`connect-src 'none'`); it fills in a GitHub issue and an email, which the person reads, may change, and sends themselves. Their home folder's name is taken out of every detail first, and the page says a GitHub issue is public. **Platform terms:** GitHub's documented new-issue link (`/issues/new?title=&body=`), Gmail's compose link and a standard `mailto:` link, each opened by the person: no account of theirs is used for them. The report number is the owner's own FNV-1a hash |
| `site-kit/` (every Freally site's shell, its builder, its pages and strings) | cleared | the owner's own code and words; its two typefaces under OFL-1.1 with their texts (`THIRD-PARTY-NOTICES.md`) |
| `window-picture/` (2026-12-03) | cleared | the owner's own code: a few Win32 calls (Microsoft's documented `PrintWindow`, `GetDIBits` and clipboard functions) declared by hand, no dependency. **Data and privacy:** it copies the app's own window, never the screen, to the person's own clipboard, only when they press Report; nothing is sent |
| `site-kit/test-site/` | cleared | the sources of the owner's own home page, freallyproducts.com, as the kit's test fixture |
| `cursor-kit/`, `plot-kit/`, `eula-kit/`, `ui-kit/`, `intro-kit/` | cleared | the owner's own code. The intro kit is the engine only since 2026-11-30: no scene, music or sound |
| `icons/`, `site-kit/art-src/`, the kits' art | cleared | the owner's own drawings and renders |
| `.claude/skills/frontend-design/` | cleared | Anthropic's, Apache-2.0, its `LICENSE.txt` beside it (compatible with GPL-3.0) |
| The Freally names, marks and product icons | kept back | the owner's brand: `TRADEMARKS.md` (GPL-3.0 § 7(e)) |
| The product signing keys, the admin token, the Gmail app password, the PythonAnywhere token | never in the repository | kept in `~/.freally-bugs/` on the owner's machine; each value checked against the whole pushed history on 2026-12-03: none is in it |

## The history (every pushed commit, every branch)

- **Removed from every commit on 2026-12-01, the owner's yes:** `.claude/skills/dark-luxury-design/` (a downloaded design skill with no licence and no author); the old intro scenes, their `intro.wav` sounds and `music.json` melodies (made from purchased sample packs, whose terms do not allow them in software or a public repository), and the tools that composed them. The tools named the producers whose styles the beats imitated; with them gone, no real artist's or producer's name is left. The owner's personal Gmail was rewritten to `freallyproducts@gmail.com` the same day. Verified bundles of the repository as it was are kept on the owner's machine (`Havoc Software\_rewrite-backups\2026-12-01\`).
- **Checked across the whole pushed history (2026-12-03):** no secret or key (15 patterns, plus every real value in `~/.freally-bugs/`); no personal data beyond the owner's commit email, which he has said may be public (2026-11-30); no sample-pack name; no real artist's or producer's name (the 2,352 names of MIDI Master's former roster, exact case: the only matches are ordinary words, "Steps", "Problem", "112" as a pixel size and "Havoc" as the workspace's folder); no sound, video or MIDI file in any commit.
- The owner's Windows user folder appears in paths in a few notes; it is in the public `freally-os` too.

## The licence

GPL-3.0-only since 2026-12-03 (`LICENSE`, `README.md`). Free, forever.
