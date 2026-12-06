/* eslint-disable @typescript-eslint/no-explicit-any */
import { db } from '../db'
import { ApprovalSchema, DemandSchema, GRNSchema, KbArticleSchema, MovementSchema, OrderSchema, PromotionSchema, PurchaseOrderSchema, SaleSchema, ShiftSchema, ThreadSchema, type Bin, type Customer, type Device, type KhataEntry, type Notification, type Product, type User } from '../schemas'
import { DEMO_USERS } from '../permissions'
import type { Policies } from '../policies'

/** Anchor demo timestamps to "today 22:00" and clamp to the past so history always reads naturally. */
export function makeClock(now = Date.now()) { const anchor = new Date(now); anchor.setHours(22, 0, 0, 0); const base = anchor.getTime(); return (offset: number | undefined | null, fallback = base) => { if (offset === undefined || offset === null) return fallback; return Math.min(now - 60000, base + Number(offset)) } }

/** Materialise the operational demo ledgers shipped in seed.json into the Dexie v2 tables. Idempotent per seed version. */
export async function seedOperations(seed: any, products: Product[], customers: Customer[], policies: Policies, now = Date.now()) {
  const at = makeClock(now)
  const pmap = new Map(products.map((p) => [p.sku, p]))
  const cmap = new Map(customers.map((c) => [c.id, c]))
  const shifts = (seed.shifts ?? []).map((s: any) => ShiftSchema.parse({ ...s, openedAt: at(s.openedOffset), closedAt: s.closedOffset != null ? at(s.closedOffset) : undefined, tillId: 'main', totalsByMethod: s.totalsByMethod ?? {} }))
  const sales = (seed.sales ?? []).map((s: any) => SaleSchema.parse({ ...s, no: s.id, ts: at(s.tsOffset), type: 'sale', channel: s.channel ?? 'POS', lines: s.lines.map((l: any) => ({ ...l, taxPct: 0, taxAmount: 0 })), taxable: s.total, salesTax: s.tax ?? 0, furtherTax: 0, promoDiscount: 0, syncState: 'synced', appliedPromotions: [], loyaltyEarned: 0 }))
  const movements = (seed.movements ?? []).map((m: any) => MovementSchema.parse({ ...m, ts: at(m.tsOffset) }))
  const orders = (seed.orders ?? []).map((o: any) => OrderSchema.parse({ ...o, createdAt: at(o.createdOffset), history: (o.history ?? []).map((h: any) => ({ stage: h.stage, ts: at(h.tsOffset), user: h.user })), lines: o.lines.map((l: any) => ({ ...l, delivered: ['delivered'].includes(o.stage) ? l.qty : 0, backordered: 0 })) }))
  const demands = (seed.demands ?? []).map((d: any) => DemandSchema.parse({ ...d, createdAt: at(d.createdOffset), lines: d.lines.map((l: any) => ({ ...l, status: d.status === 'open' ? 'open' : d.status })) }))
  const pos = (seed.purchaseOrders ?? []).map((p: any) => PurchaseOrderSchema.parse({ ...p, createdAt: at(p.createdOffset), eta: at(p.etaOffset, now + 5 * 86400000) }))
  const grns = (seed.grns ?? []).map((g: any) => GRNSchema.parse({ ...g, ts: at(g.tsOffset), supplierId: pos.find((p: any) => p.id === g.poId)?.supplierId }))
  const approvals = (seed.approvals ?? []).map((a: any) => ApprovalSchema.parse({ ...a, ts: at(a.tsOffset) }))

  // Khata ledger reconstructed from each customer's aging buckets (opening invoices per bucket) so statements and aging agree.
  const khata: KhataEntry[] = []
  for (const c of customers) {
    if (c.khataBalance <= 0) continue
    const buckets: [number, number][] = [[c.aging.b90, 110], [c.aging.b61, 75], [c.aging.b31, 45], [c.aging.b0, 12]]
    let acc = 0
    for (const [amt, days] of buckets) if (amt > 0) { khata.push({ id: `kh-${c.id}-${days}`, customerId: c.id, ts: now - days * 86400000, type: 'invoice', amount: amt, ref: `INV-OPEN-${days}`, note: 'Opening khata (from aging)', user: 'Import', branchId: 'main' }); acc += amt }
    const diff = c.khataBalance - acc
    if (Math.abs(diff) > 0) khata.push({ id: `kh-${c.id}-adj`, customerId: c.id, ts: now - 5 * 86400000, type: diff > 0 ? 'invoice' : 'payment', amount: diff, ref: 'OPEN-ADJ', note: 'Opening balance adjustment', user: 'Import', branchId: 'main' })
  }
  for (const s of sales) for (const p of s.payments) if (p.method === 'khata' && cmap.has(s.customerId)) khata.push({ id: `kh-${s.id}`, customerId: s.customerId, ts: s.ts, type: 'invoice', amount: p.amount, ref: s.no, user: s.user, branchId: s.branchId })

  const bins: Bin[] = [...new Set(products.map((p) => p.rack).filter(Boolean))].sort().map((code) => ({ id: `bin-${code}`, branchId: code.startsWith('W') ? 'wh' : 'main', code, zone: code.replace(/\d+$/, ''), qr: `BIN:${code}` }))
  const users: User[] = Object.entries(DEMO_USERS).map(([role, name], i) => ({ id: `usr-${role}`, name, role: role as User['role'], branchIds: role === 'warehouse' ? ['wh'] : ['main', 'wh', 'b2'], pin: role === 'owner' ? '1234' : String(1000 + i * 111), phone: '', active: true, createdAt: now - 400 * 86400000 }))
  const devices: Device[] = [{ id: 'DEV-COUNTER-1', name: 'Counter PC', platform: 'desktop', fingerprint: 'demo', approved: true, branchId: 'main', userName: DEMO_USERS.cashier, lastSeen: now - 3600000, registeredAt: now - 200 * 86400000, locked: false }, { id: 'DEV-WH-TAB', name: 'Warehouse tablet', platform: 'android', fingerprint: 'demo', approved: true, branchId: 'wh', userName: DEMO_USERS.warehouse, lastSeen: now - 7200000, registeredAt: now - 150 * 86400000, locked: false }, { id: 'DEV-FIELD-PH', name: 'Kashif phone', platform: 'android', fingerprint: 'demo', approved: false, branchId: 'main', userName: DEMO_USERS.field_salesman, lastSeen: now - 1800000, registeredAt: now - 1800000, locked: false }]
  const threads = [
    ThreadSchema.parse({ id: 'thr-ord-1', subject: `Order ${orders[0]?.id ?? 'ORD'} delivery address`, recordRef: orders[0]?.id, recordEntity: 'order', participants: [DEMO_USERS.support, DEMO_USERS.driver], queue: 'support', slaMinutes: 30, status: 'open', createdAt: now - 50 * 60000, updatedAt: now - 20 * 60000, messages: [{ id: 'm1', ts: now - 50 * 60000, from: orders[0]?.customerName ?? 'Customer', kind: 'external', text: 'Please deliver after 6 pm, gate is closed earlier.', attachments: [] }, { id: 'm2', ts: now - 20 * 60000, from: DEMO_USERS.support, kind: 'internal', text: 'Saleem bhai, note the delivery window.', attachments: [] }] }),
    ThreadSchema.parse({ id: 'thr-po-1', subject: `PO ${pos[0]?.id ?? 'PO'} ETA`, recordRef: pos[0]?.id, recordEntity: 'purchaseOrder', participants: [DEMO_USERS.owner, pos[0]?.supplierName ?? 'Supplier'], queue: 'supplier', slaMinutes: 240, status: 'waiting', createdAt: now - 26 * 3600000, updatedAt: now - 3 * 3600000, firstResponseAt: now - 24 * 3600000, messages: [{ id: 'm3', ts: now - 26 * 3600000, from: DEMO_USERS.owner, kind: 'external', text: 'Bhai, Musavir spray paint kab tak aa jayega?', attachments: [] }, { id: 'm4', ts: now - 3 * 3600000, from: pos[0]?.supplierName ?? 'Supplier', kind: 'external', text: 'Kal subah bilti bhej denge, 2 din mein pohnch jayega.', attachments: [] }] }),
    ThreadSchema.parse({ id: 'thr-int-1', subject: 'Rack A12 relabel', participants: [DEMO_USERS.manager, DEMO_USERS.warehouse], queue: 'internal', status: 'open', createdAt: now - 2 * 86400000, updatedAt: now - 86400000, firstResponseAt: now - 86400000, messages: [{ id: 'm5', ts: now - 2 * 86400000, from: DEMO_USERS.manager, kind: 'internal', text: 'Hamid, A12 ka label phat gaya hai — Label Studio se naya print kar lo.', attachments: [] }, { id: 'm6', ts: now - 86400000, from: DEMO_USERS.warehouse, kind: 'internal', text: 'Ho gaya, 2 copies lagayi hain.', attachments: [] }] }),
  ]
  const kb = [
    KbArticleSchema.parse({ id: 'kb-1', question: 'Return policy?', answer: `Returns within ${policies.pos.returnWindowDays} days with receipt; items must be unused. Oils and opened chemicals are not returnable.`, status: 'approved', source: 'owner', ts: now - 30 * 86400000, hits: 42, tags: ['returns'] }),
    KbArticleSchema.parse({ id: 'kb-2', question: 'Do you deliver outside Lahore?', answer: 'Yes — via courier (COD or advance). Delivery charges depend on weight and city.', status: 'approved', source: 'owner', ts: now - 28 * 86400000, hits: 31, tags: ['delivery'] }),
    KbArticleSchema.parse({ id: 'kb-3', question: 'Which polish suits a white car?', answer: 'Bullsone Nano Tech wax for white cars, or Kangaroo Carnauba hard wax for deeper gloss.', status: 'pending', source: 'bot', ts: now - 2 * 86400000, hits: 3, tags: ['products'] }),
    KbArticleSchema.parse({ id: 'kb-4', question: 'Warranty on LED headlights?', answer: 'Bot drafted: 6 months on LED bulbs against manufacturing defects. Owner to confirm.', status: 'pending', source: 'bot', ts: now - 86400000, hits: 1, tags: ['warranty'] }),
  ]
  const promotions = [
    PromotionSchema.parse({ id: 'promo-carcare', name: 'Car Care 10% off (3+)', type: 'pct_off_line', scope: { lineItems: ['Car Care'], categories: [], skus: [], customerTypes: [], channels: [] }, condition: { minQty: 3, minAmount: 0 }, benefit: { pct: 10, amount: 0, getQty: 0 }, window: {}, active: true, stackable: false }),
    PromotionSchema.parse({ id: 'promo-dealer', name: 'Dealer basket 2% over Rs 50,000', type: 'pct_off_basket', scope: { lineItems: [], categories: [], skus: [], customerTypes: ['wholesale'], channels: [] }, condition: { minQty: 1, minAmount: 50000 }, benefit: { pct: 2, amount: 0, getQty: 0 }, window: {}, active: true, stackable: true }),
  ]
  const notifications: Notification[] = [
    ...approvals.filter((a: any) => a.status === 'pending').map((a: any) => ({ id: `ntf-${a.id}`, ts: a.ts, type: 'approval', severity: 'warning' as const, title: `Approval needed: ${a.title}`, detail: `Requested by ${a.by}`, deepLink: { route: 'approvals', params: { id: a.id } }, read: false, forRoles: ['owner', 'manager'] as any, recordId: a.id })),
    ...orders.filter((o: any) => o.stage === 'new').slice(0, 3).map((o: any) => ({ id: `ntf-${o.id}`, ts: o.createdAt, type: 'new_order', severity: 'info' as const, title: `New ${o.channel} order ${o.id}`, detail: `${o.customerName} · Rs ${o.total}`, deepLink: { route: 'orders', params: { id: o.id }, drawer: { kind: 'order', props: { id: o.id } } }, read: false, recordId: o.id })),
    ...products.filter((p) => p.status === 'ACTIVE' && Object.values(p.stock).every((v) => v <= 0) && p.stockSource !== 'csv').slice(0, 2).map((p) => ({ id: `ntf-out-${p.sku}`, ts: now - 3 * 3600000, type: 'stockout', severity: 'danger' as const, title: `Out of stock: ${p.name}`, deepLink: { route: 'products', params: { sku: p.sku }, drawer: { kind: 'item360', props: { sku: p.sku } } }, read: false, recordId: p.sku })),
    { id: 'ntf-welcome', ts: now - 60000, type: 'system', severity: 'success', title: 'Haseeb Autos ERP is ready', detail: `${products.length} products from the POS export · ${customers.length} customers · demo ledgers loaded. Owner decisions are policies in the Power Panel.`, deepLink: { route: 'power', params: { section: 'policies' } }, read: false },
  ]
  // reserved qty from allocated orders
  const reserved = new Map<string, number>()
  for (const o of orders) if (['allocated', 'warehouse', 'packed'].includes(o.stage)) for (const l of o.lines) reserved.set(l.sku, (reserved.get(l.sku) ?? 0) + l.qty)
  // incoming from open POs
  const incoming = new Map<string, number>()
  for (const p of pos) if (['sent', 'accepted', 'partial'].includes(p.status)) for (const l of p.lines) incoming.set(l.sku, (incoming.get(l.sku) ?? 0) + Math.max(0, l.qty - l.received))

  await db.transaction('rw', [db.shifts, db.sales, db.movements, db.orders, db.demands, db.purchaseOrders, db.grns, db.approvals, db.khata, db.bins, db.users, db.devices, db.threads, db.kb, db.promotions, db.notifications, db.products, db.meta], async () => {
    await Promise.all([db.shifts.clear(), db.sales.clear(), db.movements.clear(), db.orders.clear(), db.demands.clear(), db.purchaseOrders.clear(), db.grns.clear(), db.approvals.clear(), db.khata.clear(), db.bins.clear(), db.users.clear(), db.devices.clear(), db.threads.clear(), db.kb.clear(), db.promotions.clear(), db.notifications.clear()])
    await db.shifts.bulkPut(shifts); await db.sales.bulkPut(sales); await db.movements.bulkPut(movements); await db.orders.bulkPut(orders); await db.demands.bulkPut(demands); await db.purchaseOrders.bulkPut(pos); await db.grns.bulkPut(grns); await db.approvals.bulkPut(approvals)
    await db.khata.bulkPut(khata); await db.bins.bulkPut(bins); await db.users.bulkPut(users); await db.devices.bulkPut(devices); await db.threads.bulkPut(threads); await db.kb.bulkPut(kb); await db.promotions.bulkPut(promotions); await db.notifications.bulkPut(notifications)
    for (const [sku, q] of reserved) { const p = pmap.get(sku); if (p) await db.products.update(sku, { reserved: q }) }
    for (const [sku, q] of incoming) { const p = pmap.get(sku); if (p) await db.products.update(sku, { incoming: q }) }
    const maxInv = sales.reduce((a: number, s: any) => Math.max(a, Number((s.no.match(/(\d+)$/) ?? [])[1] ?? 0)), 0)
    await db.meta.put({ key: 'seq:INV', value: maxInv }); await db.meta.put({ key: 'seq:DMD', value: 130 }); await db.meta.put({ key: 'seq:PO', value: 3050 }); await db.meta.put({ key: 'seq:GRN', value: 520 }); await db.meta.put({ key: 'seq:CN', value: 0 }); await db.meta.put({ key: 'seq:QT', value: 0 }); await db.meta.put({ key: 'seq:DN', value: 0 })
  })
}
