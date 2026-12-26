/* Otter Half service worker.
 *
 * What it does
 *   - Precaches the app shell at install: index.html, the entry scripts and styles index.html points at,
 *     the manifest and the icons. After one online visit the app starts offline.
 *   - Navigations: network first (so a fresh deploy is picked up on the next launch), falling back to the
 *     cached index.html when the network is down or slow.
 *   - /assets/* (content-hashed by the build, immutable): cache first, filled as chunks are used.
 *   - Image blobs (GET /api/blobs/<id>, same origin or the API origin): cache first, bounded.
 *   - Everything else under /api: never touched — always the network, never cached.
 *
 * Updates
 *   - A changed sw.js installs and then WAITS. The page shows "update available"; when the person agrees it
 *     posts { type: 'skip-waiting' } and reloads once this worker has taken over.
 *   - A new deploy with an unchanged sw.js is found by { type: 'check-update', entry }: the page names the
 *     entry script it is running; if the live index.html no longer references it, the new shell is cached and
 *     the page is told { type: 'update-ready' }.
 *   - A request for a chunk that no longer exists (the host answers with the SPA fallback page) is reported as
 *     { type: 'stale-assets' } so the page can offer a refresh instead of breaking.
 *
 * Bump VERSION only when the caching rules in this file change; it drops every older cache.
 */
// Push notifications (a copy of src/kits/meta-push/public/push-sw.js: 'push' and 'notificationclick' listeners).
// Caching must keep working even if that file is missing from a deploy.
try {
  importScripts('/push-sw.js');
} catch (error) {
  console.warn('[sw] push handlers did not load', error);
}

const VERSION = '1';
const SHELL = `oh-shell-${VERSION}`;
const ASSETS = `oh-assets-${VERSION}`;
const BLOBS = `oh-blobs-${VERSION}`;
const KEEP = new Set([SHELL, ASSETS, BLOBS]);

const INDEX = '/index.html';
const SHELL_FILES = [
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
];
const ASSET_LIMIT = 900;
const BLOB_LIMIT = 240;
const NAVIGATION_TIMEOUT_MS = 4000;
const BLOB_PATH = /\/api\/blobs\/[^/]+$/;

function isHtml(response) {
  return (response.headers.get('content-type') || '').includes('text/html');
}

/** Every /assets/ URL an index.html references (entry script, styles, module preloads). */
function assetUrls(html) {
  const found = new Set();
  const pattern = /(?:src|href)=["'](\/assets\/[^"'?#]+)["']/g;
  let match;
  while ((match = pattern.exec(html)) !== null) found.add(match[1]);
  return [...found];
}

async function precacheAssets(html) {
  const cache = await caches.open(ASSETS);
  const missing = [];
  for (const url of assetUrls(html)) {
    if (!(await cache.match(url))) missing.push(url);
  }
  await Promise.all(
    missing.map(async (url) => {
      const response = await fetch(url, { cache: 'no-cache' });
      if (!response.ok || isHtml(response)) throw new Error(`precache failed for ${url}`);
      await cache.put(url, response);
    }),
  );
}

/**
 * Keep a cache under `limit` entries by dropping the oldest ones (keys come back in insertion order). The files the
 * cached index.html needs are the oldest of all and must stay: without them the app would not start offline.
 */
async function trim(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  let extra = keys.length - limit;
  if (extra <= 0) return;
  const index = cacheName === ASSETS ? await caches.match(INDEX, { cacheName: SHELL }) : undefined;
  const needed = new Set(index ? assetUrls(await index.text()) : []);
  for (const key of keys) {
    if (extra <= 0) break;
    if (needed.has(new URL(key.url).pathname)) continue;
    await cache.delete(key);
    extra--;
  }
}

async function broadcast(message) {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clients) client.postMessage(message);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const response = await fetch(INDEX, { cache: 'no-store' });
      if (!response.ok || !isHtml(response)) throw new Error('index.html is not available');
      const html = await response.clone().text();
      await precacheAssets(html);
      const shell = await caches.open(SHELL);
      await shell.put(INDEX, response);
      // Icons and the manifest are nice to have; a missing one must not block the install.
      await Promise.allSettled(SHELL_FILES.map((file) => shell.add(file)));
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith('oh-') && !KEEP.has(name)).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

async function navigation(event) {
  const shell = await caches.open(SHELL);
  const cached = await shell.match(INDEX);
  const network = fetch(event.request).then((response) => {
    if (response.ok && isHtml(response)) {
      const copy = response.clone();
      event.waitUntil(
        (async () => {
          const html = await copy.clone().text();
          await shell.put(INDEX, copy);
          await precacheAssets(html).catch(() => undefined);
        })(),
      );
    }
    return response;
  });
  if (!cached) return network;
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), NAVIGATION_TIMEOUT_MS));
  try {
    const response = await Promise.race([network, timeout]);
    if (response && response.status < 500) return response;
    return cached;
  } catch {
    return cached;
  }
}

async function assetFirst(event) {
  const url = event.request.url;
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(url);
  if (hit) return hit;
  const response = await fetch(event.request);
  if (response.ok && isHtml(response)) {
    // The host answered a missing chunk with the single-page fallback: this page belongs to an older deploy.
    event.waitUntil(broadcast({ type: 'stale-assets' }));
    return new Response('', { status: 404, statusText: 'This file belongs to an older version' });
  }
  if (response.ok) {
    const copy = response.clone();
    event.waitUntil(cache.put(url, copy).then(() => trim(ASSETS, ASSET_LIMIT)));
  }
  return response;
}

function blobKey(url) {
  return url.origin + url.pathname;
}

async function blobFirst(event, url) {
  const cache = await caches.open(BLOBS);
  const key = blobKey(url);
  const hit = await cache.match(key);
  if (hit) return hit;
  const response = await fetch(event.request);
  // Only readable, complete answers are kept: opaque cross-origin responses would eat storage quota.
  if (response.ok && response.status === 200 && response.type !== 'opaque') {
    const copy = response.clone();
    event.waitUntil(cache.put(key, copy).then(() => trim(BLOBS, BLOB_LIMIT)));
  }
  return response;
}

async function staleWhileRevalidate(event) {
  const cache = await caches.open(SHELL);
  const hit = await cache.match(event.request, { ignoreSearch: true });
  const refresh = fetch(event.request).then((response) => {
    if (response.ok && !isHtml(response)) {
      const copy = response.clone();
      event.waitUntil(cache.put(event.request, copy));
    }
    return response;
  });
  if (hit) {
    event.waitUntil(refresh.catch(() => undefined));
    return hit;
  }
  return refresh;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  const isBlob = BLOB_PATH.test(url.pathname);

  if (request.method !== 'GET') {
    // Replacing or deleting an image drops our copy; the request itself goes straight to the network.
    if (isBlob) event.waitUntil(caches.open(BLOBS).then((cache) => cache.delete(blobKey(url))));
    return;
  }
  if (isBlob) {
    if (request.headers.has('range')) return;
    event.respondWith(blobFirst(event, url));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return; // network only, never cached
  if (url.pathname === '/sw.js') return;
  if (request.mode === 'navigate') {
    event.respondWith(navigation(event));
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(assetFirst(event));
    return;
  }
  event.respondWith(staleWhileRevalidate(event));
});

/** Is the page that asked still running the entry script the live index.html points at? */
async function checkUpdate(entry, client) {
  let response;
  try {
    response = await fetch(INDEX, { cache: 'no-store' });
  } catch {
    return; // offline: nothing to learn
  }
  if (!response.ok || !isHtml(response)) return;
  const html = await response.clone().text();
  if (typeof entry !== 'string' || !entry.startsWith('/assets/') || html.includes(entry)) return;
  try {
    await precacheAssets(html);
    const shell = await caches.open(SHELL);
    await shell.put(INDEX, response);
  } catch {
    return; // the new deploy is still rolling out; try again at the next check
  }
  if (client) client.postMessage({ type: 'update-ready' });
}

/** Cache chunks the page loaded before this worker controlled it (first visit). */
async function warm(urls) {
  if (!Array.isArray(urls)) return;
  const cache = await caches.open(ASSETS);
  for (const raw of urls.slice(0, 200)) {
    let url;
    try {
      url = new URL(raw, self.location.origin);
    } catch {
      continue;
    }
    if (url.origin !== self.location.origin || !url.pathname.startsWith('/assets/')) continue;
    if (await cache.match(url.pathname)) continue;
    try {
      const response = await fetch(url.pathname);
      if (response.ok && !isHtml(response)) await cache.put(url.pathname, response);
    } catch {
      /* offline or gone: it will be cached the next time it is used */
    }
  }
  await trim(ASSETS, ASSET_LIMIT);
}

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  switch (data.type) {
    case 'skip-waiting':
      event.waitUntil(self.skipWaiting());
      break;
    case 'check-update':
      event.waitUntil(checkUpdate(data.entry, event.source));
      break;
    case 'warm':
      event.waitUntil(warm(data.urls));
      break;
    case 'clear-private':
      // Signing out or deleting the Raft: no shared photos stay behind on this device.
      event.waitUntil(caches.delete(BLOBS));
      break;
    default:
      break;
  }
});
