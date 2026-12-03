// node --test intro-kit/
//
// The Freally intro kit's own tests: the engine's clock (the parts that run without a GPU).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { STALL_MS, introClock } from './kit/core/intro.js';

/** A page's clock and a sound's clock, moved by hand. */
function clocks() {
  const state = { page: 0, sound: -50 };
  return {
    state,
    clock: introClock({ heard: () => state.sound, now: () => state.page }),
  };
}

test('⛔ while the sound plays, the picture is on its time', () => {
  const { state, clock } = clocks();
  assert.equal(clock(), -50);
  for (let step = 0; step < 100; step += 1) {
    state.page += 16;
    // ⚠ The sound's clock runs a little behind the page's and in its own steps.
    state.sound += step % 3 === 0 ? 0 : 24;
    assert.equal(clock(), state.sound);
  }
});

test('⛔ a sound that stops hands the picture to the page’s clock, from where it stood', () => {
  const { state, clock } = clocks();
  state.page = 1000;
  state.sound = 950;
  assert.equal(clock(), 950);
  // The output goes: the sound's clock stands still.
  state.page += STALL_MS - 1;
  assert.equal(clock(), 950, 'not yet: a short pause is the sound’s own step');
  state.page += 1;
  assert.equal(clock(), 950, 'the hand-over, from where it stood');
  state.page += 300;
  assert.equal(clock(), 1250, 'the page’s clock runs on');
  // ⚠ Once handed over it stays: a sound that comes back would jump the picture.
  state.sound = 5000;
  state.page += 100;
  assert.equal(clock(), 1350);
});

test('⛔ a sound that never starts does not hold the picture at its first frame', () => {
  const { state, clock } = clocks();
  assert.equal(clock(), -50);
  state.page += STALL_MS;
  assert.equal(clock(), 0, 'from the start, never before it');
  state.page += 2000;
  assert.equal(clock(), 2000);
});

// ── destroy() during play() (Gemini's review of Bugs, B-5) ──────────────────

/** A WebGL2 stand-in that answers every call: enough to build the intro. */
function fakeGl() {
  const any = new Proxy(function () {}, {
    get: (_t, key) => (key === 'then' ? undefined : key === Symbol.toPrimitive ? () => 1 : any),
    apply: () => any,
  });
  return any;
}

test('⛔ destroy() while the intro plays ends its promise and stops its sound', async () => {
  const frames = [];
  globalThis.requestAnimationFrame = (fn) => frames.push(fn);
  globalThis.cancelAnimationFrame = () => {};
  globalThis.performance ??= { now: () => Date.now() };
  const { createIntro } = await import('./kit/core/intro.js');
  const canvas = { width: 10, height: 10, getContext: () => fakeGl() };
  const scene = { duration: 60_000, frame: () => ({}), still: 0 };
  let intro;
  try {
    intro = createIntro(canvas, scene, {}, { pixelRatio: 1 });
  } catch (e) {
    assert.fail(`the intro could not be built on the stand-in GL: ${e.message}`);
  }
  const stops = [];
  const context = {
    state: 'running',
    currentTime: 0,
    destination: {},
    createBufferSource: () => ({ connect() {}, start() {}, stop: () => stops.push('stop'), disconnect: () => stops.push('disconnect') }),
  };
  const playing = intro.play({ audio: {}, context });
  intro.destroy();
  const ended = await Promise.race([playing.then(() => 'ended'), new Promise((r) => setTimeout(() => r('hung'), 200))]);
  assert.equal(ended, 'ended', "play()'s promise ends when the intro is destroyed");
  assert.ok(stops.includes('stop'), 'its sound is stopped');
});

// ── each app's hold (the owner, 2026-12-01: the icon stays "as long as the intro was before …
// and then go to the app"; every app's own value lives here, never in the app) ────────────────

test('⛔ each app holds its icon for its old intro’s length, and the whole intro stays under 12 s', async () => {
  const { HOLD_MS, LEAVE_MS } = await import('./kit/core/intro.js');
  assert.deepEqual(HOLD_MS, { 'file-manager': 8020, 'midi-master': 8127, sourcerer: 8127, wavelyne: 8409 });
  for (const [app, hold] of Object.entries(HOLD_MS)) {
    assert.ok(hold + LEAVE_MS < 12_000, `${app}: ${hold} + ${LEAVE_MS} ms`);
  }
  assert.ok(Object.isFrozen(HOLD_MS));
});
