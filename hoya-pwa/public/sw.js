// Page de secours hors connexion ; les paiements et l'API ne sont jamais mis en cache
self.addEventListener("install", (e) => e.waitUntil(caches.open("hoya-1").then((c) => c.add("/hors-ligne.html"))));
self.addEventListener("fetch", (e) => {
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).catch(() => caches.match("/hors-ligne.html")));
});
