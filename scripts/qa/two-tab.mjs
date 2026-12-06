// Two tabs of the same browser profile open at once (preview panel + a second tab is a common real-world setup).
// Captures full console output per tab so a cross-tab update loop shows up with its component stack (run against the dev server for readable errors).
import { chromium } from 'playwright'
const BASE = process.env.BASE ?? 'http://localhost:5174'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } })
const wire = (page, tag) => { const s = { loads: 0, errors: [], warns: [], renders: 0 }; page.on('load', () => s.loads++); page.on('pageerror', (e) => s.errors.push(String(e.stack ?? e).slice(0, 1500))); page.on('console', (m) => { const t = m.text(); if (m.type() === 'error') s.errors.push(t.slice(0, 1500)); else if (m.type() === 'warning') s.warns.push(t.slice(0, 400)) }); return s }
const login = async (page) => { await page.goto(BASE + '/', { waitUntil: 'load' }); await page.waitForSelector('[data-testid="login"], [data-testid="workspace"]', { timeout: 30000 }); if (await page.locator('[data-testid="login"]').count()) { await page.click('[data-testid="login-user-owner"]'); for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in'); await page.waitForSelector('[data-testid="workspace"]', { timeout: 30000 }) } }
const snapshot = (page) => page.evaluate(() => ({ url: location.href, ids: [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')))].slice(0, 25), tabs: [...document.querySelectorAll('[data-testid="tabstrip"] [role=tab]')].map((t) => t.textContent?.trim().slice(0, 18)) }))

const t1 = await ctx.newPage(); const S1 = wire(t1, 'tab1')
await login(t1); await t1.waitForSelector('[data-testid="dashboard"]', { timeout: 30000 }); await sleep(1500)
await t1.click('[data-testid="nav-products"]'); await t1.waitForSelector('[data-testid="products"]', { timeout: 30000 }); await sleep(800)
console.log('tab1 ready', JSON.stringify(await snapshot(t1)))

const t2 = await ctx.newPage(); const S2 = wire(t2, 'tab2')
await t2.goto(BASE + '/', { waitUntil: 'load' })
await t2.waitForSelector('[data-testid="login"], [data-testid="workspace"]', { timeout: 30000 })
const a1 = S1.loads, a2 = S2.loads
await sleep(12000)
console.log('tab2 after 12s', JSON.stringify(await snapshot(t2)))
console.log('tab1 after 12s', JSON.stringify(await snapshot(t1)))
console.log(JSON.stringify({ tab1: { loads: S1.loads, extraLoads: S1.loads - a1, errors: S1.errors.length, warns: S1.warns.length }, tab2: { loads: S2.loads, extraLoads: S2.loads - a2, errors: S2.errors.length, warns: S2.warns.length } }))
const show = (tag, s) => { for (const e of [...new Set(s.errors)].slice(0, 4)) console.log(`\n[${tag} error] ${e}`); for (const w of [...new Set(s.warns)].slice(0, 4)) console.log(`[${tag} warn] ${w}`) }
show('tab1', S1); show('tab2', S2)
await browser.close()
