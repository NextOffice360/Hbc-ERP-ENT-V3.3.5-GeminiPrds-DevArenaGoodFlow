import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Bot, Check, Copy, RefreshCw, Sparkles, Wand2, X } from 'lucide-react'
import { cx } from '@/lib/format'
import { useErp } from '@/services/ErpContext'
import { usePolicies } from '@/services/policiesContext'
import { useLiveQuery } from '@/lib/hooks'
import { db } from '@/services/db'
import { ActionGuardModal, Badge, Select, Textarea, useToast } from '@/components/primitives'
import { runTask, tasksFor, type AiContext, type AiDraft, type AiTask } from '@/services/ai/tasks'
import { AiUnavailable, generate, providerStatus, usageDayKey, type AiResult, type Usage } from '@/services/ai/provider'

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''

export const CLOUD_MODELS = [
  { value: 'auto', label: 'Auto (System Default)' },
  { value: 'gpt-4o', label: 'OpenAI GPT-4o' },
  { value: 'claude-3-5-sonnet', label: 'Claude 3.5 Sonnet' },
  { value: 'llama3.2', label: 'Llama 3.2 (Local Ollama)' },
  { value: 'deepseek-chat', label: 'DeepSeek Chat' },
  { value: 'command-r-plus', label: 'Cohere Command R+' },
]
function setDeep(obj: Record<string, unknown>, path: string, value: unknown) { const ks = path.split('.'); let cur = obj; for (let i = 0; i < ks.length - 1; i++) { const k = ks[i]!; cur[k] = { ...((cur[k] as Record<string, unknown> | undefined) ?? {}) }; cur = cur[k] as Record<string, unknown> } cur[ks[ks.length - 1]!] = value }

/** Context-aware AI assistant (RAW-16 §9): local draft → edit → optional refine via the provider router → compare → approve & apply. */
export function AiAssistModal({ open, onClose, context }: { open: boolean; onClose: () => void; context: AiContext }) {
  const erp = useErp(); const { policies } = usePolicies(); const toast = useToast()
  const tasks = useMemo(() => tasksFor(context), [context])
  const [task, setTask] = useState<AiTask | null>(null)
  const [draft, setDraft] = useState<AiDraft | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState<'draft' | 'refine' | 'apply' | null>(null)
  const [err, setErr] = useState('')
  const [refined, setRefined] = useState<AiResult | null>(null)
  const [applied, setApplied] = useState(false)
  const [selectedModel, setSelectedModel] = useState<string>(() => {
    try { return localStorage.getItem('hbc.ai.selectedModel') || 'auto' } catch { return 'auto' }
  })
  const changeModel = (m: string) => {
    setSelectedModel(m)
    try { localStorage.setItem('hbc.ai.selectedModel', m) } catch { /* ignore */ }
  }
  const usage = useLiveQuery<Usage>(async () => ((await db.meta.get('ai:usage'))?.value as Usage | undefined) ?? { days: {} }, [open], { days: {} })
  const today = usage.days[usageDayKey()]
  const status = providerStatus(policies.ai, API_BASE || undefined)
  const canRefine = status.kind !== 'local' && status.available
  useEffect(() => { if (open) { setTask(null); setDraft(null); setText(''); setErr(''); setRefined(null); setApplied(false) } }, [open])
  const run = async (t: AiTask) => { setTask(t); setBusy('draft'); setErr(''); setRefined(null); setApplied(false); try { const d = await runTask(t.id, { context, ctx: erp.ctx(), policies }); setDraft(d); setText(d.text) } catch (e) { setDraft(null); setErr(e instanceof Error ? e.message : String(e)) } finally { setBusy(null) } }
  const refine = async () => { if (!draft || !task) return; setBusy('refine'); setErr(''); try { const r = await generate({ task: task.id, system: draft.system, prompt: `${draft.prompt}\n\nLocal draft:\n${text}`, shared: draft.shared }, { ...policies.ai, cloudModel: selectedModel !== 'auto' ? selectedModel : policies.ai.cloudModel }, { apiBase: API_BASE || undefined, deviceId: erp.session.deviceId }); setRefined(r) } catch (e) { setErr(e instanceof AiUnavailable ? e.message : `Refine failed: ${e instanceof Error ? e.message : String(e)}`) } finally { setBusy(null) } }
  const apply = async () => {
    if (!draft || !task) return; setBusy('apply'); setErr('')
    try {
      const patch = JSON.parse(JSON.stringify(draft.patch ?? {})) as Record<string, unknown>; if (draft.textKey) setDeep(patch, draft.textKey, text)
      if (context.onApply) await context.onApply(patch)
      else if (context.entity === 'product' && context.id) { const p = await db.products.get(context.id); if (!p) throw new Error('Product not found'); await erp.commands.stock.saveProduct({ ...p, ...patch } as typeof p, { isNew: false }) }
      else throw new Error('Nothing to apply on this screen — copy the text instead')
      await erp.adapter.audit({ action: 'AI draft applied', entity: context.entity ?? 'ai', entityId: context.id, detail: `${task.label}${refined ? ` · refined by ${refined.provider}` : ' · local engines'}`, user: erp.session.userName, role: erp.session.role, branchId: erp.session.branchId, deviceId: erp.session.deviceId })
      setApplied(true); toast({ kind: 'success', title: 'Applied', detail: task.label })
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)) } finally { setBusy(null) }
  }
  const reject = () => { setDraft(null); setRefined(null); setText(''); setTask(null) }
  const sharedKeys = draft ? Object.keys(draft.shared) : []
  return <ActionGuardModal open={open} onClose={onClose} size="lg" testId="ai-assist" icon={<Sparkles size={16} />} title="AI assistant" subtitle={`${context.title ?? context.screen}${context.entity ? ` · ${context.entity}${context.id ? ' ' + context.id : ''}` : ''}`}
    footer={<div className="flex items-center gap-2 flex-wrap w-full"><span className="text-2xs text-muted me-auto min-w-0 truncate" data-testid="ai-usage" title="Counted per day, provider and task in Power Panel → AI">{today ? `${today.calls} AI call${today.calls === 1 ? '' : 's'} today (${Object.entries(today.byProvider).map(([k, v]) => `${k} ${v}`).join(', ')})` : 'No AI calls today'} · drafts are local and free</span>
      {draft && <button type="button" onClick={reject} className="btn btn-ghost btn-sm" data-testid="ai-reject"><X size={13} /> Reject</button>}
      {draft && task && <button type="button" onClick={() => run(task)} className="btn btn-outline btn-sm" disabled={!!busy} data-testid="ai-regenerate"><RefreshCw size={13} className={cx(busy === 'draft' && 'animate-spin')} /> Regenerate</button>}
      {draft && <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(refined?.text ?? text); toast({ kind: 'success', title: 'Copied' }) } catch { toast({ kind: 'warning', title: 'Clipboard blocked' }) } }} className="btn btn-outline btn-sm"><Copy size={13} /> Copy</button>}
      {draft && <button type="button" onClick={refine} className="btn btn-outline btn-sm" disabled={!!busy || !canRefine} title={canRefine ? status.detail : 'Enable Ollama or cloud escalation in Power Panel → AI'} data-testid="ai-refine"><Wand2 size={13} /> Refine{status.kind !== 'local' ? ` · ${status.kind}` : ''}</button>}
      {draft && (draft.patch || context.onApply) && <button type="button" onClick={apply} className="btn btn-primary btn-sm" disabled={!!busy || applied} data-testid="ai-apply"><Check size={13} /> {applied ? 'Applied' : draft.applyLabel ?? 'Approve & apply'}</button>}</div>}>
    <div className="flex items-center justify-between gap-2 flex-wrap mb-3 text-xs pb-2 border-b border-line/60">
      <div className="flex items-center gap-1.5 flex-wrap">
        <Badge>{context.screen}</Badge>
        {context.entity && <Badge tone="info">{context.entity}</Badge>}
        <Badge tone={status.kind === 'local' ? 'neutral' : status.available ? 'success' : 'warning'} title={status.detail} dot>{status.label}</Badge>
        <span className="text-muted text-2xs hidden sm:inline">{status.detail}</span>
      </div>
      <div className="flex items-center gap-1.5 ms-auto">
        <span className="text-muted text-2xs font-medium">Model:</span>
        <Select
          size="sm"
          value={selectedModel}
          onChange={(e) => changeModel(e.target.value)}
          options={CLOUD_MODELS}
          className="!min-h-[26px] !w-44 text-xs font-medium"
          data-testid="ai-model-select"
        />
      </div>
    </div>
    <div className="grid md:grid-cols-[220px_1fr] gap-3 text-sm min-h-[300px]">
      <div className="flex flex-col gap-1" data-testid="ai-tasks">
        {tasks.length === 0 && <div className="text-xs text-muted p-2">No AI tasks for this screen yet.</div>}
        {tasks.map((t) => <button key={t.id} type="button" onClick={() => run(t)} className={cx('text-start rounded-hbc-sm px-2.5 py-2 border', task?.id === t.id ? 'border-primary bg-primary/10' : 'border-line hover:bg-surface-2')} data-testid={`ai-task-${t.id}`}><span className="block font-medium text-sm">{t.label}</span><span className="block text-2xs text-muted">{t.hint}</span></button>)}
        <div className="panel p-2 text-2xs text-muted mt-auto"><b>Privacy.</b> Drafts come from local engines on this device. Only when you press Refine do the listed shared fields go to {status.kind === 'local' ? 'a model' : status.label}. Ledgers, phone numbers, CNIC and costs are never shared.</div>
      </div>
      <div className="flex flex-col gap-2 min-w-0">
        {!draft && !busy && !err && <div className="flex-1 grid place-items-center text-muted text-sm p-6 text-center"><div><Bot size={28} className="mx-auto mb-2 opacity-50" />Pick a task. You see the draft, edit it, compare it with a refined version and approve before anything is applied.</div></div>}
        {busy === 'draft' && <div className="text-xs text-muted p-3">Working…</div>}
        {err && <div className="panel p-2 text-xs text-danger border-danger/40" data-testid="ai-error">{err}</div>}
        {draft && <>
          <div className="flex items-center gap-2 flex-wrap"><span className="font-medium" data-testid="ai-title">{draft.title}</span><span className="flex-1" />{sharedKeys.length > 0 && <span className="text-2xs text-muted">Shared if refined: {sharedKeys.join(', ')}</span>}</div>
          <div className={cx('grid gap-2', refined && 'md:grid-cols-2')}>
            <div><div className="label mb-1">Local draft · editable</div><Textarea value={text} onChange={(e) => setText(e.target.value)} className="!min-h-[160px] text-sm" data-testid="ai-draft" /></div>
            {refined && <div><div className="label mb-1 flex items-center gap-1">Refined · {refined.provider}{refined.model ? ` · ${refined.model}` : ''} · {refined.ms} ms<button type="button" onClick={() => { setText(refined.text); setRefined(null) }} className="btn btn-ghost btn-sm ms-auto" data-testid="ai-use-refined">Use this</button></div><div className="panel p-2 whitespace-pre-wrap text-sm min-h-[160px]" data-testid="ai-refined">{refined.text || '(empty answer)'}</div></div>}
          </div>
          {draft.fields && draft.fields.length > 0 && <div className="card overflow-x-auto" data-testid="ai-compare"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-2 py-1 text-start">Field</th><th className="px-2 py-1 text-start">Now</th><th className="px-2 py-1 text-start">After apply</th></tr></thead><tbody>{draft.fields.map((f) => <tr key={f.key} className="border-t border-line/60"><td className="px-2 py-1 font-medium whitespace-nowrap">{f.key}</td><td className="px-2 py-1 text-muted max-w-[260px] truncate" title={f.before}>{f.before}</td><td className="px-2 py-1 max-w-[260px] truncate" title={f.after}>{f.after}</td></tr>)}</tbody></table></div>}
          {draft.notes?.map((n) => <div key={n} className="text-2xs text-muted">{n}</div>)}
        </>}
      </div>
    </div>
  </ActionGuardModal>
}

/** Drop-in trigger: hidden when the assistant is off (Power Panel → AI). */
export function AiAssistButton({ context, className, size = 'sm', label = 'AI assist', iconOnly, testId = 'ai-assist-btn', title }: { context: AiContext; className?: string; size?: 'sm' | 'md'; label?: ReactNode; iconOnly?: boolean; testId?: string; title?: string }) {
  const { policies } = usePolicies(); const [open, setOpen] = useState(false)
  if (!policies.ai.assistantEnabled) return null
  return <>
    <button type="button" onClick={() => setOpen(true)} className={cx('btn btn-outline', size === 'sm' && (iconOnly ? 'btn-icon-sm' : 'btn-sm'), className)} title={title ?? 'AI assistant · context-aware drafts you approve before they apply'} data-testid={testId} aria-label={typeof label === 'string' ? label : 'AI assist'}><Sparkles size={14} />{!iconOnly && <span>{label}</span>}</button>
    {open && <AiAssistModal open={open} onClose={() => setOpen(false)} context={context} />}
  </>
}
