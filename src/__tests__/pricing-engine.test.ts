import { describe, expect, it } from 'vitest'
import { channelEconomics, compareChannels, priceForMargin, priceForProfit, roundPrice } from '@/services/engines/pricing'
import { ChannelFeeRuleSchema, type ChannelFeeRule } from '@/services/policies'

const tax = { province: 'punjab' as const, provincialServiceTaxPct: 16, ecommerceDigitalPct: 1, ecommerceCodPct: 2 }
const daraz: ChannelFeeRule = ChannelFeeRuleSchema.parse({ key: 'darazFbm', label: 'Daraz FBM', markupPct: 12, commissionPct: 8.6, paymentFeePct: 1.25, codSharePct: 80 })
const direct: ChannelFeeRule = ChannelFeeRuleSchema.parse({ key: 'storefront', label: 'Own storefront', codSharePct: 0 })
const shopify: ChannelFeeRule = ChannelFeeRuleSchema.parse({ key: 'shopify', label: 'Shopify', commissionPct: 2, paymentFeePct: 2.9, fixedFee: 30, paymentFeeOnCod: false, codSharePct: 60 })

describe('pricing & profitability engine', () => {
  it('forward economics: deductions add up and net = price − deductions − cost − landed', () => {
    const e = channelEconomics(1000, { cost: 600, landed: 20 }, daraz, tax)
    const sum = e.commission + e.paymentFee + e.taxOnFees + e.ecommerceTax + e.shipping + e.fixed + e.codFee + e.discount + e.returns + e.packaging + e.handling
    expect(Math.abs(sum - e.totalDeductions)).toBeLessThan(0.02)
    expect(e.commission).toBe(86); expect(e.paymentFee).toBe(12.5)
    expect(e.taxOnFees).toBeCloseTo((86 + 12.5) * 0.16, 1)
    expect(e.ecommerceTax).toBeCloseTo(1000 * (0.8 * 0.02 + 0.2 * 0.01), 1)
    expect(e.net).toBeCloseTo(1000 - e.totalDeductions - 620, 1)
    expect(e.netMarginPct).toBeCloseTo((e.net / 1000) * 100, 1)
  })
  it('direct channel with no fees: net = price − cost, break-even = cost', () => {
    const e = channelEconomics(500, { cost: 300 }, direct, tax)
    expect(e.net).toBe(200); expect(e.breakEven).toBe(300); expect(e.warnings).toEqual([])
  })
  it('reverse pricing hits the requested margin exactly (within rounding) and respects fixed per-order costs', () => {
    const rule = { ...daraz, fixedFee: 25, shippingDeduction: 60, codFeeFixed: 50, packaging: 15 }
    const p = priceForMargin(18, { cost: 600, landed: 20, returnsPct: 2 }, rule, tax)
    const e = channelEconomics(p, { cost: 600, landed: 20, returnsPct: 2 }, rule, tax)
    expect(e.netMarginPct).toBeGreaterThanOrEqual(18)
    expect(channelEconomics(p - 2, { cost: 600, landed: 20, returnsPct: 2 }, rule, tax).netMarginPct).toBeLessThan(18)
    const pp = priceForProfit(150, { cost: 600 }, rule, tax)
    expect(channelEconomics(pp, { cost: 600 }, rule, tax).net).toBeGreaterThanOrEqual(150)
  })
  it('impossible targets return Infinity and are flagged, never a negative price', () => {
    const greedy = { ...daraz, commissionPct: 95, paymentFeePct: 10 }
    expect(priceForMargin(10, { cost: 100 }, greedy, tax)).toBe(Infinity)
    expect(channelEconomics(1000, { cost: 100 }, greedy, tax).warnings[0]).toMatch(/cannot be profitable/)
    expect(channelEconomics(500, { cost: 600 }, direct, tax).warnings[0]).toMatch(/Loss/)
  })
  it('channel comparison: minimum viable ≤ recommended, recommended meets the target margin, markup suggested on landed cost', () => {
    const rows = compareChannels({ cost: 400, landed: 10 }, { darazFbm: daraz, storefront: direct }, tax, { marginFloorPct: 8, marginTargetPct: 18, roundTo: 5 })
    for (const r of rows) {
      expect(r.minViable).toBeLessThanOrEqual(r.recommended)
      expect(r.atRecommended.netMarginPct).toBeGreaterThanOrEqual(18)
      expect(r.recommended % 5).toBe(0)
      expect(r.suggestedMarkupPct).toBeCloseTo(((r.recommended - 410) / 410) * 100, 1)
    }
    expect(rows.find((r) => r.key === 'darazFbm')!.recommended).toBeGreaterThan(rows.find((r) => r.key === 'storefront')!.recommended)
  })
  it('payment fee applies to the card share only when "fee on COD" is off; COD fee weighs by COD share', () => {
    const e = channelEconomics(1000, { cost: 500 }, shopify, tax)
    expect(e.paymentFee).toBeCloseTo(1000 * 0.029 * 0.4, 2)
    expect(e.commission).toBe(20)
    const cod = channelEconomics(1000, { cost: 500 }, { ...direct, codSharePct: 50, codFeeFixed: 100 }, tax)
    expect(cod.codFee).toBe(50); expect(cod.ecommerceTax).toBeCloseTo(15, 2); expect(cod.net).toBeCloseTo(1000 - 50 - 15 - 500, 2)
  })
  it('rounding helpers: step and psychological endings never round below the requested price', () => {
    expect(roundPrice(1234, 10)).toBe(1240); expect(roundPrice(1234, 1, 9)).toBeGreaterThanOrEqual(1234); expect(roundPrice(1234, 1, 9) % 10).toBe(9)
    expect(roundPrice(1234, 1, 90)).toBe(1290); expect(roundPrice(1291, 1, 90)).toBe(1390)
  })
})
