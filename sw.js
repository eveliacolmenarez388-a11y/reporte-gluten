/* Service Worker - Reporte de Gluten (GF) v1.3.0 */
const SW_VERSION = 'v1.3.0';
const CACHE_NAME = 'reporte-gluten-gf-' + SW_VERSION;
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './gf-icon.svg',
  './gf-icon-192.png',
  './gf-icon-512.png',
  './gf-apple-touch-icon.png',
  './gf-logo.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(
        CORE_ASSETS.map((url) =>
          fetch(new Request(url, { cache: 'reload' }))
            .then((res) => (res && res.status === 200 ? cache.put(url, res) : null))
            .catch(() => null)
        )
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      ))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: false }))
      .then((clients) => {
        clients.forEach((client) => {
          try { client.postMessage({ type: 'SW_UPDATED', version: SW_VERSION }); } catch (_) {}
        });
      })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first sin caché HTTP: siempre trae los últimos cambios online
  // y usa el caché offline solo cuando no hay conexión en planta.
  event.respondWith(
    fetch(req, { cache: 'no-store' })
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => {
        if (cached) return cached;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('Sin conexión', { status: 503, statusText: 'Offline' });
      }))
  );
});
