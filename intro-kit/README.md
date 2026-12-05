# The Freally intro kit

> ⛔⛔ **From 2026-12-04, every Freally desktop app opens with one intro: its logo, still, with
> freallyproducts.com's scanner sweeping down it four times, then the app. No music, nothing
> else.** The owner: *"since i am not using music for any of my intros, how about the image for
> the actual intro using the same thing as the website does on the freallyproducts.com main page
> with the logo …, where that scanner type of bar goes down it and then starts back at the top,
> it can do that like 4 times and then go right into the app and you can always just skip the
> intro"*; *"that would make the intro less "flashy" and more commercial looking"*; *"a Desktop
> app global rule for all future app intro's with the "Freally" name attached to it"*; *"no music,
> nothing else"*. The WebGL engine, the per-app scenes, their beats and the tools that made them
> are retired (git keeps them); the interface sounds of each app's controls are a separate thing
> and stay.

## The intro (the same in every app)

- A transparent, frameless window centred on the screen, nothing else in it.
- The app's own logo (its icon), still, at 84 % of the window, never moving or changing size.
- The website's scanner band (the site kit's `.hero__core::after`): a soft stripe of the accent
  sweeping down over the logo, **four sweeps of 1.5 s (6 s)**, then the window fades
  (`LEAVE_MS`, 420 ms) and the app opens. Finite: nothing runs forever.
- **Silent.** No sound, no music, no scene, no WebGL.
- **It takes no mouse:** the window ignores the cursor from the moment it opens and never takes
  focus; its page mounts no cursor kit.
- **The intro first, then the app:** the app's window opens only once the intro is over
  (finished, skipped, or never shown).
- **Skip the splash screen** in Settings ▸ General, kept in the app's own preferences (so a
  skipped start opens at once).
- **Reduced motion:** the still logo, `STILL_MS` (900 ms), no sweep.

## The layer

| Layer | What it is |
|---|---|
| `scan` | `scan.js` (`SWEEPS`, `SWEEP_MS`, `SCAN_MS`, `STILL_MS`, `LEAVE_MS`, `scanLength()`, `mountScan()`), `scan.css` (the band and its four sweeps, the still under reduced motion), `scan.d.ts`. |

In the app's intro page:

```js
import { mountScan, scanLength, LEAVE_MS } from './intro-kit/scan/scan.js';
import './intro-kit/scan/scan.css';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
mountScan(document.body, { logo: '/icon.png', alt: 'Freally <App>' });
// after scanLength({ reducedMotion: reduced }) ms, fade the window for LEAVE_MS and open the app
```

The app's window code keeps its length from `SCAN_MS` (+ `LEAVE_MS`), never its own number, and
a test pins it: the length, four sweeps, no audio, the still under reduced motion, the window
ignoring the cursor, the app opening after it.

## Look at it

Open `demo/scan.html` in a browser (`?app=wavelyne`, `sourcerer`, `file-manager`, `teleprompt`,
`capture`); reload to play it again. Or `node demo/serve.mjs` and open
`http://127.0.0.1:<port>/Freally%20Bugs/intro-kit/demo/scan.html`.

## Seal and sync

1. `node --test intro-kit/` (the layer's tests), then `node intro-kit/sync-kit.mjs --seal`.
2. In the app: `node "Freally Bugs/intro-kit/sync-kit.mjs" "<web UI root>"`. This writes
   `src/intro-kit/scan/` and `scripts/check-intro-kit.mjs`; add the gate to the app's checks.

⛔ **Synced, never edited in an app.** A change lands here, is sealed, and every app syncs it.
