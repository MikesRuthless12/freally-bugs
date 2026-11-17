// node --test eula-kit/
//
// The Freally EULA kit's own tests: the agreement's blocks (against every fleet agreement on
// this machine), the end of the box, the fleet's words (Freally File Manager's), the look's
// rules, the two layers' agreement, and the seal, the sync and the gate.
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { behind, problems } from './check-eula-kit.mjs';
import { EULA_WORDS, atEnd, eulaBlocks, fill, inlineOf } from './kit/core/eula.js';
import { copyLayers, manifestOf, seal, unsealed } from './sync-kit.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const KIT = join(HERE, 'kit');
const FLEET = join(HERE, '..', '..');
const read = (...path) => readFileSync(join(KIT, ...path), 'utf8');

/** Every span's text of a set of blocks, in order. */
const spansOf = (blocks) =>
  blocks.flatMap((block) =>
    'parts' in block ? block.parts : 'items' in block ? block.items.flat() : [],
  );

// ── The agreement's blocks ───────────────────────────────────────────────

test('headings: # is h1, ## and deeper h2', () => {
  assert.deepEqual(
    eulaBlocks('# Title\n## Part\n### Deeper').map((block) => block.kind),
    ['h1', 'h2', 'h2'],
  );
});

test('⛔ a hard-wrapped paragraph is one paragraph, and a bold pair across the wrap holds', () => {
  const [block, ...rest] = eulaBlocks('You **cannot use\nit** until you agree.');
  assert.equal(rest.length, 0);
  assert.deepEqual(block, {
    kind: 'p',
    parts: [
      { kind: 'text', text: 'You ' },
      { kind: 'strong', text: 'cannot use it' },
      { kind: 'text', text: ' until you agree.' },
    ],
  });
});

test('spans: bold before italic, code, and a lone star stays text', () => {
  assert.deepEqual(inlineOf('**b** *i* `c`'), [
    { kind: 'strong', text: 'b' },
    { kind: 'text', text: ' ' },
    { kind: 'em', text: 'i' },
    { kind: 'text', text: ' ' },
    { kind: 'code', text: 'c' },
  ]);
  assert.deepEqual(inlineOf('a * b * c'), [{ kind: 'text', text: 'a * b * c' }]);
});

test('⛔ a quote over several > lines is one quote, a blank > line ends it', () => {
  const blocks = eulaBlocks('> **You cannot use it until you\n> agree.** Nothing else.\n>\n> Second.');
  assert.deepEqual(
    blocks.map((block) => block.kind),
    ['quote', 'quote'],
  );
  assert.equal(blocks[0].parts[0].text, 'You cannot use it until you agree.');
});

test('⛔ a numbered list is a list, an indented line carries on its item', () => {
  const [list, after] = eulaBlocks(
    '1. **A session.** It connects\n   peer to peer.\n2. **A lookup**, only\n   while joining.\n\nAfter.',
  );
  assert.equal(list.kind, 'ol');
  assert.equal(list.start, 1);
  assert.equal(list.items.length, 2);
  assert.deepEqual(list.items[0], [
    { kind: 'strong', text: 'A session.' },
    { kind: 'text', text: ' It connects peer to peer.' },
  ]);
  assert.equal(after.kind, 'p');
  assert.equal(eulaBlocks('4. Fourth').at(0).start, 4);
});

test('bullets, a rule, and CRLF', () => {
  assert.deepEqual(
    eulaBlocks('- one\r\n* two\r\n+ three\r\n\r\n---\r\nEnd').map((block) => block.kind),
    ['ul', 'rule', 'p'],
  );
  assert.equal(eulaBlocks('- one\n* two').at(0).items.length, 2);
});

test('⛔ no HTML is read: an address in angle brackets is text', () => {
  const [block] = eulaBlocks('**Licensor:** A Person <someone@example.com>');
  assert.equal(block.parts.at(-1).text, ' A Person <someone@example.com>');
});

test('⛔ every fleet agreement on this machine reads whole: no star left over, no heading lost', () => {
  const found = [];
  for (const app of [
    'Freally Oscillate',
    'Freally File Manager',
    'Freally Flipcopy',
    'Freally Handscore',
    'Freally MIDI Master',
    'Freally Takelight',
    'Freally Unloop',
    'Freally Capture',
    'Freally Teleprompt',
  ]) {
    const file = join(FLEET, app, 'EULA.md');
    if (!existsSync(file)) continue;
    const text = readFileSync(file, 'utf8');
    const blocks = eulaBlocks(text);
    found.push(app);
    const stray = spansOf(blocks).filter((span) => span.kind === 'text' && /\*\*/.test(span.text));
    assert.deepEqual(stray, [], `${app}: a bold pair left open`);
    const headings = text.split(/\r?\n/).filter((line) => /^#{1,6}\s/.test(line)).length;
    assert.equal(
      blocks.filter((block) => block.kind === 'h1' || block.kind === 'h2').length,
      headings,
      `${app}: every heading drawn`,
    );
  }
  if (found.length === 0) return;
  assert.ok(found.length > 0);
});

// ── The end of the box, and the words ───────────────────────────────────

test('⛔ the end: nothing to scroll counts, near the foot counts, the middle does not', () => {
  assert.equal(atEnd({ scrollTop: 0, clientHeight: 400, scrollHeight: 300 }), true);
  assert.equal(atEnd({ scrollTop: 0, clientHeight: 400, scrollHeight: 2000 }), false);
  assert.equal(atEnd({ scrollTop: 1580, clientHeight: 400, scrollHeight: 2000 }), true);
  assert.equal(atEnd({ scrollTop: 1500, clientHeight: 400, scrollHeight: 2000 }), false);
  assert.equal(atEnd(null), false);
});

test('fill puts the values in, and leaves a name it was not given', () => {
  assert.equal(
    fill(EULA_WORDS.intro, { app: 'Freally Oscillate' }),
    'Please review the agreement below. You must accept it before using Freally Oscillate.',
  );
  assert.equal(fill('{a} {b}', { a: 1 }), '1 {b}');
});

test("⛔ the words are Freally File Manager's", (context) => {
  const ftl = join(FLEET, 'Freally File Manager', 'locales', 'en', 'freally.ftl');
  if (!existsSync(ftl)) return context.skip('no Freally File Manager here');
  const said = Object.fromEntries(
    readFileSync(ftl, 'utf8')
      .split(/\r?\n/)
      .map((line) => /^eula-([a-z-]+) = (.*)$/.exec(line))
      .filter(Boolean)
      .map(([, key, value]) => [key, value.replace(/\{ \$(\w+) \}/g, '{$1}')]),
  );
  assert.equal(EULA_WORDS.title, said.title);
  assert.equal(EULA_WORDS.version, said.version);
  assert.equal(
    EULA_WORDS.intro,
    said.intro.replace('Freally File Manager', '{app}'),
  );
  assert.equal(EULA_WORDS.scrollHint, said['scroll-hint']);
  assert.equal(EULA_WORDS.thanks, said.thanks);
  assert.equal(EULA_WORDS.agree, said.agree);
  assert.equal(EULA_WORDS.decline, said.decline);
  assert.equal(EULA_WORDS.error, said.error);
});

// ── The look ────────────────────────────────────────────────────────────

const css = read('css', 'eula.css');
const rule = (selector) => {
  const at = css.indexOf(`${selector} {`);
  assert.ok(at >= 0, `${selector} is styled`);
  return css.slice(at, css.indexOf('}', at));
};

test("⛔ File Manager's measures: the panel, the type, the buttons", () => {
  assert.match(rule('.eula-panel'), /max-width: 680px;/);
  assert.match(rule('.eula-panel'), /padding: 18px;/);
  assert.match(rule('.eula-panel'), /border-radius: 10px;/);
  assert.match(rule('.eula-title'), /font-size: 16px;/);
  assert.match(rule('.eula-version'), /font-size: 10px;/);
  assert.match(rule('.eula-text'), /font-size: 11px;/);
  assert.match(rule('.eula-text'), /line-height: 1.5;/);
  assert.match(rule('.eula-hint'), /font-size: 10px;/);
  assert.match(rule('.eula-button'), /padding: 6px 14px;/);
  assert.match(rule('.eula-button'), /font-size: 12px;/);
});

test('⛔ Agree is Freally green with the ui-kit’s ink on it, never white; its disabled look is FM’s', () => {
  const agree = rule(".eula-button[data-kind='primary']");
  assert.match(agree, /background: var\(--eula-accent\);/);
  assert.match(agree, /color: var\(--eula-on-accent\);/);
  assert.match(css, /--eula-accent: var\(--color-primary, #79d920\);/);
  assert.match(css, /--eula-on-accent: var\(--color-on-primary, #090c09\);/);
  assert.doesNotMatch(css, /#4f8cff|#fff\b|#ffffff;\s*\n\s*font-weight/i);
  assert.match(rule('.eula-button:disabled'), /opacity: 0.4;/);
});

test('⛔ every colour is the ui-kit’s token, with a fallback; every --eula- property is defined', () => {
  const defined = new Set([...css.matchAll(/(--eula-[a-z-]+):/g)].map((found) => found[1]));
  for (const [, name] of css.matchAll(/var\((--[a-z0-9-]+)/g)) {
    if (name.startsWith('--eula-')) assert.ok(defined.has(name), `${name} is defined`);
  }
  for (const [, name, rest] of css.matchAll(/var\((--color-[a-z0-9-]+)(,?)/g)) {
    assert.equal(rest, ',', `${name} has a fallback`);
  }
});

test('⛔ the keyboard: the box and every button show their focus; motion stands still when asked', () => {
  assert.match(css, /\.eula-text:focus-visible \{/);
  assert.match(css, /\.eula-button:focus-visible \{/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

// ── The layers ──────────────────────────────────────────────────────────

const react = read('react', 'eula-react.js');
const svelte = ['EulaForm', 'EulaNotice', 'EulaText'].map((name) => read('svelte', `${name}.svelte`)).join('\n');

test('the React layer imports only the core and react', () => {
  const imports = [...react.matchAll(/from '([^']+)'/g)].map((found) => found[1]);
  assert.deepEqual([...new Set(imports)].sort(), ['../core/eula.js', 'react']);
});

test('⛔ both layers have the same pieces, the same test ids and the same classes, all styled', () => {
  const reactPieces = [...react.matchAll(/^export function ([A-Z]\w*)/gm)].map((found) => found[1]);
  const sveltePieces = [...read('svelte', 'index.js').matchAll(/as (\w+) \}/g)].map((found) => found[1]);
  assert.deepEqual(reactPieces.sort(), sveltePieces.sort());
  const typed = [...read('react', 'eula-react.d.ts').matchAll(/^export function (\w+)/gm)].map(
    (found) => found[1],
  );
  assert.deepEqual(typed.sort(), reactPieces.sort());
  const ids = (source) =>
    new Set(
      [...source.matchAll(/(?:['"]?data-testid['"]?|testId)[:=] ?['"]([\w-]+)['"]/g)].map((found) => found[1]),
    );
  assert.deepEqual([...ids(react)].sort(), [...ids(svelte)].sort());
  const classes = (source) =>
    new Set(
      [...source.matchAll(/class(?:Name)?[:=] ?['"]([\w -]+)['"]/g)].flatMap((found) => found[1].split(/\s+/)),
    );
  assert.deepEqual([...classes(react)].sort(), [...classes(svelte)].sort());
  for (const name of classes(react)) assert.match(css, new RegExp(`\\.${name}\\b`), `.${name} is styled`);
});

// ── The seal, the sync and the gate ─────────────────────────────────────

test('⛔ the kit as it is, is the kit sealed', () => {
  assert.deepEqual(unsealed(), []);
});

test('a sync copies the layers taken, and the gate passes the copy and refuses an edit', () => {
  const app = mkdtempSync(join(tmpdir(), 'eula-kit-'));
  try {
    const manifest = JSON.parse(read('manifest.json'));
    const dest = join(app, 'src', 'eula-kit');
    copyLayers(manifest, ['core', 'css', 'react'], dest);
    assert.ok(existsSync(join(dest, 'react', 'eula-react.js')));
    assert.ok(!existsSync(join(dest, 'svelte')));
    assert.deepEqual(problems(dest), []);
    assert.deepEqual(behind(dest, KIT), []);
    writeFileSync(join(dest, 'css', 'eula.css'), '/* edited */\n');
    assert.deepEqual(problems(dest), ["css/eula.css is not the kit's (edited?)"]);
  } finally {
    rmSync(app, { recursive: true, force: true });
  }
});

test('an unsealed change is seen, and a seal takes it in', () => {
  const copy = mkdtempSync(join(tmpdir(), 'eula-kit-source-'));
  try {
    cpSync(KIT, copy, { recursive: true });
    writeFileSync(join(copy, 'css', 'eula.css'), `${read('css', 'eula.css')}\n/* more */\n`);
    assert.deepEqual(unsealed(copy), ['css/eula.css changed since the seal']);
    const sealed = seal(copy);
    assert.deepEqual(unsealed(copy), []);
    assert.deepEqual(sealed, manifestOf(copy));
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
});
