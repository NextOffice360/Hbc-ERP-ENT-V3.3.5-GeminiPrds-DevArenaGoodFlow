import { describe, expect, it } from 'vitest'
import { DEFAULT_POLICIES, mergePolicies, setPath } from '@/services/policies'
import { channelNet, computeSaleTax, effectiveWholesale, reversePrice } from '@/services/engines/tax'
import { applyPromotions } from '@/services/engines/promotions'
import { computeAging } from '@/services/engines/khata'
import { applyListQuery } from '@/services/adapter'
import { ProductSchema, type Product } from '@/services/schemas'

const prod = (over: Partial<Product> = {}): Product => ProductSchema.parse({ sku: 'X1', name: 'Test', retail: 1000, wholesale: 900, cost: 700, flags: [], ...over })

describe('policy registry', () => {
  it('builds hybrid defaults for all five Owner decisions', () => {
    expect(DEFAULT_POLICIES.taxProfile.registrationStatus).toBe('unregistered')
    expect(DEFAULT_POLICIES.taxProfile.fiscalization).toBe('off')
    expect(DEFAULT_POLICIES.dataInterpretation.legacyWholesaleMeaning).toBe('wholesale')
    expect(DEFAULT_POLICIES.dataInterpretation.zeroPriceHandling).toBe('draft')
    expect(DEFAULT_POLICIES.inventory.costingMethod).toBe('weighted_avg')
    expect(DEFAULT_POLICIES.channels.Daraz?.enabled).toBe(true)
    expect(DEFAULT_POLICIES.messaging.whatsapp).toBe('wa_me_link')
    expect(DEFAULT_POLICIES.hardware.terminals.length).toBe(1)
  })
  it('merges stored partials over defaults and drops invalid values', () => {
    const p = mergePolicies({ taxProfile: { registrationStatus: 'registered', chargeSalesTax: true }, pricing: { marginFloorPct: 12 }, bogus: 1 })
    expect(p.taxProfile.registrationStatus).toBe('registered')
    expect(p.taxProfile.salesTaxGoodsPct).toBe(18)
    expect(p.pricing.marginFloorPct).toBe(12)
    expect((p as unknown as Record<string, unknown>).bogus).toBeUndefined()
    const bad = mergePolicies({ taxProfile: { registrationStatus: 'nonsense' } })
    expect(bad.taxProfile.registrationStatus).toBe('unregistered')
  })
  it('setPath updates nested values immutably', () => {
    const next = setPath(DEFAULT_POLICIES, 'pricing.channels.darazFbm.commissionPct', 10)
    expect(next.pricing.channels.darazFbm!.commissionPct).toBe(10)
    expect(DEFAULT_POLICIES.pricing.channels.darazFbm!.commissionPct).not.toBe(10) // defaults are untouched by setPath (research default, flagged unverified)
  })
})

describe('tax engine', () => {
  const map = new Map([['X1', prod()]])
  it('charges nothing while the profile is unregistered', () => {
    const r = computeSaleTax([{ sku: 'X1', qty: 2, price: 1000, discount: 0 }], map, DEFAULT_POLICIES.taxProfile, { registered: false })
    expect(r.salesTax).toBe(0); expect(r.furtherTax).toBe(0); expect(r.total).toBe(2000); expect(r.appliesTax).toBe(false)
  })
  it('extracts 18 % from tax-inclusive prices and adds 4 % further tax for unregistered buyers', () => {
    const tp = { ...DEFAULT_POLICIES.taxProfile, registrationStatus: 'registered' as const, chargeSalesTax: true }
    const r = computeSaleTax([{ sku: 'X1', qty: 1, price: 1180, discount: 0 }], map, tp, { registered: false })
    expect(r.taxable).toBeCloseTo(1000, 0); expect(r.salesTax).toBeCloseTo(180, 0); expect(r.furtherTax).toBeCloseTo(40, 0); expect(r.total).toBeCloseTo(1220, 0)
    const reg = computeSaleTax([{ sku: 'X1', qty: 1, price: 1180, discount: 0 }], map, tp, { registered: true })
    expect(reg.furtherTax).toBe(0); expect(reg.total).toBe(1180)
  })
  it('adds tax on top when prices exclude tax and respects exempt items', () => {
    const tp = { ...DEFAULT_POLICIES.taxProfile, registrationStatus: 'registered' as const, chargeSalesTax: true, priceIncludesTax: false, applyFurtherTaxToUnregistered: false }
    const m2 = new Map([['X1', prod()], ['EX', prod({ sku: 'EX', taxTreatment: 'exempt' })]])
    const r = computeSaleTax([{ sku: 'X1', qty: 1, price: 1000, discount: 0 }, { sku: 'EX', qty: 1, price: 500, discount: 0 }], m2, tp, { registered: false })
    expect(r.salesTax).toBe(180); expect(r.total).toBe(1680)
  })
  it('reverse price hits the target net margin on a marketplace channel', () => {
    const rule = DEFAULT_POLICIES.pricing.channels.darazFbm!
    const price = reversePrice(18, 700, rule, DEFAULT_POLICIES.taxProfile)
    const n = channelNet(price, 700, rule, DEFAULT_POLICIES.taxProfile)
    expect(n.netMarginPct).toBeGreaterThanOrEqual(17.9)
    expect(n.commission).toBeCloseTo((price * rule.commissionPct) / 100, 2)
    expect(n.taxOnFees).toBeCloseTo((n.commission + n.paymentFee) * 0.16, 2)
    expect(n.ecommerceTax).toBeCloseTo(price * (0.75 * 0.02 + 0.25 * 0.01), 2)
  })
  it('legacy wholesale interpretation switches without rewriting data', () => {
    const p = prod({ wholesale: 1200, legacyWholesale: 1200, retail: 1000, flags: ['wholesale_gt_retail'] })
    expect(effectiveWholesale(p, 'wholesale')).toBe(1200)
    expect(effectiveWholesale(p, 'list_price')).toBe(1000)
    expect(effectiveWholesale(p, 'ignore')).toBe(1000)
    expect(p.wholesale).toBe(1200)
  })
})

describe('promotions', () => {
  const map = new Map([['X1', prod({ lineItem: 'Car Care' })]])
  const promos = [
    { id: 'p1', name: '10% off 3+', type: 'pct_off_line' as const, scope: { lineItems: ['Car Care'], categories: [], skus: [], customerTypes: [], channels: [] }, condition: { minQty: 3, minAmount: 0 }, benefit: { pct: 10, amount: 0, getQty: 0 }, window: {}, active: true, stackable: false },
    { id: 'p2', name: 'Dealer 2%', type: 'pct_off_basket' as const, scope: { lineItems: [], categories: [], skus: [], customerTypes: ['wholesale'], channels: [] }, condition: { minQty: 1, minAmount: 2000 }, benefit: { pct: 2, amount: 0, getQty: 0 }, window: {}, active: true, stackable: true },
  ]
  it('applies the line promotion only when the quantity condition is met', () => {
    expect(applyPromotions([{ sku: 'X1', qty: 2, price: 1000, discount: 0 }], map, promos, { customerType: 'retail', channel: 'POS', now: Date.now() }).lineDiscounts.X1).toBeUndefined()
    const r = applyPromotions([{ sku: 'X1', qty: 3, price: 1000, discount: 0 }], map, promos, { customerType: 'retail', channel: 'POS', now: Date.now() })
    expect(r.lineDiscounts.X1).toBe(300)
  })
  it('basket promotion applies to dealers after line discounts', () => {
    const r = applyPromotions([{ sku: 'X1', qty: 3, price: 1000, discount: 0 }], map, promos, { customerType: 'wholesale', channel: 'POS', now: Date.now() })
    expect(r.basketDiscount).toBe(Math.round(2700 * 0.02))
  })
})

describe('khata aging', () => {
  it('allocates payments FIFO against the oldest invoices', () => {
    const now = Date.now(); const d = 86400000
    const ag = computeAging([
      { id: '1', customerId: 'c', ts: now - 100 * d, type: 'invoice', amount: 10000, user: 'u' },
      { id: '2', customerId: 'c', ts: now - 50 * d, type: 'invoice', amount: 5000, user: 'u' },
      { id: '3', customerId: 'c', ts: now - 10 * d, type: 'invoice', amount: 2000, user: 'u' },
      { id: '4', customerId: 'c', ts: now - 5 * d, type: 'payment', amount: -12000, user: 'u' },
    ], now)
    expect(ag.b90).toBe(0); expect(ag.b31).toBe(3000); expect(ag.b0).toBe(2000); expect(ag.total).toBe(5000)
  })
})

describe('list engine', () => {
  const rows = [{ id: 'a', n: 3, cat: 'x' }, { id: 'b', n: 1, cat: 'y' }, { id: 'c', n: 2, cat: 'x' }]
  it('filters, sorts and pages like the Laravel paginator', () => {
    const r = applyListQuery(rows, { filters: { cat: 'x' }, sort: [{ id: 'n', desc: true }], page: 1, perPage: 1 }, (xs) => xs)
    expect(r.total).toBe(2); expect(r.data[0]!.id).toBe('a'); expect(r.perPage).toBe(1)
  })
})
