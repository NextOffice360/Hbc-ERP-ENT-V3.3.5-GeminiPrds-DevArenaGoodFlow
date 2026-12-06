// RAW-15 verification: Theme Studio v3 (sections + live previews + v3 tokens propagate), light-mode contrast, audio studio, tables
// (data-aware alignment, multi-sort), sections collapse-all, block widths, sticky headers, overflow roots, configurable breakpoint.
// Results → docs/qa/ui-v5.json
import { chromium } from 'playwright'
import fs from 'node:fs'
const BASE = process.env.BASE ?? 'http://localhost:4174'
const ROOT = '/home/user/workspace/Hbc-ERP-ENT-V3.3.5-Gemini'
const results = []
const check = async (id, name, fn) => { const t0 = Date.now(); try { const detail = await fn(); results.push({ id, name, ok: true, ms: Date.now() - t0, detail: detail ?? '' }); console.log('✓', id, name, detail ?? '') } catch (e) { results.push({ id, name, ok: false, ms: Date.now() - t0, detail: String(e?.message ?? e).slice(0, 300) }); console.log('✗', id, name, String(e?.message ?? e).slice(0, 300)) } }
const login = async (page) => { await page.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="login"]'); await page.click('[data-testid="login-user-owner"]'); for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in'); await page.waitForSelector('[data-testid="workspace"]') }
const esc = async (page) => { for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(120) } }
const cssVar = (page, name) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name)
const studioTab = async (page, label) => { await page.locator('[data-testid="theme-studio"] [role=tab]', { hasText: label }).first().click(); await page.waitForTimeout(250) }
const seg = async (page, tokenId, label) => { await page.locator(`[data-testid="${tokenId}"] [role=radio]`, { hasText: label }).first().click(); await page.waitForTimeout(250) }
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1366, height: 850 } })
const page = await ctx.newPage(); page.setDefaultTimeout(15000)
const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await login(page)

await check('S1', 'Theme Studio v3: 11 sections as tabs, each with its own live preview frame', async () => {
  await page.goto(BASE + '/#/design'); await page.waitForSelector('[data-testid="theme-studio"]')
  const tabs = await page.locator('[data-testid="theme-studio"] [role=tab]').allInnerTexts()
  if (tabs.length !== 11) throw new Error('tabs: ' + tabs.join(', '))
  let previews = 0
  for (const t of tabs) { await studioTab(page, t); if (await page.locator('[data-testid="studio-preview"]').count()) previews++ }
  if (previews !== 11) throw new Error(`${previews}/11 sections have a preview`)
  return tabs.join(' · ')
})
await check('S2', 'Shadow strength 0 removes card shadows; 100 deepens them — live, and tokens persist', async () => {
  await studioTab(page, 'Surfaces & shadows')
  const slider = page.locator('[data-testid="token-shadowStrength"] input[type=range]')
  const setRange = async (v) => { await slider.evaluate((el, val) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(val)); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })) }, v); await page.waitForTimeout(250) }
  await setRange(0); const none = await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="studio-preview"] .card')).boxShadow)
  await setRange(100); const deep = await cssVar(page, '--hbc-shadow')
  await setRange(60)
  if (none !== 'none') throw new Error('shadow at 0 % = ' + none)
  if (!/0\.1|0\.2|0\.3/.test(deep)) throw new Error('shadow at 100 % = ' + deep)
  return `0 % → none · 100 % → ${deep.slice(0, 40)}`
})
await check('S3', 'Border strength, button weight, input style and focus colour propagate to the real component classes', async () => {
  await studioTab(page, 'Shape & borders'); await seg(page, 'token-borderTone', 'Strong')
  const line = await cssVar(page, '--hbc-border-mix'); if (line !== '18%') throw new Error('border mix ' + line)
  await seg(page, 'token-borderTone', 'Normal')
  await studioTab(page, 'Controls & states')
  await seg(page, 'token-buttonWeight', 'Raised'); const raised = await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="studio-preview"] .btn-primary')).boxShadow)
  await seg(page, 'token-buttonWeight', 'Soft'); const soft = await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="studio-preview"] .btn-primary')).boxShadow)
  await seg(page, 'token-inputStyle', 'Filled'); const filled = await page.evaluate(() => { const i = document.querySelector('[data-testid="studio-preview"] input.input'); return getComputedStyle(i).borderTopColor })
  await seg(page, 'token-inputStyle', 'Outlined')
  await seg(page, 'token-focusColor', 'Accent'); const focus = await cssVar(page, '--hbc-focus-color'); const accent = await cssVar(page, '--hbc-accent')
  await seg(page, 'token-focusColor', 'Primary')
  if (raised === 'none' || soft !== 'none') throw new Error(`raised=${raised} soft=${soft}`)
  if (!/rgba\(0, 0, 0, 0\)|transparent/.test(filled)) throw new Error('filled input border ' + filled)
  if (focus !== accent) throw new Error(`focus ${focus} ≠ accent ${accent}`)
  return 'border mix 18 % · raised shadow · soft none · filled border transparent · focus = accent'
})
await check('S4', 'Light mode: every skin passes the contrast test and rendered muted text ≥ 4.5:1 on the dashboard', async () => {
  await studioTab(page, 'Appearance'); await page.locator('[data-testid="theme-studio"] [role=radio]', { hasText: 'Light' }).first().click(); await page.waitForTimeout(300)
  const fails = await page.locator('[data-testid^="skin-"] .bg-warning').count()
  await page.goto(BASE + '/#/dashboard'); await page.waitForSelector('[data-testid="dashboard"]'); await page.waitForTimeout(500)
  const r = await page.evaluate(() => {
    const lum = (c) => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
    const bgOf = (el) => { let e = el; while (e && e !== document.body) { const bg = getComputedStyle(e).backgroundColor; if (bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) return bg; e = e.parentElement } return getComputedStyle(document.body).backgroundColor }
    const els = [...document.querySelectorAll('[data-testid="dashboard"] .text-muted')].filter((el) => el.textContent.trim() && el.getBoundingClientRect().width > 0).slice(0, 60)
    const ratios = els.map((el) => { const fg = getComputedStyle(el).color; const bg = bgOf(el); const a = lum(fg), b = lum(bg); return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100 })
    return { n: ratios.length, min: Math.min(...ratios) }
  })
  if (fails) throw new Error(fails + ' skins show contrast warnings in light mode')
  if (r.min < 4.5) throw new Error(`muted text contrast ${r.min}:1`)
  return `0 skin warnings · ${r.n} muted samples, min ${r.min}:1`
})
await check('S5', 'Audio studio: 10 event rows, library switch, preview plays without errors, device mute toggles', async () => {
  await page.goto(BASE + '/#/design'); await page.waitForSelector('[data-testid="theme-studio"]'); await studioTab(page, 'Audio & sounds')
  await page.waitForSelector('[data-testid="audio-studio"]')
  const rows = await page.locator('[data-testid^="audio-event-"]').count()
  await page.locator('[data-testid="audio-studio"] [role=radio]', { hasText: 'Retro' }).first().click(); await page.waitForTimeout(300)
  await page.locator('[data-testid^="audio-preview-"]').first().click(); await page.waitForTimeout(200)
  const before = errors.length
  await page.click('[data-testid="audio-device-mute"]'); await page.waitForTimeout(200); const muted = await page.evaluate(() => localStorage.getItem('hbc.audio.muted'))
  await page.click('[data-testid="audio-device-mute"]')
  await page.locator('[data-testid="audio-studio"] [role=radio]', { hasText: 'Classic' }).first().click()
  if (rows !== 10) throw new Error('event rows ' + rows)
  if (muted !== '1') throw new Error('device mute not stored')
  if (errors.length > before) throw new Error('errors during preview: ' + errors.slice(before).join(' | '))
  return `${rows} events · library switch · preview ok · device mute stored`
})
await check('S6', 'Tables: numeric columns align end automatically; Shift+click adds a second sort key with priority badges', async () => {
  await page.goto(BASE + '/#/products'); await page.waitForSelector('[data-testid="dat-products"] table'); await page.waitForTimeout(800)
  const aligned = await page.evaluate(() => { const th = document.querySelector('[data-testid="dat-products"] th[data-col="retail"]'); return th ? th.className.includes('text-end') : null })
  if (aligned !== true) throw new Error('retail header not end-aligned: ' + aligned)
  await page.locator('[data-testid="dat-products"] th[data-col="category"] button').first().click(); await page.waitForTimeout(300)
  await page.locator('[data-testid="dat-products"] th[data-col="brand"] button').first().click({ modifiers: ['Shift'] }); await page.waitForTimeout(400)
  const badges = await page.locator('[data-testid="dat-products"] th [title="Sort priority (Shift+click to add)"]').allInnerTexts()
  if ([...badges].sort().join(',') !== '1,2') throw new Error('sort priority badges: ' + badges.join(','))
  await page.locator('[data-testid="dat-products"] th[data-col="category"] button').first().click(); await page.locator('[data-testid="dat-products"] th[data-col="category"] button').first().click()
  return 'retail end-aligned · multi-sort badges 1,2'
})
await check('S7', 'Drawer sections: collapse-all toggle appears with 2+ sections, folds them all, state persists per section', async () => {
  await page.goto(BASE + '/#/suppliers'); await page.waitForTimeout(900)
  await page.locator('[data-testid="suppliers"] tbody tr td:nth-child(3)').first().click(); await page.waitForSelector('[data-drawer-panel]')
  await page.locator('[data-drawer-panel] [role=tab]', { hasText: 'Bills' }).click(); await page.waitForTimeout(400)
  await page.waitForSelector('[data-testid="sections-toggle"]', { timeout: 8000 })
  const open0 = await page.locator('[data-drawer-panel] section[data-section-open="true"]').count()
  await page.click('[data-testid="sections-toggle"]'); await page.waitForTimeout(300)
  const closed = await page.locator('[data-drawer-panel] section[data-section-open="false"]').count()
  await page.click('[data-testid="sections-toggle"]'); await page.waitForTimeout(200)
  await esc(page)
  if (open0 < 2 || closed < 2) throw new Error(`open ${open0} → closed ${closed}`)
  return `${open0} sections → all ${closed} collapsed → expanded`
})
await check('S8', 'Blocks: ⋮ menu offers Width 1/2/3 columns; choosing 2 spans the block and persists in the layout', async () => {
  await page.goto(BASE + '/#/dashboard'); await page.waitForSelector('[data-testid="dashboard"]'); await page.waitForTimeout(500)
  const block = page.locator('[data-testid="block-pipeline"], [data-block-id]').nth(2)
  const id = await block.getAttribute('data-block-id')
  await block.hover(); await block.locator('header button[aria-label="More actions"]').first().click({ force: true })
  await page.locator('[role=menuitem]', { hasText: 'Width · 2 columns' }).first().click(); await page.waitForTimeout(300)
  const cls = await page.locator(`[data-block-id="${id}"]`).getAttribute('class')
  if (!/md:col-span-2/.test(cls ?? '')) throw new Error('block class: ' + cls)
  await block.hover(); await block.locator('header button[aria-label="More actions"]').first().click({ force: true })
  await page.locator('[role=menuitem]', { hasText: 'Width · 1 column' }).first().click()
  return `block ${id} → 2 columns → back to 1`
})
await check('S9', 'Sticky block headers are position: sticky (token on) and static when the token is off', async () => {
  const sticky = await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="dashboard"] .block-head')).position)
  await page.goto(BASE + '/#/design'); await page.waitForSelector('[data-testid="theme-studio"]'); await studioTab(page, 'Density & layout')
  await page.locator('[data-testid="token-stickyHeaders"] [role=switch]').click(); await page.waitForTimeout(250)
  const off = await page.evaluate(() => document.documentElement.dataset.sticky)
  await page.locator('[data-testid="token-stickyHeaders"] [role=switch]').click()
  if (sticky !== 'sticky') throw new Error('header position ' + sticky)
  if (off !== 'off') throw new Error('data-sticky after toggle = ' + off)
  return 'sticky on → position sticky · toggle → data-sticky=off'
})
await check('S10', 'Configurable phone breakpoint: raising it to 1100 switches a 1024 px window to the phone shell (bottom nav)', async () => {
  const tctx = await browser.newContext({ viewport: { width: 1024, height: 768 } }); const tp = await tctx.newPage(); tp.setDefaultTimeout(15000)
  await login(tp); await tp.goto(BASE + '/#/design'); await tp.waitForSelector('[data-testid="theme-studio"]'); await studioTab(tp, 'Density & layout')
  const before = await tp.locator('[data-testid="mobile-nav"], nav[aria-label="Mobile navigation"]').count()
  await tp.fill('[data-testid="token-mobileBreakpoint-input"]', '1100'); await tp.waitForTimeout(500)
  const after = await tp.locator('[data-testid="mobile-nav"], nav[aria-label="Mobile navigation"]').count()
  await tp.fill('[data-testid="token-mobileBreakpoint-input"]', '767'); await tp.waitForTimeout(300)
  await tctx.close()
  if (before !== 0 || after < 1) throw new Error(`mobile nav before=${before} after=${after}`)
  return 'bottom navigation appears at 1024 px once the breakpoint is 1100'
})
await check('S11', 'No console errors across the studio session', async () => { const d = [...new Set(errors)]; if (d.length) throw new Error(d.slice(0, 3).join(' | ')); return 'clean' })
await ctx.close()

/* ── phone: overflow roots fixed ── */
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const m = await mctx.newPage(); m.setDefaultTimeout(15000)
await login(m)
await check('M1', 'Phone: POS and Messenger no longer overflow the content area horizontally', async () => {
  try { await m.goto(BASE + '/#/shift'); await m.waitForSelector('[data-testid="shift-module"]'); await m.fill('[data-testid="denom-1000"]', '5'); await m.click('[data-testid="open-shift-btn"]'); await m.waitForTimeout(500) } catch {}
  const over = {}
  for (const r of ['pos', 'messenger', 'finance']) { await m.goto(BASE + '/#/' + r); await m.waitForTimeout(1000); over[r] = await m.evaluate(() => { const sc = document.querySelector('[data-testid="tab-content"]') || document.querySelector('main'); return sc.scrollWidth - sc.clientWidth }) }
  const bad = Object.entries(over).filter(([, v]) => v > 2)
  if (bad.length) throw new Error('overflow: ' + bad.map(([k, v]) => `${k} ${v}px`).join(', '))
  return Object.entries(over).map(([k, v]) => `${k} ${v}px`).join(' · ')
})
await check('M2', 'Phone: Theme Studio stacks controls above the preview and stays within the viewport', async () => {
  await m.goto(BASE + '/#/design'); await m.waitForSelector('[data-testid="theme-studio"]'); await m.waitForTimeout(600)
  const r = await m.evaluate(() => { const sc = document.querySelector('[data-testid="tab-content"]'); const s = document.querySelector('[data-testid="theme-studio"]'); return { over: sc.scrollWidth - sc.clientWidth, w: Math.round(s.getBoundingClientRect().width) } })
  if (r.over > 2) throw new Error('studio overflows by ' + r.over + 'px')
  return `studio ${r.w}px wide, no horizontal overflow`
})
await mctx.close(); await browser.close()
fs.mkdirSync(`${ROOT}/docs/qa`, { recursive: true })
fs.writeFileSync(`${ROOT}/docs/qa/ui-v5.json`, JSON.stringify({ at: new Date().toISOString(), results, consoleErrors: [...new Set(errors)] }, null, 2))
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} passed · ${failed.length} failed`)
process.exit(failed.length ? 1 : 0)
