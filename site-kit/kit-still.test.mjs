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
