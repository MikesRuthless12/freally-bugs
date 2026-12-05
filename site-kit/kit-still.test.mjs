// node --test site-kit/
//
// ⛔⛔ The wordmark never turns, not even once, on any site (the owner,
// 2026-12-04: "ensure that the wordmark always stays still and never turns,
// and ensure that there is no speed control for that title spinning", for
// every app in the fleet; the sites wear the same wordmark). It turned for
// good (7 s, infinite) on every page that carries it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(HERE, 'kit', 'kit.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Every block whose selector list names `.wordmark__spin`. */
const spinRules = () =>
  [...css.matchAll(/([^{}]*\.wordmark__spin[^{}]*)\{([^{}]*)\}/g)].map((m) => m[2]);

test('the wordmark runs no animation and has no turn to run', () => {
  assert.ok(spinRules().length > 0, 'the kit still styles the wordmark');
  for (const body of spinRules()) {
    assert.doesNotMatch(body, /\banimation(-[a-z-]+)?\s*:\s*(?!none)/, body);
  }
  assert.doesNotMatch(css, /@keyframes\s+wordmark-turn\b/);
});

test('it faces front: no tilt held anywhere, reduced motion or not', () => {
  for (const body of spinRules()) {
    assert.doesNotMatch(body, /rotateY\(\s*-?[1-9]/, body);
  }
});

// ⛔ Nothing else loops either, but the scanner (the owner, 2026-12-05: keep the
// homepage scanner, which the apps' intro copies; still the rest): no pulsing
// button or dot, no breathing orb, no turning orbit, no floating art, no
// moving marquee, no word that changes on a timer.
test('the only endless animation on any site is the scanner', () => {
  const loops = [...css.matchAll(/animation\s*:\s*([a-z0-9-]+)[^;]*\binfinite\b/g)].map((m) => m[1]);
  assert.deepEqual(loops, ['scan']);
});

test('the hero word holds still: no timer turns it', () => {
  const js = readFileSync(join(HERE, 'kit', 'kit.js'), 'utf8');
  assert.doesNotMatch(js, /setInterval\(\s*turnCycles/);
});

test('the family list wraps, whole, instead of running past', () => {
  const track = [...css.matchAll(/\.marquee__track\s*\{([^}]*)\}/g)].map((m) => m[1]).join(';');
  assert.match(track, /flex-wrap\s*:\s*wrap/);
  assert.match(css, /\.marquee__group\[aria-hidden='true'\]\s*\{\s*display\s*:\s*none/);
});
