// Vindhy Physio Official Service Worker (Auto-Update + Safe Network Navigation)
const CACHE_NAME = 'vindhy-physio-v7';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json?v=6',
  '/favicon.png?v=6',
  '/icon-192.png?v=6',
  '/icon-512.png?v=6',
  '/apple-splash.png?v=6',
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

  // For HTML navigation requests, ALWAYS fetch fresh network HTML first (offline-fallback only) so JS asset hashes never mismatch after deploys
  if (event.request.mode === 'navigate' || (event.request.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(new Request(event.request.url, { cache: 'no-store' }))
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('/index.html').then((c) => c || caches.match(event.request)))
    );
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
