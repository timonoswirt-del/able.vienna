// able. – Service Worker
// Eigene Dateien: zuerst aus dem Netz (damit Updates sofort ankommen),
// ohne Netz aus dem Zwischenspeicher. Fremde Server (Kartenkacheln,
// OpenStreetMap, Schriften) laufen unverändert am Service Worker vorbei.
const CACHE = 'able-v1';
const CORE = [
  './', 'index.html', 'css/style.css', 'manifest.webmanifest',
  'js/i18n.js', 'js/categories.js', 'js/osm.js', 'js/data.js', 'js/config.js', 'js/account.js', 'js/content.js', 'js/app.js', 'rechtliches.html',
  'data/orte.js', 'data/vereine.js', 'data/restaurants.js', 'data/stadt-wien.js',
  'data/events.js', 'data/events.json', 'data/en-places.js', 'data/en-tags.js',
  'data/osm-snapshot.js', 'icons/icon-192.png', 'icons/ranke.png', 'icons/to-change.png',
  ...['einkaufen', 'restaurants', 'fahrrad', 'secondhand', 'haushalt', 'upcycling', 'reparaturen', 'vereine', 'sonstiges'].map(id => `icons/cat/${id}.png`),
  'icons/cat/trinkbrunnen.svg', 'icons/cat/wlan.svg'
];

self.addEventListener('install', e => {
  // Einzeln laden: fehlt eine Datei, scheitert nicht die ganze Installation
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })
      .then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});
