/* Kasir Kafe Mandiri — service worker: cache app shell untuk offline + installable.
   Semua path relatif terhadap lokasi sw.js ini (aman di subpath GitHub Pages). */
const CACHE_NAME = "kasir-kafe-v2";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  // Navigasi halaman: utamakan cache (offline-first), segarkan di latar.
  if (req.mode === "navigate") {
    event.respondWith(
      caches.match("./index.html").then((cached) => {
        const network = fetch(req).then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          return res;
        }).catch(() => cached);
        return cached || network;
      })
    );
    return;
  }
  // Aset lain: cache-first, lalu jaringan.
  // Respons 200 lintas-origin (pustaka mqtt.js dari CDN untuk sinkronisasi)
  // ikut disimpan sebagai cache runtime — aplikasi tetap bisa dibuka offline
  // walau pustaka itu belum pernah terunduh (sinkron cukup nonaktif).
  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
      }
      return res;
    }))
  );
});
