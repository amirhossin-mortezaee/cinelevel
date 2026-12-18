/**
 * Registers the offline service worker on the web (HTTPS / localhost).
 * Inside the Android shell the whole app already ships in assets/www and is served
 * by MainActivity, so a service worker is neither needed nor safe (its fetches
 * bypass the WebView asset interceptor).
 */
export function registerPWA() {
  if (import.meta.env.DEV) return;
  if (window.CineLevelAndroid) return;
  if (!('serviceWorker' in navigator)) return;

  const register = () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // Unsupported host (e.g. file:// or private mode) — the app still runs normally.
    });
  };

  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
