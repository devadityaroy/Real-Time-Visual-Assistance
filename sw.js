// sw.js — offline capability via a small, predictable service worker.
//
// Strategy:
//   • Precache the app shell on install (best-effort; a single miss won't abort).
//   • Everything else is cached at runtime with STALE-WHILE-REVALIDATE: serve the
//     cached copy instantly if present, and refresh it from the network in the
//     background. This is why the app (and, after first use, the ML model weights,
//     the OCR wasm/lang data, and the CDN libraries) keeps working with no network.
//   • Navigations fall back to the cached index.html when offline (SPA shell).
//
// We only touch same-origin and the known library CDNs, and only GET requests.
// Non-GET (e.g. VQA POSTs) always go straight to the network.

const VERSION = 'seeforme-v1';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './src/styles/base.css',
  './src/styles/high-contrast.css',
  './src/main.js'
];
const CDN_HOSTS = ['unpkg.com', 'cdn.jsdelivr.net'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      // Best-effort: don't let one failed fetch reject the whole install.
      await Promise.allSettled(SHELL.map((url) => cache.add(url)));
      self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

function shouldHandle(request) {
  if (request.method !== 'GET') return false;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) return true;
  return CDN_HOSTS.includes(url.hostname);
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((res) => {
      // Cache successful basic/cors responses; skip opaque errors.
      if (res && (res.ok || res.type === 'opaque')) cache.put(request, res.clone()).catch(() => {});
      return res;
    })
    .catch(() => null);
  return cached || (await network) || fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // SPA navigation fallback: try network, fall back to cached shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          const cache = await caches.open(VERSION);
          return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
        }
      })()
    );
    return;
  }

  if (shouldHandle(request)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
