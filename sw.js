// VFX NOVEL — Service Worker (PWA Ready & Safe Caching)
const CACHE_NAME = "vfx-novel-shell-v5";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./smart-views.js",
  "./vfx-upgrades.js",
    "./vfx-profile-card.js",
  "./vfx-author-avatar.js",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_ASSETS.map((url) => cache.add(url).catch(() => null))
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Supabase API, Auth OAuth, और बाहरी CDN को सीधे नेटवर्क से चलने दें
  if (
    url.origin !== self.location.origin ||
    url.hostname.includes("supabase.co") ||
    url.search.includes("code=") ||
    req.url.includes("access_token")
  ) {
    return;
  }

  // HTML, JS, manifest: पहले नया वर्ज़न नेटवर्क से लाएँ, ऑफ़लाइन होने पर कैश दिखाएँ
  const isStaticMedia = /\.(png|jpg|jpeg|webp|svg|ico|mp3)$/i.test(url.pathname);
  if (isStaticMedia) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const fetched = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || fetched;
      })
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => cached || caches.match("./index.html"))
      )
  );
});
