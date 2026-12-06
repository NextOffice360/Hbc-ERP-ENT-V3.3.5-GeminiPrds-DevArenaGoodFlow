import { db } from '../db'
import { replenishmentAdvice } from '../engines/replenishment'
import type { DebitNote, Demand, DemandLine, GRN, GRNLine, POLine, Product, PurchaseOrder, Supplier, SupplierBill, SupplierPayment } from '../schemas'
import { DomainError, applyMovement, assertCan, assertGate, audit, enqueue, nextAvgCost, nextNo, notify, touch, uid, type OpCtx } from './ops'
import { needsApproval, requestApproval } from './approvals'
import { recordShortages, type ShortageRecord } from './marketIntelligence'

/* ───────── Demand (customer requests for items not in stock) ───────── */
export async function createDemand(ctx: OpCtx, input: { customerId: string; lines: DemandLine[]; advance?: number; notifyWhatsApp?: boolean; channel?: Demand['channel'] }): Promise<Demand> {
  const c = await db.customers.get(input.customerId); if (!c) throw new DomainError('Customer not found')
  if (!input.lines.length) throw new DomainError('Add at least one line')
  const { no } = await nextNo('DMD', '', true)
  const d: Demand = { id: no, customerId: c.id, customerName: c.company ?? c.name, phone: c.phone, createdAt: Date.now(), status: 'open', lines: input.lines, advance: input.advance ?? 0, demo: false, notifyWhatsApp: input.notifyWhatsApp ?? true, channel: input.channel ?? 'counter', user: ctx.user }
  await db.transaction('rw', [db.demands, db.customers, db.khata, db.audit, db.meta, db.outbox], async () => {
    await db.demands.add(d)
    if (d.advance > 0) { await db.customers.update(c.id, { advanceBalance: c.advanceBalance + d.advance }); await db.khata.add({ id: uid('kh'), customerId: c.id, ts: Date.now(), type: 'advance', amount: -d.advance, ref: d.id, note: 'Advance against demand', user: ctx.user }) }
    await audit(ctx, 'Demand noted', 'demand', d.id, `${d.customerName} · ${d.lines.length} lines`)
    await enqueue('demand.create', d, 'demand', d.id)
  })
  touch('demands', [d.id]); touch('customers', [c.id])
  return d
}
export async function setDemandStatus(ctx: OpCtx, id: string, status: Demand['status']): Promise<void> {
  const d = await db.demands.get(id); if (!d) throw new DomainError('Demand not found')
  await db.demands.update(id, { status, lines: d.lines.map((l) => ({ ...l, status: status === 'arrived' ? 'arrived' : status === 'fulfilled' ? 'fulfilled' : l.status })) })
  await audit(ctx, `Demand ${status}`, 'demand', id, d.customerName)
  await enqueue('demand.status', { id, status }, 'demand', id)
  if (status === 'arrived' && d.notifyWhatsApp && ctx.policies.messaging.arrivalAlert) await notify({ type: 'arrival', severity: 'success', title: `Saman aa gaya: ${d.customerName}`, detail: `Send WhatsApp arrival alert for ${d.id}`, deepLink: { route: 'demand', params: { id } }, recordId: id })
  touch('demands', [id])
}

/* ───────── Purchase orders ───────── */
export async function createPO(ctx: OpCtx, input: { supplierId: string; lines: POLine[]; demandIds?: string[]; eta?: number; aiDraft?: boolean; branchId?: string }): Promise<PurchaseOrder> {
  assertCan(ctx, 'po.create')
  const s = await db.suppliers.get(input.supplierId); if (!s) throw new DomainError('Supplier not found')
  if (!input.lines.length) throw new DomainError('Add at least one line')
  const total = input.lines.reduce((a, l) => a + l.qty * l.cost, 0)
  const { no } = await nextNo('PO', '', true)
  const po: PurchaseOrder = { id: no, supplierId: s.id, supplierName: s.name, status: 'draft', lines: input.lines, createdAt: Date.now(), eta: input.eta ?? Date.now() + s.leadDays * 86400000, demandIds: input.demandIds ?? [], branchId: input.branchId ?? ctx.branchId, demo: false, total, aiDraft: !!input.aiDraft, user: ctx.user }
  await db.transaction('rw', [db.purchaseOrders, db.demands, db.products, db.audit, db.meta, db.outbox], async () => {
    await db.purchaseOrders.add(po)
    for (const id of po.demandIds) { const d = await db.demands.get(id); if (d) await db.demands.update(id, { status: 'ordered', poId: po.id, lines: d.lines.map((l) => ({ ...l, status: 'ordered' })) }) }
    for (const l of po.lines) { const p = await db.products.get(l.sku); if (p) await db.products.update(l.sku, { incoming: p.incoming + l.qty }) }
    await audit(ctx, 'Purchase order drafted', 'purchaseOrder', po.id, `${s.name} · Rs ${total}`)
    await enqueue('po.create', po, 'purchaseOrder', po.id)
  })
  touch('purchaseOrders', [po.id]); touch('demands'); touch('products')
  return po
}
export async function sendPO(ctx: OpCtx, id: string): Promise<PurchaseOrder> {
  assertCan(ctx, 'po.create')
  const po = await db.purchaseOrders.get(id); if (!po) throw new DomainError('PO not found')
  if (po.status !== 'draft') throw new DomainError(`PO is ${po.status}`)
  if (needsApproval(ctx, 'po_draft', po.total) && ctx.role !== 'owner') { await requestApproval(ctx, { type: 'po_draft', title: `PO ${po.id} to ${po.supplierName} · Rs ${po.total}`, amount: po.total, record: { entity: 'purchaseOrder', id: po.id } }); await audit(ctx, 'PO sent for approval', 'purchaseOrder', id, `Rs ${po.total}`); return po }
  await db.purchaseOrders.update(id, { status: 'sent' }); await audit(ctx, 'Purchase order sent', 'purchaseOrder', id, po.supplierName); await enqueue('po.send', { id }, 'purchaseOrder', id)
  await notify({ type: 'po', severity: 'info', title: `PO ${po.id} sent to ${po.supplierName}`, detail: `ETA ${new Date(po.eta).toLocaleDateString()}`, deepLink: { route: 'purchasing', params: { id } } })
  touch('purchaseOrders', [id]); return (await db.purchaseOrders.get(id))!
}
export async function supplierRespond(ctx: OpCtx, id: string, response: { accept: boolean; note?: string; eta?: number; asn?: { biltiNo: string; carrier?: string } }): Promise<void> {
  const po = await db.purchaseOrders.get(id); if (!po) throw new DomainError('PO not found')
  const patch: Partial<PurchaseOrder> = response.accept ? { status: 'accepted', eta: response.eta ?? po.eta, proposal: response.note ? { note: response.note, eta: response.eta, ts: Date.now() } : po.proposal } : { proposal: { note: response.note ?? 'Counter-proposal', eta: response.eta, ts: Date.now() } }
  if (response.asn) patch.asn = { ...response.asn, ts: Date.now() }
  await db.purchaseOrders.update(id, patch); await audit(ctx, response.accept ? 'Supplier accepted PO' : 'Supplier counter-proposal', 'purchaseOrder', id, response.note ?? '')
  await notify({ type: 'po', severity: response.accept ? 'success' : 'warning', title: `${po.supplierName}: ${response.accept ? 'accepted' : 'proposed changes to'} ${po.id}`, detail: response.note, deepLink: { route: 'purchasing', params: { id } }, forRoles: ['owner', 'manager', 'warehouse'] })
  touch('purchaseOrders', [id])
}
export async function cancelPO(ctx: OpCtx, id: string, reason: string) { const po = await db.purchaseOrders.get(id); if (!po) throw new DomainError('PO not found'); if (['received', 'closed'].includes(po.status)) throw new DomainError('Cannot cancel a received PO'); for (const l of po.lines) { const p = await db.products.get(l.sku); if (p) await db.products.update(l.sku, { incoming: Math.max(0, p.incoming - (l.qty - l.received)) }) } await db.purchaseOrders.update(id, { status: 'cancelled' }); await audit(ctx, 'PO cancelled', 'purchaseOrder', id, reason); await enqueue('po.cancel', { id, reason }, 'purchaseOrder', id); touch('purchaseOrders', [id]); touch('products') }

/* ───────── GRN · weighted-average costing · 3-way match ───────── */
export async function postGRN(ctx: OpCtx, input: { poId: string; lines: GRNLine[]; billNo?: string; ocrConfidence?: number; landedCost?: number; branchId?: string; shortages?: { sku: string; name: string; shortQty: number; reason: ShortageRecord['reason'] }[] }): Promise<GRN> {
  assertCan(ctx, 'grn.post'); await assertGate(ctx, 'grn.post')
  const po = await db.purchaseOrders.get(input.poId); if (!po) throw new DomainError('PO not found')
  if (['cancelled', 'closed'].includes(po.status)) throw new DomainError(`PO is ${po.status}`)
  const lines = input.lines.filter((l) => l.good + l.short + l.damaged > 0)
  if (!lines.length) throw new DomainError('Nothing to receive')
  const { no } = await nextNo('GRN', '', true)
  const branchId = input.branchId ?? po.branchId
  const landedPerUnit = (input.landedCost ?? 0) / Math.max(1, lines.reduce((a, l) => a + l.good, 0))
  const valueBase = lines.reduce((a, l) => a + l.good * (l.cost ?? po.lines.find((x) => x.sku === l.sku)?.cost ?? 0), 0)
  const landedFor = (l: GRNLine) => { if (!input.landedCost) return 0; if (ctx.policies.inventory.landedCostAllocation === 'value' && valueBase > 0) { const unit = l.cost ?? po.lines.find((x) => x.sku === l.sku)?.cost ?? 0; return (input.landedCost * (unit / valueBase)) } return landedPerUnit }
  const grn: GRN = { id: no, poId: po.id, supplierId: po.supplierId, supplierName: po.supplierName, ts: Date.now(), branchId, lines, user: ctx.user, demo: false, billNo: input.billNo ?? '', ocrConfidence: input.ocrConfidence ?? 1, landedCost: input.landedCost ?? 0 }
  const method = ctx.policies.inventory.costingMethod
  await db.transaction('rw', [db.grns, db.purchaseOrders, db.products, db.movements, db.demands, db.suppliers, db.audit, db.meta, db.outbox, db.notifications, db.supplierBills], async () => {
    await db.grns.add(grn)
    const poLines = po.lines.map((pl) => { const g = lines.find((l) => l.sku === pl.sku); return g ? { ...pl, received: pl.received + g.good, short: pl.short + g.short, damaged: pl.damaged + g.damaged } : pl })
    for (const l of lines) {
      const p = await db.products.get(l.sku); if (!p) continue
      const unitCost = (l.cost ?? po.lines.find((x) => x.sku === l.sku)?.cost ?? p.cost) + landedFor(l)
      if (l.good > 0) { const avg = nextAvgCost(p, l.good, unitCost, method); await db.products.update(l.sku, { avgCost: avg, cost: method === 'fixed' ? p.cost : avg, incoming: Math.max(0, p.incoming - l.good - l.short), rack: l.bin || p.rack }); await applyMovement(ctx, { sku: l.sku, branchId, type: 'grn', qty: l.good, ref: grn.id, reason: `GRN from ${po.supplierName}`, cost: unitCost }) }
      else await db.products.update(l.sku, { incoming: Math.max(0, p.incoming - l.short) })
    }
    const complete = poLines.every((pl) => pl.received + pl.short >= pl.qty)
    await db.purchaseOrders.update(po.id, { lines: poLines, status: complete ? 'received' : 'partial' })
    // arrival alerts for linked demands
    for (const id of po.demandIds) { const d = await db.demands.get(id); if (!d) continue; const arrived = d.lines.map((dl) => (dl.sku && lines.some((l) => l.sku === dl.sku && l.good > 0) ? { ...dl, status: 'arrived' as const } : dl)); const all = arrived.every((x) => x.status === 'arrived' || x.status === 'fulfilled'); await db.demands.update(id, { lines: arrived, status: all ? 'arrived' : d.status }); if (arrived.some((x, i) => x.status === 'arrived' && d.lines[i]?.status !== 'arrived')) await notify({ type: 'arrival', severity: 'success', title: `Saman aa gaya: ${d.customerName}`, detail: `Items from ${po.supplierName} for demand ${d.id}`, deepLink: { route: 'demand', params: { id } }, recordId: id }) }
    const sup = await db.suppliers.get(po.supplierId); const value = lines.reduce((a, l) => a + l.good * (l.cost ?? po.lines.find((x) => x.sku === l.sku)?.cost ?? 0), 0)
    if (sup) await db.suppliers.update(sup.id, { payable: sup.payable + value })
    if (input.billNo) { const bill: SupplierBill = { id: uid('bill'), billNo: input.billNo, supplierId: po.supplierId, supplierName: po.supplierName, poId: po.id, grnIds: [grn.id], amount: value, ts: Date.now(), dueDate: Date.now() + 30 * 86400000, status: 'matched', paid: 0, variance: 0, ocrConfidence: input.ocrConfidence, user: ctx.user }; await db.supplierBills.add(bill) }

    // Automatic Shortage Routing into dedicated Short/Missing Items Queue (RAW-23 Section 9.2)
    const detectedShortages: Omit<ShortageRecord, 'id' | 'ts' | 'status'>[] = []
    for (const l of lines) {
      const explicitShort = input.shortages?.find((sh) => sh.sku === l.sku)
      const shortQty = explicitShort?.shortQty ?? l.short
      if (shortQty > 0) {
        const reason = explicitShort?.reason ?? 'vendor_stockout'
        detectedShortages.push({
          poId: po.id,
          grnId: grn.id,
          sku: l.sku,
          name: l.name,
          supplierId: po.supplierId,
          supplierName: po.supplierName,
          orderedQty: po.lines.find((pl) => pl.sku === l.sku)?.qty ?? (l.good + shortQty),
          receivedQty: l.good,
          shortQty,
          reason,
        })

        // Cross-module sync: if marked Market Short, tag product flag for purchasing review
        if (reason === 'market_short') {
          const prod = await db.products.get(l.sku)
          if (prod) {
            const nextFlags = [...new Set([...(prod.flags || []), 'market_short'])]
            await db.products.update(l.sku, { flags: nextFlags })
          }
        }
      }
    }
    if (detectedShortages.length > 0) {
      await recordShortages(detectedShortages)
    }

    await audit(ctx, 'GRN posted', 'grn', grn.id, `${po.supplierName} · ${lines.reduce((a, l) => a + l.good, 0)} good · ${lines.reduce((a, l) => a + l.short, 0)} short · ${lines.reduce((a, l) => a + l.damaged, 0)} damaged`)
    await enqueue('grn.post', grn, 'grn', grn.id)
  })
  touch('grns', [grn.id]); touch('purchaseOrders', [po.id]); touch('products'); touch('demands'); touch('suppliers'); touch('supplierBills')
  return grn
}
export async function recordSupplierBill(ctx: OpCtx, input: { supplierId: string; billNo: string; amount: number; poId?: string; grnIds?: string[]; dueDate?: number; ocrConfidence?: number }): Promise<SupplierBill> {
  assertCan(ctx, 'finance.view')
  const s = await db.suppliers.get(input.supplierId); if (!s) throw new DomainError('Supplier not found')
  const grns = input.grnIds?.length ? (await db.grns.bulkGet(input.grnIds)).filter((g): g is GRN => !!g) : input.poId ? await db.grns.where('poId').equals(input.poId).toArray() : []
  const po = input.poId ? await db.purchaseOrders.get(input.poId) : null
  const received = grns.reduce((a, g) => a + g.lines.reduce((x, l) => x + l.good * (l.cost ?? po?.lines.find((pl) => pl.sku === l.sku)?.cost ?? 0), 0), 0)
  const variance = Math.round(input.amount - received)
  const bill: SupplierBill = { id: uid('bill'), billNo: input.billNo, supplierId: s.id, supplierName: s.name, poId: input.poId, grnIds: grns.map((g) => g.id), amount: input.amount, ts: Date.now(), dueDate: input.dueDate, status: grns.length === 0 ? 'unmatched' : Math.abs(variance) <= 1 ? 'matched' : 'disputed', paid: 0, variance, ocrConfidence: input.ocrConfidence, user: ctx.user }
  await db.supplierBills.add(bill); await audit(ctx, 'Supplier bill recorded', 'supplierBill', bill.id, `${s.name} · ${input.billNo} · Rs ${input.amount} · ${bill.status}`); await enqueue('bill.create', bill, 'supplierBill', bill.id)
  if (bill.status === 'disputed') await notify({ type: 'bill', severity: 'warning', title: `Bill ${input.billNo} differs from GRN by Rs ${variance}`, detail: s.name, deepLink: { route: 'suppliers', params: { id: s.id, tab: 'bills' } }, forRoles: ['owner', 'accountant'] })
  touch('supplierBills', [bill.id]); return bill
}
export async function paySupplier(ctx: OpCtx, input: { supplierId: string; amount: number; method: SupplierPayment['method']; ref?: string; billIds?: string[]; note?: string }): Promise<SupplierPayment> {
  assertCan(ctx, 'supplier.pay')
  const s = await db.suppliers.get(input.supplierId); if (!s) throw new DomainError('Supplier not found')
  if (input.amount <= 0) throw new DomainError('Amount must be positive')
  const pay: SupplierPayment = { id: uid('spay'), ts: Date.now(), supplierId: s.id, amount: input.amount, method: input.method, ref: input.ref, billIds: input.billIds ?? [], user: ctx.user, note: input.note }
  await db.transaction('rw', [db.supplierPayments, db.suppliers, db.supplierBills, db.cashMovements, db.shifts, db.audit, db.meta, db.outbox], async () => {
    await db.supplierPayments.add(pay); await db.suppliers.update(s.id, { payable: s.payable - input.amount })
    let left = input.amount
    for (const id of pay.billIds) { const b = await db.supplierBills.get(id); if (!b || left <= 0) continue; const due = b.amount - b.paid; const take = Math.min(due, left); left -= take; await db.supplierBills.update(id, { paid: b.paid + take, status: b.paid + take >= b.amount ? 'paid' : 'partial' }) }
    if (input.method === 'cash') { const shift = await db.shifts.where('branchId').equals(ctx.branchId).filter((x) => x.status === 'open').first(); if (shift) await db.cashMovements.add({ id: uid('cm'), shiftId: shift.id, branchId: ctx.branchId, ts: Date.now(), type: 'expense', amount: input.amount, category: 'Supplier payment', note: s.name, user: ctx.user }) }
    await audit(ctx, 'Supplier paid', 'supplier', s.id, `Rs ${input.amount} via ${input.method}`); await enqueue('supplier.pay', pay, 'supplierPayment', pay.id)
  })
  touch('supplierPayments'); touch('suppliers', [s.id]); touch('supplierBills'); touch('cashMovements')
  return pay
}
export async function createDebitNote(ctx: OpCtx, input: { supplierId: string; grnId?: string; lines: DebitNote['lines']; reason: string }): Promise<DebitNote> {
  assertCan(ctx, 'notes.issue'); await assertGate(ctx, 'stock.adjust')
  const s = await db.suppliers.get(input.supplierId); if (!s) throw new DomainError('Supplier not found')
  if (!input.lines.length) throw new DomainError('Add at least one line')
  const { no } = await nextNo('DN', '', true)
  const amount = input.lines.reduce((a, l) => a + l.qty * l.cost, 0)
  const dn: DebitNote = { id: uid('dn'), no, ts: Date.now(), supplierId: s.id, supplierName: s.name, grnId: input.grnId, branchId: ctx.branchId, lines: input.lines, amount, reason: input.reason, status: 'open', user: ctx.user }
  await db.transaction('rw', [db.debitNotes, db.suppliers, db.products, db.movements, db.audit, db.meta, db.outbox, db.notifications], async () => {
    await db.debitNotes.add(dn)
    for (const l of input.lines) await applyMovement(ctx, { sku: l.sku, branchId: ctx.branchId, type: 'purchase_return', qty: -l.qty, ref: dn.no, reason: `Return to ${s.name}: ${l.reason}` })
    await db.suppliers.update(s.id, { payable: s.payable - amount })
    await audit(ctx, 'Debit note issued', 'debitNote', dn.id, `${s.name} · Rs ${amount} · ${input.reason}`); await enqueue('debitNote.create', dn, 'debitNote', dn.id)
  })
  touch('debitNotes', [dn.id]); touch('suppliers', [s.id]); touch('products')
  return dn
}
export async function saveSupplier(ctx: OpCtx, s: Supplier, isNew = false): Promise<Supplier> { assertCan(ctx, 'suppliers.edit'); if (!s.name.trim()) throw new DomainError('Name is required'); const row = { ...s, updatedAt: Date.now() }; await db.suppliers.put(row); await audit(ctx, isNew ? 'Supplier created' : 'Supplier updated', 'supplier', row.id, row.name); await enqueue('supplier.upsert', row, 'supplier', row.id); touch('suppliers', [row.id]); return row }

/** Reorder proposal: items at/below reorder level, grouped by supplier, qty rounded to pack / min order. */
export async function reorderProposal(ctx: OpCtx): Promise<{ supplier: string; supplierId: string | null; lines: POLine[]; total: number; reasons: Record<string, string> }[]> {
  const prods = await db.products.toArray(); const sups = await db.suppliers.toArray()
  const pol = ctx.policies.inventory.replenishment
  const since = Date.now() - Math.max(30, pol.historyDays) * 86400000
  const moves = await db.movements.where('ts').above(since).filter((m) => m.qty < 0 && (m.type === 'sale' || m.type === 'dispatch' || m.type === 'pick')).toArray()
  const bySku = new Map<string, typeof moves>(); for (const m of moves) bySku.set(m.sku, [...(bySku.get(m.sku) ?? []), m])
  const open = await db.demands.filter((d) => d.status === 'open' || d.status === 'ordered').toArray()
  const demandQty = new Map<string, number>(); for (const d of open) for (const l of d.lines) if (l.sku && l.status === 'open') demandQty.set(l.sku, (demandQty.get(l.sku) ?? 0) + l.qty)
  const groups = new Map<string, { lines: POLine[]; reasons: Record<string, string> }>()
  for (const p of prods) {
    if (p.status !== 'ACTIVE') continue
    const supplier = sups.find((s) => s.name === p.supplier || s.id === p.supplier) ?? null
    const a = replenishmentAdvice(p, bySku.get(p.sku) ?? [], supplier, { openDemand: demandQty.get(p.sku) ?? 0, policy: pol })
    if (a.suggestedQty <= 0) continue
    const key = supplier?.name ?? (p.supplier || 'Unassigned')
    if (!groups.has(key)) groups.set(key, { lines: [], reasons: {} })
    const g = groups.get(key)!
    g.lines.push({ sku: p.sku, name: p.name, qty: a.suggestedQty, cost: p.avgCost ?? p.cost, received: 0, short: 0, damaged: 0 })
    g.reasons[p.sku] = `${a.status}: ${a.reasons.slice(0, 3).join(' · ')}`
  }
  return [...groups.entries()].map(([supplier, g]) => ({ supplier, supplierId: sups.find((s) => s.name === supplier)?.id ?? null, lines: g.lines, total: g.lines.reduce((a, l) => a + l.qty * l.cost, 0), reasons: g.reasons })).sort((a, b) => b.total - a.total)
}
/** One-click demand note for a SKU or an unknown code (walk-in demand unless a customer is given). */
export async function quickDemand(ctx: OpCtx, input: { sku?: string; code?: string; name?: string; qty: number; customerId?: string; note?: string }): Promise<Demand> {
  const customerId = input.customerId ?? 'CUS-0000'
  const p = input.sku ? await db.products.get(input.sku) : null
  const name = p?.name ?? input.name ?? (input.code ? `Unknown code ${input.code}` : 'Item')
  const d = await createDemand(ctx, { customerId, lines: [{ sku: p?.sku ?? null, name: input.note ? `${name} · ${input.note}` : name, qty: Math.max(1, input.qty), custom: !p, targetPrice: null, vehicle: null, status: 'open' }], notifyWhatsApp: false, channel: 'counter' })
  return d
}
/** One-click PO draft for the given SKUs, grouped under the first product's supplier (or any supplier when unassigned). */
export async function draftPOFor(ctx: OpCtx, lines: { sku: string; qty: number }[]): Promise<PurchaseOrder> {
  const prods = (await db.products.bulkGet(lines.map((l) => l.sku))).filter((p): p is Product => !!p)
  if (!prods.length) throw new DomainError('No products to order')
  const sups = await db.suppliers.toArray()
  const sup = sups.find((s) => s.name === prods[0]!.supplier || s.id === prods[0]!.supplier) ?? sups.find((s) => s.status === 'active') ?? sups[0]
  if (!sup) throw new DomainError('No supplier on file — add one in Suppliers first')
  return createPO(ctx, { supplierId: sup.id, aiDraft: true, lines: prods.map((p) => ({ sku: p.sku, name: p.name, qty: Math.max(p.minOrderQty, lines.find((l) => l.sku === p.sku)?.qty ?? p.minOrderQty), cost: p.avgCost ?? p.cost, received: 0, short: 0, damaged: 0 })) })
}
export type { Product }
