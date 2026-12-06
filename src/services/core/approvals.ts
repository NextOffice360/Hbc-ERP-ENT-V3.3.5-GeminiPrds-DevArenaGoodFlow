import { db } from '../db'
import type { Approval } from '../schemas'
import { DomainError, assertCan, audit, enqueue, notify, touch, uid, type OpCtx } from './ops'

export interface ApprovalRequest { type: string; title: string; amount?: number; record?: { entity: string; id: string }; payload?: unknown }

/** Create a pending approval (inside or outside a transaction) and notify approver roles. */
export async function requestApproval(ctx: OpCtx, r: ApprovalRequest): Promise<Approval> {
  const rule = ctx.policies.approvals.rules.find((x) => x.type === r.type)
  const row: Approval = { id: uid('apr'), type: r.type, title: r.title, by: ctx.user, amount: r.amount ?? 0, ts: Date.now(), status: 'pending', record: r.record, payload: r.payload }
  await db.approvals.add(row)
  await notify({ type: 'approval', severity: 'warning', title: `Approval needed: ${r.title}`, detail: `Requested by ${ctx.user}`, deepLink: { route: 'approvals', params: { id: row.id } }, forRoles: rule?.approverRoles ?? ['owner', 'manager'], recordId: row.id })
  touch('approvals', [row.id])
  return row
}
/** Does this action need an approval under the Owner's matrix? */
export function needsApproval(ctx: OpCtx, type: string, amount: number): boolean {
  const rule = ctx.policies.approvals.rules.find((x) => x.type === type)
  if (!rule || !rule.enabled) return false
  return amount >= rule.minAmount
}

export async function resolveApproval(ctx: OpCtx, id: string, decision: 'approved' | 'rejected', note?: string): Promise<Approval> {
  assertCan(ctx, 'approvals.resolve')
  const ap = await db.approvals.get(id)
  if (!ap) throw new DomainError('Approval not found')
  if (ap.status !== 'pending') throw new DomainError(`Already ${ap.status}`)
  const rule = ctx.policies.approvals.rules.find((x) => x.type === ap.type)
  if (rule && !rule.approverRoles.includes(ctx.role)) throw new DomainError(`Only ${rule.approverRoles.join(' / ')} can decide "${rule.label}"`, 'forbidden')
  const patch: Partial<Approval> = { status: decision, resolvedBy: ctx.user, resolvedAt: Date.now(), note }
  await db.transaction('rw', [db.approvals, db.shifts, db.priceChanges, db.products, db.purchaseOrders, db.audit, db.meta, db.outbox, db.notifications, db.customers], async () => {
    await db.approvals.update(id, patch)
    // side-effects per type
    if (ap.record) {
      if (ap.type === 'shift_variance' && ap.record.entity === 'shift') await db.shifts.update(ap.record.id, { approvedBy: decision === 'approved' ? ctx.user : null, note: note ?? undefined })
      if (ap.type === 'price_change' && ap.record.entity === 'priceChange') {
        const pc = await db.priceChanges.get(ap.record.id)
        if (pc) { await db.priceChanges.update(pc.id, { status: decision === 'approved' ? 'approved' : 'rejected' }); if (decision === 'approved' && pc.effectiveFrom <= Date.now()) { await db.products.update(pc.sku, { [pc.field]: pc.to, updatedAt: Date.now() } as never); await db.priceChanges.update(pc.id, { status: 'applied' }) } }
      }
      if (ap.type === 'po_draft' && ap.record.entity === 'purchaseOrder') await db.purchaseOrders.update(ap.record.id, { status: decision === 'approved' ? 'sent' : 'draft' })
      if (ap.type === 'khata_limit' && ap.record.entity === 'customer' && decision === 'approved') { const pl = ap.payload as { newLimit?: number } | undefined; if (pl?.newLimit) await db.customers.update(ap.record.id, { creditLimit: pl.newLimit }) }
    }
    await audit(ctx, `Approval ${decision}`, 'approval', id, ap.title)
    await enqueue('approval.resolve', { id, ...patch }, 'approval', id)
  })
  await notify({ type: 'approval_result', severity: decision === 'approved' ? 'success' : 'warning', title: `${decision === 'approved' ? 'Approved' : 'Rejected'}: ${ap.title}`, detail: `${ctx.user}${note ? ' · ' + note : ''}`, deepLink: { route: 'approvals', params: { id } } })
  touch('approvals', [id])
  return (await db.approvals.get(id))!
}
