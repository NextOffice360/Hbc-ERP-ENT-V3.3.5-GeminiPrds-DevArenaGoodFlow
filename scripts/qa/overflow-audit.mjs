// Overflow / scrolling audit (RAW-15 §7): every route at desktop · tablet · phone + key overlays. Reports scroll containers that look
// accidental: tiny overflow (≤ 24 px), nested vertical scrollers, horizontal scrollers outside tables, and document-level scroll.
import { chromium } from 'playwright'
import fs from 'node:fs'
const BASE = process.env.BASE ?? 'http://localhost:4174'
const ROUTES = (process.env.ROUTES ?? 'dashboard,pos,products,customers,orders,purchasing,warehouse,finance,reports,demand,suppliers,approvals,power,shift,sales,messenger,users,audit,import,studios,ai,docs,design').split(',')
const VPS = [{ w: 1366, h: 850 }, { w: 1024, h: 768 }, { w: 390, h: 844 }]
const audit = () => {
  const out = []
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
  const scrollers = [...document.querySelectorAll('body *')].filter((el) => { if (!vis(el)) return false; const cs = getComputedStyle(el); const oy = /(auto|scroll)/.test(cs.overflowY), ox = /(auto|scroll)/.test(cs.overflowX); return (oy && el.scrollHeight > el.clientHeight + 1) || (ox && el.scrollWidth > el.clientWidth + 1) })
  const label = (el) => (el.getAttribute('data-testid') || el.getAttribute('role') || el.tagName.toLowerCase()) + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').filter((c) => /overflow|min-h|max-h|h-\[|flex-1|card|panel|drawer|dialog|grid/.test(c)).slice(0, 4).join('.') : '')
  for (const el of scrollers) {
    const cs = getComputedStyle(el)
    const vy = /(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1, vx = /(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1
    const dy = el.scrollHeight - el.clientHeight, dx = el.scrollWidth - el.clientWidth
    let parent = el.parentElement, nested = false
    while (parent && parent !== document.body) { const pcs = getComputedStyle(parent); if (/(auto|scroll)/.test(pcs.overflowY) && parent.scrollHeight > parent.clientHeight + 1 && vy) { nested = true; break } parent = parent.parentElement }
    const inTable = !!el.closest('[role=grid], table') || el.matches('[role=grid]')
    const kinds = []
    if (vy && dy <= 24) kinds.push('tiny-y')
    if (vx && dx <= 24) kinds.push('tiny-x')
    if (vx && !inTable && dx > 24 && !el.matches('nav, [role=tablist], .overflow-x-auto')) kinds.push('horizontal')
    if (nested) kinds.push('nested-y')
    if (kinds.length) out.push({ el: label(el), kinds, dy: vy ? dy : 0, dx: vx ? dx : 0, size: [Math.round(el.clientWidth), Math.round(el.clientHeight)] })
  }
  const de = document.documentElement
  if (de.scrollHeight > de.clientHeight + 1) out.push({ el: 'document', kinds: ['document-y'], dy: de.scrollHeight - de.clientHeight, dx: 0, size: [de.clientWidth, de.clientHeight] })
  if (de.scrollWidth > de.clientWidth + 1) out.push({ el: 'document', kinds: ['document-x'], dy: 0, dx: de.scrollWidth - de.clientWidth, size: [de.clientWidth, de.clientHeight] })
  return out
}
const browser = await chromium.launch()
const report = []
for (const vp of VPS) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: vp.w < 800, hasTouch: vp.w < 800 })
  const page = await ctx.newPage(); page.setDefaultTimeout(15000)
  await page.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="login"]')
  await page.click('[data-testid="login-user-owner"]'); for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in'); await page.waitForSelector('[data-testid="workspace"]')
  try { await page.goto(BASE + '/#/shift'); await page.waitForSelector('[data-testid="shift-module"]'); await page.fill('[data-testid="denom-1000"]', '5'); await page.click('[data-testid="open-shift-btn"]'); await page.waitForTimeout(600) } catch {}
  for (const r of ROUTES) { await page.goto(BASE + '/#/' + r); await page.waitForTimeout(1000); const items = await page.evaluate(audit); if (items.length) report.push({ vp: `${vp.w}`, screen: r, items }) }
  const overlays = [
    ['product-form', async () => { await page.goto(BASE + '/#/products'); await page.waitForSelector('[data-testid="products"]'); await page.click('text=New product'); await page.waitForSelector('[role=dialog]') }],
    ['po-drawer', async () => { await page.goto(BASE + '/#/purchasing'); await page.waitForTimeout(800); await page.locator('[data-testid="purchasing"] tbody tr td:nth-child(3), [data-testid="purchasing"] [data-card-cols] .card').first().click(); await page.waitForSelector('[data-drawer-panel]') }],
    ['payment-modal', async () => { await page.goto(BASE + '/#/pos'); await page.waitForSelector('[data-testid="pos-search"]'); await page.fill('[data-testid="pos-search"]', 'wax'); await page.waitForSelector('[data-testid="pos-product"]'); for (let i = 0; i < 8 && (await page.locator('[data-testid="cart-line"]').count()) < 1; i++) { await page.locator('[data-testid="pos-product"]').nth(i).click(); await page.waitForTimeout(300) } /* the first search hit can be out of stock at this branch */ if (await page.locator('[data-testid="mobile-cart-btn"]').count()) { await page.click('[data-testid="mobile-cart-btn"]'); await page.waitForTimeout(300) } await page.click('[data-testid="charge-btn"]'); await page.waitForSelector('[data-testid="pay-complete"]') }],
    ['kpi-quick', async () => { await page.goto(BASE + '/#/dashboard'); await page.waitForSelector('[data-testid="dashboard"]'); await page.locator('[data-testid$="-quick"]').first().click({ force: true }); await page.waitForSelector('[role=dialog]') }],
  ]
  for (const [name, fn] of overlays) { try { await fn(); await page.waitForTimeout(600); const items = (await page.evaluate(audit)).filter((i) => i.kinds.some((k) => k !== 'nested-y') || true); if (items.length) report.push({ vp: `${vp.w}`, screen: name, items }) } catch (e) { report.push({ vp: `${vp.w}`, screen: name, error: String(e.message).slice(0, 80) }) } for (let i = 0; i < 3; i++) await page.keyboard.press('Escape') }
  await ctx.close()
}
await browser.close()
fs.mkdirSync('/tmp/hbc-shots', { recursive: true }); fs.writeFileSync('/tmp/hbc-shots/overflow-audit.json', JSON.stringify(report, null, 1))
const counts = {}
for (const r of report) for (const it of r.items ?? []) for (const k of it.kinds) counts[k] = (counts[k] ?? 0) + 1
console.log('kinds:', JSON.stringify(counts))
for (const r of report) console.log(r.vp, r.screen, r.error ? 'ERR ' + r.error : (r.items ?? []).map((i) => `${i.kinds.join('+')}:${i.el}(${i.dy}/${i.dx})`).join(' | ').slice(0, 300))
