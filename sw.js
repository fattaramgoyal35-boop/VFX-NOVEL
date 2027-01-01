'use strict';
const CACHE_NAME = 'vfx-novel-shell-v6-1';
const APP_SHELL = ['./', './index.html', './manifest.json', './privacy.html', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // कहानी के SEO पेज सीधे नेटवर्क से, ताकि ऐप का कैश न बदले
  if (url.pathname.startsWith('/s/') || url.pathname.endsWith('/sitemap.xml')) return;
  if (
    url.pathname.endsWith('/version.json') ||
    /\.(js|css)$/.test(url.pathname)
  ) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then(response => {
          if (response && response.ok && !url.pathname.endsWith('/version.json')) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
      return response;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
    }
    return response;
  })));
});

function buildUrl(p) {
  const d = p.data || {};
  const url = p.url || p.link || d.url || d.link;
  if (url && url !== '/' && url !== './') return url;
  const story = p.story_id || d.story_id;
  const chapter = p.chapter_id || d.chapter_id;
  if (!story && !chapter) return './';
  const q = new URLSearchParams();
  if (story) q.set('story', story);
  if (chapter) q.set('chapter', chapter);
  return './?' + q;
}

self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch { payload = { body: event.data ? event.data.text() : 'आपके लिए नई सूचना है।' }; }
  const title = payload.title || 'VFX NOVEL';
  const options = {
    body: payload.body || payload.message || 'आपके लिए नई सूचना है।',
    icon: './icon-192.png',
    badge: './icon-192.png',
    data: { url: buildUrl(payload) }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const scope = self.registration.scope;
  const target = new URL(event.notification.data?.url || './', scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async list => {
    const app = list.find(c => c.url.startsWith(scope) && /\/(index\.html)?([?#]|$)/.test(c.url));
    if (app) {
      app.postMessage({ type: 'OPEN_URL', url: target });
      return app.focus();
    }
    return self.clients.openWindow(target);
  }));
});
