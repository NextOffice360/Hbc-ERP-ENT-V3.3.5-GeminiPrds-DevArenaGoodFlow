// RAW-18 soak: does "click on the empty area closes it" keep working over time? Cycles through block menus, the notification centre,
// the user menu, the windowed KPI quick view, the products context menu, the AI modal and a row menu, interleaved with drawers,
// navigation, live agent ticks and an idle pause; asserts every outside click still closes and the dismiss registry is empty at
// the end. `CYCLES` (default 42) and `IDLE_S` (default 65) are tunable. Results → docs/qa/soak-close.json
import { chromium } from 'playwright'
import fs from 'node:fs'
const BASE = process.env.BASE ?? 'http://localhost:4174'
const CYCLES = Number(process.env.CYCLES ?? 42)
const IDLE_S = Number(process.env.IDLE_S ?? 65)
const ROOT = '/home/user/workspace/Hbc-ERP-ENT-V3.3.5-Gemini'
const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 1366, height: 850 } }); const page = await ctx.newPage(); page.setDefaultTimeout(10000)
const errors = []; page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)))
await page.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="login"]', { timeout: 20000 }); await page.click('[data-testid="login-user-owner"]'); for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in'); await page.waitForSelector('[data-testid="workspace"]', { timeout: 20000 })
const t0 = Date.now(); const el = () => ((Date.now() - t0) / 1000).toFixed(0) + 's'
const gone = async (sel, ms = 2500) => { const s = Date.now(); try { await page.waitForSelector(sel, { state: 'detached', timeout: ms }); return Date.now() - s } catch { return -1 } }
const under = (x, y) => page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); const c = []; let n = e; for (let i = 0; i < 4 && n; i++) { c.push(`${n.tagName}.${(n.className || '').toString().slice(0, 26)}${n.getAttribute('data-testid') ? '#' + n.getAttribute('data-testid') : ''}`); n = n.parentElement } return c.join(' < ') }, [x, y])
const fails = []; const stats = {}
const dash = async () => { if (!page.url().includes('#/dashboard')) { await page.goto(BASE + '/#/dashboard'); await page.waitForSelector('[data-testid="bell"]', { timeout: 20000 }); await page.waitForTimeout(300) } }
const prods = async () => { if (!page.url().includes('#/products')) { await page.goto(BASE + '/#/products'); await page.waitForSelector('[data-testid="products"] tbody tr', { timeout: 20000 }); await page.waitForTimeout(300) } }
const kinds = [
  ['block-menu', async () => { await dash(); const k = page.locator('main button[aria-label="More actions"]').first(); await k.scrollIntoViewIfNeeded(); await k.click() }, '[role=menu]', [500, 700]],
  ['notification-centre', async () => { await dash(); await page.click('[data-testid="bell"]') }, '[data-testid="notification-center"]', [300, 400]],
  ['user-menu', async () => { await dash(); await page.click('[data-testid="user-menu"]') }, '[role=menu]', [300, 400]],
  ['kpi-window', async () => { await dash(); await page.locator('[data-testid="kpi-sales"]').hover(); await page.locator('[data-testid="kpi-sales-quick"]').click({ force: true }) }, '[role=dialog]:has([data-mode])', [20, 500]],
  ['context-menu', async () => { await prods(); await page.locator('[data-testid="products"] tbody tr').nth(2).click({ button: 'right' }) }, '[data-testid="context-menu"]', [900, 140]],
  ['ai-modal', async () => { await dash(); await page.click('[data-testid="ai-dashboard"]') }, '[data-testid="ai-assist"]', [20, 500]],
  ['table-options', async () => { await prods(); await page.locator('[data-testid="products"] button[aria-label="Table options"]').first().click() }, '[role=menu]', [700, 700]],
]
/* left-centre of the breadcrumb strip: outside end-anchored panels and row-anchored menus */
const emptySpot = async (fallback) => { const bc = page.locator('[data-testid="breadcrumbs"], nav[aria-label="Breadcrumb"]').first(); const b = await bc.boundingBox().catch(() => null); if (b) return [b.x + b.width * 0.35, b.y + b.height / 2]; const h = page.locator('main h1').first(); const hb = await h.boundingBox().catch(() => null); return hb ? [hb.x + hb.width / 2, hb.y + hb.height / 2] : fallback }
const run = async (name, open, sel, click) => {
  try {
    await open(); await page.waitForTimeout(400)
    if (!(await page.locator(sel).count())) { fails.push(`${el()} ${name}: did not open`); return }
    const pt = await emptySpot(click); click = pt
    await page.mouse.click(click[0], click[1]); const ms = await gone(sel)
    stats[name] = stats[name] ?? { ok: 0, fail: 0, max: 0 }
    if (ms < 0) { stats[name].fail++; fails.push(`${el()} ${name}: STILL OPEN after a click at ${click} on ${await under(click[0], click[1])}`); for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(100) } } else { stats[name].ok++; stats[name].max = Math.max(stats[name].max, ms) }
  } catch (e) { fails.push(`${el()} ${name}: ERR ${String(e.message).split('\n')[0].slice(0, 110)}`); for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(100) } }
}
for (let i = 0; i < CYCLES; i++) {
  const [name, open, sel, click] = kinds[i % kinds.length]
  await run(name, open, sel, click)
  if (i % 10 === 9) { await page.goto(BASE + '/#/customers'); await page.waitForSelector('[data-testid="new-customer"]'); await page.click('[data-testid="new-customer"]'); await page.waitForSelector('[data-testid="cf-name"]'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await gone('[data-drawer-panel]') }
  if (i % 14 === 13) console.log(`… ${el()} cycle ${i + 1}/${CYCLES}`, JSON.stringify(stats))
}
console.log(`idle ${IDLE_S} s (agent ticks, clock, live queries keep running)…`); await dash(); await page.waitForTimeout(IDLE_S * 1000)
for (const [name, open, sel, click] of kinds) await run(name + '@after-idle', open, sel, click)
for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(100) }
await page.waitForTimeout(400); const registry = await page.evaluate(() => document.documentElement.dataset.dismiss)
if (registry !== '0') fails.push(`dismiss registry not empty at the end: ${registry}`)
const total = Object.values(stats).reduce((n, s) => n + s.ok + s.fail, 0)
const summary = { ts: new Date().toISOString(), base: BASE, cycles: CYCLES, idleSeconds: IDLE_S, durationS: Number(el().slice(0, -1)), checks: total, failed: fails.length, stats, fails, errors: errors.slice(0, 5), registryAtEnd: registry }
fs.mkdirSync(`${ROOT}/docs/qa`, { recursive: true }); fs.writeFileSync(`${ROOT}/docs/qa/soak-close.json`, JSON.stringify(summary, null, 2))
console.log('STATS', JSON.stringify(stats)); fails.forEach((f) => console.log(' ✗', f)); console.log(`${total - fails.length} ok · ${fails.length} failed · registry ${registry} · ${el()}`)
await browser.close()
process.exit(fails.length ? 1 : 0)
