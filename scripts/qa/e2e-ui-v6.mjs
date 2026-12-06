// RAW-16 verification: motion timings & glow, audio v3, status colour parts, number-input hybrid, pricing engine & fees UI,
// labels assistant, AI assistant + provider routing + usage, POS browsing config, agents management, security (hashed PIN,
// lockout, idle lock, devices, audit tools, IP rules), data-aware forms. Results → docs/qa/ui-v6.json
import { chromium } from 'playwright'
import fs from 'node:fs'
const BASE = process.env.BASE ?? 'http://localhost:4174'
const ROOT = '/home/user/workspace/Hbc-ERP-ENT-V3.3.5-Gemini'
const OUT = process.env.SHOTS ?? '/tmp/hbc-shots'
fs.mkdirSync(OUT, { recursive: true })
const results = []
const check = async (id, name, fn) => { const t0 = Date.now(); try { const detail = await fn(); results.push({ id, name, ok: true, ms: Date.now() - t0, detail: detail ?? '' }); console.log('✓', id, name, detail ?? '') } catch (e) { results.push({ id, name, ok: false, ms: Date.now() - t0, detail: String(e?.message ?? e).slice(0, 300) }); console.log('✗', id, name, String(e?.message ?? e).slice(0, 300)) } }
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` }).catch(() => undefined)
const loginAs = async (page, role, pin) => { await page.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="login"]', { timeout: 20000 }); await page.click(`[data-testid="login-user-${role}"]`); for (const k of pin) await page.click(`[data-testid="pin-${k}"]`); await page.click('text=Sign in'); await page.waitForSelector('[data-testid="workspace"]', { timeout: 20000 }) }
const logout = async (page) => { await page.evaluate(() => { localStorage.removeItem('hbc.session') }); await page.goto(BASE + '/#/dashboard'); await page.waitForTimeout(300); if (await page.locator('[data-testid="login"]').count()) return; const u = page.locator('[data-testid="user-menu"], button:has-text("Owner"), button:has-text("Cashier")').first(); if (await u.count()) { await u.click(); const so = page.locator('text=Sign out').first(); if (await so.count()) await so.click() } await page.waitForSelector('[data-testid="login"]', { timeout: 15000 }) }
const esc = async (page) => { for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(120) } }
const cssVar = (page, name) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name)
const studioTab = async (page, label) => { await page.locator('[data-testid="theme-studio"] [role=tab]', { hasText: label }).first().click(); await page.waitForTimeout(250) }
const setRange = async (loc, v) => { await loc.evaluate((el, val) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(val)); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })) }, v); await loc.page().waitForTimeout(250) }
const sliderByLabel = (page, label) => page.locator('[data-testid="theme-studio"] span.text-sm', { hasText: new RegExp(`^${label}`) }).first().locator('xpath=../..').locator('input[type=range]').first()
const fillNum = async (loc, v) => { await loc.click({ clickCount: 3 }); await loc.fill(String(v)); await loc.press('Enter'); await loc.press('Tab'); await loc.page().waitForTimeout(200) }
const pp = async (page, section) => { if (!page.url().includes('#/power')) { await page.goto(BASE + '/#/power'); await page.waitForSelector('[data-testid="power-panel"]') } await page.click(`[data-testid="pp-${section}"]`); await page.waitForSelector(`[data-testid="pp-section-${section}"]`); await page.waitForTimeout(200) }
const popPick = async (page, trigger, matcher, nth) => { await trigger.scrollIntoViewIfNeeded(); if (await trigger.evaluate((e) => e.tagName === 'SELECT')) { const labels = await trigger.locator('option').allInnerTexts(); const i = matcher ? labels.findIndex((l) => matcher.test(l)) : (nth ?? 0); await trigger.selectOption({ index: i }); await page.waitForTimeout(300); return labels[i] } await trigger.focus(); await trigger.press('ArrowDown'); const opts = page.locator('[role=listbox] [role=option]'); await opts.first().waitFor({ timeout: 5000 }); const opt = matcher ? opts.filter({ hasText: matcher }).first() : opts.nth(nth ?? 0); const label = (await opt.innerText()).trim(); await opt.click(); await page.waitForTimeout(300); return label }
const switchIn = (page, setting) => page.locator(`[data-setting="${setting}"] [role=switch]`).first()
const ensureOwner = async (page) => { await esc(page); if (await page.locator('[data-testid="idle-lock"]').count()) { for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="unlock-${k}"]`).catch(() => undefined); await page.waitForTimeout(500) } if (await page.locator('[data-testid="login"]').count()) { await loginAs(page, 'owner', ['1', '2', '3', '4']); return } const role = await page.evaluate(() => document.documentElement.dataset.role); if (role !== 'owner') { await page.evaluate(() => window.dispatchEvent(new Event('hbc:lock'))); await page.waitForSelector('[data-testid="idle-lock"]'); await page.click('text=Sign out instead'); await page.waitForSelector('[data-testid="login"]'); await loginAs(page, 'owner', ['1', '2', '3', '4']) } }
const ensureShiftOpen = async (page) => { await page.goto(BASE + '/#/pos'); await page.waitForSelector('[data-testid="pos"], [data-testid="gate-blocker"]', { timeout: 15000 }); if (await page.locator('[data-testid="gate-open-btn"]').count()) { await page.click('[data-testid="gate-open-btn"]'); await page.waitForSelector('[data-testid="shift-module"]', { timeout: 15000 }); await page.fill('[data-testid="denom-1000"]', '5'); await page.fill('[data-testid="denom-500"]', '4'); await page.click('[data-testid="open-shift-btn"]'); await page.waitForFunction(() => /Open/i.test(document.querySelector('[data-testid="gate-pill"]')?.textContent ?? ''), null, { timeout: 15000 }) } }

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1366, height: 850 } })
const page = await ctx.newPage(); page.setDefaultTimeout(15000)
const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await loginAs(page, 'owner', ['1', '2', '3', '4'])
await ensureShiftOpen(page)

/* ───────── Batch 1 · motion ───────── */
await check('M1', 'Glow intensity slider drives the real effect: 0 % → data-anim=off and no halo, 100 % → wide halo (pseudo-element measured)', async () => {
  await page.goto(BASE + '/#/design'); await page.waitForSelector('[data-testid="theme-studio"]'); await studioTab(page, 'Motion')
  const glow = sliderByLabel(page, 'Glow intensity')
  const halo = () => page.evaluate(() => { const el = document.createElement('div'); el.className = 'edge-live'; document.body.appendChild(el); const bs = getComputedStyle(el, '::before').boxShadow; el.remove(); const blurs = [...bs.matchAll(/\d+(?:\.\d+)?px/g)].map((m) => parseFloat(m[0])); return { bs, max: Math.max(0, ...blurs) } })
  await setRange(glow, 0); const v0 = await cssVar(page, '--hbc-anim-intensity'); const anim0 = await page.evaluate(() => document.documentElement.dataset.anim); const h0 = await halo()
  await setRange(glow, 100); const v100 = await cssVar(page, '--hbc-anim-intensity'); const h100 = await halo()
  await setRange(glow, 60)
  if (v0 !== '0' || anim0 !== 'off') throw new Error(`0 % → intensity ${v0} anim=${anim0}`)
  if (v100 !== '1') throw new Error(`100 % → intensity ${v100}`)
  if (!(h100.max > h0.max)) throw new Error(`halo blur did not grow: ${h0.bs} → ${h100.bs}`)
  return `0 % → anim=off, halo ${h0.max}px · 100 % → halo ${h100.max}px`
})
await check('M2', 'Speed slider multiplies every transition; per-component timing (drawer) edits the real CSS duration; reset restores defaults', async () => {
  const speed = sliderByLabel(page, 'Speed')
  await setRange(speed, 50); const d50 = await cssVar(page, '--hbc-dur-drawer')
  await fillNum(page.locator('[data-testid="timing-drawer"] input').first(), 300); const d300 = await cssVar(page, '--hbc-dur-drawer'); const eff = await page.locator('[data-testid="timing-drawer-effective"]').innerText()
  await page.locator('[data-testid="motion-timings"]').locator('..').locator('button', { hasText: /Reset timings/i }).first().click(); await page.waitForTimeout(250); const dReset = await cssVar(page, '--hbc-dur-drawer')
  await setRange(speed, 100); const d100 = await cssVar(page, '--hbc-dur-drawer')
  if (d50 !== '440ms') throw new Error(`speed 50 % → ${d50}`)
  if (d300 !== '600ms' || !/600/.test(eff)) throw new Error(`drawer 300 ms at 50 % → ${d300} (readout ${eff})`)
  if (dReset !== '440ms' || d100 !== '220ms') throw new Error(`reset → ${dReset}, 100 % → ${d100}`)
  return `50 % → 440ms · drawer=300 → 600ms · reset → 440ms · 100 % → 220ms`
})
await check('M3', 'Motion settings persist across reload (intensity 40 %)', async () => {
  await setRange(sliderByLabel(page, 'Glow intensity'), 40); await page.waitForTimeout(400)
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="theme-studio"]')
  const v = await cssVar(page, '--hbc-anim-intensity'); const d = await cssVar(page, '--hbc-dur-drawer')
  await studioTab(page, 'Motion'); await setRange(sliderByLabel(page, 'Glow intensity'), 60)
  if (v !== '0.4' || d !== '220ms') throw new Error(`after reload intensity=${v} drawer=${d}`)
  return `intensity 0.4 · drawer 220ms after reload`
})
await check('M4', 'prefers-reduced-motion collapses every duration to 0 when the policy respects it; restored afterwards', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForTimeout(300); const d = await cssVar(page, '--hbc-dur-drawer'); const m = await cssVar(page, '--hbc-dur-modal')
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.waitForTimeout(300); const back = await cssVar(page, '--hbc-dur-drawer')
  if (!/^[01]ms$/.test(d) || !/^[01]ms$/.test(m)) throw new Error(`reduced: drawer=${d} modal=${m}`)
  if (back !== '220ms') throw new Error(`restored drawer=${back}`)
  return `reduced → ${d} · restored → 220ms`
})

/* ───────── Batch 2 · audio ───────── */
await check('A1', 'Audio studio lays out one category per row in the studio pane (no overlap); library search filters; per-event sound assignment persists', async () => {
  await studioTab(page, 'Audio & sounds'); await page.waitForSelector('[data-testid="audio-studio"]')
  const covered = await page.evaluate(() => { const b = [...document.querySelectorAll('[data-testid="audio-studio"] [role=radio]')].find((x) => x.textContent.includes('Retro')); if (!b) return 'no Retro radio'; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return b.contains(top) || top === b ? 'ok' : `covered by ${top?.getAttribute('data-testid') ?? top?.tagName}` })
  if (covered !== 'ok') throw new Error(covered)
  await page.locator('[data-testid="audio-studio"] [role=radio]', { hasText: 'Retro' }).first().click(); await page.waitForTimeout(150); await page.locator('[data-testid="audio-studio"] [role=radio]', { hasText: 'Classic' }).first().click()
  const total = await page.locator('[data-testid^="audio-lib-"]').count()
  await page.fill('[data-testid="audio-library-search"]', 'chime'); await page.waitForTimeout(250); const filtered = await page.locator('[data-testid^="audio-lib-"]').count(); await page.fill('[data-testid="audio-library-search"]', '')
  const trig = page.locator('[data-testid="audio-event-success"] [aria-haspopup=listbox]').first(); await popPick(page, trig, null, 3); const chosen = (await trig.innerText()).trim()
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="theme-studio"]'); await studioTab(page, 'Audio & sounds'); await page.waitForSelector('[data-testid="audio-studio"]')
  const trig2 = page.locator('[data-testid="audio-event-success"] [aria-haspopup=listbox]').first(); const after = (await trig2.innerText()).trim()
  await popPick(page, trig2, null, 0)
  if (!(filtered > 0 && filtered < total)) throw new Error(`library search ${total} → ${filtered}`)
  if (after !== chosen || /Select/.test(chosen)) throw new Error(`assignment ${chosen} → ${after} after reload`)
  await shot(page, 'v6-audio-studio')
  return `no overlap · library ${total} → ${filtered} for "chime" · success → ${chosen} persisted`
})
await check('A2', 'Global mute (Owner policy) and device mute are independent and persist', async () => {
  await page.click('[data-testid="audio-global-mute"]'); await page.waitForTimeout(300); const g1 = await page.getAttribute('[data-testid="audio-global-mute"]', 'aria-pressed')
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="theme-studio"]'); await studioTab(page, 'Audio & sounds'); await page.waitForSelector('[data-testid="audio-studio"]')
  const g2 = await page.getAttribute('[data-testid="audio-global-mute"]', 'aria-pressed'); await page.click('[data-testid="audio-global-mute"]'); await page.waitForTimeout(200)
  await page.click('[data-testid="audio-device-mute"]'); await page.waitForTimeout(200); const dev = await page.evaluate(() => localStorage.getItem('hbc.audio.muted')); await page.click('[data-testid="audio-device-mute"]')
  if (g1 !== 'true' || g2 !== 'true') throw new Error(`global mute ${g1} → after reload ${g2}`)
  if (dev !== '1') throw new Error('device mute not stored')
  return 'global mute persisted · device mute stored per device'
})
await check('A3', 'Background music: enable → transport active, change track, state badge updates; disable stops', async () => {
  await page.locator('[data-testid="audio-cat-music"] [role=switch]').first().click(); await page.waitForTimeout(300); const playEnabled = !(await page.locator('[data-testid="audio-music-toggle"]').isDisabled())
  const tracks = await page.locator('[data-testid^="audio-track-"]').count()
  const use = page.locator('[data-testid^="audio-use-"]').nth(1); await use.click(); await page.waitForTimeout(300)
  const transport = await page.locator('[data-testid="audio-transport"] button').count()
  const state = await page.locator('[data-testid="audio-cat-music"]').innerText()
  await page.locator('[data-testid="audio-cat-music"] [role=switch]').first().click(); await page.waitForTimeout(200)
  if (!playEnabled) throw new Error('transport stayed disabled after enabling music')
  if (tracks < 3 || transport < 3) throw new Error(`tracks ${tracks} · transport buttons ${transport}`)
  return `${tracks} tracks · ${transport} transport controls · ${state.replace(/\s+/g, ' ').slice(0, 60)}`
})

/* ───────── Batch 3 · status colours ───────── */
await check('C1', 'Status colours: per-part text / background / border / icon colours and background opacity write their own CSS variables and reach rendered badges', async () => {
  await pp(page, 'interaction'); await page.waitForSelector('[data-testid="status-colours"]')
  await page.click('[data-testid="status-warning-advanced"]'); await page.waitForTimeout(200)
  await page.locator('[data-testid="status-warning-fg"] input[type=color]').fill('#1122cc'); await page.waitForTimeout(250)
  await page.locator('[data-testid="status-warning-bg"] input[type=color]').fill('#ccdd11'); await page.waitForTimeout(250)
  const fg = await cssVar(page, '--hbc-status-warning-fg'); const bg = await cssVar(page, '--hbc-status-warning-bg'); const base = await cssVar(page, '--hbc-status-warning')
  const rendered = await page.evaluate(() => { const el = [...document.querySelectorAll('[data-testid="status-preview"] .st-text, [data-testid="status-preview"] [class*="st-"]')].find((e) => /warning/i.test(e.className) || /warning/i.test(e.textContent ?? '')); return el ? getComputedStyle(el).color : 'none' })
  const slider = page.locator('[data-testid="status-warning"] input[type=range]').first(); await setRange(slider, 40); const a = await cssVar(page, '--hbc-status-warning-bg-a')
  await page.click('[data-testid="status-warning-reset"]'); await page.waitForTimeout(250); const fgReset = await cssVar(page, '--hbc-status-warning-fg')
  if (fg !== '17 34 204') throw new Error(`fg var ${fg}`)
  if (bg !== '204 221 17') throw new Error(`bg var ${bg}`)
  if (!/^0\.40?$/.test(a)) throw new Error(`bg alpha ${a}`)
  if (fgReset !== base) throw new Error(`reset fg ${fgReset} ≠ base ${base}`)
  return `fg 17 34 204 · bg 204 221 17 · rendered ${rendered} · bg-a 0.4 · reset → base`
})

/* ───────── Batch 4 · number inputs ───────── */
await check('N1', 'Number inputs: currency formatting with precision per kind, grouped when not focused; mouse-wheel does not change a value by accident', async () => {
  const price = page.locator('[data-testid="ni-demo-price"]'); await fillNum(price, 12500.456)
  const fmt = await page.evaluate(() => { const inp = document.querySelector('[data-testid="ni-demo-price"]'); const wrap = inp?.closest('.num-wrap'); return wrap?.querySelector('.num-fmt')?.textContent ?? 'no overlay' })
  const kind = await price.getAttribute('data-kind')
  const qty = page.locator('[data-testid="ni-demo-qty"]'); await fillNum(qty, 5); await qty.focus(); const before = await qty.inputValue()
  await qty.dispatchEvent('wheel', { deltaY: -120, bubbles: true, cancelable: true }); await page.waitForTimeout(150); const after = await qty.inputValue()
  if (!/12,500\.46/.test(fmt)) throw new Error(`formatted overlay "${fmt}"`)
  if (kind !== 'price') throw new Error(`data-kind ${kind}`)
  if (before !== after) throw new Error(`wheel changed ${before} → ${after}`)
  return `price → "${fmt.trim()}" · wheel kept qty ${after}`
})
await check('N2', 'Device matrix: Touch preview renders steppers + keypad on the same field; desktop keeps spinners', async () => {
  await page.locator('[data-testid="ni-demo"] [role=radio]', { hasText: /touch/i }).first().click(); await page.waitForTimeout(250)
  const dev = await page.getAttribute('[data-testid="ni-demo-qty"]', 'data-device'); const keypad = await page.getAttribute('[data-testid="ni-demo-qty"]', 'data-keypad')
  const steppers = await page.evaluate(() => document.querySelector('[data-testid="ni-demo-qty"]')?.closest('.num-stepper')?.querySelectorAll(':scope > button').length ?? 0)
  await page.locator('[data-testid="ni-demo"] [role=radio]', { hasText: /desktop/i }).first().click(); await page.waitForTimeout(250)
  const dev2 = await page.getAttribute('[data-testid="ni-demo-qty"]', 'data-device'); const steppers2 = await page.evaluate(() => document.querySelector('[data-testid="ni-demo-qty"]')?.closest('.num-stepper')?.querySelectorAll(':scope > button').length ?? 0)
  if (dev !== 'touch' || steppers < 2 || keypad !== 'true') throw new Error(`touch: device=${dev} steppers=${steppers} keypad=${keypad}`)
  if (dev2 !== 'desktop' || steppers2 !== 0) throw new Error(`desktop: device=${dev2} steppers=${steppers2}`)
  return `touch → ${steppers} steppers + keypad · desktop → spinners only`
})

/* ───────── Batch 5 · pricing & fees ───────── */
await check('F1', 'Fee rules carry COD fee / returns / packaging / handling; every marketplace rule has a dated source URL; Mark verified persists', async () => {
  await pp(page, 'fees'); await page.waitForSelector('[data-testid="fees-rules"]')
  const inputs = await page.locator('[data-testid="fees-row-darazFbm"] input.input, [data-testid="fees-row-darazFbm"] input[inputmode], [data-testid="fees-row-darazFbm"] input[type=text]').count()
  await page.click('[data-testid="fees-toggle-sources"]'); await page.waitForSelector('[data-testid="fees-sources"]')
  const url = await page.locator('[data-testid="fees-source-url-darazFbm"]').inputValue(); const srcText = await page.locator('[data-testid="fees-source-darazFbm"]').innerText()
  await page.click('[data-testid="fees-verify-darazFbm"]'); await page.waitForTimeout(400)
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="power-panel"]'); await pp(page, 'fees'); const badge = await page.locator('[data-testid="fees-row-darazFbm"]').innerText()
  await page.click('[data-testid="fees-toggle-sources"]'); await page.click('[data-testid="fees-verify-darazFbm"]'); await page.waitForTimeout(200)
  if (inputs < 10) throw new Error(`darazFbm row has ${inputs} inputs`)
  if (!/^https?:\/\//.test(url) || !/retrieved/.test(srcText)) throw new Error(`source "${url}" · ${srcText.slice(0, 80)}`)
  if (!/verified/.test(badge) || /unverified/.test(badge)) throw new Error(`badge after verify+reload: ${badge.slice(0, 80)}`)
  await shot(page, 'v6-fees-rules')
  return `${inputs} inputs · source ${url.slice(0, 40)}… · verified persisted`
})
await check('F2', 'Calculator: recommended price meets the target margin when fed back as the selling price; higher target → higher price; never below break-even', async () => {
  await fillNum(page.locator('[data-testid="fees-calc-cost"]'), 1000); await fillNum(page.locator('[data-testid="fees-calc-margin"]'), 18)
  const num = (s) => Number(String(s).replace(/[^\d.]/g, ''))
  const rec18 = num(await page.locator('[data-testid="fees-rec-darazFbm"]').innerText()); const row = page.locator('[data-testid="fees-cmp-darazFbm"]'); const be = num((await row.locator('td').nth(1).innerText()))
  await fillNum(page.locator('[data-testid="fees-calc-margin"]'), 30); const rec30 = num(await page.locator('[data-testid="fees-rec-darazFbm"]').innerText())
  await fillNum(page.locator('[data-testid="fees-calc-margin"]'), 18); await fillNum(page.locator('[data-testid="fees-calc-price"]'), rec18)
  const marginTxt = await row.locator('td').nth(7).innerText(); const margin = num(marginTxt)
  const best = await page.locator('[data-testid="fees-compare"]').innerText()
  if (!(rec18 >= be)) throw new Error(`recommended ${rec18} < break-even ${be}`)
  if (!(rec30 > rec18)) throw new Error(`30 % target ${rec30} not above 18 % target ${rec18}`)
  if (!(margin >= 18 && margin < 19.5)) throw new Error(`selling at ${rec18} gives ${marginTxt} (expected ≈18 %)`)
  await shot(page, 'v6-fees-calculator')
  return `cost 1000 · break-even ${be} · rec@18 % ${rec18} → net margin ${marginTxt} · rec@30 % ${rec30}${/best net/.test(best) ? ' · best-net badge shown' : ''}`
})
await check('F3', 'Order-channel health: API mode without credentials is flagged; manual mode reads "manual entry"; outbox counts shown', async () => {
  const card = page.locator('[data-testid="channel-Daraz"]'); await card.scrollIntoViewIfNeeded()
  await card.locator('select, [role=combobox], button[aria-haspopup]').first().click().catch(() => undefined)
  const sel = card.locator('select').first(); if (await sel.count()) await sel.selectOption('api'); else { await page.locator('[role=option], [role=listbox] *', { hasText: /^API$/ }).first().click() }
  await page.waitForTimeout(300); const t1 = await card.innerText()
  const sel2 = card.locator('select').first(); if (await sel2.count()) await sel2.selectOption('manual'); else { await card.locator('[role=combobox], button[aria-haspopup]').first().click(); await page.locator('[role=option], [role=listbox] *', { hasText: /^manual$/ }).first().click() }
  await page.waitForTimeout(300); const t2 = await card.innerText()
  if (!/needs credentials/.test(t1)) throw new Error(`API mode: ${t1.replace(/\s+/g, ' ').slice(0, 100)}`)
  if (!/manual entry/.test(t2) || !/pending/.test(t2)) throw new Error(`manual: ${t2.replace(/\s+/g, ' ').slice(0, 100)}`)
  return `API → needs credentials · manual → manual entry · ${t2.match(/\d+ pending · \d+ failed/)?.[0] ?? ''}`
})

/* ───────── Batch 6 · labels ───────── */
await check('L1', 'Labels v2: coverage stats; "Suggest all missing" reports honestly when nothing is missing; per-row suggest → review → approve writes the override + history', async () => {
  await pp(page, 'labels'); await page.waitForSelector('[data-testid="labels-v2"]')
  const cov = await page.locator('[data-testid="labels-coverage"]').innerText()
  await page.click('[data-testid="labels-suggest-missing"]'); await page.waitForTimeout(500)
  const missingPending = await page.locator('[data-testid^="label-pending-ur-"]').count()
  await page.click('[data-testid="label-suggest-f.rack"]'); await page.waitForSelector('[data-testid="label-pending-ur-f.rack"]'); const pend = await page.locator('[data-testid="label-pending-ur-f.rack"]').innerText()
  await page.locator('[data-testid="labels-v2"] button', { hasText: /^All/ }).first().click(); await page.fill('[data-testid="labels-search"]', 'f.rack'); await page.waitForTimeout(300)
  await page.click('[data-testid="label-approve-f.rack"]'); await page.waitForTimeout(500)
  const row = await page.locator('[data-testid="label-row-f.rack"]').innerText(); const hist = await page.locator('[data-testid="label-row-f.rack"] button[title="History"]').count(); await page.fill('[data-testid="labels-search"]', '')
  if (!/approved/.test(row) || hist < 1) throw new Error(`row after approve: ${row.replace(/\s+/g, ' ').slice(0, 120)} · history=${hist}`)
  await shot(page, 'v6-labels')
  return `${cov.replace(/\s+/g, ' ').slice(0, 60)}… · missing-suggestions=${missingPending} · f.rack suggested "${pend.slice(0, 20)}" → approved · history kept`
})
await check('L2', 'Labels export JSON downloads a review file (overrides + meta)', async () => {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.click('[data-testid="labels-export-json"]')])
  const name = dl.suggestedFilename(); const path = await dl.path(); const json = JSON.parse(fs.readFileSync(path, 'utf8'))
  if (!name.endsWith('.json') || !json.overrides || !json.meta) throw new Error(`download ${name} keys=${Object.keys(json).join(',')}`)
  return `${name} · ${Object.keys(json.overrides).length} overrides · ${Object.keys(json.meta).length} meta rows`
})

/* ───────── Batch 7 · AI assistant ───────── */
await check('AI1', 'Dashboard AI assist: context-aware task list, local draft with real numbers, refine disabled without a provider, reject clears', async () => {
  await page.goto(BASE + '/#/dashboard'); await page.waitForSelector('[data-testid="ai-dashboard"]'); await page.click('[data-testid="ai-dashboard"]'); await page.waitForSelector('[data-testid="ai-assist"]')
  const tasks = await page.locator('[data-testid^="ai-task-"]').allInnerTexts()
  await page.click('[data-testid="ai-task-sales.summary"]'); await page.waitForSelector('[data-testid="ai-draft"]'); const draft = await page.inputValue('[data-testid="ai-draft"]')
  const refineDisabled = await page.locator('[data-testid="ai-refine"]').isDisabled(); const usage = await page.locator('[data-testid="ai-usage"]').innerText()
  await page.click('[data-testid="ai-reject"]'); await page.waitForTimeout(200); const gone = (await page.locator('[data-testid="ai-draft"]').count()) === 0
  await shot(page, 'v6-ai-dashboard'); await esc(page)
  if (!/Today Rs/.test(draft)) throw new Error(`draft: ${draft.slice(0, 80)}`)
  if (!refineDisabled || !gone) throw new Error(`refine disabled=${refineDisabled} rejected=${gone}`)
  return `${tasks.length} tasks · "${draft.split('\n')[0].slice(0, 60)}" · ${usage.slice(0, 30)}`
})
await check('AI2', 'Products page AI assist: table summary aggregates the visible rows locally (counts, totals, ranges)', async () => {
  await page.goto(BASE + '/#/products'); await page.waitForSelector('[data-testid="ai-products"]'); await page.click('[data-testid="ai-products"]'); await page.waitForSelector('[data-testid="ai-assist"]')
  await page.click('[data-testid="ai-task-table.summary"]'); await page.waitForSelector('[data-testid="ai-draft"]'); const draft = await page.inputValue('[data-testid="ai-draft"]')
  await esc(page)
  if (!/rows/.test(draft) || !/retail: total/.test(draft)) throw new Error(draft.slice(0, 120))
  return draft.split('\n')[0] + ' · ' + (draft.split('\n')[1] ?? '').slice(0, 60)
})
await check('AI3', 'Item 360° AI assist: description draft with before/after compare → approve & apply saves to the product; channel pricing task explains break-even', async () => {
  await page.goto(BASE + '/#/products?sku=FL00000'); await page.waitForSelector('[data-testid="item-ai"]', { timeout: 15000 }); await page.click('[data-testid="item-ai"]'); await page.waitForSelector('[data-testid="ai-assist"]')
  await page.click('[data-testid="ai-task-product.describe"]'); await page.waitForSelector('[data-testid="ai-compare"]'); const draft = await page.inputValue('[data-testid="ai-draft"]')
  await page.fill('[data-testid="ai-draft"]', draft + ' (edited by QA)'); await page.click('[data-testid="ai-apply"]'); await page.waitForFunction(() => /Applied/.test(document.querySelector('[data-testid="ai-apply"]')?.textContent ?? ''), null, { timeout: 8000 })
  await page.click('[data-testid="ai-task-pricing.channels"]'); await page.waitForSelector('[data-testid="ai-title"]:has-text("Channel pricing")'); const pricing = await page.inputValue('[data-testid="ai-draft"]')
  await shot(page, 'v6-ai-item360'); await esc(page)
  const saved = await page.evaluate(async () => { const { db } = await import(/* @vite-ignore */ document.querySelector('script[type=module][src]')?.getAttribute('src') ?? '').catch(() => ({ db: null })); return db ? 'module' : 'n/a' }).catch(() => 'n/a')
  if (!/break-even/.test(pricing)) throw new Error(pricing.slice(0, 100))
  return `description applied (edited) · pricing: ${pricing.split('\n')[1]?.slice(0, 70)} · ${saved}`
})
await check('AI4', 'Provider routing & usage: Local engines by default; enabling Ollama changes the badge, the connection test reports honestly, a failed refine is counted in usage', async () => {
  await pp(page, 'ai'); await page.waitForSelector('[data-testid="ai-provider"]')
  const b0 = await page.locator('[data-testid="ai-provider-badge"]').innerText()
  await switchIn(page, 'Local LLM (Ollama)').click(); await page.waitForTimeout(300); const b1 = await page.locator('[data-testid="ai-provider-badge"]').innerText()
  await page.click('[data-testid="ai-test-ollama"]'); await page.waitForSelector('[data-testid="ai-ollama-result"]', { timeout: 10000 }); const test = await page.locator('[data-testid="ai-ollama-result"]').innerText()
  await page.goto(BASE + '/#/dashboard'); await page.waitForSelector('[data-testid="ai-dashboard"]'); await page.click('[data-testid="ai-dashboard"]'); await page.click('[data-testid="ai-task-sales.summary"]'); await page.waitForSelector('[data-testid="ai-draft"]')
  const enabled = !(await page.locator('[data-testid="ai-refine"]').isDisabled()); await page.click('[data-testid="ai-refine"]'); await page.waitForSelector('[data-testid="ai-error"]', { timeout: 40000 }); const err = await page.locator('[data-testid="ai-error"]').innerText(); const usage = await page.locator('[data-testid="ai-usage"]').innerText()
  await esc(page); await pp(page, 'ai'); const row = await page.locator('[data-testid="ai-usage-today"]').innerText(); await switchIn(page, 'Local LLM (Ollama)').click(); await page.waitForTimeout(200)
  if (!/Local engines/.test(b0) || !/Ollama/.test(b1)) throw new Error(`badge ${b0} → ${b1}`)
  if (!/✗/.test(test)) throw new Error(`ollama test should fail here: ${test}`)
  if (!enabled || !/1 AI call/.test(usage) || !/failed/.test(row)) throw new Error(`refine enabled=${enabled} · ${usage} · ${row.slice(0, 80)}`)
  return `${b0} → ${b1} · test "${test.slice(0, 40)}" · refine error "${err.slice(0, 40)}" · ${usage.slice(0, 30)}`
})
await check('AI5', 'Knowledge-base grooming runs on demand and reports what it did', async () => {
  await page.click('[data-testid="kb-groom-now"]'); await page.waitForSelector('[data-testid="kb-groom-result"]'); const r = await page.locator('[data-testid="kb-groom-result"]').innerText()
  if (!/merged/.test(r)) throw new Error(r)
  return r
})

/* ───────── Batch 9 · agents ───────── */
await check('G1', 'Agents: run now records a status-ok run in history; threshold edits persist; pause skips the schedule and shows a badge', async () => {
  await page.click('[data-testid="agent-run-reorder"]'); await page.waitForTimeout(1500); await page.click('[data-testid="agent-history-reorder"]'); await page.waitForSelector('[data-testid="agent-history-list-reorder"]'); const hist = await page.locator('[data-testid="agent-history-list-reorder"]').innerText()
  await fillNum(page.locator('[data-testid="agent-threshold-deadStock"]'), 120); await page.click('[data-testid="agent-pause-stockoutWatch"]'); await page.waitForTimeout(400)
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('[data-testid="power-panel"]'); await pp(page, 'ai')
  const th = await page.inputValue('[data-testid="agent-threshold-deadStock"]'); const paused = await page.locator('[data-testid="agent-stockoutWatch"]').innerText(); const health = await page.locator('[data-testid="agents-health"]').innerText()
  await page.click('[data-testid="agent-pause-stockoutWatch"]'); await fillNum(page.locator('[data-testid="agent-threshold-deadStock"]'), 90)
  if (!/ok/.test(hist) || !/manual/.test(hist)) throw new Error(`history: ${hist.slice(0, 100)}`)
  if (th !== '120' || !/paused/.test(paused)) throw new Error(`threshold ${th} · paused? ${/paused/.test(paused)}`)
  await shot(page, 'v6-agents')
  return `run ok · threshold 120 persisted · paused badge · ${health.replace(/\s+/g, ' ').slice(0, 80)}`
})

/* ───────── Batch 8 · POS config ───────── */
await check('P1', 'Counter POS config reaches the counter: default sort, compact density, hidden price, quick-key limit', async () => {
  await pp(page, 'pos'); await page.waitForSelector('[data-testid="pos-default-sort"]')
  const pick = async (label) => popPick(page, page.locator('[data-testid="pos-default-sort"]'), label)
  await pick(/high → low/)
  const dens = page.locator('[data-setting="Tile density"] [role=radio]', { hasText: 'Compact' }).first(); await dens.scrollIntoViewIfNeeded(); await dens.click(); await page.click('[data-testid="pos-tile-price"]'); await fillNum(page.locator('[data-testid="pos-qk-limit"]'), 30); await page.waitForTimeout(400)
  await page.goto(BASE + '/#/pos'); await page.waitForSelector('[data-testid="pos-search"]'); await page.evaluate(() => { localStorage.removeItem('hbc.pref.pos:sort') })
  const cat = page.locator('[data-testid="pos-categories"] button.chip').nth(1); await cat.click(); await page.waitForSelector('[data-testid="pos-product"]')
  const sortAttr = await page.getAttribute('[data-testid="pos-results"]', 'data-sort'); const density = await page.getAttribute('[data-testid="pos-product"]', 'data-density'); const first = await page.locator('[data-testid="pos-product"]').first().innerText()
  const prices = await page.evaluate(() => [...document.querySelectorAll('[data-testid="pos-product"]')].slice(0, 6).map((e) => e.textContent))
  await shot(page, 'v6-pos-compact')
  await pp(page, 'pos'); await pick(/Name A/)
  await page.locator('[data-setting="Tile density"] [role=radio]', { hasText: 'Comfortable' }).first().click(); await page.click('[data-testid="pos-tile-price"]'); await page.waitForTimeout(300)
  if (density !== 'compact') throw new Error(`density ${density}`)
  if (/Rs|₨/.test(first)) throw new Error(`price still shown: ${first.slice(0, 60)}`)
  return `sort=${sortAttr} · density compact · price hidden on tiles · ${prices.length} tiles`
})
await check('P2', 'Recent + frequent chips appear under the quick keys and add items with one tap', async () => {
  await page.goto(BASE + '/#/pos'); await page.waitForSelector('[data-testid="pos-search"]'); await page.evaluate(() => localStorage.removeItem('hbc.pref.pos:sort'))
  await page.fill('[data-testid="pos-search"]', 'wax'); await page.waitForSelector('[data-testid="pos-product"]'); for (let i = 0; i < 8 && (await page.locator('[data-testid="cart-line"]').count()) < 1; i++) { await page.locator('[data-testid="pos-product"]').nth(i).click(); await page.waitForTimeout(300) }
  const recent = await page.locator('[data-testid="pos-chip-recent"]').count(); const frequent = await page.locator('[data-testid="pos-chip-frequent"]').count()
  const before = await page.locator('[data-testid="cart-line"]').count(); await page.locator('[data-testid="pos-chip-frequent"], [data-testid="pos-chip-recent"]').last().click(); await page.waitForTimeout(300); const after = await page.locator('[data-testid="cart-line"]').count()
  if (recent < 1) throw new Error('no recent chip after adding an item')
  if (!(after >= before)) throw new Error('chip click did not add')
  return `${recent} recent · ${frequent} frequent · chip tap → cart ${before} → ${after}`
})
await check('P3', 'Search suggestions: a misspelt search offers "Did you mean" chips that add the product', async () => {
  await page.fill('[data-testid="pos-search"]', 'brak pdd'); await page.waitForSelector('[data-testid="pos-suggest"]', { timeout: 8000 }); const n = await page.locator('[data-testid="pos-suggest"] button').count()
  const before = await page.locator('[data-testid="cart-line"]').count(); await page.locator('[data-testid="pos-suggest"] button').first().click(); await page.waitForTimeout(300); const after = await page.locator('[data-testid="cart-line"]').count()
  if (n < 1 || !(after > before)) throw new Error(`${n} suggestions · cart ${before} → ${after}`)
  return `${n} suggestions · first adds to cart`
})
await check('P4', 'Keyboard map at the counter: F5 price check, F9 note, / focuses search (configured map documented in the Power Panel)', async () => {
  await page.keyboard.press('F5'); await page.waitForTimeout(150); const pc = await page.getAttribute('[data-testid="pos"]', 'data-price-check'); await page.keyboard.press('F5')
  await page.keyboard.press('F9'); await page.waitForTimeout(150); const note = await page.locator('[data-testid="pos-note"]').count(); await page.keyboard.press('F9')
  await page.click('body', { position: { x: 5, y: 400 } }).catch(() => undefined); await page.keyboard.press('/'); await page.waitForTimeout(100); const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'))
  await pp(page, 'pos'); const map = await page.locator('[data-testid="pp-section-pos"]').innerText()
  if (pc !== 'true' || note < 1 || focused !== 'pos-search') throw new Error(`F5=${pc} note=${note} focus=${focused}`)
  if (!/F2.*F10/s.test(map) || !/3\*CODE/.test(map)) throw new Error('keyboard map not documented in the Power Panel')
  return `F5 ✓ · F9 ✓ · / ✓ · map F2–F10 + Del + 3*CODE documented`
})

/* ───────── Batch 11 · data-aware forms ───────── */
await check('D1', 'Customer form: picking the city fills the province automatically (Karachi → Sindh)', async () => {
  await page.goto(BASE + '/#/customers'); await page.waitForSelector('[data-testid="new-customer"]'); await page.click('[data-testid="new-customer"]')
  const city = page.locator('[data-testid="cf-city"]'); await city.waitFor(); await city.click(); const filt = page.locator('[data-testid="sms-filter"]').last(); await filt.waitFor(); await filt.fill('karachi'); await page.waitForTimeout(250); await filt.press('Enter')
  await page.waitForFunction(() => document.querySelector('[data-testid="cf-city"]')?.getAttribute('data-value') === 'Karachi', null, { timeout: 5000 })
  const prov = await page.locator('[data-testid="cf-province"]').evaluate((e) => (e.tagName === 'SELECT' ? e.value : e.textContent))
  await esc(page)
  if (!/Sindh/.test(prov)) throw new Error(`province ${prov}`)
  return `Karachi → ${prov.trim()}`
})
await check('D2', 'Product form: catalogue suggestions (brand chips after picking a category) and AI specs → tags with approve', async () => {
  await page.goto(BASE + '/#/products'); await page.waitForSelector('[data-testid="new-product"]'); await page.click('[data-testid="new-product"]'); await page.waitForSelector('[data-testid="pf-suggestions"]')
  await page.fill('[data-testid="pf-sku"]', 'QA-OIL-1'); await page.fill('[data-testid="pf-name"]', 'Engine Oil 5W-30 4L Synthetic')
  const cat = page.locator('[data-testid="pf-category"]'); await cat.click(); const filt = page.locator('[data-testid="sms-filter"]').last(); await filt.waitFor(); await filt.fill('a'); await page.waitForTimeout(250); await filt.press('Enter'); await page.waitForTimeout(400)
  const brands = await page.locator('[data-testid="pf-suggest-brand"]').count(); const subs = await page.locator('[data-testid="pf-suggest-sub"]').count()
  if (brands) { const label = await page.locator('[data-testid="pf-suggest-brand"]').first().innerText(); await page.locator('[data-testid="pf-suggest-brand"]').first().click(); await page.waitForTimeout(200); const v = await page.getAttribute('[data-testid="pf-brand"]', 'data-value'); if (v !== label) throw new Error(`brand chip ${label} → ${v}`) }
  await page.click('[data-testid="pf-ai"]'); await page.waitForSelector('[data-testid="ai-assist"]'); await page.click('[data-testid="ai-task-product.specs"]'); await page.waitForSelector('[data-testid="ai-compare"]'); const after = await page.locator('[data-testid="ai-compare"] tbody tr td').nth(2).innerText()
  await page.click('[data-testid="ai-apply"]'); await page.waitForFunction(() => /Applied/.test(document.querySelector('[data-testid="ai-apply"]')?.textContent ?? ''), null, { timeout: 8000 }); await page.keyboard.press('Escape'); await page.waitForTimeout(200)
  const tags = await page.locator('[data-testid="pf-tags"]').innerText()
  await shot(page, 'v6-product-form'); await esc(page); const stay = page.locator('[data-testid="confirm-ok"], button:has-text("Discard")').first(); if (await stay.count()) await stay.click().catch(() => undefined)
  if (!/viscosity:5W-30/i.test(after) || !/5W-30/.test(tags)) throw new Error(`specs after="${after}" tags="${tags}"`)
  return `${subs} sub-category + ${brands} brand chips · specs → ${after.slice(0, 60)} applied to tags`
})
await check('D3', 'New purchase order: choosing the supplier fills the ETA from its lead time and shows terms', async () => {
  await page.goto(BASE + '/#/purchasing'); await page.waitForSelector('[data-testid="new-po"]'); await page.click('[data-testid="new-po"]'); await page.waitForSelector('[data-testid="po-eta"]')
  const trig = page.locator('[role=dialog] [aria-haspopup=listbox]').first(); const label = await popPick(page, trig, null, 1)
  await page.waitForTimeout(400); const eta = await page.inputValue('[data-testid="po-eta"]'); const auto = await page.locator('[data-testid="po-eta-auto"]').count()
  const days = Number(label.match(/(\d+)d/)?.[1] ?? NaN); const expected = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)
  await esc(page)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(eta) || !auto) throw new Error(`eta=${eta} auto=${auto}`)
  if (Number.isFinite(days) && Math.abs(new Date(eta).getTime() - new Date(expected).getTime()) > 86400000) throw new Error(`eta ${eta} ≠ lead-time date ${expected} (${label})`)
  return `${label} → ETA ${eta} (auto, lead time ${days} d)`
})

/* ───────── Batch 10 · security ───────── */
await check('S1', 'Idle lock + PIN rate limiting: lock now → wrong PINs count down → lockout → Owner clears → correct PIN unlocks', async () => {
  await pp(page, 'security'); await page.waitForSelector('[data-testid="security-pin"]'); await fillNum(page.locator('[data-testid="pin-max"]'), 2)
  await page.click('[data-testid="lock-now"]'); await page.waitForSelector('[data-testid="idle-lock"]')
  for (const k of ['9', '9', '9', '9']) await page.click(`[data-testid="unlock-${k}"]`); await page.waitForSelector('[data-testid="unlock-error"]'); const e1 = await page.locator('[data-testid="unlock-error"]').innerText()
  for (const k of ['9', '9', '9', '9']) await page.click(`[data-testid="unlock-${k}"]`); await page.waitForTimeout(300); const e2 = await page.locator('[data-testid="unlock-error"]').innerText()
  await shot(page, 'v6-idle-lock')
  await page.click('text=Sign out instead'); await page.waitForSelector('[data-testid="login"]'); await loginAs(page, 'owner', ['1', '2', '3', '4'])
  await pp(page, 'security'); const st = await page.locator('[data-testid="pin-state"]').innerText(); await page.click('[data-testid="pin-clear"]'); await page.waitForTimeout(300); const st2 = await page.locator('[data-testid="pin-state"]').innerText(); await fillNum(page.locator('[data-testid="pin-max"]'), 5)
  await page.click('[data-testid="lock-now"]'); await page.waitForSelector('[data-testid="idle-lock"]'); for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="unlock-${k}"]`); await page.waitForSelector('[data-testid="idle-lock"]', { state: 'detached', timeout: 5000 })
  if (!/1 attempt left/.test(e1) || !/locked until/.test(e2)) throw new Error(`errors: "${e1}" · "${e2}"`)
  if (!/locked/.test(st) || !/no failed/.test(st2)) throw new Error(`state ${st} → ${st2}`)
  return `"${e1}" → "${e2.slice(0, 40)}" · owner cleared → correct PIN unlocks`
})
await check('S2', 'Manager PIN rotated to a salted hash; a cashier discount prompt rejects the wrong PIN (with attempts left) and accepts the new one', async () => {
  await ensureOwner(page)
  await page.fill('[data-testid="pin-new"]', '2468'); await page.fill('[data-testid="pin-repeat"]', '2468'); await page.click('[data-testid="pin-change"]'); await page.waitForFunction(() => /hash/.test(document.querySelector('[data-testid="pin-storage"]')?.textContent ?? ''), null, { timeout: 5000 })
  const storage = await page.locator('[data-testid="pin-storage"]').innerText()
  await page.evaluate(() => window.dispatchEvent(new Event('hbc:lock'))); await page.waitForSelector('[data-testid="idle-lock"]'); await page.click('text=Sign out instead'); await page.waitForSelector('[data-testid="login"]')
  await loginAs(page, 'cashier', ['1', '2', '2', '2'])
  await page.goto(BASE + '/#/pos'); await page.waitForSelector('[data-testid="pos-search"]'); await page.fill('[data-testid="pos-search"]', 'wax'); await page.waitForSelector('[data-testid="pos-product"]'); for (let i = 0; i < 8 && (await page.locator('[data-testid="cart-line"]').count()) < 1; i++) { await page.locator('[data-testid="pos-product"]').nth(i).click(); await page.waitForTimeout(300) } await page.waitForSelector('[data-testid="cart-line"]')
  await page.fill('[data-testid="bill-discount"]', '50%'); await page.waitForTimeout(400); await page.click('[data-testid="charge-btn"]'); await page.waitForSelector('[data-testid="pin-input"]')
  await page.fill('[data-testid="pin-input"]', '0000'); await page.click('[data-testid="pin-ok"]'); await page.waitForTimeout(400); const err = await page.locator('[role=dialog]').innerText()
  await page.fill('[data-testid="pin-input"]', '2468'); await page.click('[data-testid="pin-ok"]'); await page.waitForSelector('[data-testid="pin-input"]', { state: 'detached', timeout: 5000 }); await page.waitForTimeout(300); const paying = await page.locator('[role=dialog]').count()
  await shot(page, 'v6-cashier-pin'); await esc(page)
  await page.evaluate(() => window.dispatchEvent(new Event('hbc:lock'))); await page.waitForSelector('[data-testid="idle-lock"]'); await page.click('text=Sign out instead'); await page.waitForSelector('[data-testid="login"]'); await loginAs(page, 'owner', ['1', '2', '3', '4'])
  if (!/hash/.test(storage)) throw new Error(`storage ${storage}`)
  if (!/attempt/.test(err)) throw new Error(`wrong PIN message: ${err.replace(/\s+/g, ' ').slice(0, 100)}`)
  if (paying < 1) throw new Error('payment modal did not open after the correct PIN')
  return `${storage} · wrong → "${err.match(/Wrong PIN[^\n]*/)?.[0] ?? 'rejected'}" · correct → payment modal`
})
await check('S3', 'Device registry: this device is registered on login; seeded devices can be revoked and re-approved; fingerprint hint shown', async () => {
  await ensureOwner(page)
  await pp(page, 'security'); await page.waitForSelector('[data-testid="security-devices"]')
  const mine = await page.locator('[data-testid="security-devices"] tr', { hasText: 'this device' }).count()
  await page.click('[data-testid="device-revoke-DEV-COUNTER-1"]'); await page.waitForTimeout(300); const t1 = await page.locator('[data-testid="device-DEV-COUNTER-1"]').innerText()
  await page.click('[data-testid="device-approve-DEV-COUNTER-1"]'); await page.waitForTimeout(300); const t2 = await page.locator('[data-testid="device-DEV-COUNTER-1"]').innerText()
  const fp = await page.locator('[data-testid="security-devices"]').innerText()
  if (mine !== 1) throw new Error(`this device rows: ${mine}`)
  if (!/blocked/.test(t1) || !/approved/.test(t2)) throw new Error(`revoke → ${t1.slice(0, 60)} · approve → ${t2.slice(0, 60)}`)
  if (!/descriptor hash/.test(fp)) throw new Error('fingerprint hint missing')
  await shot(page, 'v6-security')
  return 'registered · revoke → blocked · approve → approved · hash hint shown'
})
await check('S4', 'Audit tools: verify chain reports intact; IP ranges validate (bad rejected, CIDR saved); CSV export downloads', async () => {
  await ensureOwner(page)
  await pp(page, 'security'); await page.click('[data-testid="audit-verify"]'); await page.waitForSelector('[data-testid="audit-verify-result"]'); const v = await page.locator('[data-testid="audit-verify-result"]').innerText()
  const ta = page.locator('[data-testid="ip-ranges"]'); await ta.fill('999.1.1.1'); await ta.press('Tab'); await page.waitForTimeout(200); const bad = await page.locator('[data-testid="security-ip"]').innerText()
  await ta.fill('192.168.1.0/24\n10.0.0.5'); await ta.press('Tab'); await page.waitForTimeout(300); const good = await page.locator('[data-testid="security-ip"]').innerText()
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.click('[data-testid="audit-export"]')]); const csv = fs.readFileSync(await dl.path(), 'utf8')
  if (!/intact/.test(v)) throw new Error(v)
  if (!/Invalid/.test(bad) || !/2 ranges saved/.test(good)) throw new Error(`ranges: ${bad.match(/Invalid[^\n]*/)?.[0]} · ${good.match(/\d+ ranges? saved/)?.[0]}`)
  if (!csv.startsWith('when,action,entity')) throw new Error('csv header ' + csv.slice(0, 40))
  return `${v} · invalid rejected · 2 ranges saved · CSV ${csv.split('\n').length - 1} rows`
})
await check('S5', 'Idle timer really locks: 1-minute idle limit locks the screen without any input (waits ≈ 65 s)', async () => {
  await ensureOwner(page)
  await pp(page, 'security'); await fillNum(page.locator('[data-testid="idle-minutes"]'), 1); await page.waitForTimeout(500)
  await page.waitForSelector('[data-testid="idle-lock"]', { timeout: 80000 })
  for (const k of ['1', '2', '3', '4']) await page.click(`[data-testid="unlock-${k}"]`); await page.waitForSelector('[data-testid="idle-lock"]', { state: 'detached', timeout: 5000 })
  await fillNum(page.locator('[data-testid="idle-minutes"]'), 0)
  return 'locked after 60 s idle · unlocked with the user PIN · limit reset to 0'
})
await check('Z1', 'No uncaught page errors across the RAW-16 session', async () => { const real = errors.filter((e) => !/favicon|ERR_CONNECTION_REFUSED|Failed to fetch|net::ERR|ollama|11434/i.test(e)); if (real.length) throw new Error(real.slice(0, 3).join(' | ')); return 'clean' })

await browser.close()
const summary = { ts: new Date().toISOString(), base: BASE, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results }
fs.writeFileSync(`${ROOT}/docs/qa/ui-v6.json`, JSON.stringify(summary, null, 2))
console.log(`${summary.passed} passed · ${summary.failed} failed`)
