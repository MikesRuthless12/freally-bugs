// node --test cursor-kit/
//
// ⛔ Every kit's gate reads only inside its kit (Gemini's review of Flipcopy,
// 2026-12-01, S-9): a manifest's paths were joined onto the kit's folder
// as they were, so `../…` read a file outside it.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const GATES = [
  ['cursor', '../cursor-kit/check-cursor-kit.mjs'],
  ['plot', '../plot-kit/check-plot-kit.mjs'],
  ['eula', '../eula-kit/check-eula-kit.mjs'],
  ['intro', '../intro-kit/check-intro-kit.mjs'],
];

for (const [name, gate] of GATES) {
  test(`the ${name} kit's gate refuses a manifest path outside the kit`, async () => {
    const { problems } = await import(new URL(gate, import.meta.url));
    const root = mkdtempSync(join(tmpdir(), `freally-${name}-gate-`));
    const kit = join(root, 'kit');
    mkdirSync(join(kit, 'core'), { recursive: true });
    writeFileSync(join(root, 'outside.txt'), 'not the kit\n');
    writeFileSync(
      join(kit, 'manifest.json'),
      JSON.stringify({ version: 'x', layers: { core: 'x', '..': 'x' }, files: { '../outside.txt': 'x', 'core/../../outside.txt': 'x' } }),
    );
    const found = problems(kit).join('\n');
    assert.match(found, /\.\.\/outside\.txt is not a path inside the kit/);
    assert.match(found, /core\/\.\.\/\.\.\/outside\.txt is not a path inside the kit/);
  });
}
