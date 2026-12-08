/* ReDo Service Worker – wird beim Build aus dieser Vorlage erzeugt. */

const VERSION = '__VERSION__';
const PRECACHE = __ASSETS__;
const CACHE_PREFIX = 'redo-app-';
const CACHE_NAME = CACHE_PREFIX + VERSION;

// Alle Pfade relativ zum Ort von sw.js → funktioniert unter jedem Unterpfad.
const toUrl = (path) => new URL(path, self.location.href).href;
const INDEX_URL = toUrl('./index.html');

self.addEventListener('install', (event) => {
  // `cache: 'reload'` umgeht den HTTP-Cache des Browsers: GitHub Pages liefert index.html,
  // Manifest und Icons mit max-age=600 aus. Ohne das könnte der neue Worker die alte
  // index.html (mit Verweis auf das alte Skript) in seinen Cache übernehmen.
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(PRECACHE.map((path) => new Request(toUrl(path), { cache: 'reload' }))),
      ),
  );
  // Kein automatisches skipWaiting: Updates werden aktiviert, wenn der Nutzer zustimmt.
  // Beim allerersten Install gibt es keinen alten Worker, er wird sofort aktiv.
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Nur alte App-Caches entfernen. Nutzerdaten liegen in IndexedDB und bleiben unberührt.
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // App-Hülle offline-first ausliefern; Hash-Routing braucht nur index.html.
    event.respondWith(
      caches
        .open(CACHE_NAME)
        .then((cache) => cache.match(INDEX_URL))
        .then((cached) => cached || fetch(request)),
    );
    return;
  }

  event.respondWith(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.match(request, { ignoreSearch: true }))
      .then((cached) => cached || fetch(request)),
  );
});
