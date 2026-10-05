#!/usr/bin/env node
/**
 * The kit's illustrations — abstract technical art, written as code.
 *
 * ▶ The owner, 2026-10-04: the sites follow the Dark Luxury design skill, "just
 * use the 2 skills i gave you" (no Blender renders on the sites). The skill asks
 * for "abstract technical imagery: circuit boards, neural network nodes,
 * particle systems — dark-tinted": these are that, in the Freally lime.
 *
 *   node art-src/make-art.mjs     writes kit/art/*.svg
 *
 * Deterministic (a seeded generator), so a rebuild is byte-identical and the
 * kit's manifest only moves when the art really changed.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'kit', 'art');
mkdirSync(OUT, { recursive: true });

const LIME = '#79d920';
const HOT = '#8cf523';
const W = 800;
const H = 440;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const f = (n) => Math.round(n * 10) / 10;

/** The shared defs: a glow, a soft glow, the lime gradient, a fade mask. */
function defs(extra = '') {
  return `<defs>
<filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="gs" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
<linearGradient id="lime" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${HOT}"/><stop offset="1" stop-color="${LIME}" stop-opacity=".35"/></linearGradient>
<radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${LIME}" stop-opacity=".28"/><stop offset="1" stop-color="${LIME}" stop-opacity="0"/></radialGradient>
<radialGradient id="fade" cx=".5" cy=".5" r=".62"><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>
<mask id="m"><rect width="${W}" height="${H}" fill="url(#fade)"/></mask>
${extra}
</defs>`;
}

const STYLE = `<style>
@keyframes p{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes d{to{stroke-dashoffset:-200}}
@keyframes s{from{transform:translateX(-120px)}to{transform:translateX(920px)}}
@keyframes r{to{transform:rotate(360deg)}}
@keyframes b{0%,100%{transform:scaleY(.55)}50%{transform:scaleY(1)}}
.p{animation:p 3.2s ease-in-out infinite}
.d{stroke-dasharray:6 10;animation:d 9s linear infinite}
.s{animation:s 7s linear infinite}
.b{transform-box:fill-box;transform-origin:50% 100%;animation:b 2.4s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>`;

function svg(name, body, extraDefs = '', w = W, h = H) {
  const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none">
${STYLE}
${defs(extraDefs)}
${body}
</svg>
`;
  writeFileSync(join(OUT, `${name}.svg`), out, 'utf8');
  return out.length;
}

/** A faint grid, the floor every piece stands on. */
function grid(step = 40, opacity = 0.06) {
  const lines = [];
  for (let x = step; x < W; x += step) lines.push(`M${x} 0V${H}`);
  for (let y = step; y < H; y += step) lines.push(`M0 ${y}H${W}`);
  return `<path d="${lines.join('')}" stroke="#e8f5e1" stroke-opacity="${opacity}" stroke-width="1"/>`;
}

const sizes = {};

// ── wave: an audio waveform with its playhead ─────────────────────────────
{
  const r = rng(7);
  const bars = [];
  const n = 96;
  for (let i = 0; i < n; i += 1) {
    const x = 40 + i * 7.5;
    const env = Math.sin((i / n) * Math.PI) ** 0.6;
    const a = (0.25 + 0.75 * r()) * env * 150 + 6;
    const lit = i < 58;
    bars.push(
      `<rect x="${f(x)}" y="${f(220 - a)}" width="4" height="${f(a * 2)}" rx="2" fill="${lit ? 'url(#lime)' : '#e8f5e1'}" fill-opacity="${lit ? 1 : 0.14}"/>`,
    );
  }
  sizes.wave = svg(
    'wave',
    `${grid()}<g mask="url(#m)">${bars.join('')}</g>
<rect x="472" y="40" width="2" height="360" fill="${HOT}" filter="url(#g)"/>
<circle cx="473" cy="40" r="5" fill="${HOT}" filter="url(#g)" class="p"/>
<path d="M40 220H760" stroke="${LIME}" stroke-opacity=".25"/>`,
  );
}

// ── notes: a piano roll ───────────────────────────────────────────────────
{
  const r = rng(11);
  const rows = 14;
  const rowH = 24;
  const top = 52;
  const keys = [];
  const black = [1, 3, 6, 8, 10];
  for (let i = 0; i < rows; i += 1) {
    const isBlack = black.includes(i % 12);
    keys.push(
      `<rect x="40" y="${top + i * rowH}" width="56" height="${rowH - 2}" rx="3" fill="${isBlack ? '#0d110d' : '#e8f5e1'}" fill-opacity="${isBlack ? 1 : 0.1}"/>`,
    );
    keys.push(`<path d="M104 ${top + i * rowH + rowH - 1}H760" stroke="#e8f5e1" stroke-opacity=".05"/>`);
  }
  const beats = [];
  for (let x = 104; x <= 760; x += 41) beats.push(`<path d="M${x} ${top}V${top + rows * rowH}" stroke="#e8f5e1" stroke-opacity="${(x - 104) % 164 === 0 ? 0.12 : 0.05}"/>`);
  const notes = [];
  let x = 110;
  let row = 7;
  while (x < 740) {
    const len = [38, 38, 79, 120][Math.floor(r() * 4)];
    row = Math.max(0, Math.min(rows - 1, row + Math.round((r() - 0.5) * 5)));
    const hot = r() > 0.72;
    notes.push(
      `<rect x="${x}" y="${top + row * rowH + 3}" width="${Math.min(len, 755 - x)}" height="${rowH - 8}" rx="4" fill="${hot ? HOT : LIME}" fill-opacity="${hot ? 1 : 0.75}"${hot ? ' filter="url(#g)"' : ''}/>`,
    );
    if (r() > 0.6) {
      const r2 = Math.max(0, row - 3);
      notes.push(`<rect x="${x}" y="${top + r2 * rowH + 3}" width="${Math.min(len, 755 - x)}" height="${rowH - 8}" rx="4" fill="${LIME}" fill-opacity=".35"/>`);
    }
    x += len + 3;
  }
  sizes.notes = svg('notes', `<g mask="url(#m)">${keys.join('')}${beats.join('')}${notes.join('')}</g>`);
}

// ── circuit: traces, vias and a chip ──────────────────────────────────────
{
  const r = rng(23);
  const traces = [];
  const vias = [];
  const cx = 400;
  const cy = 220;
  for (let i = 0; i < 26; i += 1) {
    const side = i % 4;
    let x;
    let y;
    let path;
    if (side === 0) {
      x = cx - 70;
      y = cy - 50 + (i / 4) * 16;
      const k = 60 + r() * 140;
      path = `M${x} ${f(y)}H${f(x - k)}L${f(x - k - 30)} ${f(y + (r() - 0.5) * 80)}H${f(30 + r() * 60)}`;
    } else if (side === 1) {
      x = cx + 70;
      y = cy - 50 + ((i - 1) / 4) * 16;
      const k = 60 + r() * 140;
      path = `M${x} ${f(y)}H${f(x + k)}L${f(x + k + 30)} ${f(y + (r() - 0.5) * 80)}H${f(770 - r() * 60)}`;
    } else if (side === 2) {
      x = cx - 50 + ((i - 2) / 4) * 16;
      y = cy - 70;
      path = `M${f(x)} ${y}V${f(y - 40 - r() * 60)}L${f(x + (r() - 0.5) * 120)} ${f(30 + r() * 20)}`;
    } else {
      x = cx - 50 + ((i - 3) / 4) * 16;
      y = cy + 70;
      path = `M${f(x)} ${y}V${f(y + 40 + r() * 60)}L${f(x + (r() - 0.5) * 120)} ${f(410 - r() * 20)}`;
    }
    const lit = r() > 0.55;
    traces.push(`<path d="${path}" stroke="${lit ? LIME : '#e8f5e1'}" stroke-opacity="${lit ? 0.85 : 0.13}" stroke-width="2"${lit ? ' class="d"' : ''}/>`);
    const end = path.match(/([\d.]+)\s([\d.]+)$/) ?? path.match(/[HV]([\d.]+)$/);
    if (end && lit) {
      const nums = path.replace(/[A-Z]/g, ' ').trim().split(/\s+/).map(Number);
      vias.push(`<circle cx="${nums[nums.length - 2] || x}" cy="${nums[nums.length - 1] || y}" r="4" fill="${HOT}" filter="url(#g)" class="p" style="animation-delay:${f(r() * 3)}s"/>`);
    }
  }
  sizes.circuit = svg(
    'circuit',
    `${grid(20, 0.035)}<g mask="url(#m)">${traces.join('')}${vias.join('')}</g>
<rect x="${cx - 70}" y="${cy - 70}" width="140" height="140" rx="14" fill="#131813" stroke="${LIME}" stroke-opacity=".6" stroke-width="1.5"/>
<rect x="${cx - 46}" y="${cy - 46}" width="92" height="92" rx="8" fill="url(#halo)" stroke="${LIME}" stroke-opacity=".35"/>
<rect x="${cx - 20}" y="${cy - 20}" width="40" height="40" rx="5" fill="${LIME}" fill-opacity=".9" filter="url(#g)" class="p"/>`,
  );
}

// ── nodes: a network of points ────────────────────────────────────────────
{
  const r = rng(31);
  const pts = [];
  for (let i = 0; i < 34; i += 1) pts.push([60 + r() * 680, 40 + r() * 360, r()]);
  const lines = [];
  for (let i = 0; i < pts.length; i += 1) {
    for (let j = i + 1; j < pts.length; j += 1) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
      if (d < 130) {
        const hot = pts[i][2] > 0.7 && pts[j][2] > 0.5;
        lines.push(`<path d="M${f(pts[i][0])} ${f(pts[i][1])}L${f(pts[j][0])} ${f(pts[j][1])}" stroke="${hot ? LIME : '#e8f5e1'}" stroke-opacity="${hot ? 0.7 : 0.12}" stroke-width="${hot ? 1.5 : 1}"/>`);
      }
    }
  }
  const dots = pts.map(([x, y, k], i) =>
    k > 0.7
      ? `<circle cx="${f(x)}" cy="${f(y)}" r="6" fill="${HOT}" filter="url(#g)" class="p" style="animation-delay:${f(i * 0.17)}s"/>`
      : `<circle cx="${f(x)}" cy="${f(y)}" r="3" fill="#e8f5e1" fill-opacity=".35"/>`,
  );
  sizes.nodes = svg('nodes', `<g mask="url(#m)">${lines.join('')}${dots.join('')}</g>`);
}

// ── particles: a sphere of points ─────────────────────────────────────────
{
  const n = 420;
  const dots = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i += 1) {
    const y = 1 - (i / (n - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const t = golden * i;
    const x = Math.cos(t) * rad;
    const z = Math.sin(t) * rad;
    const tilt = 0.45;
    const yy = y * Math.cos(tilt) - z * Math.sin(tilt);
    const zz = y * Math.sin(tilt) + z * Math.cos(tilt);
    const px = 400 + x * 170;
    const py = 220 + yy * 170;
    const depth = (zz + 1) / 2;
    dots.push(
      `<circle cx="${f(px)}" cy="${f(py)}" r="${f(1 + depth * 2.2)}" fill="${depth > 0.82 ? HOT : LIME}" fill-opacity="${f(0.12 + depth * 0.85)}"/>`,
    );
  }
  sizes.particles = svg(
    'particles',
    `<circle cx="400" cy="220" r="210" fill="url(#halo)"/>${dots.join('')}
<ellipse cx="400" cy="220" rx="260" ry="70" stroke="${LIME}" stroke-opacity=".35" class="d"/>`,
  );
}

// ── rings: concentric orbits ──────────────────────────────────────────────
{
  const rings = [];
  for (let i = 1; i <= 6; i += 1) {
    const radius = i * 34;
    rings.push(
      `<circle cx="400" cy="220" r="${radius}" stroke="${i % 2 ? LIME : '#e8f5e1'}" stroke-opacity="${i % 2 ? 0.45 : 0.1}"${i % 3 === 0 ? ' class="d"' : ''}/>`,
    );
  }
  const arcs = [];
  for (let i = 0; i < 5; i += 1) {
    const radius = 60 + i * 34;
    const a0 = i * 1.3;
    const a1 = a0 + 0.9;
    arcs.push(
      `<path d="M${f(400 + radius * Math.cos(a0))} ${f(220 + radius * Math.sin(a0))}A${radius} ${radius} 0 0 1 ${f(400 + radius * Math.cos(a1))} ${f(220 + radius * Math.sin(a1))}" stroke="${HOT}" stroke-width="3" stroke-linecap="round" filter="url(#g)"/>`,
    );
    arcs.push(`<circle cx="${f(400 + radius * Math.cos(a1))}" cy="${f(220 + radius * Math.sin(a1))}" r="4" fill="${HOT}" filter="url(#g)" class="p"/>`);
  }
  sizes.rings = svg('rings', `${grid(40, 0.04)}<g mask="url(#m)">${rings.join('')}${arcs.join('')}</g><circle cx="400" cy="220" r="14" fill="${LIME}" filter="url(#g)" class="p"/>`);
}

// ── horizon: a perspective floor to the horizon ───────────────────────────
{
  const lines = [];
  const hy = 150;
  for (let i = -14; i <= 14; i += 1) {
    lines.push(`<path d="M400 ${hy}L${f(400 + i * 70)} 440" stroke="${LIME}" stroke-opacity="${f(0.5 - Math.abs(i) * 0.025)}"/>`);
  }
  for (let k = 1; k < 12; k += 1) {
    const y = hy + (440 - hy) * (k / 12) ** 1.8;
    lines.push(`<path d="M0 ${f(y)}H800" stroke="${LIME}" stroke-opacity="${f(0.08 + (k / 12) * 0.4)}"/>`);
  }
  sizes.horizon = svg(
    'horizon',
    `<ellipse cx="400" cy="${hy}" rx="320" ry="60" fill="url(#halo)"/>
<path d="M0 ${hy}H800" stroke="${HOT}" stroke-width="1.5" filter="url(#g)"/>
<g mask="url(#m)">${lines.join('')}</g>
<circle cx="400" cy="${hy - 40}" r="34" fill="${LIME}" fill-opacity=".9" filter="url(#g)" class="p"/>`,
  );
}

// ── stack: printed pages, the top one framed in lime ──────────────────────
{
  const pages = [];
  for (let i = 4; i >= 0; i -= 1) {
    const x = 250 + i * 22;
    const y = 70 + i * 18;
    const top = i === 0;
    pages.push(
      `<g transform="translate(${x} ${y}) rotate(${-6 + i * 2.5})"><rect width="300" height="230" rx="10" fill="#131813" stroke="${top ? LIME : '#e8f5e1'}" stroke-opacity="${top ? 0.95 : 0.12}" stroke-width="${top ? 2 : 1}"${top ? ' filter="url(#g)"' : ''}/>${
        top
          ? `<rect x="26" y="30" width="248" height="110" rx="6" stroke="${HOT}" stroke-width="2"/><path d="M40 85q20-40 40 0t40 0 40 0 40 0 40 0" stroke="${LIME}" stroke-width="2"/><path d="M26 170h160M26 192h110" stroke="#e8f5e1" stroke-opacity=".3" stroke-width="6" stroke-linecap="round"/>`
          : ''
      }</g>`,
    );
  }
  sizes.stack = svg('stack', `${grid()}<g mask="url(#m)">${pages.join('')}</g>`);
}

// ── shield: privacy, offline ──────────────────────────────────────────────
{
  const shield =
    'M400 70c40 30 90 44 130 44v96c0 82-60 128-130 150-70-22-130-68-130-150v-96c40 0 90-14 130-44z';
  const rings = [];
  for (let i = 1; i <= 4; i += 1) rings.push(`<circle cx="400" cy="210" r="${120 + i * 40}" stroke="#e8f5e1" stroke-opacity="${0.12 - i * 0.02}"${i === 2 ? ' class="d"' : ''}/>`);
  sizes.shield = svg(
    'shield',
    `<g mask="url(#m)">${rings.join('')}</g><circle cx="400" cy="210" r="150" fill="url(#halo)"/>
<path d="${shield}" fill="#131813" stroke="${LIME}" stroke-width="2.5" filter="url(#g)"/>
<rect x="368" y="200" width="64" height="52" rx="8" stroke="${HOT}" stroke-width="2.5"/>
<path d="M380 200v-16a20 20 0 0 1 40 0v16" stroke="${HOT}" stroke-width="2.5"/>
<circle cx="400" cy="224" r="5" fill="${HOT}" class="p"/>`,
  );
}

// ── globe: languages ──────────────────────────────────────────────────────
{
  const parts = [];
  const R = 160;
  for (let i = -3; i <= 3; i += 1) {
    const lat = (i / 4) * (Math.PI / 2);
    const ry = Math.cos(lat) * R;
    const y = 220 + Math.sin(lat) * R;
    parts.push(`<ellipse cx="400" cy="${f(y)}" rx="${f(ry)}" ry="${f(ry * 0.18)}" stroke="${LIME}" stroke-opacity="${i === 0 ? 0.7 : 0.28}"/>`);
  }
  for (let i = 0; i < 6; i += 1) {
    const rx = Math.abs(Math.cos((i / 6) * Math.PI)) * R;
    parts.push(`<ellipse cx="400" cy="220" rx="${f(rx)}" ry="${R}" stroke="${LIME}" stroke-opacity=".28"/>`);
  }
  const r = rng(41);
  const dots = [];
  for (let i = 0; i < 18; i += 1) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * (R - 10);
    dots.push(`<circle cx="${f(400 + Math.cos(a) * d)}" cy="${f(220 + Math.sin(a) * d)}" r="4" fill="${HOT}" filter="url(#g)" class="p" style="animation-delay:${f(i * 0.18)}s"/>`);
  }
  sizes.globe = svg('globe', `<circle cx="400" cy="220" r="${R + 30}" fill="url(#halo)"/><circle cx="400" cy="220" r="${R}" stroke="${LIME}" stroke-width="1.5"/>${parts.join('')}${dots.join('')}`);
}

// ── spectrum: an analyser ─────────────────────────────────────────────────
{
  const r = rng(53);
  const bars = [];
  const n = 40;
  for (let i = 0; i < n; i += 1) {
    const x = 60 + i * 17;
    const hgt = 30 + (Math.sin(i / 5) * 0.5 + 0.5) * 200 * (1 - i / (n * 1.4)) + r() * 50;
    bars.push(`<rect class="b" style="animation-delay:${f(r() * 2)}s" x="${x}" y="${f(380 - hgt)}" width="11" height="${f(hgt)}" rx="2" fill="url(#lime)"/>`);
  }
  let d = 'M60 300';
  for (let i = 1; i <= 34; i += 1) d += `L${60 + i * 20} ${f(250 - Math.sin(i / 3.5) * 70 - i * 2)}`;
  sizes.spectrum = svg('spectrum', `${grid()}<g mask="url(#m)">${bars.join('')}</g><path d="${d}" stroke="${HOT}" stroke-width="2.5" filter="url(#g)"/>`);
}

// ── knob: a dial with its ring ────────────────────────────────────────────
{
  const ticks = [];
  for (let i = 0; i <= 30; i += 1) {
    const a = (-225 + i * 9) * (Math.PI / 180);
    const lit = i <= 20;
    ticks.push(
      `<path d="M${f(400 + Math.cos(a) * 128)} ${f(220 + Math.sin(a) * 128)}L${f(400 + Math.cos(a) * 146)} ${f(220 + Math.sin(a) * 146)}" stroke="${lit ? HOT : '#e8f5e1'}" stroke-opacity="${lit ? 1 : 0.18}" stroke-width="3" stroke-linecap="round"${lit ? ' filter="url(#g)"' : ''}/>`,
    );
  }
  const a = (-225 + 180) * (Math.PI / 180);
  sizes.knob = svg(
    'knob',
    `${grid(40, 0.035)}<circle cx="400" cy="220" r="180" fill="url(#halo)"/>${ticks.join('')}
<circle cx="400" cy="220" r="104" fill="#131813" stroke="#e8f5e1" stroke-opacity=".12"/>
<circle cx="400" cy="220" r="86" fill="#171d17" stroke="${LIME}" stroke-opacity=".35"/>
<path d="M400 220L${f(400 + Math.cos(a) * 74)} ${f(220 + Math.sin(a) * 74)}" stroke="${HOT}" stroke-width="5" stroke-linecap="round" filter="url(#g)"/>`,
  );
}

// ── faders: a mixer's bank ────────────────────────────────────────────────
{
  const r = rng(61);
  const parts = [];
  for (let i = 0; i < 10; i += 1) {
    const x = 130 + i * 60;
    const pos = 90 + r() * 220;
    parts.push(`<path d="M${x} 60V380" stroke="#e8f5e1" stroke-opacity=".14" stroke-width="4" stroke-linecap="round"/>`);
    parts.push(`<path d="M${x} ${f(pos)}V380" stroke="${LIME}" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/>`);
    parts.push(`<rect x="${x - 18}" y="${f(pos - 10)}" width="36" height="20" rx="5" fill="#171d17" stroke="${HOT}" stroke-width="1.5"${i === 4 ? ' filter="url(#g)"' : ''}/>`);
  }
  sizes.faders = svg('faders', `${grid()}<g mask="url(#m)">${parts.join('')}</g>`);
}

// ── tree: folders and files ───────────────────────────────────────────────
{
  const rows = [
    [0, 'f', 1],
    [1, 'f', 1],
    [2, 'd', 0],
    [2, 'd', 1],
    [2, 'd', 0],
    [1, 'f', 0],
    [2, 'd', 0],
    [1, 'f', 0],
    [0, 'f', 0],
  ];
  const parts = [];
  rows.forEach(([depth, kind, hot], i) => {
    const x = 180 + depth * 56;
    const y = 50 + i * 40;
    if (depth > 0) parts.push(`<path d="M${x - 34} ${y - 22}V${y}H${x - 8}" stroke="#e8f5e1" stroke-opacity=".18"/>`);
    if (kind === 'f') {
      parts.push(`<path d="M${x} ${y - 10}h14l5 5h17v19h-36z" fill="${hot ? LIME : 'none'}" fill-opacity=".2" stroke="${hot ? HOT : LIME}" stroke-opacity="${hot ? 1 : 0.55}" stroke-width="1.5"/>`);
    } else {
      parts.push(`<rect x="${x + 4}" y="${y - 12}" width="26" height="30" rx="3" stroke="${hot ? HOT : '#e8f5e1'}" stroke-opacity="${hot ? 1 : 0.3}" stroke-width="1.5"${hot ? ' filter="url(#g)"' : ''}/>`);
    }
    parts.push(`<rect x="${x + 50}" y="${y - 2}" width="${140 + ((i * 53) % 120)}" height="8" rx="4" fill="#e8f5e1" fill-opacity="${hot ? 0.45 : 0.14}"/>`);
  });
  sizes.tree = svg('tree', `${grid()}<g mask="url(#m)">${parts.join('')}</g><rect x="560" y="70" width="180" height="300" rx="14" fill="#131813" stroke="${LIME}" stroke-opacity=".4"/><path d="M590 190q30-60 60 0t60 0" stroke="${HOT}" stroke-width="2.5" filter="url(#g)"/>`);
}

// ── lines: text scrolling past a reading line (a prompter) ────────────────
{
  const r = rng(71);
  const parts = [];
  for (let i = 0; i < 12; i += 1) {
    const y = 30 + i * 34;
    const focus = Math.abs(y - 214) < 20;
    let x = 140;
    while (x < 660) {
      const w = 30 + r() * 90;
      parts.push(`<rect x="${f(x)}" y="${y}" width="${f(Math.min(w, 660 - x))}" height="12" rx="6" fill="${focus ? HOT : '#e8f5e1'}" fill-opacity="${focus ? 1 : f(0.06 + (1 - Math.abs(y - 214) / 220) * 0.25)}"${focus ? ' filter="url(#g)"' : ''}/>`);
      x += w + 14;
    }
  }
  sizes.lines = svg('lines', `<g mask="url(#m)">${parts.join('')}</g><rect x="110" y="196" width="580" height="48" rx="10" stroke="${LIME}" stroke-opacity=".7"/><path d="M96 220l-14-10v20zM704 220l14-10v20z" fill="${HOT}"/>`);
}

// ── lens: an iris ─────────────────────────────────────────────────────────
{
  const blades = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const b = a + 0.9;
    blades.push(
      `<path d="M${f(400 + Math.cos(a) * 140)} ${f(220 + Math.sin(a) * 140)}L${f(400 + Math.cos(b) * 52)} ${f(220 + Math.sin(b) * 52)}" stroke="${LIME}" stroke-opacity=".6" stroke-width="2"/>`,
    );
  }
  sizes.lens = svg(
    'lens',
    `${grid(40, 0.035)}<circle cx="400" cy="220" r="190" fill="url(#halo)"/>
<circle cx="400" cy="220" r="170" stroke="#e8f5e1" stroke-opacity=".14" stroke-width="10"/>
<circle cx="400" cy="220" r="150" stroke="${LIME}" stroke-width="2"/>${blades.join('')}
<circle cx="400" cy="220" r="52" fill="#0b0f0b" stroke="${HOT}" stroke-width="2.5" filter="url(#g)"/>
<circle cx="382" cy="202" r="12" fill="#e8f5e1" fill-opacity=".35"/>
<circle cx="600" cy="80" r="8" fill="#f87171" class="p"/>`,
  );
}

// ── index: a lens over an index of names ──────────────────────────────────
{
  const r = rng(83);
  const parts = [];
  for (let i = 0; i < 11; i += 1) {
    const y = 40 + i * 34;
    parts.push(`<rect x="120" y="${y}" width="22" height="12" rx="3" fill="${LIME}" fill-opacity=".3"/>`);
    parts.push(`<rect x="156" y="${y}" width="${f(160 + r() * 260)}" height="12" rx="6" fill="#e8f5e1" fill-opacity="${i === 5 ? 0.6 : 0.12}"/>`);
  }
  sizes.index = svg(
    'index',
    `<g mask="url(#m)">${parts.join('')}</g><rect x="110" y="200" width="460" height="38" rx="8" stroke="${HOT}" stroke-opacity=".8" filter="url(#g)"/>
<circle cx="540" cy="200" r="78" fill="#0b0f0b" fill-opacity=".55" stroke="${LIME}" stroke-width="3"/>
<path d="M596 256l70 70" stroke="${LIME}" stroke-width="10" stroke-linecap="round"/>`,
  );
}

// ── signal: waves in phase ────────────────────────────────────────────────
{
  const paths = [];
  for (let k = 0; k < 5; k += 1) {
    let d = '';
    for (let x = 0; x <= 800; x += 8) {
      const y = 220 + Math.sin(x / (40 + k * 9) + k) * (40 + k * 18) * Math.sin((x / 800) * Math.PI);
      d += `${x === 0 ? 'M' : 'L'}${x} ${f(y)}`;
    }
    paths.push(`<path d="${d}" stroke="${k === 0 ? HOT : LIME}" stroke-opacity="${k === 0 ? 1 : f(0.55 - k * 0.1)}" stroke-width="${k === 0 ? 2.5 : 1.5}"${k === 0 ? ' filter="url(#g)"' : ''}/>`);
  }
  sizes.signal = svg('signal', `${grid()}<g mask="url(#m)">${paths.join('')}</g>`);
}

// ── layers: planes stacked in isometric ───────────────────────────────────
{
  const planes = [];
  for (let i = 0; i < 4; i += 1) {
    const y = 290 - i * 52;
    const top = i === 3;
    planes.push(
      `<path d="M400 ${y - 70}L560 ${y}L400 ${y + 70}L240 ${y}Z" fill="#131813" fill-opacity=".92" stroke="${top ? HOT : LIME}" stroke-opacity="${top ? 1 : 0.35}" stroke-width="${top ? 2 : 1.2}"${top ? ' filter="url(#g)"' : ''}/>`,
    );
  }
  sizes.layers = svg('layers', `${grid()}<ellipse cx="400" cy="230" rx="260" ry="140" fill="url(#halo)"/>${planes.join('')}`);
}

// ── tracks: an arrangement of clips on a timeline ─────────────────────────
{
  const r = rng(97);
  const parts = [];
  for (let t = 0; t < 7; t += 1) {
    const y = 50 + t * 50;
    parts.push(`<rect x="40" y="${y}" width="70" height="36" rx="6" fill="#171d17"/><circle cx="56" cy="${y + 18}" r="5" fill="${t < 3 ? LIME : '#e8f5e1'}" fill-opacity="${t < 3 ? 1 : 0.2}"/>`);
    let x = 124;
    while (x < 760) {
      const w = 60 + r() * 160;
      if (r() > 0.25) {
        const hot = r() > 0.8;
        parts.push(`<rect x="${f(x)}" y="${y}" width="${f(Math.min(w, 760 - x))}" height="36" rx="6" fill="${LIME}" fill-opacity="${hot ? 0.55 : 0.16}" stroke="${LIME}" stroke-opacity="${hot ? 1 : 0.45}"/>`);
      }
      x += w + 6;
    }
  }
  sizes.tracks = svg('tracks', `<g mask="url(#m)">${parts.join('')}</g><g class="s"><rect x="0" y="34" width="2" height="372" fill="${HOT}" filter="url(#g)"/></g>`);
}

// ── chat: two parties exchanging (guests, sessions) ───────────────────────
{
  const parts = [];
  const bubbles = [
    [150, 70, 260, false],
    [390, 140, 260, true],
    [150, 210, 200, false],
    [430, 280, 220, true],
  ];
  for (const [x, y, w, mine] of bubbles) {
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="52" rx="18" fill="${mine ? LIME : '#131813'}" fill-opacity="${mine ? 0.2 : 1}" stroke="${mine ? HOT : '#e8f5e1'}" stroke-opacity="${mine ? 0.9 : 0.15}"/>`);
    parts.push(`<rect x="${x + 22}" y="${y + 21}" width="${w - 90}" height="10" rx="5" fill="#e8f5e1" fill-opacity="${mine ? 0.6 : 0.25}"/>`);
  }
  sizes.chat = svg('chat', `${grid()}<g mask="url(#m)">${parts.join('')}</g><circle cx="110" cy="96" r="22" stroke="${LIME}" stroke-width="2"/><circle cx="700" cy="306" r="22" fill="${LIME}" fill-opacity=".25" stroke="${HOT}" stroke-width="2" filter="url(#g)"/>`);
}

// ── orbit: the hero's ring around the app icon (square) ───────────────────
{
  const S = 640;
  const c = S / 2;
  const parts = [];
  const radii = [300, 262, 224, 186];
  radii.forEach((radius, i) => {
    parts.push(
      `<circle cx="${c}" cy="${c}" r="${radius}" stroke="${i % 2 ? '#e8f5e1' : LIME}" stroke-opacity="${i % 2 ? 0.09 : f(0.32 - i * 0.05)}"${i === 1 ? ' stroke-dasharray="2 8"' : ''}/>`,
    );
  });
  // Tick marks around the outer ring, every 6°, longer every 30°.
  const ticks = [];
  for (let d = 0; d < 360; d += 6) {
    const a = (d * Math.PI) / 180;
    const long = d % 30 === 0;
    const r0 = 300 - (long ? 14 : 6);
    ticks.push(`M${f(c + Math.cos(a) * r0)} ${f(c + Math.sin(a) * r0)}L${f(c + Math.cos(a) * 300)} ${f(c + Math.sin(a) * 300)}`);
  }
  parts.push(`<path d="${ticks.join('')}" stroke="${LIME}" stroke-opacity=".38"/>`);
  // Lit arcs and the nodes that ride them.
  const arcs = [
    [300, 0.2, 1.1],
    [262, 2.4, 3.3],
    [224, 4.1, 5.2],
    [186, 1.2, 1.9],
  ];
  for (const [radius, a0, a1] of arcs) {
    parts.push(
      `<path d="M${f(c + radius * Math.cos(a0))} ${f(c + radius * Math.sin(a0))}A${radius} ${radius} 0 0 1 ${f(c + radius * Math.cos(a1))} ${f(c + radius * Math.sin(a1))}" stroke="${HOT}" stroke-width="2.5" stroke-linecap="round" filter="url(#g)"/>`,
    );
    parts.push(`<circle cx="${f(c + radius * Math.cos(a1))}" cy="${f(c + radius * Math.sin(a1))}" r="5" fill="${HOT}" filter="url(#g)" class="p"/>`);
  }
  // A faint cross-hair through the middle.
  parts.push(`<path d="M${c} 8V${c - 150}M${c} ${c + 150}V${S - 8}M8 ${c}H${c - 150}M${c + 150} ${c}H${S - 8}" stroke="#e8f5e1" stroke-opacity=".08"/>`);
  sizes.orbit = svg('orbit', `<circle cx="${c}" cy="${c}" r="${c - 6}" fill="url(#halo)"/>${parts.join('')}`, '', S, S);
}

for (const [name, size] of Object.entries(sizes)) process.stdout.write(`${name}.svg ${(size / 1024).toFixed(1)} KB\n`);
