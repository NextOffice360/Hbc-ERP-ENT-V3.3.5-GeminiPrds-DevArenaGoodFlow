import { registerDismiss } from '@/lib/dismiss'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import { cx } from '@/lib/format'
import { useIsMobile } from '@/lib/hooks'
import { useEscape, useOverlayStack } from './Popover'

export interface PopOption { value: string; label: string; sub?: string; disabled?: boolean; icon?: ReactNode; keywords?: string }
export interface PopSelectProps {
  options: PopOption[]; value?: string; defaultValue?: string; onValueChange?: (value: string, option: PopOption | null) => void
  placeholder?: string; disabled?: boolean; className?: string; size?: 'sm' | 'md'; name?: string; id?: string; 'aria-label'?: string; 'data-testid'?: string; title?: string
  /** 'auto' shows a filter box when there are more than 7 options. */
  searchable?: boolean | 'auto'; clearable?: boolean; align?: 'start' | 'end'; renderValue?: (o: PopOption | null) => ReactNode; autoFocus?: boolean; required?: boolean
}
let seq = 0

/**
 * Custom single select · same look on every OS/browser, RTL-safe caret, keyboard (↑↓ Home End Enter Esc + type-ahead),
 * optional filter box for long lists, bottom sheet on phones, ARIA listbox semantics. Drop-in for the native <select>.
 */
export function PopSelect({ options, value, defaultValue, onValueChange, placeholder = 'Select…', disabled, className, size = 'md', name, id, title, searchable = 'auto', clearable, align = 'start', renderValue, autoFocus, required, ...rest }: PopSelectProps) {
  const uid = useId()
  const [inner, setInner] = useState(defaultValue ?? '')
  const current = value !== undefined ? value : inner
  const selected = useMemo(() => options.find((o) => o.value === current) ?? null, [options, current])
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const mobile = useIsMobile()
  const trigRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const typeBuf = useRef({ s: '', t: 0 })
  const [pid] = useState(() => `psel-${++seq}`)
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left?: number; right?: number; width: number; maxW: number; maxH: number }>({ width: 200, maxW: 520, maxH: 320 })
  const isTop = useOverlayStack(pid, open)
  useEscape(() => close(), open, isTop)
  const showSearch = searchable === true || (searchable === 'auto' && options.length > 7)
  const filtered = useMemo(() => { const s = q.trim().toLowerCase(); if (!s) return options; const toks = s.split(/\s+/); return options.filter((o) => { const h = `${o.label} ${o.sub ?? ''} ${o.value} ${o.keywords ?? ''}`.toLowerCase(); return toks.every((t) => h.includes(t)) }) }, [options, q])

  useLayoutEffect(() => {
    if (!open || !trigRef.current || mobile) return
    const r = trigRef.current.getBoundingClientRect()
    const rtl = document.documentElement.dir === 'rtl'
    const below = window.innerHeight - r.bottom
    const up = below < 240 && r.top > below
    const width = Math.max(r.width, 200)
    const endAlign = (align === 'end') !== rtl
    const horiz = endAlign ? { right: Math.max(8, window.innerWidth - r.right) } : { left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)) }
    // the list may grow wider than the trigger so long option labels stay readable (capped at 520 px / the viewport edge)
    const maxW = Math.max(width, Math.min(520, endAlign ? r.right - 8 : window.innerWidth - (horiz.left ?? 8) - 8))
    setPos({ ...horiz, ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }), width, maxW, maxH: Math.max(140, Math.min(360, (up ? r.top : below) - 16)) })
  }, [open, align, mobile])
  useEffect(() => {
    if (!open) return
    const idx = Math.max(0, filtered.findIndex((o) => o.value === current)); setHi(idx)
    window.setTimeout(() => { (showSearch ? inputRef.current : listRef.current)?.focus(); scrollTo(idx) }, 10)
    // close when the page scrolls or resizes underneath — but never because of our own list scrolling into view / focusing right after opening
    const openedAt = Date.now()
    const any = (e?: Event) => { if (e?.type === 'scroll' && (Date.now() - openedAt < 400 || (e.target instanceof Node && !!listRef.current?.closest('[data-popselect]')?.contains(e.target)))) return; close() }
    window.addEventListener('resize', any); window.addEventListener('scroll', any, true)
    return () => { window.removeEventListener('resize', any); window.removeEventListener('scroll', any, true) }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!open) return; return registerDismiss({ inside: (t) => !!listRef.current?.closest('[data-popselect]')?.contains(t) || !!trigRef.current?.contains(t), close, alive: () => !listRef.current || document.contains(listRef.current) }) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setHi(0) }, [q])
  const scrollTo = (i: number) => { const el = listRef.current?.querySelector<HTMLElement>(`[data-i="${i}"]`); el?.scrollIntoView({ block: 'nearest' }) }
  const close = () => { setOpen(false); setQ(''); window.setTimeout(() => trigRef.current?.focus(), 0) }
  const choose = (o: PopOption | null) => { const v = o?.value ?? ''; if (value === undefined) setInner(v); onValueChange?.(v, o); close() }
  const move = (d: number) => { if (!filtered.length) return; let n = hi; for (let k = 0; k < filtered.length; k++) { n = (n + d + filtered.length) % filtered.length; if (!filtered[n]!.disabled) break } setHi(n); scrollTo(n) }
  const typeahead = (ch: string) => { const now = Date.now(); typeBuf.current = { s: now - typeBuf.current.t < 900 ? typeBuf.current.s + ch : ch, t: now }; const s = typeBuf.current.s.toLowerCase(); const i = filtered.findIndex((o) => o.label.toLowerCase().startsWith(s)); if (i >= 0) { setHi(i); scrollTo(i) } }
  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1) } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
    else if (e.key === 'Home') { e.preventDefault(); setHi(0); scrollTo(0) } else if (e.key === 'End') { e.preventDefault(); setHi(filtered.length - 1); scrollTo(filtered.length - 1) }
    else if (e.key === 'Enter' || (e.key === ' ' && !showSearch)) { e.preventDefault(); const o = filtered[hi]; if (o && !o.disabled) choose(o) }
    else if (e.key === 'Tab') close()
    else if (!showSearch && e.key.length === 1 && /\S/.test(e.key)) typeahead(e.key)
  }
  const onTriggerKey = (e: React.KeyboardEvent) => {
    if (disabled) return
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); setOpen(true) }
    else if (e.key.length === 1 && /\S/.test(e.key)) { const now = Date.now(); typeBuf.current = { s: now - typeBuf.current.t < 900 ? typeBuf.current.s + e.key : e.key, t: now }; const s = typeBuf.current.s.toLowerCase(); const o = options.find((x) => !x.disabled && x.label.toLowerCase().startsWith(s)); if (o) choose(o) }
  }
  const sizeCls = size === 'sm' ? '!min-h-[30px] text-xs' : ''
  const list = (
    <div data-popselect className={cx('flex flex-col', mobile ? '' : 'flyout flyout-in')} style={mobile ? undefined : { minWidth: pos.width, width: 'max-content', maxWidth: pos.maxW }}>
      {showSearch && <div className="flex items-center gap-2 px-2 py-1.5 border-b border-line"><Search size={13} className="text-muted" /><input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onListKey} placeholder="Type to filter…" className="flex-1 bg-transparent outline-none text-sm py-0.5" aria-controls={`${uid}-list`} />{mobile && <button type="button" onClick={close} className="btn btn-ghost btn-icon-sm" aria-label="Close"><X size={14} /></button>}</div>}
      <div ref={listRef} id={`${uid}-list`} role="listbox" tabIndex={-1} aria-activedescendant={filtered[hi] ? `${uid}-o-${hi}` : undefined} aria-labelledby={id} onKeyDown={showSearch ? undefined : onListKey} className="overflow-auto outline-none py-1" style={{ maxHeight: mobile ? '60vh' : pos.maxH }}>
        {filtered.length === 0 && <div className="px-3 py-4 text-center text-xs text-muted">No matches</div>}
        {filtered.map((o, i) => { const sel = o.value === current; return (
          <div key={o.value} id={`${uid}-o-${i}`} data-i={i} role="option" aria-selected={sel} aria-disabled={o.disabled || undefined} onMouseEnter={() => setHi(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => !o.disabled && choose(o)} className={cx('flex items-center gap-2 px-3 text-start cursor-pointer select-none', size === 'sm' ? 'py-1 text-xs' : 'py-1.5 text-sm', hi === i && 'bg-surface-2', sel && 'text-primary font-medium', o.disabled && 'opacity-40 cursor-not-allowed')}>
            {o.icon && <span className="shrink-0 text-muted">{o.icon}</span>}<span className="flex-1 min-w-0"><span className="block truncate">{o.label}</span>{o.sub && <span className="block text-xs text-muted truncate">{o.sub}</span>}</span>{sel && <Check size={13} className="shrink-0" />}
          </div>) })}
      </div>
    </div>
  )
  return (
    <>
      <button ref={trigRef} type="button" id={id} title={title ?? selected?.label} disabled={disabled} autoFocus={autoFocus} aria-haspopup="listbox" aria-expanded={open} aria-label={rest['aria-label']} aria-required={required || undefined} data-testid={rest['data-testid']} data-value={current} onClick={() => !disabled && setOpen((o) => !o)} onKeyDown={onTriggerKey} className={cx('input flex items-center gap-1.5 text-start', sizeCls, className)}>
        <span className={cx('flex-1 min-w-0 truncate', !selected && 'text-muted')}>{renderValue ? renderValue(selected) : selected ? selected.label : placeholder}</span>
        {clearable && selected && !disabled && <span role="button" aria-label="Clear" onClick={(e) => { e.stopPropagation(); choose(null) }} className="text-muted hover:text-ink shrink-0"><X size={13} /></span>}
        <ChevronDown size={14} className={cx('text-muted shrink-0 transition-transform', open && 'rotate-180')} />
      </button>
      {name && <input type="hidden" name={name} value={current} />}
      {open && !mobile && createPortal(<div className="fixed z-[90]" style={{ top: pos.top, bottom: pos.bottom, left: pos.left, right: pos.right }}>{list}</div>, document.body)}
      {open && mobile && createPortal(<div className="fixed inset-x-0 top-0 h-dvh z-[90] flex items-end"><div className="absolute inset-0 bg-black/40" onClick={close} /><div data-popselect className="relative w-full bg-surface rounded-t-hbc-lg border-t border-line pb-[env(safe-area-inset-bottom)] flyout-in"><div className="px-4 pt-3 pb-1 text-xs text-muted">{rest['aria-label'] ?? placeholder}</div>{list}</div></div>, document.body)}
    </>
  )
}
