const CACHE_NAME = 'p7os-cache-v1';
const BASE_URL = new URL('./', self.location.href);
const BASE_PATH = BASE_URL.pathname;

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './pwa-192x192.png',
  './pwa-512x512.png',
  './pwa-maskable-512x512.png',
  './apple-touch-icon.png',
];

async function precacheApp() {
  const cache = await caches.open(CACHE_NAME);
  let assetUrls = [];

  try {
    const indexUrl = new URL('./index.html', BASE_URL).href;
    const response = await fetch(indexUrl, { cache: 'reload' });
    if (response.ok) {
      const html = await response.text();
      const matches = html.match(/(?:\.?\/)assets\/[^"'\s>]+/g) || [];
      assetUrls = [...new Set(matches.map((match) => new URL(match, BASE_URL).href))];
    }
  } catch (error) {
    console.warn('ServiceWorker could not parse index.html assets during install:', error);
  }

  const resolvedPrecache = PRECACHE_URLS.map((path) => new URL(path, BASE_URL).href);
  const urlsToCache = [...new Set([...resolvedPrecache, ...assetUrls])];
  await cache.addAll(urlsToCache);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    precacheApp().then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const relPath = url.pathname.startsWith(BASE_PATH)
    ? url.pathname.slice(BASE_PATH.length)
    : url.pathname;

  // Never intercept service worker updates or Vite dev modules
  if (
    relPath === 'sw.js' ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.endsWith('.ts') ||
    url.pathname.endsWith('.tsx') ||
    url.search !== ''
  ) {
    return;
  }

  if (event.request.mode === 'navigate') {
    const indexUrl = new URL('./index.html', BASE_URL).href;
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(event.request).then((cached) => cached || caches.match(indexUrl))
        )
    );
    return;
  }

  // Cache-first only for hashed production assets; network-first for manifest/other files
  if (relPath.startsWith('assets/')) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
