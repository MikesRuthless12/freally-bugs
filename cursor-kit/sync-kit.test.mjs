// node --test cursor-kit/
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

import { classic, manifestOf } from './sync-kit.mjs';

const KIT = join(dirname(fileURLToPath(import.meta.url)), 'kit');
const source = readFileSync(join(KIT, 'cursor.js'), 'utf8');

test("the sites' classic copy has no export left and parses as a script", () => {
  const script = classic(source, 'test');
  assert.doesNotMatch(script, /^export\b/m);
  assert.doesNotThrow(() => new Function(script));
});

test('the classic copy mounts itself once the document is parsed, and says so on window', () => {
  const seen = [];
  const window = {};
  const document = {
    readyState: 'loading',
    addEventListener: (type, fn) => seen.push([type, fn]),
    defaultView: null,
    body: null,
  };
  runInNewContext(classic(source, 'test'), { window, document, WeakMap, Set, Math });
  assert.equal(typeof window.FreallyCursor.mountCursor, 'function');
  assert.deepEqual(
    seen.map(([type]) => type),
    ['DOMContentLoaded'],
  );
  // no body yet: mounting is a no-op that still hands back an unmount
  assert.equal(typeof seen[0][1](), 'undefined');
});

test('classic refuses what a classic script cannot hold', () => {
  assert.throws(() => classic("import x from 'y';\n", 'test'), /imports/);
  assert.throws(() => classic('export default 1;\n', 'test'), /export/);
});

test('the manifest names every kit file and hashes to its version', () => {
  const { version, files } = manifestOf(KIT);
  assert.deepEqual(Object.keys(files), ['cursor.css', 'cursor.d.ts', 'cursor.js']);
  assert.match(version, /^[0-9a-f]{12}$/);
});
