# The Freally UI kit

The two themes every Freally app wears, light and dark on Freally green, in one stylesheet (`kit/theme.css`). The owner's fleet-wide instruction of 2026-10-06 is *"i only want light and dark mode like i have now … make my dark/light mode across my app more modern/sleek/futuristic"* and *"just like Flipcopy"*. The kit was made in Freally Flipcopy first (Phase 4.9, `v0.5.9`), and every other app copies it as it is.

## What is in it

`kit/theme.css` has two blocks:

- **Dark** on `:root` and `:root[data-theme='dark']`.
- **Light** on `:root[data-theme='light']`.

Each block holds:

- **The room:** the ground, its dim, and the surfaces and border.
- **Freally green:** the `#79d920` primary in both themes. Green words, lines and the focus ring use `--color-primary-ink` and `--color-focus`, which are the icon's shadow green on the light ground.
- **Signals and text:** the signal, stop, three text greys, success, warning and error.
- **The meters' LEDs.**
- **The page-drawn chrome around the Blender hardware set:** the slider's groove and the switch's pressed-in word.
- **Depth:** shadows, glows and the scrim.
- **The chassis,** a raised panel. It has a top-lit face, an edge catching the light, a thread of green along its top edge, and a grain. Compose it with `background: var(--chassis-fill)`, `box-shadow: var(--chassis-shadow)` and `border: 1px solid var(--chassis-edge)`.
- **The well,** sunk into the chassis.
- **The glass,** for dialogs and menus.

The hardware set itself (keys, knobs, faders, sliders, switches) is the Freally playbook's Blender renders, drawn by Flipcopy's components. It is not in this kit.

The cursor (a ring with a dot at its heart, the owner's of 2026-10-23) is not in this kit either. It has its own kit, `Freally Bugs/cursor-kit`, with its own sync and gate.

## Accessibility (`kit/a11y.css`, `kit/a11y.js`, 2026-12-05)

The owner's rule of 2026-12-04: really good accessibility in every app, WCAG 2.2 AA, with **Settings ▸ Accessibility** following the operating system by default.

- **`a11y.css`**, loaded after `theme.css`, reads attributes on `<html>`:
  - `data-color-vision="red-green" | "blue-yellow" | "mono"` repaints every colour that carries a meaning (success, warning, error, stop, signal, the meters' LEDs) from the Okabe–Ito palette, or from luminance steps alone for monochrome. Freally green stays as the brand; as a meaning it is never the only cue (a word, a shape or a mark goes with it).
  - `data-contrast="high"`: a high-contrast room for each theme (black or white ground, white or black text and borders, a yellow or blue focus ring).
  - `data-reduce-motion="true"`: transitions and animations cut to nothing.
  - Windows' own high-contrast mode (`forced-colors`) is respected: focus, pressed and disabled states take the system's colours.
- **`a11y.js`** (framework-free, with `a11y.d.ts`) is for every app, kit theme or not: `DEFAULTS`, `resolveAccessibility(settings)` (where *system* follows the OS: increased contrast, forced colours, reduced motion), `applyAccessibility(resolved)` (the attributes, and the text size as the page's zoom, 100–200 %), `watchSystemAccessibility(onChange)`, and `contrastRatio(a, b)` for an app's own gate.
- **Measured:** `node --test ui-kit/` checks every pair, both themes × every colour-vision mode × normal and high contrast: text 4.5:1 on the ground and the surface, signals 3:1, a lit LED 3:1 off its dark well, and each mode's three meanings apart from one another.
- The `--wordmark-*` tokens are retired (the name is plain text in the title bar, 2026-12-04).

## The rules

- ⛔ **Two themes, no skins.** The app writes `html[data-theme]` from the producer's choice. There is no colour-scheme media query: the OS changes nothing on its own. An app that offers *System* resolves it and writes the attribute.
- ⛔ **The ground is the room.** An app with a rendered machine renders it on each theme's ground. Flipcopy's copier uses `copier.py --bg` and the hardware set uses `fader.py --bg`. Changing a ground means re-rendering.
- ⛔ **Never edit an app's copy.** Edit here, then sync. Each app's `scripts/check-ui-kit.mjs` refuses a copy that differs from `kit/manifest.json`. On a machine with this folder it also refuses a manifest that is not this one.
- ⚠ **Every pair is measured.** Each app's contrast gate reads this file in both themes: text at 4.5:1 or more, graphics at 3:1 or more.

## Sync

```text
node "Freally Bugs/ui-kit/sync-kit.mjs" "<app repo>" ["<app repo 2>" …]   # seal, then copy into <app>/src/ui-kit/
node "Freally Bugs/ui-kit/sync-kit.mjs" --seal                            # only re-seal kit/manifest.json
```

The app's `.gitattributes` keeps `src/ui-kit/** -text`, so git never rewrites a byte the gate compares.
