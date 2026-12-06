# Freally Bugs — handoff

## ⛔⛔ NEXT SESSION, FIRST TASK — 2026-12-05 night: the whole codebase and every branch, checked for patents, copyright and trademarks (the owner's word)

The owner, 2026-12-05 (in Freally Wavelyne's chat): *"i also need to do it for "Takelight and Capture" in their handoff as the first task and for any future tasks to ensure that i am not copying anyone's exact work"*, *"or getting copyright claims/patent claims against me"*. The same night, through Freally OS's session: run a full patent, trademark and copyright check across the **entire codebase and its repository (every branch, public or private)**, and its website pages, under his global rule *Nothing of anyone else's*. Do it **before any other task**, *NOTHING MOVES WHILE IDLE* included.

1. **Patents: every feature and every technique,** not a sample.
   - List the app's features from its code, then search each one on Google Patents: granted and pending applications, US, EP and the other offices.
   - Read every near hit's independent claims, word for word, and by equivalent.
   - A live patent whose claim reads is never a question for him: change the feature until no claim reads, or take it out. Each change gets a test watched failing on the old code first, and he is told.
   - A reading that turns on how far a claim reaches (a construction question) goes to him in chat, with your recommendation.
   - Expired or lapsed patents are free: record the expiry.
2. **Copyright: every file that is not his own,** in every branch's history as well as the tip.
   - That means code, fonts, images, icons, audio, presets, data sets, word lists, test vectors and fixtures, documentation text, and any score or edition.
   - Each must carry a licence that allows the project's licence, and be credited in `THIRD-PARTY-NOTICES.md`; or it comes out.
   - Nothing copied from another product: code, text, art, names or sounds.
3. **Trademarks:** another's name only as a plain, factual mention ("loads VST3 plugins", "ASIO driver"). That rules out product, device, preset or style names built on a brand: no *"… -style"*, no model numbers used as names. Each of his own product names is checked on the USPTO's free search.
4. **The register:** every item goes into `docs/legal-review.md` as **cleared / changed / flagged**, with the patent numbers and their status (active to YYYY-MM-DD, expired, lapsed, pending), the licence of every outside file, and the date. Then tell him what was found, in plain words.

**⛔ The plan is checked too, before anything is built** (the owner, the same night: *"it needs to check the roadmap and the build-prompts-guide, and ensure that all 6 of those repos have them"*, for the six products on freallyproducts.com, *"including the OS"*). This project's roadmap and build-prompts-guide are part of this first task. Every task and prompt in them not yet done is checked the same way: what it will build, against patents, copyright and trademarks. An item that would read on a live patent, copy someone's work, or use a brand as a name is changed in the plan before any of it is built, and the register says so. ⚠ If this project's roadmap or its build-prompts-guide is missing or only a backup, tell the owner first: the check needs both.

⚠ **This repository's own reach** (the owner, the same night: *"and any of the "freally bugs", "freally" other public repos that have to do with those 6 products and the web site"*):
- the kits it cuts and syncs into every app (cursor, plot, intro, EULA, site, UI);
- `publish.py`;
- the report page;
- the public repositories it publishes to: `mikesruthless12.github.io` (the docs sites) and the `MikesRuthless12` profile README.

Every font, icon, image and script in them is credited, and every brand mention is factual.

**How (what worked in Freally Wavelyne and Freally OS that night):**
- Search in his Chrome on patents.google.com. A same-origin `fetch('/xhr/query?url=…&exp=')` returns the results as JSON.
- Each patent's own page, `https://patents.google.com/patent/<NUMBER>/en`, is plain HTML. It holds the status line and the claims (`div.claim`; the independent ones carry no `claim-ref`).
- Freally Wavelyne's `docs/legal-review.md` *Patents* row is a worked example. Four reads were changed there that night: Landr US 9,304,988, Ubisoft US 9,132,348, Sunhouse US 10,283,101 and Apple US 8,759,658.
- ⚠ **Sunhouse's US 10,283,101 B2** (in force to 2035-09-25) claims an audio event classified by comparing its features with stored ones. The owner read it strictly: no drum piece, chord or key is named from audio. Check every classifier against it.
- ⚠ **Microsoft's US 9,171,386** (to 2034) matters if the app renders sub-pixel text on the GPU itself; a browser engine's own text rendering is the engine's.

**⛔ Before any new task list is started, every item on it is checked first** (the owner, the same night: *"i want to do the checks before it starts the entire task list when you first create a task-list of new items because code is done by roadmap tasks, which are built by my build-prompts-guide tasks"*). When a session first makes a task list of new items (from the roadmap, whose tasks come from the build-prompts-guide), it checks every item before beginning any:
- what the item will add copies no one's exact work (code, text, art, sounds, data, names);
- its technique practises no live patent: searched and read, the result in the register;
- another's trademark appears only as a factual mention.

An item a live patent reads on is redesigned in the plan, or dropped, before code. Each task's *Verify* still names its check (the global rule *Nothing of anyone else's › Checked before every task list*).

## ▶▶▶ NEXT SESSION, FIRST — 2026-12-01 (from the Havoc Software session)

Read **`Havoc Software\HANDOFF.md` › *HANDOFF 2026-12-01*** first: the fleet-wide part (the intros, free forever, what was published and pushed). This app's part:

- **The intro-kit:** a per-app hold for the icon (each app's old intro length: Wavelyne 8,409, MIDI Master 8,127, Sourcerer 8,127, File Manager 8,020 ms) in place of the fixed `STILL_MS = 900`, then re-sealed and synced.
- **The old scenes** are in the commit before `202f242`, for each app's later remake from its own sounds.
- **The site kit `c614a57bcfa3`** (today): free forever; the seal and sync leave `.recovered-partial` files alone. `publish.py` takes Wavelyne from `recovered/integrate-m12-14` and the OS site from `Freally OS Site`.

---

