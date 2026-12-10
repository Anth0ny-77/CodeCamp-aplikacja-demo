// Prosty service worker: trzyma powłokę aplikacji (bez kafelków mapy), żeby PWA dało się zainstalować.
const VERSION = 'x-v2';
const SHELL = ['/', '/index.html', '/css/app.css', '/js/app.js', '/js/map.js', '/js/profile.js', '/manifest.webmanifest', '/icons/icon.svg', '/icons/icon-192.png', '/vendor/maplibre/maplibre-gl.css', '/vendor/maplibre/maplibre-gl-csp.js', '/vendor/maplibre/maplibre-gl-csp-worker.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // sieć najpierw (świeży kod), pamięć podręczna tylko bez internetu
  e.respondWith(fetch(e.request).then((r) => { if (r.ok && SHELL.includes(u.pathname)) caches.open(VERSION).then((c) => c.put(e.request, r.clone())); return r; }).catch(() => caches.match(e.request).then((m) => m || caches.match('/index.html'))));
});
