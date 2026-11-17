/**
 * The EULA kit's Svelte layer, held to its React layer: each piece is mounted by both, from the
 * same props, and the two must give the same markup and work the same way (I Agree held until
 * the end is reached, review's one Close, Agree held while busy). So the two layers stay one form.
 *
 * Run from a folder whose `node_modules` has svelte 5, react, react-dom, jsdom and vitest:
 *   node ../node_modules/vitest/vitest.mjs run --config vitest.config.mjs
 */

import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as R from '../kit/react/eula-react.js';
import * as S from '../kit/svelte/index.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const TEXT = [
  '# Freally Example — End User License Agreement',
  '',
  '**Licensor:** A Person <someone@example.com> ("the Licensor")',
  '',
  '> **You cannot use it until you have read this Agreement and accepted',
  '> its terms.** Choosing *Decline* costs you nothing.',
  '',
  '## 1. What it does',
  '',
  '1. **A session.** It connects',
  '   peer to peer.',
  '2. **A lookup**, `stun`, only while joining.',
  '',
  '- one',
  '- two',
  '',
  '---',
  '',
  'The end.',
].join('\n');

const WORDS = {
  title: 'End User License Agreement',
  version: 'Version 3',
  intro: 'Please review the agreement below. You must accept it before using Freally Example.',
  scrollHint: 'Scroll to the end to enable "I Agree".',
  thanks: 'Thanks for reading.',
  agree: 'I Agree',
  decline: 'Decline & Quit',
  close: 'Close',
};

/** A frame passed: the pieces check the end on the next animation frame. */
const frame = () => new Promise((done) => requestAnimationFrame(() => done()));

/** The markup as a reader's tree: whitespace between tags gone, ids (which differ) blanked. */
function tree(node) {
  if (node.nodeType === 3) return node.textContent;
  if (node.nodeType !== 1) return '';
  const attributes = [...node.attributes]
    .filter((attribute) => !attribute.name.startsWith('on'))
    .map((attribute) => {
      const blank = attribute.name === 'id' || attribute.name === 'aria-labelledby';
      return `${attribute.name}=${blank ? '#' : attribute.value}`;
    })
    .sort();
  const children = [];
  for (const child of node.childNodes) {
    const made = tree(child);
    if (child.nodeType === 3 && typeof children.at(-1) === 'string' && !children.at(-1).startsWith('<')) {
      children[children.length - 1] += made;
    } else if (made !== '') children.push(made);
  }
  const kept = children
    .map((child) => (child.startsWith('<') ? child : child.replace(/\s+/g, ' ')))
    .filter((child) => child.trim() !== '' || child.startsWith('<'));
  return `<${node.localName} ${attributes.join(' ')}>${kept.join('')}</${node.localName}>`;
}

const mounted = [];

async function withReact(piece, props) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  await act(async () => {
    root.render(h(piece, props));
  });
  await act(async () => {
    await frame();
  });
  mounted.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

async function withSvelte(piece, props) {
  const host = document.body.appendChild(document.createElement('div'));
  const made = mount(piece, { target: host, props });
  flushSync();
  await frame();
  flushSync();
  mounted.push(() => {
    unmount(made);
    host.remove();
  });
  return host;
}

afterEach(() => {
  while (mounted.length > 0) mounted.pop()();
  vi.restoreAllMocks();
});

/** A box taller than it shows: `scrollHeight` 2000 in 400. */
function tallBoxes() {
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(2000);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
}

const LAYERS = [
  ['React', withReact, R],
  ['Svelte', withSvelte, S],
];

describe('⛔ the two layers draw the same form', () => {
  for (const [name, props] of [
    ['the form', { words: WORDS, text: TEXT }],
    ['the form, an error said', { words: WORDS, text: TEXT, error: 'Could not record acceptance: disk full' }],
    ['the form in review', { words: WORDS, text: TEXT, review: true }],
  ]) {
    it(name, async () => {
      const react = await withReact(R.EulaForm, props);
      const svelte = await withSvelte(S.EulaForm, props);
      expect(tree(svelte.firstElementChild)).toBe(tree(react.firstElementChild));
    });
  }

  it('the notice', async () => {
    const props = { title: 'You declined', body: 'Nothing works until you agree.', action: 'Read it again' };
    const react = await withReact(R.EulaNotice, props);
    const svelte = await withSvelte(S.EulaNotice, props);
    expect(tree(svelte.firstElementChild)).toBe(tree(react.firstElementChild));
  });
});

for (const [name, withLayer, layer] of LAYERS) {
  describe(`⛔ ${name}: the form works`, () => {
    it('draws the agreement: its headings, its quote whole, its numbered list, its bold', async () => {
      const host = await withLayer(layer.EulaForm, { words: WORDS, text: TEXT });
      const box = host.querySelector('[data-testid="eula-text"]');
      expect([...box.querySelectorAll('h2, h3')].map((each) => each.localName)).toEqual(['h2', 'h3']);
      expect(box.querySelectorAll('.eula-quote')).toHaveLength(1);
      expect(box.querySelector('.eula-quote strong')?.textContent).toBe(
        'You cannot use it until you have read this Agreement and accepted its terms.',
      );
      expect(box.querySelectorAll('ol > li')).toHaveLength(2);
      expect(box.querySelectorAll('ul > li')).toHaveLength(2);
      expect(box.querySelector('hr')).not.toBeNull();
      expect(box.textContent).not.toContain('**');
      expect(host.querySelector('[data-testid="eula-version"]')?.textContent).toBe('Version 3');
    });

    it('⛔ holds I Agree until the end is reached, then says thanks and agrees', async () => {
      tallBoxes();
      const agreed = vi.fn();
      const host = await withLayer(layer.EulaForm, { words: WORDS, text: TEXT, onAgree: agreed });
      const agree = host.querySelector('[data-testid="eula-agree"]');
      const hint = host.querySelector('[data-testid="eula-hint"]');
      expect(agree.disabled).toBe(true);
      expect(hint.textContent).toBe(WORDS.scrollHint);
      agree.click();
      expect(agreed).not.toHaveBeenCalled();
      const box = host.querySelector('[data-testid="eula-text"]');
      box.scrollTop = 1600;
      await act(async () => {
        box.dispatchEvent(new Event('scroll'));
      });
      flushSync();
      expect(agree.disabled).toBe(false);
      expect(hint.textContent).toBe(WORDS.thanks);
      agree.click();
      expect(agreed).toHaveBeenCalledTimes(1);
    });

    it('⛔ a short agreement lets I Agree be pressed at once', async () => {
      const host = await withLayer(layer.EulaForm, { words: WORDS, text: 'Short.' });
      expect(host.querySelector('[data-testid="eula-agree"]').disabled).toBe(false);
    });

    it('holds I Agree while busy, and Decline still answers', async () => {
      const declined = vi.fn();
      const host = await withLayer(layer.EulaForm, {
        words: WORDS,
        text: 'Short.',
        busy: true,
        onDecline: declined,
      });
      expect(host.querySelector('[data-testid="eula-agree"]').disabled).toBe(true);
      host.querySelector('[data-testid="eula-decline"]').click();
      expect(declined).toHaveBeenCalledTimes(1);
    });

    it('review: the agreement and one Close, nothing to accept', async () => {
      const closed = vi.fn();
      const host = await withLayer(layer.EulaForm, {
        words: WORDS,
        text: TEXT,
        review: true,
        onClose: closed,
      });
      expect(host.querySelector('[data-testid="eula-agree"]')).toBeNull();
      expect(host.querySelector('[data-testid="eula-hint"]')).toBeNull();
      expect(host.querySelector('.eula-intro')).toBeNull();
      host.querySelector('[data-testid="eula-close"]').click();
      expect(closed).toHaveBeenCalledTimes(1);
    });
  });
}
