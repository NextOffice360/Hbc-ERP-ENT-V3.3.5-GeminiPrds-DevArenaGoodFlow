import type { Policies } from '../policies'
import type { ChannelFeeRule } from '../policies'
import { PROVINCE_SERVICE_TAX } from '../policies'
import type { Product, SaleLine } from '../schemas'

/**
 * Tax & marketplace-fee engine · pure functions, policy-driven, unit-tested.
 * Goods: federal sales tax (18 % default) + further tax (4 %) for unregistered buyers when the seller is registered.
 * Fees: provincial sales tax on services applies to marketplace commission/payment fees (16 % Punjab, 15 % others).
 * E-commerce (Finance Act 2025 s.6A): 1 % on digital payments via intermediaries, 2 % on COD via couriers — final tax, channel-based.
 */
export type TaxProfile = Policies['taxProfile']

export interface LineTax { sku: string; taxable: number; taxPct: number; taxAmount: number; furtherTax: number }
export interface SaleTaxResult { taxable: number; salesTax: number; furtherTax: number; total: number; lines: LineTax[]; appliesTax: boolean; needsCnic: boolean }

export function lineTaxPct(p: Pick<Product, 'taxTreatment' | 'taxRatePct'> | undefined, profile: TaxProfile): number {
  if (!profile.chargeSalesTax || profile.registrationStatus === 'unregistered') return 0
  if (!p) return profile.salesTaxGoodsPct
  switch (p.taxTreatment) {
    case 'exempt': case 'zero': return 0
    case 'reduced': return p.taxRatePct ?? profile.salesTaxGoodsPct
    default: return p.taxRatePct ?? profile.salesTaxGoodsPct
  }
}

/** Compute tax for a cart. `lineTotal` = qty × price − discount. If prices include tax, tax is extracted; otherwise added. */
export function computeSaleTax(lines: Pick<SaleLine, 'sku' | 'qty' | 'price' | 'discount'>[], products: Map<string, Product>, profile: TaxProfile, buyer: { registered: boolean }, basketDiscounts = 0): SaleTaxResult {
  const appliesTax = profile.chargeSalesTax && profile.registrationStatus !== 'unregistered'
  const gross = lines.reduce((a, l) => a + l.qty * l.price - l.discount, 0)
  const basketShare = gross > 0 ? basketDiscounts / gross : 0
  let taxable = 0, salesTax = 0, furtherTax = 0
  const out: LineTax[] = []
  for (const l of lines) {
    const p = products.get(l.sku)
    const net = (l.qty * l.price - l.discount) * (1 - basketShare)
    const pct = lineTaxPct(p, profile)
    let base = net, tax = 0
    if (appliesTax && pct > 0) {
      if (p?.taxTreatment === 'third_schedule' && profile.thirdScheduleOnMrp && p.mrp) { base = net; tax = (p.mrp * l.qty * pct) / 100 }
      else if (profile.priceIncludesTax) { base = net / (1 + pct / 100); tax = net - base }
      else { base = net; tax = (net * pct) / 100 }
    }
    const ft = appliesTax && profile.applyFurtherTaxToUnregistered && !buyer.registered && pct > 0 ? (base * profile.furtherTaxPct) / 100 : 0
    taxable += base; salesTax += tax; furtherTax += ft
    out.push({ sku: l.sku, taxable: round2(base), taxPct: pct, taxAmount: round2(tax), furtherTax: round2(ft) })
  }
  const total = profile.priceIncludesTax ? gross - basketDiscounts + furtherTax : taxable + salesTax + furtherTax
  return { taxable: round2(taxable), salesTax: round2(salesTax), furtherTax: round2(furtherTax), total: round2(total), lines: out, appliesTax, needsCnic: appliesTax && total >= profile.cnicRequiredAbove }
}

export interface FeeBreakdown { price: number; cost: number; commission: number; paymentFee: number; taxOnFees: number; ecommerceTax: number; shipping: number; fixed: number; totalDeductions: number; net: number; netMarginPct: number; markupPct: number; breakEvenPrice: number }

/** Forward: given a channel list price, what is left after marketplace deductions and e-commerce final tax. */
export function channelNet(price: number, cost: number, fee: ChannelFeeRule, profile: TaxProfile): FeeBreakdown {
  const commission = (price * fee.commissionPct) / 100
  const paymentFee = (price * fee.paymentFeePct) / 100
  const svcTax = PROVINCE_SERVICE_TAX[profile.province] ?? profile.provincialServiceTaxPct
  const taxOnFees = ((commission + paymentFee) * svcTax) / 100
  const codShare = Math.min(100, Math.max(0, fee.codSharePct)) / 100
  const ecommerceTax = fee.commissionPct > 0 || fee.paymentFeePct > 0 || codShare > 0 ? price * ((codShare * profile.ecommerceCodPct + (1 - codShare) * profile.ecommerceDigitalPct) / 100) : 0
  const totalDeductions = commission + paymentFee + taxOnFees + ecommerceTax + fee.shippingDeduction + fee.fixedFee
  const net = price - totalDeductions - cost
  return { price, cost, commission, paymentFee, taxOnFees, ecommerceTax, shipping: fee.shippingDeduction, fixed: fee.fixedFee, totalDeductions, net, netMarginPct: price > 0 ? (net / price) * 100 : 0, markupPct: cost > 0 ? (net / cost) * 100 : 0, breakEvenPrice: reversePrice(0, cost, fee, profile) }
}
/** Reverse: price needed for a target net margin % (solves the linear deduction model). */
export function reversePrice(targetMarginPct: number, cost: number, fee: ChannelFeeRule, profile: TaxProfile): number {
  const svcTax = (PROVINCE_SERVICE_TAX[profile.province] ?? profile.provincialServiceTaxPct) / 100
  const c = fee.commissionPct / 100, p = fee.paymentFeePct / 100
  const codShare = Math.min(100, Math.max(0, fee.codSharePct)) / 100
  const e = fee.commissionPct > 0 || fee.paymentFeePct > 0 || codShare > 0 ? (codShare * profile.ecommerceCodPct + (1 - codShare) * profile.ecommerceDigitalPct) / 100 : 0
  const k = 1 - c - p - (c + p) * svcTax - e
  const denom = k - targetMarginPct / 100
  if (denom <= 0) return Infinity
  return Math.ceil((fee.fixedFee + fee.shippingDeduction + cost) / denom)
}
export function channelListPrice(p: Pick<Product, 'retail' | 'priceOverrides'>, key: string, channels: Record<string, ChannelFeeRule>, roundTo = 1): number {
  const ov = p.priceOverrides?.[key]
  if (ov !== undefined && ov !== null) return ov
  const r = channels[key]
  const raw = p.retail * (1 + (r?.markupPct ?? 0) / 100)
  return roundTo > 1 ? Math.round(raw / roundTo) * roundTo : Math.round(raw)
}
/** Effective wholesale price under the Owner's interpretation of the legacy column. */
export function effectiveWholesale(p: Pick<Product, 'wholesale' | 'legacyWholesale' | 'retail' | 'flags'>, meaning: Policies['dataInterpretation']['legacyWholesaleMeaning']): number {
  const legacy = p.legacyWholesale ?? p.wholesale
  if (meaning === 'ignore' && p.flags.includes('wholesale_gt_retail')) return p.retail
  if (meaning === 'list_price' && legacy > p.retail) return p.retail
  return p.wholesale
}
export const round2 = (n: number) => Math.round(n * 100) / 100
export const marginTone = (pct: number, floor: number, target: number): 'danger' | 'warning' | 'success' => (pct < floor ? 'danger' : pct < target ? 'warning' : 'success')
