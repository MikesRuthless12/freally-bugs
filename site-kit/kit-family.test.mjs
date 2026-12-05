// The family every site lists (footer, home-page strip): the six products on
// freallyproducts.com, and nothing retired (the owner, 2026-12-05: "Freally OS",
// "Freally Teleprompt", "Freally Sourcerer", "Freally File Manager", "Freally
// Capture" and "Freally Wavelyne" "and that is it"; then "yes, add Freally OS").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const build = readFileSync(join(HERE, 'kit', 'build.mjs'), 'utf8');
const family = build.slice(build.indexOf('export const FAMILY'), build.indexOf('];', build.indexOf('export const FAMILY')));
const slugs = [...family.matchAll(/slug: '([^']+)'/g)].map((m) => m[1]);
const names = [...family.matchAll(/name: '([^']+)'/g)].map((m) => m[1]);

test('the family is the six products, Freally OS included', () => {
  assert.deepEqual(slugs, ['wavelyne', 'sourcerer', 'teleprompt', 'file-manager', 'capture', 'os']);
  assert.equal(names[slugs.indexOf('os')], 'Freally OS');
});

test('every family member has its icon in the kit', () => {
  for (const slug of slugs) assert.ok(existsSync(join(HERE, 'kit', 'family', `${slug}.png`)), `kit/family/${slug}.png`);
});

test('no retired product is in the family', () => {
  const publish = readFileSync(join(HERE, '..', 'publish.py'), 'utf8');
  const retired = publish.slice(publish.indexOf('RETIRED = {'), publish.indexOf('}', publish.indexOf('RETIRED = {')));
  const gone = [...retired.matchAll(/"([a-z-]+)":/g)].map((m) => m[1]);
  assert.ok(gone.length === 5, `RETIRED read: ${gone}`);
  for (const slug of gone) assert.ok(!slugs.includes(slug), `${slug} is retired`);
});
