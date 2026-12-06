import { db } from '@/services/db'
import type { OpCtx } from '@/services/core/ops'
import { fmtPKR } from '@/lib/format'
import { searchProducts, searchCustomers } from '@/services/adapters/previewAdapter'
import { reorderProposal } from '@/services/core/purchasing'

export interface Answer { text: string; action?: { label: string; route?: string; params?: Record<string, string>; drawer?: { kind: string; props: Record<string, string> } }; learn?: boolean }

/** Local intent router (Roman Urdu + English) over Dexie. No cloud call unless the Owner enables escalation in Power Panel → AI. */
export async function answerQuestion(q: string, ctx: OpCtx): Promise<Answer> {
  const s = q.toLowerCase()
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0)
  if (/(today|aaj|sale|bikri|revenue)/.test(s) && !/(low|stock|khata)/.test(s)) {
    const sales = (await db.sales.where('ts').above(dayStart.getTime()).toArray()).filter((x) => x.type === 'sale' && x.status === 'completed')
    const total = sales.reduce((a, x) => a + x.total, 0); const cash = sales.reduce((a, x) => a + x.payments.filter((p) => p.method === 'cash').reduce((y, p) => y + p.amount, 0), 0)
    return { text: `Aaj ki sale: ${fmtPKR(total)} in ${sales.length} bills · cash ${fmtPKR(cash)} · khata ${fmtPKR(sales.reduce((a, x) => a + x.payments.filter((p) => p.method === 'khata').reduce((y, p) => y + p.amount, 0), 0))}.`, action: { label: 'Open today\'s sales', route: 'sales', params: { range: 'today' } } }
  }
  if (/(reorder|order karna|kya mangwana|purchase)/.test(s)) { const g = await reorderProposal(ctx); const n = g.reduce((a, x) => a + x.lines.length, 0); return { text: n ? `${n} items need reordering across ${g.length} suppliers (${g.slice(0, 3).map((x) => `${x.supplier}: ${x.lines.length}`).join(', ')}). Total ≈ ${fmtPKR(g.reduce((a, x) => a + x.total, 0))}.` : 'Nothing is below reorder level right now.', action: { label: 'Open reorder proposals', route: 'purchasing', params: { tab: 'reorder' } } } }
  if (/(low stock|kam stock|out of stock|khatam)/.test(s)) { const prods = await db.products.toArray(); const low = prods.filter((p) => p.status === 'ACTIVE' && Object.values(p.stock).reduce((a, b) => a + b, 0) <= p.reorderLevel); return { text: `${low.length} active items are at or below reorder level. Top: ${low.slice(0, 5).map((p) => p.name.split(' ').slice(0, 3).join(' ')).join(' · ')}.`, action: { label: 'Show low stock', route: 'products', params: { filter: 'low' } } } }
  if (/(dead|nahi bik|unsold|slow)/.test(s)) return { text: 'Dead stock = items with stock but no sale in 90 days. The Dead Stock agent lists them with tied-up value.', action: { label: 'Show dead stock', route: 'products', params: { filter: 'dead' } } }
  if (/(khata|udhaar|balance|receivable)/.test(s)) {
    const custs = await db.customers.toArray(); const name = s.replace(/.*(khata|udhaar|balance)\s*(of|ka|ki)?\s*/, '').trim()
    const hit = name.length > 2 ? searchCustomers(custs, name, 1)[0] : undefined
    if (hit) return { text: `${hit.company ?? hit.name}: khata ${fmtPKR(hit.khataBalance)} (limit ${fmtPKR(hit.creditLimit)}) · 90+ days ${fmtPKR(hit.aging.b90)} · advance ${fmtPKR(hit.advanceBalance)}.`, action: { label: 'Open customer 360°', drawer: { kind: 'customer360', props: { id: hit.id } } } }
    const total = custs.reduce((a, c) => a + Math.max(0, c.khataBalance), 0); const over = custs.filter((c) => c.creditLimit > 0 && c.khataBalance > c.creditLimit)
    return { text: `Total receivable ${fmtPKR(total)} from ${custs.filter((c) => c.khataBalance > 0).length} customers · ${over.length} over limit · ${fmtPKR(custs.reduce((a, c) => a + c.aging.b90, 0))} older than 90 days.`, action: { label: 'Open khata list', route: 'customers', params: { filter: 'khata' } } }
  }
  if (/(order|dispatch|pending)/.test(s)) { const os = await db.orders.toArray(); const by = (st: string) => os.filter((o) => o.stage === st).length; return { text: `Orders: ${by('new')} new · ${by('allocated') + by('warehouse')} in warehouse · ${by('packed')} packed · ${by('dispatched')} on the road · ${by('rma')} RMA.`, action: { label: 'Open Order Hub', route: 'orders' } } }
  if (/(shift|cash|drawer|open|close)/.test(s)) { const sh = await db.shifts.where('branchId').equals(ctx.branchId).filter((x) => x.status === 'open').first(); return { text: sh ? `Shop is open since ${new Date(sh.openedAt).toLocaleTimeString()} by ${sh.openedBy} with float ${fmtPKR(sh.openingFloat)}.` : 'Shop is closed. Sales, returns, collections and dispatch are blocked until a shift opens.', action: { label: 'Open shift desk', route: 'shift' } } }
  if (/(approval|manzoori|pending approvals)/.test(s)) { const n = await db.approvals.where('status').equals('pending').count(); return { text: `${n} approvals are waiting.`, action: { label: 'Open approvals', route: 'approvals' } } }
  const prods = await db.products.toArray(); const hits = searchProducts(prods, q, 3)
  if (hits.length && q.length > 2) { const p = hits[0]!; const total = Object.values(p.stock).reduce((a, b) => a + b, 0); return { text: `${p.name}: retail ${fmtPKR(p.retail)} · wholesale ${fmtPKR(p.wholesale)} · ${total} in stock (${Object.entries(p.stock).map(([b, v]) => `${b} ${v}`).join(', ')}) · rack ${p.rack || '—'}${hits.length > 1 ? ` · also: ${hits.slice(1).map((h) => h.name.split(' ').slice(0, 3).join(' ')).join(', ')}` : ''}.`, action: { label: 'Open Item 360°', drawer: { kind: 'item360', props: { sku: p.sku } } }, learn: false } }
  const kb = await db.kb.where('status').equals('approved').toArray(); const art = kb.find((k) => s.includes(k.question.toLowerCase().split(' ')[0] ?? '§') || k.tags.some((t) => s.includes(t)))
  if (art) { await db.kb.update(art.id, { hits: art.hits + 1 }); return { text: art.answer } }
  return { text: 'Mujhe samajh nahi aaya. Try: "aaj ki sale", "low stock", "khata <customer>", "reorder", "orders", "shift", or a product name / SKU / barcode.', learn: true }
}
