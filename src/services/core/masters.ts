import { db } from '../db'
import type { MasterItem, Product } from '../schemas'
import { CATALOG, CATALOG_VERSION, MASTER_META, slug, type MasterListId } from '../masters/catalog'
import { assertCan, audit, DomainError, type OpCtx } from './ops'
import { touch } from './ops'

export const masterId = (list: string, code: string) => `${list}:${code}`

/** Seed the predefined lists once and pull catalogue values (lines, categories, brands, countries) out of the product file so nothing already in use is missing. */
export async function ensureMasters(products?: Product[]): Promise<{ seeded: number; imported: number }> {
  const now = Date.now()
  let seeded = 0, imported = 0
  const count = await db.masters.count()
  const catalogVersion = await db.meta.get('mastersCatalog')
  if (count > 0 && Number(catalogVersion?.value ?? 0) < CATALOG_VERSION) {
    // Catalogue grew in a release: add new seed rows without touching Owner edits
    const have = new Set((await db.masters.toArray()).map((m) => m.id))
    const adds = CATALOG.filter((c) => !have.has(masterId(c.list, c.code))).map((c) => ({ id: masterId(c.list, c.code), list: c.list, code: c.code, label: c.label, labelUr: c.labelUr, parent: c.parent, meta: c.meta ?? {}, active: true, sortOrder: c.sortOrder, usage: 0, system: true, updatedAt: now }))
    if (adds.length) { await db.masters.bulkPut(adds); seeded = adds.length }
    await db.meta.put({ key: 'mastersCatalog', value: CATALOG_VERSION })
  }
  if (count === 0) {
    await db.masters.bulkPut(CATALOG.map((c) => ({ id: masterId(c.list, c.code), list: c.list, code: c.code, label: c.label, labelUr: c.labelUr, parent: c.parent, meta: c.meta ?? {}, active: true, sortOrder: c.sortOrder, usage: 0, system: true, updatedAt: now })))
    seeded = CATALOG.length
    await db.meta.put({ key: 'mastersCatalog', value: CATALOG_VERSION })
  }
  if (products?.length) {
    const existing = new Set((await db.masters.toArray()).map((m) => `${m.list}:${m.label.toLowerCase()}`))
    const adds: MasterItem[] = []
    const push = (list: MasterListId, label: string, parent?: string) => { const l = label.trim(); if (!l || existing.has(`${list}:${l.toLowerCase()}`)) return; existing.add(`${list}:${l.toLowerCase()}`); adds.push({ id: masterId(list, slug(l)), list, code: slug(l), label: l, parent, meta: { source: 'products' }, active: true, sortOrder: 500, usage: 0, system: false, updatedAt: now }) }
    for (const p of products) { push('line', p.lineItem); push('category', p.category); if (p.subCategory) push('subCategory', p.subCategory, slug(p.category)); push('brand', p.brand); push('country', p.madeIn); if (p.unit) push('unit', p.unit) }
    if (adds.length) { await db.masters.bulkPut(adds); imported = adds.length }
  }
  if (seeded || imported) touch('masters')
  return { seeded, imported }
}

export async function saveMaster(ctx: OpCtx, input: { list: MasterListId; label: string; code?: string; labelUr?: string; parent?: string; meta?: Record<string, unknown>; active?: boolean; sortOrder?: number }): Promise<MasterItem> {
  if (!MASTER_META[input.list]) throw new DomainError(`Unknown list ${input.list}`)
  const label = input.label.trim()
  if (!label) throw new DomainError('Label is required')
  const code = input.code ?? slug(label)
  const id = masterId(input.list, code)
  const prev = await db.masters.get(id)
  const dup = await db.masters.where('list').equals(input.list).filter((m) => m.id !== id && m.label.toLowerCase() === label.toLowerCase()).first()
  if (dup) throw new DomainError(`"${label}" already exists in ${MASTER_META[input.list].label}`)
  const row: MasterItem = { id, list: input.list, code, label, labelUr: input.labelUr ?? prev?.labelUr, parent: input.parent ?? prev?.parent, meta: { ...(prev?.meta ?? {}), ...(input.meta ?? {}) }, active: input.active ?? prev?.active ?? true, sortOrder: input.sortOrder ?? prev?.sortOrder ?? 500, usage: prev?.usage ?? 0, system: prev?.system ?? false, updatedAt: Date.now() }
  await db.masters.put(row)
  await audit(ctx, prev ? 'Master item updated' : 'Master item added', 'master', id, `${MASTER_META[input.list].label}: ${label}`)
  touch('masters', [id])
  return row
}
/** Quick inline add from any MasterSelect (needs any edit permission; audited). */
export async function addMasterInline(ctx: OpCtx, list: MasterListId, label: string, parent?: string): Promise<MasterItem> {
  if (!(ctx.policies.features['inlineMasterAdd'] !== false)) throw new DomainError('Inline add is disabled by the Owner')
  const allowed = ['products.edit', 'customers.edit', 'suppliers.edit', 'orders.manage', 'stock.adjust', 'power.access'].some((p) => { try { assertCan(ctx, p as never); return true } catch { return false } })
  if (!allowed) throw new DomainError('You need an edit permission to add list values')
  return saveMaster(ctx, { list, label, parent })
}
export async function setMasterActive(ctx: OpCtx, id: string, active: boolean) { assertCan(ctx, 'power.access'); await db.masters.update(id, { active, updatedAt: Date.now() }); await audit(ctx, active ? 'Master item enabled' : 'Master item disabled', 'master', id); touch('masters', [id]) }
export async function deleteMaster(ctx: OpCtx, id: string) { assertCan(ctx, 'power.access'); const m = await db.masters.get(id); if (!m) return; if (m.usage > 0) throw new DomainError(`"${m.label}" is used ${m.usage}× — merge it into another value instead`); await db.masters.delete(id); await audit(ctx, 'Master item deleted', 'master', id, m.label); touch('masters', [id]) }
/** Merge `fromId` into `intoId`: rewrites the label everywhere it is stored (products / customers / suppliers / orders) and removes the source. */
export async function mergeMaster(ctx: OpCtx, fromId: string, intoId: string): Promise<number> {
  assertCan(ctx, 'power.access')
  const from = await db.masters.get(fromId); const into = await db.masters.get(intoId)
  if (!from || !into || from.list !== into.list) throw new DomainError('Pick two values from the same list')
  let n = 0
  const fieldsOf: Partial<Record<MasterListId, { table: 'products' | 'customers' | 'suppliers' | 'orders'; field: string }[]>> = {
    city: [{ table: 'customers', field: 'city' }, { table: 'suppliers', field: 'city' }, { table: 'orders', field: 'city' }], line: [{ table: 'products', field: 'lineItem' }], category: [{ table: 'products', field: 'category' }], subCategory: [{ table: 'products', field: 'subCategory' }], brand: [{ table: 'products', field: 'brand' }], country: [{ table: 'products', field: 'madeIn' }], unit: [{ table: 'products', field: 'unit' }], paymentTerms: [{ table: 'suppliers', field: 'terms' }], courier: [{ table: 'orders', field: 'courier' }],
  }
  await db.transaction('rw', [db.products, db.customers, db.suppliers, db.orders, db.masters], async () => {
    for (const f of fieldsOf[from.list as MasterListId] ?? []) { const table = db[f.table] as unknown as { filter: (fn: (r: Record<string, unknown>) => boolean) => { modify: (p: Record<string, unknown>) => Promise<number> } }; n += await table.filter((r) => String(r[f.field] ?? '').toLowerCase() === from.label.toLowerCase()).modify({ [f.field]: into.label }) }
    await db.masters.update(intoId, { usage: into.usage + from.usage, updatedAt: Date.now() })
    await db.masters.delete(fromId)
  })
  await audit(ctx, 'Master values merged', 'master', intoId, `${from.label} → ${into.label} (${n} records)`)
  touch('masters'); touch('products'); touch('customers'); touch('suppliers'); touch('orders')
  return n
}
export async function bumpMasterUsage(list: string, labelOrCode: string) { const v = labelOrCode.toLowerCase(); const m = await db.masters.where('list').equals(list).filter((x) => x.label.toLowerCase() === v || x.code === v).first(); if (m) await db.masters.update(m.id, { usage: (m.usage ?? 0) + 1 }) }
/** Bulk paste: one label per line (optionally "label | parent"). Returns added count. */
export async function importMasters(ctx: OpCtx, list: MasterListId, text: string): Promise<number> {
  assertCan(ctx, 'power.access')
  let n = 0
  for (const raw of text.split(/\r?\n/)) { const [label, parent] = raw.split('|').map((s) => s.trim()); if (!label) continue; try { await saveMaster(ctx, { list, label, parent: parent ? slug(parent) : undefined }); n++ } catch { /* duplicates skipped */ } }
  return n
}
