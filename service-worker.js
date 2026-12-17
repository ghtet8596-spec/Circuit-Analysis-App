// Offline cache for Circuit Analysis I.
// Keep this file in the same GitHub Pages folder as index.html.
const CACHE_NAME = "circuit-analysis-offline-v1";
const APP_FILES = [
  "./",
  "./index.html",
  "./App.html",
  "./manifest.webmanifest",
  "./offline.js",
  "./offline.html"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Cache each file independently so one missing optional file
      // does not prevent the service worker from installing.
      await Promise.all(
        APP_FILES.map(async (file) => {
          try {
            const response = await fetch(file, { cache: "reload" });
            if (response.ok) await cache.put(file, response);
          } catch (_) {
            // An unavailable file is skipped; the rest are still cached.
          }
        })
      );
      await self.skipWaiting();
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("circuit-analysis-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // For page navigation, prefer the latest online page; use the saved
  // copy when the phone has no connection.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || caches.match("./index.html") || caches.match("./offline.html");
        })
    );
    return;
  }

  // App files are served from cache first, then saved for next time.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
