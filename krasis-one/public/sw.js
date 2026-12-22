/* Krasis One — offline shell.
   Pages (and the terms) always come from the network first, so a new version or new terms
   show at once; the cached copy is only used offline. Built files (/_next/static, which
   never change once published) and icons come from the cache first. The admin panel and
   the API are never cached. */
const CACHE = "k1-v3";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.includes("/api/") || url.pathname.startsWith("/admin")) return;
  const immutable = url.pathname.startsWith("/_next/static/") || /\.(png|svg|webp|woff2?)$/.test(url.pathname);
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req);
      if (immutable && hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch (err) {
        if (hit) return hit;
        throw err;
      }
    }),
  );
});
