// VFX NOVEL — Service Worker (PWA Ready & Safe Caching)
const CACHE_NAME = "vfx-novel-shell-v7";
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
self.addEventListener("push", (event) => {
  let data = { title: "VFX NOVEL", body: "नया अपडेट आया है!", url: "./" };
  try {
    if (event.data) {
      data = Object.assign(data, event.data.json());
    }
  } catch (_) {}

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "./icons/icon-192.png",
      badge: "./icons/icon-192.png",
      data: { url: data.url || "./" }
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "./";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
