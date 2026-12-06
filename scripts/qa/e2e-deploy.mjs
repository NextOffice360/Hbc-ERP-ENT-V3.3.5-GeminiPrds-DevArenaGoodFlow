// Deploy / service-worker resilience probe (answers "page flashes / not responding" after a rebuild).
// D1 fresh load installs the stamped worker and precaches the build · D2 login screen is flash-free for 10 s ·
// D3 a NEW DEPLOY while a tab is open: untouched screens still open (precache), and after cache eviction a stale chunk triggers exactly one reload ·
// D4 opening the app after another deploy refreshes at most once and ends on the new build with old caches dropped ·
// D5 the real build is restored atomically and serves 200 throughout. Results → docs/qa/deploy.json
import { chromium } from 'playwright'
import { execSync, spawn } from 'node:child_process'
import fs from 'node:fs'

const BASE = process.env.BASE ?? 'http://localhost:4174'
const ROOT = '/home/user/workspace/Hbc-ERP-ENT-V3.3.5-Gemini'
const results = []
const check = async (id, name, fn) => { const t0 = Date.now(); try { const detail = await fn(); results.push({ id, name, ok: true, ms: Date.now() - t0, detail: detail ?? '' }); console.log('✓', id, name, detail ?? '') } catch (e) { results.push({ id, name, ok: false, ms: Date.now() - t0, detail: String(e?.message ?? e).slice(0, 400) }); console.log('✗', id, name, String(e?.message ?? e).slice(0, 400)) } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const builtId = () => (fs.readFileSync(`${ROOT}/dist/sw.js`, 'utf8').match(/hbc-v3\.3\.5-(\d{14})/) ?? [])[1]

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } })
await ctx.addInitScript(() => {
  const log = (m) => console.log(`[probe] ${(performance.now() / 1000).toFixed(1)}s ${m}`)
  navigator.serviceWorker?.addEventListener('controllerchange', () => log('controllerchange'))
  window.addEventListener('vite:preloadError', (e) => log('preloadError ' + String(e.payload?.message ?? '').slice(0, 120)))
  window.addEventListener('pagehide', () => log('pagehide'))
})
const wire = (page) => {
  const s = { navs: 0, errors: [], reloads: [], trace: [] }
  page.on('load', () => { s.navs++; s.trace.push('load ' + page.url().slice(-30)) }) // full document loads only (hash-route changes are same-document and must not count)
  page.on('pageerror', (e) => s.errors.push('pageerror: ' + String(e).slice(0, 200)))
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error') s.errors.push(t.slice(0, 200)); if (/\[hbc\] reloading/.test(t)) s.reloads.push(t); if (/^\[(probe|hbc)\]/.test(t)) s.trace.push(t.slice(0, 160)) })
  return s
}
const swInfo = (page) => page.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration()
  const keys = await caches.keys()
  const assetKey = keys.find((k) => k.endsWith('-assets'))
  const assets = assetKey ? (await (await caches.open(assetKey)).keys()).length : 0
  return { controller: !!navigator.serviceWorker.controller, active: reg?.active?.state ?? null, keys, assets, build: document.querySelector('meta[name="hbc-build"]')?.getAttribute('content') ?? null }
})
const waitStable = async (page, ms, s) => { const n0 = s.navs; const t0 = Date.now(); let samples = 0, visible = 0; while (Date.now() - t0 < ms) { samples++; if (await page.locator('[data-testid="login"], [data-testid="workspace"]').first().isVisible().catch(() => false)) visible++; await sleep(400) } return { navs: s.navs - n0, samples, visible } }

const page = await ctx.newPage(); page.setDefaultTimeout(20000)
const S = wire(page)
const id0 = builtId()

await check('D1', 'Fresh load: stamped worker controls the page and precaches the build', async () => {
  await page.goto(BASE + '/', { waitUntil: 'load' })
  await page.waitForSelector('[data-testid="login"]')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 })
  await page.waitForFunction(async () => { const k = (await caches.keys()).find((x) => x.endsWith('-assets')); return k ? (await (await caches.open(k)).keys()).length >= 60 : false }, null, { timeout: 20000 })
  const info = await swInfo(page)
  if (info.build !== id0) throw new Error(`meta build ${info.build} ≠ sw ${id0}`)
  if (!info.keys.every((k) => k.startsWith('hbc-v3.3.5-' + id0))) throw new Error('foreign cache keys: ' + info.keys.join(','))
  return `build ${id0} · ${info.assets} assets precached · controller=${info.controller} · navs=${S.navs}`
})
await check('D2', 'Login screen is flash-free for 10 s (no navigations, no errors)', async () => {
  const r = await waitStable(page, 10000, S)
  if (r.navs) throw new Error('navigations during idle: ' + r.navs)
  if (r.visible !== r.samples) throw new Error(`login visible in ${r.visible}/${r.samples} samples`)
  if (S.errors.length) throw new Error('errors: ' + S.errors.join(' | '))
  return `${r.samples} samples, 0 navigations, 0 errors`
})
await check('D3a', 'Login → dashboard, then a NEW DEPLOY lands: an unvisited screen still opens from the precache (no reload)', async () => {
  await page.click('[data-testid="login-user-owner"]'); for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in')
  await page.waitForSelector('[data-testid="workspace"]'); await page.waitForSelector('[data-testid="dashboard"]'); await sleep(500)
  const entry = await page.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => /\/assets\/index-/.test(s)))
  const dep = JSON.parse(execSync('node scripts/qa/simulate-deploy.mjs dist', { cwd: ROOT }).toString())
  const old = await fetch(entry); const ct = old.headers.get('content-type') ?? ''
  if (old.status === 200 && /javascript/.test(ct)) throw new Error(`old entry chunk still served (${old.status} ${ct})`) // 404 (nginx) or SPA-fallback HTML (vite preview) both mean "gone"
  const n0 = S.navs
  await page.click('[data-testid="nav-suppliers"]'); await page.waitForSelector('[data-testid="view-suppliers"]', { timeout: 15000 }); await sleep(800)
  if (S.navs !== n0) throw new Error('page reloaded although the chunk was precached · trace: ' + S.trace.slice(-8).join(' | '))
  const stale = await page.locator('[data-testid="tab-stale"], [data-testid="tab-error"]').count()
  if (stale) throw new Error('error card shown')
  return `deploy ${dep.buildId} (${dep.renamed} files re-hashed) · old entry → 404 · Suppliers opened from precache · navs unchanged`
})
await check('D3b', 'Asset cache evicted → stale chunk → exactly one automatic reload, then healthy on the new build', async () => {
  await page.evaluate(async () => { for (const k of await caches.keys()) if (k.endsWith('-assets')) await caches.delete(k) })
  const n0 = S.navs; const r0 = S.reloads.length
  await page.click('[data-testid="nav-finance"]')
  const t0 = Date.now(); while (S.navs === n0 && Date.now() - t0 < 15000) await sleep(200)
  if (S.navs === n0) { const card = await page.locator('[data-testid="tab-stale"]').count(); const info = await swInfo(page); throw new Error('no reload within 15 s' + (card ? ' (stale card shown instead)' : '') + ` · page build ${info.build} served ${builtId()} · trace: ` + S.trace.slice(-8).join(' | ')) }
  await page.waitForSelector('[data-testid="login"], [data-testid="workspace"]', { timeout: 20000 })
  await sleep(6000)
  const info = await swInfo(page)
  const extraNavs = S.navs - n0
  if (extraNavs > 2) throw new Error('reload loop: ' + extraNavs + ' navigations')
  if (info.build !== builtId()) throw new Error(`page build ${info.build} ≠ served ${builtId()}`)
  const late = await waitStable(page, 5000, S)
  if (late.navs) throw new Error('still navigating after recovery: ' + late.navs)
  return `reloads=${S.reloads.length - r0} navs=${extraNavs} · build ${info.build} · caches ${info.keys.length} (${info.keys.every((k) => k.includes(info.build)) ? 'all new' : 'MIXED'}) · ${info.assets} assets`
})
const page2 = await ctx.newPage(); page2.setDefaultTimeout(20000)
const S2 = wire(page2)
await check('D4', 'Opening the app after ANOTHER deploy: at most one silent refresh, old caches dropped, no errors', async () => {
  const dep = JSON.parse(execSync('node scripts/qa/simulate-deploy.mjs dist', { cwd: ROOT }).toString())
  await page2.goto(BASE + '/', { waitUntil: 'load' })
  await page2.waitForSelector('[data-testid="login"], [data-testid="workspace"]')
  await sleep(8000)
  const info = await swInfo(page2)
  if (info.build !== dep.buildId) throw new Error(`page build ${info.build} ≠ deployed ${dep.buildId}`)
  if (!info.keys.every((k) => k.includes(dep.buildId))) throw new Error('old caches survived: ' + info.keys.join(','))
  if (S2.navs > 2) throw new Error('too many navigations: ' + S2.navs)
  const late = await waitStable(page2, 5000, S2)
  if (late.navs) throw new Error('still navigating: ' + late.navs)
  if (S2.errors.length) throw new Error('errors: ' + S2.errors.join(' | '))
  return `navs=${S2.navs} (1 load + ${S2.navs - 1} refresh) · build ${info.build} · ${info.assets} assets · caches ${info.keys.length}`
})
await check('D5', 'Real build restored atomically: preview answers 200 for every request during the swap', async () => {
  const child = spawn('npm', ['run', 'build'], { cwd: ROOT, stdio: 'ignore' })
  const codes = []
  const done = new Promise((r) => child.on('exit', r))
  let finished = false; done.then(() => { finished = true })
  while (!finished) { codes.push((await fetch(BASE + '/').catch(() => ({ status: 0 }))).status); await sleep(40) }
  const bad = codes.filter((c) => c !== 200).length
  if (bad) throw new Error(`${bad}/${codes.length} requests failed during build`)
  const id = builtId(); if (!id) throw new Error('dist not stamped')
  await page2.goto(BASE + '/', { waitUntil: 'load' }); await page2.waitForSelector('[data-testid="login"], [data-testid="workspace"]'); await sleep(6000)
  const info = await swInfo(page2)
  if (info.build !== id) throw new Error(`page build ${info.build} ≠ ${id}`)
  return `${codes.length} requests, all 200 · now on build ${id} · caches ${info.keys.every((k) => k.includes(id)) ? 'clean' : 'MIXED'}`
})

await browser.close()
fs.mkdirSync(`${ROOT}/docs/qa`, { recursive: true })
fs.writeFileSync(`${ROOT}/docs/qa/deploy.json`, JSON.stringify({ at: new Date().toISOString(), results }, null, 2))
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
