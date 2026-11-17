/**
 * The plot kit's Svelte layer, held to its React layer: each piece is rendered by both, from
 * the same props, and the two must give the same markup (the same elements, the same classes
 * and data- attributes, the same numbers). So the two layers stay one design.
 *
 * Run from a folder whose `node_modules` has svelte 5, react, react-dom, jsdom and vitest:
 *   npx vitest run --config vitest.config.mjs
 */

import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { describe, expect, it } from 'vitest';

import {
  areaTo,
  barsAcrossHeight,
  countScale,
  inkUrl,
  linearAxis,
  timeText,
} from '../kit/core/plot.js';
import * as R from '../kit/react/plot-react.js';
import * as S from '../kit/svelte/index.js';
import { moving } from './moving-props.svelte.js';

const SVG = 'http://www.w3.org/2000/svg';

/** A `style` attribute as its declarations, however each layer spaced and ended them. */
const declarations = (style) =>
  style
    .split(';')
    .map((declaration) => declaration.trim())
    .filter((declaration) => declaration !== '')
    .map((declaration) => {
      const at = declaration.indexOf(':');
      return `${declaration.slice(0, at).trim()}:${declaration.slice(at + 1).trim()}`;
    })
    .sort()
    .join(';');

/** A DOM tree as plain data: elements, their attributes in order of name, their words. */
function shape(node) {
  if (node.nodeType === 3) {
    const words = node.textContent.replace(/\s+/g, ' ').trim();
    return words === '' ? null : words;
  }
  if (node.nodeType !== 1) return null; // Svelte's anchors are comments
  const attributes = {};
  for (const { name, value } of Array.from(node.attributes).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    attributes[name] = name === 'style' ? declarations(value) : value;
  }
  return {
    tag: node.localName,
    attributes,
    children: Array.from(node.childNodes).map(shape).filter((child) => child !== null),
  };
}

/** What React draws for a piece, inside `<svg>` where the piece is part of a plot. */
function fromReact(element, inSvg) {
  const host = document.createElement('div');
  host.innerHTML = inSvg
    ? renderToStaticMarkup(h('svg', null, element))
    : renderToStaticMarkup(h('div', null, element));
  return Array.from(host.firstChild.childNodes).map(shape).filter((child) => child !== null);
}

/** What Svelte draws for the same piece. */
function fromSvelte(component, props, inSvg) {
  const target = inSvg ? document.createElementNS(SVG, 'svg') : document.createElement('div');
  document.body.append(target);
  const mounted = mount(component, { target, props });
  flushSync();
  const drawn = Array.from(target.childNodes).map(shape).filter((child) => child !== null);
  unmount(mounted);
  target.remove();
  return drawn;
}

/** Words for a snippet and the same words for React's children. */
const words = (markup) => createRawSnippet(() => ({ render: () => markup }));

const scale = countScale(1200, 116, 10, 4, (value) => `${String(value)} files`);
const axis = linearAxis(2, 750);
const marks = axis.marks.map((mark) => ({ ...mark, text: timeText(mark.value) }));
const points = [
  { x: 36, y: 100 },
  { x: 200, y: 40 },
  { x: 400, y: 64 },
  { x: 786, y: 110 },
];

/** A wave's slices: each one's highest sample, its lowest and its loudness. */
const HIGHS = Array.from({ length: 48 }, (_, at) => 0.15 + 0.8 * Math.abs(Math.sin(at / 5)));
const LOWS = HIGHS.map((high, at) => -high * (0.6 + 0.4 * Math.abs(Math.cos(at / 3))));
const BODY = HIGHS.map((high) => high * 0.45);

/** Every piece both layers hold today, with the props it is drawn from. */
const PIECES = [
  {
    name: 'Screen',
    svg: false,
    props: {
      title: 'Throughput',
      label: 'How fast the copy has run over the last minute',
      readouts: [
        { key: 'rate', label: 'RATE', value: '1.84 GiB/s' },
        { key: 'left', label: 'LEFT', value: '12 s' },
      ],
      accent: 'var(--color-primary)',
      testId: 'screen',
    },
  },
  {
    name: 'Screen',
    title: 'Screen, held, with a class of the app',
    svg: false,
    props: {
      title: 'Throughput',
      label: 'Paused',
      held: true,
      heldWord: 'Paused',
      className: 'mine',
      testId: 'screen',
    },
  },
  {
    name: 'Screen',
    title: 'Screen, small: no head',
    svg: false,
    props: { title: 'Throughput', label: 'A small one', size: 'small' },
  },
  { name: 'Plot', svg: false, props: { width: 800, height: 138, testId: 'plot' } },
  { name: 'Inks', svg: true, props: { inks: 'p1', top: 10, foot: 116 } },
  {
    name: 'Inks',
    title: 'Inks, with a centre and a line of no change',
    svg: true,
    props: { inks: 'p2', top: 10, foot: 116, centre: 60, zero: 70, soft: true },
  },
  { name: 'Rows', svg: true, props: { rows: scale.rows, x0: 36, width: 750, gutter: 36 } },
  {
    name: 'Rows',
    title: 'Rows, with no gutter: no figures',
    svg: true,
    props: { rows: scale.rows, x0: 0, width: 750 },
  },
  {
    name: 'Uprights',
    svg: true,
    props: { xs: marks.filter((mark) => mark.labelled).map((mark) => mark.x), x0: 36, height: 116 },
  },
  { name: 'Ruler', svg: true, props: { marks, x0: 36, y: 116, width: 750 } },
  {
    name: 'Shape',
    svg: true,
    props: {
      points,
      fills: [
        { d: areaTo(points, 116), ink: inkUrl('p1', 'body'), part: 'body' },
        { d: '', ink: inkUrl('p1', 'soft') },
      ],
      testId: 'shape',
    },
  },
  {
    name: 'Shape',
    title: 'Shape, fine and dotted, its own line',
    svg: true,
    props: { points, line: 'M0 0 L10 10', weight: 'fine', kind: 'dotted' },
  },
  { name: 'Now', svg: true, props: { x: 400, y: 64, testId: 'now' } },
  { name: 'Ladder', svg: true, props: { x: 792, height: 116, share: 0.62 } },
  {
    name: 'Ladder',
    title: 'Ladder, a level meter',
    svg: true,
    props: { x: 792, height: 116, db: -12.8, hot: 3, width: 8 },
  },
  {
    name: 'Waiting',
    svg: false,
    props: { width: 800, height: 138, words: 'Waiting for the first figures', testId: 'waiting' },
  },
  {
    name: 'BarsUp',
    svg: true,
    props: { values: [12, 0, 480, 1200, 77], x0: 36, width: 750, foot: 116, y: scale.y, inks: 'p1' },
  },
  {
    name: 'BarsAcross',
    svg: true,
    props: { values: [300, 0, 1200, 45], x0: 120, width: 400, top: 8, most: 1200 },
  },
  { name: 'Ring', svg: true, props: { cx: 18, cy: 18, r: 14, share: 0.37, stroke: 4, testId: 'ring' } },
  { name: 'Ring', title: 'Ring, whole', svg: true, props: { cx: 18, cy: 18, r: 14, share: 1 } },
  {
    name: 'Wave',
    title: 'Wave, lit whole: its highest samples alone',
    svg: true,
    props: { highs: HIGHS, x0: 36, width: 750, mid: 60, half: 50, inks: 'p3', testId: 'wave' },
  },
  {
    name: 'Wave',
    title: 'Wave, in depth and part played: lows, loudness, a playhead',
    svg: true,
    props: {
      highs: HIGHS,
      lows: LOWS,
      body: BODY,
      x0: 36,
      width: 750,
      mid: 60,
      half: 50,
      played: 0.4,
      inks: 'p3',
    },
  },
  {
    name: 'Wave',
    title: 'Wave, nothing played yet',
    svg: true,
    props: { highs: HIGHS, lows: LOWS, body: BODY, x0: 36, width: 750, mid: 60, half: 50, played: 0, inks: 'p3' },
  },
];

describe("the Svelte layer draws what the React layer draws", () => {
  for (const piece of PIECES) {
    it(piece.title ?? piece.name, () => {
      const react = fromReact(h(R[piece.name], piece.props), piece.svg);
      const svelte = fromSvelte(S[piece.name], piece.props, piece.svg);
      expect(react.length).toBeGreaterThan(0);
      expect(svelte).toEqual(react);
    });
  }

  it('holds every piece of the React layer', () => {
    const pieces = Object.keys(R).filter((name) => /^[A-Z]/.test(name));
    for (const name of pieces) expect(S, name).toHaveProperty(name);
    // and the plain functions the React layer hands on
    expect(S.barsAcrossHeight).toBe(barsAcrossHeight);
    expect(S.inkUrl).toBe(inkUrl);
    expect(typeof S.nextInkPrefix).toBe('function');
  });
});

describe('what stands inside a piece', () => {
  it('a screen carries its legend on the head and its picture below it', () => {
    const props = { title: 'Throughput', label: 'In words' };
    const react = fromReact(
      h(
        R.Screen,
        { ...props, legend: h('span', { className: 'plot-legend' }, 'Read') },
        h('p', { className: 'inside' }, 'picture'),
      ),
      false,
    );
    const svelte = fromSvelte(
      S.Screen,
      {
        ...props,
        legend: words('<span class="plot-legend">Read</span>'),
        children: words('<p class="inside">picture</p>'),
      },
      false,
    );
    expect(svelte).toEqual(react);
  });

  it('a plot and a ring carry their children', () => {
    const plot = fromSvelte(
      S.Plot,
      { width: 10, height: 10, children: words('<g class="inside"></g>') },
      false,
    );
    expect(plot[0].children).toEqual([{ tag: 'g', attributes: { class: 'inside' }, children: [] }]);
    const ring = fromSvelte(
      S.Ring,
      { cx: 18, cy: 18, r: 14, share: 0.5, children: words('<text class="plot-figure">50</text>') },
      true,
    );
    expect(ring[0].children.at(-1)).toEqual({
      tag: 'text',
      attributes: { class: 'plot-figure' },
      children: ['50'],
    });
  });
});

describe('only what the data says', () => {
  it('a shape of fewer than two points draws nothing', () => {
    expect(fromSvelte(S.Shape, { points: [] }, true)).toEqual([]);
    expect(fromSvelte(S.Shape, { points: [{ x: 1, y: 1 }] }, true)).toEqual([]);
  });

  it('a ring at nothing has its track and no lit arc', () => {
    const [ring] = fromSvelte(S.Ring, { cx: 18, cy: 18, r: 14, share: 0 }, true);
    expect(ring.children.map((child) => child.attributes.class)).toEqual(['plot-ring-track']);
  });

  it('a lying bar of nothing has its track and no run', () => {
    const [bars] = fromSvelte(S.BarsAcross, { values: [0], x0: 0, width: 100, top: 0, most: 10 }, true);
    expect(bars.children[0].children.map((child) => child.attributes.class)).toEqual(['plot-track']);
  });

  it('a wave with no samples draws nothing', () => {
    expect(fromSvelte(S.Wave, { highs: [], x0: 0, width: 100, mid: 30, half: 25, inks: 'p' }, true)).toEqual([]);
  });

  it('a ladder with no reading lights no cell', () => {
    const [ladder] = fromSvelte(S.Ladder, { x: 0, height: 116, share: null }, true);
    expect(ladder.attributes['data-lit']).toBe('0');
    expect(ladder.children.every((cell) => cell.attributes['data-lit'] === 'false')).toBe(true);
  });
});

describe('a piece follows its data', () => {
  it('a ring redraws its arc when its share moves', () => {
    const target = document.createElementNS(SVG, 'svg');
    document.body.append(target);
    const props = moving({ cx: 18, cy: 18, r: 14, share: 0.25 });
    const mounted = mount(S.Ring, { target, props });
    flushSync();
    const before = target.querySelector('.plot-ring').getAttribute('d');
    props.share = 0.75;
    flushSync();
    const after = target.querySelector('.plot-ring').getAttribute('d');
    expect(after).not.toBe(before);
    props.share = 0;
    flushSync();
    expect(target.querySelector('.plot-ring')).toBeNull();
    unmount(mounted);
    target.remove();
  });

  it('a shape appears when its points arrive and goes when they leave', () => {
    const target = document.createElementNS(SVG, 'svg');
    document.body.append(target);
    const props = moving({ points: [] });
    const mounted = mount(S.Shape, { target, props });
    flushSync();
    expect(target.querySelector('.plot-line')).toBeNull();
    props.points = points;
    flushSync();
    expect(target.querySelector('.plot-line')).not.toBeNull();
    props.points = [];
    flushSync();
    expect(target.querySelector('.plot-line')).toBeNull();
    unmount(mounted);
    target.remove();
  });
});
