// Vindhy Physio Official Service Worker (Instant Cache Boot + Single-Jump Latest Updates)
const CACHE_NAME = 'vindhy-physio-v13';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json?v=8',
  '/favicon.png?v=8',
  '/icon-192.png?v=8',
  '/icon-512.png?v=8',
  '/vindhy-symbol.png',
  '/vindhy-logo.png',
  '/vindhy-receipt-logo.png',
  '/vindhy-logo-dark.png',
  '/vindhy-logo-light.png',
  '/doctor_cutout_hero.png'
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
  // Always keep API calls, Sheets, Supabase, SW script & version checks strictly live network-only
  if (
    url.includes('version.json') ||
    url.includes('/sw.js') ||
    url.includes('/api/') ||
    url.includes('script.google.com') ||
    url.includes('supabase.co')
  ) {
    event.respondWith(
      fetch(new Request(event.request, { cache: 'no-store' }))
    );
    return;
  }

  // Navigation (HTML): Instant boot + zero-delay jump to pre-warmed latest shell when _sw_ready= is set
  if (event.request.mode === 'navigate' || (event.request.headers.get('accept') || '').includes('text/html')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match('/index.html');
      const isPrewarmedReady = url.includes('_sw_ready=');
      const isForceUpdate = url.includes('_v=');
      const netFetch = fetch(new Request(event.request.url, { cache: 'no-store' }))
        .then((response) => {
          if (response && response.status === 200) {
            cache.put('/index.html', response.clone()).catch(() => {});
          }
          return response;
        })
        .catch(() => null);

      if (isPrewarmedReady && cached) {
        return cached;
      }

      if (isForceUpdate) {
        const netResp = await netFetch;
        if (netResp) return netResp;
      }

      if (cached) {
        event.waitUntil(netFetch);
        return cached;
      }
      const netResp = await netFetch;
      return netResp || caches.match('/') || Response.error();
    })());
    return;
  }

  // Immutable hashed Vite bundles (/assets/*): Cache-first with zero redundant revalidation
  if (url.includes('/assets/')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(event.request);
      if (cached) return cached;
      const netResp = await fetch(event.request);
      if (netResp && netResp.status === 200 && netResp.type === 'basic') {
        cache.put(event.request, netResp.clone()).catch(() => {});
      }
      return netResp;
    })());
    return;
  }

  // App Bundles & Images: Cache-First / Stale-While-Revalidate for zero-delay launch & offline reliability
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request);
    const netFetch = fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          cache.put(event.request, response.clone()).catch(() => {});
        }
        return response;
      })
      .catch(() => null);

    if (cached) {
      event.waitUntil(netFetch);
      return cached;
    }
    const netResp = await netFetch;
    return netResp || Response.error();
  })());
});
