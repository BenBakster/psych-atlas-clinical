/* PSYCH ATLAS — Offline-first Service Worker (zero external CDN dependencies) */
importScripts("./offline-assets.js");

const CACHE_NAME = (self.PSYCH_ATLAS_OFFLINE && self.PSYCH_ATLAS_OFFLINE.version) || "psych-atlas-v2.0";
const CORE_SHELL = [
  "./",
  "./index.html",
  "./portal.css",
  "./portal-ext.css",
  "./portal.js",
  "./search-index.js",
  "./offline-assets.js",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_SHELL))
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

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests (including ?module=...&hash=... deep links): network-first with shell cache fallback
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((resp) => {
          if (resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return resp;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          const cleanUrl = new URL(url.pathname, url.origin).href;
          return (
            (await cache.match(req, { ignoreSearch: true })) ||
            (await cache.match(cleanUrl)) ||
            (await cache.match(new URL("./index.html", self.registration.scope).href))
          );
        })
    );
    return;
  }

  // Static assets & heavy library databases: cache-first, populate cache on miss
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      try {
        const resp = await fetch(req);
        if (resp.ok) cache.put(req, resp.clone()).catch(() => {});
        return resp;
      } catch (err) {
        return new Response("Offline: asset not cached yet.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    })
  );
});
