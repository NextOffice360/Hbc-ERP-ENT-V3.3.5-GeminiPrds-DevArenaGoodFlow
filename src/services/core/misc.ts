import { db, ENTITY_TABLES } from '../db'
import type { Backup, Device, GiftCard, ImportBatch, KbArticle, Message, OcrJob, PrintJob, Promotion, Thread, User } from '../schemas'
import { DomainError, assertCan, audit, enqueue, notify, touch, uid, type OpCtx } from './ops'
import { GLOSSARY } from '@/i18n/translate'

/* ───────── Notifications ───────── */
export async function markRead(ids: string[], read = true) { await db.notifications.where('id').anyOf(ids).modify({ read }); touch('notifications', ids) }
export async function markAllRead() { await db.notifications.filter((n) => !n.read).modify({ read: true }); touch('notifications') }
export async function clearNotifications(olderThanMs = 30 * 86400000) { const cutoff = Date.now() - olderThanMs; await db.notifications.where('ts').below(cutoff).delete(); touch('notifications') }

/* ───────── Messenger (record-linked threads) ───────── */
export async function openThread(ctx: OpCtx, input: { subject: string; recordRef?: string; recordEntity?: string; queue?: Thread['queue']; participants?: string[]; firstMessage?: string; kind?: Message['kind'] }): Promise<Thread> {
  assertCan(ctx, 'messenger.use')
  const existing = input.recordRef ? await db.threads.where('recordRef').equals(input.recordRef).first() : undefined
  if (existing) { if (input.firstMessage) await postMessage(ctx, existing.id, input.firstMessage, input.kind); return (await db.threads.get(existing.id))! }
  const t: Thread = { id: uid('thr'), subject: input.subject, recordRef: input.recordRef, recordEntity: input.recordEntity, participants: [...new Set([ctx.user, ...(input.participants ?? [])])], queue: input.queue ?? 'internal', slaMinutes: 30, status: 'open', messages: input.firstMessage ? [{ id: uid('msg'), ts: Date.now(), from: ctx.user, kind: input.kind ?? 'internal', text: input.firstMessage, attachments: [] }] : [], createdAt: Date.now(), updatedAt: Date.now() }
  await db.threads.add(t); await audit(ctx, 'Thread opened', 'thread', t.id, t.subject); touch('threads', [t.id]); return t
}
export async function postMessage(ctx: OpCtx, threadId: string, text: string, kind: Message['kind'] = 'internal', attachments: string[] = []): Promise<Message> {
  const t = await db.threads.get(threadId); if (!t) throw new DomainError('Thread not found')
  if (kind === 'external') assertCan(ctx, 'messenger.external')
  const m: Message = { id: uid('msg'), ts: Date.now(), from: ctx.user, kind, text, attachments }
  await db.threads.update(threadId, { messages: [...t.messages, m], updatedAt: Date.now(), firstResponseAt: t.firstResponseAt ?? (t.messages.length && t.messages[0]!.from !== ctx.user ? Date.now() : undefined), status: t.status === 'closed' ? 'open' : t.status })
  await enqueue('message.post', { threadId, message: m }, 'thread', threadId)
  touch('threads', [threadId])
  return m
}
export async function setThreadStatus(ctx: OpCtx, id: string, status: Thread['status']) { await db.threads.update(id, { status, updatedAt: Date.now() }); await audit(ctx, `Thread ${status}`, 'thread', id); touch('threads', [id]) }

/* ───────── Print jobs (every print is logged; reprints counted) ───────── */
export async function logPrint(ctx: OpCtx, job: Omit<PrintJob, 'id' | 'ts' | 'user' | 'reprint' | 'status'> & { reprint?: number; status?: PrintJob['status'] }): Promise<PrintJob> { const row: PrintJob = { id: uid('prn'), ts: Date.now(), user: ctx.user, reprint: 0, status: 'printed', ...job }; await db.printJobs.add(row); touch('printJobs', [row.id]); return row }

/* ───────── Promotions, gift cards, loyalty ───────── */
export async function savePromotion(ctx: OpCtx, p: Promotion) { assertCan(ctx, 'pricing.edit'); await db.promotions.put(p); await audit(ctx, 'Promotion saved', 'promotion', p.id, p.name); await enqueue('promotion.upsert', p, 'promotion', p.id); touch('promotions', [p.id]) }
export async function deletePromotion(ctx: OpCtx, id: string) { assertCan(ctx, 'pricing.edit'); await db.promotions.delete(id); await audit(ctx, 'Promotion deleted', 'promotion', id); touch('promotions', [id]) }
export async function issueGiftCard(ctx: OpCtx, input: { amount: number; issuedTo?: string; expiresAt?: number; code?: string }): Promise<GiftCard> {
  assertCan(ctx, 'pos.sell')
  if (input.amount <= 0) throw new DomainError('Amount must be positive')
  const code = (input.code ?? `GC-${Math.random().toString(36).slice(2, 6)}-${Math.random().toString(36).slice(2, 6)}`).toUpperCase()
  if (await db.giftCards.get(code)) throw new DomainError('Code already exists')
  const g: GiftCard = { code, initial: input.amount, balance: input.amount, status: 'active', issuedTo: input.issuedTo, issuedAt: Date.now(), expiresAt: input.expiresAt, issuedBy: ctx.user }
  await db.giftCards.add(g); await audit(ctx, 'Gift card issued', 'giftCard', code, `Rs ${input.amount}`); await enqueue('giftcard.issue', g, 'giftCard', code); touch('giftCards', [code]); return g
}
export async function adjustLoyalty(ctx: OpCtx, customerId: string, points: number, reason: string) { assertCan(ctx, 'customers.edit'); const c = await db.customers.get(customerId); if (!c) throw new DomainError('Customer not found'); await db.transaction('rw', [db.customers, db.loyaltyTxns, db.audit, db.meta, db.outbox], async () => { await db.customers.update(customerId, { loyaltyPoints: c.loyaltyPoints + points }); await db.loyaltyTxns.add({ id: uid('lt'), customerId, ts: Date.now(), points, reason }); await audit(ctx, 'Loyalty adjusted', 'customer', customerId, `${points > 0 ? '+' : ''}${points} · ${reason}`) }); touch('customers', [customerId]); touch('loyaltyTxns') }
export async function releaseCommissions(ctx: OpCtx): Promise<number> { const due = await db.commissions.where('status').equals('held').filter((c) => c.holdUntil <= Date.now()).toArray(); for (const c of due) { const sale = await db.sales.get(c.saleId); if (sale && sale.status !== 'completed') { await db.commissions.update(c.id, { status: 'clawed_back' }); continue } await db.commissions.update(c.id, { status: 'released' }) } if (due.length) { await audit(ctx, 'Commissions released', 'commission', undefined, `${due.length} entries`); touch('commissions') } return due.length }
export async function payCommission(ctx: OpCtx, mechanicId: string): Promise<number> { assertCan(ctx, 'cash.payout'); const rel = await db.commissions.where('mechanicId').equals(mechanicId).filter((c) => c.status === 'released').toArray(); const total = rel.reduce((a, c) => a + c.amount, 0); if (!total) throw new DomainError('Nothing released to pay'); await db.transaction('rw', [db.commissions, db.customers, db.audit, db.meta, db.outbox], async () => { for (const c of rel) await db.commissions.update(c.id, { status: 'paid' }); const m = await db.customers.get(mechanicId); if (m) await db.customers.update(mechanicId, { pendingCommission: Math.max(0, (m.pendingCommission ?? 0) - total) }); await audit(ctx, 'Commission paid', 'customer', mechanicId, `Rs ${total}`); await enqueue('commission.pay', { mechanicId, total }, 'commission', mechanicId) }); touch('commissions'); touch('customers', [mechanicId]); return total }

/* ───────── Knowledge base & OCR review ───────── */
export async function saveKb(ctx: OpCtx, a: KbArticle) { await db.kb.put(a); await audit(ctx, 'KB article saved', 'kb', a.id, a.question.slice(0, 60)); touch('kb', [a.id]) }
export async function reviewKb(ctx: OpCtx, id: string, status: KbArticle['status']) { await db.kb.update(id, { status }); await audit(ctx, `KB ${status}`, 'kb', id); touch('kb', [id]) }
/** KB grooming (RAW-16 §11): merge duplicate questions (best status, summed hits, union tags), drop rejections older than 30 days, tag untagged articles from the glossary. */
export async function groomKb(ctx: OpCtx): Promise<{ merged: number; dropped: number; tagged: number }> {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF ]/g, '').replace(/\s+/g, ' ').trim()
  const groups = new Map<string, KbArticle[]>(); for (const a of await db.kb.toArray()) { const k = norm(a.question); if (!k) continue; groups.set(k, [...(groups.get(k) ?? []), a]) }
  let merged = 0, dropped = 0, tagged = 0
  const rank = (a: KbArticle) => (a.status === 'approved' ? 2 : a.status === 'pending' ? 1 : 0) * 100000 + a.hits
  for (const xs of groups.values()) { if (xs.length < 2) continue; const keep = [...xs].sort((a, b) => rank(b) - rank(a))[0]!; await db.kb.put({ ...keep, hits: xs.reduce((s, a) => s + a.hits, 0), tags: [...new Set(xs.flatMap((a) => a.tags))] }); for (const a of xs) if (a.id !== keep.id) { await db.kb.delete(a.id); merged++ } }
  const cutoff = Date.now() - 30 * 86400000
  for (const a of await db.kb.toArray()) { if (a.status === 'rejected' && a.ts < cutoff) { await db.kb.delete(a.id); dropped++; continue } if (!a.tags.length) { const tags = [...new Set(a.question.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3 && GLOSSARY[w]))].slice(0, 4); if (tags.length) { await db.kb.update(a.id, { tags }); tagged++ } } }
  await audit(ctx, 'KB groomed', 'kb', undefined, `${merged} merged · ${dropped} dropped · ${tagged} tagged`); touch('kb')
  return { merged, dropped, tagged }
}
export async function createOcrJob(ctx: OpCtx, job: Omit<OcrJob, 'id' | 'ts' | 'status'>): Promise<OcrJob> { const auto = ctx.policies.ai.ocr?.autoAcceptAbove ?? 0; const allHigh = auto > 0 && job.fields.length > 0 && job.fields.every((f) => f.confidence * 100 >= auto); const row: OcrJob = { id: uid('ocr'), ts: Date.now(), status: allHigh ? 'accepted' : 'review', ...job }; await db.ocrJobs.add(row); await audit(ctx, allHigh ? 'OCR job auto-accepted' : 'OCR job created', 'ocr', row.id, `${row.fileName}${allHigh ? ` · all fields ≥ ${auto} %` : ''}`); touch('ocrJobs', [row.id]); return row }
export async function resolveOcrJob(ctx: OpCtx, id: string, status: 'accepted' | 'rejected', linked?: OcrJob['linked']) { await db.ocrJobs.update(id, { status, linked }); await audit(ctx, `OCR ${status}`, 'ocr', id); touch('ocrJobs', [id]) }

/* ───────── Users & devices ───────── */
export async function saveUser(ctx: OpCtx, u: User) { assertCan(ctx, 'users.manage'); if (!u.name.trim()) throw new DomainError('Name required'); if (u.pin && !/^\d{4,6}$/.test(u.pin)) throw new DomainError('PIN must be 4–6 digits'); await db.users.put(u); await audit(ctx, 'User saved', 'user', u.id, `${u.name} · ${u.role}`); await enqueue('user.upsert', { ...u, pin: undefined }, 'user', u.id); touch('users', [u.id]) }
export async function removeUser(ctx: OpCtx, id: string) { assertCan(ctx, 'users.manage'); const u = await db.users.get(id); if (u?.role === 'owner') throw new DomainError('The Owner account cannot be removed'); await db.users.delete(id); await audit(ctx, 'User removed', 'user', id); touch('users', [id]) }
export async function registerDevice(d: Device) { await db.devices.put(d); touch('devices', [d.id]) }
export async function approveDevice(ctx: OpCtx, id: string, approved: boolean) { assertCan(ctx, 'devices.approve'); await db.devices.update(id, { approved, locked: !approved }); await audit(ctx, approved ? 'Device approved' : 'Device blocked', 'device', id); touch('devices', [id]) }

/* ───────── Import batches with rollback, backups ───────── */
export async function recordImport(ctx: OpCtx, b: Omit<ImportBatch, 'id' | 'ts' | 'user' | 'rolledBack'>): Promise<ImportBatch> { const row: ImportBatch = { id: uid('imp'), ts: Date.now(), user: ctx.user, rolledBack: false, ...b }; await db.importBatches.add(row); await audit(ctx, 'Import completed', 'import', row.id, `${b.entity} · ${b.created} new · ${b.updated} updated · ${b.skipped} skipped`); touch('importBatches', [row.id]); return row }
export async function rollbackImport(ctx: OpCtx, id: string): Promise<void> {
  assertCan(ctx, 'import.run')
  const b = await db.importBatches.get(id); if (!b || b.rolledBack) throw new DomainError('Batch not found or already rolled back')
  await db.transaction('rw', [db.products, db.customers, db.suppliers, db.importBatches, db.audit, db.meta, db.outbox], async () => {
    if (b.entity === 'products') { await db.products.bulkDelete(b.createdIds); await db.products.bulkPut(b.snapshot as never[]) }
    if (b.entity === 'customers') { await db.customers.bulkDelete(b.createdIds); await db.customers.bulkPut(b.snapshot as never[]) }
    if (b.entity === 'suppliers') { await db.suppliers.bulkDelete(b.createdIds); await db.suppliers.bulkPut(b.snapshot as never[]) }
    await db.importBatches.update(id, { rolledBack: true })
    await audit(ctx, 'Import rolled back', 'import', id, `${b.entity} · ${b.createdIds.length} removed · ${b.snapshot.length} restored`)
    await enqueue('import.rollback', { id }, 'import', id)
  })
  touch(b.entity); touch('importBatches', [id])
}
export async function exportBackup(ctx: OpCtx): Promise<{ blob: Blob; record: Backup }> {
  assertCan(ctx, 'power.access')
  const dump: Record<string, unknown[]> = {}
  for (const t of ENTITY_TABLES) dump[t] = await (db as unknown as Record<string, { toArray(): Promise<unknown[]> }>)[t]!.toArray()
  const json = JSON.stringify({ version: 2, exportedAt: Date.now(), tables: dump })
  const blob = new Blob([json], { type: 'application/json' })
  let hash = 0; for (let i = 0; i < json.length; i += 97) hash = (hash * 31 + json.charCodeAt(i)) >>> 0
  const record: Backup = { id: uid('bk'), ts: Date.now(), target: 'local', sizeBytes: blob.size, encrypted: false, verified: true, user: ctx.user, checksum: hash.toString(16) }
  await db.backups.add(record); await audit(ctx, 'Backup exported', 'backup', record.id, `${(blob.size / 1024).toFixed(0)} KB`); touch('backups', [record.id])
  return { blob, record }
}
export async function restoreBackup(ctx: OpCtx, file: File): Promise<number> {
  assertCan(ctx, 'power.access')
  const parsed = JSON.parse(await file.text()) as { version: number; tables: Record<string, unknown[]> }
  if (!parsed.tables) throw new DomainError('Not a Haseeb Autos backup file')
  let n = 0
  await db.transaction('rw', ENTITY_TABLES.map((t) => (db as unknown as Record<string, unknown>)[t] as never), async () => { for (const [t, rows] of Object.entries(parsed.tables)) { const table = (db as unknown as Record<string, { clear(): Promise<void>; bulkPut(r: unknown[]): Promise<unknown> }>)[t]; if (!table) continue; await table.clear(); await table.bulkPut(rows); n += rows.length } })
  await audit(ctx, 'Backup restored', 'backup', undefined, `${n} rows from ${file.name}`)
  for (const t of ENTITY_TABLES) touch(t)
  return n
}
export async function wipeDemoData(ctx: OpCtx): Promise<void> {
  assertCan(ctx, 'power.access')
  await db.transaction('rw', [db.sales, db.movements, db.shifts, db.orders, db.demands, db.purchaseOrders, db.grns, db.approvals, db.customers, db.suppliers, db.products, db.khata, db.notifications, db.cashMovements, db.fulfilment, db.audit, db.meta], async () => {
    for (const t of [db.sales, db.shifts, db.orders, db.demands, db.purchaseOrders, db.grns, db.customers, db.suppliers] as const) await (t as unknown as { filter(f: (r: { demo?: boolean }) => boolean): { delete(): Promise<number> } }).filter((r) => !!r.demo).delete()
    await db.products.filter((p) => p.demo).delete()
    await db.products.toCollection().modify((p) => { if (p.stockSource === 'demo') { p.stock = Object.fromEntries(Object.keys(p.stock).map((k) => [k, 0])); p.stockSource = 'csv' } })
    await db.movements.clear(); await db.khata.clear(); await db.cashMovements.clear(); await db.fulfilment.clear(); await db.notifications.clear()
    await db.approvals.clear()
    await audit(ctx, 'Demo data wiped', 'system', undefined, 'Real CSV masters kept; demo stock zeroed')
  })
  for (const t of ENTITY_TABLES) touch(t)
  await notify({ type: 'system', severity: 'info', title: 'Demo data removed', detail: 'Only the Owner\'s real catalogue remains. Start with a stock take to set opening stock.' })
}
