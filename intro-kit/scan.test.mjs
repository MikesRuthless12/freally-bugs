// node --test intro-kit/
//
// ⛔⛔ THE FREALLY INTRO, as it is from 2026-12-04 (the owner: "since i am not using music for
// any of my intros, how about the image for the actual intro using the same thing as the
// website does on the freallyproducts.com main page with the logo …, where that scanner type
// of bar goes down it and then starts back at the top, it can do that like 4 times and then go
// right into the app and you can always just skip the intro"; "that would make the intro less
// "flashy" and more commercial looking"; "a Desktop app global rule for all future app intro's
// with the "Freally" name attached to it"; "no music, nothing else"). The `scan` layer.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LEAVE_MS, SCAN_MS, STILL_MS, SWEEP_MS, SWEEPS, scanLength } from './kit/scan/scan.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(HERE, 'kit', 'scan', 'scan.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const js = readFileSync(join(HERE, 'kit', 'scan', 'scan.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

// The owner, the same night: "let's make it 2 times that the scanner-type light goes down the
// image in the center, so it's 2 seconds for each one, that would be 4 seconds".
test('two sweeps of 2 s: 4 s, then the app', () => {
  assert.equal(SWEEPS, 2);
  assert.equal(SWEEP_MS, 2000);
  assert.equal(SCAN_MS, 4000);
  assert.equal(scanLength({ reducedMotion: false }), 4000);
  assert.ok(SCAN_MS + LEAVE_MS < 12000, 'under the fleet intro limit of 12 s');
});

test('reduced motion: the still logo, briefly, with no sweep', () => {
  assert.equal(scanLength({ reducedMotion: true }), STILL_MS);
  const reduced = /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
  assert.match(reduced, /animation:\s*none/);
  assert.match(css, /html\[data-motion='reduce'\][^{]*\{[^}]*animation:\s*none/);
});

test('the bar sweeps down exactly twice, then stops: nothing runs forever', () => {
  assert.doesNotMatch(css, /\binfinite\b/);
  const sweep = /animation:\s*([^;]+);/.exec(/\.freally-scan__frame::after\s*\{([^}]*)\}/.exec(css)?.[1] ?? '')?.[1] ?? '';
  assert.match(sweep, /freally-scan-sweep/);
  assert.match(sweep, /\b2 both\b/, 'two iterations');
  const keys = /@keyframes freally-scan-sweep\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
  // top to bottom: the band starts above the logo and leaves below it
  assert.match(keys, /from\s*\{\s*background-position:\s*0 100%;\s*\}/);
  assert.match(keys, /to\s*\{\s*background-position:\s*0 0%;\s*\}/);
});

test('the website\'s scanner: the same band of the accent over the logo', () => {
  const band = /\.freally-scan__frame::after\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.match(band, /linear-gradient\(\s*180deg/);
  assert.match(band, /\/ 0\.22\)\s*50%/);
  assert.match(band, /background-size:\s*100% 300%/);
  assert.match(band, /mix-blend-mode:\s*screen/);
});

test('no sound, no music, nothing else: the layer makes none and loads none', () => {
  assert.doesNotMatch(js, /Audio|AudioContext|\.wav|\.mp3|\.ogg|play\(/);
  assert.doesNotMatch(js, /webgl|getContext/i);
});

test('the logo stays one size: no close-up, no zoom, no tilt', () => {
  // 470 px, every Freally intro's size, in any window: an app's intro window may cover the
  // whole monitor (File Manager's), so a share of the window would blow the logo up.
  const frame = /\.freally-scan__frame\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.match(frame, /width:\s*min\(470px,\s*84vmin\)/);
  assert.doesNotMatch(css, /scale\(|rotate|perspective|zoom/);
});
