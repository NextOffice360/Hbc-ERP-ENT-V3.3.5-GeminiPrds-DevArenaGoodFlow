/* Haseeb Autos ERP · service worker (hand-written, no build plugin).
   Strategy: app shell + every hashed /assets/* file of THIS build precached on install (offline-first, and an open tab keeps
   working after a new deploy because its own chunks stay cached); /assets/* cache-first (immutable); index.html network-first
   with cache fallback; seed.json + samples stale-while-revalidate; API calls (/api/) network-only (the app queues offline writes in Dexie).
   VERSION and ASSETS are stamped per build by scripts/stamp-sw.mjs, so each deploy activates a fresh cache set and drops the old one. */
const VERSION = 'hbc-v3.3.5-__BUILD_ID__'
const ASSETS = /*__ASSETS__*/[]
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon.svg', '/icons/icon-192.png', '/icons/icon-512.png', '/seed.json']
const ASSET_CACHE = VERSION + '-assets'
const SHELL_CACHE = VERSION + '-shell'
const DATA_CACHE = VERSION + '-data'

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL_CACHE)
    await Promise.allSettled(SHELL.map((u) => shell.add(u)))
    const assets = await caches.open(ASSET_CACHE)
    await Promise.allSettled(ASSETS.map((u) => assets.add(u)))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
  if (event.data === 'GET_VERSION' && event.source) event.source.postMessage({ type: 'SW_VERSION', version: VERSION })
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return
  if (url.pathname.startsWith('/assets/')) { event.respondWith(cacheFirst(req, ASSET_CACHE)); return }
  if (url.pathname === '/seed.json' || url.pathname.startsWith('/samples/') || url.pathname.startsWith('/icons/')) { event.respondWith(staleWhileRevalidate(req, DATA_CACHE)); return }
  if (req.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('.html')) { event.respondWith(networkFirst(req, SHELL_CACHE, '/index.html')); return }
  event.respondWith(staleWhileRevalidate(req, DATA_CACHE))
})

// Every lookup ignores `Vary`: servers that answer with `Vary: Origin` (vite preview, Laravel CORS, many nginx setups) would otherwise
// make precached chunks miss for module requests — the page would silently fall through to the network and break after a deploy.
const MATCH = { ignoreVary: true }
async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(req, MATCH)
  if (hit) return hit
  const res = await fetch(req)
  // Never cache an SPA fallback page under a chunk URL (some static servers answer index.html for unknown paths).
  if (res.ok && !(res.headers.get('content-type') || '').includes('text/html')) cache.put(req, res.clone())
  return res // a 404 / HTML answer here means the chunk belongs to an older build: the app reloads once (services/pwa.ts installReloadGuards)
}
async function networkFirst(req, cacheName, fallbackPath) {
  const cache = await caches.open(cacheName)
  try {
    const res = await fetch(req)
    if (res.ok) { cache.put(fallbackPath || req, res.clone()); return res }
    if (res.status >= 500) { const hit = (await cache.match(fallbackPath || req, MATCH)) || (await cache.match('/index.html', MATCH)); if (hit) return hit } // proxy/server hiccup: keep the app usable
    return res
  } catch {
    return (await cache.match(fallbackPath || req, MATCH)) || (await cache.match('/index.html', MATCH)) || new Response('<h1>Offline</h1><p>Haseeb Autos ERP is not cached yet. Open it once while online.</p>', { headers: { 'Content-Type': 'text/html' } })
  }
}
async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(req, MATCH)
  const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res }).catch(() => undefined)
  return hit || (await net) || new Response('', { status: 504 })
}
