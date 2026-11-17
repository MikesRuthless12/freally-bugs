#!/usr/bin/env node
/**
 * Seals the Freally EULA kit and copies the layers an app takes into it.
 *
 *   node eula-kit/sync-kit.mjs --seal
 *       seal: write kit/manifest.json from the kit's files.
 *       ⛔ The kit's own work, after its tests: an app never seals.
 *   node eula-kit/sync-kit.mjs "<web UI root>" [--layers=core,css,react]
 *       copy those layers (default: core,css) of the SEALED kit into <root>/src/eula-kit/
 *       and the gate into <root>/scripts/check-eula-kit.mjs. ⛔ It seals nothing: a source
 *       whose files are not its manifest's (someone is changing the kit) is refused, so an
 *       app's sync can never seal, or carry off, work in progress.
 *
 * A web UI's root is the folder holding its `src/` and `scripts/`: an app's repo, or its UI
 * folder (`ui/`, `apps/freally-ui/`). ⛔ A copy is never edited in place: it is replaced from
 * here, and the gate refuses a copy whose files differ from this manifest, or, on a machine
 * with this folder, a manifest that is not this one's.
 *
 * THE LAYERS (each a folder of kit/; an app takes the ones its form is drawn with):
 *
 *   core     the agreement's Markdown as blocks, the end of its box, the fleet's words
 *            (eula.js, eula.d.ts), framework-free
 *   css      the look: Freally File Manager's form on the fleet's two themes (eula.css)
 *   react    the form as React components, over core and css
 *   svelte   the same as Svelte 5 components, over core and css
 *
 * The manifest names each layer's version (the first 12 hex digits of the sha256 of its files'
 * names and hashes) and the kit's (the same over the layers), so two apps on one layer version
 * hold the same bytes of that layer.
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
const GATE = 'check-eula-kit.mjs';
const MANIFEST = 'manifest.json';
/** The layers an app takes when it names none. */
export const DEFAULT_LAYERS = ['core', 'css'];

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

/** The version a set of files hashes to: `path hash` lines, sha256, 12 hex digits. */
export const versionOf = (files) =>
  sha256(
    Object.entries(files)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([path, hash]) => `${path} ${hash}`)
      .join('\n'),
  ).slice(0, 12);

/** The layer a kit file belongs to: its first folder. */
export const layerOf = (path) => path.split('/')[0];

/** The manifest of the kit in `dir`: its version, each layer's, and each file's sha256. */
export function manifestOf(dir = KIT) {
  const files = Object.fromEntries(
    kitFiles(dir).map((path) => [path, sha256(readFileSync(join(dir, path)))]),
  );
  const layers = {};
  for (const layer of [...new Set(Object.keys(files).map(layerOf))].sort()) {
    layers[layer] = versionOf(
      Object.fromEntries(Object.entries(files).filter(([path]) => layerOf(path) === layer)),
    );
  }
  return { version: versionOf(layers), layers, files };
}

/** Writes the manifest. Answers it. */
export function seal(dir = KIT) {
  const manifest = manifestOf(dir);
  writeFileSync(join(dir, MANIFEST), `${JSON.stringify(manifest, null, 2)}
`);
  return manifest;
}

/**
 * Why the kit in `dir` is not sealed, as sentences, or none: its manifest is the hash of its
 * files as they are. ⚠ A sync refuses an
 * unsealed source: its files are being changed, and its tests have not run on them.
 */
export function unsealed(dir = KIT) {
  const at = join(dir, MANIFEST);
  if (!existsSync(at)) return ['the kit has no manifest: it was never sealed'];
  const sealed = JSON.parse(readFileSync(at, 'utf8'));
  const now = manifestOf(dir);
  const out = [];
  for (const path of new Set([...Object.keys(sealed.files), ...Object.keys(now.files)])) {
    if (!(path in now.files)) out.push(`${path} is in the manifest and gone`);
    else if (!(path in sealed.files)) out.push(`${path} is not in the manifest`);
    else if (sealed.files[path] !== now.files[path]) out.push(`${path} changed since the seal`);
  }
  return out;
}

/** The manifest an app holds: the kit's version, the layers it took, and only their files. */
export function manifestFor(manifest, layers) {
  const unknown = layers.filter((layer) => !(layer in manifest.layers));
  if (unknown.length > 0) {
    throw new Error(
      `no such layer: ${unknown.join(', ')} (the kit has ${Object.keys(manifest.layers).join(', ')})`,
    );
  }
  return {
    version: manifest.version,
    layers: Object.fromEntries(layers.map((layer) => [layer, manifest.layers[layer]])),
    files: Object.fromEntries(
      Object.entries(manifest.files).filter(([path]) => layers.includes(layerOf(path))),
    ),
  };
}

/** Copies `layers` of the sealed kit into `dest` (replaced whole) with their manifest. */
export function copyLayers(manifest, layers, dest, from = KIT) {
  const own = manifestFor(manifest, layers);
  rmSync(dest, { recursive: true, force: true });
  for (const path of Object.keys(own.files)) {
    const to = join(dest, ...path.split('/'));
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(join(from, ...path.split('/')), to);
  }
  writeFileSync(join(dest, MANIFEST), `${JSON.stringify(own, null, 2)}\n`);
  return own;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const said = (manifest, word) =>
    `eula-kit ${manifest.version} ${word} (${Object.keys(manifest.files).length} files; ${Object.entries(
      manifest.layers,
    )
      .map(([layer, version]) => `${layer} ${version}`)
      .join(', ')})\n`;
  let manifest;
  if (process.argv.includes('--seal')) {
    manifest = seal();
    process.stdout.write(said(manifest, 'sealed'));
  } else {
    // ⛔ A sync copies the sealed kit and seals nothing.
    const open = unsealed();
    if (open.length > 0) {
      process.stderr.write(
        `⛔ the kit's source is not sealed, so nothing was copied:\n  · ${open.join('\n  · ')}\n` +
          `  It is being changed. Wait for its next seal (the kit's own session runs --seal after its tests).\n`,
      );
      process.exit(1);
    }
    manifest = JSON.parse(readFileSync(join(KIT, MANIFEST), 'utf8'));
    process.stdout.write(said(manifest, 'is sealed'));
  }
  const flag = (name) =>
    process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  const layers = (flag('layers') ?? DEFAULT_LAYERS.join(','))
    .split(',')
    .map((layer) => layer.trim())
    .filter(Boolean);
  const dir = flag('dir') ?? 'src';
  const targets = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
  for (const root of targets) {
    if (!existsSync(join(root, dir)) || !statSync(join(root, dir)).isDirectory()) {
      process.stderr.write(`⛔ ${root} has no ${dir}/: give the web UI's root (or --dir=<folder>)\n`);
      process.exitCode = 1;
      continue;
    }
    const dest = join(root, dir, 'eula-kit');
    try {
      copyLayers(manifest, layers, dest);
    } catch (error) {
      process.stderr.write(`⛔ ${error.message}\n`);
      process.exitCode = 1;
      continue;
    }
    mkdirSync(join(root, 'scripts'), { recursive: true });
    copyFileSync(join(HERE, GATE), join(root, 'scripts', GATE));
    process.stdout.write(`eula-kit ${layers.join('+')} → ${dest} (+ scripts/${GATE})\n`);
  }
}
