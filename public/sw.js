const CACHE = "teal-shell-v2";
self.addEventListener("install", event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(["/sin-conexion", "/brand/teal-logo.png", "/brand/teal-app-icon-192.png"]))));
self.addEventListener("activate", event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("teal-shell-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || event.request.url.includes("/api/") || event.request.url.includes("supabase")) return;
  event.respondWith(fetch(event.request).catch(() => event.request.mode === "navigate" ? caches.match("/sin-conexion") : caches.match(event.request)));
});
