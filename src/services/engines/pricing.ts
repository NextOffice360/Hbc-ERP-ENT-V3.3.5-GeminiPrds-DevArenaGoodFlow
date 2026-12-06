import type { ChannelFeeRule, Policies } from '../policies'
import { PROVINCE_SERVICE_TAX } from '../policies'

/**
 * Pricing & profitability engine (RAW-16 §7) · pure, transparent, unit-tested. One linear deduction model per channel:
 *
 *   net = price × (1 − v) − F − C            where
 *   v  = commission% + payment% + (commission% + payment%) × provincialTax% + eCommerceFinalTax% + returns% + discount%
 *   F  = fixed fee + shipping deduction + COD fee × COD share + packaging + handling     (per order, PKR)
 *   C  = purchase cost + landed cost (per unit)
 *
 * Forward: price → breakdown, net profit, net margin % (on price), markup % (on cost), break-even.
 * Reverse: target margin % or target profit (PKR) → minimum price = (F + C [+ profit]) / (1 − v [− margin]).
 * Nothing here is a universal fact: every percentage comes from the Owner's channel rule (research defaults are flagged until verified).
 */
export interface CostInputs { cost: number; landed?: number; packaging?: number; handling?: number; discountPct?: number; returnsPct?: number }
export interface ChannelTax { province: Policies['taxProfile']['province']; provincialServiceTaxPct: number; ecommerceDigitalPct: number; ecommerceCodPct: number }
export interface Economics {
  key: string; label: string; price: number
  cost: number; landed: number; packaging: number; handling: number
  commission: number; paymentFee: number; taxOnFees: number; ecommerceTax: number; shipping: number; fixed: number; codFee: number; discount: number; returns: number
  totalDeductions: number; net: number; netMarginPct: number; markupPct: number
  breakEven: number; variablePct: number; fixedPerOrder: number
  warnings: string[]
}
const r2 = (n: number) => Math.round(n * 100) / 100
export const effectiveServiceTaxPct = (tax: ChannelTax) => PROVINCE_SERVICE_TAX[tax.province] ?? tax.provincialServiceTaxPct
/** Variable deduction share of the price (0–1) and the fixed per-order deductions (PKR) for a channel. */
export function channelTerms(rule: ChannelFeeRule, tax: ChannelTax, inputs: CostInputs) {
  const svc = effectiveServiceTaxPct(tax) / 100
  const codShare = Math.min(100, Math.max(0, rule.codSharePct)) / 100
  const payShare = rule.paymentFeeOnCod === false ? 1 - codShare : 1
  const c = Math.max(0, rule.commissionPct) / 100, p = (Math.max(0, rule.paymentFeePct) / 100) * payShare
  const marketplace = rule.commissionPct > 0 || rule.paymentFeePct > 0 || codShare > 0
  const e = marketplace ? (codShare * tax.ecommerceCodPct + (1 - codShare) * tax.ecommerceDigitalPct) / 100 : 0
  const variablePct = c + p + (c + p) * svc + e + Math.max(0, inputs.discountPct ?? 0) / 100 + Math.max(0, inputs.returnsPct ?? rule.returnsPct ?? 0) / 100
  const fixedPerOrder = Math.max(0, rule.fixedFee) + Math.max(0, rule.shippingDeduction) + Math.max(0, rule.codFeeFixed ?? 0) * codShare + Math.max(0, inputs.packaging ?? rule.packaging ?? 0) + Math.max(0, inputs.handling ?? rule.handling ?? 0)
  return { variablePct, fixedPerOrder, c, p, svc, e, codShare, payShare }
}
/** Forward: what one unit sold at `price` on this channel really leaves behind. */
export function channelEconomics(price: number, inputs: CostInputs, rule: ChannelFeeRule, tax: ChannelTax, floors?: { minMarginPct?: number; targetMarginPct?: number }): Economics {
  const t = channelTerms(rule, tax, inputs)
  const cost = Math.max(0, inputs.cost), landed = Math.max(0, inputs.landed ?? 0)
  const packaging = Math.max(0, inputs.packaging ?? rule.packaging ?? 0), handling = Math.max(0, inputs.handling ?? rule.handling ?? 0)
  const commission = price * t.c, paymentFee = price * t.p, taxOnFees = (commission + paymentFee) * t.svc, ecommerceTax = price * t.e
  const discount = price * (Math.max(0, inputs.discountPct ?? 0) / 100), returns = price * (Math.max(0, inputs.returnsPct ?? rule.returnsPct ?? 0) / 100)
  const codFee = Math.max(0, rule.codFeeFixed ?? 0) * t.codShare
  const totalDeductions = commission + paymentFee + taxOnFees + ecommerceTax + rule.shippingDeduction + rule.fixedFee + codFee + discount + returns + packaging + handling
  const net = price - totalDeductions - cost - landed
  const breakEven = t.variablePct >= 1 ? Infinity : Math.ceil((t.fixedPerOrder + cost + landed) / (1 - t.variablePct))
  const netMarginPct = price > 0 ? (net / price) * 100 : 0
  const warnings: string[] = []
  if (t.variablePct >= 1) warnings.push('Variable deductions reach 100 % of the price — this channel cannot be profitable at any price')
  if (net < 0) warnings.push(`Loss of Rs ${r2(-net)} per unit at this price`)
  else if (floors?.minMarginPct !== undefined && netMarginPct < floors.minMarginPct) warnings.push(`Net margin ${netMarginPct.toFixed(1)} % is below the ${floors.minMarginPct} % floor`)
  else if (floors?.targetMarginPct !== undefined && netMarginPct < floors.targetMarginPct) warnings.push(`Below the ${floors.targetMarginPct} % target margin`)
  if (t.codShare > 0.7 && rule.codFeeFixed) warnings.push('COD-heavy channel: COD fees weigh on every order')
  return { key: rule.key, label: rule.label, price, cost, landed, packaging, handling, commission: r2(commission), paymentFee: r2(paymentFee), taxOnFees: r2(taxOnFees), ecommerceTax: r2(ecommerceTax), shipping: rule.shippingDeduction, fixed: rule.fixedFee, codFee: r2(codFee), discount: r2(discount), returns: r2(returns), totalDeductions: r2(totalDeductions), net: r2(net), netMarginPct: r2(netMarginPct), markupPct: cost + landed > 0 ? r2((net / (cost + landed)) * 100) : 0, breakEven, variablePct: r2(t.variablePct * 100), fixedPerOrder: r2(t.fixedPerOrder), warnings }
}
/** Reverse: minimum price for a target net margin (% of price). Infinity when the margin is unreachable. */
export function priceForMargin(targetMarginPct: number, inputs: CostInputs, rule: ChannelFeeRule, tax: ChannelTax): number {
  const t = channelTerms(rule, tax, inputs)
  const denom = 1 - t.variablePct - Math.max(0, targetMarginPct) / 100
  if (denom <= 0) return Infinity
  return Math.ceil((t.fixedPerOrder + Math.max(0, inputs.cost) + Math.max(0, inputs.landed ?? 0)) / denom)
}
/** Reverse: minimum price for a target net profit in PKR per unit. */
export function priceForProfit(targetProfit: number, inputs: CostInputs, rule: ChannelFeeRule, tax: ChannelTax): number {
  const t = channelTerms(rule, tax, inputs)
  const denom = 1 - t.variablePct
  if (denom <= 0) return Infinity
  return Math.ceil((t.fixedPerOrder + Math.max(0, inputs.cost) + Math.max(0, inputs.landed ?? 0) + Math.max(0, targetProfit)) / denom)
}
/** Round up to the Owner's price step (roundTo) and optionally to a psychological ending (…9 / …90). */
export function roundPrice(price: number, roundTo = 1, ending?: 9 | 90 | 99): number {
  if (!Number.isFinite(price)) return price
  let p = roundTo > 1 ? Math.ceil(price / roundTo) * roundTo : Math.ceil(price)
  if (ending === 9) p = Math.floor(p / 10) * 10 + 9 < p ? Math.floor(p / 10) * 10 + 19 : Math.floor(p / 10) * 10 + 9
  if (ending === 90 || ending === 99) { const base = Math.floor(p / 100) * 100 + ending; p = base < p ? base + 100 : base }
  return p
}
export interface Recommendation { key: string; label: string; enabled: boolean; minViable: number; recommended: number; breakEven: number; atRecommended: Economics; atCurrent?: Economics; suggestedMarkupPct: number }
/** Compare every enabled channel for one product: break-even, minimum viable price (floor margin), recommended price (target margin, rounded) and the economics at each. */
export function compareChannels(inputs: CostInputs, channels: Record<string, ChannelFeeRule>, tax: ChannelTax, pricing: { marginFloorPct: number; marginTargetPct: number; roundTo: number }, currentPrices?: Record<string, number>): Recommendation[] {
  const base = Math.max(0, inputs.cost) + Math.max(0, inputs.landed ?? 0)
  return Object.values(channels).map((rule) => {
    const minViable = roundPrice(priceForMargin(pricing.marginFloorPct, inputs, rule, tax), pricing.roundTo)
    const recommended = roundPrice(priceForMargin(pricing.marginTargetPct, inputs, rule, tax), pricing.roundTo)
    const atRecommended = channelEconomics(Number.isFinite(recommended) ? recommended : 0, inputs, rule, tax, { minMarginPct: pricing.marginFloorPct, targetMarginPct: pricing.marginTargetPct })
    const cur = currentPrices?.[rule.key]
    return { key: rule.key, label: rule.label, enabled: rule.enabled, minViable, recommended, breakEven: atRecommended.breakEven, atRecommended, atCurrent: cur ? channelEconomics(cur, inputs, rule, tax, { minMarginPct: pricing.marginFloorPct, targetMarginPct: pricing.marginTargetPct }) : undefined, suggestedMarkupPct: base > 0 && Number.isFinite(recommended) ? r2(((recommended - base) / base) * 100) : 0 }
  })
}
/** Realised profit for an actual sale line on a channel (price after the discounts actually given). */
export function realisedProfit(soldPrice: number, qty: number, inputs: CostInputs, rule: ChannelFeeRule, tax: ChannelTax) { const e = channelEconomics(soldPrice, { ...inputs, discountPct: 0 }, rule, tax); return { perUnit: e.net, total: r2(e.net * qty), netMarginPct: e.netMarginPct } }
