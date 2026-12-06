import Dexie from 'dexie'
import { db } from '../db'
import { changed, emit } from '../events'
import { fnv1a, idempotencyKey, uid } from '../ids'
import type { Policies } from '../policies'
import type { AuditEvent, Movement, Notification, Product, Role, Shift } from '../schemas'
import { can, type Permission } from '../permissions'

/** Everything a domain command needs to know about the caller. Built by ErpContext from session + policies + connectivity. */
export interface OpCtx { user: string; role: Role; branchId: string; deviceId: string; online: boolean; policies: Policies; branchShort?: string }

export class DomainError extends Error { constructor(message: string, public code: string = 'domain') { super(message); this.name = 'DomainError' } }
export class GateClosedError extends DomainError {
  constructor(action: string, branchName = 'Central', resolution?: string) {
    const res = resolution || 'An authorized manager or cashier must open the shift/session for this branch (Shop Open/Close or Dashboard) before processing operational transactions.'
    super(`Shop is closed — operational session blocked: Cannot execute "${action}". The shop/branch "${branchName}" is currently CLOSED without an active authorized operational session/shift. Resolution: ${res}`, 'gate_closed')
  }
}
export class PermissionError extends DomainError { constructor(p: string) { super(`Your role is not allowed to ${p.replace('.', ' → ')}`, 'forbidden') } }

export function assertCan(ctx: OpCtx, p: Permission) { if (!can(ctx.role, p)) throw new PermissionError(p) }

/** Strict Shop Open/Close gate: actions listed in policy.shift.blockedWhenClosed need an open shift on the branch. */
export async function assertGate(ctx: OpCtx, action: string): Promise<Shift | null> {
  const open = await openShiftFor(ctx.branchId)
  if (!open && ctx.policies.shift.blockedWhenClosed.includes(action)) {
    const branchName = ctx.branchShort || (ctx.branchId === 'wh' ? 'Central Warehouse' : ctx.branchId)
    throw new GateClosedError(action, branchName)
  }
  return open
}
export const openShiftFor = (branchId: string) => db.shifts.where('branchId').equals(branchId).filter((s) => s.status === 'open').first().then((s) => s ?? null)

/** Append-only audit with a hash chain (FNV-1a locally; the server re-hashes with SHA-256). */
export async function audit(
  ctx: OpCtx,
  action: string,
  entity: string,
  entityId?: string,
  detail?: string,
  extra: {
    result?: 'success' | 'failed' | 'blocked' | 'reversed'
    shiftId?: string
    module?: string
    reason?: string
    previousValue?: unknown
    updatedValue?: unknown
    authorizedBy?: string
  } = {}
): Promise<void> {
  const prev = ((await db.meta.get('audit:lastHash'))?.value as string | undefined) ?? '0'
  let activeShift = extra.shiftId
  if (!activeShift && !Dexie.currentTransaction) {
    try {
      activeShift = (await openShiftFor(ctx.branchId))?.id
    } catch {
      // ignore
    }
  }
  const ev: AuditEvent = {
    ts: Date.now(),
    action,
    entity,
    entityId,
    detail,
    user: ctx.user,
    role: ctx.role,
    branchId: ctx.branchId,
    deviceId: ctx.deviceId,
    prevHash: prev,
    result: extra.result ?? 'success',
    shiftId: activeShift,
    module: extra.module ?? entity,
    reason: extra.reason,
    previousValue: extra.previousValue,
    updatedValue: extra.updatedValue,
    authorizedBy: extra.authorizedBy,
  }
  ev.hash = ctx.policies.security.auditHashChain ? fnv1a(prev + JSON.stringify({ ...ev, hash: undefined })) : undefined
  await db.audit.add(ev)
  if (ev.hash) await db.meta.put({ key: 'audit:lastHash', value: ev.hash })
}

/** Queue a write for the server (http adapter pushes; preview adapter simulates). Idempotent per kind+record. */
export async function enqueue(kind: string, payload: unknown, entity: string, recordId: string): Promise<void> {
  await db.outbox.add({ kind, payload, idempotencyKey: idempotencyKey(kind, recordId), status: 'queued', createdAt: Date.now(), attempts: 0, entity, recordId })
  emit({ type: 'sync', state: 'queued', pending: await db.outbox.where('status').equals('queued').count() })
}

export async function notify(n: Omit<Notification, 'id' | 'ts' | 'read'> & { id?: string }): Promise<Notification> {
  const row: Notification = { ...n, id: n.id ?? uid('ntf'), ts: Date.now(), read: false, severity: n.severity ?? 'info' }
  await db.notifications.put(row)
  emit({ type: 'notification', id: row.id, title: row.title, severity: row.severity })
  return row
}

/** Document numbering: final number from the local sequence when online (stands in for the server sequence); TMP-… when offline. */
export async function nextNo(prefix: string, branchShort: string, online: boolean): Promise<{ no: string; tmpNo?: string }> {
  if (!online) { const tmp = `TMP-${prefix}-${branchShort}-${Date.now().toString(36).toUpperCase().slice(-5)}`; return { no: tmp, tmpNo: tmp } }
  return { no: await finalNo(prefix) }
}
/** Consume the next number in a sequence (server-assigned in production; local sequence in preview / on sync). */
export async function finalNo(prefix: string): Promise<string> {
  const key = `seq:${prefix}`
  const cur = Number(((await db.meta.get(key))?.value as number | undefined) ?? 0) + 1
  await db.meta.put({ key, value: cur })
  return `${prefix}-${String(cur).padStart(5, '0')}`
}

/** Weighted-average / fixed / FIFO(approximated as weighted on receipt) cost update when stock arrives. */
export function nextAvgCost(p: Pick<Product, 'cost' | 'avgCost' | 'stock'>, qtyIn: number, unitCost: number, method: Policies['inventory']['costingMethod']): number {
  if (method === 'fixed') return p.avgCost ?? p.cost
  const onHand = Math.max(0, Object.values(p.stock).reduce((a, b) => a + b, 0))
  const cur = p.avgCost ?? p.cost
  if (onHand + qtyIn <= 0) return unitCost
  return Math.round(((onHand * cur + qtyIn * unitCost) / (onHand + qtyIn)) * 100) / 100
}

/** Apply a stock movement atomically: product.stock[branch] ± qty, movement row, low-stock notification. Caller is inside a transaction. */
export async function applyMovement(ctx: OpCtx, m: Omit<Movement, 'id' | 'ts' | 'before' | 'after' | 'user'> & { ts?: number; user?: string }): Promise<Movement> {
  const p = await db.products.get(m.sku)
  if (!p) throw new DomainError(`Unknown SKU ${m.sku}`)
  const before = p.stock[m.branchId] ?? 0
  const after = before + m.qty
  if (after < 0 && !ctx.policies.inventory.allowNegativeStock) throw new DomainError(`Not enough stock for ${p.name} at ${m.branchId} (have ${before}, need ${-m.qty})`, 'stock')
  const stock = { ...p.stock, [m.branchId]: after }
  await db.products.update(m.sku, { stock, updatedAt: Date.now() })
  const row: Movement = { id: uid('mv'), ts: m.ts ?? Date.now(), user: m.user ?? ctx.user, before, after, ...m }
  await db.movements.add(row)
  const total = Object.values(stock).reduce((a, b) => a + b, 0)
  if (m.qty < 0 && total <= (p.reorderLevel || ctx.policies.inventory.lowStockThreshold) && before + 0 > total) {
    await notify({ type: total <= 0 ? 'stockout' : 'low_stock', severity: total <= 0 ? 'danger' : 'warning', title: total <= 0 ? `Out of stock: ${p.name}` : `Low stock: ${p.name}`, detail: `${total} left across branches · reorder level ${p.reorderLevel}`, deepLink: { route: 'products', params: { sku: p.sku }, drawer: { kind: 'item360', props: { sku: p.sku } } }, recordId: p.sku, forRoles: ['owner', 'manager', 'warehouse'] })
  }
  return row
}

export const touch = (entity: string, ids?: string[]) => changed(entity, ids)
export { uid }
