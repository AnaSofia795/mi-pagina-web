const CACHE_NAME = "asistencia-tua-v1";
const ARCHIVOS = ["asistencia.html", "asistencia.css", "asistencia.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ARCHIVOS)));
});

self.addEventListener("fetch", (e) => {
  e.respondWith(caches.match(e.request).then((res) => res || fetch(e.request)));
});
