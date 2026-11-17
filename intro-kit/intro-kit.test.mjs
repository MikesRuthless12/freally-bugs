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
