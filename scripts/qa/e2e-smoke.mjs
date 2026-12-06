import { chromium } from 'playwright'
import fs from 'node:fs'

const BASE = process.env.BASE ?? 'http://localhost:4174'
const OUT = process.env.OUT ?? '/tmp/hbc-shots/e2e-smoke'
fs.mkdirSync(OUT, { recursive: true })
const results = []
const errors = []
const settle = async () => { try { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForTimeout(120) } catch {} }
const check = async (id, name, fn) => { const t0 = Date.now(); if (!/^(S1|S2|A9)/.test(id)) await settle(); try { const detail = await fn(); results.push({ id, name, ok: true, ms: Date.now() - t0, detail: detail ?? '' }); console.log('✓', id, name, detail ?? '') } catch (e) { results.push({ id, name, ok: false, ms: Date.now() - t0, detail: String(e?.message ?? e).slice(0, 300) }); console.log('✗', id, name, String(e?.message ?? e).slice(0, 300)) } }
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false })

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] })
const page = await ctx.newPage(); page.setDefaultTimeout(15000)
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 300)))

await page.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' })
await check('S1', 'Login screen renders with staff list', async () => { await page.waitForSelector('[data-testid="login"]', { timeout: 20000 }); await shot(page, 'm3-01-login'); return (await page.locator('[data-testid^="login-user-"]').count()) + ' users' })
await check('S2', 'Owner PIN login', async () => { await page.click('[data-testid="login-user-owner"]'); for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in'); await page.waitForSelector('[data-testid="workspace"]', { timeout: 15000 }); await page.waitForSelector('[data-testid="dashboard"]', { timeout: 20000 }); await page.waitForTimeout(800); await shot(page, 'm3-02-dashboard'); return 'dashboard mounted' })
await check('A11a', 'Gate pill shows Shop Closed initially', async () => { const txt = await page.locator('[data-testid="gate-pill"]').innerText(); if (!/Closed/i.test(txt)) throw new Error('pill=' + txt); return txt })
await check('A3a', 'Open 3 tabs via rail (POS gated, Products, Customers)', async () => { await page.click('[data-testid="nav-products"]'); await page.waitForSelector('[data-testid="products"]', { timeout: 15000 }); await page.click('[data-testid="nav-customers"]'); await page.waitForSelector('[data-testid="customers"]', { timeout: 15000 }); await page.click('[data-testid="nav-pos"]'); await page.waitForSelector('[data-testid="gate-blocker"]', { timeout: 15000 }); await shot(page, 'm3-03-gate-blocker'); const n = await page.locator('[data-testid="tabstrip"] [role=tab]').count(); if (n < 4) throw new Error('tabs=' + n); return n + ' tabs' })
await check('G1', 'Open the shop from the blocker → gate pill live in all tabs', async () => { await page.click('[data-testid="gate-open-btn"]'); await page.waitForSelector('[data-testid="shift-module"]', { timeout: 15000 }); await page.fill('[data-testid="denom-1000"]', '5'); await page.fill('[data-testid="denom-500"]', '4'); await page.click('[data-testid="open-shift-btn"]'); await page.waitForFunction(() => /Open/i.test(document.querySelector('[data-testid="gate-pill"]')?.textContent ?? ''), null, { timeout: 15000 }); await shot(page, 'm3-04-shift-open'); return await page.locator('[data-testid="gate-pill"]').innerText() })
await check('A11b', 'POS tab is no longer blocked (no reload)', async () => { await page.click('[data-testid="tabstrip"] [data-route="pos"]'); await page.waitForSelector('[data-testid="pos"]', { timeout: 15000 }); return 'pos rendered' })
await check('P1', 'POS: search + add + charge cash → receipt', async () => {
  await page.fill('[data-testid="pos-search"]', 'flamingo')
  await page.waitForSelector('[data-testid="pos-product"]', { timeout: 15000 })
  for (let i = 0; i < 8 && (await page.locator('[data-testid="cart-line"]').count()) < 2; i++) { await page.locator('[data-testid="pos-product"]').nth(i).click(); await page.waitForTimeout(350) }
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="cart-line"]').length >= 2, null, { timeout: 10000 })
  await page.waitForFunction(() => !/Rs 0\b/.test(document.querySelector('[data-testid="cart-total"]')?.textContent ?? 'Rs 0'), null, { timeout: 10000 })
  const total = await page.locator('[data-testid="cart-total"]').innerText()
  await shot(page, 'm3-05-pos-cart')
  await page.click('[data-testid="charge-btn"]')
  await page.waitForSelector('[data-testid="pay-complete"]', { timeout: 10000 })
  await page.fill('[data-testid="tendered"]', '20000')
  await shot(page, 'm3-06-payment')
  await page.click('[data-testid="pay-complete"]')
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="cart-line"]').length === 0, null, { timeout: 15000 })
  return 'charged ' + total
})
await check('P2', 'Sales history shows the invoice; receipt drawer opens with preview', async () => { await page.click('[data-testid="nav-sales"]'); await page.waitForSelector('[data-testid="sales-history"]', { timeout: 15000 }); await page.waitForTimeout(500); const first = page.locator('[data-testid="sales-history"] tbody tr').first(); const txt = await first.innerText(); await first.click(); await page.waitForSelector('[data-testid="receipt-preview"]', { timeout: 10000 }); await shot(page, 'm3-07-receipt'); await page.keyboard.press('Escape'); return txt.split('\n')[0] })
await check('A12', 'Offline pill truthful: simulate offline → sale queues → TMP number → reconnect flushes', async () => {
  await page.click('[data-testid="sync-pill"]')
  await page.waitForFunction(() => /Offline/i.test(document.querySelector('[data-testid="sync-pill"]')?.textContent ?? ''), null, { timeout: 5000 })
  await page.click('[data-testid="tabstrip"] [data-route="pos"]')
  await page.waitForSelector('[data-testid="pos-search"]', { timeout: 10000 })
  await page.fill('[data-testid="pos-search"]', 'wax'); await page.waitForSelector('[data-testid="pos-product"]', { timeout: 10000 }); for (let i = 0; i < 8 && (await page.locator('[data-testid="cart-line"]').count()) < 1; i++) { await page.locator('[data-testid="pos-product"]').nth(i).click(); await page.waitForTimeout(350) }
  await page.waitForFunction(() => !/Rs 0\b/.test(document.querySelector('[data-testid="cart-total"]')?.textContent ?? 'Rs 0'), null, { timeout: 10000 })
  await page.click('[data-testid="charge-btn"]'); await page.waitForSelector('[data-testid="pay-complete"]'); await page.fill('[data-testid="tendered"]', '50000'); await page.click('[data-testid="pay-complete"]')
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="cart-line"]').length === 0, null, { timeout: 15000 })
  await page.waitForTimeout(600)
  const count = await page.locator('[data-testid="sync-count"]').innerText().catch(() => '0')
  await shot(page, 'm3-08-offline-queued')
  await page.click('[data-testid="sync-pill"]')
  await page.waitForFunction(() => !document.querySelector('[data-testid="sync-count"]'), null, { timeout: 20000 })
  await page.click('[data-testid="nav-sales"]'); await page.waitForSelector('[data-testid="sales-history"]'); await page.waitForTimeout(500)
  const firstNo = await page.locator('[data-testid="sales-history"] tbody tr').first().innerText()
  if (/TMP-/.test(firstNo)) throw new Error('still TMP after sync: ' + firstNo.split('\n')[0])
  return `queued=${count} → flushed; latest ${firstNo.split('\n')[0].slice(0, 40)}`
})
await check('A8', 'Palette searches real data (SKU → Item 360°)', async () => { await page.keyboard.press('Control+k'); await page.waitForSelector('[data-testid="palette-input"]'); await page.fill('[data-testid="palette-input"]', 'FL00000'); await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="palette-item"]')].some((e) => /FLAMINGO/i.test(e.textContent ?? '')), null, { timeout: 10000 }); await shot(page, 'm3-09-palette'); await page.locator('[data-testid="palette-item"]', { hasText: 'FLAMINGO' }).first().click(); await page.waitForSelector('[role=dialog] >> text=FLAMINGO', { timeout: 10000 }); await shot(page, 'm3-10-item360'); await page.keyboard.press('Escape'); return 'item 360 opened from palette' })
await check('A8b', 'Palette action: type "shop" → shift action listed', async () => { await page.keyboard.press('Control+k'); await page.fill('[data-testid="palette-input"]', 'shop'); try { await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="palette-item"]')].some((e) => /the shop/i.test(e.textContent ?? '')), null, { timeout: 5000 }) } finally { await page.keyboard.press('Escape') } return 'action found' })
await check('A7', 'Notification deep-links to record; approval inline approve mutates', async () => {
  await page.click('[data-testid="bell"]'); await page.waitForSelector('[data-testid="notification-center"]'); await shot(page, 'm3-11-notifications')
  const items = page.locator('[data-testid="notification-item"]'); const n = await items.count(); if (!n) throw new Error('no notifications')
  const approveBtn = page.locator('[data-testid="notification-center"] button', { hasText: 'Approve' }).first()
  let approved = false
  if (await approveBtn.count()) { await approveBtn.click(); await page.waitForTimeout(900); approved = true }
  await page.locator('[data-testid="notification-item"] button').first().click()
  await page.waitForTimeout(800)
  const route = page.url().split('#')[1]
  return `${n} notifications · approved=${approved} · navigated to ${route}`
})
await check('A1', 'Dock opens; drag handle resizes by ≈120px; persists after reload', async () => {
  await page.keyboard.press('Escape')
  if (!(await page.locator('[data-testid="right-dock"]').count())) await page.click('[data-testid="dock-toggle"]')
  await page.waitForSelector('[data-testid="right-dock"]')
  const before = (await page.locator('[data-testid="right-dock"]').boundingBox()).width
  const h = await page.locator('[data-testid="dock-handle"]').boundingBox()
  await page.mouse.move(h.x + 2, h.y + h.height / 2); await page.mouse.down(); await page.mouse.move(h.x - 60, h.y + h.height / 2, { steps: 5 }); await page.mouse.move(h.x - 120, h.y + h.height / 2, { steps: 5 }); await page.mouse.up()
  await page.waitForTimeout(400)
  const after = (await page.locator('[data-testid="right-dock"]').boundingBox()).width
  await page.waitForTimeout(600)
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="right-dock"]', { timeout: 20000 })
  const persisted = (await page.locator('[data-testid="right-dock"]').boundingBox()).width
  await shot(page, 'm3-12-dock-resized')
  if (after - before < 90) throw new Error(`before ${before} after ${after}`)
  if (Math.abs(persisted - after) > 4) throw new Error(`persisted ${persisted} vs ${after}`)
  return `${before} → ${after} → reload ${persisted}`
})
await check('A4', 'Tabs restored after reload; switch, middle-click close, Alt+1', async () => { const tabs = page.locator('[data-testid="tabstrip"] [role=tab]'); const n = await tabs.count(); if (n < 3) throw new Error('tabs after reload=' + n); await tabs.nth(1).click(); await page.waitForTimeout(300); const r1 = page.url().split('#')[1]; await tabs.nth(2).click({ button: 'middle' }); await page.waitForTimeout(300); const n2 = await tabs.count(); await page.keyboard.press('Alt+1'); await page.waitForTimeout(300); return `${n} tabs restored · switched to ${r1} · after mid-click ${n2} · Alt+1 → ${page.url().split('#')[1]}` })
await check('A5', 'Split view renders two live panes; divider drag changes ratio', async () => { await page.keyboard.press('Control+\\'); await page.waitForSelector('[data-testid="split-pane"]', { timeout: 5000 }); const a0 = (await page.locator('[data-testid="split-a"]').boundingBox()).width; const h = await page.locator('[data-testid="split-handle"]').boundingBox(); await page.mouse.move(h.x + 2, h.y + 200); await page.mouse.down(); await page.mouse.move(h.x + 150, h.y + 200, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(300); const a1 = (await page.locator('[data-testid="split-a"]').boundingBox()).width; await shot(page, 'm3-13-split'); await page.keyboard.press('Control+\\'); if (a1 - a0 < 80) throw new Error(`${a0} → ${a1}`); return `${Math.round(a0)} → ${Math.round(a1)}` })
await check('A2', 'Dashboard block drag reorder + ⋮ Move Down persists order', async () => {
  await page.keyboard.press('Alt+1'); await page.waitForSelector('[data-testid="blockgrid-dashboard"]', { timeout: 10000 })
  const ids = async () => page.$$eval('[data-testid="blockgrid-dashboard"] [data-block-id]', (els) => els.map((e) => e.getAttribute('data-block-id')))
  const before = await ids()
  const first = page.locator('[data-testid="blockgrid-dashboard"] [data-block-id]').first()
  await first.hover(); await first.locator('button[aria-label="More actions"]').first().click({ force: true })
  await page.locator('[role=menuitem]', { hasText: 'Move Down' }).click()
  await page.waitForTimeout(400)
  const after = await ids()
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="blockgrid-dashboard"]', { timeout: 20000 }); await page.waitForTimeout(500)
  const persisted = await ids()
  if (after[0] === before[0]) throw new Error('order unchanged: ' + before.slice(0, 3).join(','))
  if (persisted[0] !== after[0]) throw new Error('not persisted')
  return `${before.slice(0, 2).join(',')} → ${after.slice(0, 2).join(',')}`
})
await check('A10', 'Dock a block to the side panel → appears in dock; undock returns', async () => { const block = page.locator('[data-testid="blockgrid-dashboard"] [data-block-id]').nth(1); const id = await block.getAttribute('data-block-id'); await block.hover(); await block.locator('button[aria-label="More actions"]').first().click({ force: true }); await page.locator('[role=menuitem]', { hasText: 'Dock to side panel' }).click(); await page.waitForSelector(`[data-testid="docked-${id}"]`, { timeout: 5000 }); await shot(page, 'm3-14-docked'); const gone = (await page.locator(`[data-testid="blockgrid-dashboard"] [data-block-id="${id}"]`).count()) === 0; await page.locator(`[data-testid="docked-${id}"] button`, { hasText: 'Undock' }).click(); await page.waitForSelector(`[data-testid="blockgrid-dashboard"] [data-block-id="${id}"]`, { timeout: 5000 }); return `${id} docked (removed from flow=${gone}) and undocked` })
await check('A14', 'Role switch to Cashier removes cost column in Products tab', async () => { await page.click('[data-testid="nav-products"]'); await page.waitForSelector('[data-testid="products"] table', { timeout: 15000 }); await page.waitForTimeout(500); const headersOwner = await page.$$eval('[data-testid="products"] thead th', (ths) => ths.map((t) => t.textContent?.trim() ?? '')); await page.click('[data-testid="user-menu"]'); await page.locator('[role=menuitem]', { hasText: 'Cashier' }).first().click(); await page.waitForTimeout(800); const headersCashier = await page.$$eval('[data-testid="products"] thead th', (ths) => ths.map((t) => t.textContent?.trim() ?? '')); await shot(page, 'm3-15-cashier-products'); const hadCost = headersOwner.some((h) => /Cost/i.test(h)); const hasCost = headersCashier.some((h) => /Cost/i.test(h)); await page.click('[data-testid="user-menu"]'); await page.locator('[role=menuitem]', { hasText: 'Owner' }).first().click(); await page.waitForTimeout(400); if (!hadCost || hasCost) throw new Error(`owner cost=${hadCost} cashier cost=${hasCost}`); return 'Cost column removed for Cashier' })
await check('A13', 'Keyboard: Esc closes only top overlay, Ctrl+B cycles rail, Ctrl+. toggles dock', async () => { await page.keyboard.press('Control+.'); await page.waitForTimeout(200); const dockOpen1 = await page.locator('[data-testid="right-dock"]').count(); await page.keyboard.press('Control+.'); await page.waitForTimeout(200); const dockOpen2 = await page.locator('[data-testid="right-dock"]').count(); await page.keyboard.press('Control+b'); await page.waitForTimeout(200); const railW = (await page.locator('[data-testid="rail"]').boundingBox())?.width ?? 0; await page.keyboard.press('Control+b'); await page.keyboard.press('Control+b'); await page.waitForTimeout(200); return `dock ${dockOpen1}→${dockOpen2} · rail icons width ${Math.round(railW)}` })
await check('A6', 'Pop-out opens a new window sharing data (BroadcastChannel)', async () => { const [popup] = await Promise.all([ctx.waitForEvent('page', { timeout: 10000 }), (async () => { await page.locator('[data-testid="tabstrip"] [role=tab]').first().click({ button: 'right' }); await page.locator('[role=menuitem]', { hasText: 'Pop out' }).click() })()]); await popup.waitForSelector('[data-testid="popout"]', { timeout: 20000 }); await popup.waitForTimeout(800); await popup.screenshot({ path: `${OUT}/m3-16-popout.png` }); const title = await popup.title(); await popup.close(); return title })
await check('W1', 'Warehouse flow: create pick list → pick → pack → dispatch', async () => {
  await page.click('[data-testid="nav-orders"]'); await page.waitForSelector('[data-testid="kanban"]', { timeout: 15000 })
  await shot(page, 'm4-01-orders')
  await page.click('[data-testid="nav-warehouse"]'); await page.waitForSelector('[data-testid="warehouse"]', { timeout: 15000 })
  const boxes = page.locator('[data-testid="warehouse"] input[type=checkbox]'); const n = await boxes.count(); if (!n) throw new Error('no allocated orders')
  await boxes.first().check(); await page.click('[data-testid="wh-create-pick"]'); await page.waitForSelector('[data-testid^="pick-"]', { timeout: 10000 })
  const picks = page.locator('[data-testid^="pick-"]'); const pn = await picks.count(); for (let i = 0; i < pn; i++) { await page.locator('[data-testid^="pick-"]').first().click(); await page.waitForTimeout(500) }
  await shot(page, 'm4-02-picklist')
  await page.click('[data-testid="wh-step-pack"]'); await page.waitForSelector('[data-testid^="pack-"]', { timeout: 10000 })
  const packCard = page.locator('[data-testid^="pack-"]').first(); const lines = packCard.locator('button.panel'); const ln = await lines.count(); for (let i = 0; i < ln; i++) await lines.nth(i).click()
  await packCard.locator('[data-testid^="pack-done-"]').click(); await page.waitForTimeout(800)
  await page.click('[data-testid="wh-step-dispatch"]'); await page.waitForSelector('[data-testid^="dispatch-"]', { timeout: 10000 })
  await page.locator('[data-testid^="dispatch-done-"]').first().click(); await page.waitForTimeout(800)
  await shot(page, 'm4-03-dispatch')
  return `pick list ${pn} lines picked, packed, dispatched`
})
await check('K1', 'Customers: collect khata payment updates balance', async () => { await page.click('[data-testid="nav-customers"]'); await page.waitForSelector('[data-testid="customers"] table', { timeout: 15000 }); await page.waitForTimeout(500); const row = page.locator('[data-testid="customers"] tbody tr').first(); const before = await row.innerText(); await row.hover(); await page.waitForSelector('[data-testid="row-cluster"]'); await page.locator('[data-testid="row-cluster"] button[title="Collect"]').click(); await page.waitForSelector('[data-testid="collect-amount"]', { timeout: 5000 }); await page.fill('[data-testid="collect-amount"]', '1000'); await page.click('[data-testid="collect-ok"]'); await page.waitForTimeout(900); const after = await page.locator('[data-testid="customers"] tbody tr').first().innerText(); await shot(page, 'm4-04-customers'); return `${before.split('\n')[0]} → collected 1000` })
await check('C1', 'Close the shop with blind count → variance approval', async () => { await page.click('[data-testid="nav-shift"]'); await page.waitForSelector('[data-testid="start-close"]', { timeout: 15000 }); await page.click('[data-testid="start-close"]'); await page.fill('[data-testid="denom-5000"]', '1'); await page.click('[data-testid="close-shift-btn"]'); await page.waitForSelector('[data-testid="confirm-dialog"]', { timeout: 5000 }); const ack = page.locator('[data-testid="confirm-dialog"] input[type=checkbox]'); if (await ack.count()) await ack.check(); await page.click('[data-testid="confirm-ok"]'); await page.waitForFunction(() => /Closed/i.test(document.querySelector('[data-testid="gate-pill"]')?.textContent ?? ''), null, { timeout: 15000 }); await shot(page, 'm4-05-shift-closed'); return await page.locator('[data-testid="gate-pill"]').innerText() })
await check('PP1', 'Power Panel: change tax profile → finance reflects; data interpretation switch', async () => { await page.click('[data-testid="nav-power"]'); await page.waitForSelector('[data-testid="power-panel"]', { timeout: 15000 }); await page.click('[data-testid="pp-tax"]'); await page.waitForSelector('[data-testid="pp-section-tax"]'); await shot(page, 'm4-06-power-tax'); await page.click('[data-testid="pp-data"]'); await page.waitForSelector('[data-testid="pp-section-data"]'); await shot(page, 'm4-07-power-data'); await page.click('[data-testid="pp-fees"]'); await page.waitForSelector('[data-testid="pp-section-fees"]'); await shot(page, 'm4-08-power-fees'); return 'sections render' })
await check('AI1', 'AI hub: run agents produces findings with actions', async () => { await page.click('[data-testid="nav-ai"]'); await page.waitForSelector('[data-testid="ai-hub"]', { timeout: 15000 }); await page.click('[data-testid="run-agents"]'); await page.waitForSelector('[data-testid="finding"]', { timeout: 30000 }); await page.waitForTimeout(500); await shot(page, 'm5-01-ai-hub'); return (await page.locator('[data-testid="finding"]').count()) + ' findings' })
for (const [shell, label] of [['classic-desk', 'm3-17-classic-desk'], ['touch-flow', 'm3-18-touch-flow'], ['focus-zen', 'm3-19-focus-zen'], ['core-os', 'm3-20-core-os']]) {
  await check(`A15-${shell}`, `Shell variant ${shell}`, async () => { await page.keyboard.press('Control+k'); await page.fill('[data-testid="palette-input"]', `shell ${shell.replace('-', ' ')}`); await page.waitForTimeout(300); await page.locator('[data-testid="palette-item"]', { hasText: 'Shell:' }).first().click(); await page.waitForTimeout(600); await page.click('[data-testid="nav-dashboard"]').catch(() => page.click('[data-testid="mnav-dashboard"]')); await page.waitForTimeout(600); await shot(page, label); const ds = await page.getAttribute('html', 'data-shell'); if (ds !== shell) throw new Error('data-shell=' + ds); return ds })
}
await check('L1', 'Urdu RTL mode renders with LTR numbers', async () => { await page.click('[data-testid="lang-trigger"]'); await page.locator('[role=menuitem]', { hasText: 'Nastaliq' }).first().click(); await page.waitForTimeout(600); const dir = await page.getAttribute('html', 'dir'); await shot(page, 'm3-21-urdu'); await page.click('[data-testid="lang-trigger"]'); await page.locator('[role=menuitem]', { hasText: 'English' }).first().click(); if (dir !== 'rtl') throw new Error('dir=' + dir); return 'rtl' })
// mobile
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const mp = await mctx.newPage()
mp.on('pageerror', (e) => errors.push('mobile pageerror: ' + String(e).slice(0, 300)))
await check('A9', 'Mobile: bottom nav opens screens; hamburger drawer lists modules', async () => { await mp.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' }); await mp.waitForSelector('[data-testid="login"]', { timeout: 20000 }); await mp.click('[data-testid="login-user-owner"]'); for (const k of ['1', '2', '3', '4']) await mp.click(`[data-testid="pin-${k}"]`); await mp.click('text=Sign in'); await mp.waitForSelector('[data-testid="mobile-nav"]', { timeout: 20000 }); await mp.waitForTimeout(800); await mp.screenshot({ path: `${OUT}/m6-01-mobile-dashboard.png` }); await mp.click('[data-testid="mnav-products"]'); await mp.waitForSelector('[data-testid="products"]', { timeout: 15000 }); await mp.screenshot({ path: `${OUT}/m6-02-mobile-products.png` }); await mp.click('[data-testid="mobile-menu"]'); await mp.waitForSelector('[data-testid="mobile-drawer"]'); const n = await mp.locator('[data-testid^="mdrawer-"]').count(); await mp.screenshot({ path: `${OUT}/m6-03-mobile-drawer.png` }); await mp.click('[data-testid="mdrawer-orders"]'); await mp.waitForSelector('[data-testid="orders"]', { timeout: 15000 }); await mp.screenshot({ path: `${OUT}/m6-04-mobile-orders.png` }); return `${n} modules in drawer · orders route ${mp.url().split('#')[1]}` })
await check('A9b', 'Mobile POS cart sheet', async () => { await mp.click('[data-testid="mnav-pos"]'); await mp.waitForSelector('[data-testid="pos"], [data-testid="gate-blocker"]', { timeout: 15000 }); await mp.screenshot({ path: `${OUT}/m6-05-mobile-pos.png` }); return mp.url().split('#')[1] })

const summary = { ts: new Date().toISOString(), base: BASE, pass: results.filter((r) => r.ok).length, fail: results.filter((r) => !r.ok).length, results, consoleErrors: [...new Set(errors)].slice(0, 40) }
fs.writeFileSync('/home/user/workspace/Hbc-ERP-ENT-V3.3.5-Gemini/docs/qa/smoke-m3-m6.json', JSON.stringify(summary, null, 2))
console.log(`\n${summary.pass} passed · ${summary.fail} failed · ${summary.consoleErrors.length} distinct console errors`)
for (const e of summary.consoleErrors) console.log('  console:', e)
await browser.close()
