import type { Product, Sale } from '@/services/schemas'

/** Pure helpers behind the Owner-configurable POS browsing options (RAW-16 §6) — unit-tested. */
export type PosSort = 'name' | 'priceAsc' | 'priceDesc' | 'stock' | 'recent' | 'frequent'
export const POS_SORTS: { value: PosSort; label: string }[] = [{ value: 'name', label: 'Name A–Z' }, { value: 'priceAsc', label: 'Price low → high' }, { value: 'priceDesc', label: 'Price high → low' }, { value: 'stock', label: 'Most stock first' }, { value: 'recent', label: 'Recently sold' }, { value: 'frequent', label: 'Frequently sold' }]

export interface SalesStats { count: Map<string, number>; last: Map<string, number> }
/** Per-SKU sold quantity and last-sold time from completed sales (used for "frequent" / "recent" chips and sorts). */
export function salesStats(sales: Pick<Sale, 'ts' | 'type' | 'status' | 'lines'>[]): SalesStats {
  const count = new Map<string, number>(); const last = new Map<string, number>()
  for (const s of sales) { if (s.type !== 'sale' || s.status !== 'completed') continue; for (const l of s.lines) { count.set(l.sku, (count.get(l.sku) ?? 0) + l.qty); if ((last.get(l.sku) ?? 0) < s.ts) last.set(l.sku, s.ts) } }
  return { count, last }
}
export function sortProducts<T extends Pick<Product, 'sku' | 'name' | 'retail' | 'stock'>>(items: T[], sort: PosSort, branchId: string, stats?: SalesStats): T[] {
  const stock = (p: T) => p.stock[branchId] ?? 0
  const by: Record<PosSort, (a: T, b: T) => number> = {
    name: (a, b) => a.name.localeCompare(b.name),
    priceAsc: (a, b) => a.retail - b.retail || a.name.localeCompare(b.name),
    priceDesc: (a, b) => b.retail - a.retail || a.name.localeCompare(b.name),
    stock: (a, b) => stock(b) - stock(a) || a.name.localeCompare(b.name),
    recent: (a, b) => (stats?.last.get(b.sku) ?? 0) - (stats?.last.get(a.sku) ?? 0) || a.name.localeCompare(b.name),
    frequent: (a, b) => (stats?.count.get(b.sku) ?? 0) - (stats?.count.get(a.sku) ?? 0) || a.name.localeCompare(b.name),
  }
  return [...items].sort(by[sort])
}
/** Top-N SKUs by frequency / recency, limited to active products. */
export function topSkus(stats: SalesStats, kind: 'frequent' | 'recent', n: number, active: Set<string>): string[] {
  const src = kind === 'frequent' ? stats.count : stats.last
  return [...src.entries()].filter(([sku]) => active.has(sku)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([sku]) => sku)
}
/** "Did you mean" suggestions when a search finds nothing: token overlap + prefix match, best first. */
export function searchSuggestions<T extends Pick<Product, 'sku' | 'name' | 'brand' | 'barcodes'>>(q: string, products: T[], n = 5): T[] {
  const toks = q.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 2); if (!toks.length) return []
  const scored: { p: T; s: number }[] = []
  for (const p of products) {
    const hay = `${p.name} ${p.sku} ${p.brand ?? ''} ${p.barcodes.join(' ')}`.toLowerCase(); let s = 0
    for (const t of toks) { if (hay.includes(t)) s += 2; else { const words = hay.split(/[^a-z0-9]+/); if (words.some((w) => w.startsWith(t.slice(0, 3)))) s += 1; if (words.some((w) => w.length > 3 && t.length > 3 && (w.includes(t.slice(1)) || t.includes(w.slice(1))))) s += 1 } }
    if (s > 0) scored.push({ p, s })
  }
  return scored.sort((a, b) => b.s - a.s || a.p.name.localeCompare(b.p.name)).slice(0, n).map((x) => x.p)
}
