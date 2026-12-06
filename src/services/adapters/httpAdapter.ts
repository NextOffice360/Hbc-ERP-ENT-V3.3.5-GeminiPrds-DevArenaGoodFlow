import { z } from 'zod'
import { createApiClient, type ApiClient } from '../apiClient'
import { db } from '../db'
import type { ErpAdapter, ListQuery, Page } from '../adapter'
import { BranchSchema, CustomerSchema, ProductSchema, SupplierSchema, laravelPage, type Customer, type Product, type SavedView, type Supplier } from '../schemas'
import { createCommands } from '../commands'
import { createSyncEngine } from '../sync'
import { DEFAULT_POLICIES } from '../policies'
import type { OpCtx } from '../core/ops'
import { changed } from '../events'

/**
 * HTTP adapter · Laravel 13 REST (OpenAPI 3.1). Local-first: the same domain core writes to Dexie, the outbox pushes
 * each command to `/sync/push` with an Idempotency-Key, and `/sync/pull?since=` refreshes masters. Device-level state
 * (prefs, saved views, drafts) stays in Dexie.
 */
export function createHttpAdapter(opts: { baseUrl: string; getToken?: () => string | null; getHeaders?: () => Record<string, string>; onUnauthorized?: () => void }): ErpAdapter {
  const api: ApiClient = createApiClient({ baseUrl: opts.baseUrl, getToken: opts.getToken, getHeaders: opts.getHeaders, onUnauthorized: opts.onUnauthorized })
  const toQuery = (q: ListQuery) => ({ q: q.q, page: q.page, per_page: q.perPage, sort: q.sort?.map((s) => `${s.desc ? '-' : ''}${s.id}`).join(','), ...Object.fromEntries(Object.entries(q.filters ?? {}).map(([k, v]) => [`filter[${k}]`, Array.isArray(v) ? v.join(',') : v])) })
  const toPage = <T,>(r: { data: T[]; meta?: { current_page?: number; per_page?: number; total?: number } }, q: ListQuery): Page<T> => ({ data: r.data, total: r.meta?.total ?? r.data.length, page: r.meta?.current_page ?? q.page ?? 1, perPage: r.meta?.per_page ?? q.perPage ?? r.data.length })
  let getCtx: () => OpCtx = () => ({ user: 'System', role: 'owner', branchId: 'main', deviceId: 'web', online: navigator.onLine, policies: DEFAULT_POLICIES })
  const commands = createCommands(() => getCtx())
  const sync = createSyncEngine({ push: async (item) => api.post<{ no?: string }>('/sync/push', { kind: item.kind, payload: item.payload, record_id: item.recordId, entity: item.entity }, { idempotencyKey: item.idempotencyKey }), intervalMs: 20000 })

  async function pull() {
    const since = Number((await db.meta.get('sync:since'))?.value ?? 0)
    try {
      const r = await api.get<{ products?: unknown[]; customers?: unknown[]; suppliers?: unknown[]; branches?: unknown[]; server_time: number }>('/sync/pull', { query: { since } })
      await db.transaction('rw', [db.products, db.customers, db.suppliers, db.branches, db.meta], async () => {
        if (r.products?.length) await db.products.bulkPut(r.products.map((p) => ProductSchema.parse(p)))
        if (r.customers?.length) await db.customers.bulkPut(r.customers.map((c) => CustomerSchema.parse(c)))
        if (r.suppliers?.length) await db.suppliers.bulkPut(r.suppliers.map((s) => SupplierSchema.parse(s)))
        if (r.branches?.length) await db.branches.bulkPut(r.branches.map((b) => BranchSchema.parse(b)))
        await db.meta.put({ key: 'sync:since', value: r.server_time })
      })
      changed('products'); changed('customers')
    } catch { /* offline or not yet available — local data stays authoritative */ }
  }
  return {
    kind: 'http',
    async init() { await pull() },
    setContext: (g) => { getCtx = g },
    commands, sync,
    reseed: pull,
    async health() { const t0 = performance.now(); try { const r = await api.get<{ version?: string }>('/health'); return { ok: true, latencyMs: Math.round(performance.now() - t0), version: r.version ?? 'unknown', kind: 'http', counts: { products: await db.products.count(), customers: await db.customers.count() } } } catch { return { ok: false, latencyMs: Math.round(performance.now() - t0), version: 'unreachable', kind: 'http' } } },
    products: {
      list: async (q) => { try { return toPage(await api.get('/products', { query: toQuery(q), schema: laravelPage(ProductSchema) }), q) } catch { const { applyListQuery } = await import('../adapter'); const { searchProducts } = await import('./previewAdapter'); return applyListQuery((await db.products.toArray()) as unknown as Record<string, unknown>[], q, (rows, text) => searchProducts(rows as unknown as Product[], text) as unknown as Record<string, unknown>[]) as unknown as Page<Product> } },
      all: async () => db.products.toArray(),
      get: async (sku) => (await db.products.get(sku)) ?? null,
      byCode: async (code) => (await db.products.get(code)) ?? (await db.products.where('barcodes').equals(code).first()) ?? null,
      search: async (q, limit = 30) => { const { searchProducts } = await import('./previewAdapter'); return searchProducts(await db.products.toArray(), q, limit) },
      upsert: async (p) => commands.stock.saveProduct(p),
      bulkPatch: async (skus, patch) => commands.stock.bulkPatch(skus, patch),
      facets: async () => { const rows = await db.products.toArray(); const u = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort(); return { categories: u(rows.map((p) => p.category)), brands: u(rows.map((p) => p.brand)), suppliers: u(rows.map((p) => p.supplier)), lineItems: u(rows.map((p) => p.lineItem)) } },
    },
    customers: {
      list: async (q) => { try { return toPage<Customer>(await api.get('/customers', { query: toQuery(q), schema: laravelPage(CustomerSchema) }), q) } catch { const { applyListQuery } = await import('../adapter'); const { searchCustomers } = await import('./previewAdapter'); return applyListQuery((await db.customers.toArray()) as unknown as Record<string, unknown>[], q, (rows, text) => searchCustomers(rows as unknown as Customer[], text) as unknown as Record<string, unknown>[]) as unknown as Page<Customer> } },
      get: async (id) => (await db.customers.get(id)) ?? null,
      search: async (q, limit = 30) => { const { searchCustomers } = await import('./previewAdapter'); return searchCustomers(await db.customers.toArray(), q, limit) },
    },
    suppliers: { list: async (q) => { try { return toPage<Supplier>(await api.get('/suppliers', { query: toQuery(q), schema: laravelPage(SupplierSchema) }), q) } catch { const rows = await db.suppliers.toArray(); return { data: rows, total: rows.length, page: 1, perPage: rows.length } } } },
    branches: { list: async () => db.branches.toArray(), save: async (b) => { await db.branches.put(b); api.put('/branches/' + b.id, b).catch(() => undefined); changed('branches') }, remove: async (id) => { await db.branches.delete(id); api.delete('/branches/' + id).catch(() => undefined); changed('branches') } },
    savedViews: {
      list: (tableId) => db.savedViews.where('tableId').equals(tableId).toArray(),
      async save(v: SavedView) { await db.savedViews.put(v); api.put('/me/saved-views/' + v.id, v).catch(() => undefined); return v },
      async remove(id) { await db.savedViews.delete(id); api.delete('/me/saved-views/' + id).catch(() => undefined) },
    },
    prefs: { async get<T>(key: string, fallback: T) { const r = await db.prefs.get(key); return r === undefined ? fallback : (r.value as T) }, set: (key, value) => db.prefs.put({ key, value }).then(() => undefined) },
    drafts: { get: async (id) => (await db.drafts.get(id)) ?? null, put: (d) => db.drafts.put(d).then(() => undefined), remove: (id) => db.drafts.delete(id), list: () => db.drafts.orderBy('updatedAt').reverse().toArray() },
    async audit(e) {
      const ev = { ...e, ts: e.ts ?? Date.now() }
      await db.audit.add(ev)
      try { await api.post('/audit-events', ev, { idempotencyKey: `${ev.ts}-${ev.action}-${ev.entityId ?? ''}` }) }
      catch { await db.outbox.add({ kind: 'audit', payload: ev, idempotencyKey: `audit:${ev.ts}`, status: 'queued', createdAt: Date.now(), attempts: 0 }) }
    },
  }
}
export { z }
