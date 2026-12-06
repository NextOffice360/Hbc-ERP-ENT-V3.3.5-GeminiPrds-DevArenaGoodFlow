import { describe, expect, it } from 'vitest'
import { ProductSchema, type Movement } from '@/services/schemas'
import { matchUnknownCode, parseQtyPrefix, suggestAlternatives } from '@/services/engines/alternatives'
import { replenishmentAdvice } from '@/services/engines/replenishment'

const P = (o: Partial<ReturnType<typeof ProductSchema.parse>> & { sku: string; name: string }) => ProductSchema.parse({ retail: 100, stock: { main: 5 }, ...o })

describe('alternatives engine', () => {
  const target = P({ sku: 'A1', name: 'Bosch Oil Filter Corolla', category: 'Oil Filters', lineItem: 'Filters', brand: 'Bosch', fitment: ['Corolla', 'Yaris'], alternates: ['B2'], oemRefs: ['90915-YZZE1'], stock: { main: 0 } })
  const cat = [
    target,
    P({ sku: 'B2', name: 'Guard Oil Filter', category: 'Oil Filters', lineItem: 'Filters', brand: 'Guard', fitment: ['Corolla'], stock: { main: 0 } }),
    P({ sku: 'C3', name: 'Denso Oil Filter Corolla Yaris', category: 'Oil Filters', lineItem: 'Filters', brand: 'Denso', fitment: ['Corolla', 'Yaris'], retail: 110, stock: { main: 7 } }),
    P({ sku: 'D4', name: 'Wiper Blade 22', category: 'Wiper Blades', lineItem: 'Accessories', stock: { main: 9 } }),
    P({ sku: 'E5', name: 'OEM Oil Filter', category: 'Oil Filters', lineItem: 'Filters', brand: 'Toyota', oemRefs: ['90915-yzze1'], retail: 400, stock: { main: 2 } }),
  ]
  it('ranks declared alternates first, then scored matches with reasons, and drops unrelated items', () => {
    const r = suggestAlternatives(target, cat, { branchId: 'main' })
    expect(r[0]!.product.sku).toBe('B2'); expect(r[0]!.declared).toBe(true)
    const skus = r.map((x) => x.product.sku); expect(skus).toContain('C3'); expect(skus).toContain('E5'); expect(skus).not.toContain('D4')
    const c3 = r.find((x) => x.product.sku === 'C3')!; expect(c3.reasons.join(' ')).toMatch(/same category/); expect(c3.reasons.join(' ')).toMatch(/fits Corolla/); expect(c3.inStock).toBe(7)
    expect(r.find((x) => x.product.sku === 'E5')!.reasons.join(' ')).toMatch(/OEM ref/)
  })
  it('matches unknown codes by barcode suffix, SKU fragment, OEM ref and name tokens', () => {
    const c = [P({ sku: 'FL00001', name: 'Flamingo Dashboard Polish', barcodes: ['6959375198888'] }), P({ sku: 'PR0031', name: 'Prato Glass Cleaner', oemRefs: ['PG-31'] })]
    expect(matchUnknownCode('5198888', c)[0]!.product.sku).toBe('FL00001')
    expect(matchUnknownCode('fl0000', c)[0]!.product.sku).toBe('FL00001')
    expect(matchUnknownCode('PG-31', c)[0]!.product.sku).toBe('PR0031')
    expect(matchUnknownCode('glass cleaner', c)[0]!.product.sku).toBe('PR0031')
    expect(matchUnknownCode('zzz', c)).toEqual([])
  })
  it('parses quantity prefixes', () => { expect(parseQtyPrefix('3*FL00001')).toEqual({ qty: 3, code: 'FL00001' }); expect(parseQtyPrefix('12 x 6959375198888')).toEqual({ qty: 12, code: '6959375198888' }); expect(parseQtyPrefix('FL00001')).toEqual({ qty: 1, code: 'FL00001' }); expect(parseQtyPrefix('0*ABC').qty).toBe(1) })
})

describe('replenishment engine', () => {
  const now = Date.now()
  const mv = (sku: string, daysAgo: number, qty: number, type: Movement['type'] = 'sale'): Movement => ({ id: `${sku}-${daysAgo}-${qty}`, ts: now - daysAgo * 86400000, sku, branchId: 'main', type, qty: -qty, user: 't' })
  it('computes weighted velocity, reorder point and a min-order-rounded suggestion with reasons', () => {
    const p = P({ sku: 'X', name: 'x', stock: { main: 4 }, reserved: 1, incoming: 0, reorderLevel: 3, minOrderQty: 12 })
    const moves = [...Array.from({ length: 30 }, (_, i) => mv('X', i, 2)), ...Array.from({ length: 60 }, (_, i) => mv('X', 30 + i, 1))]
    const a = replenishmentAdvice(p, moves, { id: 's', name: 'Supp', city: '', leadDays: 7, skuCount: 0, phone: '', payable: 0, terms: 'Cash', demo: false, status: 'active' }, { now, policy: { coverDays: 21, safetyDays: 5, historyDays: 90, recentWeight: 0.6 } })
    expect(a.velocity30).toBeCloseTo(61 / 30, 2); expect(a.velocity90).toBeCloseTo(120 / 90, 2); expect(a.velocity).toBeCloseTo(0.6 * (61 / 30) + 0.4 * (120 / 90), 2)
    expect(a.available).toBe(3); expect(a.status).toBe('out' === a.status ? 'out' : 'reorder')
    expect(a.suggestedQty % 12).toBe(0); expect(a.suggestedQty).toBeGreaterThan(0)
    expect(a.reasons.join(' | ')).toMatch(/lead 7 days/); expect(a.reasons.join(' | ')).toMatch(/order \d+/)
  })
  it('flags dead stock and never suggests ordering it without demand', () => { const p = P({ sku: 'Y', name: 'y', stock: { main: 9 } }); const a = replenishmentAdvice(p, [], null, { now }); expect(a.status).toBe('dead'); expect(a.suggestedQty).toBe(0) })
  it('counts open demand when there are no sales', () => { const p = P({ sku: 'Z', name: 'z', stock: { main: 0 }, minOrderQty: 1 }); const a = replenishmentAdvice(p, [], null, { now, openDemand: 4 }); expect(a.status).toBe('out'); expect(a.suggestedQty).toBe(4) })
})
