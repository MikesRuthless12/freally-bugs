#!/usr/bin/env node
/**
 * Photographs the kit's demo pages in both themes: `<out>-<page>-dark.png` and `-light.png`, at
 * the size of a first launch's window (1280 × 800). Playwright is borrowed from the kit's
 * `node_modules` junction (its browser, else the machine's Edge). Not part of the kit.
 *
 *   node eula-kit/demo/shoot.mjs "<out prefix>"
 */
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from '@playwright/test';

const HERE = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2];
if (!out) {
  console.error('usage: node shoot.mjs "<out prefix>"');
  process.exit(2);
}

// ⚠ Playwright's own browser where it is installed, else the machine's Edge (every Windows has it).
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'msedge' }));
try {
  for (const name of ['form', 'review', 'notice']) {
    for (const theme of ['dark', 'light']) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
      const errors = [];
      page.on('pageerror', (error) => errors.push(String(error)));
      page.on('requestfailed', (request) => errors.push(`${request.url()} failed`));
      await page.goto(`${pathToFileURL(join(HERE, `${name}.html`)).href}?theme=${theme}`);
      await page.waitForSelector('.eula-panel');
      await page.waitForTimeout(400);
      if (errors.length > 0) throw new Error(`the demo page reported: ${errors.join(' | ')}`);
      await page.screenshot({ path: `${out}-${name}-${theme}.png` });
      console.log(`shot ${out}-${name}-${theme}.png`);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
