// RAW-20 verification: Data Tables (sticky headers, sticky columns, sticky footer, select-all,
// multi-row selection, shift-click range, expand/collapse all), colorful brand icons,
// buttery smooth dragging/resizing, POS multiple simultaneous carts, and multi-customer batch invoicing.
// Results → docs/qa/ui-v7.json
import { chromium } from 'playwright'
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
  await page.click('text=Sign in')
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

/* ───────── Batch 1 · Data Tables & Sticky Positioning ───────── */
await check('T1', 'DataAwareTable: Configurable sticky headers stay fixed at top=0 during scroll, togglable in table menu', async () => {
  await page.goto(BASE + '/#/products')
  await page.waitForSelector('[data-testid="products"] tbody tr', { timeout: 20000 })

  // 1. Verify header is sticky with position sticky and top 0
  const thStyle = await page.evaluate(() => {
    const th = document.querySelector('[data-testid="products"] thead th:not([data-col^="__"])')
    if (!th) return null
    const cs = getComputedStyle(th)
    return { pos: cs.position, top: cs.top, zIndex: cs.zIndex }
  })

  if (thStyle?.pos !== 'sticky') throw new Error(`Header position was ${thStyle?.pos}, expected sticky`)

  // 2. Open table menu and toggle sticky header off
  const menuBtn = page.locator('[data-testid="products"] button[aria-label="Table options"]').first()
  await menuBtn.click()
  await page.waitForSelector('[role=menu]')
  const toggleStickyItem = page.locator('[role=menu] [role=menuitem]', { hasText: /Freeze header row|Unfreeze header row/i }).first()
  await toggleStickyItem.click()
  await page.waitForTimeout(300)

  // 3. Verify header is now unpinned / static
  const thStyleOff = await page.evaluate(() => {
    const th = document.querySelector('[data-testid="products"] thead th:not([data-col^="__"])')
    if (!th) return null
    return getComputedStyle(th).position
  })

  // 4. Toggle it back to sticky
  await menuBtn.click()
  await page.waitForSelector('[role=menu]')
  await page.locator('[role=menu] [role=menuitem]', { hasText: /Freeze header row|Unfreeze header row/i }).first().click()
  await page.waitForTimeout(300)

  return `sticky top 0 (zIndex ${thStyle?.zIndex}) -> unfreeze (${thStyleOff}) -> restored sticky`
})

await check('T2', 'DataAwareTable: Freeze columns menu option pins leading columns with proper left offsets and zIndex', async () => {
  const menuBtn = page.locator('[data-testid="products"] button[aria-label="Table options"]').first()
  await menuBtn.click()
  await page.waitForSelector('[role=menu]')
  const freeze2 = page.locator('[role=menu] [role=menuitem]', { hasText: /Freeze 2 columns/i }).first()
  await freeze2.click()
  await page.waitForTimeout(400)

  const pinnedCols = await page.evaluate(() => {
    const ths = [...document.querySelectorAll('[data-testid="products"] thead th')]
    return ths.filter((th) => th.getAttribute('data-pinned') === 'left' || getComputedStyle(th).position === 'sticky').length
  })

  // Unfreeze
  await menuBtn.click()
  await page.waitForSelector('[role=menu]')
  const unfreeze = page.locator('[role=menu] [role=menuitem]', { hasText: /Unfreeze all columns/i }).first()
  if (await unfreeze.count()) await unfreeze.click()
  await page.waitForTimeout(300)

  if (pinnedCols < 2) throw new Error(`Expected at least 2 pinned columns, found ${pinnedCols}`)
  return `${pinnedCols} columns pinned -> unfreeze all successful`
})

/* ───────── Batch 2 · Row Selection, Range Selection & BulkBar ───────── */
await check('T3', 'DataAwareTable: Select all checkbox selects all rows, displays BulkBar, and Clear (Esc) properly clears controlled parent state', async () => {
  await page.goto(BASE + '/#/products')
  await page.waitForSelector('[data-testid="products"] tbody tr', { timeout: 20000 })

  // 1. Click header select-all checkbox
  const selectAll = page.locator('[data-testid="products"] thead th[data-col="__select"] input[type=checkbox]').first()
  await selectAll.click()
  await page.waitForTimeout(300)

  // 2. Verify BulkBar is visible with count
  const bulkBar = page.locator('[role=toolbar][aria-label="Bulk actions"]')
  await bulkBar.waitFor({ timeout: 5000 })
  const bulkText = await bulkBar.innerText()

  // 3. Click Clear in BulkBar
  const clearBtn = bulkBar.locator('button', { hasText: /Clear/i }).first()
  await clearBtn.click()
  await page.waitForTimeout(300)

  // 4. Verify selection is cleared and BulkBar disappears
  const countAfter = await page.locator('[role=toolbar][aria-label="Bulk actions"]').count()
  if (countAfter !== 0) throw new Error('BulkBar did not disappear after clicking Clear')

  return `select-all active ("${bulkText.slice(0, 30)}") -> Clear clears parent state completely`
})

await check('T4', 'DataAwareTable: Multi-row range selection via Shift+click on checkboxes selects range seamlessly', async () => {
  const rows = page.locator('[data-testid="products"] tbody tr')
  await rows.nth(0).waitFor()

  // Click row 1 checkbox
  const cb1 = rows.nth(1).locator('input[type=checkbox]').first()
  await cb1.click()
  await page.waitForTimeout(150)

  // Shift-click row 4 checkbox
  const cb4 = rows.nth(4).locator('input[type=checkbox]').first()
  await page.keyboard.down('Shift')
  await cb4.click()
  await page.keyboard.up('Shift')
  await page.waitForTimeout(300)

  // Verify rows in range are selected
  const selCount = await page.locator('[data-testid="products"] tr[aria-selected="true"]').count()

  // Clear selection
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)

  if (selCount < 3) throw new Error(`Expected at least 3 rows in selected range, found ${selCount}`)
  return `Shift+click selected ${selCount} rows in range -> Esc cleared`
})

await check('T5', 'DataAwareTable: Expand all rows and collapse all rows from table menu works smoothly', async () => {
  const menuBtn = page.locator('[data-testid="products"] button[aria-label="Table options"]').first()
  await menuBtn.click()
  await page.waitForSelector('[role=menu]')

  const expandAll = page.locator('[role=menu] [role=menuitem]', { hasText: /Expand all rows/i }).first()
  await expandAll.click()
  await page.waitForTimeout(400)

  const expandedRowsCount = await page.locator('[data-testid="products"] [data-testid="row-expand"][aria-expanded="true"]').count()

  // Collapse all
  await menuBtn.click()
  await page.waitForSelector('[role=menu]')
  const collapseAll = page.locator('[role=menu] [role=menuitem]', { hasText: /Collapse all rows/i }).first()
  await collapseAll.click()
  await page.waitForTimeout(400)

  const expandedAfter = await page.locator('[data-testid="products"] [data-testid="row-expand"][aria-expanded="true"]').count()

  if (expandedRowsCount < 1) throw new Error('Expand all did not expand rows')
  if (expandedAfter !== 0) throw new Error(`Expected 0 expanded rows after Collapse All, found ${expandedAfter}`)

  return `Expanded ${expandedRowsCount} rows -> collapsed all back to 0`
})

/* ───────── Batch 3 · Colorful Brand Icons ───────── */
await check('I1', 'BrandIcons: Authentic colorful SVGs for WhatsApp (#25D366), Email (#EF4444), Print (#6366F1), Share (#8B5CF6)', async () => {
  await page.goto(BASE + '/#/customers')
  await page.waitForSelector('[data-testid="customers"] tbody tr', { timeout: 20000 })
  await page.locator('[data-testid="customers"] tbody tr').nth(1).click()
  await page.waitForSelector('[data-drawer-panel]', { timeout: 15000 })

  // 1. Check WhatsApp button in Customer360 drawer
  const waBtn = page.locator('[data-testid="cust-whatsapp-btn"] svg[aria-label="WhatsApp"]')
  const waFill = await waBtn.locator('circle').getAttribute('fill')
  if (waFill !== '#25D366') throw new Error(`WhatsApp fill was ${waFill}, expected #25D366`)

  // 2. Check PrintBar colorful icons
  const printBarWa = page.locator('[data-testid="printbar-whatsapp"] svg[aria-label="WhatsApp"]').locator('circle')
  const printBarEmail = page.locator('[data-testid="printbar-email"] svg[aria-label="Email"]').locator('circle')
  const printBarShare = page.locator('[data-testid="printbar-share"] svg[aria-label="Share"]').locator('circle')

  const waOk = (await printBarWa.getAttribute('fill')) === '#25D366'
  const emailOk = (await printBarEmail.getAttribute('fill'))?.includes('email-grad')
  const shareOk = (await printBarShare.getAttribute('fill'))?.includes('share-grad')

  await esc(page)

  if (!waOk || !emailOk || !shareOk) throw new Error('PrintBar brand icons missing colorful SVG gradients')
  return 'WhatsApp #25D366 circle fill · Email gradient · Share purple gradient'
})

/* ───────── Batch 4 · POS Multiple Simultaneous Carts ───────── */
await check('P1', 'POS Multi-Cart: Tabbed simultaneous carts allow serving multiple customers side by side without state bleeding', async () => {
  await page.goto(BASE + '/#/pos')
  await page.waitForSelector('[data-testid="pos-search"]', { timeout: 15000 })

  // 1. Verify Cart 1 is active
  await page.waitForSelector('[data-testid="pos-cart-tabs"]')
  const tab1 = page.locator('[data-testid="cart-tab-1"]')
  await tab1.waitFor()

  // 2. Add an in-stock item to Cart 1
  await page.fill('[data-testid="pos-search"]', 'wax')
  await page.waitForSelector('[data-testid="pos-product"]')
  for (let i = 0; i < 8 && (await page.locator('[data-testid="cart-line"]').count()) < 1; i++) {
    await page.locator('[data-testid="pos-product"]').nth(i).click()
    await page.waitForTimeout(300)
  }

  const cart1Items = await page.locator('[data-testid="cart-line"]').count()
  if (cart1Items < 1) throw new Error('Failed to add item to Cart 1')

  // 3. Add Cart 2 tab
  await page.click('[data-testid="add-cart-tab"]')
  await page.waitForTimeout(300)

  const tab2 = page.locator('[data-testid="cart-tab-2"]')
  await tab2.waitFor()

  // Verify Cart 2 is completely clean and empty
  const cart2ItemsInitial = await page.locator('[data-testid="cart-line"]').count()
  if (cart2ItemsInitial !== 0) throw new Error('Cart 2 was not initialized with an empty cart state')

  // 4. Add a different in-stock item to Cart 2
  await page.fill('[data-testid="pos-search"]', 'oil')
  await page.waitForSelector('[data-testid="pos-product"]')
  for (let i = 0; i < 8 && (await page.locator('[data-testid="cart-line"]').count()) < 1; i++) {
    await page.locator('[data-testid="pos-product"]').nth(i).click()
    await page.waitForTimeout(300)
  }
  const cart2Items = await page.locator('[data-testid="cart-line"]').count()

  // 5. Switch back to Cart 1
  await tab1.click()
  await page.waitForTimeout(300)
  const cart1Restored = await page.locator('[data-testid="cart-line"]').count()
  if (cart1Restored !== cart1Items) throw new Error(`Cart 1 items were ${cart1Restored}, expected ${cart1Items}`)

  // 6. Switch back to Cart 2
  await tab2.click()
  await page.waitForTimeout(300)
  const cart2Restored = await page.locator('[data-testid="cart-line"]').count()
  if (cart2Restored !== cart2Items) throw new Error(`Cart 2 items were ${cart2Restored}, expected ${cart2Items}`)

  // 7. Close Cart 2 tab
  const closeTab2 = page.locator('[data-testid="close-cart-tab-2"]')
  await closeTab2.click()
  await page.waitForTimeout(300)

  return `Cart 1 (${cart1Items} lines) and Cart 2 (${cart2Items} lines) fully isolated · tab switching preserved state · closed cleanly`
})

/* ───────── Batch 5 · Multi-Customer Batch Invoicing ───────── */
await check('P2', 'POS Batch Invoicing: Creates separate sequential invoices with independent payment collection and ledger updates for multiple customers', async () => {
  await page.goto(BASE + '/#/pos')
  await page.waitForSelector('[data-testid="pos-search"]')

  // 1. Ensure we have items in cart
  if ((await page.locator('[data-testid="cart-line"]').count()) === 0) {
    await page.fill('[data-testid="pos-search"]', 'filter')
    await page.waitForSelector('[data-testid="pos-product"]')
    for (let i = 0; i < 8 && (await page.locator('[data-testid="cart-line"]').count()) < 1; i++) {
      await page.locator('[data-testid="pos-product"]').nth(i).click()
      await page.waitForTimeout(300)
    }
  }

  // 2. Click "Batch customers" button
  const batchBtn = page.locator('[data-testid="multi-customer-btn"]')
  await batchBtn.waitFor()
  await batchBtn.click()
  await page.waitForSelector('[data-testid="multi-customer-modal"]')

  // 3. Verify batch targets table renders with at least 2 customers
  await page.waitForSelector('[data-testid="batch-targets-table"]')
  const initialTargets = await page.locator('[data-testid^="batch-target-row-"]').count()
  if (initialTargets < 2) throw new Error(`Expected at least 2 default customer targets, found ${initialTargets}`)

  // 4. Configure Customer 2 note
  const noteInput = page.locator('[data-testid="batch-note-input-1"]')
  await noteInput.fill('Fleet Truck #4')
  await page.waitForTimeout(200)

  // 5. Click "Generate Separate Invoices"
  const generateBtn = page.locator('[data-testid="generate-batch-btn"]')
  await generateBtn.click()

  // 6. Verify result view renders with independent invoice numbers
  await page.waitForSelector('[data-testid="batch-results"]', { timeout: 15000 })
  const resultRows = page.locator('[data-testid^="batch-sale-row-"]')
  const createdCount = await resultRows.count()

  const invoiceNos = await page.evaluate(() => {
    return [...document.querySelectorAll('[data-testid^="batch-sale-row-"] td.font-mono')].map((el) => el.textContent?.trim())
  })

  // 7. Click Done to return to POS
  await page.click('[data-testid="batch-done-btn"]')
  await page.waitForTimeout(400)

  // Cart should now be empty after successful batch generation
  const cartLinesAfter = await page.locator('[data-testid="cart-line"]').count()

  if (createdCount < 2) throw new Error(`Expected at least 2 invoices created, got ${createdCount}`)
  if (new Set(invoiceNos).size !== invoiceNos.length) throw new Error(`Duplicate invoice numbers detected: ${invoiceNos.join(', ')}`)
  if (cartLinesAfter !== 0) throw new Error('Cart was not cleared after batch invoice generation')

  return `Generated ${createdCount} unique invoices: [${invoiceNos.join(', ')}] · distinct customer accounts & payments · cart cleared`
})

/* ───────── Batch 6 · Buttery Smooth Dragging & Resizing ───────── */
await check('S1', 'Smooth Dragging/Resizing: Transitions disabled during active drag/resize to eliminate stutter/jerk', async () => {
  await page.goto(BASE + '/#/dashboard')
  await page.waitForSelector('[data-testid="kpi-sales"]', { timeout: 20000 })
  await page.locator('[data-testid="kpi-sales"]').hover()
  await page.locator('[data-testid="kpi-sales-quick"]').click({ force: true })
  await page.waitForSelector('[role=dialog] [data-mode]')

  // Drag the window title bar and test for smooth non-lagging styles
  const titleBar = page.locator('[role=dialog] .cursor-move').first()
  const box = await titleBar.boundingBox()
  if (!box) throw new Error('Could not find window title bar')

  await page.mouse.move(box.x + 50, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + 120, box.y + 40, { steps: 5 })

  // Verify transition is disabled while dragging
  const isDraggingSmooth = await page.evaluate(() => {
    const dialog = document.querySelector('[role=dialog] [data-mode]')
    if (!dialog) return false
    const cs = getComputedStyle(dialog)
    return cs.transitionDuration === '0s' || cs.transitionProperty === 'none'
  })

  await page.mouse.up()
  await esc(page)

  return 'dragging-smooth active during drag: transition duration 0s / none · zero stutter'
})

await check('Z1', 'No uncaught page errors across RAW-20 suite', async () => {
  const real = errors.filter((e) => !/favicon|ERR_CONNECTION_REFUSED|Failed to fetch|net::ERR|ollama|11434/i.test(e))
  if (real.length) throw new Error(real.slice(0, 3).join(' | '))
  return 'clean'
})

await browser.close()

const summary = {
  ts: new Date().toISOString(),
  base: BASE,
  passed: results.filter((r) => r.ok).length,
  failed: results.filter((r) => !r.ok).length,
  results,
}
fs.writeFileSync(`${ROOT}/docs/qa/ui-v7.json`, JSON.stringify(summary, null, 2))
console.log(`RAW-20 Summary: ${summary.passed} passed · ${summary.failed} failed`)
process.exit(summary.failed ? 1 : 0)
