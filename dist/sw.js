/* Haseeb Autos ERP · service worker (hand-written, no build plugin).
   Strategy: app shell + every hashed /assets/* file of THIS build precached on install (offline-first, and an open tab keeps
   working after a new deploy because its own chunks stay cached); /assets/* cache-first (immutable); index.html network-first
   with cache fallback; seed.json + samples stale-while-revalidate; API calls (/api/) network-only (the app queues offline writes in Dexie).
   VERSION and ASSETS are stamped per build by scripts/stamp-sw.mjs, so each deploy activates a fresh cache set and drops the old one. */
const VERSION = 'hbc-v3.3.5-20261206233455'
const ASSETS = ["/assets/AiHub-cE-AzJmr.js","/assets/ApprovalDrawer-Y4aTwIbH.js","/assets/Approvals-CYIs5vJI.js","/assets/AuditLog-C8tx0J5U.js","/assets/Customer360Drawer-DMofvaHc.js","/assets/CustomerForm-BRCLo3av.js","/assets/Customers-Dc7xKXWu.js","/assets/Dashboard-CcrRuWKV.js","/assets/Demand-DeYwYDIH.js","/assets/DemandDrawer-DPqQNtSK.js","/assets/DesignSystem-CvYh_wjb.js","/assets/DockScanner-Cm2hh-4Y.js","/assets/Docs-Cfp72j56.js","/assets/Finance-CBx4gsjj.js","/assets/ImportExport-CzArFU9B.js","/assets/Item360Drawer-BY9b0j4n.js","/assets/LabelPrintModal-Ck39Lc2b.js","/assets/Messenger-C5rHRfsR.js","/assets/OrderDrawer-BB5M29wy.js","/assets/Orders-BgLuSlCc.js","/assets/PODrawer-DxiPF8VS.js","/assets/POS-CBR-9gZl.js","/assets/PdcRegister-Cz4tzumY.js","/assets/Portals-DNjkpYai.js","/assets/PowerPanel-Xvhlp1jt.js","/assets/ProductForm-BGQrmd_g.js","/assets/ProductMarketBadge-CnGFSts6.js","/assets/Products-BvD8vO3r.js","/assets/Purchasing-Ckox8YFK.js","/assets/QuickCalc-LA8Ps7yJ.js","/assets/Reports-RyK_C3yR.js","/assets/ReturnModal-BWRl4o3b.js","/assets/SaleDrawer-CI8TnKoS.js","/assets/SalesHistory-C-Z0a1pu.js","/assets/ShiftDrawer-BGb5Fcq7.js","/assets/ShiftModule-JJyeyz1s.js","/assets/StockModals-Qr3jaTBH.js","/assets/Studios-BkUHcxT-.js","/assets/SupplierDrawer-DJ6eBsMH.js","/assets/Suppliers-BzbWQzfB.js","/assets/ThemeStudio-B3ELo0p7.js","/assets/ThreadDrawer-BTmQooiP.js","/assets/UsersDevices-B4075OiS.js","/assets/VanDistribution-BrtqjzkG.js","/assets/Warehouse-DdG3Ps9d.js","/assets/arrow-left-right-ByiB4ghH.js","/assets/assistant-nb6Mlo6f.js","/assets/banknote-BDDXEWD5.js","/assets/barcode-imx01evf.js","/assets/building-complex-C3vDuN5s.js","/assets/credit-card-tF_vKwpz.js","/assets/documentTemplates-CGGMRLYw.js","/assets/esm-Bdtz_-Sz.js","/assets/file-search-DTzKhJuk.js","/assets/globe-enviGN0a.js","/assets/index-CRNVx96Z.css","/assets/index-uarh1dN4.js","/assets/inter-cyrillic-ext-wght-normal-BOeWTOD4.woff2","/assets/inter-cyrillic-wght-normal-DqGufNeO.woff2","/assets/inter-greek-ext-wght-normal-DlzME5K_.woff2","/assets/inter-greek-wght-normal-CkhJZR-_.woff2","/assets/inter-latin-ext-wght-normal-DO1Apj_S.woff2","/assets/inter-latin-wght-normal-Dx4kXJAl.woff2","/assets/inter-vietnamese-wght-normal-CBcvBZtf.woff2","/assets/layers-cnUldTGy.js","/assets/map-pin-CFrWubfq.js","/assets/noto-nastaliq-urdu-arabic-400-normal-BVDOj1dq.woff2","/assets/noto-nastaliq-urdu-arabic-400-normal-Df9iHKj9.woff","/assets/noto-nastaliq-urdu-latin-400-normal-BlOzo2Ia.woff","/assets/noto-nastaliq-urdu-latin-400-normal-uocoWRvS.woff2","/assets/noto-nastaliq-urdu-latin-ext-400-normal-BwovpPbk.woff","/assets/noto-nastaliq-urdu-latin-ext-400-normal-ULxojL9g.woff2","/assets/pencil-DC3GuYBQ.js","/assets/pickers-Cz2muKgc.js","/assets/play-Cl8j0zyB.js","/assets/posHelpers-DxGloNob.js","/assets/pricing-D4lS9nYl.js","/assets/receipt-Dm0Kri4Z.js","/assets/scroll-text-CaRca3Lc.js","/assets/send-DRG6RsJv.js","/assets/shared-Cx4m2w9g.js","/assets/sliders-horizontal-DQRHnRbF.js","/assets/smartphone-DjjxI5M_.js","/assets/tag-pFbl5iXm.js","/assets/upload-BNI9vqpV.js","/assets/wrench-DarFyiLc.js","/assets/zreport-sfMQAdOS.js"]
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
