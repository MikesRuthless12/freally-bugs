#!/usr/bin/env node
/**
 * Seals the site kit and copies it, whole, into one or more sites.
 *
 *   node site-kit/sync-kit.mjs "<repo>/docs" ["<repo2>/docs" …]
 *   node site-kit/sync-kit.mjs --seal          only re-seal kit/manifest.json
 *
 * ⛔ A site's `kit/` is never edited in place: it is replaced from here, and
 * its own build (`node kit/build.mjs --check`) and publish.py both refuse a kit
 * whose files differ from this manifest.
 */

import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const KIT = join(HERE, 'kit');

execFileSync(process.execPath, [join(KIT, 'build.mjs'), '--seal'], { stdio: 'inherit' });

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(path));
    else out.push(path);
  }
  return out;
}

const targets = process.argv.slice(2).filter((a) => !a.startsWith('--'));
for (const site of targets) {
  if (!existsSync(site) || !statSync(site).isDirectory()) {
    process.stderr.write(`⛔ ${site} is not a directory\n`);
    process.exitCode = 1;
    continue;
  }
  const dest = join(site, 'kit');
  // ⛔ The old kit's files go, so a file the kit dropped does not linger; a
  // `.recovered-partial` leftover of the 2026-11-26 recovery is the owner's and
  // is never removed (the no-delete rule), and the kit never carries one.
  const LEFTOVER = (path) => path.endsWith('.recovered-partial');
  if (existsSync(dest)) for (const file of walk(dest)) if (!LEFTOVER(file)) rmSync(file, { force: true });
  let count = 0;
  for (const file of walk(KIT).filter((path) => !LEFTOVER(path))) {
    const to = join(dest, relative(KIT, file));
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(file, to);
    count += 1;
  }
  process.stdout.write(`kit → ${site} (${count} files)\n`);
}
