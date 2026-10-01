// The page's email rules against the same cases as the backend's:
//   node --test site-kit/emailcheck.test.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const email = require('./emailcheck.js');
const cases = JSON.parse(readFileSync(new URL('../shared/email-cases.json', import.meta.url), 'utf8'));

test('accepts every valid case', () => {
  for (const address of cases.valid) assert.equal(email.isValid(address), true, address);
});

test('refuses every invalid case', () => {
  for (const address of cases.invalid) assert.equal(email.isValid(address), false, address);
});

test('refuses over-long parts', () => {
  assert.equal(email.isValid('a'.repeat(65) + '@example.com'), false);
  assert.equal(email.isValid('a@' + 'b'.repeat(250) + '.com'), false);
});

test('hints the same corrections', () => {
  for (const [address, suggestion] of Object.entries(cases.hints)) {
    assert.equal(email.hint(address), suggestion, address);
  }
});
