import { db } from '../db'
import type { Product, ScanLog } from '../schemas'
import { matchUnknownCode, parseQtyPrefix } from '../engines/alternatives'
import { audit, touch, uid, type OpCtx } from './ops'

export interface ResolvedScan { code: string; qty: number; product: Product | null; stock: number; totalStock: number; status: 'in' | 'low' | 'out' | 'unknown' | 'inactive'; suggestions: { product: Product; reason: string; score: number }[] }

/** Resolve a scanned / typed code (with optional `3*` prefix) to a product with stock context and, when unknown, fuzzy suggestions. */
export async function resolveScan(ctx: OpCtx, raw: string, opts: { branchId?: string; suggest?: boolean } = {}): Promise<ResolvedScan> {
  const { qty, code } = ctx.policies.scan.qtyPrefix ? parseQtyPrefix(raw) : { qty: 1, code: raw.trim() }
  const branchId = opts.branchId ?? ctx.branchId
  let product = (await db.products.where('barcodes').equals(code).first()) ?? (await db.products.get(code)) ?? (await db.products.get(code.toUpperCase())) ?? null
  if (!product) product = (await db.products.filter((p) => p.oemRefs.some((o) => o.toLowerCase() === code.toLowerCase())).first()) ?? null
  if (!product) {
    const suggestions = opts.suggest === false || !ctx.policies.scan.matchSuggestions ? [] : matchUnknownCode(code, await db.products.toArray())
    return { code, qty, product: null, stock: 0, totalStock: 0, status: 'unknown', suggestions }
  }
  const stock = product.stock[branchId] ?? 0
  const totalStock = Object.values(product.stock).reduce((a, b) => a + b, 0)
  const low = ctx.policies.inventory.lowStockThreshold
  const status: ResolvedScan['status'] = product.status !== 'ACTIVE' ? 'inactive' : stock <= 0 ? 'out' : stock <= (product.reorderLevel || low) ? 'low' : 'in'
  return { code, qty, product, stock, totalStock, status, suggestions: [] }
}

/** Persist an unidentified code (deduplicated per code per branch) for demand tracking. */
export async function logUnknownScan(ctx: OpCtx, code: string, context: string): Promise<ScanLog> {
  const existing = await db.scanLog.where('code').equals(code).filter((s) => s.branchId === ctx.branchId && s.status === 'open').first()
  const now = Date.now()
  if (existing) { await db.scanLog.update(existing.id, { count: existing.count + 1, lastTs: now }); touch('scanLog', [existing.id]); return { ...existing, count: existing.count + 1, lastTs: now } }
  const row: ScanLog = { id: uid('scan'), code, ts: now, lastTs: now, context, branchId: ctx.branchId, user: ctx.user, count: 1, status: 'open' }
  await db.scanLog.add(row)
  await audit(ctx, 'Unknown code scanned', 'scanLog', row.id, `${code} · ${context}`)
  touch('scanLog', [row.id])
  return row
}
export async function resolveScanLog(ctx: OpCtx, id: string, status: ScanLog['status'], sku?: string, note?: string) {
  await db.scanLog.update(id, { status, sku, note })
  await audit(ctx, `Scan log ${status}`, 'scanLog', id, sku ?? note ?? '')
  touch('scanLog', [id])
}
/** Attach the code as a barcode to an existing product (match action). */
export async function attachCodeToProduct(ctx: OpCtx, code: string, sku: string, logId?: string) {
  const p = await db.products.get(sku); if (!p) throw new Error(`Unknown SKU ${sku}`)
  if (!p.barcodes.includes(code)) await db.products.update(sku, { barcodes: [...p.barcodes, code], updatedAt: Date.now() })
  await audit(ctx, 'Barcode attached from scan', 'product', sku, code)
  if (logId) await resolveScanLog(ctx, logId, 'matched', sku)
  touch('products', [sku])
}
