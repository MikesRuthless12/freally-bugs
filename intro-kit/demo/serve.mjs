#!/usr/bin/env node
/**
 * Serves the Havoc Software folder on this machine only (127.0.0.1), read-only, so the intro
 * demo (`scan.html`) loads as it would in an app (its module, its stylesheet, the logo). Not
 * part of the kit.
 *
 *   node "Freally Bugs/intro-kit/demo/serve.mjs" [port]
 *   then open http://127.0.0.1:<port>/Freally%20Bugs/intro-kit/demo/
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
    // ⛔ Only this machine's own names for it (Gemini's review, S-4): a page elsewhere could
    // rebind its own domain to 127.0.0.1 and read the whole folder through this server.
    const { port: own } = server.address();
    const host = (request.headers.host ?? '').toLowerCase();
    if (host !== `127.0.0.1:${own}` && host !== `localhost:${own}`) {
      response.writeHead(403).end();
      return;
    }
    const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    if (path === '/favicon.ico') {
      response.writeHead(204).end();
      return;
    }
    const file = normalize(join(ROOT, path));
    // never a dot-folder or dot-file (`.git`, `.env`), and only what a demo loads
    const hidden = file.slice(ROOT.length).split(sep).some((part) => part.startsWith('.'));
    if (
      hidden ||
      !TYPES[extname(file)] ||
      !file.startsWith(ROOT + sep) ||
      !existsSync(file) ||
      !statSync(file).isFile()
    ) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] });
    createReadStream(file).pipe(response);
  });
  return new Promise((done) => server.listen(port, '127.0.0.1', () => done(server)));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await serveFleet(Number(process.argv[2] ?? 8137));
  const { port } = server.address();
  console.log(`http://127.0.0.1:${port}/Freally%20Bugs/intro-kit/demo/`);
}
