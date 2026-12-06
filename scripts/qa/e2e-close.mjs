// RAW-17 · close affordances audit: every overlay must close with Esc, with its X button and with a click on the empty (backdrop)
// area — modals, windowed modals, drawers, bottom sheets, confirm dialogs, selects, menus, palette, lightbox, notifications.
// Modes: default desktop preview · PHONE=1 (Pixel 5 touch) · BASE=file:///…/demo/index.html (static demo). Results → docs/qa/close.json
import { chromium, devices } from 'playwright'
import fs from 'node:fs'
const BASE = process.env.BASE ?? 'http://localhost:4174'
const H = BASE.startsWith('file:') ? '#/' : '/#/'
const PHONE = process.env.PHONE === '1'
const MODE = PHONE ? 'phone' : BASE.startsWith('file:') ? 'demo' : 'desktop'
const ROOT = '/home/user/workspace/Hbc-ERP-ENT-V3.3.5-Gemini'
const results = []
const check = async (id, name, fn) => { const t0 = Date.now(); try { const detail = await fn(); results.push({ id, name, ok: true, ms: Date.now() - t0, detail: detail ?? '' }); console.log('✓', id, name, detail ?? '') } catch (e) { results.push({ id, name, ok: false, ms: Date.now() - t0, detail: String(e?.message ?? e).slice(0, 300) }); console.log('✗', id, name, String(e?.message ?? e).slice(0, 300)); for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(120) } } }
const browser = await chromium.launch()
const ctx = await browser.newContext(PHONE ? { ...devices['Pixel 5'] } : { viewport: { width: 1366, height: 850 } })
const page = await ctx.newPage(); page.setDefaultTimeout(15000)
const errors = []; page.on('pageerror', (e) => errors.push(String(e)))
await page.goto(BASE + H + 'dashboard', { waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="login"]', { timeout: 20000 }); await page.click('[data-testid="login-user-owner"]'); for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in'); await page.waitForSelector(PHONE ? '[data-testid="mobile-nav"]' : '[data-testid="workspace"]', { timeout: 20000 })

const gone = async (sel, ms = 3000) => { const t0 = Date.now(); await page.waitForSelector(sel, { state: 'detached', timeout: ms }); return Date.now() - t0 }
const settle = () => page.waitForTimeout(350)
const xOf = (sel) => page.locator(`${sel} button[aria-label^="Close"]`).first()
const clickX = async (sel) => { const b = xOf(sel); await b.hover(); await page.waitForTimeout(450); await b.click() }
const outside = async (sel) => { const bd = page.locator(`${sel} [data-testid$="-backdrop"], [data-testid$="-backdrop"]`).first(); if (await bd.count()) { const box = await bd.boundingBox(); if (PHONE) await page.touchscreen.tap(box.x + 8, box.y + 56); else await page.mouse.click(box.x + 8, box.y + 56); return } if (PHONE) await page.touchscreen.tap(12, 60); else await page.mouse.click(12, 60) }
/** Opens an overlay three times and closes it with Esc, X and the backdrop in turn. */
const trio = async (id, name, open, sel, opts = {}) => {
  await check(id, name, async () => {
    const r = []
    await open(); await settle(); await page.keyboard.press('Escape'); r.push(`esc ${await gone(sel)}ms`)
    if (opts.x !== false) { await open(); await settle(); if (!(await xOf(sel).count())) throw new Error('no X button'); await clickX(sel); r.push(`x ${await gone(sel)}ms`) }
    if (opts.backdrop !== false) { await open(); await settle(); await outside(sel); r.push(`backdrop ${await gone(sel)}ms`) }
    return r.join(' · ')
  })
}
const DIALOG = '[role=dialog]:not([data-testid="idle-lock"])'
const MODAL = '[role=dialog]:has([data-mode])'
const openItem = async () => { await page.goto(BASE + H + 'dashboard'); await page.waitForTimeout(200); await page.goto(BASE + H + 'products?sku=FL00000'); await page.waitForSelector('[data-drawer-panel]', { timeout: 20000 }) }

await trio('C1', 'Item 360° drawer: Esc · X · backdrop', openItem, '[data-drawer-panel]')
await trio('C2', 'Customer form drawer (untouched, no dirty guard): Esc · X · backdrop', async () => { await page.goto(BASE + H + 'customers'); await page.waitForSelector('[data-testid="new-customer"]', { timeout: 20000 }); await page.click('[data-testid="new-customer"]'); await page.waitForSelector('[data-testid="cf-name"]') }, '[data-drawer-panel]')
await check('C3', 'Dirty form: Esc / X / backdrop open the discard guard instead of losing work; Discard closes', async () => {
  await page.goto(BASE + H + 'customers'); await page.waitForSelector('[data-testid="new-customer"]'); await page.click('[data-testid="new-customer"]'); await page.waitForSelector('[data-testid="cf-name"]'); await page.fill('[data-testid="cf-name"]', 'Guard Test'); await settle()
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); const still = await page.locator('[data-testid="cf-name"]').count(); const guard = page.locator('[data-drawer-panel] button', { hasText: /Discard/i }).first(); const g = await guard.count()
  if (!still || !g) throw new Error(`form still open=${still} guard=${g}`)
  await guard.click(); const ms = await gone('[data-drawer-panel]')
  return `guard shown · discard → closed in ${ms}ms`
})
await trio('C4', 'AI assistant modal: Esc · X · backdrop', async () => { await page.goto(BASE + H + 'dashboard'); await page.waitForSelector('[data-testid="ai-dashboard"]', { timeout: 20000 }); await page.click('[data-testid="ai-dashboard"]'); await page.waitForSelector('[data-testid="ai-assist"]') }, '[data-testid="ai-assist"]')
await trio('C5', 'Windowed modal (KPI quick view): Esc · X · backdrop', async () => { await page.goto(BASE + H + 'dashboard'); await page.waitForSelector('[data-testid="kpi-sales"]', { timeout: 20000 }); await page.locator('[data-testid="kpi-sales"]').hover(); await page.locator('[data-testid="kpi-sales-quick"]').click({ force: true }); await page.waitForSelector(MODAL) }, MODAL, { x: !PHONE })
await trio('C6', 'Windowed modal (How it works guide): Esc · X · backdrop', async () => { await page.goto(BASE + H + 'products'); await page.waitForSelector('[data-testid="products"]', { timeout: 20000 }); await page.locator('button', { hasText: /How it works/ }).first().click(); await page.waitForSelector(MODAL) }, MODAL)
await check('C7', 'Confirm dialog: Esc · backdrop · Cancel', async () => {
  await page.goto(BASE + H + 'power'); await page.waitForSelector('[data-testid="power-panel"]', { timeout: 20000 }); const btn = page.locator('button', { hasText: /Reset to hybrid defaults/ }).first()
  await btn.click(); await page.waitForSelector('[data-testid="confirm-dialog"]'); await settle(); await page.keyboard.press('Escape'); const a = await gone('[data-testid="confirm-dialog"]')
  await btn.click(); await page.waitForSelector('[data-testid="confirm-dialog"]'); await settle(); if (PHONE) await page.touchscreen.tap(12, 60); else await page.mouse.click(12, 60); const b = await gone('[data-testid="confirm-dialog"]')
  await btn.click(); await page.waitForSelector('[data-testid="confirm-dialog"]'); await page.click('[data-testid="confirm-cancel"]'); const c = await gone('[data-testid="confirm-dialog"]')
  return `esc ${a}ms · backdrop ${b}ms · cancel ${c}ms`
})
await check('C8', 'Custom select listbox: Esc · click outside', async () => {
  await page.goto(BASE + H + 'power'); await page.waitForSelector('[data-testid="power-panel"]'); await page.click('[data-testid="pp-pos"]'); const t = page.locator('[data-testid="pos-default-sort"]'); await t.scrollIntoViewIfNeeded(); const openSel = async () => { if (PHONE) await t.click(); else { await t.focus(); await t.press('ArrowDown') } await page.waitForSelector('[role=listbox]') }
  await openSel(); await settle(); await page.keyboard.press('Escape'); const a = await gone('[role=listbox]')
  await openSel(); await settle(); if (PHONE) await page.touchscreen.tap(12, 60); else await page.mouse.click(700, 100); const b = await gone('[role=listbox]')
  return `esc ${a}ms · outside ${b}ms`
})
if (!PHONE) {
  await check('C9', 'Context menu: Esc · click outside (after the 80 ms open guard)', async () => {
    await page.goto(BASE + H + 'products'); await page.waitForSelector('[data-testid="products"] tbody tr', { timeout: 20000 }); const row = page.locator('[data-testid="products"] tbody tr').nth(2)
    await row.click({ button: 'right' }); await page.waitForSelector('[data-testid="context-menu"]'); await settle(); await page.keyboard.press('Escape'); const a = await gone('[data-testid="context-menu"]')
    await row.click({ button: 'right' }); await page.waitForSelector('[data-testid="context-menu"]'); await settle(); await page.mouse.click(900, 140); const b = await gone('[data-testid="context-menu"]')
    return `esc ${a}ms · outside ${b}ms`
  })
  await check('C10', 'Command palette: Esc · click outside', async () => {
    await page.goto(BASE + H + 'dashboard'); await page.waitForTimeout(300); await page.keyboard.press('Control+k'); await page.waitForSelector('[data-testid="palette-input"]'); await settle(); await page.keyboard.press('Escape'); const a = await gone('[data-testid="palette-input"]')
    await page.keyboard.press('Control+k'); await page.waitForSelector('[data-testid="palette-input"]'); await settle(); await page.mouse.click(30, 700); const b = await gone('[data-testid="palette-input"]')
    return `esc ${a}ms · outside ${b}ms`
  })
  await check('C11', 'Notification centre (controlled popover): Esc · click outside · bell toggles', async () => {
    await page.goto(BASE + H + 'dashboard'); await page.waitForSelector('[data-testid="bell"]'); await page.click('[data-testid="bell"]'); await page.waitForSelector('[data-testid="notification-center"]'); await settle(); await page.keyboard.press('Escape'); const a = await gone('[data-testid="notification-center"]')
    await page.click('[data-testid="bell"]'); await page.waitForSelector('[data-testid="notification-center"]'); await settle(); await page.mouse.click(300, 300); const b = await gone('[data-testid="notification-center"]')
    await page.click('[data-testid="bell"]'); await page.waitForSelector('[data-testid="notification-center"]'); await settle(); await page.click('[data-testid="bell"]'); const c = await gone('[data-testid="notification-center"]')
    return `esc ${a}ms · outside ${b}ms · bell again ${c}ms`
  })
  await check('C12', 'Image lightbox: Esc · X', async () => {
    await openItem(); const img = page.locator('[data-drawer-panel] img').first(); await img.click(); await page.waitForSelector('[data-testid="lightbox"]'); await settle(); await page.keyboard.press('Escape'); const a = await gone('[data-testid="lightbox"]')
    await img.click(); await page.waitForSelector('[data-testid="lightbox"]'); await settle(); await page.locator('[data-testid="lightbox"] button[aria-label^="Close"]').first().click(); const b = await gone('[data-testid="lightbox"]')
    await page.keyboard.press('Escape'); await gone('[data-drawer-panel]')
    return `esc ${a}ms · x ${b}ms`
  })
}
await check('C13', 'Payment modal: Esc · X · backdrop (shop opened first)', async () => {
  await page.goto(BASE + H + 'pos'); await page.waitForSelector('[data-testid="pos-search"], [data-testid="gate-open-btn"]', { timeout: 20000 })
  if (await page.locator('[data-testid="gate-open-btn"]').count()) { await page.click('[data-testid="gate-open-btn"]'); await page.waitForSelector('[data-testid="shift-module"]'); await page.fill('[data-testid="denom-1000"]', '5'); await page.click('[data-testid="open-shift-btn"]'); await page.waitForTimeout(800); await page.goto(BASE + H + 'pos'); await page.waitForSelector('[data-testid="pos-search"]') }
  await page.fill('[data-testid="pos-search"]', 'wax'); await page.waitForSelector('[data-testid="pos-product"]'); for (let i = 0; i < 8 && (await page.locator('[data-testid="cart-line"]').count()) < 1; i++) { await page.locator('[data-testid="pos-product"]').nth(i).click(); await page.waitForTimeout(300) }
  const charge = async () => { if (PHONE && !(await page.locator('[data-testid="pos-cart-sheet"]').count())) { await page.click('[data-testid="mobile-cart-btn"]'); await page.waitForTimeout(300) } await page.click('[data-testid="charge-btn"]'); await page.waitForSelector('[data-testid="pay-complete"]'); await settle() }
  await charge(); await page.keyboard.press('Escape'); const a = await gone('[data-testid="pay-complete"]')
  await charge(); await clickX(MODAL); const b = await gone('[data-testid="pay-complete"]')
  await charge(); await outside(MODAL); const c = await gone('[data-testid="pay-complete"]')
  if (PHONE) { await page.keyboard.press('Escape'); await gone('[data-testid="pos-cart-sheet"]').catch(() => undefined) }
  return `esc ${a}ms · x ${b}ms · backdrop ${c}ms`
})
await trio('C14', 'POS price-check window: Esc · X · backdrop', async () => { await page.goto(BASE + H + 'pos'); await page.waitForSelector('[data-testid="pos-search"]'); await page.fill('[data-testid="pos-search"]', 'wax'); await page.waitForSelector('[data-testid="pos-product"]'); if ((await page.getAttribute('[data-testid="pos"]', 'data-price-check')) !== 'true') await page.click('[data-testid="price-check-toggle"]'); await page.locator('[data-testid="pos-product"]').first().click(); await page.waitForSelector(MODAL) }, MODAL)
if (PHONE) {
  await check('C15', 'Phone: navigation drawer Esc · backdrop tap · X; POS cart sheet closes on backdrop tap', async () => {
    await page.goto(BASE + H + 'dashboard'); await page.waitForSelector('[data-testid="mobile-menu"]'); await page.click('[data-testid="mobile-menu"]'); await page.waitForSelector('[data-testid="mobile-drawer"]'); await settle(); await page.keyboard.press('Escape'); const a = await gone('[data-testid="mobile-drawer"]')
    await page.click('[data-testid="mobile-menu"]'); await page.waitForSelector('[data-testid="mobile-drawer"]'); await settle(); await page.touchscreen.tap(370, 500); const b = await gone('[data-testid="mobile-drawer"]')
    await page.click('[data-testid="mobile-menu"]'); await page.waitForSelector('[data-testid="mobile-drawer"]'); await settle(); await page.locator('[data-testid="mobile-drawer"] button[aria-label^="Close"]').first().click(); const c = await gone('[data-testid="mobile-drawer"]')
    await page.goto(BASE + H + 'pos'); await page.waitForSelector('[data-testid="mobile-cart-btn"]'); await page.click('[data-testid="mobile-cart-btn"]'); await page.waitForSelector('[data-testid="pos-cart-sheet"]'); await settle(); await page.touchscreen.tap(195, 40); const d = await gone('[data-testid="pos-cart-sheet"]')
    await page.click('[data-testid="mobile-cart-btn"]'); await page.waitForSelector('[data-testid="pos-cart-sheet"]'); await settle(); await page.keyboard.press('Escape'); const e = await gone('[data-testid="pos-cart-sheet"]')
    return `drawer esc ${a}ms · tap ${b}ms · x ${c}ms · cart sheet tap ${d}ms · cart sheet esc ${e}ms`
  })
}
await check('C16', 'Slow motion (speed 20 %, drawer 2000 ms) never makes closing slower than the configured maximum; invalid timing input falls back safely', async () => {
  if (PHONE) return 'desktop-only check'
  await page.goto(BASE + H + 'design'); await page.waitForSelector('[data-testid="theme-studio"]'); await page.locator('[data-testid="theme-studio"] [role=tab]', { hasText: 'Motion' }).first().click(); await page.waitForTimeout(300)
  const speed = page.locator('[data-testid="theme-studio"] span.text-sm', { hasText: /^Speed/ }).first().locator('xpath=../..').locator('input[type=range]').first()
  const setRange = async (v) => { await speed.evaluate((el, val) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(val)); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })) }, v); await page.waitForTimeout(250) }
  await setRange(20); const tin = page.locator('[data-testid="timing-drawer"] input').first(); await tin.click({ clickCount: 3 }); await tin.fill('2000'); await tin.press('Enter'); await tin.press('Tab'); await page.waitForTimeout(300)
  const slow = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--hbc-dur-drawer').trim())
  await page.goto(BASE + H + 'customers'); await page.waitForSelector('[data-testid="new-customer"]'); await page.click('[data-testid="new-customer"]'); await page.waitForSelector('[data-testid="cf-name"]'); await settle(); await page.keyboard.press('Escape'); const ms = await gone('[data-drawer-panel]', 5000)
  await page.goto(BASE + H + 'design'); await page.waitForSelector('[data-testid="theme-studio"]'); await page.locator('[data-testid="theme-studio"] [role=tab]', { hasText: 'Motion' }).first().click(); await page.waitForTimeout(300)
  const tin2 = page.locator('[data-testid="timing-drawer"] input').first(); await tin2.click({ clickCount: 3 }); await tin2.press('Backspace'); await tin2.type('-'); await tin2.press('Tab'); await page.waitForTimeout(300)
  const nan = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--hbc-dur-drawer').trim())
  await page.locator('[data-testid="motion-timings"]').locator('..').locator('button', { hasText: /Reset timings/i }).first().click(); await setRange(100)
  if (slow !== '2000ms') throw new Error(`20 % × 2000 ms → ${slow} (expected the 2000 ms ceiling)`)
  if (ms > 2600) throw new Error(`drawer took ${ms} ms to close`)
  if (!/^\d+ms$/.test(nan)) throw new Error(`invalid input produced ${nan}`)
  return `ceiling ${slow} · drawer closed in ${ms}ms · invalid input → ${nan}`
})
await check('C17', 'Motion studio demo overlays can be dismissed and replayed', async () => {
  if (PHONE) return 'desktop-only check'
  await page.goto(BASE + H + 'design'); await page.waitForSelector('[data-testid="theme-studio"]'); await page.locator('[data-testid="theme-studio"] [role=tab]', { hasText: 'Motion' }).first().click(); await page.waitForSelector('[data-testid="demo-modal"]')
  await page.click('[data-testid="demo-modal"]'); const a = await gone('[data-testid="demo-modal"]'); await page.click('[data-testid="demo-drawer"]'); const b = await gone('[data-testid="demo-drawer"]')
  await page.click('[data-testid="motion-replay"]'); await page.waitForSelector('[data-testid="demo-modal"]'); await page.waitForSelector('[data-testid="demo-drawer"]')
  return `demo modal closed ${a}ms · demo drawer closed ${b}ms · replay restored both`
})
await check('C18', 'A stray transparent layer over the backdrop cannot defeat empty-space closing (the dismiss layer closes the top drawer)', async () => {
  if (PHONE) return 'desktop-only check'
  await openItem(); await settle()
  await page.evaluate(() => { const d = document.createElement('div'); d.id = 'qa-cover'; d.style.cssText = 'position:fixed;inset:0;z-index:60;background:transparent'; document.body.appendChild(d) })
  const under = await page.evaluate(() => document.elementFromPoint(40, 500)?.id)
  await page.mouse.click(40, 500); const ms = await gone('[data-drawer-panel]').catch(() => -1)
  await page.evaluate(() => document.getElementById('qa-cover')?.remove())
  if (under !== 'qa-cover') throw new Error('cover was not on top: ' + under)
  if (ms < 0) throw new Error('drawer stayed open behind the cover')
  return `click landed on the cover · drawer still closed in ${ms}ms`
})
await check('C19', 'Phone: a drawer leaves a tappable strip (tap closes) and swipes shut toward its edge', async () => {
  if (!PHONE) return 'phone-only check'
  await openItem(); await settle(); const box = await page.locator('[data-drawer-panel]').boundingBox(); const vw = await page.evaluate(() => innerWidth)
  if (!(box.x >= 24)) throw new Error(`no strip: panel starts at x=${box.x} of ${vw}`)
  await page.touchscreen.tap(8, 400); const a = await gone('[data-drawer-panel]')
  await openItem(); await settle(); const hb = await page.locator('[data-drawer-panel] [data-swipe-close]').first().boundingBox()
  await page.mouse.move(hb.x + 30, hb.y + hb.height / 2); await page.mouse.down(); await page.mouse.move(hb.x + 90, hb.y + hb.height / 2, { steps: 4 }); await page.mouse.move(hb.x + 150, hb.y + hb.height / 2 + 4, { steps: 4 }); await page.mouse.up(); const b = await gone('[data-drawer-panel]')
  return `strip ${Math.round(box.x)}px · tap ${a}ms · swipe ${b}ms`
})
await check('Z0', 'Dismiss registry is empty once everything is closed (no leaked outside-click registrations)', async () => { for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(100) } await page.waitForTimeout(300); const n = await page.evaluate(() => document.documentElement.dataset.dismiss); if (n !== '0') throw new Error(`registry count ${n}`); return 'count 0' })
await check('Z1', 'No uncaught page errors during the close audit', async () => { if (errors.length) throw new Error(errors.slice(0, 3).join(' | ')); return 'clean' })
await browser.close()
const summary = { ts: new Date().toISOString(), base: BASE, mode: MODE, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results }
fs.mkdirSync(`${ROOT}/docs/qa`, { recursive: true }); fs.writeFileSync(`${ROOT}/docs/qa/close-${MODE}.json`, JSON.stringify(summary, null, 2))
console.log(`${summary.passed} passed · ${summary.failed} failed (${MODE})`)
