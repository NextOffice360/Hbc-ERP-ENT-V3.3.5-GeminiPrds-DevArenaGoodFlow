import { registerDismiss } from '@/lib/dismiss'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import { cx } from '@/lib/format'
import { useDebounced, useIsMobile } from '@/lib/hooks'
import { Num, useT } from '@/i18n'
import { Spinner } from './atoms'
import { useEscape, useOverlayStack } from './Popover'

export interface SelectOption { value: string; label: string; sub?: string; right?: string; keywords?: string; disabled?: boolean }
export interface SearchableMultiSelectProps {
  values: string[]; onChange: (values: string[], options: SelectOption[]) => void
  /** Static options (client filtered + virtualized) … */
  options?: SelectOption[]
  /** … or an async loader bound to the adapter (products / customers search). Never a hardcoded array in the UI layer. */
  loadOptions?: (query: string) => Promise<SelectOption[]>
  single?: boolean; placeholder?: string; renderOption?: (o: SelectOption, selected: boolean) => ReactNode; className?: string; disabled?: boolean; maxTags?: number; emptyText?: string; size?: 'sm' | 'md'
  /** Labels for already-selected values that the current option page may not include (async mode). */
  selectedLabels?: Record<string, string>
  allowSelectAll?: boolean
  /** Inline create: shown when the typed text matches no option exactly. */
  onCreate?: (label: string) => void | Promise<void>; createLabel?: (q: string) => string; testId?: string
}

/** Virtualized fuzzy multi-select (50k+ rows), keyboard navigable, mobile bottom sheet, async-capable. */
export function SearchableMultiSelect({ values, onChange, options, loadOptions, single, placeholder = 'Select…', renderOption, className, disabled, maxTags = 3, emptyText, size = 'md', selectedLabels, allowSelectAll = true, onCreate, createLabel, testId }: SearchableMultiSelectProps) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const [asyncOpts, setAsyncOpts] = useState<SelectOption[]>([])
  const [loading, setLoading] = useState(false)
  const dq = useDebounced(q, 180)
  const mobile = useIsMobile()
  const wrapRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const labelCache = useRef(new Map<string, SelectOption>())
  const [id] = useState(() => `sms-${Math.random().toString(36).slice(2, 7)}`)
  const [rect, setRect] = useState({ top: 0, left: 0, width: 280, up: false })
  const isTop = useOverlayStack(id, open)
  const portalRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open || mobile) return
    return registerDismiss({ inside: (t) => !!wrapRef.current?.contains(t) || !!portalRef.current?.contains(t), close: () => setOpen(false), alive: () => !portalRef.current || document.contains(portalRef.current) })
  }, [open, mobile])
  useEscape(() => { setOpen(false); setQ('') }, open, isTop)

  useEffect(() => {
    if (!loadOptions || !open) return
    let alive = true
    setLoading(true)
    loadOptions(dq).then((rows) => { if (alive) { setAsyncOpts(rows); rows.forEach((o) => labelCache.current.set(o.value, o)) } }).catch(() => alive && setAsyncOpts([])).finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [dq, open, loadOptions])

  const filtered = useMemo(() => {
    if (loadOptions) return asyncOpts
    const s = q.trim().toLowerCase()
    const src = options ?? []
    if (!s) return src
    const toks = s.split(/\s+/)
    // type-ahead ranking: label starts with the query → a word in the label starts with it → anything else that contains every token
    const score = (o: SelectOption) => { const l = o.label.toLowerCase(); return l.startsWith(s) ? 0 : l.split(/[\s(),/·-]+/).some((w) => w.startsWith(toks[0]!)) ? 1 : 2 }
    return src.filter((o) => { const h = `${o.label} ${o.sub ?? ''} ${o.value} ${o.keywords ?? ''}`.toLowerCase(); return toks.every((tk) => h.includes(tk)) }).map((o, i) => ({ o, i, sc: score(o) })).sort((a, b) => a.sc - b.sc || a.i - b.i).map((x) => x.o)
  }, [options, asyncOpts, q, loadOptions])
  useEffect(() => { options?.forEach((o) => labelCache.current.set(o.value, o)) }, [options])

  const virt = useVirtualizer({ count: filtered.length, getScrollElement: () => listRef.current, estimateSize: () => 40, overscan: 10 })
  useEffect(() => { setHi(0) }, [q, filtered.length])
  useEffect(() => { if (open) { window.setTimeout(() => inputRef.current?.focus(), 10); if (wrapRef.current) { const r = wrapRef.current.getBoundingClientRect(); const up = window.innerHeight - r.bottom < 320 && r.top > 320; setRect({ top: up ? r.top - 4 : r.bottom + 4, left: Math.max(8, Math.min(r.left, window.innerWidth - Math.max(r.width, 280) - 8)), width: Math.max(r.width, 280), up }) } } }, [open])

  const selectedSet = useMemo(() => new Set(values), [values])
  const emit = (next: string[]) => onChange(next, next.map((v) => labelCache.current.get(v) ?? { value: v, label: selectedLabels?.[v] ?? v }))
  const toggle = (v: string) => { if (single) { emit([v]); setOpen(false); setQ(''); return } emit(selectedSet.has(v) ? values.filter((x) => x !== v) : [...values, v]) }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); const n = Math.min(filtered.length - 1, hi + 1); setHi(n); virt.scrollToIndex(n) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); const n = Math.max(0, hi - 1); setHi(n); virt.scrollToIndex(n) }
    else if (e.key === 'Enter') { e.preventDefault(); const o = filtered[hi]; if (o && !o.disabled) toggle(o.value); else if (canCreate) void doCreate() }
    else if (e.key === 'Backspace' && !q && values.length && !single) emit(values.slice(0, -1))
  }
  const labelOf = (v: string) => labelCache.current.get(v)?.label ?? selectedLabels?.[v] ?? v
  const qt = q.trim()
  const canCreate = !!onCreate && qt.length > 0 && !filtered.some((o) => o.label.toLowerCase() === qt.toLowerCase())
  const doCreate = async () => { if (!canCreate) return; await onCreate!(qt); setQ(''); if (single) setOpen(false) }
  const selectAllFiltered = () => emit([...new Set([...values, ...filtered.filter((o) => !o.disabled).map((o) => o.value)])])

  const list = (
    <>
      <div className="flex items-center gap-2 px-2 py-1.5 border-b border-line">
        {loading ? <Spinner size={14} className="text-muted" /> : <Search size={14} className="text-muted" />}
        <input ref={inputRef} autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Type to filter…" className="flex-1 bg-transparent outline-none text-sm py-1" data-testid="sms-filter" />
        {!single && allowSelectAll && filtered.length > 0 && <button type="button" onClick={selectAllFiltered} className="text-xs text-primary hover:underline whitespace-nowrap">Select {filtered.length.toLocaleString()}</button>}
        {!single && values.length > 0 && <button type="button" onClick={() => emit([])} className="text-xs text-muted hover:text-danger whitespace-nowrap">Clear {values.length}</button>}
        {mobile && <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost btn-icon-sm"><X size={16} /></button>}
      </div>
      <div ref={listRef} className="overflow-auto" style={{ maxHeight: mobile ? '60vh' : 320 }}>
        {canCreate && <button type="button" onClick={doCreate} className="w-full flex items-center gap-2 px-3 py-2 text-start text-sm text-primary hover:bg-primary/5 border-b border-line/60" data-testid="sms-create"><span className="w-4 h-4 rounded border border-primary/40 grid place-items-center text-xs">+</span><span className="truncate">{createLabel ? createLabel(qt) : `Add “${qt}”`}</span></button>}
        {filtered.length === 0 && !canCreate && <div className="p-4 text-center text-xs text-muted">{loading ? 'Searching…' : emptyText ?? t('m.noResults')}</div>}
        <div style={{ height: virt.getTotalSize(), position: 'relative' }}>
          {virt.getVirtualItems().map((vi) => {
            const o = filtered[vi.index]!
            const sel = selectedSet.has(o.value)
            return (
              <button key={o.value} type="button" disabled={o.disabled} onClick={() => toggle(o.value)} onMouseEnter={() => setHi(vi.index)} className={cx('absolute left-0 right-0 flex items-center gap-2 px-3 text-start text-sm disabled:opacity-40', hi === vi.index && 'bg-surface-2', sel && 'text-primary')} style={{ top: vi.start, height: vi.size }}>
                <span className={cx('w-4 h-4 rounded border flex items-center justify-center shrink-0', sel ? 'bg-primary border-primary text-on-primary' : 'border-line')}>{sel && <Check size={11} />}</span>
                {renderOption ? renderOption(o, sel) : <span className="flex-1 min-w-0 flex items-center gap-2"><span className="flex-1 min-w-0"><span className="block truncate">{o.label}</span>{o.sub && <span className="block text-xs text-muted truncate num">{o.sub}</span>}</span>{o.right && <span className="text-xs text-muted num shrink-0">{o.right}</span>}</span>}
              </button>
            )
          })}
        </div>
      </div>
      <div className="px-3 py-1 border-t border-line text-2xs text-muted flex justify-between"><Num>{filtered.length.toLocaleString()} options</Num><span>↑↓ Enter · Esc</span></div>
    </>
  )
  return (
    <div ref={wrapRef} className={cx('relative', className)}>
      <button type="button" disabled={disabled} onClick={() => setOpen((o) => !o)} onKeyDown={(e) => { if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setOpen(true) } }} className={cx('input flex items-center gap-1 flex-wrap text-start py-1', size === 'sm' && '!min-h-[30px] text-xs py-0.5')} aria-haspopup="listbox" aria-expanded={open} data-testid={testId} data-value={single ? values[0] ?? '' : undefined}>
        {values.length === 0 && <span className="text-muted flex-1 truncate">{placeholder}</span>}
        {single && values[0] !== undefined && <span className="flex-1 min-w-0 truncate">{labelOf(values[0])}</span>}
        {!single && values.slice(0, maxTags).map((v) => <span key={v} className="chip bg-primary/10 text-primary max-w-[160px]"><span className="truncate">{labelOf(v)}</span><X size={11} className="cursor-pointer" onClick={(e) => { e.stopPropagation(); toggle(v) }} /></span>)}
        {!single && values.length > maxTags && <span className="chip bg-surface-2 text-muted num">+{values.length - maxTags}</span>}
        {!single && <span className="flex-1" />}<ChevronDown size={14} className="text-muted shrink-0" />
      </button>
      {open && !mobile && createPortal(<div ref={portalRef} className="fixed z-[90] flyout flyout-in" style={{ left: rect.left, top: rect.up ? undefined : rect.top, bottom: rect.up ? window.innerHeight - rect.top : undefined, width: rect.width }}>{list}</div>, document.body)}
      {open && mobile && createPortal(<div className="fixed inset-0 z-[90] flex items-end"><div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} /><div className="relative w-full bg-surface rounded-t-hbc-lg border-t border-line pb-[env(safe-area-inset-bottom)]">{list}</div></div>, document.body)}
    </div>
  )
}
