#!/usr/bin/env node
/**
 * Draws the intro at chosen moments and writes each frame, and a strip of them on a dark ground:
 *   node intro-kit/demo/frames-sourcerer.mjs <out dir> [ms,ms,…]   (Sourcerer's page; FRAME_PAGE picks another)
 * Playwright (and its Edge) borrowed from the kit's node_modules junction. Not part of the kit.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { chromium } from '@playwright/test';

import { serveFleet } from './serve.mjs';

const out = resolve(process.argv[2] ?? 'intro-frames');
const moments = (process.argv[3] ?? '0,300,600,900,1300,1700,2100,2500,2900,3300,3700,4100,4500,4699')
  .split(',')
  .map(Number);
mkdirSync(out, { recursive: true });
const server = await serveFleet(0);
const { port } = server.address();
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu'] }).catch(() =>
  chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu'] }),
);
try {
  const page = await browser.newPage({ viewport: { width: 600, height: 600 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(`http://127.0.0.1:${port}/Freally%20Bugs/intro-kit/demo/${process.env.FRAME_PAGE ?? 'sourcerer'}.html?dpr=1${process.env.FRAME_QUERY ?? ''}`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 30_000 });
  if (errors.length > 0) throw new Error(errors.join(' | '));
  const shots = [];
  for (const ms of moments) {
    const data = await page.evaluate((at) => {
      window.intro.draw(at);
      return document.getElementById('stage').toDataURL('image/png');
    }, ms);
    const file = join(out, `frame-${String(ms).padStart(5, '0')}.png`);
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    shots.push(file);
  }
  // a strip on a dark ground, as the desktop would show it
  const strip = await page.evaluate(async (files) => {
    const images = await Promise.all(
      files.map(
        (src) =>
          new Promise((done) => {
            const image = new Image();
            image.onload = () => done(image);
            image.src = src;
          }),
      ),
    );
    const cell = 280;
    const columns = Math.min(7, images.length);
    const rows = Math.ceil(images.length / columns);
    const canvas = document.createElement('canvas');
    canvas.width = columns * cell;
    canvas.height = rows * cell;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1b222c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    images.forEach((image, at) => ctx.drawImage(image, (at % columns) * cell, Math.floor(at / columns) * cell, cell, cell));
    return canvas.toDataURL('image/png');
  }, await Promise.all(shots.map(async (file) => `data:image/png;base64,${(await import('node:fs')).readFileSync(file).toString('base64')}`)));
  writeFileSync(join(out, 'strip.png'), Buffer.from(strip.split(',')[1], 'base64'));
  console.log(`${shots.length} frames and strip.png in ${out}`);
} finally {
  await browser.close();
  server.close();
}
