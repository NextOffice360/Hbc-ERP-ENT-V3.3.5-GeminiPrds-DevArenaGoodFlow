import type { Movement, Product, Supplier } from '../schemas'

export interface ReplenishPolicy { coverDays: number; safetyDays: number; historyDays: number; recentWeight: number; defaultLeadDays: number; minVelocity: number }
export const DEFAULT_REPLENISH: ReplenishPolicy = { coverDays: 21, safetyDays: 5, historyDays: 90, recentWeight: 0.6, defaultLeadDays: 5, minVelocity: 0.02 }
export interface ReplenishAdvice {
  sku: string; velocity: number; velocity30: number; velocity90: number; onHand: number; reserved: number; incoming: number; available: number; openDemand: number
  leadDays: number; safetyStock: number; reorderPoint: number; coverTarget: number; suggestedQty: number; daysOfCover: number | null; stockoutInDays: number | null
  status: 'ok' | 'low' | 'reorder' | 'out' | 'dead'; reasons: string[]
}

/**
 * Replenishment advice (RAW-10 §5 "AI-assisted replenishment") · pure and explainable.
 * velocity = recentWeight × 30-day daily sales + (1 − recentWeight) × 90-day daily sales (consumption from the ledger: sale, dispatch, pick)
 * reorder point = velocity × lead days + safety stock (velocity × safetyDays)
 * suggested qty = velocity × (lead + cover) + safety − available − incoming + open demand, rounded up to the minimum order quantity.
 */
export function replenishmentAdvice(p: Product, movements: Movement[], supplier: Supplier | null | undefined, opts: { now?: number; openDemand?: number; policy?: Partial<ReplenishPolicy>; reorderLevelOverride?: number } = {}): ReplenishAdvice {
  const pol = { ...DEFAULT_REPLENISH, ...(opts.policy ?? {}) }
  const now = opts.now ?? Date.now()
  const consumed = (days: number) => { const since = now - days * 86400000; let q = 0; for (const m of movements) if (m.sku === p.sku && m.ts >= since && (m.type === 'sale' || m.type === 'dispatch' || m.type === 'pick') && m.qty < 0) q += -m.qty; return q }
  const velocity30 = consumed(30) / 30, velocity90 = consumed(Math.max(30, pol.historyDays)) / Math.max(30, pol.historyDays)
  const velocity = Math.round((pol.recentWeight * velocity30 + (1 - pol.recentWeight) * velocity90) * 1000) / 1000
  const onHand = Object.values(p.stock).reduce((a, b) => a + b, 0)
  const available = onHand - p.reserved
  const leadDays = supplier?.leadDays ?? pol.defaultLeadDays
  const safetyStock = Math.ceil(velocity * pol.safetyDays)
  const reorderPoint = Math.max(opts.reorderLevelOverride ?? p.reorderLevel, Math.ceil(velocity * leadDays + safetyStock))
  const coverTarget = Math.ceil(velocity * (leadDays + pol.coverDays) + safetyStock)
  const openDemand = opts.openDemand ?? 0
  let suggested = Math.max(0, coverTarget - available - p.incoming + openDemand)
  if (suggested > 0 && p.minOrderQty > 1) suggested = Math.ceil(suggested / p.minOrderQty) * p.minOrderQty
  const daysOfCover = velocity > 0 ? Math.round((available / velocity) * 10) / 10 : null
  const stockoutInDays = velocity > 0 ? Math.max(0, Math.round(((available + p.incoming) / velocity) * 10) / 10) : null
  const reasons: string[] = []
  let status: ReplenishAdvice['status'] = 'ok'
  if (available <= 0 && (velocity > 0 || openDemand > 0)) { status = 'out'; reasons.push('nothing available to sell') }
  else if (velocity < pol.minVelocity && openDemand === 0) { status = available > 0 ? 'dead' : 'ok'; reasons.push(`no meaningful sales in ${pol.historyDays} days`); suggested = openDemand > 0 ? suggested : 0 }
  else if (available + p.incoming <= reorderPoint) { status = 'reorder'; reasons.push(`available ${available}${p.incoming ? ` + incoming ${p.incoming}` : ''} ≤ reorder point ${reorderPoint}`) }
  else if (available <= p.reorderLevel) { status = 'low'; reasons.push(`at or below the reorder level ${p.reorderLevel}`) }
  if (velocity > 0) reasons.push(`sells ${velocity.toFixed(2)}/day (30d ${velocity30.toFixed(2)} · ${pol.historyDays}d ${velocity90.toFixed(2)})`)
  if (leadDays) reasons.push(`lead ${leadDays} days${supplier ? ` · ${supplier.name}` : ''}`)
  if (safetyStock) reasons.push(`safety ${safetyStock} (${pol.safetyDays} days)`)
  if (openDemand) reasons.push(`${openDemand} on open demand notes`)
  if (suggested > 0) reasons.push(`cover ${pol.coverDays} days → order ${suggested}${p.minOrderQty > 1 ? ` (min order ${p.minOrderQty})` : ''}`)
  return { sku: p.sku, velocity, velocity30: Math.round(velocity30 * 1000) / 1000, velocity90: Math.round(velocity90 * 1000) / 1000, onHand, reserved: p.reserved, incoming: p.incoming, available, openDemand, leadDays, safetyStock, reorderPoint, coverTarget, suggestedQty: status === 'ok' || status === 'dead' ? (openDemand > 0 ? suggested : 0) : suggested, daysOfCover, stockoutInDays, status, reasons }
}
