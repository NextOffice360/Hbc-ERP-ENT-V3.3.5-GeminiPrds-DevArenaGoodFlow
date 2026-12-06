import type { AuditEvent, Branch, Customer, Draft, Product, SavedView, Supplier } from './schemas'
import type { Commands } from './commands'
import type { SyncEngine } from './sync'
import type { OpCtx } from './core/ops'

/** Server-style list query (mirrors Laravel ?q=&page=&per_page=&sort=-field&filter[field]=). */
export interface ListQuery { q?: string; page?: number; perPage?: number; sort?: { id: string; desc: boolean }[]; filters?: Record<string, string | string[] | undefined> }
export interface Page<T> { data: T[]; total: number; page: number; perPage: number }
export interface HealthInfo { ok: boolean; latencyMs: number; version: string; kind: 'preview' | 'http'; seeded?: boolean; counts?: Record<string, number> }

/**
 * ErpAdapter · the only door between UI and data. Reads: typed sections below (TanStack Query) + live Dexie hooks.
 * Writes: `commands` (domain core in Dexie transactions) + `sync` (outbox → server). Swap preview ↔ http with VITE_ERP_ADAPTER.
 */
export interface ErpAdapter {
  readonly kind: 'preview' | 'http'
  init(): Promise<void>
  health(): Promise<HealthInfo>
  /** Bind the caller context (session + policies + connectivity) — called by ErpProvider whenever it changes. */
  setContext(get: () => OpCtx): void
  commands: Commands
  sync: SyncEngine
  products: {
    list(q: ListQuery): Promise<Page<Product>>
    all(): Promise<Product[]>
    get(sku: string): Promise<Product | null>
    byCode(code: string): Promise<Product | null>
    search(q: string, limit?: number): Promise<Product[]>
    upsert(p: Product): Promise<Product>
    bulkPatch(skus: string[], patch: Partial<Product>): Promise<number>
    facets(): Promise<{ categories: string[]; brands: string[]; suppliers: string[]; lineItems: string[] }>
  }
  customers: { list(q: ListQuery): Promise<Page<Customer>>; get(id: string): Promise<Customer | null>; search(q: string, limit?: number): Promise<Customer[]> }
  suppliers: { list(q: ListQuery): Promise<Page<Supplier>> }
  branches: { list(): Promise<Branch[]>; save(b: Branch): Promise<void>; remove(id: string): Promise<void> }
  savedViews: { list(tableId: string): Promise<SavedView[]>; save(v: SavedView): Promise<SavedView>; remove(id: string): Promise<void> }
  prefs: { get<T>(key: string, fallback: T): Promise<T>; set(key: string, value: unknown): Promise<void> }
  drafts: { get(formId: string): Promise<Draft | null>; put(d: Draft): Promise<void>; remove(formId: string): Promise<void>; list(): Promise<Draft[]> }
  audit(event: Omit<AuditEvent, 'id' | 'ts'> & { ts?: number }): Promise<void>
  /** Re-seed demo data (preview) or re-pull masters (http). */
  reseed(): Promise<void>
}

/** Query-key factory — one place to invalidate from. */
export const qk = {
  health: ['health'] as const,
  products: {
    all: ['products'] as const,
    list: (q: ListQuery) => ['products', 'list', q] as const,
    every: ['products', 'all'] as const,
    detail: (sku: string) => ['products', 'detail', sku] as const,
    search: (q: string, limit: number) => ['products', 'search', q, limit] as const,
    facets: ['products', 'facets'] as const,
  },
  customers: { all: ['customers'] as const, list: (q: ListQuery) => ['customers', 'list', q] as const, detail: (id: string) => ['customers', 'detail', id] as const, search: (q: string, limit: number) => ['customers', 'search', q, limit] as const },
  suppliers: { all: ['suppliers'] as const, list: (q: ListQuery) => ['suppliers', 'list', q] as const },
  branches: ['branches'] as const,
  savedViews: (tableId: string) => ['savedViews', tableId] as const,
  pref: (key: string) => ['pref', key] as const,
}

/** Shared in-memory list engine (search → filter → sort → page) used by the preview adapter and offline cache. */
export function applyListQuery<T extends Record<string, unknown>>(rows: T[], q: ListQuery, search: (rows: T[], text: string) => T[]): Page<T> {
  let out = q.q ? search(rows, q.q) : rows
  if (q.filters) for (const [k, v] of Object.entries(q.filters)) {
    if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) continue
    const set = new Set(Array.isArray(v) ? v : [v])
    out = out.filter((r) => set.has(String(r[k] ?? '')))
  }
  if (q.sort?.length) {
    const s = q.sort
    out = [...out].sort((a, b) => { for (const { id, desc } of s) { const x = a[id], y = b[id]; const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true }); if (c !== 0) return desc ? -c : c } return 0 })
  }
  const perPage = q.perPage ?? (out.length || 1)
  const page = q.page ?? 1
  const start = (page - 1) * perPage
  return { data: q.perPage ? out.slice(start, start + perPage) : out, total: out.length, page, perPage }
}
