# The Freally EULA kit

The one EULA form every Freally app shows on its first launch.

The owner, 2026-11-17: *"i want all the EULA forms to be uniform across my apps like in "Freally File Manager", not all different from one app to the other"*; *"im talking about how it looks for the EULA form"*. This kit is Freally File Manager's form (`apps/freally-ui/src/lib/components/EulaGate.svelte`), cut out so every app draws the same one and none rebuilds it.

## What the form is

On the window's ground, one panel 680 px wide:

- **its head:** *End User License Agreement* on the left, the agreement's version in the mono face on the right;
- **a line under it:** *Please review the agreement below. You must accept it before using {app}.*;
- **the agreement in a box of its own**, its Markdown drawn (headings, bold, italic, code, quotes, bulleted and numbered lists, rules), keyboard-scrollable;
- **at its foot:** the hint on the left (*Scroll to the end to enable "I Agree".*, then *Thanks for reading.*), and **Decline & Quit** and **I Agree** on the right. I Agree is pressed only once the reader has reached the end, or at once when there is nothing to scroll.

Two more pieces wear the same frame: the form **read again** (from About: the agreement and one *Close*), and a **notice** (a title, a line and one button) for an app that leaves itself inert on Decline rather than quitting.

⚠ **Its colours are the fleet's two themes** (`Freally Bugs/ui-kit`): the ground, the surface, the border, the text and Freally green. File Manager's I Agree was blue, from before the ui-kit. Here it is the fleet's green with the ui-kit's ink on it (black, never white). An app with no ui-kit gets File Manager's own colours, and green. Its font is its own (the system face, File Manager's sizes), so the form reads the same in every app whatever the app's face.

`demo/form.html`, `demo/review.html` and `demo/notice.html` draw each piece from the React layer's own markup. Open them from disk (`?theme=light` for the light theme).

## The layers

| Layer | What it is | Who takes it |
|---|---|---|
| `core` | `eula.js` and `eula.d.ts`: the agreement's Markdown as blocks (`eulaBlocks`), the end of its box (`atEnd`), the fleet's English words (`EULA_WORDS`, `fill`) | every app |
| `css` | `eula.css`: the look, its `eula-*` classes and `--eula-*` properties | every app |
| `react` | `eula-react.js` and its types: `EulaForm`, `EulaText`, `EulaNotice` | a React app |
| `svelte` | the same as Svelte 5 components (`EulaForm.svelte`, `EulaText.svelte`, `EulaNotice.svelte`, `index.js`) | a Svelte app |

The two framework layers give the same markup and work the same way, held by `svelte-test/eula-layer.parity.js`.

## What stays the app's

The kit is the look. The app keeps:

- **where the text comes from:** its own `EULA.md`, embedded at build time (never a second copy in a component);
- **what Agree and Decline do:** record the acceptance, quit, or leave the app inert with the agreement reopenable;
- **its words in its own locales:** `EULA_WORDS` is the English, File Manager's `eula-*` messages; the app says them in each of its locales and passes them in (`words`). *Decline & Quit* only where Decline quits; an app that stays open says *Decline*;
- **its focus trap:** `panelRef` (React) or `bind:panel` (Svelte) and `onKeyDown` / `onkeydown` are handed to the panel, which takes focus (`tabindex="-1"`). The first-run form has no Escape and no close.

## Taking it into an app

1. Sync the layers into the web UI's root (the folder that holds `src/` and `scripts/`):

   ```
   node "Freally Bugs/eula-kit/sync-kit.mjs" "<web UI root>" --layers=core,css,react
   node "Freally Bugs/eula-kit/sync-kit.mjs" "<web UI root>" --layers=core,css,svelte
   ```

   The layers land in `<root>/src/eula-kit/` with their `manifest.json`, and the gate in `<root>/scripts/check-eula-kit.mjs`. ⛔ A sync copies the sealed kit and seals nothing.
2. Add the gate to the app's checks: `node scripts/check-eula-kit.mjs`. It fails on an edited, missing or added file, and on a copy behind the kit's source.
3. Keep the copy out of the app's formatter and linter (`src/eula-kit/` in `.prettierignore` and the ESLint ignores), and out of any test that holds the app's own class names or tokens: it is the kit's bytes.
4. Load the stylesheet once (`import './eula-kit/css/eula.css'`), after the app's own tokens.
5. Draw the first-run gate with `EulaForm`, the agreement read again with `EulaForm review`, and an inert app's notice with `EulaNotice`, passing the app's words and its own Agree and Decline. Keep the test ids the app's tests and app-leg spec use (`eula`, `eula-text`, `eula-hint`, `eula-agree`, `eula-decline`, `eula-close`, `eula-version`, `eula-error`, `eula-gate`, `eula-notice`, `eula-notice-action`), or move them to these.
6. A test pins it (the form is the kit's, I Agree held until the end), and the app leg's EULA spec works it on the release app. Show the owner a before and after picture, in both themes.

⛔ **Synced, never edited.** A change lands here first, is sealed, and every app syncs it.

After a change to the kit:

```
node eula-kit/sync-kit.mjs --seal
node --test eula-kit/
cd eula-kit/svelte-test && node ../node_modules/vitest/vitest.mjs run --config vitest.config.mjs
node eula-kit/demo/build.mjs && node eula-kit/demo/shoot.mjs "<out prefix>"
```

The parity run and the demo borrow an app's `node_modules` through a junction (`eula-kit/node_modules`, never committed): see `svelte-test/vitest.config.mjs`.
