import { db } from '../db'
import type { AgentRun, Suggestion } from '../schemas'
import { marginPct } from '@/lib/format'
import { audit, notify, touch, uid, type OpCtx } from './ops'
import { reorderProposal } from './purchasing'
import { emit } from '../events'
import { groomKb } from './misc'

/** Owner-tunable thresholds per agent (Power Panel → AI → Agents); defaults are the previously hard-coded values. */
export const AGENT_THRESHOLDS: Record<string, { label: string; unit: string; def: number; min: number; max: number }> = {
  stockoutWatch: { label: 'Sold within', unit: 'days', def: 14, min: 1, max: 90 },
  deadStock: { label: 'No sale for', unit: 'days', def: 90, min: 30, max: 365 },
  cashVariance: { label: 'Shifts with variance', unit: 'shifts', def: 3, min: 1, max: 20 },
  slaBreach: { label: 'Order stuck for', unit: 'hours', def: 48, min: 1, max: 240 },
  fraudPattern: { label: 'Voids in 30 days', unit: 'voids', def: 3, min: 1, max: 50 },
  priceAnomaly: { label: 'Competitor cheaper by', unit: '%', def: 10, min: 1, max: 90 },
}
export const thresholdOf = (ctx: OpCtx, id: string): number => ctx.policies.ai.agents[id]?.threshold ?? AGENT_THRESHOLDS[id]?.def ?? 0

/**
 * Rule-based AI agents (explainable, local-first; cloud escalation is a policy switch). Each agent returns suggestions
 * with a plain-English explanation and an executable action. Runs are logged; findings are de-duplicated per record.
 */
export interface AgentDef { id: string; name: string; description: string; run: (ctx: OpCtx) => Promise<Omit<Suggestion, 'id' | 'ts' | 'agentId' | 'status'>[]> }

export const AGENTS: AgentDef[] = [
  { id: 'reorder', name: 'Reorder Agent', description: 'Watches velocity and reorder levels; drafts supplier-grouped purchase orders.', run: async (ctx) => (await reorderProposal(ctx)).slice(0, 6).map((g) => ({ severity: 'warning' as const, title: `Reorder ${g.lines.length} items from ${g.supplier}`, detail: `Rs ${Math.round(g.total).toLocaleString()} · ${g.lines.slice(0, 3).map((l) => l.name.split(' ').slice(0, 3).join(' ')).join(', ')}${g.lines.length > 3 ? '…' : ''}`, explanation: `Items at or below reorder level, or with less than ${ctx.policies.inventory.reorderDays} days of cover at the last-30-day sales rate. Quantities rounded to pack size and minimum order.`, action: { kind: 'po.draft', label: 'Draft PO', payload: { supplierId: g.supplierId, supplier: g.supplier, lines: g.lines } }, recordId: `reorder:${g.supplier}` })) },
  { id: 'priceAnomaly', name: 'Price Anomaly Agent', description: 'Finds margins below floor, wholesale above retail, cost above wholesale and competitor undercuts.', run: async (ctx) => { const out: Omit<Suggestion, 'id' | 'ts' | 'agentId' | 'status'>[] = []; const floor = ctx.policies.pricing.marginFloorPct; for (const p of await db.products.toArray()) { if (p.status !== 'ACTIVE') continue; const m = marginPct(p.retail, p.avgCost ?? p.cost); if (p.retail > 0 && m < floor) out.push({ severity: 'danger', title: `Margin ${m.toFixed(1)} % on ${p.name}`, detail: `Retail Rs ${p.retail} · cost Rs ${p.avgCost ?? p.cost}`, explanation: `Below the Owner's margin floor of ${floor} %.`, action: { kind: 'product.open', label: 'Review price', payload: { sku: p.sku } }, recordId: `margin:${p.sku}` }); if (p.competitorPrice && p.competitorPrice < p.retail * (1 - thresholdOf(ctx, 'priceAnomaly') / 100)) out.push({ severity: 'info', title: `Competitor Rs ${p.competitorPrice} vs ours Rs ${p.retail}: ${p.name}`, detail: `${(((p.retail - p.competitorPrice) / p.retail) * 100).toFixed(0)} % cheaper elsewhere`, explanation: `Competitor price captured on the product record is more than ${thresholdOf(ctx, 'priceAnomaly')} % below our retail.`, action: { kind: 'product.open', label: 'Open item', payload: { sku: p.sku } }, recordId: `comp:${p.sku}` }) } return out.slice(0, 40) } },
  { id: 'khataRisk', name: 'Khata Risk Agent', description: 'Flags customers near limit, over 60-day balances and bounced cheques.', run: async (ctx) => { const out: Omit<Suggestion, 'id' | 'ts' | 'agentId' | 'status'>[] = []; for (const c of await db.customers.toArray()) { if (c.khataBalance <= 0) continue; const over = c.aging.b61 + c.aging.b90; if (over > 0) out.push({ severity: over > 50000 ? 'danger' : 'warning', title: `${c.company ?? c.name}: Rs ${over.toLocaleString()} over 60 days`, detail: `Total khata Rs ${c.khataBalance.toLocaleString()} · limit Rs ${c.creditLimit.toLocaleString()}`, explanation: 'Aging buckets 61–90 and 90+ carry unpaid invoices. Suggest a reminder and a collection visit.', action: { kind: 'customer.remind', label: 'Send reminder', payload: { id: c.id } }, recordId: `aging:${c.id}` }); else if (c.creditLimit > 0 && c.khataBalance >= c.creditLimit * (ctx.policies.khata.limitAlertPct / 100)) out.push({ severity: 'warning', title: `${c.company ?? c.name} at ${Math.round((c.khataBalance / c.creditLimit) * 100)} % of credit limit`, detail: `Rs ${c.khataBalance.toLocaleString()} of Rs ${c.creditLimit.toLocaleString()}`, explanation: `Alert threshold is ${ctx.policies.khata.limitAlertPct} % of the credit limit.`, action: { kind: 'customer.open', label: 'Open khata', payload: { id: c.id } }, recordId: `limit:${c.id}` }) } return out } },
  { id: 'stockoutWatch', name: 'Stock-out Watch', description: 'Items with open demand or recent sales that are now at zero.', run: async (ctx) => { const days = thresholdOf(ctx, 'stockoutWatch'); const prods = await db.products.toArray(); const since = Date.now() - days * 86400000; const recent = new Set((await db.movements.where('ts').above(since).filter((m) => m.type === 'sale').toArray()).map((m) => m.sku)); return prods.filter((p) => p.status === 'ACTIVE' && Object.values(p.stock).every((v) => v <= 0) && recent.has(p.sku)).slice(0, 25).map((p) => ({ severity: 'danger' as const, title: `Sold recently, now out: ${p.name}`, detail: `Incoming ${p.incoming} · alternates ${p.alternates.length}`, explanation: `Sold within the last ${days} days and no stock at any branch.`, action: { kind: 'product.open', label: 'Open item', payload: { sku: p.sku } }, recordId: `out:${p.sku}` })) } },
  { id: 'duplicateSku', name: 'Duplicate SKU Agent', description: 'Near-identical product names that may be duplicates.', run: async () => { const prods = await db.products.toArray(); const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, ''); const seen = new Map<string, string>(); const out: Omit<Suggestion, 'id' | 'ts' | 'agentId' | 'status'>[] = []; for (const p of prods) { const k = norm(p.name); if (!k) continue; const other = seen.get(k); if (other && other !== p.sku) out.push({ severity: 'info', title: `Possible duplicate: ${p.sku} ≈ ${other}`, detail: p.name, explanation: 'Names match after removing punctuation and case.', action: { kind: 'product.open', label: 'Compare', payload: { sku: p.sku, other } }, recordId: `dup:${[p.sku, other].sort().join('|')}` }); else seen.set(k, p.sku) } return out.slice(0, 20) } },
  { id: 'deadStock', name: 'Dead Stock Agent', description: 'Stock with no sales in 90 days; proposes clearance.', run: async (ctx) => { const days = thresholdOf(ctx, 'deadStock'); const since = Date.now() - days * 86400000; const sold = new Set((await db.movements.where('ts').above(since).filter((m) => m.type === 'sale').toArray()).map((m) => m.sku)); const dead = (await db.products.toArray()).filter((p) => p.status === 'ACTIVE' && !sold.has(p.sku) && Object.values(p.stock).some((v) => v > 0)); const value = dead.reduce((a, p) => a + (p.avgCost ?? p.cost) * Object.values(p.stock).reduce((x, y) => x + y, 0), 0); return dead.length ? [{ severity: 'info' as const, title: `${dead.length} items unsold for ${days} days · Rs ${Math.round(value).toLocaleString()} tied up`, detail: dead.slice(0, 4).map((p) => p.name.split(' ').slice(0, 3).join(' ')).join(', '), explanation: `No sale movements in ${days} days while stock is positive. Consider a clearance promotion or transfer.`, action: { kind: 'products.filter', label: 'Show dead stock', payload: { filter: 'dead' } }, recordId: 'dead:all' }] : [] } },
  { id: 'cashVariance', name: 'Cash Variance Agent', description: 'Repeated shift variances by the same cashier.', run: async (ctx) => { const minShifts = thresholdOf(ctx, 'cashVariance'); const shifts = await db.shifts.where('status').equals('closed').toArray(); const by = new Map<string, number[]>(); for (const s of shifts) if (s.variance) by.set(s.closedBy ?? s.openedBy, [...(by.get(s.closedBy ?? s.openedBy) ?? []), s.variance]); return [...by.entries()].filter(([, v]) => v.length >= minShifts).map(([who, v]) => ({ severity: 'warning' as const, title: `${who}: ${v.length} shifts with variance`, detail: `Net Rs ${v.reduce((a, b) => a + b, 0)}`, explanation: `${minShifts} or more closed shifts with a cash difference. Review blind-close counts.`, action: { kind: 'route', label: 'Open shift history', payload: { route: 'shift' } }, recordId: `var:${who}` })) } },
  { id: 'slaBreach', name: 'SLA Agent', description: 'Support threads beyond first-response SLA and orders stuck in a stage.', run: async (ctx) => { const stuckH = thresholdOf(ctx, 'slaBreach'); const now = Date.now(); const out: Omit<Suggestion, 'id' | 'ts' | 'agentId' | 'status'>[] = []; for (const t of await db.threads.where('status').equals('open').toArray()) if (!t.firstResponseAt && now - t.createdAt > t.slaMinutes * 60000) out.push({ severity: 'warning', title: `No reply for ${Math.round((now - t.createdAt) / 60000)} min: ${t.subject}`, detail: t.queue, explanation: `SLA is ${t.slaMinutes} minutes to first response.`, action: { kind: 'thread.open', label: 'Reply', payload: { id: t.id } }, recordId: `sla:${t.id}` }); for (const o of await db.orders.toArray()) { const last = o.history[o.history.length - 1]?.ts ?? o.createdAt; if (!['delivered', 'rma'].includes(o.stage) && now - last > stuckH * 3600000) out.push({ severity: 'warning', title: `${o.id} stuck in ${o.stage} for ${Math.round((now - last) / 3600000)} h`, detail: `${o.customerName} · ${o.channel}`, explanation: `No stage change in ${stuckH} hours.`, action: { kind: 'order.open', label: 'Open order', payload: { id: o.id } }, recordId: `stuck:${o.id}` }) } return out.slice(0, 30) } },
  { id: 'competitorWatch', name: 'Competitor Watch', description: 'Channel prices below break-even after fees.', run: async (ctx) => { const out: Omit<Suggestion, 'id' | 'ts' | 'agentId' | 'status'>[] = []; const { channelListPrice } = await import('../engines/tax'); const { channelEconomics } = await import('../engines/pricing'); const tp = ctx.policies.taxProfile; const tax = { province: tp.province, provincialServiceTaxPct: tp.provincialServiceTaxPct, ecommerceDigitalPct: tp.ecommerceDigitalPct, ecommerceCodPct: tp.ecommerceCodPct }; for (const p of (await db.products.toArray()).slice(0, 600)) { if (p.status !== 'ACTIVE' || p.retail <= 0) continue; for (const [key, rule] of Object.entries(ctx.policies.pricing.channels)) { if (!rule.enabled || rule.commissionPct === 0) continue; const price = channelListPrice(p, key, ctx.policies.pricing.channels, ctx.policies.pricing.roundTo); const n = channelEconomics(price, { cost: p.avgCost ?? p.cost }, rule, tax); if (n.netMarginPct < ctx.policies.pricing.marginFloorPct) out.push({ severity: 'warning', title: `${rule.label}: ${n.netMarginPct.toFixed(1)} % net on ${p.name.split(' ').slice(0, 4).join(' ')}`, detail: `List Rs ${price} · deductions Rs ${Math.round(n.totalDeductions)} · break-even Rs ${n.breakEven}`, explanation: 'Net margin after commission, payment fee, provincial tax on fees and e-commerce final tax is below the floor.', action: { kind: 'product.open', label: 'Open price list', payload: { sku: p.sku, tab: 'channels' } }, recordId: `chan:${key}:${p.sku}` }) } } return out.slice(0, 30) } },
  { id: 'fraudPattern', name: 'Fraud Pattern Agent', description: 'Voids, reprints and returns clustering around one user.', run: async (ctx) => { const voidsMax = thresholdOf(ctx, 'fraudPattern'); const since = Date.now() - 30 * 86400000; const sales = await db.sales.where('ts').above(since).toArray(); const by = new Map<string, { voids: number; reprints: number; returns: number }>(); for (const s of sales) { const r = by.get(s.user) ?? { voids: 0, reprints: 0, returns: 0 }; if (s.status === 'void') r.voids++; if (s.type === 'return') r.returns++; r.reprints += s.reprints; by.set(s.user, r) } return [...by.entries()].filter(([, r]) => r.voids >= voidsMax || r.reprints >= voidsMax + 2 || r.returns >= voidsMax + 2).map(([u, r]) => ({ severity: 'danger' as const, title: `Review activity of ${u}`, detail: `${r.voids} voids · ${r.reprints} reprints · ${r.returns} returns in 30 days`, explanation: `Thresholds: ${voidsMax} voids, ${voidsMax + 2} reprints or ${voidsMax + 2} returns in 30 days.`, action: { kind: 'route', label: 'Open audit log', payload: { route: 'audit', params: { q: u } } }, recordId: `fraud:${u}` })) } },
  { id: 'kbGroomer', name: 'KB Groomer', description: 'Merges duplicate knowledge-base questions, drops stale rejections and tags articles from the glossary (when self-grooming is on).', run: async (ctx) => { if (!ctx.policies.ai.kbSelfGrooming) return []; const r = await groomKb(ctx); return r.merged + r.dropped + r.tagged > 0 ? [{ severity: 'info' as const, title: `Knowledge base groomed: ${r.merged} merged · ${r.dropped} dropped · ${r.tagged} tagged`, detail: 'Pending articles still need Owner approval', explanation: 'Duplicate questions were merged into the best-ranked article, rejected articles older than 30 days removed and glossary tags added.', action: { kind: 'route', label: 'Open knowledge base', payload: { route: 'ai', params: { tab: 'kb' } } }, recordId: `kb:groom:${new Date().toISOString().slice(0, 10)}` }] : [] } },
]

/* ───────── Run management (RAW-16 §11): overlap guard, timeout, retries, status + error per run, health ───────── */
const running = new Set<string>()
export const isRunning = (id: string) => running.has(id)
/** Runs `fn` unless the same key is already running (returns undefined when skipped). */
export async function runExclusive<T>(key: string, fn: () => Promise<T>): Promise<T | undefined> { if (running.has(key)) return undefined; running.add(key); try { return await fn() } finally { running.delete(key) } }
const withTimeout = <T>(p: Promise<T>, ms: number, what: string) => new Promise<T>((res, rej) => { const t = setTimeout(() => rej(new Error(`${what} timed out after ${Math.round(ms / 1000)} s`)), ms); p.then((v) => { clearTimeout(t); res(v) }, (e) => { clearTimeout(t); rej(e) }) })
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export async function runAgent(ctx: OpCtx, agentId: string, trigger: 'manual' | 'schedule' | 'event' = 'manual'): Promise<number> {
  const def = AGENTS.find((a) => a.id === agentId); if (!def) return 0
  const cfg = ctx.policies.ai.agents[agentId]
  const retries = Math.max(0, Math.min(5, cfg?.maxRetries ?? 1)); const timeoutMs = Math.max(5, cfg?.timeoutSec ?? 60) * 1000
  const result = await runExclusive(agentId, async () => {
    let lastErr = ''
    for (let attempt = 1; attempt <= retries + 1; attempt++) {
      const t0 = performance.now()
      try {
        const findings = await withTimeout(def.run(ctx), timeoutMs, def.name)
        const existing = await db.suggestions.where('agentId').equals(agentId).toArray()
        const openByRecord = new Map(existing.filter((s) => s.status === 'open').map((s) => [s.recordId ?? s.title, s]))
        const dismissed = new Set(existing.filter((s) => s.status === 'dismissed' && Date.now() - (s.resolvedAt ?? 0) < 3 * 86400000).map((s) => s.recordId ?? s.title))
        let added = 0
        const keep = new Set<string>()
        for (const f of findings) {
          const key = f.recordId ?? f.title; keep.add(key)
          if (dismissed.has(key)) continue
          const cur = openByRecord.get(key)
          if (cur) { await db.suggestions.update(cur.id, { ...f, ts: Date.now() }); continue }
          await db.suggestions.add({ id: uid('sug'), agentId, ts: Date.now(), status: 'open', ...f }); added++
        }
        // auto-close resolved findings
        for (const [key, s] of openByRecord) if (!keep.has(key)) await db.suggestions.update(s.id, { status: 'accepted', resolvedAt: Date.now(), resolvedBy: 'auto-resolved' })
        await db.agentRuns.add({ id: uid('run'), agentId, ts: Date.now(), durationMs: Math.round(performance.now() - t0), findings: findings.length, trigger, status: 'ok', attempt, added })
        if (added > 0 && trigger !== 'manual' && cfg?.notify !== false) { emit({ type: 'agent.alert', agentId, count: added }); const sev = findings.some((f) => f.severity === 'danger') ? 'danger' : 'warning'; await notify({ type: 'agent', severity: sev, title: `${def.name}: ${added} new finding${added > 1 ? 's' : ''}`, deepLink: { route: 'ai', params: { agent: agentId } }, forRoles: ['owner', 'manager'] }) }
        touch('suggestions'); touch('agentRuns')
        return added
      } catch (e) {
        lastErr = e instanceof Error ? e.message : String(e)
        await db.agentRuns.add({ id: uid('run'), agentId, ts: Date.now(), durationMs: Math.round(performance.now() - t0), findings: 0, trigger, status: 'error', error: lastErr.slice(0, 300), attempt, added: 0 })
        touch('agentRuns')
        if (attempt <= retries) await sleep(400 * attempt)
      }
    }
    await audit(ctx, 'Agent failed', 'agent', agentId, lastErr.slice(0, 120))
    if (trigger === 'manual') throw new Error(`${def.name}: ${lastErr}`)
    return 0
  })
  return result ?? 0
}
export async function runAllAgents(ctx: OpCtx, trigger: 'manual' | 'schedule' | 'event' = 'manual'): Promise<number> { let n = 0; for (const a of AGENTS) { const cfg = ctx.policies.ai.agents[a.id]; if (ctx.policies.features.agents && (cfg?.enabled ?? true)) n += await runAgent(ctx, a.id, trigger) } return n }
export async function resolveSuggestion(ctx: OpCtx, id: string, status: 'accepted' | 'dismissed') { await db.suggestions.update(id, { status, resolvedAt: Date.now(), resolvedBy: ctx.user }); await audit(ctx, `Suggestion ${status}`, 'suggestion', id); touch('suggestions', [id]) }
/** Is the agent due, given its last run of any status and the configured interval? */
export const isDue = (last: Pick<AgentRun, 'ts'> | undefined, intervalMin: number, now = Date.now()) => !last || now - last.ts >= Math.max(1, intervalMin) * 60000
/** Scheduler tick (every minute in the Owner / Manager window): skips disabled, paused, out-of-scope and still-running agents. */
export async function agentTick(ctx: OpCtx): Promise<void> {
  if (!ctx.policies.features.agents) return
  for (const a of AGENTS) {
    const cfg = ctx.policies.ai.agents[a.id]
    if (!(cfg?.enabled ?? true) || cfg?.paused || isRunning(a.id)) continue
    if (cfg?.branchIds?.length && !cfg.branchIds.includes(ctx.branchId)) continue
    const last = await db.agentRuns.where('agentId').equals(a.id).reverse().first()
    if (isDue(last, cfg?.intervalMin ?? 60)) await runAgent(ctx, a.id, 'schedule')
  }
}
export interface AgentHealth { id: string; lastRun?: AgentRun; lastSuccess?: AgentRun; lastError?: AgentRun; errors24h: number; runs24h: number; avgMs: number; nextDue?: number; openFindings: number }
/** Health summary from the run log (newest first) for the Power Panel. */
export function agentHealth(id: string, runs: AgentRun[], cfg: { enabled: boolean; intervalMin: number; paused?: boolean }, openFindings: number, now = Date.now()): AgentHealth {
  const mine = runs.filter((r) => r.agentId === id).sort((a, b) => b.ts - a.ts)
  const day = mine.filter((r) => now - r.ts < 86400000)
  const ok = mine.filter((r) => (r.status ?? 'ok') === 'ok')
  const recent = ok.slice(0, 10)
  return { id, lastRun: mine[0], lastSuccess: ok[0], lastError: mine.find((r) => r.status === 'error'), errors24h: day.filter((r) => r.status === 'error').length, runs24h: day.length, avgMs: recent.length ? Math.round(recent.reduce((a, r) => a + r.durationMs, 0) / recent.length) : 0, nextDue: cfg.enabled && !cfg.paused ? (mine[0] ? mine[0].ts + Math.max(1, cfg.intervalMin) * 60000 : now) : undefined, openFindings }
}
