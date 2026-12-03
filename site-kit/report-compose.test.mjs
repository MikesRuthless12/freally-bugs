// node --test site-kit/
//
// ⛔ Reports with no server (the owner, 2026-12-03): the report page fills in a
// GitHub issue and an email, the same subject and the same words in both, and
// the person sends them. Nothing is sent from the page, and nothing has to be
// renewed or paid for.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const R = require('./report-compose.js');

const APP = {
  product: 'wavelyne',
  kind: 'crash',
  type: 'panic',
  message: 'index out of bounds: the len is 3 but the index is 7',
  location: 'crates/wavelyne-dsp/src/mix.rs:120:9',
  version: '0.17.0',
  build: 'abc1234',
  os: 'Windows 11 (26100)',
  host: 'standalone',
  time: 1764756000,
  crash_id: 'c-42',
  frames: ['wavelyne_dsp::mix::sum', 'wavelyne_audio::live::run'],
};

const params = (url) => new URL(url).searchParams;
const mailtoParams = (url) => new URLSearchParams(url.slice(url.indexOf('?') + 1));

test('the issue and both emails carry the same subject and the same report', () => {
  const report = R.compose({ productName: 'Freally Wavelyne', app: APP, what: 'I pressed play', steps: '1. open\n2. play', lang: 'en', id: 'R-ABCDEFGH' });
  const links = R.links({ repo: 'MikesRuthless12/freally-bugs', subject: report.subject, body: report.body });

  assert.equal(report.subject, '[Freally Wavelyne 0.17.0] Crash: index out of bounds: the len is 3 but the index is 7 · R-ABCDEFGH');
  assert.match(links.github, /^https:\/\/github\.com\/MikesRuthless12\/freally-bugs\/issues\/new\?/);
  assert.equal(params(links.github).get('title'), report.subject);
  assert.equal(params(links.github).get('body'), report.body);
  assert.equal(params(links.gmail).get('to'), R.EMAIL);
  assert.equal(params(links.gmail).get('su'), report.subject);
  assert.equal(params(links.gmail).get('body'), report.body);
  assert.ok(links.mailto.startsWith(`mailto:${R.EMAIL}?`));
  assert.equal(mailtoParams(links.mailto).get('subject'), report.subject);
  assert.equal(mailtoParams(links.mailto).get('body').replace(/\r\n/g, '\n'), report.body);
  for (const part of ['I pressed play', '1. open', 'crates/wavelyne-dsp/src/mix.rs:120:9', '0.17.0', 'abc1234', 'c-42', 'wavelyne_dsp::mix::sum']) {
    assert.ok(report.body.includes(part), `the body has ${part}`);
  }
});

test('a long report is cut to fit each link, the subject never', () => {
  const app = { ...APP, frames: Array.from({ length: 300 }, (_, i) => `frame_${i}::with::a::long::path`) };
  const report = R.compose({ productName: 'Freally Wavelyne', app, what: 'ü'.repeat(4000), steps: '🎹'.repeat(2000), lang: 'de', id: 'R-ABCDEFGH' });
  const links = R.links({ repo: 'MikesRuthless12/freally-bugs', subject: report.subject, body: report.body });

  assert.ok(links.github.length <= R.LIMITS.github, `github ${links.github.length}`);
  assert.ok(links.gmail.length <= R.LIMITS.gmail, `gmail ${links.gmail.length}`);
  assert.ok(links.mailto.length <= R.LIMITS.mailto, `mailto ${links.mailto.length}`);
  for (const url of [links.github, links.gmail]) {
    const p = params(url);
    assert.equal(p.get('title') ?? p.get('su'), report.subject);
    assert.ok(p.get('body').endsWith(R.CUT), 'a cut report says so');
  }
  assert.equal(mailtoParams(links.mailto).get('subject'), report.subject);
  // ⛔ never half a character: a cut between surrogates would not even encode
  assert.ok(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(mailtoParams(links.mailto).get('body')));
});

test("the person's home folder never leaves in the details", () => {
  const app = {
    ...APP,
    message: 'cannot open C:\\Users\\alice\\Music\\take 1.wav or C:/Users/alice/x.mid',
    location: '/Users/bob/src/main.rs:1:1',
    frames: ['/home/carol/.cache/freally/x'],
  };
  const { body } = R.compose({ productName: 'Freally Wavelyne', app, what: 'my file at C:\\Users\\alice\\Desktop', steps: '', lang: 'en', id: 'R-ABCDEFGH' });
  for (const name of ['alice', 'bob', 'carol']) assert.ok(!body.includes(name), `${name} is gone`);
  assert.ok(body.includes('C:\\Users\\<you>\\Music\\take 1.wav'));
  assert.ok(body.includes('/Users/<you>/src/main.rs:1:1'));
  assert.ok(body.includes('/home/<you>/.cache/freally/x'));
});

test('a report started on the site, with no facts from the app, still has a subject and a body', () => {
  const report = R.compose({ productName: 'Freally Flipcopy', app: null, what: 'The export button\ndoes nothing', steps: '', lang: 'en', id: 'R-0000AAAA' });
  assert.equal(report.subject, '[Freally Flipcopy] Problem: The export button · R-0000AAAA');
  assert.ok(report.body.includes('does nothing'));
  assert.ok(!report.body.includes('recorded'), 'no facts section without facts');
});

test('a report with nothing typed is still a report', () => {
  const report = R.compose({ productName: 'Freally Flipcopy', app: null, what: '  ', steps: '', lang: 'en', id: 'R-0000AAAA' });
  assert.equal(report.subject, '[Freally Flipcopy] Problem: (not said) · R-0000AAAA');
});

test('the same report gets the same number, so an issue and an email about it pair up', () => {
  const a = R.reportId('eyJwcm9kdWN0Ijoid2F2ZWx5bmUifQ');
  assert.equal(a, R.reportId('eyJwcm9kdWN0Ijoid2F2ZWx5bmUifQ'));
  assert.notEqual(a, R.reportId('eyJwcm9kdWN0IjoiZmxpcGNvcHkifQ'));
  assert.match(a, /^R-[0-9A-HJKMNP-TV-Z]{8}$/);
});

test('only an owner/name pair is taken as the issues repository', () => {
  assert.equal(R.issuesRepo('MikesRuthless12/freally-teleprompt'), 'MikesRuthless12/freally-teleprompt');
  for (const bad of ['', '{{ISSUES}}', 'https://evil.example/x', 'a/b/c', '../x', 'a b/c']) {
    assert.equal(R.issuesRepo(bad), R.DEFAULT_REPO, bad);
  }
});
