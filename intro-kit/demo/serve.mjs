#!/usr/bin/env node
/**
 * Serves the Havoc Software folder on this machine only (127.0.0.1), read-only, so the intro
 * demos load as they would in an app (modules, the note list, the icon, the sound). Not part of
 * the kit.
 *
 *   node "Freally Bugs/intro-kit/demo/serve.mjs" [port]
 *   then open http://127.0.0.1:<port>/Freally%20Bugs/intro-kit/demo/oscillate.html
 *
 * `serveFleet(port)` answers the server for the shooter.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
};

export function serveFleet(port = 0) {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    if (path === '/favicon.ico') {
      response.writeHead(204).end();
      return;
    }
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT + sep) || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  });
  return new Promise((done) => server.listen(port, '127.0.0.1', () => done(server)));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await serveFleet(Number(process.argv[2] ?? 8137));
  const { port } = server.address();
  console.log(`http://127.0.0.1:${port}/Freally%20Bugs/intro-kit/demo/oscillate.html`);
}
