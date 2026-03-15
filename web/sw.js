/**
 * MathGrid Service Worker
 *
 * Strategy:
 *   - App shell (HTML/CSS/JS) → Cache First (fast loads after first visit)
 *   - Google Fonts → Stale-While-Revalidate (fresh fonts, offline fallback)
 *   - Everything else → Network First with cache fallback
 *
 * Cache versioning: bump CACHE_VERSION when deploying new app shell assets.
 */

const CACHE_VERSION = 'v1';
const SHELL_CACHE = `mathgrid-shell-${CACHE_VERSION}`;
const FONTS_CACHE = 'mathgrid-fonts';

const SHELL_ASSETS = [
    '/',
    '/index.html',
    '/style.css',
    '/puzzle.js',
    '/game.js',
    '/manifest.json',
    '/icons/icon-192x192.png',
    '/icons/icon-512x512.png',
    '/icons/icon.svg',
];

// ─── Install ──────────────────────────────────────────────────────────────────

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(SHELL_CACHE).then((cache) => {
            return cache.addAll(SHELL_ASSETS);
        }).then(() => self.skipWaiting())
    );
});

// ─── Activate ─────────────────────────────────────────────────────────────────

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys
                    .filter((key) => key.startsWith('mathgrid-shell-') && key !== SHELL_CACHE)
                    .map((key) => caches.delete(key))
            )
        ).then(() => self.clients.claim())
    );
});

// ─── Fetch ────────────────────────────────────────────────────────────────────

self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // Skip non-GET requests
    if (request.method !== 'GET') return;

    // Google Fonts: stale-while-revalidate
    if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
        event.respondWith(staleWhileRevalidate(request, FONTS_CACHE));
        return;
    }

    // App shell assets: cache first
    if (SHELL_ASSETS.some(asset => url.pathname === asset || url.pathname.endsWith(asset))) {
        event.respondWith(cacheFirst(request, SHELL_CACHE));
        return;
    }

    // Same origin: network first with cache fallback
    if (url.origin === self.location.origin) {
        event.respondWith(networkFirst(request, SHELL_CACHE));
        return;
    }
});

// ─── Strategies ───────────────────────────────────────────────────────────────

async function cacheFirst(request, cacheName) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);
    if (cached) return cached;

    try {
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
    } catch {
        return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
    }
}

async function networkFirst(request, cacheName) {
    const cache = await caches.open(cacheName);
    try {
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
    } catch {
        const cached = await cache.match(request);
        return cached || new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
    }
}

async function staleWhileRevalidate(request, cacheName) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);

    const fetchPromise = fetch(request).then((response) => {
        if (response.ok) cache.put(request, response.clone());
        return response;
    }).catch(() => null);

    return cached || fetchPromise;
}
