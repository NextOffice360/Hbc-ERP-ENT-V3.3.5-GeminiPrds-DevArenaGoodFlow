import type { Product } from '../schemas'

export interface AltSuggestion { product: Product; score: number; reasons: string[]; declared: boolean; inStock: number }
export interface AltOptions { branchId?: string; limit?: number; priceBandPct?: number; includeOutOfStock?: boolean }

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const tokens = (s: string) => new Set(norm(s).split(' ').filter((t) => t.length > 2))
const onHand = (p: Product, branchId?: string) => (branchId ? p.stock[branchId] ?? 0 : Object.values(p.stock).reduce((a, b) => a + b, 0))

/**
 * Substitute / alternative discovery (RAW-10 §4) · pure and explainable.
 * Declared alternates always rank first; then products are scored by category, fitment overlap, brand, name overlap,
 * price proximity and availability. Every suggestion carries the reasons shown in the UI.
 */
export function suggestAlternatives(target: Product, catalogue: Product[], opts: AltOptions = {}): AltSuggestion[] {
  const limit = opts.limit ?? 8, band = opts.priceBandPct ?? 35
  const tFit = new Set(target.fitment.map(norm)), tTok = tokens(target.name), tOem = new Set(target.oemRefs.map(norm))
  const declared = new Set(target.alternates.map((a) => a.toUpperCase()))
  const out: AltSuggestion[] = []
  for (const p of catalogue) {
    if (p.sku === target.sku || p.status !== 'ACTIVE') continue
    const reasons: string[] = []
    let score = 0
    const isDeclared = declared.has(p.sku.toUpperCase()) || p.alternates.some((a) => a.toUpperCase() === target.sku.toUpperCase())
    if (isDeclared) { score += 100; reasons.push('declared alternate') }
    if (p.category && p.category === target.category) { score += 30; reasons.push(`same category · ${p.category}`) } else if (p.lineItem && p.lineItem === target.lineItem) { score += 10; reasons.push(`same line · ${p.lineItem}`) }
    const fitOverlap = p.fitment.filter((f) => tFit.has(norm(f)))
    if (fitOverlap.length) { score += Math.min(30, 12 * fitOverlap.length); reasons.push(`fits ${fitOverlap.slice(0, 2).join(', ')}`) }
    const oem = p.oemRefs.filter((o) => tOem.has(norm(o)))
    if (oem.length) { score += 40; reasons.push(`same OEM ref ${oem[0]}`) }
    if (p.brand && p.brand === target.brand) { score += 8; reasons.push(`same brand · ${p.brand}`) }
    const common = [...tokens(p.name)].filter((t) => tTok.has(t))
    if (common.length >= 2) { score += Math.min(20, 6 * common.length); reasons.push(`similar name (${common.slice(0, 3).join(' ')})`) }
    if (target.retail > 0 && p.retail > 0) { const diff = Math.abs(p.retail - target.retail) / target.retail * 100; if (diff <= band) { score += Math.round(10 - (diff / band) * 10); reasons.push(p.retail < target.retail ? `cheaper by ${Math.round(diff)} %` : p.retail > target.retail ? `${Math.round(diff)} % dearer` : 'same price') } }
    const stock = onHand(p, opts.branchId)
    if (stock > 0) { score += 15; reasons.push(`${stock} in stock${opts.branchId ? ` at ${opts.branchId}` : ''}`) } else if (!opts.includeOutOfStock && !isDeclared) continue
    if (!isDeclared && score < 35) continue
    out.push({ product: p, score, reasons, declared: isDeclared, inStock: stock })
  }
  return out.sort((a, b) => Number(b.declared) - Number(a.declared) || b.score - a.score || b.inStock - a.inStock).slice(0, limit)
}

/** Fuzzy match for an unknown scanned / typed code: barcode suffix, OEM refs, SKU fragments, name tokens. */
export function matchUnknownCode(code: string, catalogue: Product[], limit = 6): { product: Product; reason: string; score: number }[] {
  const c = code.trim(); if (!c) return []
  const lc = c.toLowerCase(); const digits = c.replace(/\D/g, '')
  const toks = [...tokens(c)]
  const out: { product: Product; reason: string; score: number }[] = []
  for (const p of catalogue) {
    let best = 0, reason = ''
    const take = (s: number, r: string) => { if (s > best) { best = s; reason = r } }
    for (const b of p.barcodes) { if (digits.length >= 6 && (b.endsWith(digits.slice(-6)) || digits.endsWith(b.slice(-6)))) take(80, `barcode ends in …${digits.slice(-6)}`); if (b.toLowerCase().includes(lc) || lc.includes(b.toLowerCase())) take(90, 'partial barcode') }
    if (p.sku.toLowerCase().includes(lc) || lc.includes(p.sku.toLowerCase())) take(85, 'SKU fragment')
    for (const o of p.oemRefs) if (norm(o) === norm(c) || norm(o).includes(norm(c))) take(88, `OEM ref ${o}`)
    if (toks.length) { const common = toks.filter((t) => tokens(p.name).has(t)); if (common.length) take(20 + 15 * common.length, `name has ${common.join(' ')}`) }
    if (best >= 40) out.push({ product: p, reason, score: best })
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit)
}

/** "3*CODE", "3xCODE", "3 CODE" → { qty: 3, code }; plain codes → qty 1. */
export function parseQtyPrefix(input: string): { qty: number; code: string } {
  const m = input.trim().match(/^(\d{1,4})\s*[*x×]\s*(\S.*)$/i)
  if (m) return { qty: Math.max(1, Number(m[1])), code: m[2]!.trim() }
  return { qty: 1, code: input.trim() }
}
