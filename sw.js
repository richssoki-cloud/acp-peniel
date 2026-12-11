/* =========================================================
   ACP — SERVICE WORKER (installation + mode hors ligne)
   Change VERSION à chaque grosse mise à jour du site.
   ========================================================= */
const VERSION = "acp-v3";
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
  if (url.origin !== location.origin) return;           // vidéos, YouTube, etc. : on ne touche pas

  const fresh = req.mode === "navigate" || /\/data\/site\.js$/.test(url.pathname) || /\.(html|js|css)$/.test(url.pathname);

  if (fresh) {
    // Réseau d'abord : les modifications du contenu apparaissent tout de suite.
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match("index.html")))
    );
  } else {
    // Images, icônes, polices : cache d'abord.
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
        return res;
      }).catch(() => hit))
    );
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "direct.html";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) return c.focus();
      }
      return self.clients.openWindow(target);
    })
  );
});
