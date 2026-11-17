#!/usr/bin/env node
/**
 * Photographs the kit's demo page in both themes: `<out>-dark.png` and `<out>-light.png`.
 *
 *   node plot-kit/demo/shoot.mjs "<out prefix>" ["<a folder with node_modules/playwright>"]
 *
 * The kit has no dependencies of its own, so Playwright is borrowed from an app that has it
 * (its folder as the second argument, else `PLAYWRIGHT_FROM`). Not part of the kit.
 */
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2];
const from = process.argv[3] ?? process.env.PLAYWRIGHT_FROM;
if (!out || !from) {
  console.error('usage: node shoot.mjs "<out prefix>" "<a folder with node_modules/playwright>"');
  process.exit(2);
}
const { chromium } = createRequire(join(resolve(from), 'package.json'))('playwright');

const browser = await chromium.launch();
try {
  for (const theme of ['dark', 'light']) {
    const page = await browser.newPage({ viewport: { width: 1240, height: 900 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto(`${pathToFileURL(join(HERE, 'index.html')).href}?theme=${theme}`);
    await page.waitForFunction(() => document.querySelectorAll('.plot-screen').length >= 9);
    if (errors.length > 0) throw new Error(`the demo page reported: ${errors.join(' | ')}`);
    await page.screenshot({ path: `${out}-${theme}.png`, fullPage: true });
    console.log(`shot ${out}-${theme}.png`);
    await page.close();
  }
} finally {
  await browser.close();
}
