// Visual sweep: every module at desktop / tablet / phone, logged in as Owner. Screenshots go to /tmp/hbc-shots/sweep (outside the quota).
import { chromium } from 'playwright'
import fs from 'node:fs'
const BASE = process.env.BASE ?? 'http://localhost:4174'
const OUT = process.env.OUT ?? '/tmp/hbc-shots/sweep'; fs.mkdirSync(OUT, { recursive: true })
const ROUTES = (process.env.ROUTES ?? 'dashboard,pos,products,customers,orders,purchasing,warehouse,finance,reports,demand,suppliers,approvals,power,shift,sales,messenger,users,audit,import,studios,ai,docs').split(',')
const VPS = (process.env.VPS ?? '1366x850,390x844').split(',').map((s) => { const [w, h] = s.split('x').map(Number); return { w, h } })
const MODE = process.env.MODE // light | dark → pre-seeds the theme preference before the app loads
const browser = await chromium.launch()
for (const vp of VPS) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: vp.w < 800, hasTouch: vp.w < 800, deviceScaleFactor: 1 })
  if (MODE) await ctx.addInitScript((m) => { try { localStorage.setItem('hbc.theme', JSON.stringify({ mode: m })) } catch {} }, MODE)
  const page = await ctx.newPage(); page.setDefaultTimeout(20000)
  await page.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="login"]')
  await page.screenshot({ path: `${OUT}/${MODE ? MODE + '-' : ''}${vp.w}-00-login.png` })
  await page.click('[data-testid="login-user-owner"]'); for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in'); await page.waitForSelector('[data-testid="workspace"]')
  let i = 1
  for (const r of ROUTES) { await page.goto(BASE + '/#/' + r); await page.waitForTimeout(1100); await page.screenshot({ path: `${OUT}/${MODE ? MODE + '-' : ''}${vp.w}-${String(i++).padStart(2, '0')}-${r}.png` }) }
  await ctx.close()
}
await browser.close(); console.log('done', fs.readdirSync(OUT).length, 'shots in', OUT)
