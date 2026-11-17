#!/usr/bin/env node
/**
 * Mixes an intro's stems (rendered by the app's own engine: Oscillate's companion export writes
 * one WAV per track) into the scene's sound, by its `music.json`: each part at its `gainDb`, the
 * phrase after `leadInMs`, the last crash reversed into a swell that rises into the first chord,
 * a fade at the end as long as the window's, the peaks held at `mix.peakDb` by a soft limiter.
 * Writes 48 kHz stereo 16-bit. Not part of the kit.
 *
 *   node intro-kit/tools/mix-stems.mjs <music.json> <stems dir> <out.wav>
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const LEAVE_MS = 420;

function readWav(file) {
  const bytes = readFileSync(file);
  let at = 12;
  let format = null;
  let data = null;
  while (at < bytes.length - 8) {
    const id = bytes.toString('latin1', at, at + 4);
    const size = bytes.readUInt32LE(at + 4);
    if (id === 'fmt ') {
      format = {
        tag: bytes.readUInt16LE(at + 8),
        channels: bytes.readUInt16LE(at + 10),
        rate: bytes.readUInt32LE(at + 12),
        bits: bytes.readUInt16LE(at + 22),
      };
    }
    if (id === 'data') data = { at: at + 8, size };
    at += 8 + size + (size & 1);
  }
  if (format === null || data === null) throw new Error(`${file}: not a WAV`);
  const step = format.bits / 8;
  const frames = Math.floor(data.size / (step * format.channels));
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  const sample = (offset) => {
    if (format.tag === 3 && format.bits === 32) return bytes.readFloatLE(offset);
    if (format.bits === 16) return bytes.readInt16LE(offset) / 32768;
    if (format.bits === 24) {
      let v = bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);
      if (v & 0x800000) v -= 0x1000000;
      return v / 8388608;
    }
    if (format.bits === 32) return bytes.readInt32LE(offset) / 2147483648;
    throw new Error(`${file}: ${format.bits}-bit is not read here`);
  };
  for (let frame = 0; frame < frames; frame += 1) {
    const offset = data.at + frame * step * format.channels;
    left[frame] = sample(offset);
    right[frame] = format.channels > 1 ? sample(offset + step) : left[frame];
  }
  return { rate: format.rate, left, right };
}

function writeWav(file, rate, left, right) {
  const frames = left.length;
  const bytes = Buffer.alloc(44 + frames * 4);
  bytes.write('RIFF', 0, 'latin1');
  bytes.writeUInt32LE(36 + frames * 4, 4);
  bytes.write('WAVE', 8, 'latin1');
  bytes.write('fmt ', 12, 'latin1');
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(2, 22);
  bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * 4, 28);
  bytes.writeUInt16LE(4, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36, 'latin1');
  bytes.writeUInt32LE(frames * 4, 40);
  // a small triangular dither before the 16-bit rounding
  let seed = 22222;
  const noise = () => {
    seed = (seed * 1103515245 + 12345) >>> 0;
    return seed / 4294967296;
  };
  for (let frame = 0; frame < frames; frame += 1) {
    for (const [channel, value] of [left[frame], right[frame]].entries()) {
      const dithered = value * 32767 + (noise() - noise());
      bytes.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(dithered))), 44 + frame * 4 + channel * 2);
    }
  }
  writeFileSync(file, bytes);
}

const [musicFile, stemsDir, out] = process.argv.slice(2);
if (!out) {
  console.error('usage: node mix-stems.mjs <music.json> <stems dir> <out.wav>');
  process.exit(2);
}
const music = JSON.parse(readFileSync(musicFile, 'utf8'));
const files = readdirSync(stemsDir);
const beatMs = 60000 / music.bpm;
const durationMs = music.leadInMs + music.endBeat * beatMs;
let rate = 48000;
// ⛔ One stem per part, and a part is never mixed from a stem with nothing in it: a template
// track of the same name once stood in for a part (MIDI Master, 2026-11-17).
const stems = music.tracks.map((track) => {
  const found = files.filter((name) => name.endsWith(` - ${track.name}.wav`));
  if (found.length === 0) throw new Error(`no stem for ${track.name} in ${stemsDir}`);
  if (found.length > 1)
    throw new Error(`${found.length} stems for ${track.name} in ${stemsDir} (${found.join(', ')}): render again`);
  const wav = readWav(join(stemsDir, found[0]));
  if (!wav.left.some((value, at) => value !== 0 || wav.right[at] !== 0))
    throw new Error(`the stem for ${track.name} (${found[0]}) is silent`);
  rate = wav.rate;
  return { track, ...wav };
});

const total = Math.round(((durationMs + LEAVE_MS) / 1000) * rate);
const lead = Math.round((music.leadInMs / 1000) * rate);
const left = new Float32Array(total);
const right = new Float32Array(total);
for (const { track, left: l, right: r } of stems) {
  const gain = 10 ** (track.gainDb / 20);
  for (let frame = 0; frame < l.length && frame + lead < total; frame += 1) {
    left[frame + lead] += l[frame] * gain;
    right[frame + lead] += r[frame] * gain;
  }
}

// the swell: the last crash, reversed, rising into the first chord
const crash = stems.find((stem) => stem.track.id === 'crash');
if (crash !== undefined) {
  const last = crash.track.notes.at(-1);
  const from = Math.round(((last.beat * beatMs) / 1000) * rate);
  const gain = 10 ** ((crash.track.gainDb - 3) / 20);
  for (let frame = 0; frame < lead; frame += 1) {
    const source = from + (lead - 1 - frame);
    if (source >= crash.left.length) continue;
    const rise = (frame / lead) ** 1.6;
    left[frame] += crash.left[source] * gain * rise;
    right[frame] += crash.right[source] * gain * rise;
  }
}

// the fade, as long as the window's, ending with it
const fadeFrames = Math.round(((LEAVE_MS + 240) / 1000) * rate);
for (let frame = total - fadeFrames; frame < total; frame += 1) {
  const x = (frame - (total - fadeFrames)) / fadeFrames;
  const g = Math.cos((x * Math.PI) / 2) ** 2;
  left[frame] *= g;
  right[frame] *= g;
}

// the peaks held: a soft limiter, then the level to the ceiling
const ceiling = 10 ** ((music.mix?.peakDb ?? -1) / 20);
let peak = 0;
for (let frame = 0; frame < total; frame += 1) peak = Math.max(peak, Math.abs(left[frame]), Math.abs(right[frame]));
const drive = 1.25 / Math.max(peak, 1e-6);
const soft = (v) => Math.tanh(v * drive) / Math.tanh(1.25);
let after = 0;
for (let frame = 0; frame < total; frame += 1) {
  left[frame] = soft(left[frame]);
  right[frame] = soft(right[frame]);
  after = Math.max(after, Math.abs(left[frame]), Math.abs(right[frame]));
}
for (let frame = 0; frame < total; frame += 1) {
  left[frame] *= ceiling / after;
  right[frame] *= ceiling / after;
}
writeWav(out, rate, left, right);
console.log(
  `mixed ${stems.length} stems: ${(total / rate).toFixed(2)} s at ${rate} Hz, the phrase from ${music.leadInMs} ms, peaks at ${music.mix?.peakDb ?? -1} dB → ${out}`,
);
