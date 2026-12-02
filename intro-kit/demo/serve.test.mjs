/**
 * The demo server (S-4, Gemini's review, 2026-12-01): it serves the Havoc Software folder so
 * the demos load as in an app, so it answers only this machine's own names for it (a page
 * elsewhere could rebind its domain to 127.0.0.1 and read the folder), never a dot-folder
 * (`.git`, `.env`), and only the file types a demo loads.
 */
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { test } from 'node:test';

import { serveFleet } from './serve.mjs';

const get = (port, path, host) =>
  new Promise((done, fail) => {
    const req = request({ host: '127.0.0.1', port, path, headers: host ? { host } : {} }, (res) => {
      res.resume();
      done(res.statusCode);
    });
    req.on('error', fail);
    req.end();
  });

test('the demo server answers only this machine, only a demo file type, never a dot-folder', async () => {
  const server = await serveFleet(0);
  const { port } = server.address();
  try {
    const demo = '/Freally%20Bugs/intro-kit/demo/serve.mjs';
    assert.equal(await get(port, demo), 200, 'a demo file, asked by its own address');
    assert.equal(await get(port, demo, `localhost:${port}`), 200);
    assert.equal(await get(port, demo, `rebound.example:${port}`), 403, 'a rebound name');
    assert.equal(await get(port, '/Freally%20Bugs/.git/HEAD'), 404, 'a dot-folder');
    assert.equal(await get(port, '/Freally%20Bugs/intro-kit/README.md'), 404, 'not a demo type');
  } finally {
    server.close();
  }
});
