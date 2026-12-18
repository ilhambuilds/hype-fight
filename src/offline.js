// Registers the service worker so the game keeps working with no internet
// (Android home-screen app, booth PCs). Skipped where it is not allowed.
export function registerOffline(nav = globalThis.navigator, loc = globalThis.location) {
  if (!nav?.serviceWorker) return Promise.resolve(null);
  const secure = loc?.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(loc?.hostname);
  if (!secure) return Promise.resolve(null);
  return nav.serviceWorker.register('./sw.js', { scope: './' }).catch(() => null);
}
