# The Freally cursor kit

The fleet's cursor, in every Freally app and on every Freally site: a ring with a dot at its heart. The owner asked for it on 2026-10-23, from four messages:

- *"the circle with the dot in the middle where the dot moves to the bottom left of the circle if that's the direction your mouse is going or the top right if that's the direction your mouse is going"*
- *"when you go to hover over a button the cursor gets a little bigger"*
- *"when you click somewhere with the dot, the circle gets a little smaller so it looks like you've clicked something and then goes back to its regular size"*
- *"i only want it to do this where the regular cursor goes … for stuff like the "BPM" selector where it has the up and down arrow cursor or the "[" or "]" for the resizing of different notes … i want those to stay like that"*

It was made in Freally Flipcopy first. Every other app copies it as it is, from here.

## What it does

- **The dot is the pointer's hotspot**, drawn exactly where the pointer is, so aiming stays pixel exact.
- **The ring trails the dot**, time based (`FOLLOW_MS`, 70 ms), and is clamped so the dot never leaves it. Moving down and left, the dot rides in the ring's lower left; moving up and right, its upper right.
- **Over something to press, the ring grows** (`HOVER`, ×1.45, with a faint fill). That means anything the page draws the hand on, plus buttons, links, labels, tabs, switches, options, sliders and `[data-cursor="hover"]`, unless disabled.
- **Pressed, the ring shrinks** (`PRESS`, ×0.78). It then comes back, after at least `PRESS_MIN_MS` (140 ms), so even a quick click shows.
- **It replaces only the arrow and the hand.** It reads the cursor the page asks for under the pointer. Every cursor that means something stays the system's, and the ring and dot step aside. That covers:
  - the resizes: a BPM field's `ns-resize`, a note's edges, a splitter's `col-resize`;
  - `crosshair`, `grab` and `grabbing`, `text` and `not-allowed`;
  - a drawn `url(…)` cursor;
  - the text cursor in a field.

  `data-cursor="native"` keeps a whole region on the system's cursor.
- **The system's arrow and hand never show, not even for a frame.** The owner, after trying it: *"you can see the actual regular mouse cursor for a brief second, and i want it to render the new mouse cursor as quick as possible"*. The browser picks the cursor *before* the page hears the pointer move, so nothing waits for the pointer:
  - from the mount on, `<html>` carries `freally-cursor-on`, kept when the pointer leaves the window, so its return shows the ring first;
  - the page's own rules that ask for `pointer` or `default` are taken over in place (`takeRules`: `cursor: none` plus `--freally-cursor-asked: hand|arrow`, in the same place, at the same specificity and importance, so every cursor that means something still wins). A stylesheet added later is taken before the pointer reads it, and the unmount puts every rule back;
  - the browser's own arrow and hand (buttons, form controls, labels, links) give way in `cursor.css`;
  - the ring is drawn at the pointer in the very frame it appears, and `pointerrawupdate` feeds the dot the newest position.

  So mount it at the entry, before the first render, and ask for the arrow and the hand in stylesheets. An inline `style.cursor` is caught only by a per-element mark, a frame late. A touch or a pen hands every cursor back to the system.
- **It costs nothing at rest.** The frame loop runs only while the ring is catching up.
- **It reads the cursor again when it changes.** A cursor the page changes under a still pointer (a class or an inline style on the element or any parent) is read on the next frame.
- **It only takes over where it should:**
  - mouse only, never touch or pen;
  - never in forced colours, where the system's cursor is the accessible one;
  - reduced motion (`html[data-motion='reduce']`, the system's setting, or an app's own `reducedMotion`) drops the trail and the easing.
- **Its colour is Freally green:** an app's `--color-primary-ink` (the lime on dark, the icon's shadow green on light), or a site's `--accent`. `--freally-cursor-color` overrides both.

## The files

| File | What |
|---|---|
| `kit/cursor.js` | The cursor: an ES module (`mountCursor`, plus the pure pieces the tests pin: `cursorKind`, `follow`, `reachOf`, `isPressable`, `isEditable`) |
| `kit/cursor.css` | Its look, and the rules that hide the arrow and hand where it stands in |
| `kit/cursor.d.ts` | Its types, for TypeScript apps |
| `kit/manifest.json` | Each file's sha256 and the kit's version |
| `site/` | The sites' copy, made at every seal: `cursor.js` as a classic script that mounts itself, and `cursor.css` |
| `check-cursor-kit.mjs` | The gate every app runs, copied into its `scripts/` |
| `sync-kit.mjs` | Seals the kit, and copies it into apps |

## Adopting it in an app

1. `node "Freally Bugs/cursor-kit/sync-kit.mjs" "<web UI root>"`. The web UI's root is the folder holding its `src/` and `scripts/`: the repo for Flipcopy, Takelight, Handscore, MIDI Master, Oscillate and Unloop; `ui/` for Capture and Teleprompt; `apps/freally-ui/` for File Manager and Sourcerer. This writes `src/cursor-kit/` and `scripts/check-cursor-kit.mjs`.
2. Mount it once, at the entry, outside anything scaled. The overlay is `position: fixed` on `<body>`, so never scale `<html>` or `<body>`:

   ```ts
   import { mountCursor } from './cursor-kit/cursor.js';
   import './cursor-kit/cursor.css';

   mountCursor({ reducedMotion }); // the app's own reduced-motion check, if it has one
   ```

3. Add `check-cursor-kit.mjs` to the app's CI gates (`ci:local` and `ci:linux`), and as a `check:cursor-kit` script.
4. Keep the copy byte for byte:
   - `.gitattributes`: `src/cursor-kit/** -text`;
   - the linter's and the formatter's ignores: `src/cursor-kit`.
5. Keep screenshots free of it:
   - Playwright's `toHaveScreenshot` gets a `stylePath` that hides `.freally-cursor`;
   - raw screenshots get the same CSS as `style`. Flipcopy: `e2e/screenshot.css`, `NO_CURSOR`.
6. In the showcase's drawn cursor (MIDI Master's `director.ts`), hide the drawn arrow wherever `.freally-cursor[data-shown]:not([data-native])` is showing. The recording films the app's own ring.
7. Test it the way Flipcopy does:
   - `src/lib/cursor.test.ts` pins every cursor the app's own stylesheets ask for, other than the arrow and the hand, as staying native;
   - `e2e/cursor.spec.ts` covers the trail, the hover, the press and the splitter in the real page.

## The sites

The site kit has not taken it yet. `publish.py` refuses every site whose `kit/` is not the site kit's source byte for byte. So putting the cursor into the site kit means one fleet-wide site sync, done together:

1. `node "Freally Bugs/cursor-kit/sync-kit.mjs" --site-kit`. It copies `site/cursor.js` and `site/cursor.css` into `site-kit/kit/`.
2. In `site-kit/kit/build.mjs`, add two lines to every page's `<head>`, after `kit.js`:
   - `<link rel="stylesheet" href="kit/cursor.css" />`
   - `<script src="kit/cursor.js" defer></script>`

   In `kit.js`'s header, name `cursor.js` among a site's scripts.
3. `node "Freally Bugs/site-kit/sync-kit.mjs" "<every site>"`, then build, commit and push every site, then publish once.

The classic copy has been run against a built Flipcopy page under the sites' Content-Security-Policy (`script-src 'self'; style-src 'self'`). It mounts itself, moves only through the CSSOM, and draws in the site's lime with no violation.

## The rules

- ⛔ **Never edit a copy.** Edit `kit/` here, then run `node cursor-kit/sync-kit.mjs --seal` (or sync). Each app's gate refuses a copy that differs from its manifest. On a machine with this folder, it also refuses a manifest that is not this one.
- ⛔ **Only the arrow and the hand.** A cursor that means something is never replaced. When an app adds one, it asks for it in CSS as it always did, and the kit leaves it alone.
- ⚠ **One mount, at the entry.** `mountCursor` called twice is the same cursor.

```text
node "Freally Bugs/cursor-kit/sync-kit.mjs" "<web UI root>" ["<web UI root 2>" …]   # seal, then copy into <root>/src/cursor-kit/ + the gate
node "Freally Bugs/cursor-kit/sync-kit.mjs" --seal                                  # only re-seal (kit/manifest.json, site/)
node --test "Freally Bugs/cursor-kit/"                                              # the sync script's own tests
```
