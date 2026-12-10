const VERSION = "po-lekcjach-mosir-v3";
const SHELL = [
  "/",
  "/index.html",
  "/css/app.css",
  "/js/app.js",
  "/js/ui.js",
  "/js/desk.js",
  "/js/map.js",
  "/js/profile.js",
  "/manifest.webmanifest",
  "/brand/mosir-lublin.svg",
  "/icons/favicon-32.png",
  "/icons/apple-touch-icon.png",
  "/icons/icon-512.png",
  "/icons/icon-192.png",
  "/images/court.jpg",
  "/images/pool.jpg",
  "/images/hall.jpg",
  "/images/field.jpg",
  "/vendor/jsqr.js",
  "/vendor/maplibre/maplibre-gl.css",
  "/vendor/maplibre/maplibre-gl-csp.js",
  "/vendor/maplibre/maplibre-gl-csp-worker.js",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    u.origin !== location.origin ||
    u.pathname.startsWith("/api/")
  )
    return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok && SHELL.includes(u.pathname)) {
          const copy = r.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copy));
        }
        return r;
      })
      .catch(
        async () =>
          (await caches.match(e.request)) ||
          (e.request.mode === "navigate"
            ? await caches.match("/index.html")
            : Response.error()),
      ),
  );
});
