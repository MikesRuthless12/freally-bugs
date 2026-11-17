// node --test plot-kit/
//
// The Freally plot kit's own tests: the pen's rules (its core), the stylesheet against the
// core's inks, the layers' seams (the generated classic script, the typed files), and the seal.
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

import { behind, problems } from './check-plot-kit.mjs';
import * as core from './kit/core/plot.js';
import {
  classic,
  copyLayers,
  kitFiles,
  layerOf,
  manifestFor,
  manifestOf,
  seal,
  versionOf,
} from './sync-kit.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const KIT = join(HERE, 'kit');
const read = (...path) => readFileSync(join(KIT, ...path), 'utf8');

/** The numbers of a path's commands, in order. */
const figures = (d) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
/** A cubic Bézier's value at `t`. */
const bezier = (p0, p1, p2, p3, t) =>
  (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3;

// ── The pen ────────────────────────────────────────────────────────────────

test('a smooth curve lands on every measured point and never overshoots between two', () => {
  const points = [
    { x: 0, y: 80 },
    { x: 20, y: 80 },
    { x: 40, y: 10 },
    { x: 60, y: 12 },
    { x: 80, y: 70 },
    { x: 100, y: 70 },
  ];
  const d = core.smoothThrough(points);
  const numbers = figures(d);
  assert.equal(numbers.length, (points.length - 1) * 6);
  for (let span = 0; span < points.length - 1; span += 1) {
    const [c1x, c1y, c2x, c2y, x, y] = numbers.slice(span * 6, span * 6 + 6);
    const from = points[span];
    const to = points[span + 1];
    assert.equal(x, to.x);
    assert.equal(y, to.y);
    const low = Math.min(from.y, to.y) - 0.11;
    const high = Math.max(from.y, to.y) + 0.11;
    for (let step = 0; step <= 20; step += 1) {
      const at = bezier(from.y, c1y, c2y, y, step / 20);
      assert.ok(at >= low && at <= high, `span ${span}: ${at} leaves ${low}…${high}`);
      const across = bezier(from.x, c1x, c2x, x, step / 20);
      assert.ok(across >= from.x - 0.11 && across <= to.x + 0.11);
    }
  }
  // A flat run stays flat: the pen is smoothed, never the data.
  assert.deepEqual(numbers.slice(0, 6), [6.7, 80, 13.3, 80, 20, 80]);
  assert.equal(core.smoothThrough([]), '');
  assert.equal(core.smoothThrough([{ x: 1, y: 1 }]), '');
});

test('a line, the light under it and the light between it and a line of no change', () => {
  const points = [
    { x: 0, y: 50 },
    { x: 50, y: 20 },
    { x: 100, y: 40 },
  ];
  const line = core.lineThrough(points);
  assert.match(line, /^M0\.0 50\.0 C/);
  const area = core.areaTo(points, 90);
  assert.match(area, /^M0\.0 90\.0 L0\.0 50\.0 C/);
  assert.match(area, / L100\.0 90\.0 Z$/);
  const unity = core.lineAt({ x: 0, y: 100 }, { x: 100, y: 0 });
  assert.equal(unity(25), 75);
  const between = core.areaBetween(points, unity);
  assert.match(between, /^M0\.0 100\.0 L0\.0 50\.0 C/);
  assert.match(between, / L100\.0 0\.0 Z$/);
  // Fewer than two points: nothing drawn, never a dot or a broken path.
  for (const make of [core.lineThrough, (p) => core.areaTo(p, 0), (p) => core.areaBetween(p, unity)]) {
    assert.equal(make([]), '');
    assert.equal(make([points[0]]), '');
  }
  assert.equal(core.straightThrough(points), 'M0.0 50.0 L50.0 20.0 L100.0 40.0');
  assert.equal(core.straightThrough([points[0]]), '');
});

test('a value that is not a number is left out, never drawn as a place', () => {
  const real = core.realPoints([
    { x: 0, y: 1 },
    { x: Number.NaN, y: 2 },
    { x: 3, y: Infinity },
    { x: 4, y: 5 },
  ]);
  assert.deepEqual(real, [
    { x: 0, y: 1 },
    { x: 4, y: 5 },
  ]);
  const bins = core.binPoints([1, Number.NaN, 3], 0, 3, (place) => place * 10, (value) => 100 - value);
  assert.deepEqual(bins, [
    { x: 5, y: 99 },
    { x: 25, y: 97 },
  ]);
  assert.equal(core.heldIn(Number.NaN, 10, 90), 90);
  assert.equal(core.heldIn(-5, 10, 90), 10);
  assert.equal(core.heldIn(140, 10, 90), 90);
  assert.equal(core.heldIn(40, 10, 90), 40);
});

test('a decay is steadied only after its peak, and a straight fall stays where it was measured', () => {
  const fall = [0, -60, -6, -12, -18, -24, -30, -36];
  const steady = core.steadied(fall, 2);
  // Up to and including the loudest value: exactly as measured.
  assert.deepEqual(steady.slice(0, 3), [0, -60, -6].slice(0, 1).concat(steady.slice(1, 3)));
  assert.equal(steady[0], 0);
  // A fall that is a straight line in decibels is that line, steadied.
  const line = [-3, -9, -15, -21, -27, -33, -39];
  core.steadied(line, 2).forEach((value, at) => assert.ok(Math.abs(value - line[at]) < 1e-9));
  assert.equal(core.steadied(line, 0), line);
  assert.deepEqual(core.binsWithin([1, 2, 3, 4], 0, 4, 1, 3), { values: [2, 3], from: 1, to: 3 });
});

// ── Scales and figures ─────────────────────────────────────────────────────

test('figures read as figures: a true minus, a unit, as many places as the figure has', () => {
  assert.equal(core.timeText(0), '0');
  assert.equal(core.timeText(0.05), '50 ms');
  assert.equal(core.timeText(1.25), '1.25 s');
  assert.equal(core.timeText(1.5), '1.5 s');
  assert.equal(core.timeText(2), '2 s');
  assert.equal(core.timeText(Number.NaN), '—');
  assert.equal(core.readoutTime(0.375), '375 ms');
  assert.equal(core.readoutTime(2.6), '2.60 s');
  assert.equal(core.readoutTime(null), '—');
  assert.equal(core.dbText(-4.24), '−4.2 dB');
  assert.equal(core.dbText(3), '3.0 dB');
  assert.equal(core.dbText(null), '—');
  assert.equal(core.peakText(1), '0.0 dB');
  assert.equal(core.peakText(0.5), '−6.0 dB');
  assert.equal(core.peakText(0), '—');
  assert.equal(core.signedText(6), '+6');
  assert.equal(core.signedText(-12), '−12');
  assert.equal(core.signedText(0), '0');
  assert.equal(core.signedText(-0.001, 1), '0');
  assert.equal(core.hzText(50), '50 Hz');
  assert.equal(core.hzText(2000), '2 kHz');
  assert.equal(core.hzText(16500), '16.5 kHz');
  assert.equal(core.percentText(0.421), '42 %');
  assert.equal(core.percentText(null), '—');
  assert.equal(core.levelDb(1), 0);
  assert.equal(core.levelDb(0), -Infinity);
  // Never a hyphen for a minus.
  assert.ok(!core.dbText(-1).includes('-'));
  assert.ok(!core.signedText(-1).includes('-'));
});

test('labels that do not touch, and a linear window with nice steps', () => {
  const marks = core.spaced(
    [0, 10, 50, 100, 195].map((x) => ({ x })),
    200,
    40,
  );
  assert.deepEqual(
    marks.map((mark) => mark.labelled),
    [true, false, true, true, false],
  );
  assert.equal(core.niceStep(1, 5), 0.2);
  assert.equal(core.niceStep(3, 4), 1);
  assert.equal(core.niceStepOver(950, 4), 250);
  assert.equal(core.niceStepOver(12000, 4), 5000);
  assert.equal(core.niceStepOver(0, 4), 1);
  const axis = core.linearAxis(2, 640);
  assert.equal(axis.x(0), 0);
  assert.equal(axis.x(2), 640);
  assert.equal(axis.x(9), 640);
  assert.equal(axis.x(-1), 0);
  assert.deepEqual(
    axis.marks.map((mark) => mark.value),
    [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2],
  );
  // No span at all is still a window, never a division by nothing.
  assert.equal(core.linearAxis(0, 100).span, 1);
});

test('the frequency scale is logarithmic, 20 Hz to 20 kHz, its ends named', () => {
  const scale = core.hzScale(700);
  assert.equal(scale.at(20), 0);
  assert.equal(scale.at(20000), 700);
  assert.ok(Math.abs(scale.at(632.5) - 350) < 0.5);
  assert.equal(scale.at(5), 0);
  assert.equal(scale.at(90000), 700);
  assert.equal(scale.marks[0].text, '20 Hz');
  assert.equal(scale.marks.at(-1).text, '20 kHz');
  assert.ok(scale.marks[0].labelled);
  assert.ok(scale.marks.at(-1).labelled);
});

test('a scale up a plot: its rows named, the row at 0 marked, a value outside held to its edge', () => {
  const scale = core.levelScale(6, -12, 100, 10);
  assert.equal(scale.y(6), 10);
  assert.equal(scale.y(-12), 100);
  assert.equal(scale.y(40), 10);
  assert.equal(scale.y(-99), 100);
  assert.deepEqual(
    scale.rows.map((row) => row.text),
    ['+6', '0', '−6', '−12'],
  );
  assert.deepEqual(
    scale.rows.map((row) => row.zero),
    [false, true, false, false],
  );
  // A scale with no span draws nothing, and divides by nothing.
  assert.deepEqual(core.levelScale(0, 0, 100).rows, []);
  assert.equal(core.levelScale(0, 0, 100).y(0), 100);
});

test('a scale for counts: from 0 to the next nice figure, named by the app’s own words', () => {
  const scale = core.countScale(930, 100, 10, 4, (value) => `${value} files`);
  assert.equal(scale.top, 1000);
  assert.equal(scale.y(0), 100);
  assert.equal(scale.y(1000), 10);
  assert.deepEqual(
    scale.rows.map((row) => row.text),
    ['0 files', '250 files', '500 files', '750 files', '1000 files'],
  );
  assert.equal(core.countScale(0, 100).top, 1);
  assert.equal(core.countScale(Number.NaN, 100).top, 1);
});

test('a 1 px line sits in the middle of a device pixel, at any pixel ratio', () => {
  assert.equal(core.crisp(10), 10.5);
  assert.equal(core.crisp(10.7), 10.5);
  assert.equal(core.crisp(10.3, 2), 10.25);
  assert.equal(core.crisp(10.6, 2), 10.75);
});

// ── Waveforms, bars, ladders, rings ────────────────────────────────────────

test('a waveform is one closed shape about its centre, and its played part ends at the playhead', () => {
  const peaks = [0, 0.5, 1, 0.5, 0];
  const whole = core.waveArea(peaks, 10, 400, 50, 40);
  assert.match(whole, /^M10\.0 50\.0 L110\.0 30\.0 L210\.0 10\.0 L310\.0 30\.0 L410\.0 50\.0/);
  assert.match(whole, / L210\.0 90\.0 L110\.0 70\.0 L10\.0 50\.0 Z$/);
  const played = core.waveArea(peaks, 10, 400, 50, 40, 0, 0.375);
  const xs = figures(played).filter((_, at) => at % 2 === 0);
  // The played part's edge is exactly where the playhead stands.
  assert.equal(Math.max(...xs), core.waveX(0.375, 10, 400));
  assert.equal(core.waveX(0.375, 10, 400), 160);
  assert.equal(core.waveX(7, 10, 400), 410);
  assert.equal(core.waveX(Number.NaN, 10, 400), 10);
  // A peak that is not a number is silence, a peak past full scale is held to it.
  const odd = core.waveArea([Number.NaN, 4], 0, 10, 50, 40);
  assert.deepEqual(figures(odd).slice(0, 4), [0, 50, 10, 10]);
  assert.equal(core.waveArea([1], 0, 10, 50, 40), '');
  assert.equal(core.waveArea(peaks, 0, 10, 50, 40, 0.5, 0.5), '');
});

test('bars stand on the foot or lie across, and nothing has no bar', () => {
  const scale = core.countScale(100, 100);
  const up = core.barsUp([100, 50, 0, Number.NaN], 0, 80, 100, scale.y, 2);
  assert.equal(up.length, 2);
  assert.deepEqual(
    up.map((bar) => [bar.at, bar.x, bar.y, bar.width, bar.height]),
    [
      [0, 1, 0, 18, 100],
      [1, 21, 50, 18, 50],
    ],
  );
  const across = core.barsAcross([40, 10, 0, Number.NaN], 20, 200, 4, 40);
  assert.equal(across.length, 4);
  assert.deepEqual(
    across.map((bar) => [bar.y, bar.width, bar.share]),
    [
      [4, 200, 1],
      [24, 50, 0.25],
      [44, 0, 0],
      [64, 0, 0],
    ],
  );
  assert.equal(core.barsAcrossHeight(4), 74);
  assert.equal(core.barsAcrossHeight(0), 0);
  assert.deepEqual(core.barsUp([], 0, 80, 100, scale.y), []);
});

test('a ladder lights from the foot: any at all lights a cell, and a meter reads to −60 dBFS', () => {
  assert.deepEqual(core.ladderCells(116, 0), { count: 19, lit: 0 });
  assert.deepEqual(core.ladderCells(116, 0.001), { count: 19, lit: 1 });
  assert.deepEqual(core.ladderCells(116, 1), { count: 19, lit: 19 });
  assert.deepEqual(core.ladderCells(116, null), { count: 19, lit: 0 });
  assert.deepEqual(core.meterCells(116, 0), { count: 19, lit: 19 });
  assert.deepEqual(core.meterCells(116, -30), { count: 19, lit: 10 });
  assert.deepEqual(core.meterCells(116, -90), { count: 19, lit: 0 });
  assert.deepEqual(core.meterCells(116, null), { count: 19, lit: 0 });
  // The cells stand from the foot up.
  assert.equal(core.ladderCellY(116, 0), 112);
  assert.equal(core.ladderCellY(116, 1), 106);
});

test('a progress ring runs clockwise from 12 o’clock, and a whole one closes', () => {
  assert.equal(core.ringArc(50, 50, 40, 0), '');
  assert.equal(core.ringArc(50, 50, 40, Number.NaN), '');
  assert.equal(core.ringArc(50, 50, 40, 0.25), 'M50.0 10.0 A40.0 40.0 0 0 1 90.0 50.0');
  assert.equal(core.ringArc(50, 50, 40, 0.75), 'M50.0 10.0 A40.0 40.0 0 1 1 10.0 50.0');
  const whole = core.ringArc(50, 50, 40, 1);
  assert.equal((whole.match(/A/g) ?? []).length, 2);
  assert.match(whole, /50\.0 10\.0$/);
  assert.equal(core.progressWidth(0.5, 200), 100);
  assert.equal(core.progressWidth(2, 200), 200);
  assert.equal(core.progressWidth(Number.NaN, 200), 0);
  assert.equal(core.cornerY(50, 56), 12);
  assert.equal(core.cornerY(10, 56), 52);
});

// ── The inks ───────────────────────────────────────────────────────────────

test('a plot’s inks run up the plot in user space, each its own id', () => {
  const inks = core.inkDefs('p1', { top: 10, foot: 110 });
  assert.deepEqual(
    inks.map((ink) => [ink.id, ink.y1, ink.y2]),
    [
      ['p1-body', 10, 110],
      ['p1-soft', 10, 110],
    ],
  );
  assert.deepEqual(
    inks[0].stops.map((stop) => [stop.offset, stop.at]),
    [
      [0, 'top'],
      [core.INK_MID, 'mid'],
      [1, 'foot'],
    ],
  );
  const centred = core.inkDefs('p2', { top: 0, foot: 100, centre: 50 });
  assert.deepEqual(
    centred.slice(2).map((ink) => [ink.kind, ink.y1, ink.y2]),
    [
      ['up', 50, 0],
      ['down', 50, 100],
    ],
  );
  const swing = core.inkDefs('p3', { top: 10, foot: 110, zero: 35, soft: true });
  assert.deepEqual(
    swing.slice(2).map((ink) => ink.kind),
    ['swing', 'sway'],
  );
  // The line of no change is where the swing's light is least.
  assert.deepEqual(
    swing[2].stops.map((stop) => [stop.offset, stop.at]),
    [
      [0, 'top'],
      [0.25, 'zero'],
      [1, 'top'],
    ],
  );
  assert.equal(core.inkUrl('p1', 'body'), 'url(#p1-body)');
  assert.notEqual(core.nextInkPrefix(), core.nextInkPrefix());
  const markup = core.inkDefsMarkup('p4', { top: 0, foot: 50 });
  assert.match(markup, /^<defs><linearGradient id="p4-body" gradientUnits="userSpaceOnUse"/);
  assert.equal((markup.match(/class="plot-fade"/g) ?? []).length, 6);
});

test('the stylesheet’s stops are the core’s: an SVG and a canvas wear one ink', () => {
  const css = read('css', 'plot.css').replace(/\/\*[\s\S]*?\*\//g, '');
  /** `stop-opacity` of the rule whose selector is exactly `selector` (one of a list). */
  const opacityOf = (selector) => {
    for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selectors = rule[1].split(',').map((each) => each.trim().replace(/\s+/g, ' '));
      if (selectors.includes(selector)) {
        const found = /stop-opacity:\s*([\d.]+)/.exec(rule[2]);
        if (found) return Number(found[1]);
      }
    }
    return undefined;
  };
  for (const [kind, stops] of Object.entries(core.INK_STOPS)) {
    for (const [at, strength] of Object.entries(stops)) {
      const selector =
        kind === 'body'
          ? `.plot-fade[data-at='${at}']`
          : `.plot-fade[data-kind='${kind}'][data-at='${at}']`;
      assert.equal(opacityOf(selector), strength, `${selector} is not ${strength}`);
      assert.equal(core.inkStrength(kind, at), strength);
    }
  }
  assert.equal(core.inkStrength('body', 'zero'), 0);
});

test('a canvas takes the same ink: its gradient’s stops, its lit line’s two glows', () => {
  const stops = [];
  const context = {
    createLinearGradient: (x0, y0, x1, y1) => ({
      from: [x0, y0, x1, y1],
      addColorStop: (offset, colour) => stops.push([offset, colour]),
    }),
  };
  const body = core.canvasInk(context, 'rgb(121, 217, 32)', 'body', 10, 110);
  assert.deepEqual(body.from, [0, 10, 0, 110]);
  assert.deepEqual(stops, [
    [0, 'rgba(121, 217, 32, 0.72)'],
    [core.INK_MID, 'rgba(121, 217, 32, 0.4)'],
    [1, 'rgba(121, 217, 32, 0.1)'],
  ]);
  stops.length = 0;
  core.canvasInk(context, 'rgb(121, 217, 32)', 'swing', 10, 110, 35);
  assert.deepEqual(
    stops.map(([offset]) => offset),
    [0, 0.25, 1],
  );
  assert.equal(core.withAlpha('rgba(1, 2, 3, 0.9)', 0.5), 'rgba(1, 2, 3, 0.5)');
  assert.equal(core.withAlpha('rgb(1 2 3)', 2), 'rgba(1, 2, 3, 1)');
  assert.equal(core.withAlpha('red', 0.5), 'red');
  // The lit line: twice in the dark theme (a wide glow, then a tight one), once in the light.
  const strokes = [];
  const pen = {
    save() {},
    restore() {},
    stroke(path) {
      strokes.push([this.shadowBlur ?? 0, path === undefined ? 'current' : 'path']);
    },
  };
  core.strokeLit(pen, { accent: 'rgb(1, 2, 3)', glow: 0.55 });
  assert.deepEqual(strokes, [
    [7, 'current'],
    [2, 'current'],
  ]);
  assert.equal(pen.lineJoin, 'round');
  assert.equal(pen.lineCap, 'round');
  strokes.length = 0;
  core.strokeLit({ ...pen, shadowBlur: undefined }, { accent: 'rgb(1, 2, 3)', glow: 0 }, {});
  assert.deepEqual(strokes, [[0, 'path']]);
});

// ── The stylesheet ─────────────────────────────────────────────────────────

test('the stylesheet names only its own classes, sets no cursor and styles no toggle', () => {
  const css = read('css', 'plot.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((rule) => ({
    selector: rule[1].trim().replace(/\s+/g, ' '),
    body: rule[2],
  }));
  assert.ok(rules.length > 40);
  for (const { selector, body } of rules) {
    for (const part of selector.split(',').map((each) => each.trim())) {
      assert.match(part, /^(:root|\.plot)/, `${part} is not the kit's`);
    }
    assert.doesNotMatch(body, /\bcursor\s*:/, `${selector} sets a cursor`);
    assert.doesNotMatch(selector, /aria-pressed|aria-checked|data-on\b/, `${selector} styles a toggle`);
    // Logical properties only: a right-to-left page.
    assert.doesNotMatch(body, /\b(margin|padding|border)-(left|right)\b/, selector);
    // A colour is a property of the pen, set once: a literal only where the pen's properties
    // are given their defaults.
    if (!selector.startsWith(':root')) {
      assert.doesNotMatch(body, /#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i, `${selector} writes a colour`);
    }
  }
  for (const className of css.match(/\.[a-z][\w-]*/g) ?? []) {
    assert.match(className, /^\.plot(-[a-z]+)*$/, `${className} is not app-neutral`);
  }
});

test('both themes give every property of the pen, and the light theme does not glow', () => {
  const css = read('css', 'plot.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const dark = /:root\s*\{([^}]*)\}/.exec(css)[1];
  const light = /:root\[data-theme='light'\]\s*\{([^}]*)\}/.exec(css)[1];
  const names = (body) => [...body.matchAll(/(--plot-[a-z-]+)\s*:/g)].map((found) => found[1]);
  const all = names(dark);
  for (const name of ['--plot-accent', '--plot-ink', '--plot-label', '--plot-ground', '--plot-glow']) {
    assert.ok(all.includes(name), `${name} is not given`);
    assert.ok(names(light).includes(name), `${name} has no light value`);
  }
  assert.match(dark, /--plot-glow:\s*55%/);
  assert.match(light, /--plot-glow:\s*0%/);
  // Every property a rule reads is one the pen gives.
  for (const read of css.matchAll(/var\((--plot-[a-z-]+)/g)) {
    assert.ok(all.includes(read[1]), `${read[1]} is read and never given`);
  }
});

// ── The layers ─────────────────────────────────────────────────────────────

test('the core has no framework in it, and every function it exports is typed', () => {
  const source = read('core', 'plot.js');
  assert.doesNotMatch(source, /^\s*import\b/m);
  assert.doesNotMatch(source, /\brequire\(/);
  const exported = [...source.matchAll(/^export (?:const|function) ([A-Za-z_$][\w$]*)/gm)].map(
    (found) => found[1],
  );
  assert.deepEqual([...exported].sort(), Object.keys(core).sort());
  const typed = read('core', 'plot.d.ts');
  for (const name of exported) {
    assert.match(typed, new RegExp(`export (?:function|const) ${name}\\b`), `${name} is not typed`);
  }
  for (const found of typed.matchAll(/^export (?:function|const) ([A-Za-z_$][\w$]*)/gm)) {
    assert.ok(exported.includes(found[1]), `${found[1]} is typed and not exported`);
  }
});

test('the React layer draws from the core and React alone, in the kit’s classes, and is typed', () => {
  const source = read('react', 'plot-react.js');
  const imports = [...source.matchAll(/from '([^']+)'/g)].map((found) => found[1]);
  assert.deepEqual([...new Set(imports)].sort(), ['../core/plot.js', 'react']);
  const css = read('css', 'plot.css');
  for (const found of source.matchAll(/className: (?:'|`)([^'`$]+)/g)) {
    for (const name of found[1].trim().split(/\s+/)) {
      assert.ok(css.includes(`.${name}`), `${name} is drawn and not styled`);
    }
  }
  const exported = [...source.matchAll(/^export function ([A-Za-z_$][\w$]*)/gm)].map((f) => f[1]);
  const typed = read('react', 'plot-react.d.ts');
  for (const name of [...exported, 'barsAcrossHeight', 'inkId', 'inkUrl']) {
    assert.match(typed, new RegExp(`export function ${name}\\b`), `${name} is not typed`);
  }
  // Every name it takes from the core is one the core has.
  const taken = /import \{([^}]+)\} from '\.\.\/core\/plot\.js'/.exec(source)[1];
  for (const name of taken.split(',').map((each) => each.trim()).filter(Boolean)) {
    assert.equal(typeof core[name], 'function', `${name} is not the core's`);
  }
});

test('the classic copy is the core as a script: no export left, everything on window.FreallyPlot', () => {
  const script = classic(read('core', 'plot.js'), 'test');
  assert.doesNotMatch(script, /^export\b/m);
  const window = {};
  runInNewContext(script, { window, Math, Number, String, Object, Array });
  assert.deepEqual(Object.keys(window.FreallyPlot).sort(), Object.keys(core).sort());
  assert.equal(window.FreallyPlot.timeText(1.5), '1.5 s');
  assert.equal(
    window.FreallyPlot.lineThrough([
      { x: 0, y: 0 },
      { x: 10, y: 10 },
    ]),
    core.lineThrough([
      { x: 0, y: 0 },
      { x: 10, y: 10 },
    ]),
  );
  assert.throws(() => classic("import x from 'y';\nexport const a = 1;\n", 'test'), /imports/);
  assert.throws(() => classic('export default 1;\n', 'test'), /export/);
  // The sealed copy is the generated one.
  assert.equal(read('classic', 'plot.js'), classic(read('core', 'plot.js'), manifestOf(KIT).layers.core));
});

// ── The seal, the copy and the gate ────────────────────────────────────────

test('the manifest names every file, each layer’s version and the kit’s, and is sealed', () => {
  const manifest = manifestOf(KIT);
  assert.deepEqual(Object.keys(manifest.layers), ['classic', 'core', 'css', 'react']);
  assert.deepEqual(Object.keys(manifest.files), kitFiles(KIT));
  for (const version of [manifest.version, ...Object.values(manifest.layers)]) {
    assert.match(version, /^[0-9a-f]{12}$/);
  }
  assert.equal(manifest.version, versionOf(manifest.layers));
  assert.equal(layerOf('react/plot-react.js'), 'react');
  // What is on disk is what the files hash to now: the kit was sealed after its last change.
  assert.deepEqual(JSON.parse(readFileSync(join(KIT, 'manifest.json'), 'utf8')), manifest);
});

test('an app takes the layers it draws with, and the gate holds them byte for byte', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'plot-kit-'));
  try {
    const source = join(scratch, 'source');
    cpSync(KIT, source, { recursive: true });
    const manifest = seal(source);
    const app = join(scratch, 'app', 'src', 'plot-kit');
    const own = copyLayers(manifest, ['core', 'css'], app, source);
    assert.deepEqual(Object.keys(own.layers), ['core', 'css']);
    assert.deepEqual(Object.keys(own.files), ['core/plot.d.ts', 'core/plot.js', 'css/plot.css']);
    assert.ok(!existsSync(join(app, 'react')));
    assert.deepEqual(problems(app), []);
    assert.deepEqual(behind(app, source), []);
    assert.throws(() => manifestFor(manifest, ['vue']), /no such layer: vue/);

    // A file edited in the app.
    writeFileSync(join(app, 'css', 'plot.css'), `${readFileSync(join(app, 'css', 'plot.css'), 'utf8')}\n`);
    assert.deepEqual(problems(app), ["css/plot.css is not the kit's (edited?)"]);
    copyLayers(manifest, ['core', 'css'], app, source);

    // A file added in the app, and one removed.
    writeFileSync(join(app, 'core', 'extra.js'), '');
    assert.deepEqual(problems(app), ['core/extra.js is not in the kit']);
    rmSync(join(app, 'core', 'extra.js'));
    rmSync(join(app, 'core', 'plot.d.ts'));
    assert.deepEqual(problems(app), ['core/plot.d.ts is missing']);
    copyLayers(manifest, ['core', 'css'], app, source);

    // A manifest edited to match an edited file: the layer's version no longer is its files'.
    const edited = JSON.parse(readFileSync(join(app, 'manifest.json'), 'utf8'));
    writeFileSync(join(app, 'css', 'plot.css'), 'x');
    edited.files['css/plot.css'] = 'b'.repeat(64);
    writeFileSync(join(app, 'manifest.json'), JSON.stringify(edited));
    assert.ok(problems(app).some((problem) => problem.includes("layer css's version")));
    copyLayers(manifest, ['core', 'css'], app, source);

    // The source moves on: the copy is behind, and is told how to catch up.
    writeFileSync(join(source, 'css', 'plot.css'), `${readFileSync(join(source, 'css', 'plot.css'), 'utf8')}/* */\n`);
    seal(source);
    const late = behind(app, source);
    assert.ok(late[0].startsWith('the layer css is '));
    assert.ok(late.at(-1).includes('--layers=core,css'));
    // A layer the app did not take moving on is none of its business.
    const fresh = copyLayers(seal(source), ['core'], app, source);
    writeFileSync(join(source, 'react', 'plot-react.js'), 'export {};\n');
    seal(source);
    assert.deepEqual(behind(app, source), []);
    assert.deepEqual(Object.keys(fresh.layers), ['core']);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});
