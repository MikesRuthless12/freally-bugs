# The Freally plot kit

The pen every Freally app draws its data with: a curve, an envelope, a waveform, a spectrum, a meter, a graph, a usage or progress chart.

The owner, 2026-11-16, on Freally Oscillate's plugin display: *"can you ensure that all my apps (including Freally MIDI Master) have this look and feel, this is PHENOMENAL!"*; *"can you have my whole app look that good … and all my lines that crisp and clean for my entire UI?"*. The pictures he approved are `Desktop\Freally Oscillate - look samples\display-AFTER-*.png`. This kit is that pen, cut out of Oscillate so no app rebuilds it.

## What the pen is

- **Shapes filled with light:** a gradient of the accent, strong where the value is high and gone by the foot. By level (the plot's own height), never a flat block.
- **Curves smooth:** a monotone curve through every measured point that never overshoots. The pen is smoothed, never the data.
- **Lines lit and crisp:** round joins, 1 px lines on whole device pixels, a soft glow in the dark theme and none in the light.
- **A calibrated grid** behind the drawing, its figures in the mono face, the drawing sunk in a glass screen.
- **Only what the data says:** nothing is drawn before the data arrives (the screen says it is waiting). Both themes.

`demo/index.html` draws every piece once, from the kit's own files. Open it from disk (`?theme=light` for the light theme).

## The layers

An app takes the layers it draws with. Each is a folder of `kit/`.

| Layer | What it is | Who takes it |
|---|---|---|
| `core` | `plot.js` and `plot.d.ts`: the geometry and the inks, plain functions, no framework | every app |
| `css` | `plot.css`: the classes and the `--plot-*` properties | every app |
| `react` | `plot-react.js` and its types: the pieces as React components | a React app |
| `svelte` | the same pieces as Svelte 5 components (`Screen.svelte` … `Wave.svelte`, `index.js`) | a Svelte app |
| `classic` | `plot.js` as a classic script (`window.FreallyPlot`), generated from `core` at every seal | a page with no build step |

An app in another framework takes `core` and `css` and writes the markup below in its own components. That is on the kit: the geometry, the inks and the classes are the kit's.

## Taking it into an app

1. Sync the layers into the web UI's root (the folder that holds `src/` and `scripts/`):

   ```
   node "Freally Bugs/plot-kit/sync-kit.mjs" "<web UI root>" --layers=core,css
   node "Freally Bugs/plot-kit/sync-kit.mjs" "<web UI root>" --layers=core,css,react
   node "Freally Bugs/plot-kit/sync-kit.mjs" "<web UI root>" --layers=core,css,svelte
   node "Freally Bugs/plot-kit/sync-kit.mjs" "<root>" --dir=link/src --layers=classic,css
   ```

   The layers land in `<root>/src/plot-kit/` (or `<root>/<dir>/plot-kit/`) with their `manifest.json`, and the gate in `<root>/scripts/check-plot-kit.mjs`. ⛔ A sync copies the sealed kit and seals nothing: if it answers *the kit's source is not sealed*, the kit is being changed. Wait for its next seal.
2. Add the gate to the app's checks: `node scripts/check-plot-kit.mjs` (`--dir=link/src` for the second form). It fails on an edited, missing or added file, and on a copy behind the kit's source.
3. Keep the copy out of the app's formatter and linter (`src/plot-kit/` in `.prettierignore` and the ESLint ignores): it is the kit's bytes, not the app's code.
4. Load the stylesheet once (`import './plot-kit/css/plot.css'`, or a `<link>`), after the app's own tokens.
5. Move each drawing onto the pen: its geometry from `core`, its classes from `css`. A test pins each one (it draws from data, and nothing without it). Show the owner a before and after picture of every surface, in both themes.

⛔ **Synced, never edited.** A change lands here first, is sealed, and every app syncs it. An app does not copy the pen by hand, and does not edit its copy.

After a change to the kit:

```
node plot-kit/sync-kit.mjs --seal
node --test plot-kit/
node plot-kit/demo/shoot.mjs "<out prefix>" "<a folder with node_modules/playwright>"
```

## The properties the pen reads

Every colour, glow and face is a custom property. `plot.css` gives each a default in both themes, so an app without the fleet's tokens is drawn right. An app with them (`ui-kit`'s `theme.css`, or its own tokens of the same names) is followed as it is.

| Property | What it is | Follows, where the app has it |
|---|---|---|
| `--plot-accent` | the picture's ink: a shape's light and its lit line | `--color-primary-ink` (green as a line), then `--color-primary` |
| `--plot-ink` | figures on the screen's head, a live dot, a ladder's lit cells | `--color-display-ink`, then `--color-primary-ink` |
| `--plot-label` | the grid, the rulers, the labels | `--color-display-label`, `--color-text-2` |
| `--plot-ground` | the screen's ground | `--color-display-bg` |
| `--plot-border` | the screen's border | `--color-ctl-line` |
| `--plot-warn` | a ladder's top cells | `--color-warning` |
| `--plot-glow` | how much a lit line glows: 55% dark, 0% light | set by the kit |
| `--plot-well`, `--plot-edge` | the screen sunk in the chassis, its lit edge | `--kit-well-shadow`, `--kit-lit-edge` |
| `--plot-figure-glow` | a figure's glow on the head | `--kit-display-glow` |
| `--plot-face`, `--plot-mono` | the words' face, the figures' face | `--font-ui`, `--font-mono` |

- **A screen's own colour:** set `--plot-accent` on the screen, or on anything around it: `style="--plot-accent: var(--family-space)"`. Use a colour that changes with the theme: a pale accent that reads on the dark ground does not on the light one.
- **Themes:** the app writes `data-theme` on `<html>` (the fleet's rule: two themes, no skins). The kit's light values are under `:root[data-theme='light']`.
- **The accent is the picture's only.** No control is coloured with it: the knobs keep the fleet's green and the toggles their four looks. The kit sets no cursor.

## The markup

An SVG in the kit's classes. This is the whole skeleton; an app that is not React writes it in its own components.

```html
<figure class="plot-screen" data-size="large" aria-label="What the picture shows, in words">
  <div class="plot-head">
    <span class="plot-title"><span class="plot-led" aria-hidden="true"></span>Decay</span>
    <dl class="plot-readouts">
      <div class="plot-readout"><dt>RT60</dt><dd dir="ltr">1.84 s</dd></div>
    </dl>
  </div>
  <svg class="plot" viewBox="0 0 800 138" aria-hidden="true">
    <defs><!-- inkDefs(prefix, { top, foot }) : one linearGradient for each ink -->
      <linearGradient id="p1-body" gradientUnits="userSpaceOnUse" x1="0" y1="10" x2="0" y2="116">
        <stop offset="0" class="plot-fade" data-kind="body" data-at="top" />
        <stop offset="0.55" class="plot-fade" data-kind="body" data-at="mid" />
        <stop offset="1" class="plot-fade" data-kind="body" data-at="foot" />
      </linearGradient>
    </defs>
    <g class="plot-grid"><!-- a row for each figure of the scale -->
      <line x1="36" y1="10" x2="786" y2="10" data-zero="true" />
      <text x="30" y="14" text-anchor="end" class="plot-grid-text">0</text>
    </g>
    <g class="plot-grid" data-axis="across"><!-- an upright for each named mark -->
      <line x1="130" y1="0" x2="130" y2="116" />
    </g>
    <path d="…areaTo(points, foot)" class="plot-fill" fill="url(#p1-body)" />
    <path d="…lineThrough(points)" class="plot-line" />
    <line x1="36" y1="116.5" x2="786" y2="116.5" class="plot-ruler-base" />
    <line x1="130" y1="116" x2="130" y2="120" class="plot-ruler-tick" />
    <text x="130" y="133" text-anchor="middle" class="plot-ruler-text">200 ms</text>
  </svg>
</figure>
```

- **The inks' ids are page-wide.** Give each plot its own prefix: `nextInkPrefix()`, or the framework's own id (`usePlotInks()` in React). A shape names its ink with `inkUrl(prefix, 'body')`.
- **`inkDefsMarkup(prefix, options)`** writes the `<defs>` as a string, for a page or Svelte's `{@html}`. `inkDefs` answers the same as plain data, for a template.
- **A small screen** (`data-size="small"`) has no head: the drawing alone, a figure in its corner (`plot-corner-text`, placed by `cornerY`).
- **A narrow screen with a head** (`data-fit="tight"`, the components' `fit="tight"`): each figure on the head as wide as its own digits, so three short figures keep to one line.
- **Waiting:** a `<text class="plot-waiting">` in the middle of the plot, in the app's words. Nothing else is drawn.
- **A held moment** (frozen, paused): `data-held="true"` on the screen dims the drawing, not the figures.

### The classes

| Class | What it draws |
|---|---|
| `plot-screen`, `plot-head`, `plot-title`, `plot-led`, `plot-readouts`, `plot-readout` | the glass screen and its head |
| `plot-legend`, `plot-legend-item`, `plot-swatch` | a key to the shapes |
| `plot` | the SVG or the canvas a picture is drawn in |
| `plot-grid` (+ `data-axis="across"`), `plot-grid-text` | the rows and the uprights, and the scale's figures |
| `plot-ruler-base`, `plot-ruler-tick`, `plot-ruler-text` | the ruler under the plot |
| `plot-fade` (+ `data-kind`, `data-at`) | an ink's stops |
| `plot-fill` | a shape filled from an ink |
| `plot-line` (+ `data-weight="fine"`, `data-kind="dotted"`) | the lit line |
| `plot-unity`, `plot-trend` | the line of no change; a quiet line |
| `plot-now`, `plot-dots` | the value now; a cloud of points |
| `plot-flat`, `plot-behind` (+ `data-weight="faint"`), `plot-zone` | a flat wedge; what lies behind; a zone told apart |
| `plot-wave-peak`, `plot-wave-body`, `plot-wave-edge` (+ `data-part="rest"`), `plot-playhead`, `plot-centre` | a waveform in depth, its playhead, a centre line |
| `plot-wave` | a waveform's outline alone |
| `plot-column`, `plot-column-top` | a standing bar and its lit top |
| `plot-track`, `plot-run` | a lying bar or a progress bar: its track and its lit run |
| `plot-cell` (+ `data-lit`, `data-hot`) | a ladder's cells |
| `plot-ring-track`, `plot-ring`, `plot-figure` | a progress ring and the figure at its heart |
| `plot-marker`, `plot-marker-text`, `plot-split`, `plot-word`, `plot-corner-text`, `plot-waiting` | marks and words on the plot |

## The core, by what an app draws

| To draw | Use |
|---|---|
| a curve through measured points | `realPoints`, `lineThrough`, `areaTo`, `smoothThrough` |
| evenly spaced bins (a decay, a spectrum) | `binPoints`, `binsWithin`, `steadied` |
| a change against no change | `areaBetween`, `lineAt`, the `swing` ink |
| a scale up the plot | `levelScale` (decibels, a signed value), `countScale` (counts, sizes) |
| a scale across | `linearAxis`, `clockAxis` (minutes and hours), `hzScale`, `marksOver`, `spaced` |
| a waveform in depth, and its played part | `waveLayers`, `wavePairs`, `waveX`, the `core` ink (`waveArea` for an outline alone); on a canvas, `paintWave` |
| bars | `barsUp`, `barsAcross`, `barsAcrossHeight` |
| a meter, a ladder | `meterCells`, `ladderCells`, `ladderCellY` |
| a progress ring or bar | `ringArc`, `progressWidth` |
| figures | `timeText`, `readoutTime`, `clockText` (`1:30`, `1:02:05`), `dbText`, `peakText`, `signedText`, `hzText`, `percentText` |
| a live figure kept on the plot | `heldIn`, `levelDb` |
| the inks | `inkDefs`, `inkDefsMarkup`, `inkId`, `inkUrl`, `nextInkPrefix`, `INK_STOPS` |

## A waveform

The owner, 2026-11-16: *"the waveforms need to look ultra-realistic too though not just filled in lines"*; and of a pad's wave: *"you need to enhance the pad wave's so that it looks like an actual waveform not just a round lines filled in and that's it"*. A waveform is drawn in depth, as a real one is seen (`waveLayers(highs, lows, x0, width, mid, half, { body, from, to })`):

- **the band between each slice's lowest and highest sample**, a soft halo. `highs` and `lows` are the samples as an analysis answers them, −1 to 1. A dense slice straddles the centre and the two make an envelope, not the same above and below. A slow wave's slice lies on one side of the centre (an 808's tail, a sub) and the two trace the wave itself, a hair apart. `wavePairs(pairs)` splits `[low, high]` pairs into the two lists;
- **the loudness inside the band**, a bright body lit from the centre line (the `core` ink): each slice's RMS, 0 to 1, as `body`. This is what the eye reads as the sound's weight. It never leaves the band. ⛔ The kit draws no loudness nobody measured: with no `body`, no body;
- **a fine lit edge** along the band's top and its foot, 1 px however the plot is stretched. Where the band is a hair thick the edge IS the wave's trace, so a slow wave is never lost as a fill would lose it.

`lows` left out (`null`), the wave is known by its loudest sample alone and is drawn the same both ways.

The part not yet played wears the same three layers, matte, in the label's tone (`data-part="rest"`); the played part is lit over it (`from: 0, to: played`), and the playhead stands exactly where it ends. An app's own overlays (a trimmed end shaded, a loop's span) are its own rects over the layers: `plot-zone` is the class for one.

```html
<defs><!-- inkDefs(prefix, { top, foot, centre: mid }) : the core ink needs the centre line --></defs>
<line class="plot-centre" … />
<path class="plot-wave-peak" data-part="rest" d="…layers.peak" />
<path class="plot-wave-body" data-part="rest" d="…layers.body" />
<path class="plot-wave-edge" data-part="rest" d="…layers.top" />
<path class="plot-wave-edge" data-part="rest" d="…layers.foot" />
<!-- then the same four for waveLayers(…, { from: 0, to: played }), data-part="played",
     the body filled from the core ink: fill="url(#<prefix>-core)" -->
<line class="plot-playhead" … />
```

For the best picture, measure three figures for each slice when the wave is analysed: its highest sample, its lowest, and its RMS.

⚠ **A playhead that moves with playback** (a media element's clock, sixty times a second): pass `onPixels(share, width)` as the played share, so the lit layers are drawn again once for each pixel the playhead crosses and it stands on a whole pixel.

## A canvas

A canvas wears the same pen from the same properties.

```js
const inks = readInks(canvas); // colours as rgb(…), the glow, the faces: read again on a theme change
context.fillStyle = canvasInk(context, inks.accent, 'body', top, foot);
context.fill(new Path2D(areaTo(points, foot)));
strokeLit(context, inks, new Path2D(lineThrough(points)));
context.strokeStyle = withAlpha(inks.label, 0.2); // a grid row
context.moveTo(x0, crisp(row.y, devicePixelRatio)); // 1 px on a whole device pixel
```

- Every path function answers an SVG path string, which `Path2D` takes as it is.
- A waveform: `paintWave(context, inks, waveLayers(…), { top, foot, mid, accent, part })` draws its four layers as the stylesheet does (`WAVE_LOOK` carries the figures). `accent` is the wave's own colour where it is not the screen's (a clip's, as a hex or an `rgb(…)`); `part: 'rest'` the part not yet played. On a canvas repainted every frame, keep the layers as `Path2D`s (it takes them as they are) and build them again only when the wave or its place changes.
- Put the canvas in a `plot-screen` with class `plot`: the glass, the head and the figures are the stylesheet's.
- `INK_STOPS` carries the stops' strengths for a canvas; `plot.css` carries the same figures for an SVG. The kit's test holds the two equal.

## The React layer

`react/plot-react.js`: `Screen`, `Plot`, `Inks`, `Rows`, `Uprights`, `Ruler`, `Shape`, `Now`, `Ladder`, `Waiting`, `BarsUp`, `BarsAcross`, `Ring`, `Wave`, and `usePlotInks()` for a plot's ink prefix. Plain JavaScript on `createElement`: it needs no JSX transform, and `plot-react.d.ts` types it.

```jsx
const inks = usePlotInks();
<Screen title="Decay" label="The tail's decay over two seconds" readouts={readouts} accent="var(--family-space)">
  <Plot width={800} height={138}>
    <Inks inks={inks} top={10} foot={116} />
    <Rows rows={scale.rows} x0={36} width={750} gutter={36} />
    <Shape points={points} fills={[{ d: areaTo(points, 116), ink: inkUrl(inks, 'body') }]} />
    <Ruler marks={marks} x0={36} y={116} width={750} />
    <Ladder x={792} height={116} db={-12.8} />
  </Plot>
</Screen>
```

## The Svelte layer

`svelte/`: the React layer's pieces as Svelte 5 components, the same names, props, classes and markup: `Screen`, `Plot`, `Inks`, `Rows`, `Uprights`, `Ruler`, `Shape`, `Now`, `Ladder`, `Waiting`, `BarsUp`, `BarsAcross`, `Ring`, `Wave`. Written by Freally File Manager's session against the core. A plot's ink prefix is `nextInkPrefix()`, called once in the component that draws the plot (where React calls `usePlotInks()`). `children` and `legend` are snippets. The components carry no styles: `plot.css` has the look.

```svelte
<script>
  import { Inks, Plot, Screen, Shape, inkUrl, nextInkPrefix } from './plot-kit/svelte';
  import { areaTo } from './plot-kit/core/plot.js';
  const inks = nextInkPrefix();
</script>

<Screen title="Decay" label="The tail's decay over two seconds" {readouts}>
  <Plot width={800} height={138}>
    <Inks {inks} top={10} foot={116} />
    <Shape {points} fills={[{ d: areaTo(points, 116), ink: inkUrl(inks, 'body') }]} />
  </Plot>
</Screen>
```

The two layers are held to one design by `svelte-test/svelte-layer.parity.js`: each piece is rendered by both from the same props and must give the same tree. It borrows an app's dependencies (`svelte-test/vitest.config.mjs` says how). Run it after any change to either layer, before the seal.

## What the kit refuses

`node --test plot-kit/` holds, among the pen's own rules:

- the core imports nothing and every function it exports is typed;
- the stylesheet names only `plot-*` classes, sets no cursor, styles no toggle and writes a colour only where the pen's properties get their defaults;
- the stylesheet's ink stops equal the core's;
- the classic copy is the core, generated, with nothing left out;
- the Svelte layer has the React layer's pieces by name, imports only Svelte's types and the core, and carries no style, no cursor and no toggle;
- an app's copy that is edited, short, long or behind the source is refused by the gate.
