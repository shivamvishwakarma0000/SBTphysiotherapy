// Vindhy Physio Official Service Worker (Auto-Update Ready)
const CACHE_NAME = 'vindhy-physio-v4';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json?v=4',
  '/favicon.png?v=4',
  '/icon-192.png?v=4',
  '/icon-512.png?v=4',
  '/vindhy-logo-dark.png',
  '/vindhy-logo-light.png'
];

self.addEventListener('install', (event) => {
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

  // Network-first for HTML & app resources so latest build loads cleanly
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
