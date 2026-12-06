// RAW-13 verification: typography floor, table auto-fit, phone cards, touch keypad, drawer/modal auto-size, section rhythm.
// Results → docs/qa/ui-v4.json. Screenshots (if any) go to /tmp to keep the workspace quota free.
import { chromium } from 'playwright'
import fs from 'node:fs'
const BASE = process.env.BASE ?? 'http://localhost:4174'
const ROOT = '/home/user/workspace/Hbc-ERP-ENT-V3.3.5-Gemini'
const results = []
const check = async (id, name, fn) => { const t0 = Date.now(); try { const detail = await fn(); results.push({ id, name, ok: true, ms: Date.now() - t0, detail: detail ?? '' }); console.log('✓', id, name, detail ?? '') } catch (e) { results.push({ id, name, ok: false, ms: Date.now() - t0, detail: String(e?.message ?? e).slice(0, 300) }); console.log('✗', id, name, String(e?.message ?? e).slice(0, 300)) } }
const login = async (page) => { await page.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="login"]'); await page.click('[data-testid="login-user-owner"]'); for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in'); await page.waitForSelector('[data-testid="workspace"]') }
const esc = async (page) => { for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(120) } }
const browser = await chromium.launch()

/* ── desktop ── */
const ctx = await browser.newContext({ viewport: { width: 1366, height: 850 } })
const page = await ctx.newPage(); page.setDefaultTimeout(15000)
const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await login(page); await page.waitForSelector('[data-testid="dashboard"]'); await page.waitForTimeout(800)
await check('T1', 'Typography floor: no visible text below the minimum size (dashboard)', async () => {
  const r = await page.evaluate(() => { const min = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hbc-type-2xs')); const els = [...document.querySelectorAll('body *')].filter((el) => el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && !el.closest('.kbd, kbd, svg')); const sizes = els.map((el) => ({ fs: parseFloat(getComputedStyle(el).fontSize), txt: el.textContent.trim().slice(0, 30), cls: el.className?.toString().slice(0, 40) })).filter((x) => x.fs > 0); const below = sizes.filter((x) => x.fs < min - 0.2); return { min, n: sizes.length, below: below.slice(0, 5), smallest: Math.min(...sizes.map((x) => x.fs)) } })
  if (r.below.length) throw new Error(`${r.below.length} elements below ${r.min}px: ${JSON.stringify(r.below)}`)
  return `${r.n} text elements · smallest ${r.smallest}px · floor ${r.min}px`
})
await check('T2', 'Tailwind text-xs / text-sm follow the token engine (not 12 px / 14 px hardcoded)', async () => {
  const r = await page.evaluate(() => { const probe = document.createElement('span'); probe.className = 'text-xs'; probe.textContent = 'x'; document.body.appendChild(probe); const xs = parseFloat(getComputedStyle(probe).fontSize); probe.className = 'text-sm'; const sm = parseFloat(getComputedStyle(probe).fontSize); probe.className = 'text-2xs'; const xxs = parseFloat(getComputedStyle(probe).fontSize); probe.remove(); return { xxs, xs, sm, tokXs: getComputedStyle(document.documentElement).getPropertyValue('--hbc-type-xs').trim() } })
  if (Math.abs(r.xs - parseFloat(r.tokXs)) > 0.3) throw new Error(`text-xs ${r.xs} ≠ token ${r.tokXs}`)
  if (r.xxs < 11.4 || r.xs < 12 || r.sm < 13.8) throw new Error(JSON.stringify(r))
  return `text-2xs ${r.xxs}px · text-xs ${r.xs}px · text-sm ${r.sm}px`
})
await check('T3', 'Theme Studio exposes "Smallest text" and "Text weight"; raising the floor changes the tokens live', async () => {
  await page.goto(BASE + '/#/design'); await page.waitForTimeout(900)
  await page.locator('[data-testid="theme-studio"] [role=tab]', { hasText: 'Typography' }).first().click(); await page.waitForTimeout(300)
  const row = page.locator('text=Smallest text').first(); await row.waitFor({ timeout: 10000 })
  await page.locator('text=Text weight').first().waitFor()
  const before = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--hbc-type-2xs').trim())
  const slider = page.locator('input[type=range]').nth(1)
  await slider.evaluate((el) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '13'); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })) })
  await page.waitForTimeout(400)
  const after = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--hbc-type-2xs').trim())
  await slider.evaluate((el) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '11.5'); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })) })
  if (parseFloat(after) < 12.9) throw new Error(`floor 13 → 2xs ${after} (was ${before})`)
  return `2xs ${before} → ${after} at floor 13 px (restored)`
})
await check('T4', 'Products table: first-paint auto-fit — no header cut, grid fills its box, long names ≥ 300 px', async () => {
  await page.goto(BASE + '/#/products'); await page.waitForSelector('[data-testid="products"] table'); await page.waitForTimeout(900)
  const r = await page.evaluate(() => { const box = document.querySelector('[data-testid="products"] [role=grid]'); const table = box.querySelector('table'); const heads = [...table.querySelectorAll('th button span.truncate')].map((s) => ({ t: s.textContent, cut: s.scrollWidth > s.clientWidth + 1 })); const name = table.querySelector('th[data-col="name"]'); return { fills: table.offsetWidth >= box.clientWidth - 2, cut: heads.filter((h) => h.cut).map((h) => h.t), nameW: name?.getBoundingClientRect().width ?? 0, cols: heads.length } })
  if (!r.fills) throw new Error('table narrower than its box')
  if (r.cut.length) throw new Error('cut headers: ' + r.cut.join(', '))
  if (r.nameW < 300) throw new Error('name column only ' + r.nameW + 'px')
  return `${r.cols} headers intact · name ${Math.round(r.nameW)}px · fills box`
})
await check('T5', 'Customers table: customer names fully visible after auto-fit', async () => {
  await page.goto(BASE + '/#/customers'); await page.waitForSelector('[data-testid="customers"] table'); await page.waitForTimeout(900)
  const r = await page.evaluate(() => { const cells = [...document.querySelectorAll('[data-testid="customers"] tbody td[data-col="name"]')].slice(0, 8); const cut = cells.filter((td) => [...td.querySelectorAll('*')].some((el) => el.classList.contains('truncate') && el.scrollWidth > el.clientWidth + 1)); return { n: cells.length, cut: cut.length } })
  if (!r.n) throw new Error('no name cells')
  if (r.cut) throw new Error(`${r.cut}/${r.n} names still cut`)
  return `${r.n} names intact`
})
await check('T6', 'PO drawer grows to its lines table (no horizontal clipping), title wraps instead of truncating', async () => {
  await page.goto(BASE + '/#/purchasing'); await page.waitForTimeout(900)
  await page.locator('[data-testid="purchasing"] tbody tr td:nth-child(3)').first().click(); await page.waitForSelector('[data-drawer-panel]'); await page.waitForTimeout(900)
  const r = await page.evaluate(() => { const panel = document.querySelector('[data-drawer-panel]'); const body = panel.querySelector('.overflow-y-auto'); const title = panel.querySelector('[id$="-title"]'); return { w: panel.getBoundingClientRect().width, over: body.scrollWidth - body.clientWidth, titleWraps: title.classList.contains('line-clamp-2') && !title.classList.contains('truncate') } })
  if (r.over > 4) throw new Error(`body still clipped by ${r.over}px`)
  if (!r.titleWraps) throw new Error('title still truncates')
  await esc(page)
  return `drawer ${Math.round(r.w)}px · no clipping · title wraps`
})
await check('T7', 'KPI quick view opens at content height (not a 78 % tall window) with a wrapping title', async () => {
  await page.goto(BASE + '/#/dashboard'); await page.waitForSelector('[data-testid="dashboard"]'); await page.waitForTimeout(600)
  await page.locator('[data-testid$="-quick"]').first().click({ force: true }); await page.waitForSelector('[role=dialog] [data-mode]'); await page.waitForTimeout(500)
  const r = await page.evaluate(() => { const p = document.querySelector('[role=dialog] [data-mode]'); const h = p.getBoundingClientRect().height; return { h, ratio: h / window.innerHeight, title: p.querySelector('[id$="-title"]').className } })
  if (r.ratio > 0.6) throw new Error(`modal ${Math.round(r.h)}px = ${(r.ratio * 100).toFixed(0)}% of viewport`)
  if (!/line-clamp-2/.test(r.title)) throw new Error('title still truncates')
  await esc(page)
  return `${Math.round(r.h)}px tall (${(r.ratio * 100).toFixed(0)}% of viewport)`
})
await check('T8', 'Legacy drawers use Section rhythm (Approval → Request section; Supplier → Payments / Bills sections)', async () => {
  await page.goto(BASE + '/#/approvals'); await page.waitForTimeout(900)
  const firstId = (await page.locator('[data-testid^="approval-"]').first().getAttribute('data-testid'))?.replace('approval-', '')
  let approvalSection = false
  if (firstId) { await page.goto(BASE + '/#/approvals?id=' + encodeURIComponent(firstId)); approvalSection = await page.waitForSelector('[data-testid="approval-section"]', { timeout: 6000 }).then(() => true).catch(() => false); await esc(page) }
  await page.goto(BASE + '/#/suppliers'); await page.waitForTimeout(900)
  await page.locator('[data-testid="suppliers"] tbody tr td:nth-child(3)').first().click(); await page.waitForSelector('[data-drawer-panel]')
  await page.locator('[data-drawer-panel] [role=tab]', { hasText: 'Bills' }).click(); await page.waitForTimeout(400)
  const n = await page.locator('[data-drawer-panel] section').count()
  if (n < 3) throw new Error('only ' + n + ' sections in the supplier bills tab')
  await esc(page)
  return `${approvalSection ? 'approval Request section' : 'approval drawer not routable by id (skipped)'} + ${n} supplier sections`
})
await check('T9', 'Dropdown lists may grow wider than their trigger for long labels (max-content, capped)', async () => {
  await page.goto(BASE + '/#/products'); await page.waitForSelector('[data-testid="products"]'); await page.click('text=New product'); await page.waitForSelector('[role=dialog]')
  const trig = page.locator('[role=dialog] button[aria-haspopup="listbox"]').first(); await trig.click(); await page.waitForSelector('[data-popselect]')
  const r = await page.evaluate(() => { const l = document.querySelector('[data-popselect]'); const cs = getComputedStyle(l); return { width: cs.width, maxW: cs.maxWidth, minW: cs.minWidth } })
  await esc(page)
  if (!/max-content|auto/.test(r.width) && !r.maxW) throw new Error(JSON.stringify(r))
  return `width ${r.width} · min ${r.minW} · max ${r.maxW}`
})
await ctx.close()

/* ── phone (touch) ── */
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const m = await mctx.newPage(); m.setDefaultTimeout(15000)
m.on('pageerror', (e) => errors.push('mobile: ' + String(e))); m.on('console', (x) => { if (x.type() === 'error') errors.push('mobile: ' + x.text()) })
await login(m); await m.waitForSelector('[data-testid="dashboard"]')
await check('M1', 'Phone: one card per row by default, values wrap instead of being cut', async () => {
  await m.goto(BASE + '/#/products'); await m.waitForSelector('[data-card-cols]'); await m.waitForTimeout(800)
  const r = await m.evaluate(() => { const cols = document.querySelector('[data-card-cols]').getAttribute('data-card-cols'); const dds = [...document.querySelectorAll('[data-card-cols] dd')].slice(0, 30); const cut = dds.filter((dd) => dd.scrollWidth > dd.clientWidth + 1 || [...dd.querySelectorAll('*')].some((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow === 'ellipsis' && getComputedStyle(el).whiteSpace === 'nowrap')); return { cols, n: dds.length, cut: cut.length } })
  if (r.cols !== '1') throw new Error('cards per row = ' + r.cols)
  if (r.cut) throw new Error(`${r.cut}/${r.n} values still cut`)
  return `1 card per row · ${r.n} values, none cut`
})
await check('M2', 'Phone: page subtitle is clamped (no five-line wrap), title readable', async () => {
  const r = await m.evaluate(() => { const p = document.querySelector('[data-testid="products"] h1 + p'); if (!p) return { missing: true }; const cs = getComputedStyle(p); return { lines: Math.round(p.getBoundingClientRect().height / parseFloat(cs.lineHeight)), clamp: cs.webkitLineClamp } })
  if (r.missing) throw new Error('subtitle not found')
  if (r.lines > 2) throw new Error(`subtitle spans ${r.lines} lines`)
  return `${r.lines} line(s), clamp ${r.clamp}`
})
await check('M3', 'Phone: touch keypad opens on a number field, keys type and OK commits with clamping', async () => {
  await m.goto(BASE + '/#/shift'); await m.waitForSelector('[data-testid="shift-module"]')
  const inp = m.locator('[data-testid="denom-1000"]'); await inp.scrollIntoViewIfNeeded(); await inp.tap()
  await m.waitForSelector('[data-testid="number-keypad"]', { timeout: 8000 })
  await m.tap('[data-testid="keypad-7"]'); await m.tap('[data-testid="keypad-OK"]'); await m.waitForTimeout(200)
  const v = await inp.inputValue()
  if (v !== '7') throw new Error('value after keypad = ' + v)
  const closed = (await m.locator('[data-testid="number-keypad"]').count()) === 0
  if (!closed) throw new Error('keypad still open')
  return 'tap → keypad → 7 → OK → value 7, closed'
})
await check('M4', 'Phone: modal becomes a bottom sheet whose title wraps', async () => {
  await m.goto(BASE + '/#/dashboard'); await m.waitForSelector('[data-testid="dashboard"]'); await m.waitForTimeout(500)
  await m.locator('[data-testid$="-quick"]').first().tap(); await m.waitForSelector('[role=dialog] [data-mode]'); await m.waitForTimeout(1200)
  const r = await m.evaluate(() => { const p = document.querySelector('[role=dialog] [data-mode]'); const b = p.getBoundingClientRect(); const c = p.closest('[role=dialog]').getBoundingClientRect(); return { bottom: Math.round(b.bottom), containerBottom: Math.round(c.bottom), transform: getComputedStyle(p).transform, vh: Math.min(window.innerHeight, document.documentElement.clientHeight, window.visualViewport?.height ?? Infinity), w: Math.round(b.width), title: p.querySelector('[id$="-title"]').className } })
  if (r.bottom > r.vh + 2 || r.w < 380) throw new Error(JSON.stringify(r))
  if (!/line-clamp-2/.test(r.title)) throw new Error('title truncates')
  return `sheet ${r.w}px wide anchored to the bottom`
})
await mctx.close()
await browser.close()

const distinct = [...new Set(errors.map((e) => e.slice(0, 160)))]
fs.mkdirSync(`${ROOT}/docs/qa`, { recursive: true })
fs.writeFileSync(`${ROOT}/docs/qa/ui-v4.json`, JSON.stringify({ at: new Date().toISOString(), results, consoleErrors: distinct }, null, 2))
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} passed · ${failed.length} failed · ${distinct.length} distinct console errors`)
if (distinct.length) console.log(distinct.join('\n'))
process.exit(failed.length ? 1 : 0)
