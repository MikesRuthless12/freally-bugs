// node --test site-kit/
//
// ⛔ The site kit's safety, from Gemini's review (2026-12-01; Home's S-1..S-5
// and B-2, Flipcopy Site's B-2): every test builds a copy of `test-site/`
// (Home's sources) with the kit as it is here, after planting one fault.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { renderInline } from './kit/markdown.mjs';
import { markupWithin, scanPage, tagsOf } from './kit/safety.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

/** A fresh site: the fixture's sources, this kit (sealed as it is), built once. */
function site() {
  const dir = mkdtempSync(join(tmpdir(), 'freally-kit-'));
  cpSync(join(HERE, 'test-site'), dir, { recursive: true });
  cpSync(join(HERE, 'kit'), join(dir, 'kit'), { recursive: true });
  const first = build(dir);
  assert.equal(first.status, 0, `the fixture builds clean: ${first.stderr}`);
  return dir;
}

function build(dir, ...flags) {
  const run = spawnSync(process.execPath, [join(dir, 'kit', 'build.mjs'), dir, ...flags], { encoding: 'utf8' });
  return { status: run.status, out: run.stdout, stderr: run.stderr };
}

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const write = (path, value) => writeFileSync(path, typeof value === 'string' ? value : `${JSON.stringify(value, null, 2)}\n`);
const plant = (dir, markup) => {
  const path = join(dir, 'src', 'index.html');
  const open = '<kit-section id="about" label="kit.label.about">';
  const source = readFileSync(path, 'utf8');
  assert.ok(source.includes(open), 'the fixture has its about section');
  write(path, source.replace(open, `${open}\n${markup}`));
};
const snapshot = (dir) => {
  const files = {};
  for (const name of ['index.html', ...readdirSync(join(dir, 'i18n')).map((n) => `i18n/${n}`)]) {
    files[name] = readFileSync(join(dir, name), 'utf8');
  }
  return files;
};

test('S-1: a translation may not add markup its English lacks', () => {
  const dir = site();
  const path = join(dir, 'i18n', 'de.json');
  const de = json(path);
  const key = Object.keys(json(join(dir, 'i18n', 'en.json'))).find((k) => k === 'hero.headline');
  assert.ok(key, 'the fixture has a rich headline');
  de[key] = `${de[key]} <a href="https://phish.example/">Login</a>`;
  write(path, de);
  const run = build(dir, '--check');
  assert.equal(run.status, 1);
  assert.match(run.stderr, /de.*hero\.headline.*markup/);
});

test('S-1: a translation may drop an emphasis its English has', () => {
  assert.deepEqual(markupWithin('ein <strong>Wort</strong>', 'a <strong>word</strong> and <em>more</em>'), []);
  assert.deepEqual(markupWithin('<img src="x">', '<strong>a</strong>'), ['img src="x"']);
  // a cycling headline's words are the language's own; its key and class are not
  const english = '<span class="cycle" data-cycle="hero.cycle" data-words="One|Two">One</span>';
  assert.deepEqual(markupWithin('<span class="cycle" data-cycle="hero.cycle" data-words="Eins|Zwei">Eins</span>', english), []);
  assert.equal(markupWithin('<span class="cycle" data-cycle="other.key" data-words="x">x</span>', english).length, 1);
  // leaving the words out is fine; adding an attribute is not
  assert.deepEqual(markupWithin('<span class="cycle" data-cycle="hero.cycle">Eins</span>', english), []);
  assert.equal(markupWithin('<span class="cycle" data-cycle="hero.cycle" onclick="x()">Eins</span>', english).length, 1);
});

test('S-2: a Markdown link is https or this site\'s own, nothing else', () => {
  assert.equal(renderInline('[x](//evil.example/a)'), '[x](//evil.example/a)');
  assert.equal(renderInline('[x](http://plain.example/)'), '[x](http://plain.example/)');
  assert.equal(renderInline('[x](\\\\evil.example)'), '[x](\\\\evil.example)');
  assert.doesNotMatch(renderInline('[a](foo`bar`baz)'), /href="[^"]*<code>/);
  assert.equal(renderInline('[ok](https://freallyproducts.com/)'), '<a href="https://freallyproducts.com/">ok</a>');
  assert.equal(renderInline('[ok](features.html#copy)'), '<a href="features.html#copy">ok</a>');
});

test('S-3: the page check reads tags as a browser does', () => {
  const exists = () => true;
  const found = (html) => scanPage(html, { what: 'p', exists }).join('\n');
  assert.match(found('<link href="https://evil.example/a.css" rel="stylesheet">'), /another origin/);
  assert.match(found('<img srcset="https://evil.example/a.png 2x">'), /another origin/);
  assert.match(found('<video poster="//evil.example/p.png"></video>'), /another origin/);
  assert.match(found('<SCRIPT>alert(1)</SCRIPT>'), /inline script/);
  assert.match(found('<img/src="a.png"/onerror="x()">'), /event handler/);
  assert.match(found("<p style='color:red'>"), /inline style/);
  assert.match(found('<style>p{}</style>'), /<style>/);
  assert.match(found('<a href="java&#115;cript:alert(1)">x</a>'), /not https/);
  assert.match(found('<meta http-equiv="refresh" content="0;url=https://e.example">'), /refresh/);
  assert.equal(found('<a href="https://freallyproducts.com/">x</a><img src="kit/art/chat.svg" alt="">'), '');
  assert.deepEqual(tagsOf('<!-- <script> --><b>').map((t) => t.name), ['b']);
  // A browser ends a comment at `<!-->`, `<!--->` and `--!>` too: a tag after
  // one is a tag (the kit's own review of these fixes, 2026-12-03).
  assert.match(found('<!--><img src="a.png" onerror="x()">'), /event handler/);
  assert.match(found('<!---><img src="a.png" onerror="x()">'), /event handler/);
  assert.match(found('<!-- x --!><img src="a.png" onerror="x()">'), /event handler/);
});

test('a translated attribute is only ever words: never a URL or a handler', () => {
  const dir = site();
  plant(dir, '<img src="kit/art/chat.svg" alt="x" data-i18n-attr="src:hero.badge">');
  const run = build(dir, '--check');
  assert.equal(run.status, 1);
  assert.match(run.stderr, /data-i18n-attr names "src"/);
});

test('S-3: a built page that loads from elsewhere is refused', () => {
  const dir = site();
  plant(dir, '<link href="https://evil.example/a.css" rel="stylesheet">');
  const run = build(dir, '--check');
  assert.equal(run.status, 1);
  assert.match(run.stderr, /index\.html loads https:\/\/evil\.example\/a\.css from another origin/);
});

test('B-2: a build with a problem writes nothing', () => {
  const dir = site();
  const before = snapshot(dir);
  plant(dir, '<kit-art name="no-such-art"></kit-art>');
  const run = build(dir);
  assert.equal(run.status, 1);
  assert.deepEqual(snapshot(dir), before, 'no page or language file was touched');
});

test('B-2: a missing translation is reported, and the English still written', () => {
  const dir = site();
  const path = join(dir, 'i18n', 'fr.json');
  const fr = json(path);
  delete fr['hero.badge'];
  write(path, fr);
  const run = build(dir);
  assert.equal(run.status, 1);
  assert.match(run.stderr, /fr has no "hero\.badge"/);
});

test('S-4: holes, the icon version and an art name cannot break out', () => {
  const dir = site();
  const config = json(join(dir, 'site.json'));
  config.name = 'Freally <b>Products</b>';
  config.iconVersion = '2"><x';
  write(join(dir, 'site.json'), config);
  plant(dir, '<kit-art name="../art/chat"></kit-art>');
  const run = build(dir);
  assert.equal(run.status, 1);
  assert.match(run.stderr, /kit-art name="\.\.\/art\/chat"/);
  // the art fixed, the rest builds, escaped
  const html = readFileSync(join(dir, 'src', 'index.html'), 'utf8').replace('\n<kit-art name="../art/chat"></kit-art>', '');
  write(join(dir, 'src', 'index.html'), html);
  build(dir);
  const page = readFileSync(join(dir, 'index.html'), 'utf8');
  assert.doesNotMatch(page, /<b>Products<\/b>/);
  assert.match(page, /\?v=2%22%3E%3Cx/);
});

test('S-5: the policy lets no page set a base URL', () => {
  const dir = site();
  const page = readFileSync(join(dir, 'index.html'), 'utf8');
  assert.match(page, /base-uri 'none'/);
});

test("Flipcopy Site's B-2: a changelog that is not there is a problem, not a crash", () => {
  const dir = site();
  const config = json(join(dir, 'site.json'));
  config.pages = ['index', 'changelog'];
  config.changelog = '../NO-CHANGELOG.md';
  write(join(dir, 'site.json'), config);
  const run = build(dir, '--check');
  assert.equal(run.status, 1);
  assert.doesNotMatch(run.stderr, /ENOENT|at file:/);
  assert.match(run.stderr, /changelog.*not there|no changelog/i);
  assert.ok(!existsSync(join(dir, 'changelog.html')));
});

test("Bugs' B-4: the holding page's policy lets its own stylesheets load (the cursor's, from /report-kit/)", () => {
  const page = readFileSync(join(HERE, 'holding.html'), 'utf8');
  const policy = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(page)?.[1] ?? '';
  const styles = /style-src ([^;]+)/.exec(policy)?.[1] ?? '';
  assert.match(styles, /'self'/);
  assert.match(page, /href="\/report-kit\/cursor\.css"/);
});
