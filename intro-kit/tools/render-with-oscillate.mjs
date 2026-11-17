#!/usr/bin/env node
/**
 * Renders an intro's music through the owner's library instruments (Freally Oscillate's engine):
 * one MIDI track per part of a `music.json`, on a scratch profile of Oscillate's release app,
 * then Oscillate's companion export writes one WAV stem per track. Mix them with
 * `mix-stems.mjs`. ⚠ It opens one Oscillate window (driven over CDP): a screen turn, said to the
 * other sessions first. Not part of the kit.
 *
 *   node "Freally Bugs/intro-kit/tools/render-with-oscillate.mjs" <music.json> <out dir> [<Oscillate checkout>]
 *
 * The Oscillate checkout defaults to its integration worktree; its `target/release` must hold a
 * release build.
 */
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const OSCILLATE = resolve(
  process.argv[4] ?? 'C:/Users/miken/Desktop/Havoc Software/Freally Oscillate/.claude/worktrees/integration',
);
const from = (path) => import(pathToFileURL(join(OSCILLATE, path)).href);
const { pageOf } = await from('scripts/perf-app.mjs');
const { muteApp } = await from('scripts/lib/mute-app.mjs');
const { addTrack } = await from('scripts/lib/probe-rack.mjs');
const { firstRun, freshProfile, invoke, poll, shows } = await from('scripts/lib/probe-window.mjs');
const { driveShippedApp, oscillateIsRunning, shippedExe } = await from('scripts/lib/shipped-app.mjs');
process.chdir(OSCILLATE);

const MUSIC = JSON.parse(readFileSync(resolve(process.argv[2]), 'utf8'));
// ⛔ A sampled part (`sample`) is played from its file by mix-stems.mjs, never rendered here.
const PARTS = MUSIC.tracks.filter((part) => part.sample === undefined);
if (PARTS.length === 0) {
  console.log('every part is sampled: nothing to render (mix-stems.mjs <music.json> - <out.wav>)');
  process.exit(0);
}
const OUT = resolve(process.argv[3] ?? 'target/intro-music');
const WORK = resolve('target/probe-runs/render-intro-music');
const PROFILE = join(WORK, 'profile');
const PORT = 9402;
const EXE = shippedExe();
const PPQ = 960;
if (oscillateIsRunning()) throw new Error('an Oscillate is open');
freshProfile(PROFILE, join(WORK, '.perf-app-profile'), 'render-intro-music.mjs');
freshProfile(OUT, join(OUT, '.render-intro-music'), 'render-intro-music.mjs');
process.env.HANDSCORE_DATA_DIR = join(PROFILE, 'Handscore');
mkdirSync(process.env.HANDSCORE_DATA_DIR, { recursive: true });

const settle = (ms) => new Promise((done) => setTimeout(done, ms));
const quiet = muteApp({ exe: EXE, hold: join(WORK, 'mute.hold') });
// ⛔ The page silenced by the browser (--mute-audio), never by Windows: a mute kept against
// WebView2's shared runtime silenced every Freally intro, twice (2026-11-17).
const app = await driveShippedApp(PORT, {
  exe: EXE,
  profile: PROFILE,
  readySelector: null,
  browserArgs: ['--mute-audio'],
});
const browser = app.page.context().browser();
const win = await pageOf(browser, 'main');

try {
  await quiet.firstMuted(30_000).catch(() => null);
  await firstRun(win, 180_000);
  await invoke(win, 'arrangement_edit', {
    edit: { do: 'setTempoMap', map: [{ tick: 0, bpm: MUSIC.bpm, curve: 'instant' }] },
  });
  await invoke(win, 'arrangement_edit', {
    edit: { do: 'setTimeSigMap', map: [{ tick: 0, numerator: 4, denominator: 4 }] },
  });
  // ⛔ A new project comes with its template's tracks (Vocal, Guitar, Drums, Keys). Each would
  // export a silent stem, and one sharing a part's name stood in for it in the mix (MIDI Master,
  // 2026-11-17: its "Keys" part was mixed from the template's empty Keys). They are removed
  // AFTER the parts are added: removing every track first left a project with none, and the
  // window went with it (MIDI Master's render: "Target page, context or browser has been closed").
  const { arrangement } = await invoke(win, 'arrangement_state');
  const template = arrangement.tracks.map(({ id, name }) => ({ id, name }));
  const length = Math.ceil(MUSIC.endBeat + 1) * PPQ;
  for (const part of PARTS) {
    const track = await addTrack(win, 'midi', part.name);
    const at = (await invoke(win, 'device_rack', { track })).cards.length;
    await invoke(win, 'device_add', { track, uid: part.device, at });
    await invoke(win, 'arrangement_edit', {
      edit: { do: 'placePattern', track, startTick: 0, lengthTicks: length, source: null },
    });
    const clips = await invoke(win, 'arrangement_clips', { tracks: [track], fromTick: 0, toTick: length });
    const source = clips[0]?.sourceId;
    if (source === undefined) throw new Error(`no pattern on ${part.name}`);
    await invoke(win, 'editor_edit', {
      edit: {
        do: 'addNotes',
        source,
        notes: part.notes.map((note) => ({
          startTick: Math.round(note.beat * PPQ),
          lengthTicks: Math.max(1, Math.round(note.len * PPQ)),
          pitch: note.pitch,
          velocity: note.vel,
        })),
      },
    });
    const rack = await invoke(win, 'device_rack', { track });
    console.log(`${part.name}: ${part.notes.length} notes on ${rack.cards.map((card) => card.name).join(', ')}`);
  }
  for (const { id, name } of template) {
    await invoke(win, 'mixer_remove_track', { track: id });
    console.log(`removed the template's ${name}`);
  }
  // Settings ▸ Export's folder, so the companion export asks no dialog.
  await win.getByTestId('panel-button-settings').click();
  await shows(win.getByTestId('settings'), 'visible', 10_000);
  await win.getByTestId('settings-tab-export').click();
  await win.getByTestId('export-folder').fill(OUT);
  await win.getByTestId('settings-ok').click({ timeout: 5000 });
  await shows(win.getByTestId('settings'), 'detached', 5000);
  await poll(
    async () => JSON.parse((await invoke(win, 'preferences_read')) ?? '{}')?.export?.folder,
    (folder) => folder === OUT,
    5000,
  );
  await settle(1500);
  const report = await invoke(win, 'export_companion');
  console.log('report', JSON.stringify(report).slice(0, 600));
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? walk(join(dir, entry.name)).map((name) => join(entry.name, name)) : [entry.name],
    );
  console.log('files', walk(OUT).join(' | '));
} finally {
  // ⛔ The sound put back BEFORE the app closes: a session that has ended cannot be unmuted, and
  // Windows keeps its mute against the program's path. Closing first left WebView2's shared
  // runtime muted, and every Freally app's intro silent (2026-11-17).
  await quiet.restore().catch(() => null);
  await browser.close().catch(() => {});
  app.kill();
}
