// Static demo proof: open demo/index.html from DISK (file://), no server — sign in, browse, open the shop, sell, reload, data persists,
// and no request ever leaves the file system. Results → docs/qa/static-demo.json
import { chromium } from 'playwright'
import fs from 'node:fs'
const ROOT = '/home/user/workspace/Hbc-ERP-ENT-V3.3.5-Gemini'
const URL = process.env.DEMO_URL ?? `file://${ROOT}/demo/index.html`
const results = []
const check = async (id, name, fn) => { const t0 = Date.now(); try { const detail = await fn(); results.push({ id, name, ok: true, ms: Date.now() - t0, detail: detail ?? '' }); console.log('✓', id, name, detail ?? '') } catch (e) { results.push({ id, name, ok: false, ms: Date.now() - t0, detail: String(e?.message ?? e).slice(0, 300) }); console.log('✗', id, name, String(e?.message ?? e).slice(0, 300)) } }
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1366, height: 850 } })
const page = await ctx.newPage(); page.setDefaultTimeout(20000)
const errors = []; const external = []
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
page.on('request', (r) => { const u = r.url(); if (!/^(file:|data:|blob:|about:)/.test(u)) external.push(u) })
page.on('requestfailed', (r) => { if (r.url().startsWith('file:')) errors.push('file request failed: ' + r.url().slice(-60)) })

await check('D1', 'Opens from disk: login screen with staff cards (seed embedded, no fetch)', async () => {
  await page.goto(URL, { waitUntil: 'load' })
  await page.waitForSelector('[data-testid="login"]', { timeout: 60000 })
  const n = await page.locator('[data-testid^="login-user-"]').count()
  if (n < 2) throw new Error('staff cards: ' + n)
  return `${n} staff cards · url ${page.url().slice(0, 30)}…`
})
await check('D2', 'Owner PIN login → dashboard renders with live numbers', async () => {
  await page.click('[data-testid="login-user-owner"]'); for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in')
  await page.waitForSelector('[data-testid="workspace"]'); await page.waitForSelector('[data-testid="dashboard"]', { timeout: 30000 }); await page.waitForTimeout(800)
  const txt = await page.locator('[data-testid="dashboard"]').innerText()
  if (!/Rs/.test(txt)) throw new Error('no currency figures on the dashboard')
  return 'dashboard mounted'
})
await check('D3', 'Hash navigation works on file:// (replaceState fallback): Products shows the seeded catalogue', async () => {
  await page.click('[data-testid="nav-products"]'); await page.waitForSelector('[data-testid="products"] table', { timeout: 30000 }); await page.waitForTimeout(800)
  const foot = await page.locator('[data-testid="dat-products"] >> text=/\\d[\\d,]* of \\d[\\d,]* items/').first().innerText()
  if (!/\d{3}/.test(foot)) throw new Error('catalogue footer: ' + foot)
  return foot
})
await check('D4', 'Open the shop (number inputs, shift) → POS sale with cash payment completes', async () => {
  await page.click('[data-testid="nav-shift"]'); await page.waitForSelector('[data-testid="shift-module"]')
  await page.fill('[data-testid="denom-1000"]', '5'); await page.fill('[data-testid="denom-500"]', '4'); await page.click('[data-testid="open-shift-btn"]')
  await page.waitForFunction(() => /Open/i.test(document.querySelector('[data-testid="gate-pill"]')?.textContent ?? ''), null, { timeout: 15000 })
  await page.click('[data-testid="nav-pos"]'); await page.waitForSelector('[data-testid="pos-search"]')
  await page.fill('[data-testid="pos-search"]', 'wax'); await page.waitForSelector('[data-testid="pos-product"]')
  for (let i = 0; i < 6 && (await page.locator('[data-testid="cart-line"]').count()) < 1; i++) { await page.locator('[data-testid="pos-product"]').nth(i).click(); await page.waitForTimeout(300) }
  await page.waitForFunction(() => !/Rs 0\b/.test(document.querySelector('[data-testid="cart-total"]')?.textContent ?? 'Rs 0'), null, { timeout: 10000 })
  const total = await page.locator('[data-testid="cart-total"]').innerText()
  await page.click('[data-testid="charge-btn"]'); await page.waitForSelector('[data-testid="pay-complete"]'); await page.fill('[data-testid="tendered"]', '50000'); await page.click('[data-testid="pay-complete"]')
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="cart-line"]').length === 0, null, { timeout: 15000 })
  return 'sold ' + total
})
await check('D5', 'Reload from disk: data persisted in IndexedDB (sale in history), session restored or login shown', async () => {
  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('[data-testid="login"], [data-testid="workspace"]', { timeout: 60000 })
  if (await page.locator('[data-testid="login"]').count()) { await page.click('[data-testid="login-user-owner"]'); for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in'); await page.waitForSelector('[data-testid="workspace"]') }
  await page.click('[data-testid="nav-sales"]'); await page.waitForSelector('[data-testid="sales-history"]'); await page.waitForTimeout(600)
  const first = await page.locator('[data-testid="sales-history"] tbody tr').first().innerText()
  if (!/INV-|TMP-/.test(first)) throw new Error('no invoice row: ' + first.slice(0, 60))
  return 'latest ' + first.split('\n')[0].slice(0, 40)
})
await check('D6', 'Zero network: every request stayed on file:/data:/blob: and no console errors', async () => {
  if (external.length) throw new Error('external requests: ' + [...new Set(external)].slice(0, 5).join(', '))
  const distinct = [...new Set(errors)]
  if (distinct.length) throw new Error('errors: ' + distinct.slice(0, 4).join(' | '))
  return 'no external requests, no errors'
})
await browser.close()
fs.mkdirSync(`${ROOT}/docs/qa`, { recursive: true })
fs.writeFileSync(`${ROOT}/docs/qa/static-demo.json`, JSON.stringify({ at: new Date().toISOString(), url: URL, results, errors: [...new Set(errors)] }, null, 2))
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} passed · ${failed.length} failed`)
process.exit(failed.length ? 1 : 0)
