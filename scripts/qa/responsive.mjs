// Responsive sweep (RAW-10 §8): horizontal overflow + tap-target size per route at tablet / small tablet / phone widths.
import { chromium } from 'playwright'
const BASE = process.env.BASE ?? 'http://localhost:4174'
const ROUTES = ['dashboard', 'pos', 'products', 'customers', 'orders', 'warehouse', 'purchasing', 'finance', 'power', 'design', 'demand']
const VIEWPORTS = [{ w: 1024, h: 768 }, { w: 768, h: 1024 }, { w: 390, h: 844 }]
const browser = await chromium.launch()
const out = []
for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: vp.w < 800, hasTouch: vp.w < 800 })
  const page = await ctx.newPage()
  await page.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="login"]', { timeout: 20000 }); await page.click('[data-testid="login-user-owner"]'); for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in'); await page.waitForSelector('[data-testid="workspace"]', { timeout: 20000 })
  for (const r of ROUTES) {
    await page.goto(BASE + '/#/' + r); await page.waitForTimeout(900)
    const m = await page.evaluate(() => { const de = document.documentElement; const over = de.scrollWidth > de.clientWidth + 2; const wide = [...document.querySelectorAll('body *')].filter((el) => { const b = el.getBoundingClientRect(); return b.right > window.innerWidth + 2 && b.width > 40 && getComputedStyle(el).position !== 'fixed' && !el.closest('[role=grid], .overflow-x-auto, .overflow-auto') }).length; const small = [...document.querySelectorAll('button, [role=button], a')].filter((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.width < 24 || b.height < 24) }).length; return { over, wide, small } })
    out.push({ vp: `${vp.w}×${vp.h}`, route: r, ...m })
  }
  await ctx.close()
}
console.table(out)
const bad = out.filter((o) => o.over || o.wide > 0)
console.log(bad.length ? `OVERFLOW on ${bad.length} route/viewport combos` : 'no horizontal overflow on any route/viewport')
await browser.close()
