import { WhatsAppIcon, FacebookIcon, PhoneCallIcon, SmsIcon, EmailIcon, SocialShareIcon, PdfIcon, PrinterIcon } from './BrandIcons'
import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AiAssistButton } from './AiAssist'
import type { AiContext } from '@/services/ai/tasks'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Check, ChevronDown, Copy, Download, FileText, GripVertical, Inbox, Lock, Mail, Maximize2, MessageCircle, Printer, RefreshCw, Share2 } from 'lucide-react'
import { cx, fmtCompact, fmtPKR } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp, usePref } from '@/services/ErpContext'
import { usePolicies, usePoliciesOptional } from '@/services/policiesContext'
import { useIsMobile } from '@/lib/hooks'
import { ActionGuardModal, Badge, BlockFrame, Input, copyText, useToast, type BlockFrameProps, type Tone } from '@/components/primitives'
import { useWorkspaceOptional } from '@/shell/WorkspaceContext'
import { HelpButton } from './guidance'
import { registerDockable, useInsideDock } from '@/shell/dockedBlocks'
import { SectionsControlCtx } from '@/components/primitives/sectionsControl'

/* ───────── KPI stat card (clickable → filter) ───────── */
export function KpiStatCard({ label, value, sub, tone = 'neutral', delta, onClick, icon, hidden, compact, active, testId, quickView }: { label: ReactNode; value: ReactNode; sub?: ReactNode; tone?: Tone; delta?: number; onClick?: () => void; icon?: ReactNode; hidden?: boolean; compact?: boolean; active?: boolean; testId?: string; /** Quick View modal with the records behind the number. */ quickView?: { title: ReactNode; render: () => ReactNode; subtitle?: ReactNode } }) {
  const Comp = onClick ? 'button' : 'div'
  const [qv, setQv] = useState(false)
  const quickBtn = quickView && document.documentElement.dataset.quickpeek !== 'off' ? <><span role="button" tabIndex={0} aria-label={`Quick view: ${typeof label === 'string' ? label : 'details'}`} data-testid={testId ? `${testId}-quick` : undefined} onClick={(e) => { e.stopPropagation(); setQv(true) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); setQv(true) } }} className="hr absolute top-1.5 end-1.5 btn btn-ghost btn-icon-sm text-muted"><Maximize2 size={12} /></span><ActionGuardModal open={qv} onClose={() => setQv(false)} title={quickView.title} subtitle={quickView.subtitle} size="lg" windowed id={`kpi-${testId ?? 'quick'}`}>{qv && quickView.render()}</ActionGuardModal></> : null
  return (
    <Comp type={onClick ? 'button' : undefined} onClick={onClick} data-testid={testId} className={cx('card text-start flex flex-col gap-1 min-w-0 relative hr-parent', compact ? 'p-2.5' : 'p-3', onClick && 'hover:border-primary/40 transition-colors', active && 'border-primary ring-2 ring-primary/20')}>
      {quickBtn}
      <div className="flex items-center gap-2 text-2xs text-muted uppercase tracking-wide"><span className="line-clamp-2 flex-1 leading-tight">{label}</span>{icon && <span className={cx('shrink-0', tone !== 'neutral' && `text-${tone}`)}>{icon}</span>}</div>
      <div className={cx('font-semibold num leading-tight', compact ? 'text-lg' : 'text-xl', tone === 'danger' && 'text-danger', tone === 'warning' && 'text-warning', tone === 'success' && 'text-success')}>{hidden ? <span className="text-muted/50 tracking-widest" title="Hidden Sensitive Field"><Lock size={14} className="inline me-1" />•••</span> : value}</div>
      {(sub || delta !== undefined) && <div className="text-xs text-muted flex items-center gap-1 min-w-0">{delta !== undefined && <span className={cx('inline-flex items-center num', delta >= 0 ? 'text-success' : 'text-danger')}>{delta >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{Math.abs(delta).toFixed(0)}%</span>}<span className="truncate">{sub}</span></div>}
    </Comp>
  )
}
export const Money = ({ v, compact, hidden, className }: { v: number; compact?: boolean; hidden?: boolean; className?: string }) => (hidden ? <span className="text-muted/50 tracking-widest">•••</span> : <Num className={className}>{compact ? 'Rs ' + fmtCompact(v) : fmtPKR(v)}</Num>)

/* ───────── Gauge & segmented bar ───────── */
export function Gauge({ value, max, label, tone = 'primary', size = 84 }: { value: number; max: number; label?: ReactNode; tone?: Tone; size?: number }) {
  const pct = max > 0 ? Math.min(1, value / max) : 0
  const r = (size - 10) / 2, c = 2 * Math.PI * r
  return <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}><svg width={size} height={size} className="-rotate-90"><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--hbc-border))" strokeWidth={8} /><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`rgb(var(--hbc-${tone === 'neutral' ? 'muted' : tone}))`} strokeWidth={8} strokeDasharray={c} strokeDashoffset={c * (1 - pct)} strokeLinecap="round" className="transition-all duration-500" /></svg><div className="absolute text-center leading-tight"><Num className="text-sm font-semibold">{Math.round(pct * 100)}%</Num>{label && <div className="text-2xs text-muted">{label}</div>}</div></div>
}
export function SegmentedBar({ parts, className, height = 8 }: { parts: { value: number; tone: Tone; label: string }[]; className?: string; height?: number }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1
  return <div className={cx('flex flex-col gap-1', className)}><div className="flex rounded-full overflow-hidden bg-line" style={{ height }}>{parts.map((p) => <div key={p.label} title={`${p.label}: ${p.value}`} className={cx('transition-all', `bg-${p.tone === 'neutral' ? 'muted' : p.tone}`)} style={{ width: `${(p.value / total) * 100}%` }} />)}</div><div className="flex flex-wrap gap-x-3 gap-y-0.5 text-2xs text-muted">{parts.map((p) => <span key={p.label} className="inline-flex items-center gap-1"><span className={cx('w-2 h-2 rounded-full', `bg-${p.tone === 'neutral' ? 'muted' : p.tone}`)} />{p.label} <Num>{p.value}</Num></span>)}</div></div>
}
/* keep tailwind classes alive */ export const _tones = 'bg-primary bg-accent bg-success bg-warning bg-danger bg-info bg-muted text-primary text-accent text-success text-warning text-danger text-info'

/* ───────── Stepper (guided flows) ───────── */
export function Stepper({ steps, current, onStep, className }: { steps: { id: string; label: ReactNode; done?: boolean }[]; current: string; onStep?: (id: string) => void; className?: string }) {
  const idx = steps.findIndex((s) => s.id === current)
  return <ol className={cx('flex items-center gap-1 overflow-x-auto text-xs', className)}>{steps.map((s, i) => <li key={s.id} className="flex items-center gap-1 shrink-0"><button type="button" disabled={!onStep} onClick={() => onStep?.(s.id)} className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 border', i === idx ? 'border-primary bg-primary/10 text-primary font-medium' : s.done || i < idx ? 'border-success/40 text-success' : 'border-line text-muted')}><span className="w-4 h-4 rounded-full grid place-items-center text-2xs bg-current/10">{s.done || i < idx ? <Check size={10} /> : i + 1}</span>{s.label}</button>{i < steps.length - 1 && <span className="w-4 h-px bg-line" />}</li>)}</ol>
}

/* ───────── Output / print bar (every document) ───────── */
export function PrintBar({ doc, docId, title, text, html, onPrint, compact, extra }: { doc: string; docId?: string; title: string; text: string; html?: () => string; onPrint?: () => void; compact?: boolean; extra?: ReactNode }) {
  const erp = useErp()
  const toast = useToast()
  const enc = encodeURIComponent(text)
  const print = () => { const w = window.open('', '_blank', 'width=720,height=900'); if (!w) return; w.document.write(html ? html() : `<pre style="font:13px ui-monospace,monospace;white-space:pre-wrap">${text.replace(/</g, '&lt;')}</pre>`); w.document.close(); w.focus(); w.setTimeout(() => w.print(), 150); erp.commands.print.log({ doc, docId, copies: 1, paper: erp.ctx().policies.pos.receiptPaper, lang: document.documentElement.dataset.lang ?? 'en' }); onPrint?.() }
  const pdf = () => { print(); toast({ kind: 'info', title: 'Use "Save as PDF" in the print dialog', detail: 'Browser print target → PDF (no paid PDF library).' }) }
  const download = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })); a.download = `${docId ?? doc}.txt`; a.click() }
  const share = async () => { if (navigator.share) { try { await navigator.share({ title, text }) } catch { /* cancelled */ } } else { await copyText(text); toast({ kind: 'success', title: 'Copied styled text' }) } }
  const b = cx('btn btn-ghost', compact ? 'btn-sm' : '')
  return (
    <div className="flex items-center gap-1.5 flex-wrap" data-testid="print-bar">
      <button type="button" onClick={print} className={cx('btn btn-outline gap-1.5 font-medium', compact && 'btn-sm')}>
        <PrinterIcon size={18} /> Print
      </button>
      <button type="button" onClick={pdf} className="btn btn-ghost p-1.5 hover:scale-115 active:scale-95 transition-all duration-200 rounded-full hover:bg-red-500/10" title="PDF format">
        <PdfIcon size={20} />
      </button>
      <button type="button" onClick={async () => { await copyText(text); toast({ kind: 'success', title: 'Copied styled text', detail: 'WhatsApp / Email ready' }) }} className={cx('btn btn-ghost', compact && 'btn-sm')} title="Copy styled text">
        <Copy size={15} />
      </button>
      <button type="button" onClick={() => window.open(`https://wa.me/?text=${enc}`, '_blank', 'noopener')} className="btn btn-ghost p-1.5 hover:scale-115 active:scale-95 transition-all duration-200 rounded-full hover:bg-emerald-500/10" title="Send WhatsApp Message" data-testid="printbar-whatsapp">
        <WhatsAppIcon size={20} />
      </button>
      <button type="button" onClick={() => window.open(`mailto:?subject=${encodeURIComponent(title)}&body=${enc}`)} className="btn btn-ghost p-1.5 hover:scale-115 active:scale-95 transition-all duration-200 rounded-full hover:bg-rose-500/10" title="Send Email" data-testid="printbar-email">
        <EmailIcon size={20} />
      </button>
      <button type="button" onClick={download} className={cx('btn btn-ghost', compact && 'btn-sm')} title="Download as text file">
        <Download size={15} />
      </button>
      <button type="button" onClick={share} className="btn btn-ghost p-1.5 hover:scale-115 active:scale-95 transition-all duration-200 rounded-full hover:bg-purple-500/10" title="Quick Share" data-testid="printbar-share">
        <SocialShareIcon size={20} />
      </button>
      {extra}
    </div>
  )
}

/* ───────── Manager PIN prompt ───────── */
export function PinPrompt({ open, onClose, onOk, reason }: { open: boolean; onClose: () => void; onOk: () => void; reason: string }) {
  const [pin, setPin] = useState('')
  const [err, setErr] = useState('')
  const erp = useErp()
  useEffect(() => { if (open) { setPin(''); setErr('') } }, [open])
  const check = async () => { const v = await erp.commands.security.verifyPin(pin, reason); if (v.ok) { onOk(); onClose(); return } setPin(''); setErr(v.reason === 'locked' ? `Too many attempts — locked until ${new Date(v.lockedUntil ?? Date.now()).toLocaleTimeString()}` : v.reason === 'unset' ? 'No Manager PIN is set — Power Panel → Security' : `Wrong PIN · ${v.remaining} attempt${v.remaining === 1 ? '' : 's'} left`) }
  return <ActionGuardModal open={open} onClose={onClose} title="Manager PIN required" subtitle={reason} size="sm" footer={<><button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button><button type="button" data-testid="pin-ok" onClick={check} className="btn btn-primary" disabled={pin.length < 4}>Authorise</button></>}><Input data-testid="pin-input" type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void check() }} placeholder="••••" className="text-center text-xl tracking-[0.5em] num" autoFocus />{err && <div className="text-xs text-danger mt-2">{err}</div>}<p className="text-xs text-muted mt-2">Set in Power Panel → Security. Every use is audited.</p></ActionGuardModal>
}

/* ───────── Block grid: draggable, reorderable, hideable, dockable blocks per area (A2, A3, A10) ───────── */
export interface BlockSpec { id: string; title: string; icon?: ReactNode; render: () => ReactNode; span?: 1 | 2 | 3; frame?: Partial<BlockFrameProps>; dockable?: boolean }
export function BlockGrid({ area, blocks, cols = 3, className }: { area: string; blocks: BlockSpec[]; cols?: 1 | 2 | 3 | 4; className?: string }) {
  const ws = useWorkspaceOptional()
  const [local, setLocal] = usePref<{ order: string[]; hidden: string[]; spans?: Record<string, number> }>(`blocks:${area}`, { order: [], hidden: [] })
  const state = ws?.layout.layout.blocks[area] ?? local
  const setState = (fn: (b: { order: string[]; hidden: string[]; spans?: Record<string, number> }) => { order: string[]; hidden: string[]; spans?: Record<string, number> }) => { if (ws) ws.layout.setBlocks(area, fn); else setLocal(fn) }
  const docked = ws?.layout.layout.dock.docked ?? []
  const ordered = useMemo(() => [...blocks].sort((a, b) => { const ia = state.order.indexOf(a.id), ib = state.order.indexOf(b.id); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) }), [blocks, state.order])
  const visible = ordered.filter((b) => !state.hidden.includes(b.id) && !docked.includes(b.id))
  const drag = useRef<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const mobile = useIsMobile()
  const move = (id: string, dir: -1 | 1) => setState((s) => { const ids = ordered.map((b) => b.id); const i = ids.indexOf(id); const j = i + dir; if (j < 0 || j >= ids.length) return s; ids.splice(j, 0, ids.splice(i, 1)[0]!); return { ...s, order: ids } })
  const drop = (target: string) => { const from = drag.current; drag.current = null; setOver(null); if (!from || from === target) return; setState((s) => { const ids = ordered.map((b) => b.id); const i = ids.indexOf(from), j = ids.indexOf(target); ids.splice(j, 0, ids.splice(i, 1)[0]!); return { ...s, order: ids } }) }
  // register dockable renderers
  useEffect(() => { const offs = blocks.filter((b) => b.dockable !== false).map((b) => registerDockable(b.id, b.title, b.render)); return () => offs.forEach((f) => f()) }, [blocks])
  const inDock = useInsideDock()
  if (inDock) return null
  return (
    <div className={cx('grid gap-[var(--hbc-gap)]', cols === 1 ? 'grid-cols-1' : cols === 2 ? 'grid-cols-1 lg:grid-cols-2' : cols === 4 ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3', className)} data-testid={`blockgrid-${area}`}>
      {visible.map((b, i) => (
        <div key={b.id} data-testid={`block-${b.id}`} data-block-id={b.id} draggable={!mobile} onDragStart={() => { drag.current = b.id }} onDragOver={(e) => { e.preventDefault(); setOver(b.id) }} onDragLeave={() => setOver(null)} onDrop={() => drop(b.id)} className={cx('min-w-0', (state.spans?.[b.id] ?? b.span) === 2 && 'md:col-span-2', (state.spans?.[b.id] ?? b.span) === 3 && 'md:col-span-2 xl:col-span-3', over === b.id && drag.current !== b.id && 'ring-2 ring-selected/40 rounded-hbc')}>
          <BlockFrame id={`${area}:${b.id}`} title={<span className="inline-flex items-center gap-1.5"><GripVertical size={12} className="text-muted/60 cursor-grab hidden md:inline" />{b.title}</span>} icon={b.icon} {...b.frame}
            menu={{ ...b.frame?.menu, onMoveUp: () => move(b.id, -1), onMoveDown: () => move(b.id, 1), canMoveUp: i > 0, canMoveDown: i < visible.length - 1, onDock: ws && b.dockable !== false ? () => ws.layout.dockBlock(b.id, true) : undefined, onPopOut: ws ? () => ws.popOut(area.split(':')[0]!, { block: b.id }) : undefined, extra: [...(b.frame?.menu?.extra ?? []), ...(mobile ? [] : [1, 2, 3].map((n) => ({ label: `Width · ${n} column${n > 1 ? 's' : ''}`, checked: (state.spans?.[b.id] ?? b.span ?? 1) === n, onClick: () => setState((st) => ({ ...st, spans: { ...(st.spans ?? {}), [b.id]: n } })) })))] }}
            onHiddenChange={(h) => setState((s) => ({ ...s, hidden: h ? [...new Set([...s.hidden, b.id])] : s.hidden.filter((x) => x !== b.id) }))}>
            {b.render()}
          </BlockFrame>
        </div>
      ))}
      {(state.hidden.length > 0 || docked.some((d) => blocks.some((b) => b.id === d))) && <div className="col-span-full flex flex-wrap items-center gap-2 text-xs text-muted">{state.hidden.length > 0 && <button type="button" onClick={() => { setState((s) => ({ ...s, hidden: [] })); blocks.forEach((b) => { void erpResetBlockPref(`${area}:${b.id}`) }) }} className="hover:text-ink underline-offset-2 hover:underline">Show {state.hidden.length} hidden block{state.hidden.length > 1 ? 's' : ''}</button>}{docked.filter((d) => blocks.some((b) => b.id === d)).map((d) => <Badge key={d} tone="info">docked: {blocks.find((b) => b.id === d)?.title}</Badge>)}</div>}
    </div>
  )
}
async function erpResetBlockPref(key: string) { const { db } = await import('@/services/db'); const row = await db.prefs.get(`block:${key}`); if (row) await db.prefs.put({ key: `block:${key}`, value: { ...(row.value as Record<string, unknown>), hidden: false } }) }

/* ───────── Misc ───────── */
export function SectionTitle({ title, sub, right, className }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; className?: string }) { return <div className={cx('flex items-start gap-3 flex-wrap', className)}><div className="min-w-0 flex-1"><h1 className="text-lg font-semibold tracking-tight leading-tight">{title}</h1>{sub && <p className="text-xs text-muted mt-0.5 line-clamp-2 md:line-clamp-none">{sub}</p>}</div>{right && <div className="flex items-center gap-2 flex-wrap">{right}</div>}</div> }
export function Page({ children, className, title, sub, right, testId, help, ai, kpiCards }: { children: ReactNode; className?: string; title?: ReactNode; sub?: ReactNode; right?: ReactNode; testId?: string; /** Guide id from i18n/help.ts → “How it works” button. */ help?: string; /** Context for the AI assistant button (RAW-16 §9). */ ai?: AiContext; /** Top summary KPI cards collapsed together with the header. */ kpiCards?: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  return (
    <div className={cx('flex-1 min-h-0 flex flex-col gap-[var(--hbc-gap)] p-[calc(var(--hbc-page-pad)*0.75)] md:p-[var(--hbc-page-pad)] overflow-y-auto', className)} data-testid={testId}>
      {title && (
        <div className="shrink-0 flex flex-col gap-2 border-b border-line/40 pb-2">
          <SectionTitle
            title={title}
            sub={!collapsed ? sub : undefined}
            right={
              <>
                <button
                  type="button"
                  onClick={() => setCollapsed(!collapsed)}
                  className="btn btn-ghost btn-icon-sm text-muted hover:text-ink cursor-pointer"
                  title={collapsed ? 'Expand header & summary metrics' : 'Collapse header & summary metrics'}
                  aria-label={collapsed ? 'Expand header' : 'Collapse header'}
                  data-testid="page-header-collapse-toggle"
                >
                  <ChevronDown size={14} className={cx('transition-transform duration-200', collapsed && '-rotate-90 rtl:rotate-90')} />
                </button>
                {help && <HelpButton guide={help} />}
                {ai && <AiAssistButton context={ai} testId={`ai-${testId ?? 'page'}`} />}
                {right}
              </>
            }
          />
          {!collapsed && kpiCards && (
            <div className="animate-in fade-in duration-200" data-testid="page-kpi-cards">
              {kpiCards}
            </div>
          )}
        </div>
      )}
      {children}
    </div>
  )
}
const isEmptyValue = (v: ReactNode) => v === null || v === undefined || v === '' || v === '—' || (typeof v === 'number' && Number.isNaN(v))
/** Definition list · hides empty rows by default (policy ux.hideEmptyFields) so cards only show what is known; pass `showEmpty` to force dashes. */
export function Dl({ rows, className, showEmpty }: { rows: [ReactNode, ReactNode][]; className?: string; showEmpty?: boolean }) {
  const pol = usePoliciesOptional()
  const hide = !showEmpty && (pol?.policies.ux?.hideEmptyFields ?? true)
  const visible = hide ? rows.filter(([, v]) => !isEmptyValue(v)) : rows
  if (!visible.length) return <div className="text-xs text-muted/70 italic">Nothing recorded yet</div>
  return <dl className={cx('grid grid-cols-[minmax(96px,max-content)_1fr] gap-x-3 gap-y-1 text-t-md', className)}>{visible.map(([k, v], i) => <div key={i} className="contents"><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words">{isEmptyValue(v) ? <span className="text-muted/50">—</span> : v}</dd></div>)}</dl>
}
export function useHiddenField() { const { policies } = usePolicies(); const erp = useErp(); const set = useMemo(() => new Set(policies.hiddenFields[erp.session.role] ?? []), [policies.hiddenFields, erp.session.role]); return (field: string) => set.has(field) }
export function StatusDot({ tone }: { tone: Tone }) { return <span className={cx('inline-block w-2 h-2 rounded-full', `bg-${tone === 'neutral' ? 'muted' : tone}`)} /> }
export function useLabel() { const t = useT(); return t }

/* ───────── Section · consistent grouping for drawers, modals and settings (icon · title · description · actions · collapsible chevron) ───────── */
export function Section({ title, description, icon, actions, children, collapsible, defaultOpen = true, className, hideWhenEmpty, empty, testId, id }: { title: ReactNode; description?: ReactNode; icon?: ReactNode; actions?: ReactNode; children?: ReactNode; /** Default: collapsible whenever the section has a stable key (string title / testId / id) and policy ux.sectionsCollapsible is on. */ collapsible?: boolean; defaultOpen?: boolean; className?: string; hideWhenEmpty?: boolean; empty?: boolean; testId?: string; /** Stable key for remembering the open state; defaults to testId or the title text. */ id?: string }) {
  const pol = usePoliciesOptional()
  const ctl = useContext(SectionsControlCtx)
  const key = id ?? testId ?? (typeof title === 'string' ? title : undefined)
  const canCollapse = collapsible ?? (!!key && (pol?.policies.ux?.sectionsCollapsible ?? true))
  const storeKey = key ? `hbc.sec.${key.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}` : null
  const [open, setOpen] = useState<boolean>(() => { if (!canCollapse || !storeKey) return defaultOpen; try { const v = localStorage.getItem(storeKey); return v === null ? defaultOpen : v === '1' } catch { return defaultOpen } })
  useEffect(() => { if (!ctl || !canCollapse) return; return ctl.register() }, [ctl, canCollapse])
  useEffect(() => { if (ctl && canCollapse && ctl.version > 0) setOpen(ctl.open) }, [ctl?.version]) // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = () => setOpen((o) => { const n = !o; if (storeKey) { try { localStorage.setItem(storeKey, n ? '1' : '0') } catch { /* ignore */ } } return n })
  if (hideWhenEmpty && empty && (pol?.policies.ux?.hideEmptyFields ?? true)) return null
  return (
    <section className={cx('flex flex-col gap-2 min-w-0', className)} data-testid={testId} data-section-open={canCollapse ? open : undefined}>
      <div className="flex items-start gap-2">
        {canCollapse && <button type="button" onClick={toggle} className="btn btn-ghost btn-icon-sm -ms-1 mt-0.5" aria-expanded={open} aria-label={open ? 'Collapse section' : 'Expand section'}><ChevronDown size={14} className={cx('transition-transform', !open && '-rotate-90 rtl:rotate-90')} /></button>}
        {icon && <span className="mt-1 text-muted shrink-0">{icon}</span>}
        <div className="flex-1 min-w-0">{canCollapse ? <button type="button" onClick={toggle} className="text-sm font-semibold leading-snug text-start w-full">{title}</button> : <div className="text-sm font-semibold leading-snug">{title}</div>}{description && <div className="text-xs text-muted mt-0.5">{description}</div>}</div>
        {actions && <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">{actions}</div>}
      </div>
      {(!canCollapse || open) && <div className="min-w-0 flex flex-col gap-2">{children}</div>}
    </section>
  )
}

/**
 * CollapsibleBlock: An independent, collapsible block card with chevron toggle.
 * Gives child sections, filter panels, and data widgets independent expand/collapse control
 * across desktop and mobile screens.
 */
export function CollapsibleBlock({
  title,
  subtitle,
  icon,
  badge,
  actions,
  children,
  defaultOpen = true,
  className,
  id,
}: {
  title: ReactNode
  subtitle?: ReactNode
  icon?: ReactNode
  badge?: ReactNode
  actions?: ReactNode
  children: ReactNode
  defaultOpen?: boolean
  className?: string
  id?: string
}) {
  const storeKey = id ? `hbc.blk.${id}` : null
  const [open, setOpen] = useState<boolean>(() => {
    if (!storeKey) return defaultOpen
    try {
      const v = localStorage.getItem(storeKey)
      return v === null ? defaultOpen : v === '1'
    } catch {
      return defaultOpen
    }
  })

  const toggle = () => {
    setOpen((o) => {
      const next = !o
      if (storeKey) {
        try {
          localStorage.setItem(storeKey, next ? '1' : '0')
        } catch {
          // ignore
        }
      }
      return next
    })
  }

  return (
    <div className={cx('card p-3 flex flex-col gap-2 transition-all', className)} data-block-open={open}>
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-line/60">
        <button
          type="button"
          onClick={toggle}
          className="flex items-center gap-2 text-start flex-1 min-w-0 hover:text-primary transition-colors group cursor-pointer"
          aria-expanded={open}
        >
          <ChevronDown
            size={15}
            className={cx('transition-transform duration-200 text-muted group-hover:text-primary shrink-0', !open && '-rotate-90 rtl:rotate-90')}
          />
          {icon && <span className="text-muted shrink-0">{icon}</span>}
          <div className="flex-1 min-w-0">
            <span className="font-semibold text-xs text-ink uppercase tracking-wider block truncate">{title}</span>
            {subtitle && !open && <span className="text-3xs text-muted block truncate">{subtitle}</span>}
          </div>
          {badge}
        </button>
        {actions && <div className="flex items-center gap-1.5 shrink-0">{actions}</div>}
      </div>
      {open && <div className="animate-in fade-in duration-150 flex flex-col gap-2">{children}</div>}
    </div>
  )
}
/** Label · value row with hairline separator; hides itself when the value is empty (policy ux.hideEmptyFields). */
export function KeyValue({ label, value, hint, mono, className, showEmpty, right }: { label: ReactNode; value: ReactNode; hint?: ReactNode; mono?: boolean; className?: string; showEmpty?: boolean; right?: ReactNode }) {
  const pol = usePoliciesOptional()
  if (!showEmpty && isEmptyValue(value) && (pol?.policies.ux?.hideEmptyFields ?? true)) return null
  return <div className={cx('flex items-start justify-between gap-3 py-1.5 border-b border-line/50 last:border-0 text-t-md', className)}><div className="min-w-0"><div className="text-muted">{label}</div>{hint && <div className="text-xs text-muted/70">{hint}</div>}</div><div className={cx('text-end min-w-0 break-words', mono && 'num')}>{isEmptyValue(value) ? <span className="text-muted/50">—</span> : value}{right}</div></div>
}
/** Loading skeleton · empty with guidance · error with retry · ready — one component for every async panel. */
export function AsyncState({ state, children, rows = 4, emptyTitle = 'Nothing here yet', emptyHint, emptyAction, emptyIcon, error, onRetry, className, compact }: { state: 'loading' | 'empty' | 'error' | 'ready'; children?: ReactNode; rows?: number; emptyTitle?: ReactNode; emptyHint?: ReactNode; emptyAction?: ReactNode; emptyIcon?: ReactNode; error?: ReactNode; onRetry?: () => void; className?: string; compact?: boolean }) {
  if (state === 'loading') return <div className={cx('flex flex-col gap-2', className)} role="status" aria-live="polite" aria-busy="true" data-state="loading">{Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton" style={{ height: compact ? 12 : 16, width: `${92 - (i % 3) * 14}%` }} />)}<span className="sr-only">Loading…</span></div>
  if (state === 'error') return <div className={cx('flex items-start gap-2 p-3 rounded-hbc border border-danger/30 bg-danger/5 text-sm', className)} role="alert" data-state="error"><AlertTriangle size={16} className="text-danger mt-0.5 shrink-0" /><div className="flex-1 min-w-0"><div className="font-medium">{error ?? 'Something went wrong'}</div><div className="text-xs text-muted">Your data is safe — nothing was changed.</div></div>{onRetry && <button type="button" onClick={onRetry} className="btn btn-outline btn-sm"><RefreshCw size={13} /> Retry</button>}</div>
  if (state === 'empty') return <div className={cx('flex flex-col items-center justify-center text-center gap-1.5 text-muted', compact ? 'p-4' : 'p-8', className)} data-state="empty"><span className="opacity-60">{emptyIcon ?? <Inbox size={compact ? 20 : 28} />}</span><div className="text-sm font-medium text-ink">{emptyTitle}</div>{emptyHint && <div className="text-xs max-w-sm">{emptyHint}</div>}{emptyAction}</div>
  return <>{children}</>
}

export { SkuRef } from './SkuRef'

export { ValidationSummary, needs, useGuardedAction, type FieldIssue } from './forms'
export { TourHost, startTour, stopTour, tourRunning, isTourDone, type TourScript, type TourStep } from './Tour'
export { ShortcutsOverlay, HelpButton, GuideModal, openShortcuts, toggleShortcuts } from './guidance'
export { StatusBadge, RecencyMark, useRecency, STATUS_KEYS, STATUS_META, type StatusKey } from './status'
export { AlternativesPanel } from './AlternativesPanel'
export { ReplenishCard } from './ReplenishCard'
export { AiAssistButton, AiAssistModal } from './AiAssist'

export * from './BrandIcons'
