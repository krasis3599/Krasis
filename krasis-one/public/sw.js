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

/* Notifications (Web Push): "Krasis replied" on a support ticket. The note carries only a
   title, the ticket subject and a link inside this app. */
self.addEventListener("push", (e) => {
  let n = {};
  try {
    n = e.data ? e.data.json() : {};
  } catch {
    n = {};
  }
  const base = self.registration.scope.replace(/\/$/, "");
  const url = typeof n.url === "string" && n.url.startsWith("/") && !n.url.startsWith("//") ? base + n.url : base + "/app/help";
  e.waitUntil(
    self.registration.showNotification(typeof n.title === "string" ? n.title.slice(0, 80) : "Krasis One", {
      body: typeof n.body === "string" ? n.body.slice(0, 160) : "",
      tag: typeof n.tag === "string" ? n.tag : "krasis",
      renotify: true,
      icon: base + "/icon-192.png",
      badge: base + "/icon-192.png",
      data: { url },
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      const here = wins.find((w) => new URL(w.url).origin === self.location.origin);
      if (here) return here.focus().then((w) => (w && "navigate" in w ? w.navigate(url) : w));
      return self.clients.openWindow(url);
    }),
  );
});
