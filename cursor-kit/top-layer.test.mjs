// node --test cursor-kit/
//
// ⛔ The cursor above a modal dialog (Gemini's review of the sites, 2026-12-01,
// B-1): a `<dialog>` opened with showModal() and its backdrop sit in the
// browser's top layer, above every z-index, so the ring drew under them while
// the system's arrow stayed hidden: no pointer at all over a zoomed picture.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { toTopLayer } from './kit/cursor.js';

const KIT = join(dirname(fileURLToPath(import.meta.url)), 'kit');

/** A box as a browser with popovers has it, recording what was asked of it. */
function fakeBox() {
  const calls = [];
  const attrs = {};
  let open = false;
  return {
    calls,
    attrs,
    hasAttribute: (name) => name in attrs,
    setAttribute: (name, value) => {
      attrs[name] = value;
    },
    matches: (selector) => selector === ':popover-open' && open,
    showPopover: () => {
      calls.push('show');
      open = true;
    },
    hidePopover: () => {
      calls.push('hide');
      open = false;
    },
  };
}

test('the cursor joins the top layer as a manual popover', () => {
  const box = fakeBox();
  assert.equal(toTopLayer(box), true);
  assert.equal(box.attrs.popover, 'manual');
  assert.deepEqual(box.calls, ['show']);
});

test('lifted again, it is shown again, so it is the newest in the top layer, above a dialog opened since', () => {
  const box = fakeBox();
  toTopLayer(box);
  toTopLayer(box);
  assert.deepEqual(box.calls, ['show', 'hide', 'show']);
});

test('a browser without popovers keeps the old stacking, and nothing throws', () => {
  assert.equal(toTopLayer({ hasAttribute: () => false, setAttribute() {} }), false);
  const box = fakeBox();
  box.showPopover = () => {
    throw new Error('InvalidStateError');
  };
  assert.equal(toTopLayer(box), false);
});

test("the box undoes the browser's own popover styles", () => {
  const css = readFileSync(join(KIT, 'cursor.css'), 'utf8');
  const rule = /\.freally-cursor\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  for (const declaration of [/margin:\s*0/, /padding:\s*0/, /border:\s*0/, /background:\s*transparent/, /overflow:\s*visible/]) {
    assert.match(rule, declaration);
  }
});
