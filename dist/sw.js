/* Haseeb Autos ERP · service worker (hand-written, no build plugin).
   Strategy: app shell + every hashed /assets/* file of THIS build precached on install (offline-first, and an open tab keeps
   working after a new deploy because its own chunks stay cached); /assets/* cache-first (immutable); index.html network-first
   with cache fallback; seed.json + samples stale-while-revalidate; API calls (/api/) network-only (the app queues offline writes in Dexie).
   VERSION and ASSETS are stamped per build by scripts/stamp-sw.mjs, so each deploy activates a fresh cache set and drops the old one. */
const VERSION = 'hbc-v3.3.5-20261207001239'
const ASSETS = ["/assets/AiHub-BZslIhPR.js","/assets/ApprovalDrawer-GRUr029A.js","/assets/Approvals-Dfwafxad.js","/assets/AuditLog-BMjTdz-u.js","/assets/Customer360Drawer-BDntkL_5.js","/assets/CustomerForm-B_EErKjH.js","/assets/Customers-B3Y_KL95.js","/assets/Dashboard-BqlvLlxm.js","/assets/Demand-BhZXX7HB.js","/assets/DemandDrawer-dVb0TbwT.js","/assets/DesignSystem-CxprZvbw.js","/assets/DockScanner-Davf_WyD.js","/assets/Docs-BZump5mV.js","/assets/Finance-pCdH0RIt.js","/assets/ImportExport-DO9PWGzC.js","/assets/Item360Drawer-BO___6RA.js","/assets/LabelPrintModal-BNL4oUaa.js","/assets/Messenger-BD_UJkoR.js","/assets/OrderDrawer-AqzOJh4j.js","/assets/Orders-CIEgpjYG.js","/assets/PODrawer-CKbhl2Tk.js","/assets/POS-K834Uikd.js","/assets/PdcRegister-CfUvT7Jc.js","/assets/Portals-BgcagNDn.js","/assets/PowerPanel-Cpb8qhJT.js","/assets/ProductForm-BiR6zLnC.js","/assets/ProductMarketBadge-CSzZuDsc.js","/assets/Products-DpqKd4_E.js","/assets/Purchasing-BCi1KgeI.js","/assets/QuickCalc-Q8r2A2k-.js","/assets/Reports-Du45mBPa.js","/assets/ReturnModal-BIbbOIZA.js","/assets/SaleDrawer-DT1zR4so.js","/assets/SalesHistory-BqD3cTJN.js","/assets/ShiftDrawer-Cy71-84P.js","/assets/ShiftModule-CK0AdgBL.js","/assets/StockModals-5SpjqrxS.js","/assets/Studios-DIcndMgZ.js","/assets/SupplierDrawer-Dg_Omkgl.js","/assets/Suppliers-CXos0uXL.js","/assets/ThemeStudio-C7F09R0v.js","/assets/ThreadDrawer-DwIbyTFU.js","/assets/UsersDevices-CpOFFOiN.js","/assets/VanDistribution-Bg_VkW-g.js","/assets/Warehouse-DseajDnG.js","/assets/arrow-left-right-H4XszdV7.js","/assets/assistant-AIw0ycyJ.js","/assets/banknote-Le7jKatU.js","/assets/barcode-Bka2NpfB.js","/assets/building-complex-DcpBVuxb.js","/assets/credit-card-BIG0ReAf.js","/assets/documentTemplates-Crj0Nkmr.js","/assets/esm-CAJ74fTz.js","/assets/file-search-CgSXJypB.js","/assets/globe-BnQhzcPe.js","/assets/index-CRNVx96Z.css","/assets/index-cPhms2Tk.js","/assets/inter-cyrillic-ext-wght-normal-BOeWTOD4.woff2","/assets/inter-cyrillic-wght-normal-DqGufNeO.woff2","/assets/inter-greek-ext-wght-normal-DlzME5K_.woff2","/assets/inter-greek-wght-normal-CkhJZR-_.woff2","/assets/inter-latin-ext-wght-normal-DO1Apj_S.woff2","/assets/inter-latin-wght-normal-Dx4kXJAl.woff2","/assets/inter-vietnamese-wght-normal-CBcvBZtf.woff2","/assets/layers-DRzNK--P.js","/assets/map-pin-DnhTUesl.js","/assets/noto-nastaliq-urdu-arabic-400-normal-BVDOj1dq.woff2","/assets/noto-nastaliq-urdu-arabic-400-normal-Df9iHKj9.woff","/assets/noto-nastaliq-urdu-latin-400-normal-BlOzo2Ia.woff","/assets/noto-nastaliq-urdu-latin-400-normal-uocoWRvS.woff2","/assets/noto-nastaliq-urdu-latin-ext-400-normal-BwovpPbk.woff","/assets/noto-nastaliq-urdu-latin-ext-400-normal-ULxojL9g.woff2","/assets/pencil-AvTtabGo.js","/assets/pickers-CiggRBRn.js","/assets/play-edlxsA2c.js","/assets/posHelpers-DcNzhHXN.js","/assets/pricing-BF5uAfTA.js","/assets/receipt-t2HYJ5c8.js","/assets/scroll-text-KUWoIkWf.js","/assets/send-SUox8QKn.js","/assets/shared-2zAbVJIG.js","/assets/sliders-horizontal-4U5Bfa0y.js","/assets/smartphone-BJ4QVHzT.js","/assets/tag-BIQzJCEj.js","/assets/upload-DV8vG2uQ.js","/assets/wrench-CfE5E32o.js","/assets/zreport-BZAMcGjw.js"]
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
