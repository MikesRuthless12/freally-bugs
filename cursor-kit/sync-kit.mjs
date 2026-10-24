#!/usr/bin/env node
/**
 * Seals the Freally cursor kit and copies it, whole, into one or more apps.
 *
 *   node cursor-kit/sync-kit.mjs "<web UI root>" ["<web UI root 2>" …]
 *   node cursor-kit/sync-kit.mjs --seal          only re-seal (kit/manifest.json, site/)
 *   node cursor-kit/sync-kit.mjs --site-kit      re-seal, then copy site/ into site-kit/kit/
 *
 * A web UI's root is the folder holding its `src/` and `scripts/`: an app's
 * repo (Flipcopy, Takelight …), or its UI folder (`ui/`, `apps/freally-ui/`).
 * The kit lands in `<root>/src/cursor-kit/` and the gate in
 * `<root>/scripts/check-cursor-kit.mjs`. ⛔ A copy is never edited in place:
 * it is replaced from here, and the gate refuses a copy whose files differ from
 * this manifest, or — on a machine with this folder — a manifest that is not
 * this one.
 *
 * `site/` is the sites' copy, made at every seal: `cursor.js` as a classic
 * script (a site's pages run no modules, so they work from `file://`) that
 * mounts itself, and `cursor.css` as it is. ⚠ `--site-kit` changes the site
 * kit, and publish.py then refuses every site until each is synced, built and
 * pushed: run it only as one fleet-wide site sync.
 *
 * The manifest's `version` is the first 12 hex digits of the sha256 of every
 * file's name and hash, so two apps on the same version hold the same kit.
 */

import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const KIT = join(HERE, 'kit');
const SITE = join(HERE, 'site');
const GATE = 'check-cursor-kit.mjs';
const MANIFEST = 'manifest.json';

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(path));
    else out.push(path);
  }
  return out;
}

/** Every file of the kit but its manifest, as `/`-separated paths, sorted. */
export function kitFiles(dir = KIT) {
  return walk(dir)
    .map((file) => relative(dir, file).split('\\').join('/'))
    .filter((path) => path !== MANIFEST)
    .sort();
}

/** The manifest of the kit in `dir`: its version and each file's sha256. */
export function manifestOf(dir = KIT) {
  const files = Object.fromEntries(
    kitFiles(dir).map((path) => [path, sha256(readFileSync(join(dir, path)))]),
  );
  const version = sha256(
    Object.entries(files)
      .map(([path, hash]) => `${path} ${hash}`)
      .join('\n'),
  ).slice(0, 12);
  return { version, files };
}

/**
 * `cursor.js` as a classic script: its `export`s dropped, the whole wrapped in
 * a function, `window.FreallyCursor` set, and the cursor mounted once the
 * document is parsed.
 */
export function classic(source, version) {
  if (/^\s*import\b/m.test(source))
    throw new Error('cursor.js imports: a classic script cannot');
  const body = source.replace(/^export (?=(?:async )?(?:const|let|function|class)\b)/gm, '');
  if (/^export\b/m.test(body)) throw new Error('cursor.js has an export classic() cannot drop');
  return [
    `/* ⛔ GENERATED from Freally Bugs/cursor-kit/kit/cursor.js (kit ${version}) by its sync-kit.mjs — never edit. */`,
    '(function () {',
    "  'use strict';",
    '',
    body.trimEnd(),
    '',
    '  window.FreallyCursor = { mountCursor: mountCursor };',
    "  if (document.readyState === 'loading')",
    "    document.addEventListener('DOMContentLoaded', function () { mountCursor(); });",
    '  else mountCursor();',
    '})();',
    '',
  ].join('\n');
}

function seal() {
  const manifest = manifestOf();
  writeFileSync(join(KIT, MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`);
  mkdirSync(SITE, { recursive: true });
  writeFileSync(
    join(SITE, 'cursor.js'),
    classic(readFileSync(join(KIT, 'cursor.js'), 'utf8'), manifest.version),
  );
  copyFileSync(join(KIT, 'cursor.css'), join(SITE, 'cursor.css'));
  process.stdout.write(
    `cursor-kit ${manifest.version} sealed (${Object.keys(manifest.files).length} files, and site/)\n`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  seal();
  if (process.argv.includes('--site-kit')) {
    const dest = join(HERE, '..', 'site-kit', 'kit');
    for (const name of ['cursor.js', 'cursor.css'])
      copyFileSync(join(SITE, name), join(dest, name));
    process.stdout.write(
      `cursor → ${dest} — now re-seal the site kit, then sync, build and push every site\n`,
    );
  }
  const targets = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  for (const root of targets) {
    if (!existsSync(join(root, 'src')) || !statSync(join(root, 'src')).isDirectory()) {
      process.stderr.write(`⛔ ${root} has no src/: give the web UI's root\n`);
      process.exitCode = 1;
      continue;
    }
    const dest = join(root, 'src', 'cursor-kit');
    rmSync(dest, { recursive: true, force: true });
    for (const path of [...kitFiles(), MANIFEST]) {
      const to = join(dest, ...path.split('/'));
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(join(KIT, ...path.split('/')), to);
    }
    mkdirSync(join(root, 'scripts'), { recursive: true });
    copyFileSync(join(HERE, GATE), join(root, 'scripts', GATE));
    process.stdout.write(`cursor-kit → ${dest} (+ scripts/${GATE})\n`);
  }
}
