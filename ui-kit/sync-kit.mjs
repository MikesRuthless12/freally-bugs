#!/usr/bin/env node
/**
 * Seals the Freally UI kit and copies it, whole, into one or more apps.
 *
 *   node ui-kit/sync-kit.mjs "<app repo>" ["<app repo 2>" …]
 *   node ui-kit/sync-kit.mjs --seal          only re-seal kit/manifest.json
 *
 * The kit lands in `<app>/src/ui-kit/`. ⛔ An app's copy is never edited in
 * place: it is replaced from here, and the app's own gate
 * (`scripts/check-ui-kit.mjs`) refuses a copy whose files differ from this
 * manifest, or — on a machine with this folder — a manifest that is not this
 * one.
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

function seal() {
  const manifest = manifestOf();
  writeFileSync(join(KIT, MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`);
  process.stdout.write(`ui-kit ${manifest.version} sealed (${Object.keys(manifest.files).length} files)\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  seal();
  const targets = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  for (const app of targets) {
    if (!existsSync(app) || !statSync(app).isDirectory()) {
      process.stderr.write(`⛔ ${app} is not a directory\n`);
      process.exitCode = 1;
      continue;
    }
    const dest = join(app, 'src', 'ui-kit');
    rmSync(dest, { recursive: true, force: true });
    for (const path of [...kitFiles(), MANIFEST]) {
      const to = join(dest, ...path.split('/'));
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(join(KIT, ...path.split('/')), to);
    }
    process.stdout.write(`ui-kit → ${dest}\n`);
  }
}
