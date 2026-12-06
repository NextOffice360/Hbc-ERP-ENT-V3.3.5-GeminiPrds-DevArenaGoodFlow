import 'fake-indexeddb/auto'
import { beforeAll, describe, expect, it } from 'vitest'
import { db } from '@/services/db'
import { mergePolicies } from '@/services/policies'
import type { OpCtx } from '@/services/core/ops'
import { BranchSchema, CustomerSchema, ProductSchema, PromotionSchema } from '@/services/schemas'
import { openShift } from '@/services/core/shifts'
import { completeSale, holdBill, priceCart, processReturn, recallBill, voidSale } from '@/services/core/sales'

const ctx = (over: Partial<OpCtx> = {}): OpCtx => ({ user: 'Owner', role: 'owner', branchId: 'main', deviceId: 'T', online: true, policies: mergePolicies({ shift: { requireDenominations: false }, pricing: { roundTo: 5, maxDiscountWithoutPin: 5 }, loyalty: { enabled: true, pointsPerRs: 0.01, rsPerPoint: 1 } }), ...over })

beforeAll(async () => {
  await db.branches.put(BranchSchema.parse({ id: 'main', name: 'Main', short: 'MAIN' }))
  await db.products.bulkPut([ProductSchema.parse({ sku: 'P1', name: 'Polish', retail: 1003, cost: 600, stock: { main: 50 }, category: 'Polish' }), ProductSchema.parse({ sku: 'P2', name: 'Wax', retail: 500, cost: 300, stock: { main: 50 }, category: 'Wax' })])
  await db.customers.bulkPut([CustomerSchema.parse({ id: 'CUS-0000', name: 'Walk-in Customer' }), CustomerSchema.parse({ id: 'L1', name: 'Loyal', type: 'retail', loyaltyPoints: 200, creditLimit: 0 })])
  await db.promotions.put(PromotionSchema.parse({ id: 'PR1', name: '10% off Wax', type: 'pct_off_line', scope: { categories: ['Wax'] }, benefit: { pct: 10 }, active: true }))
  await openShift(ctx(), { openingFloat: 1000 })
})

describe('pricing composition (G3-I01, I06)', () => {
  it('keeps promotions out of the manual discount figure and reports the rounding difference', async () => {
    const p = await priceCart(ctx(), { lines: [{ sku: 'P1', qty: 1, price: 1003 }, { sku: 'P2', qty: 2, price: 500, discount: 20 }], customerId: 'CUS-0000', billDiscount: 30 })
    expect(p.subtotal).toBe(2003)
    expect(p.discount).toBe(50)            // 20 line + 30 bill — manual only
    expect(p.promoDiscount).toBe(98)       // 10 % of (1000 − 20)
    const unrounded = 2003 - 50 - 98
    expect(p.total % 5).toBe(0)
    expect(p.total).toBe(Math.round(unrounded / 5) * 5)
    expect(p.rounding).toBeCloseTo(p.total - unrounded, 2)
    expect(p.appliedPromotions[0]!.amount).toBe(98)
  })
  it('does not trigger the Manager-PIN discount rule because of a promotion', async () => {
    const sale = await completeSale(ctx({ role: 'cashier', user: 'Cashier' }), { lines: [{ sku: 'P2', qty: 1, price: 500 }], customerId: 'CUS-0000', payments: [{ method: 'cash', amount: 450 }] })
    expect(sale.promoDiscount).toBe(50); expect(sale.discount).toBe(0); expect(sale.total).toBe(450)
  })
  it('persists tendered, change, salesperson and discount reason on the sale', async () => {
    const sale = await completeSale(ctx(), { lines: [{ sku: 'P1', qty: 1, price: 1003 }], customerId: 'CUS-0000', payments: [{ method: 'cash', amount: 1005 }], tendered: 1500, salesperson: 'Ali', discountReason: undefined })
    expect(sale.total).toBe(1005); expect(sale.rounding).toBeCloseTo(2, 2); expect(sale.tendered).toBe(1500); expect(sale.change).toBe(495); expect(sale.salesperson).toBe('Ali')
  })
})

describe('void & return reversals (G3-I03, I04, I05)', () => {
  it('void restores loyalty points and customer state', async () => {
    const before = (await db.customers.get('L1'))!.loyaltyPoints
    const sale = await completeSale(ctx(), { lines: [{ sku: 'P1', qty: 2, price: 1003 }], customerId: 'L1', payments: [{ method: 'cash', amount: 2005 }], redeemPoints: 100 })
    const mid = (await db.customers.get('L1'))!
    expect(mid.loyaltyPoints).toBe(before - 100 + sale.loyaltyEarned)
    await voidSale(ctx(), sale.id, 'test void')
    const after = (await db.customers.get('L1'))!
    expect(after.loyaltyPoints).toBe(before)
    expect((await db.products.get('P1'))!.stock.main).toBe(50 - 1 - 2 + 2)
  })
  it('caps repeated returns by what was already returned and claws back points proportionally', async () => {
    const sale = await completeSale(ctx(), { lines: [{ sku: 'P2', qty: 4, price: 500 }], customerId: 'L1', payments: [{ method: 'cash', amount: 1800 }] })
    const pts = (await db.customers.get('L1'))!.loyaltyPoints
    await processReturn(ctx(), { saleId: sale.id, lines: [{ sku: 'P2', qty: 3, price: 500, resaleable: true }], method: 'cash', reason: 'wrong size' })
    await expect(processReturn(ctx(), { saleId: sale.id, lines: [{ sku: 'P2', qty: 2, price: 500, resaleable: true }], method: 'cash', reason: 'again' })).rejects.toThrow(/Only 1/)
    expect((await db.customers.get('L1'))!.loyaltyPoints).toBeLessThan(pts)
  })
  it('hold / recall carries bill discount, promo code and mode', async () => {
    const hb = await holdBill(ctx(), [{ sku: 'P1', name: 'Polish', qty: 1, price: 1003, cost: 600, priceTier: 'retail', discount: 0, taxPct: 0, taxAmount: 0 }], 'CUS-0000', 'n', { billDiscount: 40, promoCode: 'X', mode: 'quotation', referral: 'R1' })
    const back = await recallBill(hb.id)
    expect(back?.billDiscount).toBe(40); expect(back?.promoCode).toBe('X'); expect(back?.mode).toBe('quotation'); expect(back?.referral).toBe('R1')
  })
})
