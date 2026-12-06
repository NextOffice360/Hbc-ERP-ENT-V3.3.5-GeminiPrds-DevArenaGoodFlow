import 'fake-indexeddb/auto'
import { beforeAll, describe, expect, it } from 'vitest'
import { db } from '@/services/db'
import { DEFAULT_POLICIES, mergePolicies } from '@/services/policies'
import { openShiftFor, type OpCtx } from '@/services/core/ops'
import { ProductSchema, CustomerSchema, BranchSchema, SupplierSchema } from '@/services/schemas'
import { openShift, closeShift, shiftSummary } from '@/services/core/shifts'
import { completeSale, processReturn } from '@/services/core/sales'
import { resolveApproval } from '@/services/core/approvals'
import { createPO, postGRN, sendPO } from '@/services/core/purchasing'
import { advanceOrder, createOrder, createPickList, packOrder, recordPick } from '@/services/core/orders'
import { collectPayment, settlePDC } from '@/services/core/khata'
import { adjustStock } from '@/services/core/stock'
import { createSyncEngine } from '@/services/sync'

const ctx = (over: Partial<OpCtx> = {}): OpCtx => ({ user: 'Test Owner', role: 'owner', branchId: 'main', deviceId: 'TEST', online: true, policies: mergePolicies({ shift: { requireDenominations: false, varianceTolerance: 200 } }), ...over })

beforeAll(async () => {
  await db.branches.bulkPut([BranchSchema.parse({ id: 'main', name: 'Main', short: 'MAIN' }), BranchSchema.parse({ id: 'wh', name: 'WH', short: 'WH', type: 'warehouse' })])
  await db.products.bulkPut([
    ProductSchema.parse({ sku: 'A1', name: 'Wax A', retail: 1000, wholesale: 900, cost: 600, stock: { main: 10, wh: 20 }, reorderLevel: 2 }),
    ProductSchema.parse({ sku: 'B2', name: 'Polish B', retail: 500, wholesale: 450, cost: 300, stock: { main: 5, wh: 0 }, reorderLevel: 2 }),
  ])
  await db.customers.bulkPut([CustomerSchema.parse({ id: 'CUS-0000', name: 'Walk-in Customer' }), CustomerSchema.parse({ id: 'C1', name: 'Dealer One', type: 'wholesale', creditLimit: 5000, khataBalance: 0, phone: '0300' })])
  await db.suppliers.put(SupplierSchema.parse({ id: 'S1', name: 'Supplier One', leadDays: 3 }))
})

describe('shop gate & sales', () => {
  it('blocks sales until a shift is open, then sells cash and updates stock + shift totals', async () => {
    await expect(completeSale(ctx(), { lines: [{ sku: 'A1', qty: 1, price: 1000 }], customerId: 'CUS-0000', payments: [{ method: 'cash', amount: 1000 }] })).rejects.toThrow(/Shop is closed/)
    const shift = await openShift(ctx(), { openingFloat: 2000 })
    expect(shift.status).toBe('open')
    const sale = await completeSale(ctx(), { lines: [{ sku: 'A1', qty: 2, price: 1000 }], customerId: 'CUS-0000', payments: [{ method: 'cash', amount: 2000 }] })
    expect(sale.no).toBe('INV-00001'); expect(sale.total).toBe(2000)
    expect((await db.products.get('A1'))!.stock.main).toBe(8)
    const s = await db.shifts.get(shift.id); expect(s!.totalsByMethod.cash).toBe(2000); expect(s!.salesCount).toBe(1)
    expect(await db.outbox.where('status').equals('queued').count()).toBeGreaterThan(0)
  })
  it('refuses to oversell when negative stock is off and enforces wallet transaction ids', async () => {
    await expect(completeSale(ctx(), { lines: [{ sku: 'B2', qty: 99, price: 500 }], customerId: 'CUS-0000', payments: [{ method: 'cash', amount: 49500 }] })).rejects.toThrow(/Not enough stock/)
    await expect(completeSale(ctx(), { lines: [{ sku: 'B2', qty: 1, price: 500 }], customerId: 'CUS-0000', payments: [{ method: 'jazzcash', amount: 500 }] })).rejects.toThrow(/transaction ID/)
  })
  it('khata sale posts a ledger entry and blocks beyond the credit limit', async () => {
    const s = await completeSale(ctx(), { lines: [{ sku: 'A1', qty: 3, price: 1000 }], customerId: 'C1', payments: [{ method: 'khata', amount: 3000 }] })
    expect(s.payments[0]!.method).toBe('khata')
    expect((await db.customers.get('C1'))!.khataBalance).toBe(3000)
    expect(await db.khata.where('customerId').equals('C1').count()).toBe(1)
    // default policy (overLimitMode = approval): the sale proceeds and an Owner approval is raised
    const over = await completeSale(ctx({ role: 'cashier', user: 'Cashier' }), { lines: [{ sku: 'A1', qty: 3, price: 1000 }], customerId: 'C1', payments: [{ method: 'khata', amount: 3000 }] })
    expect(over.total).toBe(3000)
    expect(await db.approvals.filter((a) => a.type === 'khata_limit' && a.status === 'pending').count()).toBeGreaterThan(0)
    // block mode: a cashier cannot exceed the limit without a Manager PIN
    const blockCtx = ctx({ role: 'cashier', user: 'Cashier' }); blockCtx.policies = mergePolicies({ ...blockCtx.policies, khata: { ...blockCtx.policies.khata, overLimitMode: 'block' } })
    await expect(completeSale(blockCtx, { lines: [{ sku: 'A1', qty: 1, price: 1000 }], customerId: 'C1', payments: [{ method: 'khata', amount: 1000 }] })).rejects.toThrow(/limit/)
  })
  it('offline sale receives a TMP number that the sync engine finalises', async () => {
    const s = await completeSale(ctx({ online: false }), { lines: [{ sku: 'A1', qty: 1, price: 1000 }], customerId: 'CUS-0000', payments: [{ method: 'cash', amount: 1000 }] })
    expect(s.no.startsWith('TMP-')).toBe(true); expect(s.syncState).toBe('queued')
    const engine = createSyncEngine({ push: async () => undefined, isOnline: () => true })
    await engine.flush()
    const after = await db.sales.get(s.id)
    expect(after!.no).toMatch(/^INV-\d{5}$/); expect(after!.syncState).toBe('synced')
  })
  it('return & inspection restocks resaleable lines and issues a credit note', async () => {
    const sale = (await db.sales.where('no').equals('INV-00001').first())!
    const before = (await db.products.get('A1'))!.stock.main!
    const cn = await processReturn(ctx(), { saleId: sale.id, lines: [{ sku: 'A1', qty: 1, price: 1000, resaleable: true }], method: 'cash', reason: 'wrong size' })
    expect(cn.amount).toBe(1000)
    expect((await db.products.get('A1'))!.stock.main).toBe(before + 1)
    expect((await db.sales.get(sale.id))!.status).toBe('returned')
  })
  it('close with variance beyond tolerance creates an approval; approving stamps the shift', async () => {
    const open = (await db.shifts.where('status').equals('open').first())!
    const sum = await shiftSummary(open.id)
    const closed = await closeShift(ctx(), open.id, { countedCash: sum.expectedCash - 1000 })
    expect(closed.variance).toBe(-1000); expect(closed.approvedBy).toBeNull()
    const ap = (await db.approvals.where('type').equals('shift_variance').first())!
    await resolveApproval(ctx(), ap.id, 'approved', 'counted again')
    expect((await db.shifts.get(open.id))!.approvedBy).toBe('Test Owner')
  })
})

describe('purchasing & costing', () => {
  it('GRN updates weighted-average cost, stock, incoming and supplier payable', async () => {
    await openShift(ctx(), { openingFloat: 0 })
    const po = await createPO(ctx(), { supplierId: 'S1', lines: [{ sku: 'B2', name: 'Polish B', qty: 10, cost: 400, received: 0, short: 0, damaged: 0 }], branchId: 'main' })
    expect((await db.products.get('B2'))!.incoming).toBe(10)
    await sendPO(ctx(), po.id)
    const grn = await postGRN(ctx(), { poId: po.id, lines: [{ sku: 'B2', name: 'Polish B', ordered: 10, good: 10, short: 0, damaged: 0, cost: 400 }], billNo: 'B-1' })
    const p = (await db.products.get('B2'))!
    expect(grn.lines[0]!.good).toBe(10)
    expect(p.stock.main).toBe(15)
    expect(p.avgCost).toBeCloseTo((5 * 300 + 10 * 400) / 15, 1)
    expect(p.incoming).toBe(0)
    expect((await db.suppliers.get('S1'))!.payable).toBe(4000)
    expect((await db.purchaseOrders.get(po.id))!.status).toBe('received')
  })
})

describe('orders & warehouse', () => {
  it('verify reserves, pick/pack/dispatch move stock and release reservations', async () => {
    const o = await createOrder(ctx(), { channel: 'Daraz', customerId: 'C1', customerName: 'Dealer One', phone: '0300', city: 'Lahore', lines: [{ sku: 'A1', name: 'Wax A', qty: 2, price: 1000, picked: 0, packed: false, rack: 'A1', delivered: 0, backordered: 0 }], branchId: 'main', paymentStatus: 'cod', externalRef: null, courier: null, priority: false })
    await advanceOrder(ctx(), o.id, 'verified')
    expect((await db.orders.get(o.id))!.stage).toBe('allocated')
    expect((await db.products.get('A1'))!.reserved).toBe(2)
    const pl = await createPickList(ctx(), [o.id], 'T-1')
    expect(pl.lines.length).toBe(1)
    await recordPick(ctx(), pl.id, o.id, 'A1', 2)
    await packOrder(ctx(), o.id, { boxSize: 'S' })
    const before = (await db.products.get('A1'))!.stock.main!
    await advanceOrder(ctx(), o.id, 'dispatched', { courier: 'TCS', trackingNo: 'CN1' })
    const p = (await db.products.get('A1'))!
    expect(p.stock.main).toBe(before - 2); expect(p.reserved).toBe(0)
    await advanceOrder(ctx(), o.id, 'delivered', { codCollected: 2000 })
    const done = (await db.orders.get(o.id))!
    expect(done.stage).toBe('delivered'); expect(done.paymentStatus).toBe('paid')
    expect(await db.cashMovements.filter((c) => c.type === 'cod_handover').count()).toBe(1)
  })
})

describe('khata collections', () => {
  it('cash collection reduces the balance and books a shift recovery; post-dated cheque waits then clears', async () => {
    const before = (await db.customers.get('C1'))!.khataBalance
    await collectPayment(ctx(), { customerId: 'C1', amount: 1000, method: 'cash' })
    expect((await db.customers.get('C1'))!.khataBalance).toBe(before - 1000)
    const future = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10)
    await collectPayment(ctx(), { customerId: 'C1', amount: 500, method: 'cheque', chequeNo: '112233', bank: 'HBL', chequeDate: future })
    expect((await db.customers.get('C1'))!.khataBalance).toBe(before - 1000)
    const pdc = (await db.pdc.where('customerId').equals('C1').first())!
    await settlePDC(ctx(), pdc.id, 'cleared')
    expect((await db.customers.get('C1'))!.khataBalance).toBe(before - 1500)
  })
  it('stock adjustments require a reason under the default policy', async () => {
    if (!(await openShiftFor('main'))) await openShift(ctx(), { openingFloat: 1000 })
    await expect(adjustStock(ctx(), { sku: 'A1', qty: 1, reason: '' })).rejects.toThrow(/reason/)
    await adjustStock(ctx(), { sku: 'A1', qty: 1, reason: 'Found extra' })
    expect(await db.movements.where('type').equals('adjust').count()).toBe(1)
    const last = await db.audit.orderBy('ts').last()
    expect(last!.hash).toBeTruthy()
  })
})
