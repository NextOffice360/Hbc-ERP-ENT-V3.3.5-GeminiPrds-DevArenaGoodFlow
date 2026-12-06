import type { Product, Promotion, SaleLine } from '../schemas'

export interface PromoResult { lineDiscounts: Record<string, number>; basketDiscount: number; applied: { id: string; label: string; amount: number }[] }

function inScope(p: Promotion, prod: Product | undefined, customerType: string, channel: string, code?: string): boolean {
  const s = p.scope
  if (p.code && p.code.toUpperCase() !== (code ?? '').toUpperCase()) return false
  if (s.customerTypes.length && !s.customerTypes.includes(customerType)) return false
  if (s.channels.length && !s.channels.includes(channel)) return false
  if (p.type === 'pct_off_basket') return true
  if (!prod) return false
  if (s.skus.length && !s.skus.includes(prod.sku)) return false
  if (s.categories.length && !s.categories.includes(prod.category)) return false
  if (s.lineItems.length && !s.lineItems.includes(prod.lineItem)) return false
  return s.skus.length + s.categories.length + s.lineItems.length > 0 || p.type !== 'pct_off_line'
}

/** Evaluate active promotions against a cart. Non-stackable promotions: best single benefit per line; basket promos apply after line promos. */
export function applyPromotions(lines: Pick<SaleLine, 'sku' | 'qty' | 'price' | 'discount'>[], products: Map<string, Product>, promotions: Promotion[], ctx: { customerType: string; channel: string; now: number; code?: string }): PromoResult {
  const active = promotions.filter((p) => p.active && (!p.window.from || p.window.from <= ctx.now) && (!p.window.to || p.window.to >= ctx.now))
  const lineDiscounts: Record<string, number> = {}
  const applied: { id: string; label: string; amount: number }[] = []
  for (const l of lines) {
    const prod = products.get(l.sku)
    const lineTotal = l.qty * l.price - l.discount
    let best = 0, bestPromo: Promotion | null = null, stack = 0
    for (const p of active) {
      if (p.type === 'pct_off_basket' || !inScope(p, prod, ctx.customerType, ctx.channel, ctx.code)) continue
      if (l.qty < p.condition.minQty || lineTotal < p.condition.minAmount) continue
      let amt = 0
      if (p.type === 'pct_off_line') amt = (lineTotal * p.benefit.pct) / 100
      else if (p.type === 'amount_off_line') amt = Math.min(lineTotal, p.benefit.amount * l.qty)
      else if (p.type === 'buy_x_get_y') { const sets = Math.floor(l.qty / (p.condition.minQty + p.benefit.getQty)); amt = sets * p.benefit.getQty * l.price }
      amt = Math.round(amt)
      if (p.stackable) { stack += amt; applied.push({ id: p.id, label: p.name, amount: amt }) }
      else if (amt > best) { best = amt; bestPromo = p }
    }
    const total = Math.min(lineTotal, best + stack)
    if (total > 0) { lineDiscounts[l.sku] = total; if (bestPromo) applied.push({ id: bestPromo.id, label: bestPromo.name, amount: best }) }
  }
  const afterLines = lines.reduce((a, l) => a + l.qty * l.price - l.discount - (lineDiscounts[l.sku] ?? 0), 0)
  let basketDiscount = 0
  for (const p of active.filter((x) => x.type === 'pct_off_basket' && inScope(x, undefined, ctx.customerType, ctx.channel, ctx.code))) {
    if (afterLines < p.condition.minAmount) continue
    const amt = Math.round((afterLines * p.benefit.pct) / 100)
    if (amt > basketDiscount) { basketDiscount = amt; applied.push({ id: p.id, label: p.name, amount: amt }) }
  }
  return { lineDiscounts, basketDiscount, applied }
}
