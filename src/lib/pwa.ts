/**
 * Registers the offline service worker on the web (HTTPS / localhost).
 * Inside the Android shell the whole app already ships in assets/www and is served
 * by MainActivity, so a service worker is neither needed nor safe (its fetches
 * bypass the WebView asset interceptor).
 *
 * The Windows launcher serves the files from the local "www" folder next to the
 * exe and opens the app with ?shell=desktop. There the service worker is worse
 * than useless: it can keep serving a previous release from its precache after
 * the exe has been updated. So on the desktop shell any existing worker and its
 * caches are removed instead of registered.
 */
export function registerPWA() {
  if (import.meta.env.DEV) return;
  if (window.CineLevelAndroid) return;
  if (!('serviceWorker' in navigator)) return;

  const isDesktopShell =
    typeof window.location !== 'undefined' &&
    new URLSearchParams(window.location.search).get('shell') === 'desktop';

  if (isDesktopShell) {
    void removeServiceWorkers();
    return;
  }

  const hadController = !!navigator.serviceWorker.controller;

  // A new worker has taken over an existing page: reload once so the fresh
  // index.html + hashed assets are shown (skipWaiting + clientsClaim in sw.js).
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    window.location.reload();
  });

  const register = () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './', updateViaCache: 'none' })
      .then((reg) => {
        const askWaiting = () => {
          const waiting = reg.waiting;
          if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' });
        };
        askWaiting();

        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              installing.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });

        // Check for a newer sw.js whenever the app comes back to the foreground,
        // and once an hour for long-running windows.
        const check = () => {
          if (document.visibilityState === 'visible') reg.update().catch(() => {});
        };
        document.addEventListener('visibilitychange', check);
        window.setInterval(check, 60 * 60 * 1000);
      })
      .catch(() => {
        // Unsupported host (e.g. file:// or private mode) — the app still runs normally.
      });
  };

  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

async function removeServiceWorkers() {
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
  } catch {
    // ignore
  }
  try {
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // ignore
  }
}
