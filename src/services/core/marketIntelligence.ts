import { db } from '../db'
import type { Product } from '../schemas'
import { uid } from '@/lib/format'
import { touch } from './ops'

export type ProductMarketStatus = 'market_short' | 'available' | 'dead_stock' | 'market_unavailable'

export interface ShortageRecord {
  id: string
  poId: string
  grnId?: string
  sku: string
  name: string
  supplierId: string
  supplierName: string
  orderedQty: number
  receivedQty: number
  shortQty: number
  reason: 'market_short' | 'vendor_stockout' | 'transit_damage' | 'backordered'
  ts: number
  status: 'open' | 'reordered' | 'resolved' | 'cancelled'
  resolvedAt?: number
  resolutionNote?: string
}

export const SHORTAGE_REASONS: Record<ShortageRecord['reason'], { label: string; desc: string }> = {
  market_short: { label: 'Market Short', desc: 'Unavailable across vendors' },
  vendor_stockout: { label: 'Vendor Out of Stock', desc: 'Specific vendor is temporarily out' },
  transit_damage: { label: 'Damaged in Transit', desc: 'Broken / crushed during freight delivery' },
  backordered: { label: 'Backordered', desc: 'Supplier promised future dispatch' },
}

const SHORTAGE_STORE_KEY = 'wh:shortages:queue'

/** Retrieve all shortages from persisted local storage / Dexie. */
export async function getShortages(): Promise<ShortageRecord[]> {
  try {
    const raw = (await db.meta.get(SHORTAGE_STORE_KEY))?.value
    return Array.isArray(raw) ? (raw as ShortageRecord[]) : []
  } catch {
    return []
  }
}

/** Record one or more items automatically routed to the Short / Missing Items Queue upon partial GRN submission. */
export async function recordShortages(
  items: Omit<ShortageRecord, 'id' | 'ts' | 'status'>[]
): Promise<ShortageRecord[]> {
  const current = await getShortages()
  const now = Date.now()
  const created: ShortageRecord[] = items.map((it) => ({
    ...it,
    id: uid('short'),
    ts: now,
    status: 'open',
  }))

  const next = [...created, ...current].slice(0, 500)
  await db.meta.put({ key: SHORTAGE_STORE_KEY, value: next })
  touch('meta')
  return created
}

/** Resolve / reconcile an outstanding shortage. */
export async function resolveShortage(id: string, note?: string): Promise<void> {
  const current = await getShortages()
  const next = current.map((s) => (s.id === id ? { ...s, status: 'resolved' as const, resolvedAt: Date.now(), resolutionNote: note } : s))
  await db.meta.put({ key: SHORTAGE_STORE_KEY, value: next })
  touch('meta')
}

/**
 * Shared Product Market Availability Intelligence (RAW-23 Section 10).
 * Calculates whether a product is:
 * - Hot / Market Short (repeated shortages across orders/vendors)
 * - Available (consistently fulfilled in full)
 * - Dead / Slow Moving (zero movements over 60-90 days while positive stock)
 * - Market Unavailable (confirmed unavailable across the whole market)
 */
export function calculateProductMarketStatus(
  sku: string,
  shortages: ShortageRecord[],
  product?: Product | null
): { status: ProductMarketStatus; label: string; tone: 'danger' | 'warning' | 'success' | 'neutral'; shortageCount: number; reasonText?: string } {
  const recentShorts = shortages.filter((s) => s.sku === sku && s.status === 'open' && Date.now() - s.ts < 60 * 86400000)
  const marketShorts = recentShorts.filter((s) => s.reason === 'market_short')

  if (marketShorts.length >= 2 || (product?.flags?.includes('market_unavailable'))) {
    return {
      status: 'market_unavailable',
      label: 'Market Unavailable',
      tone: 'danger',
      shortageCount: recentShorts.length,
      reasonText: 'Confirmed market-wide shortage across multiple suppliers',
    }
  }

  if (recentShorts.length >= 1) {
    return {
      status: 'market_short',
      label: 'Hot / Market Short',
      tone: 'warning',
      shortageCount: recentShorts.length,
      reasonText: `${recentShorts.length} open shortage record(s) in the last 60 days`,
    }
  }

  // Dead stock check (no sales movement in 90 days with positive stock)
  const totalStock = product ? Object.values(product.stock || {}).reduce((a, b) => a + b, 0) : 0
  if (product && totalStock > 0 && product.flags?.includes('dead_stock')) {
    return {
      status: 'dead_stock',
      label: 'Dead / Slow Moving',
      tone: 'neutral',
      shortageCount: 0,
      reasonText: 'Zero order movement over 60+ days with positive stock',
    }
  }

  return {
    status: 'available',
    label: 'Available in Market',
    tone: 'success',
    shortageCount: 0,
  }
}
