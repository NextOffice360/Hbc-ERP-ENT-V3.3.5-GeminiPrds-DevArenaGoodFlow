import { db } from '../db'
import type { Bin, PriceChange, Product, StockTakeSession } from '../schemas'
import { DomainError, applyMovement, assertCan, assertGate, audit, enqueue, notify, touch, uid, type OpCtx } from './ops'
import { needsApproval, requestApproval } from './approvals'

export async function adjustStock(ctx: OpCtx, input: { sku: string; branchId?: string; qty: number; reason: string; note?: string }): Promise<void> {
  assertCan(ctx, 'stock.adjust'); await assertGate(ctx, 'stock.adjust')
  if (!input.qty) throw new DomainError('Enter a non-zero quantity')
  if (ctx.policies.inventory.requireReasonOnAdjust && !input.reason.trim()) throw new DomainError('A reason is required for adjustments')
  const branchId = input.branchId ?? ctx.branchId
  await db.transaction('rw', [db.products, db.movements, db.audit, db.meta, db.outbox, db.notifications], async () => {
    await applyMovement(ctx, { sku: input.sku, branchId, type: 'adjust', qty: input.qty, reason: `${input.reason}${input.note ? ' · ' + input.note : ''}` })
    await audit(ctx, 'Stock adjusted', 'product', input.sku, `${input.qty > 0 ? '+' : ''}${input.qty} @ ${branchId} · ${input.reason}`)
    await enqueue('stock.adjust', { ...input, branchId }, 'product', input.sku)
  })
  touch('products', [input.sku]); touch('movements')
}

export async function transferStock(ctx: OpCtx, input: { lines: { sku: string; qty: number }[]; from: string; to: string; note?: string }): Promise<string> {
  assertCan(ctx, 'stock.transfer'); await assertGate(ctx, 'stock.transfer')
  if (input.from === input.to) throw new DomainError('Choose two different branches')
  if (!input.lines.length) throw new DomainError('Add at least one item')
  const ref = `TRF-${Date.now().toString(36).toUpperCase().slice(-6)}`
  await db.transaction('rw', [db.products, db.movements, db.audit, db.meta, db.outbox, db.notifications], async () => {
    for (const l of input.lines) { await applyMovement(ctx, { sku: l.sku, branchId: input.from, type: 'transfer_out', qty: -l.qty, ref, reason: `→ ${input.to}${input.note ? ' · ' + input.note : ''}` }); await applyMovement(ctx, { sku: l.sku, branchId: input.to, type: 'transfer_in', qty: l.qty, ref, reason: `← ${input.from}` }) }
    await audit(ctx, 'Stock transferred', 'transfer', ref, `${input.lines.length} lines · ${input.from} → ${input.to}`)
    await enqueue('stock.transfer', { ref, ...input }, 'transfer', ref)
  })
  touch('products', input.lines.map((l) => l.sku)); touch('movements')
  return ref
}

/* ───────── Stock take (opening-stock plan, cycle counts) ───────── */
export async function startStockTake(ctx: OpCtx, input: { branchId?: string; zone?: string; note?: string }): Promise<StockTakeSession> {
  assertCan(ctx, 'stock.take')
  const s: StockTakeSession = { id: uid('stk'), branchId: input.branchId ?? ctx.branchId, zone: input.zone ?? '', status: 'open', counts: {}, startedBy: ctx.user, startedAt: Date.now(), note: input.note }
  await db.stockTakes.add(s); await audit(ctx, 'Stock take started', 'stockTake', s.id, `${s.branchId}${s.zone ? ' · ' + s.zone : ''}`); touch('stockTakes', [s.id]); return s
}
export async function recordCount(sessionId: string, sku: string, qty: number, add = false): Promise<void> {
  const s = await db.stockTakes.get(sessionId); if (!s || s.status !== 'open') throw new DomainError('Stock take is not open')
  const counts = { ...s.counts, [sku]: add ? (s.counts[sku] ?? 0) + qty : qty }
  await db.stockTakes.update(sessionId, { counts }); touch('stockTakes', [sessionId])
}
export async function postStockTake(ctx: OpCtx, sessionId: string, opts: { zeroUncounted?: boolean } = {}): Promise<StockTakeSession> {
  assertCan(ctx, 'stock.take')
  const s = await db.stockTakes.get(sessionId); if (!s || s.status !== 'open') throw new DomainError('Stock take is not open')
  const skus = Object.keys(s.counts)
  const prods = (await db.products.bulkGet(skus)).filter((p): p is Product => !!p)
  const variance: NonNullable<StockTakeSession['variance']> = []
  await db.transaction('rw', [db.products, db.movements, db.stockTakes, db.audit, db.meta, db.outbox, db.notifications], async () => {
    for (const p of prods) {
      const expected = p.stock[s.branchId] ?? 0, counted = s.counts[p.sku] ?? 0, diff = counted - expected
      if (diff !== 0) { await applyMovement(ctx, { sku: p.sku, branchId: s.branchId, type: 'stocktake', qty: diff, ref: s.id, reason: `Stock take${s.zone ? ' ' + s.zone : ''}` }); await db.products.update(p.sku, { stockSource: 'count' }) }
      variance.push({ sku: p.sku, expected, counted, diff, value: Math.round(diff * (p.avgCost ?? p.cost)) })
    }
    if (opts.zeroUncounted && s.zone) { /* zone-scoped zeroing is deliberate and rare; handled by the UI by adding zero counts explicitly */ }
    await db.stockTakes.update(sessionId, { status: 'posted', postedAt: Date.now(), postedBy: ctx.user, variance })
    await audit(ctx, 'Stock take posted', 'stockTake', sessionId, `${variance.filter((v) => v.diff !== 0).length} variances · value Rs ${variance.reduce((a, v) => a + v.value, 0)}`)
    await enqueue('stocktake.post', { id: sessionId, variance }, 'stockTake', sessionId)
  })
  touch('products'); touch('stockTakes', [sessionId]); touch('movements')
  return (await db.stockTakes.get(sessionId))!
}

/* ───────── Product master ───────── */
export async function saveProduct(ctx: OpCtx, p: Product, opts: { isNew?: boolean } = {}): Promise<Product> {
  assertCan(ctx, 'products.edit')
  if (!p.sku.trim() || !p.name.trim()) throw new DomainError('SKU and name are required')
  const existing = await db.products.get(p.sku)
  if (opts.isNew && existing) throw new DomainError(`SKU ${p.sku} already exists`)
  if (p.barcodes.length) { const clash = await db.products.where('barcodes').anyOf(p.barcodes).filter((x) => x.sku !== p.sku).first(); if (clash) throw new DomainError(`Barcode already used by ${clash.sku} · ${clash.name}`) }
  const next: Product = { ...p, updatedAt: Date.now() }
  // price-change approvals (Owner policy): big changes queue instead of applying
  if (existing && ctx.policies.features.priceApprovals && ctx.role !== 'owner') {
    for (const f of ['retail', 'wholesale', 'cost'] as const) {
      const from = existing[f], to = p[f]
      if (from > 0 && to !== from && Math.abs((to - from) / from) * 100 >= ctx.policies.pricing.priceChangeApprovalPct) {
        const pc: PriceChange = { id: uid('pc'), sku: p.sku, name: p.name, field: f, from, to, effectiveFrom: Date.now(), status: 'pending', requestedBy: ctx.user, ts: Date.now() }
        await db.priceChanges.add(pc)
        const ap = await requestApproval(ctx, { type: 'price_change', title: `${f} ${from} → ${to} on ${p.sku}`, amount: Math.abs(to - from), record: { entity: 'priceChange', id: pc.id } })
        await db.priceChanges.update(pc.id, { approvalId: ap.id })
        ;(next as Record<string, unknown>)[f] = from
      }
    }
  }
  await db.transaction('rw', [db.products, db.movements, db.audit, db.meta, db.outbox, db.notifications], async () => {
    await db.products.put(next)
    if (opts.isNew) { for (const [b, q] of Object.entries(next.stock)) if (q) { await db.products.update(next.sku, { stock: { ...next.stock, [b]: 0 } }); await applyMovement(ctx, { sku: next.sku, branchId: b, type: 'opening', qty: q, reason: 'Opening stock' }) } }
    await audit(ctx, opts.isNew ? 'Product created' : 'Product updated', 'product', next.sku, next.name)
    await enqueue('product.upsert', next, 'product', next.sku)
  })
  touch('products', [next.sku])
  return (await db.products.get(next.sku))!
}
export async function saveProductDescription(ctx: OpCtx, sku: string, description: string): Promise<Product> {
  assertCan(ctx, 'products.edit')
  const p = await db.products.get(sku)
  if (!p) throw new DomainError('Product not found')
  const history = p.descriptionRevisions ?? []
  const nextHistory = [{ text: description, ts: Date.now(), by: ctx.user }, ...history].slice(0, 20)
  const patch = { description, descriptionRevisions: nextHistory, updatedAt: Date.now() }
  await db.products.update(sku, patch)
  await audit(ctx, 'Product description updated', 'product', sku, description.slice(0, 100))
  touch('products', [sku])
  return (await db.products.get(sku))!
}

export async function bulkPatchProducts(ctx: OpCtx, skus: string[], patch: Partial<Product>): Promise<number> {
  assertCan(ctx, 'products.edit')
  const rows = (await db.products.bulkGet(skus)).filter((r): r is Product => !!r).map((r) => ({ ...r, ...patch, updatedAt: Date.now() }))
  await db.transaction('rw', [db.products, db.audit, db.meta, db.outbox], async () => { await db.products.bulkPut(rows); await audit(ctx, 'Bulk edit', 'product', undefined, `${rows.length} items · ${Object.keys(patch).join(', ')}`); await enqueue('product.bulkPatch', { skus, patch }, 'product', `bulk-${Date.now()}`) })
  touch('products', skus)
  return rows.length
}
export async function schedulePriceChange(ctx: OpCtx, input: { sku: string; field: 'retail' | 'wholesale' | 'cost'; to: number; effectiveFrom: number; reason?: string }): Promise<PriceChange> {
  assertCan(ctx, 'pricing.edit')
  const p = await db.products.get(input.sku); if (!p) throw new DomainError('Product not found')
  const pc: PriceChange = { id: uid('pc'), sku: p.sku, name: p.name, field: input.field, from: p[input.field], to: input.to, effectiveFrom: input.effectiveFrom, status: ctx.role === 'owner' ? 'approved' : 'pending', requestedBy: ctx.user, ts: Date.now(), reason: input.reason }
  await db.priceChanges.add(pc)
  if (pc.status === 'pending' && needsApproval(ctx, 'price_change', Math.abs(pc.to - pc.from))) { const ap = await requestApproval(ctx, { type: 'price_change', title: `${pc.field} ${pc.from} → ${pc.to} on ${pc.sku}`, amount: Math.abs(pc.to - pc.from), record: { entity: 'priceChange', id: pc.id } }); await db.priceChanges.update(pc.id, { approvalId: ap.id }) }
  await audit(ctx, 'Price change scheduled', 'priceChange', pc.id, `${pc.sku} ${pc.field} ${pc.from} → ${pc.to}`)
  touch('priceChanges', [pc.id])
  await applyDuePriceChanges()
  return pc
}
/** Apply approved price changes whose effective date has arrived (called on app start and by the scheduler tick). */
export async function applyDuePriceChanges(): Promise<number> {
  const due = await db.priceChanges.where('status').equals('approved').filter((p) => p.effectiveFrom <= Date.now()).toArray()
  for (const pc of due) { await db.products.update(pc.sku, { [pc.field]: pc.to, updatedAt: Date.now() } as never); await db.priceChanges.update(pc.id, { status: 'applied' }) }
  if (due.length) { touch('products', due.map((d) => d.sku)); touch('priceChanges') }
  return due.length
}
export async function saveBin(ctx: OpCtx, bin: Bin) { await db.bins.put(bin); await audit(ctx, 'Bin saved', 'bin', bin.id, bin.code); touch('bins', [bin.id]) }
export async function alertDeadStock(ctx: OpCtx, days = 90) { const since = Date.now() - days * 86400000; const sold = new Set((await db.movements.where('ts').above(since).filter((m) => m.type === 'sale').toArray()).map((m) => m.sku)); const dead = (await db.products.toArray()).filter((p) => !sold.has(p.sku) && Object.values(p.stock).some((v) => v > 0)); if (dead.length) await notify({ type: 'dead_stock', severity: 'info', title: `${dead.length} items unsold for ${days} days`, deepLink: { route: 'products', params: { filter: 'dead' } }, forRoles: ['owner', 'manager'] }); return dead }
