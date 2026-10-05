# Porting a Freally site onto the site kit

The owner, 2026-10-04: *"ensure all docs sites are the same across the board, no difference in any of them unless there is no changelog or no features or documentation page associated with that exact app"* — built from the Dark Luxury design (`Freally Flipcopy/.claude/DESIGN.md` + `SKILL.md`) **in the Freally lime instead of amber**, modern, sleek, futuristic. Every site keeps its **Features page with the comparison against commercial apps** (what each app has at v1.0.0).

**The reference port is Freally Flipcopy's site:** `Freally Flipcopy/docs/{site.json,src/*.html,i18n/**}`. Read it first and copy its shape.

## What the kit is

`Freally Bugs/site-kit/kit/` is copied **whole and byte-identical** into every site's `docs/kit/` by `node "<Freally Bugs>/site-kit/sync-kit.mjs" "<site docs dir>"`. It holds `kit.css`, `kit.js`, the fonts (Inter, JetBrains Mono — SIL OFL, self-hosted), the SVG art, the family icons, the kit's own strings in 18 languages (`kit/i18n`) and the builder `kit/build.mjs`.

⛔ **Never edit anything under a site's `kit/`.** `build.mjs --check` and publish.py refuse a kit that differs from its manifest. If the kit lacks something you need, STOP and report it — do not fork CSS, do not add a site stylesheet, do not add inline styles or scripts.

## What a site supplies

```
docs/site.json                 the product (see Flipcopy's)
docs/src/index.html            home: <kit-hero> then <kit-section>s
docs/src/features.html         <kit-head> then <kit-stats>/<kit-section>s — MUST include the comparison table
docs/src/documentation.html    <kit-head> then <kit-manual> (sections with <h2 id data-i18n>), or <kit-manual src="manual.md">
docs/src/roster.html           (MIDI Master only)
docs/ladder.json               {"rungs":[{"version","state":"done|planned|goal|later","summary"}]} — the road to 1.0
docs/i18n/<code>.json          the site's own strings, 17 languages (en.json is GENERATED from the pages)
docs/i18n/changelog/<code>.json  the changelog's blocks, 17 languages (en.json GENERATED)
docs/i18n/manual/<code>.json   (only with <kit-manual src>) the manual's blocks
```

`node docs/kit/build.mjs` writes `index.html`, `features.html`, `documentation.html`, `changelog.html` (and `roster.html`), `i18n/en.json`, `i18n/<code>.js`, `search-index.js`. `--check` writes nothing and fails on drift, a missing translation, a broken link, an inline script or a third-party URL.

`site.json` fields: `product` (slug: `midi-master|flipcopy|oscillate|unloop|sourcerer|teleprompt|file-manager|capture`), `name`, `icon` (a square PNG in docs/, ideally the same green icon the site already uses at 96px+), `pages` (any of `index, features, documentation, roster, changelog`), `changelog` (path to the Markdown, relative to docs/), `ladder`, `chips` (strings; `@key|English` for a translatable one), `strings` (`site.tagline`, `site.description`, `footer.licence`, `footer.yours` — English), optional `version` (when there is no ladder), `scripts` (`{"roster": ["roster.js"]}` — a site-specific script for a special page only).

## Components (all in Flipcopy's port)

- `<kit-hero><kit-headline data-i18n-html="hero.headline">…</kit-headline><kit-lede data-i18n="hero.sub">…</kit-lede></kit-hero>` — the headline contrasts by COLOUR not weight: `<span class="hl-muted">supporting words</span> <span class="hl-bright">key words</span>`, optionally a cycling phrase `<span class="cycle" data-cycle="hero.cycle" data-words="A.|B.|C.">A.</span>` (translations: the same span without data-words; `hero.cycle` = `A.|B.|C.` per language, whole phrases so grammar holds).
- `<kit-head><kit-lede data-i18n=…>…</kit-lede><kit-fineprint data-i18n=…>…</kit-fineprint></kit-head>` — every non-home page. The headline is the kit's (the same on every site).
- `<kit-section id="…" label="kit.label.overview">` — prefer the kit's labels: `overview, inAction, inside, numbers, compare, principles, roadmap, honesty, limits, free, howItWorks, screens, privacy, styles, products, about, formats, shortcuts`. Only if none fits: `label="mysite.label.x|English"`.
- Inside a section: `<h2 data-i18n=…>`, `<p class="lead">`, `<div class="split">…<figure class="split__art"><kit-art name="…"></kit-art></figure></div>`, `<div class="cards">` of `<article class="card"><div class="card__media"><kit-art name="…"></kit-art></div><div class="card__body"><h3>…</h3><p>…</p></div></article>` (`cards--2`, `cards--4` variants; a card without media is fine), `<div class="notes">` of `<article class="note"><h3><kit-icon name="…"></kit-icon><span data-i18n=…>…</span></h3><p>…</p></article>`, `<div class="callout-band">`, `<p class="fineprint">`, `<div class="stories">` (videos).
- `<kit-stats>` of `<div class="stat"><span class="stat__num" data-countup="1648">1,648</span><span class="stat__label" data-i18n=…>…</span></div>` — REAL numbers only.
- `<kit-ladder></kit-ladder>` — the road to 1.0 from ladder.json (its summaries become `ladder.rung.<version>` keys).
- The comparison: `<div class="table-wrap" role="region" tabindex="0" aria-labelledby="compare-table"><table class="compare" id="compare-table">`, our column `class="ours"`, cells `<td class="yes|no|part|unknown"><span class="mark"><span class="visually-hidden" data-i18n="…legend.yes">has it</span></span><span class="cell-note">…</span></td>`, prices `<td class="price">$699</td>`, then `<ul class="legend">` with `<span class="mark mark--yes"></span>` etc. No ✓ ✗ characters, no emoji.
- Art names: `wave notes circuit nodes particles rings horizon stack shield globe spectrum knob faders tree lines lens index signal layers tracks chat` (see `kit/art/`). Icons: see `kit/icons.mjs`.
- Every section, card and note gets its reveal animation automatically.

## Rules that do not bend

- Dark only. No downloads, no download link or page, anywhere ("There are no downloads yet" is the kit's). Ladder pills say "Done" (the kit's word, translated). Free today / future versions may be sold (the kit's `kit.price`) — never "free forever". No invented numbers, testimonials or "all systems operational".
- **Keep the site's existing keys and translations wherever the English is unchanged** — reuse them; do not re-translate what exists. Every new key gets real translations in all 17 languages (ar de es fr hi id it ja ko nl pl pt-BR ru tr uk vi zh-CN) — no English placeholders, no machine-garbage, keep `<code>`, links and `<span class="hl-…">` markup intact.
- The changelog's translations: blocks are keyed `changelog.` + first 12 hex of sha256(the block's Markdown) — the same scheme Flipcopy, Teleprompt, Sourcerer, File Manager and Capture already use. A site with another scheme maps its old translations onto the new keys by matching the English. The changelog's preamble (before the first `##`) is not shown.
- Never write the pack names (see CLAUDE.md). Never a copier maker's trademark.
- Remove what the kit replaces: the old `styles.css`, `site.js`, `search.js`, `i18n.js`, generated `i18n/*.js` from the old scheme, old per-language page copies — whatever the site's old build produced.
- Replace the repo's site scripts so they call the kit: `site:build` → `node docs/kit/build.mjs`, `site:check` → `node docs/kit/build.mjs --check`; update or rewrite the repo's site tests so they pass against the kit's output and still guard the owner's rules (no downloads, dark only, 18 languages, Done pills, free-today wording). Every node gate the repo's CI runs over docs/ must stay green.
- Work in a worktree under `C:\Users\miken\freally-worktrees\` (never the scratchpad); `git add -A` as you go; never junction node_modules.
- Commit with a message ending ` [skip ci]` and the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. **Do not push** — the lead reviews and pushes.
