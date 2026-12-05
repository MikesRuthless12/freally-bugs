# Legal review — Freally Bugs

Kept under the owner's rule *Always legal, always disclosed* (2026-11-30). Claude is not a lawyer: this records what was checked, against which licence or rule, and what was done. It is clean by construction: the owner's own work, others' only under a licence that already allows the GPL-3.0 and so the AGPL-3.0 (§ 13 of both), everything disclosed.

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
| The Freally names, marks and product icons | kept back | the owner's brand: `TRADEMARKS.md` (AGPL-3.0 § 7(e)) |
| The product signing keys, the admin token, the Gmail app password, the PythonAnywhere token | never in the repository | kept in `~/.freally-bugs/` on the owner's machine; each value checked against the whole pushed history on 2026-12-03: none is in it |

## The history (every pushed commit, every branch)

- **Removed from every commit on 2026-12-01, the owner's yes:** `.claude/skills/dark-luxury-design/` (a downloaded design skill with no licence and no author); the old intro scenes, their `intro.wav` sounds and `music.json` melodies (made from purchased sample packs, whose terms do not allow them in software or a public repository), and the tools that composed them. The tools named the producers whose styles the beats imitated; with them gone, no real artist's or producer's name is left. The owner's personal Gmail was rewritten to `freallyproducts@gmail.com` the same day. Verified bundles of the repository as it was are kept on the owner's machine (`Havoc Software\_rewrite-backups\2026-12-01\`).
- **Checked across the whole pushed history (2026-12-03):** no secret or key (15 patterns, plus every real value in `~/.freally-bugs/`); no personal data beyond the owner's commit email, which he has said may be public (2026-11-30); no sample-pack name; no real artist's or producer's name (the 2,352 names of MIDI Master's former roster, exact case: the only matches are ordinary words, "Steps", "Problem", "112" as a pixel size and "Havoc" as the workspace's folder); no sound, video or MIDI file in any commit.
- The owner's Windows user folder appears in paths in a few notes; it is in the public `freally-os` too.

## The licence: AGPL-3.0-only, with a commercial licence on request (2026-12-04)

- **What changed.** From 2026-12-04 the project's own code is under the GNU Affero General Public License,
  version 3 only (`LICENSE`, the text as gnu.org serves it). Every version published before then stays GPL-3.0-only, as it was published (the section below). The author also offers a closed-source
  commercial licence on request (freallyproducts@gmail.com), for anyone who wants to keep their changes
  closed; the kits and tools itself stays free for everyone. The owner's words: *"i want to ensure that anyone can
  modify it, but if they do they have to share their code"*; *"if they want my version then they have to
  contact me and buy a license from me"*; *"i am never planning on selling it"*; and for every repository,
  public and private: *"i want all my repos, public and private to adopt this dual-licensing"*.
- **Who can relicense.** Only the copyright holder. Every commit in this repository's history is the owner's
  (under his two author names) or written by Claude at his direction; no outside contribution has been merged.
  Checked 2026-12-04: of the 227 commits on every branch, 225 are authored by Mike Weaver and 2 by Claude at his direction; the only co-authors are Claude models.
- **Outside contributions.** None accepted without a contributor licence agreement, since the commercial
  licence needs the author to hold the copyright of all of the code (`CONTRIBUTING.md`, said in the README).
  There is no CLA yet, so pull requests are closed unmerged and the change is asked for as an issue.
- **AI-written code (an open question, disclosed).** Much of the code was written by Claude (an AI) at the
  owner's direction. The US Copyright Office's report of 29 January 2025 (*Copyright and Artificial
  Intelligence, Part 2: Copyrightability*) says copyright needs human authorship: purely AI-generated
  material is not protected, prompts alone generally don't make one its author, and a human's creative
  selection, arrangement and changes can be (upheld in *Thaler v. Perlmutter*, D.C. Cir., March 2025). How
  far the owner's own authorship reaches in this repository is unsettled. It bears on how far the AGPL (or
  a commercial licence) can be enforced, not on anyone's right to use the code. So a commercial licence is
  offered *as is*, says the code was written with AI assistance under his direction, and promises no more
  than he holds; his direction and decisions are recorded in the roadmaps, handoffs and commits.
- **Third-party parts** keep their own licences (`THIRD-PARTY-NOTICES.md`); a commercial licence covers the author's own code
  only, and never the Freally names or icons (`TRADEMARKS.md`, AGPL-3.0 § 7(e)). Every dependency's licence
  is one the AGPL-3.0 can include (GPL-3.0 code may be combined with it under § 13 of both). `window-picture` (the crate the apps pin by tag) says AGPL-3.0-only from its next tag; the apps' pins on `window-picture-v1`/`-v2` stay GPL-3.0-only until they re-pin, which the AGPL can include (§ 13). The kits the apps sync carry this licence with them.
- **Where it is said:** `LICENSE`, the manifests (`AGPL-3.0-only`), the README's top line and its *Licence*
  section, `CONTRIBUTING.md`, `TRADEMARKS.md`, `THIRD-PARTY-NOTICES.md`, `window-picture/Cargo.toml` and the published sites' README (`site-kit/pages-README.md`), and the changelog.

## The licence before 2026-12-04

GPL-3.0-only since 2026-12-03 (`LICENSE`, `README.md`). Free, forever.

## The owner's personal addresses out of the history (2026-12-05)

- Rewritten on 2026-12-05 at the owner's word (*"let's go ahead and do the scrub for all my apps that are public ONLY right now for my personal email addresses"*; his rule of that morning: only freallyproducts@gmail.com appears in any repository). Every pushed branch and tag (`main`, `site-kit/still-wordmark`, `wip/publish-eight`, `report-v1`, `window-picture-v1`, `window-picture-v2`; 120 commits): the author and committer address that was his GitHub account's personal one (236 entries) is now freallyproducts@gmail.com. The tags moved with their commits (`window-picture-v1` 8953980 → c8a888c, `report-v1` 09cab68 → ccf6c50); Capture and Teleprompt pin the new ids, and File Manager and Sourcerer move theirs in their own sessions. The files of every commit are unchanged; every commit id changed. The old history is kept as a verified bundle on the owner's PC (`_rewrite-backups\2026-12-05\address-scrub\`), never published, with a map from old ids to new. Every local copy on his PC was rewritten the same way and checked to carry no address, so nothing pushed later can bring one back. GitHub may keep the old commits reachable by their exact id for a while; nothing links to them, and there are no forks.
