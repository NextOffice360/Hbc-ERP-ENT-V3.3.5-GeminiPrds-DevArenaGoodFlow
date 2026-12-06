// Modal / drawer / form visual sweep at desktop + phone (screenshots to /tmp, outside the quota). Each step is independent.
import { chromium } from 'playwright'
import fs from 'node:fs'
const BASE = process.env.BASE ?? 'http://localhost:4174'
const OUT = process.env.OUT ?? '/tmp/hbc-shots/modals'; fs.mkdirSync(OUT, { recursive: true })
const VPS = (process.env.VPS ?? '1366x850,390x844').split(',').map((s) => { const [w, h] = s.split('x').map(Number); return { w, h } })
const MODE = process.env.MODE
const browser = await chromium.launch()
for (const vp of VPS) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: vp.w < 800, hasTouch: vp.w < 800, deviceScaleFactor: 1 })
  if (MODE) await ctx.addInitScript((m) => { try { localStorage.setItem('hbc.theme', JSON.stringify({ mode: m })) } catch {} }, MODE)
  const page = await ctx.newPage(); page.setDefaultTimeout(12000)
  const shot = (n) => page.screenshot({ path: `${OUT}/${MODE ? MODE + '-' : ''}${vp.w}-${n}.png` })
  const esc = async () => { for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150) } }
  const step = async (name, fn) => { try { await fn(); await page.waitForTimeout(700); await shot(name); console.log('✓', vp.w, name) } catch (e) { console.log('✗', vp.w, name, String(e.message).split('\n')[0].slice(0, 120)) } await esc() }
  await page.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="login"]')
  await page.click('[data-testid="login-user-owner"]'); for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in'); await page.waitForSelector('[data-testid="workspace"]')
  await step('01-open-shift', async () => { await page.goto(BASE + '/#/shift'); await page.waitForSelector('[data-testid="shift-module"]'); })
  try { await page.fill('[data-testid="denom-1000"]', '5'); await page.fill('[data-testid="denom-500"]', '4'); await page.click('[data-testid="open-shift-btn"]'); await page.waitForTimeout(800) } catch {}
  await step('02-product-form', async () => { await page.goto(BASE + '/#/products'); await page.waitForSelector('[data-testid="products"]'); await page.click('text=New product') })
  await step('03-item360', async () => { await page.goto(BASE + '/#/products'); await page.waitForSelector('[data-testid="products"] tbody tr, [data-testid="products"] [data-testid="card"]'); await page.locator('[data-testid="products"] tbody tr td:nth-child(3), [data-testid="products"] [data-testid="card"]').first().click(); await page.waitForSelector('[role=dialog]') })
  await step('04-customer-form', async () => { await page.goto(BASE + '/#/customers'); await page.waitForSelector('[data-testid="customers"]'); await page.click('text=/New customer|Add customer/') })
  await step('05-customer360', async () => { await page.goto(BASE + '/#/customers'); await page.waitForSelector('[data-testid="customers"] tbody tr'); await page.locator('[data-testid="customers"] tbody tr td:nth-child(3)').first().click(); await page.waitForSelector('[role=dialog]') })
  await step('06-pos-payment', async () => { await page.goto(BASE + '/#/pos'); await page.waitForSelector('[data-testid="pos-search"]'); await page.fill('[data-testid="pos-search"]', 'wax'); await page.waitForSelector('[data-testid="pos-product"]'); for (let i = 0; i < 6 && (await page.locator('[data-testid="cart-line"]').count()) < 2; i++) { await page.locator('[data-testid="pos-product"]').nth(i).click(); await page.waitForTimeout(300) } await shot('06a-pos-cart'); await page.click('[data-testid="charge-btn"]'); await page.waitForSelector('[data-testid="pay-complete"]') })
  await step('07-order-drawer', async () => { await page.goto(BASE + '/#/orders'); await page.waitForTimeout(900); await page.locator('[data-testid="orders"] tbody tr td:nth-child(3), [data-testid="orders"] [data-testid="kanban-card"]').first().click(); await page.waitForSelector('[role=dialog]') })
  await step('08-po-drawer', async () => { await page.goto(BASE + '/#/purchasing'); await page.waitForTimeout(900); await page.locator('[data-testid="purchasing"] tbody tr td:nth-child(3)').first().click(); await page.waitForSelector('[role=dialog]') })
  await step('09-power-interaction', async () => { await page.goto(BASE + '/#/power'); await page.waitForTimeout(600); await page.click('text=Interaction') })
  await step('10-kpi-quickview', async () => { await page.goto(BASE + '/#/dashboard'); await page.waitForSelector('[data-testid="dashboard"]'); await page.locator('[data-testid$="-quick"]').first().click({ force: true }); await page.waitForSelector('[role=dialog]') })
  await step('11-palette', async () => { await page.keyboard.press('Control+k'); await page.waitForSelector('[data-testid="palette-input"]'); await page.fill('[data-testid="palette-input"]', 'spark') })
  await step('12-reports', async () => { await page.goto(BASE + '/#/reports'); await page.waitForTimeout(900) })
  await step('13-finance', async () => { await page.goto(BASE + '/#/finance'); await page.waitForTimeout(900) })
  await step('14-customers-table', async () => { await page.goto(BASE + '/#/customers'); await page.waitForTimeout(900) })
  await ctx.close()
}
await browser.close(); console.log('done', fs.readdirSync(OUT).length, 'shots')
