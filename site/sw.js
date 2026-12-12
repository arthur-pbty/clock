// Service worker : l'horloge fonctionne hors connexion après la première visite.
const CACHE = 'clock-__BUILD_ID__';
const PRECACHE = '__PRECACHE__';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('clock-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;

  // Fichiers versionnés : cache d'abord.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/fonts/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(request, copy)); }
      return res;
    })));
    return;
  }

  // Pages et le reste : réseau d'abord, cache en secours.
  event.respondWith(fetch(request).then((res) => {
    if (res.ok && request.mode === 'navigate') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(url.pathname, copy)); }
    return res;
  }).catch(() => caches.match(request, { ignoreSearch: true }).then((hit) => hit || caches.match(url.pathname)).then((hit) => hit || (request.mode === 'navigate' ? caches.match(url.pathname.startsWith('/en/') ? '/en/' : '/') : Response.error()))));
});
