import { chromium } from 'playwright'
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage(); page.setDefaultTimeout(15000)
const errs = []
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text().slice(0, 200)) })
page.on('pageerror', (e) => errs.push('pageerror: ' + String(e).slice(0, 200)))
await page.goto('http://localhost:4174/#/dashboard', { waitUntil: 'domcontentloaded' })
await page.waitForSelector('[data-testid="login"], [data-testid="workspace"]')
if (await page.locator('[data-testid="login"]').count()) { await page.click('[data-testid="login-user-owner"]'); for (const k of ['1','2','3','4']) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in') }
await page.waitForSelector('[data-testid="workspace"]')
const routes = ['dashboard','shift','pos','products','customers','demand','orders','warehouse','purchasing','suppliers','finance','approvals','reports','ai','messenger','studios','import','audit','users','power','portals','sales','docs']
const out = []
for (const r of routes) {
  await page.evaluate((r) => { window.location.hash = '#/' + r }, r); await page.waitForTimeout(900)
  const m = await page.evaluate(() => {
    const se = document.scrollingElement; const pageScroll = se.scrollHeight - se.clientHeight
    const scrollers = [...document.querySelectorAll('*')].filter((el) => { const cs = getComputedStyle(el); const oy = cs.overflowY; if (!(oy === 'auto' || oy === 'scroll')) return false; const r = el.getBoundingClientRect(); return r.width > 50 && r.height > 50 && el.scrollHeight > el.clientHeight + 2 })
    const nested = scrollers.filter((el) => scrollers.some((o) => o !== el && o.contains(el))).length
    const selects = document.querySelectorAll('select').length
    const freeTextInputs = [...document.querySelectorAll('input[type=text], input:not([type])')].length
    const emptyDashes = [...document.querySelectorAll('dd, td')].filter((e) => e.textContent?.trim() === '—').length
    const imgs = document.querySelectorAll('img[alt=""]').length
    const buttonsNoLabel = [...document.querySelectorAll('button')].filter((b) => !b.textContent?.trim() && !b.getAttribute('aria-label') && !b.getAttribute('title')).length
    const horizontalOverflow = se.scrollWidth > se.clientWidth
    return { pageScroll, scrollers: scrollers.length, nested, selects, freeTextInputs, emptyDashes, buttonsNoLabel, horizontalOverflow }
  })
  out.push({ route: r, ...m })
}
console.table(out)
console.log('console issues:', [...new Set(errs)].slice(0, 20))
await browser.close()
