// Vindhy Physio Official Service Worker (Auto-Update + Safe Network Navigation)
const CACHE_NAME = 'vindhy-physio-v8';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json?v=7',
  '/favicon.png?v=6',
  '/icon-192.png?v=6',
  '/icon-512.png?v=6',
  '/vindhy-symbol.png',
  '/vindhy-logo-dark.png',
  '/vindhy-logo-light.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {});
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = event.request.url;
  // Always bypass cache for version.json, manifests, and API calls so GitHub deploys are detected immediately
  if (url.includes('version.json') || url.includes('/api/') || url.includes('script.google.com') || url.includes('supabase.co')) {
    event.respondWith(
      fetch(new Request(event.request, { cache: 'no-store' }))
    );
    return;
  }

  // Fast navigation load: race network against 900ms timeout & fall back to cached shell so mobile PWA opens instantly without hanging on slow wake-ups
  if (event.request.mode === 'navigate' || (event.request.headers.get('accept') || '').includes('text/html')) {
    event.respondWith((async () => {
      const cached = await caches.match('/index.html');
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 900);
        const networkPromise = fetch(new Request(event.request.url, { cache: 'no-store' }), { signal: controller.signal })
          .then((response) => {
            clearTimeout(timer);
            if (response && response.status === 200) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy)).catch(() => {});
            }
            return response;
          });
        return await networkPromise;
      } catch (_) {
        if (cached) return cached;
        return fetch(event.request).catch(() => caches.match(event.request));
      }
    })());
    return;
  }

  // Network-first for assets & resources cleanly
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
