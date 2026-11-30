/* Private-first PWA service worker.
 * No cache storage: authenticated pages, Supabase data, credentials and responses
 * must never be stored for offline use by this worker.
 */
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (event) => { event.waitUntil(self.clients.claim()); });
// All requests use the network. Offline reading is intentionally unsupported.
self.addEventListener('fetch', () => {});
