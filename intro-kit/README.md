# The Freally intro kit

> ⛔⛔ **2026-11-30: every intro is the app's icon alone, still and silent, until it is remade** (the owner: *"i just want the icon for the intro of the app, and i want it the same size as the intro picture/blender render is even now, just remove everything accept for the image"*; *"i need to remove those from my apps completely"*). The four scenes (File Manager's, MIDI Master's, Wavelyne's, Sourcerer's) were removed, with their sounds and the tools that made them. Their beats were made from purchased sample packs, and their melodies were taken from purchased loops. A sample pack's licence allows its sounds inside the buyer's own music, never shipped inside software, a public repository or a GPL app.
>
> What is left: the engine (`kit/core/`), the gate, the sync, and two tools. `mix-stems.mjs` now plays only the project's own one-shots, and `render-with-wavelyne.mjs` renders through Wavelyne's own instruments.
>
> A new intro is built from the project's own sounds only (the global rule *No purchased sample, ever*). Each app shows its icon at the size its scene drew it: 84 % of the 560 px window, so 470 px.

Every Freally app opens with its own intro, a Freally staple. The owner, 2026-11-17: *"i want all my apps to have the same type of intro to start the app as Wavelyne does … it will be a "Freally" staple"*; *"all my apps need to have a "REALLY GOOD" intro … with their own types of stuff … something visual and something that will be remembered by "EVERY END USER""*; *"i want them all to play their own trap beat though, that is a standard"*. His words in full, and the measurements behind Wavelyne's scene, are in `DESIGN.md`.

## The staple (the same in every app)

- A transparent, frameless window centred on the screen, nothing else in it; the app's own window appears behind it.
- The app's icon brought to life in real time. It **starts and ends on the icon exactly as it is**; in between, the app visibly does its job inside its icon, to the beat.
- **Its own trap beat:** metallic hats, a punchy dry trap snare, an 808, and the app's own lead. Rendered through the owner's library instruments; the picture runs on the music's clock. Under 12 s with the fade.
- *Skip the splash screen* in Settings ▸ General once it has played through. Reduced motion shows the still, silent.

## The layers

| Layer | What it is |
|---|---|
| `core` | `intro.js` and `intro.d.ts`: the engine. WebGL2, four passes a frame: the face (the scene's own fragment shader over the icon), sparks, the camera (focus, scale, tilt, the window's edge fading), bloom. Every frame is a function of its time, so frames can be drawn again exactly. |
| `scene-<app>` | One app's scene: `scene.js` and `scene.d.ts` (its shader and its timeline, `frame(ms)`), `music.json` (its note list) and `intro.wav` (its sound). |

`scene-wavelyne` is the reference: the hands at the piano play the piano part of a four-bar dark trap phrase. Each note presses its finger and lights its key, strikes its hammer and flashes the strings; the bars and the neon move with the 808.

⛔ **No close-up: the icon stays the same size** (the owner, 2026-11-17, having watched Wavelyne's: *"i do not want a closeup, only for the icon to stay the same size"*; *"do not do a closeup"*). Every scene's camera stands still from the first frame to the last: `scale: 1`, `focus: [0.5, 0.5]`, no `tilt`, no `shift`, `edge: 0`; it may fade in where it stands. Only what is inside the icon moves. Pin it in the app with a test like Wavelyne's `src/splash/splash.camera.test.ts`.

## Making an app's scene (its own session does it, never a subagent)

1. **Measure the icon:** where each part you will move is, in the icon's own pixels.
2. **Compose the beat:** `tools/compose-<app>.mjs` writes `kit/scene-<app>/music.json`. Use the shape of `compose-wavelyne.mjs` (every part sampled) and `finalBeat` and `endBeat`; a part not sampled names a library `factory.*` id (Wavelyne's `scripts/presets/wavetable/manifest.json`).
3. **The sampled voices** (the owner, 2026-11-17: a dark trap beat in the style of a producer on his own 808, the drums from his kit, a real violin one-shot, a melody loop; *"do that for all my beats for my app's intros"*). A track with `sample` is played from a file by `mix-stems.mjs`, never rendered:
   - `"sample": "<role>"`: a role of the **local** samples file (`FREALLY_INTRO_SAMPLES`, else `%LOCALAPPDATA%\Freally\intro-samples\samples.json`): `{ "<role>": { "path": "…", "root": <MIDI pitch it sounds> } }`, `root` only for a tuned voice (an 808, a violin note); a drum plays as it is;
   - `"play": "loop"` (and `fromBeat`): a loop of the song's tempo, played through the phrase; its `notes` drive the picture only;
   - otherwise each note plays the file, tuned to its pitch, its gain from its velocity; `release` (ms) ends a held voice at the note's end; `mono: true` lets a note cut the last; a note with `"glide": true` slides from the last note's pitch over `glideMs`.

   `mix-stems.mjs <music.json> - <out.wav>` when every part is sampled; it prints each part's level, so the balance is read, not guessed. ⛔ The samples file, the samples themselves and their makers' names never go into a repo (one collection's maker is a name the fleet never writes): only the mixed `intro.wav`.
4. **Render what is not sampled** through the owner's library: `node tools/render-with-wavelyne.mjs <music.json> <out dir>`. ⚠ It opens one Wavelyne window: a screen turn, said to the other sessions first. Then `node tools/mix-stems.mjs <music.json> <out>/<project>.wavelyne.export/stems kit/scene-<app>/intro.wav`.
5. **Write the scene:** `kit/scene-<app>/scene.js` with the interface `core/intro.d.ts` names (`canvas`, `face`, `fit`, `duration`, `shader`, `frame(ms)`). Drive everything from `music.json`.
6. **Look at it:** copy `demo/wavelyne.html` to `demo/<app>.html`. `demo/frames.mjs` draws chosen moments headless, through a Playwright from a `node_modules` junction (never committed), and `demo/serve.mjs` serves it to watch with sound.
7. **Seal:** `node --test intro-kit/` (the engine's clock), then `node sync-kit.mjs --seal`, only when your own scene's files are the ones changed. Then sync into the app: `node sync-kit.mjs "<web UI root>" --layers=core,scene-<app>`. This writes `src/intro-kit/` and `scripts/check-intro-kit.mjs`; add the gate to the app's checks.
8. **The window:** follow Freally Wavelyne's `src/splash/` (commit `0012aaa0` on `integrate/m12-14`): `PLAY_MS` is the scene's `duration`, and Rust's `SPLASH_MS` is `PLAY_MS + 420`. A test holds those and the sound's length, and the still under reduced motion.

⛔ **Synced, never edited in an app.** A change to the engine lands here, is sealed, and every app syncs it.
