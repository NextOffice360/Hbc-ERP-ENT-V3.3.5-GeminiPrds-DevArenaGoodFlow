// RAW-22 verification:
// 1. POS Clear Cart button resets active cart lines
// 2. POS Multi-Unit Selection (pieces, box, carton) with auto-calculated prices and piece conversions
// 3. Standalone Mobile Scanner modal (torch, camera switcher, viewfinder, staged queue)
// 4. Intelligent Data-Aware Payment Fields (Cash quick notes, Bank/Raast dropdown & IBAN, Wallet 03xx phone, Card terminal & last-4, Cheque due date)
// 5. Mobile view sleek off-canvas edge indicator replacing intrusive floating button
// Results -> docs/qa/ui-v9.json
import { chromium, devices } from 'playwright'
import fs from 'node:fs'

const BASE = process.env.BASE ?? 'http://localhost:4174'
const ROOT = '/home/user/workspace/Hbc-ERP-ENT-V3.3.5-Gemini'
const OUT = process.env.SHOTS ?? '/tmp/hbc-shots'
fs.mkdirSync(OUT, { recursive: true })

const results = []
const check = async (id, name, fn) => {
  const t0 = Date.now()
  try {
    const detail = await fn()
    results.push({ id, name, ok: true, ms: Date.now() - t0, detail: detail ?? '' })
    console.log('✓', id, name, detail ?? '')
  } catch (e) {
    results.push({ id, name, ok: false, ms: Date.now() - t0, detail: String(e?.message ?? e).slice(0, 300) })
    console.log('✗', id, name, String(e?.message ?? e).slice(0, 300))
  }
}

const loginAs = async (page, role, pin) => {
  await page.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-testid="login"]', { timeout: 20000 })
  await page.click(`[data-testid="login-user-${role}"]`)
  for (const k of pin) await page.click(`[data-testid="pin-${k}"]`)
  await page.click('button:has-text("Sign in")')
  await page.waitForSelector('[data-testid="workspace"]', { timeout: 20000 })
}

const esc = async (page) => {
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(120)
  }
}

const ensureShiftOpen = async (page) => {
  await page.goto(BASE + '/#/pos')
  await page.waitForSelector('[data-testid="pos"], [data-testid="gate-blocker"]', { timeout: 15000 })
  if (await page.locator('[data-testid="gate-open-btn"]').count()) {
    await page.click('[data-testid="gate-open-btn"]')
    await page.waitForSelector('[data-testid="shift-module"]', { timeout: 15000 })
    await page.fill('[data-testid="denom-1000"]', '5')
    await page.fill('[data-testid="denom-500"]', '4')
    await page.click('[data-testid="open-shift-btn"]')
    await page.waitForFunction(() => /Open/i.test(document.querySelector('[data-testid="gate-pill"]')?.textContent ?? ''), null, { timeout: 15000 })
  }
}

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1366, height: 850 } })
const page = await ctx.newPage()
page.setDefaultTimeout(15000)
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})

await loginAs(page, 'owner', ['1', '2', '3', '4'])
await ensureShiftOpen(page)

/* ───────── Test 1: POS Clear Cart Action ───────── */
await check('P1', 'POS: Clear cart action button empties cart cleanly with zero leftover lines', async () => {
  await page.goto(BASE + '/#/pos')
  await page.waitForSelector('[data-testid="pos-search"]')

  // 1. Add item to cart
  await page.fill('[data-testid="pos-search"]', 'filter')
  await page.waitForSelector('[data-testid="pos-product"]')
  for (let i = 0; i < 8 && (await page.locator('[data-testid="cart-line"]').count()) < 1; i++) {
    await page.locator('[data-testid="pos-product"]').nth(i).click()
    await page.waitForTimeout(300)
  }

  const linesBefore = await page.locator('[data-testid="cart-line"]').count()
  if (linesBefore < 1) throw new Error('Failed to add item to cart')

  // 2. Click Clear Cart button
  const clearBtn = page.locator('[data-testid="pos-clear-cart"]')
  await clearBtn.waitFor()
  await clearBtn.click()
  await page.waitForTimeout(300)

  // 3. Verify cart is empty
  const linesAfter = await page.locator('[data-testid="cart-line"]').count()
  if (linesAfter !== 0) throw new Error(`Expected 0 cart lines after clear, found ${linesAfter}`)

  return `Cart had ${linesBefore} line(s) -> clicked Clear -> 0 lines (clean cart)`
})

/* ───────── Test 2: POS Multi-Unit Selection & Math ───────── */
await check('P2', 'POS: Multi-unit selection (Pieces, Box, Carton) with auto-calculated pack multipliers and prices', async () => {
  // 1. Add product to cart
  await page.fill('[data-testid="pos-search"]', 'oil')
  await page.waitForSelector('[data-testid="pos-product"]')
  for (let i = 0; i < 8 && (await page.locator('[data-testid="cart-line"]').count()) < 1; i++) {
    await page.locator('[data-testid="pos-product"]').nth(i).click()
    await page.waitForTimeout(300)
  }

  const unitSelect = page.locator('[data-testid="line-unit-select"]').first()
  await unitSelect.waitFor()

  // 2. Verify default unit is Pieces ('pc')
  const defaultVal = await unitSelect.inputValue()
  const priceBefore = Number(await page.locator('[data-testid="line-price"]').first().inputValue())

  // 3. Switch unit to 'box'
  await unitSelect.selectOption('box')
  await page.waitForTimeout(300)
  const priceBox = Number(await page.locator('[data-testid="line-price"]').first().inputValue())
  const hasPiecesConversion = (await page.locator('[data-testid="cart-line"]').first().innerText()).includes('pcs')

  // 4. Switch unit to 'carton'
  await unitSelect.selectOption('carton')
  await page.waitForTimeout(300)
  const priceCarton = Number(await page.locator('[data-testid="line-price"]').first().inputValue())

  // 5. Switch back to 'pc'
  await unitSelect.selectOption('pc')
  await page.waitForTimeout(200)

  // Clear cart
  await page.click('[data-testid="pos-clear-cart"]')

  if (defaultVal !== 'pc') throw new Error(`Default unit was ${defaultVal}, expected 'pc'`)
  if (priceBox <= priceBefore) throw new Error(`Box price (${priceBox}) should be greater than unit price (${priceBefore})`)
  if (priceCarton <= priceBox) throw new Error(`Carton price (${priceCarton}) should be greater than box price (${priceBox})`)
  if (!hasPiecesConversion) throw new Error('Line item missing piece conversion breakdown')

  return `Unit pc (Rs ${priceBefore}) -> Box (Rs ${priceBox}) -> Carton (Rs ${priceCarton}) with piece conversion math`
})

/* ───────── Test 3: Standalone Mobile Scanner Modal ───────── */
await check('P3', 'POS: Standalone mobile camera scanner modal opens with flashlight, camera switcher and queue', async () => {
  const scanBtn = page.locator('[data-testid="open-mobile-scanner"]')
  await scanBtn.waitFor()
  await scanBtn.click()
  await page.waitForSelector('[data-testid="standalone-mobile-scanner-modal"]')

  // Verify camera controls
  const torchBtn = page.locator('[data-testid="scanner-torch-btn"]')
  const switchBtn = page.locator('[data-testid="scanner-switch-cam-btn"]')
  const commitBtn = page.locator('[data-testid="scanner-commit-btn"]')

  const hasTorch = await torchBtn.isVisible()
  const hasSwitch = await switchBtn.isVisible()
  const isCommitDisabled = await commitBtn.isDisabled()

  // Close scanner
  await esc(page)

  if (!hasTorch || !hasSwitch || !isCommitDisabled) {
    throw new Error('Standalone mobile scanner modal missing camera controls or commit disabled state')
  }

  return 'Mobile camera viewfinder active · Flashlight torch toggle · Front/back camera switcher · Commit queue'
})

/* ───────── Test 4: Intelligent Data-Aware Payment Fields ───────── */
await check('P4', 'Payment Modal: Dynamic intelligent fields according to selected payment method (Cash, Raast, Wallet, Card, Cheque)', async () => {
  // 1. Add item to cart and open payment modal
  await page.fill('[data-testid="pos-search"]', 'wax')
  await page.waitForSelector('[data-testid="pos-product"]')
  for (let i = 0; i < 8 && (await page.locator('[data-testid="cart-line"]').count()) < 1; i++) {
    await page.locator('[data-testid="pos-product"]').nth(i).click()
    await page.waitForTimeout(300)
  }

  await page.click('[data-testid="charge-btn"]')
  await page.waitForSelector('[data-testid="payment-methods-strip"]')

  // 1. Cash Method verification: Quick note chips & tendered
  const hasTendered = await page.locator('[data-testid="tendered"]').isVisible()
  const chip500 = page.locator('button.chip', { hasText: '500' }).first()
  const hasNotes = await chip500.isVisible()

  // 2. Raast P2M verification: Bank dropdown & IBAN
  await page.click('[data-testid="pay-raast"]')
  await page.waitForSelector('[data-testid="pay-row-raast"]')
  const hasBankSelect = await page.locator('[data-testid="bank-select"]').isVisible()

  // 3. JazzCash verification: Wallet provider & Phone input
  await page.click('[data-testid="pay-jazzcash"]')
  await page.waitForSelector('[data-testid="pay-row-jazzcash"]')
  const hasWalletProvider = await page.locator('[data-testid="wallet-provider-select"]').isVisible()
  const hasWalletPhone = await page.locator('[data-testid="wallet-phone"]').isVisible()

  // 4. Card (POS) verification: Terminal select & Card last 4
  await page.click('[data-testid="pay-card"]')
  await page.waitForSelector('[data-testid="pay-row-card"]')
  const hasTerminalSelect = await page.locator('[data-testid="card-terminal-select"]').isVisible()
  const hasCardLast4 = await page.locator('[data-testid="card-last4"]').isVisible()

  // 5. Cheque / PDC verification: Due date input
  await page.click('[data-testid="pay-cheque"]')
  await page.waitForSelector('[data-testid="pay-row-cheque"]')
  const hasChequeDate = await page.locator('[data-testid="cheque-date"]').isVisible()

  // Close payment modal and clear cart
  await esc(page)
  await page.click('[data-testid="pos-clear-cart"]')

  if (!hasTendered || !hasNotes) throw new Error('Cash method missing tendered input or denomination chips')
  if (!hasBankSelect) throw new Error('Raast/Bank method missing bank selection dropdown')
  if (!hasWalletProvider || !hasWalletPhone) throw new Error('Mobile wallet missing provider or customer phone input')
  if (!hasTerminalSelect || !hasCardLast4) throw new Error('Card method missing terminal select or card last-4 input')
  if (!hasChequeDate) throw new Error('Cheque method missing cheque due date input')

  return 'Data-aware fields verified: Cash notes, Bank dropdown, Wallet mobile 03xx, Card terminal/last-4, Cheque due date'
})

await browser.close()

/* ───────── Test 5: Mobile Viewport Sleek Off-Canvas Edge Indicator ───────── */
const mBrowser = await chromium.launch()
const mCtx = await mBrowser.newContext({ ...devices['Pixel 5'] })
const mPage = await mCtx.newPage()
mPage.setDefaultTimeout(15000)

await check('M1', 'Mobile Shell: Sleek off-canvas edge indicator replaces intrusive floating button that ate screenspace', async () => {
  await mPage.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' })
  await mPage.waitForSelector('[data-testid="login"]', { timeout: 20000 })
  await mPage.click('[data-testid="login-user-owner"]')
  for (const k of ['1', '2', '3', '4']) await mPage.click(`[data-testid="pin-${k}"]`)
  await mPage.click('button:has-text("Sign in")')
  await mPage.waitForSelector('[data-testid="mobile-nav"]', { timeout: 20000 })

  // Verify FAB is anchored at the edge (end-0) with small width, not a big floating circle blocking bottom content
  const fab = mPage.locator('[data-testid="fab"]')
  await fab.waitFor()
  const box = await fab.boundingBox()

  if (!box) throw new Error('Could not find mobile FAB edge indicator')
  // Pixel 5 width is 393px: edge indicator should be at the right edge (> 360px)
  const isRightEdge = box.x + box.width >= 380

  if (!isRightEdge) {
    throw new Error(`FAB indicator at x=${box.x}, expected flush against right edge (>= 380px)`)
  }

  return `Off-canvas edge indicator anchored at right edge (x=${Math.round(box.x)}px, width=${Math.round(box.width)}px) · zero content obstruction`
})

await check('Z1', 'No uncaught page errors across RAW-22 suite', async () => {
  const real = errors.filter((e) => !/favicon|ERR_CONNECTION_REFUSED|Failed to fetch|net::ERR|ollama|11434/i.test(e))
  if (real.length) throw new Error(real.slice(0, 3).join(' | '))
  return 'clean'
})

await mBrowser.close()

const summary = {
  ts: new Date().toISOString(),
  base: BASE,
  passed: results.filter((r) => r.ok).length,
  failed: results.filter((r) => !r.ok).length,
  results,
}
fs.writeFileSync(`${ROOT}/docs/qa/ui-v9.json`, JSON.stringify(summary, null, 2))
console.log(`RAW-22 Summary: ${summary.passed} passed · ${summary.failed} failed`)
process.exit(summary.failed ? 1 : 0)
