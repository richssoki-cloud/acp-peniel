/* =========================================================
   ACP — SERVICE WORKER (installation + mode hors ligne)
   Images : réseau d'abord, cache en secours hors connexion.
   ========================================================= */
const VERSION = "acp-v10";
const PAGES = [
  "./", "index.html", "apropos.html", "paroisses.html", "ministeres.html", "programmes.html",
  "predications.html", "actualites.html", "galerie.html", "contact.html", "bulletin.html", "direct.html",
  "css/style.css", "js/core.js", "js/live.js", "js/script.js", "js/pwa.js", "js/i18n-en.js",
  "data/site.js", "js/supabase-config.js", "js/backend.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) =>
      Promise.all(PAGES.map((url) => cache.add(url).catch(() => null)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // YouTube, Supabase et autres domaines : non interceptés.

  const isImage =
    req.destination === "image" ||
    /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(url.pathname);

  const isFresh =
    req.mode === "navigate" ||
    /\/data\/site\.js$/.test(url.pathname) ||
    /\.(?:html|js|css)$/i.test(url.pathname);

  if (isFresh || isImage) {
    // Réseau d'abord : évite de servir une ancienne ressource mise en cache.
    // Le cache reste disponible comme solution de secours hors connexion.
    event.respondWith((async () => {
      try {
        const response = await fetch(req);
        if (response && response.ok) {
          const cache = await caches.open(VERSION);
          await cache.put(req, response.clone());
        }
        return response;
      } catch (error) {
        const cached = await caches.match(req);
        if (cached) return cached;
        if (req.mode === "navigate") {
          const home = await caches.match("index.html");
          if (home) return home;
        }
        throw error;
      }
    })());
  } else {
    // Cache d'abord pour les autres ressources statiques.
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(req, copy));
        }
        return response;
      }))
    );
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "direct.html";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) return client.focus();
      }
      return self.clients.openWindow(target);
    })
  );
});
