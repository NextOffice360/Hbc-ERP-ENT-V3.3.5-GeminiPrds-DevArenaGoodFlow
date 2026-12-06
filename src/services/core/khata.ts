import { db } from '../db'
import type { Customer, KhataEntry, PDC, PayMethod } from '../schemas'
import { computeAging } from '../engines/khata'
import { DomainError, assertCan, assertGate, audit, enqueue, notify, openShiftFor, touch, uid, type OpCtx } from './ops'

export async function collectPayment(ctx: OpCtx, input: { customerId: string; amount: number; method: PayMethod; ref?: string; note?: string; chequeNo?: string; bank?: string; chequeDate?: string }): Promise<KhataEntry> {
  assertCan(ctx, 'khata.collect'); await assertGate(ctx, 'khata.collect')
  if (input.amount <= 0) throw new DomainError('Amount must be positive')
  const c = await db.customers.get(input.customerId); if (!c) throw new DomainError('Customer not found')
  const isPdc = input.method === 'cheque' && !!input.chequeDate && new Date(input.chequeDate).getTime() > Date.now()
  const entry: KhataEntry = { id: uid('kh'), customerId: c.id, ts: Date.now(), type: 'payment', amount: -input.amount, ref: input.ref ?? input.chequeNo, method: input.method, note: input.note, user: ctx.user, branchId: ctx.branchId }
  await db.transaction('rw', [db.khata, db.customers, db.pdc, db.cashMovements, db.shifts, db.audit, db.meta, db.outbox], async () => {
    if (isPdc) { const p: PDC = { id: uid('pdc'), customerId: c.id, chequeNo: input.chequeNo ?? '', bank: input.bank ?? '', amount: input.amount, dueDate: input.chequeDate!, status: 'pending', ts: Date.now(), user: ctx.user, note: input.note }; await db.pdc.add(p); await audit(ctx, 'Post-dated cheque received', 'pdc', p.id, `${c.company ?? c.name} · Rs ${input.amount} due ${input.chequeDate}`); await enqueue('pdc.create', p, 'pdc', p.id); return }
    await db.khata.add(entry)
    await db.customers.update(c.id, { khataBalance: c.khataBalance - input.amount, aging: computeAging([...(await db.khata.where('customerId').equals(c.id).toArray())]) })
    if (input.method === 'cash') { const shift = await openShiftFor(ctx.branchId); if (shift) await db.cashMovements.add({ id: uid('cm'), shiftId: shift.id, branchId: ctx.branchId, ts: Date.now(), type: 'recovery', amount: input.amount, category: 'Khata recovery', note: `${c.company ?? c.name}`, user: ctx.user }) }
    await audit(ctx, 'Khata payment', 'customer', c.id, `Rs ${input.amount} via ${input.method}${input.ref ? ' · ' + input.ref : ''}`)
    await enqueue('khata.payment', entry, 'khata', entry.id)
  })
  touch('khata'); touch('customers', [c.id]); touch('pdc'); touch('cashMovements')
  return entry
}

export async function settlePDC(ctx: OpCtx, id: string, outcome: 'cleared' | 'bounced', note?: string): Promise<PDC> {
  assertCan(ctx, 'khata.collect')
  const p = await db.pdc.get(id); if (!p) throw new DomainError('Cheque not found')
  if (p.status === 'cleared' || p.status === 'bounced') throw new DomainError(`Cheque already ${p.status}`)
  const c = await db.customers.get(p.customerId); if (!c) throw new DomainError('Customer not found')
  await db.transaction('rw', [db.pdc, db.khata, db.customers, db.audit, db.meta, db.outbox, db.notifications], async () => {
    if (outcome === 'cleared') { const e: KhataEntry = { id: uid('kh'), customerId: c.id, ts: Date.now(), type: 'payment', amount: -p.amount, ref: p.chequeNo, method: 'cheque', note: `Cheque cleared${note ? ' · ' + note : ''}`, user: ctx.user }; await db.khata.add(e); await db.pdc.update(id, { status: 'cleared', khataEntryId: e.id }); await db.customers.update(c.id, { khataBalance: c.khataBalance - p.amount }) }
    else { await db.pdc.update(id, { status: 'bounced', note }); if (ctx.policies.khata.pdcAutoReopenOnBounce) await db.khata.add({ id: uid('kh'), customerId: c.id, ts: Date.now(), type: 'pdc_bounce', amount: 0, ref: p.chequeNo, note: `Cheque ${p.chequeNo} bounced — balance remains due`, user: ctx.user }); await notify({ type: 'pdc_bounce', severity: 'danger', title: `Cheque bounced: ${c.company ?? c.name}`, detail: `Rs ${p.amount} · ${p.bank} ${p.chequeNo}`, deepLink: { route: 'customers', params: { id: c.id }, drawer: { kind: 'customer360', props: { id: c.id, tab: 'pdc' } } }, forRoles: ['owner', 'manager', 'accountant'] }) }
    await audit(ctx, `Cheque ${outcome}`, 'pdc', id, `${c.company ?? c.name} · Rs ${p.amount}`)
    await enqueue('pdc.settle', { id, outcome, note }, 'pdc', id)
  })
  touch('pdc', [id]); touch('khata'); touch('customers', [c.id])
  return (await db.pdc.get(id))!
}

export async function saveCustomer(ctx: OpCtx, c: Customer, opts: { isNew?: boolean } = {}): Promise<Customer> {
  assertCan(ctx, 'customers.edit')
  if (!c.name.trim()) throw new DomainError('Name is required')
  if (c.phone) { const dup = await db.customers.where('phone').equals(c.phone).filter((x) => x.id !== c.id).first(); if (dup && opts.isNew) throw new DomainError(`Phone already belongs to ${dup.company ?? dup.name} (${dup.id})`, 'duplicate') }
  const existing = await db.customers.get(c.id)
  if (existing && existing.creditLimit !== c.creditLimit && !['owner', 'manager', 'accountant'].includes(ctx.role)) throw new DomainError('Only Owner / Manager / Accountant can change credit limits', 'forbidden')
  const row: Customer = { ...c, updatedAt: Date.now(), createdAt: c.createdAt ?? Date.now() }
  if (row.type === 'mechanic' && !row.referralCode) row.referralCode = ('MECH-' + row.name.replace(/[^A-Za-z]/g, '').slice(0, 4) + row.id.slice(-3)).toUpperCase()
  await db.transaction('rw', [db.customers, db.khata, db.audit, db.meta, db.outbox], async () => {
    await db.customers.put(row)
    if (opts.isNew && row.khataBalance > 0) await db.khata.add({ id: uid('kh'), customerId: row.id, ts: Date.now(), type: 'opening', amount: row.khataBalance, note: 'Opening balance', user: ctx.user })
    await audit(ctx, opts.isNew ? 'Customer created' : 'Customer updated', 'customer', row.id, row.company ?? row.name)
    await enqueue('customer.upsert', row, 'customer', row.id)
  })
  touch('customers', [row.id])
  return row
}
export async function mergeCustomers(ctx: OpCtx, keepId: string, mergeId: string): Promise<void> {
  assertCan(ctx, 'customers.edit')
  const keep = await db.customers.get(keepId), gone = await db.customers.get(mergeId)
  if (!keep || !gone) throw new DomainError('Customer not found')
  await db.transaction('rw', [db.customers, db.khata, db.sales, db.orders, db.demands, db.pdc, db.audit, db.meta, db.outbox], async () => {
    await db.khata.where('customerId').equals(mergeId).modify({ customerId: keepId })
    await db.sales.where('customerId').equals(mergeId).modify({ customerId: keepId })
    await db.orders.where('customerId').equals(mergeId).modify({ customerId: keepId })
    await db.demands.where('customerId').equals(mergeId).modify({ customerId: keepId })
    await db.pdc.where('customerId').equals(mergeId).modify({ customerId: keepId })
    await db.customers.update(keepId, { khataBalance: keep.khataBalance + gone.khataBalance, loyaltyPoints: keep.loyaltyPoints + gone.loyaltyPoints, lastSold: { ...gone.lastSold, ...keep.lastSold }, vehicles: [...new Set([...keep.vehicles, ...gone.vehicles])] })
    await db.customers.delete(mergeId)
    await audit(ctx, 'Customers merged', 'customer', keepId, `${mergeId} → ${keepId}`)
    await enqueue('customer.merge', { keepId, mergeId }, 'customer', keepId)
  })
  touch('customers'); touch('khata'); touch('sales')
}
export async function customerStatement(customerId: string, from?: number, to?: number) {
  const entries = (await db.khata.where('customerId').equals(customerId).toArray()).sort((a, b) => a.ts - b.ts)
  let running = 0
  const rows = entries.map((e) => { running += e.amount; return { ...e, running } })
  const inRange = rows.filter((r) => (!from || r.ts >= from) && (!to || r.ts <= to))
  const opening = from ? rows.filter((r) => r.ts < from).reduce((a, r) => a + r.amount, 0) : 0
  return { rows: inRange, opening, closing: running, aging: computeAging(entries) }
}
