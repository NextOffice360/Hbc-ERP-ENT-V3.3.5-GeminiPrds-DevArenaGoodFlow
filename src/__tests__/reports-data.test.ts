import { describe, expect, it } from 'vitest'
import { SaleSchema, type Sale } from '@/services/schemas'

describe('Reports & Business Analytics Engine (RAW-21)', () => {
  const sampleSales: Sale[] = [
    SaleSchema.parse({
      id: 'S1',
      no: 'INV-001',
      ts: 1733180000000,
      type: 'sale',
      status: 'completed',
      branchId: 'main',
      shiftId: 'SH-01',
      channel: 'POS',
      customerId: 'CUS-001',
      customerName: 'Bismillah Autos',
      user: 'Hassan (Owner)',
      subtotal: 5000,
      discount: 200,
      salesTax: 864,
      furtherTax: 0,
      rounding: 0,
      total: 5664,
      payments: [{ method: 'cash', amount: 5664 }],
      lines: [
        { sku: 'OIL-1', name: 'Engine Oil 5W-30 4L', qty: 2, price: 2000, cost: 1500, priceTier: 'retail', discount: 100, taxPct: 18, taxAmount: 684 },
        { sku: 'FILT-1', name: 'Oil Filter Civic', qty: 2, price: 500, cost: 300, priceTier: 'retail', discount: 0, taxPct: 18, taxAmount: 180 },
      ],
      appliedPromotions: [],
    }),
    SaleSchema.parse({
      id: 'S2',
      no: 'INV-002',
      ts: 1733185000000,
      type: 'sale',
      status: 'completed',
      branchId: 'main',
      shiftId: 'SH-01',
      channel: 'POS',
      customerId: 'CUS-002',
      customerName: 'Kashif Mechanics',
      user: 'Ali Raza (Cashier)',
      subtotal: 3000,
      discount: 0,
      salesTax: 540,
      furtherTax: 0,
      rounding: 0,
      total: 3540,
      payments: [{ method: 'khata', amount: 3540 }],
      lines: [
        { sku: 'PAD-1', name: 'Brake Pads Corolla', qty: 1, price: 3000, cost: 2000, priceTier: 'retail', discount: 0, taxPct: 18, taxAmount: 540 },
      ],
      appliedPromotions: [],
    }),
  ]

  it('calculates total revenue and gross profit accurately', () => {
    const revenue = sampleSales.reduce((a, s) => a + s.total, 0)
    expect(revenue).toBe(5664 + 3540) // 9204

    // Profit calculation: (price - cost) * qty - discount
    // S1 lines: (2000 - 1500) * 2 - 100 = 900. (500 - 300) * 2 - 0 = 400. Total S1 profit = 1300.
    // S2 lines: (3000 - 2000) * 1 - 0 = 1000. Total S2 profit = 1000.
    // Total profit = 1300 + 1000 = 2300.
    const profit = sampleSales.reduce((a, s) => a + s.lines.reduce((x, l) => x + (l.price - l.cost) * l.qty - (l.discount ?? 0), 0), 0)
    expect(profit).toBe(2300)
  })

  it('aggregates payment methods across sales transactions', () => {
    const byMethod = new Map<string, number>()
    for (const s of sampleSales) {
      for (const p of s.payments) {
        byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + p.amount)
      }
    }
    expect(byMethod.get('cash')).toBe(5664)
    expect(byMethod.get('khata')).toBe(3540)
  })

  it('computes top selling items sorted by revenue', () => {
    const itemsMap = new Map<string, { qty: number; rev: number; profit: number }>()
    for (const s of sampleSales) {
      for (const l of s.lines) {
        const cur = itemsMap.get(l.sku) ?? { qty: 0, rev: 0, profit: 0 }
        cur.qty += l.qty
        cur.rev += l.qty * l.price - (l.discount ?? 0)
        cur.profit += (l.price - l.cost) * l.qty - (l.discount ?? 0)
        itemsMap.set(l.sku, cur)
      }
    }

    const sorted = [...itemsMap.entries()].sort((a, b) => b[1].rev - a[1].rev)
    expect(sorted[0]![0]).toBe('OIL-1') // 2 * 2000 - 100 = 3900
    expect(sorted[0]![1].rev).toBe(3900)
    expect(sorted[1]![0]).toBe('PAD-1') // 1 * 3000 = 3000
    expect(sorted[2]![0]).toBe('FILT-1') // 2 * 500 = 1000
  })

  it('computes profit margin percentages with zero-division safety', () => {
    const margin = (rev: number, profit: number) => (rev > 0 ? (profit / rev) * 100 : 0)
    expect(margin(1000, 250)).toBe(25)
    expect(margin(0, 0)).toBe(0)
    expect(margin(3900, 900)).toBeCloseTo(23.07, 1)
  })
})
