// The UI kit's accessibility layer, measured (the owner, 2026-12-04: WCAG 2.2 AA in every app).
// Run: node --test ui-kit/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  COLOR_VISION,
  DEFAULTS,
  applyAccessibility,
  contrastRatio,
  resolveAccessibility,
} from './kit/a11y.js';

const KIT = join(dirname(fileURLToPath(import.meta.url)), 'kit');
const theme = readFileSync(join(KIT, 'theme.css'), 'utf8');
const a11y = readFileSync(join(KIT, 'a11y.css'), 'utf8');

/** Every `selector { … }` block's `--token: #hex` declarations, keyed by its selector text. */
function blocks(css) {
  const out = new Map();
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1].trim().replace(/\s+/g, ' ');
    const tokens = {};
    for (const d of m[2].matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\b/g)) tokens[d[1]] = d[2].toLowerCase();
    out.set(selector, { ...(out.get(selector) || {}), ...tokens });
  }
  return out;
}
const T = blocks(theme);
const A = blocks(a11y);
const pick = (map, find) => {
  const key = [...map.keys()].find(find);
  assert.ok(key, 'no block for the selector');
  return map.get(key);
};
const BASE = {
  dark: pick(T, (k) => k.includes(":root[data-theme='dark']") && !k.includes('light')),
  light: pick(T, (k) => k === ":root[data-theme='light']"),
};
const mode = (cv, th) =>
  cv === 'none'
    ? {}
    : pick(A, (k) => (th === 'light' ? k === `:root[data-color-vision='${cv}'][data-theme='light']` : k.startsWith(`:root[data-color-vision='${cv}'],`)));
const high = (th) =>
  th === 'light' ? pick(A, (k) => k === ":root[data-contrast='high'][data-theme='light']") : pick(A, (k) => k.startsWith(":root[data-contrast='high'],"));

const TEXT = ['--color-text', '--color-text-2', '--color-text-3', '--color-primary-ink'];
const SIGNALS = ['--color-success', '--color-warning', '--color-error', '--color-stop', '--color-signal'];
// The meters' LEDs sit in a dark well in both themes (theme.css): measured against the unlit LED.
const LEDS = ['--color-meter-green', '--color-meter-yellow', '--color-meter-red'];

for (const th of ['dark', 'light']) {
  for (const cv of COLOR_VISION) {
    for (const hc of [false, true]) {
      test(`${th} theme, colour vision ${cv}, ${hc ? 'high' : 'normal'} contrast: text 4.5:1, signals and LEDs 3:1`, () => {
        const t = { ...BASE[th], ...mode(cv, th), ...(hc ? high(th) : {}) };
        for (const ground of ['--color-bg', '--color-surface']) {
          for (const k of TEXT) {
            const r = contrastRatio(t[k], t[ground]);
            assert.ok(r >= 4.5, `${k} ${t[k]} on ${ground} ${t[ground]}: ${r.toFixed(2)}:1`);
          }
          for (const k of SIGNALS) {
            const r = contrastRatio(t[k], t[ground]);
            assert.ok(r >= 3, `${k} ${t[k]} on ${ground} ${t[ground]}: ${r.toFixed(2)}:1`);
          }
        }
        for (const k of LEDS) {
          const r = contrastRatio(t[k], t['--color-meter-off']);
          assert.ok(r >= 3, `${k} ${t[k]} off the unlit LED ${t['--color-meter-off']}: ${r.toFixed(2)}:1`);
        }
        if (cv !== 'none') {
          // the three meanings stay apart from one another, not only from the ground
          const [s, w, e] = ['--color-success', '--color-warning', '--color-error'].map((k) => t[k]);
          for (const [a, b] of [[s, w], [w, e], [s, e]]) assert.notEqual(a, b);
          if (cv === 'mono') {
            for (const [a, b] of [[s, w], [w, e]]) assert.ok(contrastRatio(a, b) >= 1.2, `${a} vs ${b} too close in luminance`);
          }
        }
      });
    }
  }
}

test('the wordmark tokens are retired (the name is plain text in the title bar, 2026-12-04)', () => {
  assert.doesNotMatch(theme, /--wordmark-/);
});

test('Windows high-contrast mode is respected', () => {
  assert.match(a11y, /@media \(forced-colors: active\)/);
});

test('"system" follows the OS, and a choice overrides it', () => {
  const media = (on) => (q) => ({ matches: on.includes(q) });
  const none = resolveAccessibility(DEFAULTS, media([]));
  assert.deepEqual(none, { colorVision: 'none', highContrast: false, reduceMotion: false, textScale: 1 });
  const os = resolveAccessibility(DEFAULTS, media(['(prefers-contrast: more)', '(prefers-reduced-motion: reduce)']));
  assert.equal(os.highContrast, true);
  assert.equal(os.reduceMotion, true);
  assert.equal(resolveAccessibility(DEFAULTS, media(['(forced-colors: active)'])).highContrast, true);
  const chosen = resolveAccessibility({ contrast: 'normal', reduceMotion: 'off' }, media(['(prefers-contrast: more)', '(prefers-reduced-motion: reduce)']));
  assert.equal(chosen.highContrast, false);
  assert.equal(chosen.reduceMotion, false);
});

test('text size is held between 100 % and 200 %; an unknown mode is none', () => {
  const media = () => ({ matches: false });
  assert.equal(resolveAccessibility({ textScale: 3 }, media).textScale, 2);
  assert.equal(resolveAccessibility({ textScale: 0.5 }, media).textScale, 1);
  assert.equal(resolveAccessibility({ textScale: 'x' }, media).textScale, 1);
  assert.equal(resolveAccessibility({ colorVision: 'sepia' }, media).colorVision, 'none');
});

test('applyAccessibility writes the attributes and the zoom', () => {
  const attrs = {};
  const root = {
    style: {},
    setAttribute: (k, v) => (attrs[k] = v),
    removeAttribute: (k) => delete attrs[k],
  };
  applyAccessibility({ colorVision: 'red-green', highContrast: true, reduceMotion: true, textScale: 1.5 }, root);
  assert.deepEqual(attrs, { 'data-color-vision': 'red-green', 'data-contrast': 'high', 'data-reduce-motion': 'true' });
  assert.equal(root.style.zoom, '1.5');
  applyAccessibility({ colorVision: 'none', highContrast: false, reduceMotion: false, textScale: 1 }, root);
  assert.deepEqual(attrs, { 'data-contrast': 'normal', 'data-reduce-motion': 'false' });
  assert.equal(root.style.zoom, '');
});

test('the contrast ratio is WCAG\'s', () => {
  assert.equal(contrastRatio('#000000', '#ffffff').toFixed(2), '21.00');
  assert.equal(contrastRatio('#777777', '#ffffff').toFixed(2), '4.48');
});
