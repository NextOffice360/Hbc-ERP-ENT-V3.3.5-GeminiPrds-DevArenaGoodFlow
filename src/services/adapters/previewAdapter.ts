import { db } from '../db'
import { applyListQuery, type ErpAdapter, type ListQuery, type Page } from '../adapter'
import { BranchSchema, CustomerSchema, ProductSchema, SupplierSchema, type Branch, type Customer, type Product, type SavedView, type Supplier } from '../schemas'
import { rankSearch } from '@/lib/search'
import { sleep } from '@/lib/format'
import { createCommands } from '../commands'
import { createSyncEngine } from '../sync'
import { DEFAULT_POLICIES, mergePolicies, type Policies } from '../policies'
import type { OpCtx } from '../core/ops'
import { seedOperations } from '../demo/seedOps'
import { ensureMasters } from '../core/masters'
import { changed, on } from '../events'

/* eslint-disable @typescript-eslint/no-explicit-any */
interface SeedJson { version: string; branches: unknown[]; suppliers: unknown[]; products: unknown[]; customers: unknown[]; importReport?: { orphanBarcodeCodes?: string[] } & Record<string, unknown>; [k: string]: unknown }
const SEED_SCHEMA = 2

const productHay = (p: Product) => [p.sku, p.name, p.brand, p.category, p.subCategory, p.lineItem, p.model, p.group, p.madeIn, p.supplier, ...p.barcodes, ...p.fitment, ...p.oemRefs].join(' | ')
export const searchProducts = (rows: Product[], text: string, limit = 5000) => rankSearch(rows, text, { haystack: productHay, codes: (p) => [p.sku, ...p.barcodes, ...p.oemRefs], name: (p) => p.name, limit, boost: (p) => (Object.values(p.stock).some((v) => v > 0) ? 2 : 0) }).map((h) => h.item)
const customerHay = (c: Customer) => [c.id, c.name, c.company ?? '', c.phone, c.city, c.vehicle ?? '', ...c.vehicles, c.referralCode ?? ''].join(' | ')
export const searchCustomers = (rows: Customer[], text: string, limit = 5000) => rankSearch(rows, text, { haystack: customerHay, codes: (c) => [c.id, c.phone, c.referralCode ?? ''], name: (c) => c.company ?? c.name, limit }).map((h) => h.item)

/** Products derived from the Owner's data-interpretation policy (MSP colour-variant orphans → draft rows, etc.). */
function materialiseVariants(seed: SeedJson, policy: Policies['dataInterpretation'], base: Product[]): Product[] {
  const orphans = seed.importReport?.orphanBarcodeCodes ?? []
  if (policy.mspVariantHandling === 'ignore' || !orphans.length) return []
  const parent = base.find((p) => p.sku.startsWith('MSP0001-'))
  return orphans.filter((code) => !base.some((p) => p.sku === code)).map((code) => ProductSchema.parse({ ...(parent ?? {}), sku: code, name: `${(parent?.name ?? 'MSP spray colour').replace(/\s*-\s*#?\d+$/, '')} · variant ${code.split('-')[1]}`, barcodes: [code], status: policy.mspVariantHandling === 'active' ? 'ACTIVE' : 'DRAFT', variantOf: parent?.sku, flags: ['msp_variant', 'zero_price'], stock: { main: 0, wh: 0, b2: 0 }, retail: 0, wholesale: 0, cost: 0, legacyWholesale: 0, demo: false, updatedAt: Date.now() }))
}

/**
 * Preview adapter · Dexie is the system of record, seeded once from /seed.json (built from the owner's POS exports)
 * plus deterministic demo ledgers. Simulated latency keeps loading / optimistic states honest during design review.
 */
export function createPreviewAdapter(opts: { seedUrl?: string; latencyMs?: number } = {}): ErpAdapter {
  const seedUrl = opts.seedUrl ?? '/seed.json'
  const latency = opts.latencyMs ?? Number(import.meta.env.VITE_PREVIEW_LATENCY ?? 90)
  let cache: Product[] | null = null
  let custCache: Customer[] | null = null
  let version = ''
  let getCtx: () => OpCtx = () => ({ user: 'System', role: 'owner', branchId: 'main', deviceId: 'preview', online: true, policies: DEFAULT_POLICIES })
  const lag = () => (latency > 0 ? sleep(latency * (0.6 + Math.random() * 0.8)) : Promise.resolve())
  const products = async () => (cache ??= await db.products.toArray())
  const customers = async () => (custCache ??= await db.customers.toArray())
  const invalidate = () => { cache = null; custCache = null }
  on('changed', invalidate)

  async function loadSeed(): Promise<SeedJson> {
    if (__HBC_DEMO__) { const m = await import('../../../public/seed.json'); return m.default as unknown as SeedJson } // static demo: the seed travels inside the bundle (fetch is blocked on file://)
    const res = await fetch(seedUrl, { cache: 'no-cache' }); if (!res.ok) throw new Error(`Seed not found at ${seedUrl}`); return (await res.json()) as SeedJson
  }
  async function seedAll(force = false) {
    const meta = await db.meta.get('seedVersion')
    const schema = Number((await db.meta.get('seedSchema'))?.value ?? 0)
    const count = await db.products.count()
    if (!force && meta && count > 0 && schema === SEED_SCHEMA) { version = String(meta.value); if ((await db.masters.count()) === 0) await ensureMasters(await db.products.toArray()); return }
    const seed = await loadSeed()
    const policies = mergePolicies((await db.policies.get('policies'))?.value)
    const now = Date.now()
    const base = seed.products.map((p: any) => ProductSchema.parse({ ...p, legacyWholesale: p.wholesale, stock: { main: 0, wh: 0, b2: 0, ...(p.stock ?? {}) }, updatedAt: now, status: p.flags?.includes('zero_price') && policies.dataInterpretation.zeroPriceHandling === 'inactive' ? 'INACTIVE' : p.flags?.includes('zero_price') && policies.dataInterpretation.zeroPriceHandling === 'draft' ? 'DRAFT' : p.status }))
    const prods = [...base, ...materialiseVariants(seed, policies.dataInterpretation, base)]
    const custs = seed.customers.map((c: any) => CustomerSchema.parse({ ...c, createdAt: now + (c.createdOffset ?? 0), registered: !!c.atl }))
    const sups = seed.suppliers.map((s: any) => SupplierSchema.parse(s))
    const brs = seed.branches.map((b: any, i: number) => BranchSchema.parse({ ...b, isDefault: b.id === 'main', sortOrder: i, invoicePrefix: b.id === 'b2' ? 'WS' : 'INV' }))
    await db.transaction('rw', [db.products, db.customers, db.suppliers, db.branches, db.meta], async () => {
      await db.products.clear(); await db.customers.clear(); await db.suppliers.clear(); await db.branches.clear()
      await db.products.bulkPut(prods); await db.customers.bulkPut(custs); await db.suppliers.bulkPut(sups); await db.branches.bulkPut(brs)
      await db.meta.put({ key: 'seedVersion', value: seed.version }); await db.meta.put({ key: 'seedSchema', value: SEED_SCHEMA }); await db.meta.put({ key: 'seededAt', value: now }); await db.meta.put({ key: 'importReport', value: seed.importReport ?? null })
    })
    await seedOperations(seed, prods, custs, policies, now)
    await db.masters.clear(); await ensureMasters(prods)
    version = seed.version
    invalidate()
  }

  const commands = createCommands(() => getCtx())
  const sync = createSyncEngine({ push: async () => undefined, simulateLatencyMs: 120, intervalMs: 12000 })

  return {
    kind: 'preview',
    init: () => seedAll(false),
    setContext: (g) => { getCtx = g },
    commands, sync,
    async reseed() { await seedAll(true); changed('products'); changed('sales'); changed('orders'); changed('customers') },
    async health() { const t0 = performance.now(); await lag(); return { ok: true, latencyMs: Math.round(performance.now() - t0), version: version || String((await db.meta.get('seedVersion'))?.value ?? ''), kind: 'preview', seeded: (await db.products.count()) > 0, counts: { products: await db.products.count(), customers: await db.customers.count(), suppliers: await db.suppliers.count(), sales: await db.sales.count(), orders: await db.orders.count() } } },
    products: {
      async list(q: ListQuery) { await lag(); return applyListQuery((await products()) as unknown as Record<string, unknown>[], q, (rows, text) => searchProducts(rows as unknown as Product[], text) as unknown as Record<string, unknown>[]) as unknown as Page<Product> },
      async all() { await lag(); return products() },
      async get(sku) { return (await db.products.get(sku)) ?? null },
      async byCode(code) {
        const c = code.trim(); if (!c) return null
        return (await db.products.get(c)) ?? (await db.products.get(c.toUpperCase())) ?? (await db.products.where('barcodes').equals(c).first()) ?? (await db.products.filter((p) => p.oemRefs.includes(c)).first()) ?? null
      },
      async search(q, limit = 30) { await lag(); return searchProducts(await products(), q, limit) },
      async upsert(p) { const saved = await commands.stock.saveProduct(ProductSchema.parse(p)); invalidate(); return saved },
      async bulkPatch(skus, patch) { const n = await commands.stock.bulkPatch(skus, patch); invalidate(); return n },
      async facets() { const rows = await products(); const u = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort(); return { categories: u(rows.map((p) => p.category)), brands: u(rows.map((p) => p.brand)), suppliers: u(rows.map((p) => p.supplier)), lineItems: u(rows.map((p) => p.lineItem)) } },
    },
    customers: {
      async list(q) { await lag(); return applyListQuery((await customers()) as unknown as Record<string, unknown>[], q, (rows, text) => searchCustomers(rows as unknown as Customer[], text) as unknown as Record<string, unknown>[]) as unknown as Page<Customer> },
      async get(id) { return (await db.customers.get(id)) ?? null },
      async search(q, limit = 30) { await lag(); return searchCustomers(await customers(), q, limit) },
    },
    suppliers: { async list(q) { await lag(); const rows = await db.suppliers.toArray(); return applyListQuery(rows as unknown as Record<string, unknown>[], q, (r, text) => r.filter((s) => `${s.name} ${s.city}`.toLowerCase().includes(text.toLowerCase()))) as unknown as Page<Supplier> } },
    branches: { list: async () => (await db.branches.toArray()).sort((a, b) => a.sortOrder - b.sortOrder) as Branch[], save: async (b) => { await db.branches.put(BranchSchema.parse(b)); changed('branches') }, remove: async (id) => { await db.branches.delete(id); changed('branches') } },
    savedViews: {
      list: (tableId) => db.savedViews.where('tableId').equals(tableId).toArray(),
      async save(v: SavedView) { if (v.isDefault) { const others = await db.savedViews.where('tableId').equals(v.tableId).toArray(); await db.savedViews.bulkPut(others.map((o) => ({ ...o, isDefault: false }))) } await db.savedViews.put(v); return v },
      remove: (id) => db.savedViews.delete(id),
    },
    prefs: { async get<T>(key: string, fallback: T) { const r = await db.prefs.get(key); return r === undefined ? fallback : (r.value as T) }, set: (key, value) => db.prefs.put({ key, value }).then(() => undefined) },
    drafts: { get: async (id) => (await db.drafts.get(id)) ?? null, put: (d) => db.drafts.put(d).then(() => undefined), remove: (id) => db.drafts.delete(id), list: () => db.drafts.orderBy('updatedAt').reverse().toArray() },
    async audit(e) { await db.audit.add({ ...e, ts: e.ts ?? Date.now() }) },
  }
}
