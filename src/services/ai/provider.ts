import { db } from '@/services/db'
import { touch } from '@/services/core/ops'
import type { Policies } from '@/services/policies'

/**
 * AI provider router (RAW-16 §9) · local-first, privacy-first.
 *  1. Local engines (services/ai/tasks) always produce the draft from the shop's own data — no network, no cost.
 *  2. Optional refinement goes to a local LLM (Ollama, open source, on the shop's own machine) when `ai.localLlm` is on.
 *  3. Cloud models are reached ONLY through the Laravel API (`POST /ai/generate`): provider keys stay on the server,
 *     the browser never holds them. The request carries only the whitelisted `shared` fields the Owner sees in the modal.
 * Every call (success or failure) is counted per day / provider / task in `meta['ai:usage']` for the Power Panel.
 */
export type ProviderKind = 'local' | 'ollama' | 'cloud'
export interface AiRequest { task: string; system: string; prompt: string; /** The only data that leaves the device — shown to the Owner before refining. */ shared: Record<string, unknown>; maxTokens?: number }
export interface AiResult { text: string; provider: ProviderKind; model?: string; ms: number; tokensIn?: number; tokensOut?: number }
export class AiUnavailable extends Error { constructor(message: string, public reason: 'off' | 'no-provider' | 'limit' | 'network' | 'server') { super(message); this.name = 'AiUnavailable' } }
export interface ProviderStatus { kind: ProviderKind; label: string; available: boolean; detail: string; model?: string }

/** Which engine a free-text request would reach under the current policies. "Local engines" is rule-based, not an LLM. */
export function providerStatus(p: Policies['ai'], apiBase?: string): ProviderStatus {
  const mode = p.provider ?? 'auto'
  const ollama = (mode === 'auto' || mode === 'ollama') && p.localLlm
  const cloud = (mode === 'auto' || mode === 'cloud') && p.cloudProvider !== 'none' && p.cloudProvider !== 'ollama' && p.cloudEscalation
  if (mode !== 'local' && ollama) return { kind: 'ollama', label: `Ollama · ${p.ollamaModel || 'default model'}`, available: true, detail: `Local LLM at ${p.ollamaUrl} — nothing leaves this network`, model: p.ollamaModel }
  if (mode !== 'local' && cloud) return { kind: 'cloud', label: `${p.cloudProvider} via API server`, available: !!apiBase, detail: apiBase ? 'Keys stay on the server; only the shared fields are sent' : 'Needs the API server — keys never live in the browser', model: p.cloudModel || undefined }
  return { kind: 'local', label: 'Local engines', available: true, detail: 'Rule-based drafts from your own data — no network, no cost' }
}

/* ───────── Privacy: whitelisted fields per entity (minimum-necessary context) ───────── */
export const SHARE_FIELDS: Record<string, string[]> = {
  product: ['sku', 'name', 'brand', 'category', 'subCategory', 'size', 'unit', 'packSize', 'fitment', 'oemRefs', 'madeIn', 'tags', 'retail', 'wholesale'],
  customer: ['type', 'city', 'vehicles', 'tags'],
  order: ['channel', 'stage', 'lineCount', 'total'],
  supplier: ['name', 'city', 'leadDays', 'terms'],
  label: ['key', 'en', 'ur', 'roman'],
  table: ['title', 'columns', 'count', 'aggregates'],
  security: ['counts', 'period'],
}
/** Keep only whitelisted, non-empty fields. Phone numbers, CNIC, balances, costs and ledgers are never included. */
export function minimalContext(entity: string | undefined, record: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!entity || !record) return {}
  const out: Record<string, unknown> = {}
  for (const k of SHARE_FIELDS[entity] ?? []) { const v = record[k]; if (v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)) out[k] = v }
  return out
}

/* ───────── Usage tracking ───────── */
export interface UsageDay { calls: number; ok: number; failed: number; ms: number; byProvider: Record<string, number>; byTask: Record<string, number>; tokens: number }
export interface Usage { days: Record<string, UsageDay>; lastAt?: number; lastTask?: string; lastProvider?: string; lastError?: string }
export const usageDayKey = (ts = Date.now()) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export async function readUsage(): Promise<Usage> { return ((await db.meta.get('ai:usage'))?.value as Usage | undefined) ?? { days: {} } }
export async function recordUsage(task: string, provider: ProviderKind, ms: number, ok: boolean, tokens = 0, error?: string) {
  const u = await readUsage(); const k = usageDayKey()
  const d = u.days[k] ?? { calls: 0, ok: 0, failed: 0, ms: 0, byProvider: {}, byTask: {}, tokens: 0 }
  d.calls++; if (ok) d.ok++; else d.failed++; d.ms += ms; d.tokens += tokens
  d.byProvider[provider] = (d.byProvider[provider] ?? 0) + 1; d.byTask[task] = (d.byTask[task] ?? 0) + 1
  const days = Object.fromEntries(Object.entries({ ...u.days, [k]: d }).sort(([a], [b]) => a.localeCompare(b)).slice(-14))
  await db.meta.put({ key: 'ai:usage', value: { days, lastAt: Date.now(), lastTask: task, lastProvider: provider, lastError: ok ? undefined : error } })
  touch('meta')
}
export async function callsToday(): Promise<number> { return (await readUsage()).days[usageDayKey()]?.calls ?? 0 }

const withTimeout = async <T>(p: Promise<T>, ms: number, what: string): Promise<T> => {
  let t: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, rej) => { t = setTimeout(() => rej(new AiUnavailable(`${what} did not answer within ${Math.round(ms / 1000)} s`, 'network')), ms) })
  try { return await Promise.race([p, timeout]) } finally { if (t) clearTimeout(t) }
}

/** Send a draft for refinement. Throws AiUnavailable (with a plain reason) instead of silently degrading. */
export async function generate(req: AiRequest, p: Policies['ai'], deps: { apiBase?: string; deviceId: string }): Promise<AiResult> {
  if (!p.assistantEnabled) throw new AiUnavailable('The assistant is switched off in Power Panel → AI', 'off')
  const st = providerStatus(p, deps.apiBase)
  if (st.kind === 'local') throw new AiUnavailable('No language model is enabled. The local engines wrote this draft; switch on Ollama or cloud escalation in Power Panel → AI to refine it.', 'no-provider')
  if (!st.available) throw new AiUnavailable(st.detail, 'server')
  const limit = p.maxCallsPerDay ?? 0
  if (limit > 0 && (await callsToday()) >= limit) throw new AiUnavailable(`Daily limit of ${limit} AI calls reached (Power Panel → AI)`, 'limit')
  const t0 = performance.now(); const timeoutMs = Math.max(5, p.timeoutSec ?? 30) * 1000
  try {
    if (st.kind === 'ollama') {
      const res = await withTimeout(fetch(`${p.ollamaUrl.replace(/\/+$/, '')}/api/generate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: p.ollamaModel || 'llama3.2', system: req.system, prompt: `${req.prompt}\n\nShared context (JSON):\n${JSON.stringify(req.shared)}`, stream: false, options: { num_predict: req.maxTokens ?? 400 } }) }), timeoutMs, 'Ollama')
      if (!res.ok) throw new AiUnavailable(`Ollama responded HTTP ${res.status}`, 'server')
      const j = (await res.json()) as { response?: string; eval_count?: number; prompt_eval_count?: number; model?: string }
      const out: AiResult = { text: (j.response ?? '').trim(), provider: 'ollama', model: j.model ?? p.ollamaModel, ms: Math.round(performance.now() - t0), tokensIn: j.prompt_eval_count, tokensOut: j.eval_count }
      await recordUsage(req.task, 'ollama', out.ms, true, (j.eval_count ?? 0) + (j.prompt_eval_count ?? 0)); return out
    }
    const res = await withTimeout(fetch(`${(deps.apiBase ?? '').replace(/\/+$/, '')}/ai/generate`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Device-Id': deps.deviceId }, body: JSON.stringify({ task: req.task, provider: p.cloudProvider, model: p.cloudModel || undefined, system: req.system, prompt: req.prompt, context: req.shared, maxTokens: req.maxTokens ?? 400 }) }), timeoutMs, 'API server')
    if (!res.ok) throw new AiUnavailable(res.status === 401 ? 'Sign in to the API server first' : `API server responded HTTP ${res.status}`, 'server')
    const j = (await res.json()) as { text?: string; model?: string; usage?: { input?: number; output?: number } }
    const out: AiResult = { text: (j.text ?? '').trim(), provider: 'cloud', model: j.model, ms: Math.round(performance.now() - t0), tokensIn: j.usage?.input, tokensOut: j.usage?.output }
    await recordUsage(req.task, 'cloud', out.ms, true, (j.usage?.input ?? 0) + (j.usage?.output ?? 0)); return out
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    await recordUsage(req.task, st.kind, Math.round(performance.now() - t0), false, 0, msg)
    if (e instanceof AiUnavailable) throw e
    throw new AiUnavailable(msg, 'network')
  }
}

/** Connection test for the Ollama URL (lists installed models). */
export async function testOllama(url: string): Promise<{ ok: boolean; models: string[]; detail: string }> {
  try {
    const res = await withTimeout(fetch(`${url.replace(/\/+$/, '')}/api/tags`), 5000, 'Ollama')
    if (!res.ok) return { ok: false, models: [], detail: `HTTP ${res.status}` }
    const j = (await res.json()) as { models?: { name: string }[] }
    const models = (j.models ?? []).map((m) => m.name)
    return { ok: true, models, detail: models.length ? `${models.length} model${models.length > 1 ? 's' : ''} installed` : 'Reachable, no models pulled yet' }
  } catch (e) { return { ok: false, models: [], detail: e instanceof Error ? e.message : String(e) } }
}
