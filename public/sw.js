/**
 * ============================================================================
 * GAME OF WHEEL — PWA SERVICE WORKER
 * Enables native "Install App" on Android & iOS home-screen offline support.
 * Network-first for app shell/JS/CSS; cache-first for static vendor/images;
 * never caches /api/* live room endpoints.
 * ============================================================================
 */
const CACHE_NAME = 'gow-pwa-v1';
const CORE_ASSETS = [
    '/',
    '/index.html',
    '/manifest.json',
    '/images/favicon.png',
    '/images/logo-icon.png',
    '/vendor/confetti.min.js',
    '/vendor/qrcode.min.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    // Only handle same-origin requests and NEVER cache live room API calls
    if (url.origin !== self.location.origin) return;
    if (url.pathname.startsWith('/api/')) return;

    const isStaticAsset = url.pathname.startsWith('/vendor/') || url.pathname.startsWith('/images/');

    if (isStaticAsset) {
        // Cache-first for static images & vendor bundles
        event.respondWith(
            caches.match(req).then((cached) => {
                if (cached) return cached;
                return fetch(req).then((res) => {
                    if (res && res.status === 200) {
                        const clone = res.clone();
                        caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
                    }
                    return res;
                });
            })
        );
        return;
    }

    // Network-first with cache fallback for HTML, CSS, and JS so updates apply immediately
    event.respondWith(
        fetch(req)
            .then((res) => {
                if (res && res.status === 200) {
                    const clone = res.clone();
                    caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
                }
                return res;
            })
            .catch(() => caches.match(req).then((cached) => cached || caches.match('/index.html')))
    );
});
