import { useMemo } from 'react'
import { db } from '../db'
import type { MasterItem } from '../schemas'
import { useLiveQuery } from '@/lib/hooks'
import type { MasterListId } from './catalog'

/** Live list of master items (active by default), optionally filtered by parent code. */
export function useMasters(list: MasterListId | string, opts: { parent?: string; includeInactive?: boolean } = {}): MasterItem[] {
  const rows = useLiveQuery<MasterItem[]>(() => db.masters.where('list').equals(list).toArray(), [list], [])
  return useMemo(() => rows.filter((m) => (opts.includeInactive || m.active) && (!opts.parent || m.parent === opts.parent)).sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label)), [rows, opts.parent, opts.includeInactive])
}
export function useMasterCounts(): Record<string, { total: number; active: number }> {
  const rows = useLiveQuery<MasterItem[]>(() => db.masters.toArray(), [], [])
  return useMemo(() => { const out: Record<string, { total: number; active: number }> = {}; for (const m of rows) { const o = (out[m.list] ??= { total: 0, active: 0 }); o.total++; if (m.active) o.active++ } return out }, [rows])
}
/** Resolve a stored label/code to its master item (for Urdu label, parent, meta such as unit factor). */
export function useMasterItem(list: MasterListId | string, value: string | null | undefined): MasterItem | null {
  const rows = useMasters(list, { includeInactive: true })
  return useMemo(() => { if (!value) return null; const v = value.toLowerCase(); return rows.find((m) => m.label.toLowerCase() === v || m.code === v) ?? null }, [rows, value])
}
export const unitFactor = (m: MasterItem | null) => Number((m?.meta as { factor?: number } | undefined)?.factor ?? 1)
