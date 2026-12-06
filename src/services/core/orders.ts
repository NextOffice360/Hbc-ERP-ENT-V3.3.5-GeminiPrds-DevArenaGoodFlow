import { db } from '../db'
import type { Order, OrderStage, PickList, RMA } from '../schemas'
import { ORDER_STAGES } from '../schemas'
import { DomainError, applyMovement, assertCan, assertGate, audit, enqueue, notify, openShiftFor, touch, uid, type OpCtx } from './ops'
import { needsApproval, requestApproval } from './approvals'

const FLOW: OrderStage[] = ['new', 'verified', 'allocated', 'warehouse', 'packed', 'dispatched', 'delivered']
export const nextStage = (s: OrderStage): OrderStage | null => (s === 'rma' ? null : FLOW[FLOW.indexOf(s) + 1] ?? null)
export const stageIndex = (s: OrderStage) => ORDER_STAGES.indexOf(s)

async function logStep(orderId: string, step: string, user: string, detail?: string, branchId?: string) { await db.fulfilment.add({ id: uid('fe'), orderId, ts: Date.now(), step, user, detail, branchId }) }

export async function createOrder(ctx: OpCtx, input: Omit<Order, 'id' | 'stage' | 'createdAt' | 'history' | 'demo' | 'total' | 'lines'> & { lines: Order['lines']; id?: string }): Promise<Order> {
  if (!input.lines.length) throw new DomainError('Order has no lines')
  const total = input.lines.reduce((a, l) => a + l.qty * l.price, 0)
  const o: Order = { ...input, id: input.id ?? `ORD-${Date.now().toString(36).toUpperCase().slice(-6)}`, stage: 'new', createdAt: Date.now(), history: [{ stage: 'new', ts: Date.now(), user: ctx.user }], demo: false, total, lines: input.lines.map((l) => ({ ...l, picked: 0, packed: false, delivered: 0, backordered: 0 })) }
  await db.transaction('rw', [db.orders, db.fulfilment, db.audit, db.meta, db.outbox, db.notifications], async () => { await db.orders.add(o); await logStep(o.id, 'Order received', ctx.user, o.channel, o.branchId); await audit(ctx, 'Order created', 'order', o.id, `${o.channel} · Rs ${total}`); await enqueue('order.create', o, 'order', o.id) })
  await notify({ type: 'new_order', severity: 'info', title: `New ${o.channel} order ${o.id}`, detail: `${o.customerName} · Rs ${total}`, deepLink: { route: 'orders', params: { id: o.id }, drawer: { kind: 'order', props: { id: o.id } } }, forRoles: ['owner', 'manager', 'warehouse', 'support'] })
  touch('orders', [o.id])
  return o
}

/** Move an order forward (or to RMA). Each transition has its own side-effects: reserve, pick, pack, dispatch (stock out), POD. */
export async function advanceOrder(ctx: OpCtx, orderId: string, to: OrderStage, extra: { note?: string; courier?: string; trackingNo?: string; driver?: string; tote?: string; weightKg?: number; boxSize?: string; pod?: Order['pod']; codCollected?: number } = {}): Promise<Order> {
  assertCan(ctx, 'orders.manage')
  const o = await db.orders.get(orderId); if (!o) throw new DomainError('Order not found')
  if (to !== 'rma' && stageIndex(to) <= stageIndex(o.stage) && !(o.stage === 'rma')) throw new DomainError(`Order is already ${o.stage}`)
  if (to === 'dispatched') { assertCan(ctx, 'orders.dispatch'); await assertGate(ctx, 'orders.dispatch') }
  if (to === 'packed' && o.lines.some((l) => l.picked < l.qty && l.backordered === 0)) throw new DomainError('Pick every line (or mark short) before packing')
  const allBranches = await db.branches.toArray()
  const targetBranchName = allBranches.find((b) => b.id === o.branchId)?.name || (o.branchId === 'wh' ? 'Central Warehouse' : o.branchId)
  await db.transaction('rw', [db.orders, db.products, db.branches, db.movements, db.fulfilment, db.cashMovements, db.shifts, db.audit, db.meta, db.outbox, db.notifications, db.approvals], async () => {
    const patch: Partial<Order> = { stage: to, history: [...o.history, { stage: to, ts: Date.now(), user: ctx.user, note: extra.note }], courier: extra.courier ?? o.courier, trackingNo: extra.trackingNo ?? o.trackingNo, driver: extra.driver ?? o.driver, tote: extra.tote ?? o.tote, weightKg: extra.weightKg ?? o.weightKg, boxSize: extra.boxSize ?? o.boxSize }
    if (to === 'allocated' || (to === 'verified' && ctx.policies.inventory.autoReserveOnVerify)) {
      for (const l of o.lines) {
        const p = await db.products.get(l.sku)
        if (!p) continue
        const physical = p.stock[o.branchId] ?? 0
        const reserved = p.reserved ?? 0
        const avail = physical - reserved
        if (avail < l.qty && !ctx.policies.inventory.allowNegativeStock) {
          const altBranches = Object.entries(p.stock || {})
            .filter(([bId, sQty]) => bId !== o.branchId && (sQty as number) > 0)
            .map(([bId, sQty]) => {
              const bName = allBranches.find((b) => b.id === bId)?.name || bId
              return `${bName}: ${sQty} units`
            })
          const altText = altBranches.length > 0
            ? `Alternative stock available in: ${altBranches.join(', ')}.`
            : 'No stock available in other warehouses.'
          throw new DomainError(
            `Cannot reserve ${l.qty} × ${l.name} (${l.sku}) at ${targetBranchName}. Physical stock: ${physical}, Already reserved: ${reserved}, Free to reserve: ${Math.max(0, avail)}. ${altText} Action: Transfer stock from another warehouse, release unfulfilled reservations, or order more from supplier.`,
            'stock'
          )
        }
        await db.products.update(l.sku, { reserved: reserved + l.qty })
      }
      if (to === 'verified' && ctx.policies.inventory.autoReserveOnVerify) patch.stage = 'allocated', patch.history!.push({ stage: 'allocated', ts: Date.now(), user: 'auto-reserve' })
    }
    if (to === 'dispatched') {
      for (const l of o.lines) { const qty = l.picked || l.qty; const p = await db.products.get(l.sku); if (p) await db.products.update(l.sku, { reserved: Math.max(0, p.reserved - l.qty) }); await applyMovement(ctx, { sku: l.sku, branchId: o.branchId, type: 'dispatch', qty: -qty, ref: o.id, reason: `Dispatched · ${extra.courier ?? o.courier ?? 'own delivery'}` }) }
      patch.lines = o.lines.map((l) => ({ ...l, delivered: l.picked || l.qty }))
    }
    if (to === 'delivered') {
      patch.pod = extra.pod ?? { ts: Date.now(), by: ctx.user }
      if (o.paymentStatus === 'cod' && (extra.codCollected ?? 0) > 0) { patch.codCollected = extra.codCollected; patch.paymentStatus = 'paid'; const shift = await openShiftFor(ctx.branchId); if (shift) await db.cashMovements.add({ id: uid('cm'), shiftId: shift.id, branchId: ctx.branchId, ts: Date.now(), type: 'cod_handover', amount: extra.codCollected!, category: 'COD collected', note: `${o.id} · ${o.customerName}`, user: ctx.user }) }
    }
    if (to === 'rma') { for (const l of o.lines) { const p = await db.products.get(l.sku); if (p && stageIndex(o.stage) >= 2 && stageIndex(o.stage) < 5) await db.products.update(l.sku, { reserved: Math.max(0, p.reserved - l.qty) }) } }
    await db.orders.update(orderId, patch)
    await logStep(orderId, `Stage → ${patch.stage}`, ctx.user, extra.note ?? extra.trackingNo ?? extra.courier, o.branchId)
    await audit(ctx, `Order ${patch.stage}`, 'order', orderId, extra.note ?? '')
    await enqueue('order.stage', { id: orderId, to: patch.stage, extra }, 'order', orderId)
  })
  if (to === 'dispatched') await notify({ type: 'dispatch', severity: 'success', title: `${o.id} dispatched`, detail: `${o.customerName} · ${extra.courier ?? o.courier ?? 'driver'} ${extra.trackingNo ?? ''}`, deepLink: { route: 'orders', params: { id: orderId } }, forRoles: ['owner', 'manager', 'support'] })
  touch('orders', [orderId]); touch('products'); touch('fulfilment')
  return (await db.orders.get(orderId))!
}

/* ───────── Warehouse floor: pick lists, picks, packs ───────── */
export async function createPickList(ctx: OpCtx, orderIds: string[], tote?: string): Promise<PickList> {
  assertCan(ctx, 'wh.operate')
  const orders = (await db.orders.bulkGet(orderIds)).filter((o): o is Order => !!o && ['allocated', 'warehouse'].includes(o.stage))
  if (!orders.length) throw new DomainError('Select allocated orders')
  const prodRows = await db.products.bulkGet([...new Set(orders.flatMap((o) => o.lines.map((l) => l.sku)))])
  const racks = new Map<string, string>(); for (const p of prodRows) if (p) racks.set(p.sku, p.rack)
  const lines = orders.flatMap((o) => o.lines.map((l) => ({ orderId: o.id, sku: l.sku, name: l.name, rack: l.rack || racks.get(l.sku) || '', qty: l.qty, picked: l.picked })))
  lines.sort((a, b) => a.rack.localeCompare(b.rack, undefined, { numeric: true }))
  const pl: PickList = { id: uid('pick'), orderIds: orders.map((o) => o.id), lines, tote, status: 'open', createdBy: ctx.user, ts: Date.now(), branchId: ctx.branchId }
  await db.transaction('rw', [db.pickLists, db.orders, db.fulfilment, db.audit, db.meta, db.outbox], async () => {
    await db.pickLists.add(pl)
    for (const o of orders) { await db.orders.update(o.id, { stage: 'warehouse', pickListId: pl.id, tote: tote ?? o.tote, history: [...o.history, { stage: 'warehouse', ts: Date.now(), user: ctx.user, note: `Pick list ${pl.id}` }] }); await logStep(o.id, 'Pick list created', ctx.user, pl.id, ctx.branchId) }
    await audit(ctx, 'Pick list created', 'pickList', pl.id, `${orders.length} orders · ${lines.length} lines`); await enqueue('picklist.create', pl, 'pickList', pl.id)
  })
  touch('pickLists', [pl.id]); touch('orders', pl.orderIds)
  return pl
}
export async function recordPick(ctx: OpCtx, pickListId: string, orderId: string, sku: string, qty: number, opts: { short?: boolean; reason?: string } = {}): Promise<void> {
  assertCan(ctx, 'wh.operate')
  const pl = await db.pickLists.get(pickListId); const o = await db.orders.get(orderId)
  if (!pl || !o) throw new DomainError('Pick list / order not found')
  const line = o.lines.find((l) => l.sku === sku); if (!line) throw new DomainError('Item is not on this order')
  const picked = Math.min(line.qty, line.picked + qty)
  const backordered = opts.short ? line.qty - picked : line.backordered
  await db.transaction('rw', [db.pickLists, db.orders, db.fulfilment, db.audit, db.meta, db.outbox, db.approvals, db.notifications], async () => {
    await db.orders.update(orderId, { lines: o.lines.map((l) => (l.sku === sku ? { ...l, picked, backordered } : l)) })
    await db.pickLists.update(pickListId, { lines: pl.lines.map((l) => (l.orderId === orderId && l.sku === sku ? { ...l, picked } : l)) })
    await logStep(orderId, opts.short ? 'Short pick' : 'Picked', ctx.user, `${line.name} × ${qty}${opts.short ? ' · short ' + backordered + ' · ' + (opts.reason ?? '') : ''}`, ctx.branchId)
    if (opts.short && needsApproval(ctx, 'short_pick', backordered)) await requestApproval(ctx, { type: 'short_pick', title: `Short pick ${line.name} on ${orderId} (${backordered} missing)`, amount: backordered, record: { entity: 'order', id: orderId }, payload: { sku, reason: opts.reason } })
    await enqueue('pick.record', { pickListId, orderId, sku, qty, short: opts.short }, 'order', orderId)
  })
  touch('orders', [orderId]); touch('pickLists', [pickListId]); touch('fulfilment')
}
export async function completePickList(ctx: OpCtx, pickListId: string): Promise<void> { const pl = await db.pickLists.get(pickListId); if (!pl) throw new DomainError('Pick list not found'); await db.pickLists.update(pickListId, { status: 'done' }); await audit(ctx, 'Pick list completed', 'pickList', pickListId); touch('pickLists', [pickListId]) }
export async function packOrder(ctx: OpCtx, orderId: string, input: { weightKg?: number; boxSize?: string; verifiedSkus?: string[]; lines?: { sku: string; picked: number }[] }): Promise<Order> {
  const o = await db.orders.get(orderId); if (!o) throw new DomainError('Order not found')
  let currentLines = o.lines
  if (input.lines && input.lines.length > 0) {
    currentLines = o.lines.map((l) => {
      const match = input.lines?.find((vl) => vl.sku === l.sku)
      return match ? { ...l, picked: match.picked } : l
    })
    await db.orders.update(orderId, { lines: currentLines })
  }
  const missing = currentLines.filter((l) => l.picked + l.backordered < l.qty)
  if (missing.length) throw new DomainError(`Not fully picked: ${missing.map((m) => m.name).join(', ')}`)
  if (input.verifiedSkus) { const unverified = currentLines.filter((l) => l.picked > 0 && !input.verifiedSkus!.includes(l.sku)); if (unverified.length) throw new DomainError(`Scan to verify: ${unverified.map((m) => m.name).join(', ')}`) }
  await db.orders.update(orderId, { lines: currentLines.map((l) => ({ ...l, packed: true })) })
  return advanceOrder(ctx, orderId, 'packed', { weightKg: input.weightKg, boxSize: input.boxSize, note: `Packed · ${input.boxSize ?? ''} ${input.weightKg ? input.weightKg + ' kg' : ''}` })
}

/* ───────── RMA ───────── */
export async function createRMA(ctx: OpCtx, input: { orderId: string; lines: RMA['lines']; resolution: RMA['resolution']; note?: string }): Promise<RMA> {
  assertCan(ctx, 'pos.return')
  const o = await db.orders.get(input.orderId); if (!o) throw new DomainError('Order not found')
  if (!input.lines.length) throw new DomainError('Select items')
  const amount = input.lines.reduce((a, l) => a + l.qty * (o.lines.find((x) => x.sku === l.sku)?.price ?? 0), 0)
  const rma: RMA = { id: uid('rma'), orderId: o.id, customerId: o.customerId, ts: Date.now(), lines: input.lines, resolution: input.resolution, amount, user: ctx.user, note: input.note }
  await db.transaction('rw', [db.rmas, db.orders, db.products, db.movements, db.customers, db.khata, db.fulfilment, db.audit, db.meta, db.outbox, db.notifications], async () => {
    await db.rmas.add(rma)
    for (const l of input.lines) if (l.condition === 'resaleable' && stageIndex(o.stage) >= 5) await applyMovement(ctx, { sku: l.sku, branchId: o.branchId, type: 'return', qty: l.qty, ref: rma.id, reason: `RMA ${o.id}` })
    if (input.resolution === 'khata_credit') { const c = await db.customers.get(o.customerId); if (c) { await db.khata.add({ id: uid('kh'), customerId: c.id, ts: Date.now(), type: 'credit_note', amount: -amount, ref: rma.id, user: ctx.user }); await db.customers.update(c.id, { khataBalance: c.khataBalance - amount }) } }
    await db.orders.update(o.id, { stage: 'rma', rmaId: rma.id, history: [...o.history, { stage: 'rma', ts: Date.now(), user: ctx.user, note: input.resolution }] })
    await logStep(o.id, 'RMA opened', ctx.user, `${input.resolution} · Rs ${amount}`, o.branchId)
    await audit(ctx, 'RMA created', 'rma', rma.id, `${o.id} · ${input.resolution} · Rs ${amount}`); await enqueue('rma.create', rma, 'rma', rma.id)
  })
  touch('rmas', [rma.id]); touch('orders', [o.id]); touch('products'); touch('customers')
  return rma
}
export async function saveOrderNotes(ctx: OpCtx, orderId: string, notes: string) { await db.orders.update(orderId, { notes }); await audit(ctx, 'Order note', 'order', orderId, notes.slice(0, 80)); touch('orders', [orderId]) }
export async function setOrderPriority(ctx: OpCtx, orderId: string, priority: boolean) { await db.orders.update(orderId, { priority }); await audit(ctx, priority ? 'Order prioritised' : 'Order priority removed', 'order', orderId); touch('orders', [orderId]) }
