#!/usr/bin/env node
// Zero-dependency static file server for local development.
//
// Why this exists instead of `npx serve`: SeeForMe has no build step and no
// installed dependencies, and the sandbox it was authored in had no network.
// A ~90-line server built on Node's own `http`/`fs` keeps `npm start` working
// with nothing to install, and lets us set the two headers that actually matter
// for this app:
//   1. Correct `Content-Type` for .js/.mjs  — native ES modules refuse to load
//      over the wrong MIME type, which is the single most common "blank page".
//   2. `Service-Worker-Allowed: /`           — lets sw.js control the whole origin.
//
// Camera, microphone, the Vibration API and friends require a "secure context".
// `http://localhost` counts as secure in every major browser, so plain HTTP here
// is fine. To test on a phone over your LAN you need HTTPS; see README.

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8'
};

function safePath(urlPath) {
  // Strip query/hash, decode, and normalise. Reject anything that escapes ROOT.
  const clean = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  const abs = normalize(join(ROOT, clean));
  if (!abs.startsWith(ROOT)) return null; // path traversal guard
  return abs;
}

const server = createServer(async (req, res) => {
  try {
    let abs = safePath(req.url === '/' ? '/index.html' : req.url);
    if (!abs) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    let info = await stat(abs).catch(() => null);
    if (info && info.isDirectory()) {
      abs = join(abs, 'index.html');
      info = await stat(abs).catch(() => null);
    }
    if (!info) {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('404 Not Found');
      return;
    }
    const body = await readFile(abs);
    const type = MIME[extname(abs).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': type,
      'Cache-Control': 'no-cache',
      'Service-Worker-Allowed': '/'
    });
    res.end(body);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain' }).end('500 ' + err.message);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`SeeForMe dev server → http://localhost:${PORT}`);
  console.log('Open in Chrome or Edge for full Web Speech / detection support.');
  console.log('Ctrl-C to stop.');
});
