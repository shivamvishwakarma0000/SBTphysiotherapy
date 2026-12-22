// Vindhy Physio Official Service Worker (Instant Launch + Auto-Update Ready)
const CACHE_NAME = 'vindhy-physio-v5';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json?v=4',
  '/favicon.png?v=4',
  '/icon-192.png?v=4',
  '/icon-512.png?v=4',
  '/apple-splash.png?v=5',
  '/vindhy-symbol.png',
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

  // For HTML navigation requests, race network against 350ms timeout so app opens immediately with inline logo even on slower mobile networks
  if (event.request.mode === 'navigate' || (event.request.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      new Promise((resolve) => {
        let settled = false;
        const networkPromise = fetch(event.request)
          .then((response) => {
            if (response && response.status === 200) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
            }
            if (!settled) {
              settled = true;
              resolve(response);
            }
            return response;
          })
          .catch(() => null);

        setTimeout(() => {
          if (!settled) {
            caches.match(event.request).then((cached) => {
              return cached || caches.match('/index.html');
            }).then((cachedHtml) => {
              if (!settled && cachedHtml) {
                settled = true;
                resolve(cachedHtml);
              }
            }).catch(() => {});
          }
        }, 350);

        networkPromise.then((res) => {
          if (!settled && !res) {
            caches.match(event.request).then((c) => resolve(c || caches.match('/index.html')));
          }
        });
      })
    );
    return;
  }

  // Network-first for assets & resources so latest build loads cleanly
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
