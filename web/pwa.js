/**
 * MathGrid PWA setup
 *
 * - Registers the service worker
 * - Handles the browser-native install prompt (beforeinstallprompt)
 * - Shows/hides the install banner
 * - Tracks installs via Plausible
 */

(function () {
    'use strict';

    // ─── Service Worker ──────────────────────────────────────────────────────

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker
                .register('/sw.js', { scope: '/' })
                .then((reg) => {
                    console.log('[SW] Registered, scope:', reg.scope);

                    // Prompt user to refresh if a new SW is waiting
                    reg.addEventListener('updatefound', () => {
                        const newWorker = reg.installing;
                        if (!newWorker) return;
                        newWorker.addEventListener('statechange', () => {
                            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                // New content is available — could show a "refresh" toast here
                                console.log('[SW] New version available. Refresh to update.');
                            }
                        });
                    });
                })
                .catch((err) => {
                    console.warn('[SW] Registration failed:', err);
                });
        });
    }

    // ─── Install Prompt ───────────────────────────────────────────────────────

    let deferredPrompt = null;

    const banner = document.getElementById('install-banner');
    const installBtn = document.getElementById('install-btn');
    const dismissBtn = document.getElementById('install-dismiss');

    // Check if user already dismissed
    const DISMISS_KEY = 'mathgrid-install-dismissed';

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;

        // Don't show if previously dismissed
        if (localStorage.getItem(DISMISS_KEY)) return;

        // Show banner after a short delay (don't interrupt first load)
        setTimeout(() => {
            if (banner) banner.hidden = false;
        }, 3000);
    });

    if (installBtn) {
        installBtn.addEventListener('click', async () => {
            if (!deferredPrompt) return;

            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;

            // Track via Plausible
            if (typeof window.plausible === 'function') {
                window.plausible('PWA Install', { props: { outcome } });
            }

            deferredPrompt = null;
            if (banner) banner.hidden = true;
        });
    }

    if (dismissBtn) {
        dismissBtn.addEventListener('click', () => {
            if (banner) banner.hidden = true;
            localStorage.setItem(DISMISS_KEY, '1');
        });
    }

    // Hide banner once installed
    window.addEventListener('appinstalled', () => {
        if (banner) banner.hidden = true;
        deferredPrompt = null;
        if (typeof window.plausible === 'function') {
            window.plausible('PWA Installed');
        }
    });

    // ─── Analytics helpers ────────────────────────────────────────────────────
    // Safe wrapper around Plausible so other scripts can fire events
    // before Plausible script has loaded (queued via this stub).

    window.plausible = window.plausible || function () {
        (window.plausible.q = window.plausible.q || []).push(arguments);
    };

})();
