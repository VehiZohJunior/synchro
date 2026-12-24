// SYNCHRO — ouverture de MON ESPACE PERSO sans réseau (appli Android, écran d'accueil).
// Portée : /espace seulement (jamais la tour de contrôle, jamais l'API).
// Page : réseau d'abord, copie gardée si pas de réseau. Fichiers /assets/ (noms uniques) : copie d'abord.
const CACHE = "synchro-espace-v3";
const TROUVER = { ignoreVary: true };
const PAGE = "/espace";

const fichiersDe = (html) => [...new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]))];

async function garderPage(reponse) {
  const cache = await caches.open(CACHE);
  const html = await reponse.clone().text();
  await cache.put(PAGE, reponse);
  // On retire les anciens fichiers qui ne servent plus (ils seront recopiés s'ils sont encore utilisés).
  const utiles = new Set(fichiersDe(html));
  for (const req of await cache.keys()) {
    const p = new URL(req.url).pathname;
    if (p.startsWith("/assets/") && !utiles.has(p)) await cache.delete(req);
  }
  await Promise.all([...utiles].map(async (u) => (await cache.match(u, TROUVER)) || cache.add(u).catch(() => {})));
}

self.addEventListener("install", (e) => {
  e.waitUntil(
    fetch(PAGE, { cache: "no-store" })
      .then((r) => (r.ok ? garderPage(r) : null))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((c) => c.startsWith("synchro-espace-") && c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

// La page envoie la liste des fichiers déjà chargés (par exemple les parties chargées à la demande).
self.addEventListener("message", (e) => {
  if (e.data?.type !== "garder" || !Array.isArray(e.data.fichiers)) return;
  e.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        e.data.fichiers
          .filter((u) => typeof u === "string" && u.startsWith("/assets/"))
          .map(async (u) => (await cache.match(u, TROUVER)) || cache.add(u).catch(() => {}))
      )
    )
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    // Toujours la toute dernière version depuis le site (jamais une page gardée en cache quand il y a
    // du réseau) : l'appli reçoit ainsi chaque mise à jour directement. Hors réseau, on sert la copie.
    e.respondWith(
      fetch(req, { cache: "no-store" })
        .then((r) => {
          if (r.ok) e.waitUntil(garderPage(r.clone()));
          return r;
        })
        .catch(async () => (await caches.match(PAGE, TROUVER)) || Response.error())
    );
    return;
  }

  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icones/") || url.pathname === "/favicon.svg" || url.pathname === "/manifest.webmanifest") {
    e.respondWith(
      caches.match(req, TROUVER).then(
        (garde) =>
          garde ||
          fetch(req).then((r) => {
            if (r.ok && url.pathname.startsWith("/assets/")) {
              const copie = r.clone();
              e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copie)));
            }
            return r;
          })
      )
    );
  }
});
