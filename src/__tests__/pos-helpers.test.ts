import { describe, expect, it } from 'vitest'
import { salesStats, searchSuggestions, sortProducts, topSkus } from '@/modules/pos/posHelpers'

const P = (sku: string, name: string, retail: number, stock: number, brand = '') => ({ sku, name, retail, stock: { main: stock }, brand, barcodes: [] as string[] })
const items = [P('A', 'Brake Pad Corolla', 2500, 3, 'Toyota'), P('B', 'Air Filter Civic', 900, 12, 'Honda'), P('C', 'Engine Oil 5W-30 4L', 4200, 0, 'Shell')]
const sales = [
  { ts: 100, type: 'sale' as const, status: 'completed' as const, lines: [{ sku: 'B', qty: 2 }, { sku: 'C', qty: 1 }] },
  { ts: 200, type: 'sale' as const, status: 'completed' as const, lines: [{ sku: 'B', qty: 1 }] },
  { ts: 300, type: 'sale' as const, status: 'void' as const, lines: [{ sku: 'A', qty: 9 }] },
] as unknown as Parameters<typeof salesStats>[0]

describe('POS browsing helpers', () => {
  it('builds frequency / recency from completed sales only', () => {
    const s = salesStats(sales)
    expect(s.count.get('B')).toBe(3); expect(s.count.get('A')).toBeUndefined(); expect(s.last.get('B')).toBe(200)
    expect(topSkus(s, 'frequent', 2, new Set(['A', 'B', 'C']))).toEqual(['B', 'C'])
    expect(topSkus(s, 'recent', 1, new Set(['C']))).toEqual(['C'])
  })
  it('sorts by every configurable order', () => {
    const s = salesStats(sales)
    expect(sortProducts(items, 'name', 'main').map((p) => p.sku)).toEqual(['B', 'A', 'C'])
    expect(sortProducts(items, 'priceAsc', 'main').map((p) => p.sku)).toEqual(['B', 'A', 'C'])
    expect(sortProducts(items, 'priceDesc', 'main').map((p) => p.sku)).toEqual(['C', 'A', 'B'])
    expect(sortProducts(items, 'stock', 'main').map((p) => p.sku)).toEqual(['B', 'A', 'C'])
    expect(sortProducts(items, 'frequent', 'main', s).map((p) => p.sku)).toEqual(['B', 'C', 'A'])
    expect(sortProducts(items, 'recent', 'main', s).map((p) => p.sku)).toEqual(['B', 'C', 'A'])
  })
  it('suggests close matches for a misspelt search and nothing for noise', () => {
    expect(searchSuggestions('brak pad', items).map((p) => p.sku)[0]).toBe('A')
    expect(searchSuggestions('civc filter', items).map((p) => p.sku)[0]).toBe('B')
    expect(searchSuggestions('zzzz', items)).toEqual([])
  })
})
