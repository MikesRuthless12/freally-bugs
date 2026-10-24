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
