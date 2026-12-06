import { db } from '../db'
import { emit } from '../events'
import type { CashMovement, Shift } from '../schemas'
import { DomainError, assertCan, audit, enqueue, notify, openShiftFor, touch, uid, type OpCtx } from './ops'
import { requestApproval } from './approvals'

export interface OpenShiftInput { openingFloat: number; denominations?: Record<string, number>; tillId?: string; note?: string }
export async function openShift(ctx: OpCtx, input: OpenShiftInput): Promise<Shift> {
  assertCan(ctx, 'shift.open')
  const existing = await openShiftFor(ctx.branchId)
  if (existing && !ctx.policies.shift.multiTill) throw new DomainError(`A shift is already open on this branch (opened by ${existing.openedBy})`, 'shift_open')
  if (ctx.policies.shift.requireDenominations && (!input.denominations || Object.keys(input.denominations).length === 0) && input.openingFloat > 0) throw new DomainError('Enter the opening float by denomination', 'denominations')
  const shift: Shift = { id: uid('sh'), branchId: ctx.branchId, tillId: input.tillId ?? 'main', openedAt: Date.now(), openedBy: ctx.user, openingFloat: input.openingFloat, denominations: input.denominations, status: 'open', totalsByMethod: {}, expenses: 0, salesCount: 0, note: input.note, demo: false }
  await db.transaction('rw', [db.shifts, db.audit, db.meta, db.outbox], async () => {
    await db.shifts.add(shift)
    await audit(ctx, 'Shop opened', 'shift', shift.id, `Float Rs ${input.openingFloat}`)
    await enqueue('shift.open', shift, 'shift', shift.id)
  })
  emit({ type: 'gate', branchId: ctx.branchId, open: true }); touch('shifts', [shift.id])
  return shift
}

export interface ShiftSummary { shift: Shift; expectedCash: number; byMethod: Record<string, number>; salesCount: number; returnsTotal: number; expenses: number; drops: number; floatAdds: number; recoveries: number; codHandovers: number; grossSales: number; voids: number; discounts: number; khataSales: number }
export async function shiftSummary(shiftId: string): Promise<ShiftSummary> {
  const shift = await db.shifts.get(shiftId)
  if (!shift) throw new DomainError('Shift not found')
  const sales = await db.sales.where('shiftId').equals(shiftId).toArray()
  const cash = await db.cashMovements.where('shiftId').equals(shiftId).toArray()
  const byMethod: Record<string, number> = {}
  let returnsTotal = 0, grossSales = 0, voids = 0, discounts = 0, khataSales = 0, salesCount = 0
  for (const s of sales) {
    if (s.status === 'void') { voids++; continue }
    if (s.type === 'quotation') continue
    if (s.type === 'return') { returnsTotal += s.total; for (const p of s.payments) byMethod[p.method] = (byMethod[p.method] ?? 0) - p.amount; continue }
    salesCount++; grossSales += s.total; discounts += s.discount + s.promoDiscount
    for (const p of s.payments) { byMethod[p.method] = (byMethod[p.method] ?? 0) + p.amount; if (p.method === 'khata') khataSales += p.amount }
  }
  const sum = (t: CashMovement['type']) => cash.filter((c) => c.type === t).reduce((a, c) => a + c.amount, 0)
  const expenses = sum('expense') + sum('advance'), drops = sum('drop'), floatAdds = sum('float_add'), recoveries = sum('recovery'), codHandovers = sum('cod_handover')
  const expectedCash = shift.openingFloat + (byMethod.cash ?? 0) - expenses - drops + floatAdds + recoveries + codHandovers
  return { shift, expectedCash: Math.round(expectedCash), byMethod, salesCount, returnsTotal, expenses, drops, floatAdds, recoveries, codHandovers, grossSales, voids, discounts, khataSales }
}

export interface CloseShiftInput { countedCash: number; denominations?: Record<string, number>; note?: string }
export async function closeShift(ctx: OpCtx, shiftId: string, input: CloseShiftInput): Promise<Shift> {
  assertCan(ctx, 'shift.close')
  const sum = await shiftSummary(shiftId)
  if (sum.shift.status !== 'open') throw new DomainError('Shift is already closed')
  const variance = Math.round(input.countedCash - sum.expectedCash)
  const needsApproval = Math.abs(variance) > ctx.policies.shift.varianceTolerance
  const patch: Partial<Shift> = { status: 'closed', closedAt: Date.now(), closedBy: ctx.user, expectedCash: sum.expectedCash, countedCash: input.countedCash, variance, totalsByMethod: sum.byMethod, expenses: sum.expenses, salesCount: sum.salesCount, note: input.note, approvedBy: needsApproval ? null : ctx.user }
  await db.transaction('rw', [db.shifts, db.audit, db.meta, db.outbox, db.approvals, db.notifications], async () => {
    await db.shifts.update(shiftId, patch)
    if (needsApproval) { const ap = await requestApproval(ctx, { type: 'shift_variance', title: `Cash variance Rs ${variance} on shift ${shiftId}`, amount: Math.abs(variance), record: { entity: 'shift', id: shiftId }, payload: { variance, expected: sum.expectedCash, counted: input.countedCash } }); await db.shifts.update(shiftId, { approvalId: ap.id }) }
    await audit(ctx, 'Shop closed', 'shift', shiftId, `Expected Rs ${sum.expectedCash} · counted Rs ${input.countedCash} · variance Rs ${variance}`)
    await enqueue('shift.close', { id: shiftId, ...patch }, 'shift', shiftId)
  })
  emit({ type: 'gate', branchId: ctx.branchId, open: false }); touch('shifts', [shiftId])
  return (await db.shifts.get(shiftId))!
}

export async function addCashMovement(ctx: OpCtx, input: Omit<CashMovement, 'id' | 'ts' | 'user' | 'shiftId' | 'branchId'>): Promise<CashMovement> {
  assertCan(ctx, 'cash.payout')
  const shift = await openShiftFor(ctx.branchId)
  if (!shift) throw new DomainError('Open the shop before recording cash movements', 'gate_closed')
  if (input.amount <= 0) throw new DomainError('Amount must be positive')
  const row: CashMovement = { id: uid('cm'), ts: Date.now(), user: ctx.user, shiftId: shift.id, branchId: ctx.branchId, ...input }
  await db.transaction('rw', [db.cashMovements, db.audit, db.meta, db.outbox], async () => { await db.cashMovements.add(row); await audit(ctx, `Cash ${input.type}`, 'cash', row.id, `Rs ${input.amount} · ${input.category || input.note}`); await enqueue('cash.movement', row, 'cash', row.id) })
  touch('cashMovements', [row.id])
  if (input.type === 'expense' && input.amount >= 5000) await notify({ type: 'cash', severity: 'info', title: `Expense Rs ${input.amount} recorded`, detail: `${input.category} · by ${ctx.user}`, deepLink: { route: 'shift' }, forRoles: ['owner', 'manager', 'accountant'] })
  return row
}
