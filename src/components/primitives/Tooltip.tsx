import { registerDismiss } from '@/lib/dismiss'
import { cloneElement, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { HelpCircle, Info } from 'lucide-react'
import { cx } from '@/lib/format'

type Side = 'top' | 'bottom' | 'start' | 'end'
interface Pos { top: number; left: number; side: Side }
const GAP = 8
function place(anchor: DOMRect, tip: { width: number; height: number }, want: Side): Pos {
  const rtl = document.documentElement.dir === 'rtl'
  const vw = window.innerWidth, vh = window.innerHeight
  const physical = (s: Side): 'top' | 'bottom' | 'left' | 'right' => (s === 'start' ? (rtl ? 'right' : 'left') : s === 'end' ? (rtl ? 'left' : 'right') : s)
  const order: Side[] = [want, want === 'top' ? 'bottom' : want === 'bottom' ? 'top' : want === 'start' ? 'end' : 'start', 'top', 'bottom']
  for (const s of order) {
    const p = physical(s)
    let top = 0, left = 0
    if (p === 'top') { top = anchor.top - tip.height - GAP; left = anchor.left + anchor.width / 2 - tip.width / 2 }
    if (p === 'bottom') { top = anchor.bottom + GAP; left = anchor.left + anchor.width / 2 - tip.width / 2 }
    if (p === 'left') { top = anchor.top + anchor.height / 2 - tip.height / 2; left = anchor.left - tip.width - GAP }
    if (p === 'right') { top = anchor.top + anchor.height / 2 - tip.height / 2; left = anchor.right + GAP }
    const fits = top >= 4 && left >= 4 && top + tip.height <= vh - 4 && left + tip.width <= vw - 4
    if (fits) return { top, left, side: s }
  }
  return { top: Math.min(Math.max(4, anchor.bottom + GAP), vh - tip.height - 4), left: Math.min(Math.max(4, anchor.left), vw - tip.width - 4), side: 'bottom' }
}

/**
 * Tooltip · appears after a short delay on hover or keyboard focus, portalled so it never clips inside scrollers,
 * auto-flips to stay on screen, RTL-aware, pointer-transparent. Wrap any focusable element; adds aria-describedby.
 * Rich content allowed (`content` may be a node); `shortcut` renders a kbd hint.
 */
export function Tooltip({ content, children, side = 'top', delay, shortcut, disabled, className, wide }: { content: ReactNode; children: ReactElement; side?: Side; delay?: number; shortcut?: string; disabled?: boolean; className?: string; wide?: boolean }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<Pos | null>(null)
  const anchorRef = useRef<HTMLElement | null>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const ms = delay ?? Number(document.documentElement.dataset.tooltipDelay ?? 350)
  const show = useCallback(() => { if (disabled || !content) return; window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(true), ms) }, [ms, disabled, content])
  const hide = useCallback(() => { window.clearTimeout(timer.current); setOpen(false) }, [])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => { if (!open) return; const fn = (e: KeyboardEvent) => { if (e.key === 'Escape') hide() }; window.addEventListener('keydown', fn); window.addEventListener('scroll', hide, true); return () => { window.removeEventListener('keydown', fn); window.removeEventListener('scroll', hide, true) } }, [open, hide])
  useLayoutEffect(() => { if (!open || !anchorRef.current || !tipRef.current) return; setPos(place(anchorRef.current.getBoundingClientRect(), tipRef.current.getBoundingClientRect(), side)) }, [open, side, content])
  if (!isValidElement(children)) return children
  const child = children as ReactElement<Record<string, unknown>>
  const childProps = child.props
  const trigger = cloneElement(child, {
    ref: (el: HTMLElement | null) => { anchorRef.current = el; const r = (child as unknown as { ref?: unknown }).ref ?? (childProps.ref as unknown); if (typeof r === 'function') r(el); else if (r && typeof r === 'object') (r as { current: HTMLElement | null }).current = el },
    onMouseEnter: (e: React.MouseEvent) => { show(); (childProps.onMouseEnter as ((e: React.MouseEvent) => void) | undefined)?.(e) },
    onMouseLeave: (e: React.MouseEvent) => { hide(); (childProps.onMouseLeave as ((e: React.MouseEvent) => void) | undefined)?.(e) },
    onFocus: (e: React.FocusEvent) => { show(); (childProps.onFocus as ((e: React.FocusEvent) => void) | undefined)?.(e) },
    onBlur: (e: React.FocusEvent) => { hide(); (childProps.onBlur as ((e: React.FocusEvent) => void) | undefined)?.(e) },
    onPointerDown: (e: React.PointerEvent) => { hide(); (childProps.onPointerDown as ((e: React.PointerEvent) => void) | undefined)?.(e) },
    'aria-describedby': open ? id : (childProps['aria-describedby'] as string | undefined),
  })
  return (
    <>
      {trigger}
      {open && typeof document !== 'undefined' && createPortal(
        <div ref={tipRef} id={id} role="tooltip" data-side={pos?.side ?? side} className={cx('fixed z-[120] pointer-events-none flyout flyout-in px-2.5 py-1.5 text-xs leading-snug text-ink', wide ? 'max-w-[320px]' : 'max-w-[240px]', className)} style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, visibility: pos ? 'visible' : 'hidden' }}>
          <span className="flex items-start gap-2">{typeof content === 'string' ? <span>{content}</span> : content}{shortcut && <kbd className="kbd shrink-0 mt-px">{shortcut}</kbd>}</span>
        </div>,
        document.body,
      )}
    </>
  )
}

/** Small (i)/(?) icon that opens an explanatory tooltip on hover/focus and a sticky popover on click (touch friendly). */
export function InfoHint({ text, title, kind = 'help', className, size = 13, children }: { text?: ReactNode; title?: ReactNode; kind?: 'help' | 'info'; className?: string; size?: number; children?: ReactNode }) {
  const [pinned, setPinned] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<Pos | null>(null)
  const popRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (!pinned || !ref.current || !popRef.current) return; setPos(place(ref.current.getBoundingClientRect(), popRef.current.getBoundingClientRect(), 'bottom')) }, [pinned])
  useEffect(() => { if (!pinned) return; const off = registerDismiss({ inside: (t) => !!popRef.current?.contains(t) || t === ref.current || !!ref.current?.contains(t), close: () => setPinned(false), transient: false }); const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPinned(false) }; window.addEventListener('keydown', esc); return () => { off(); window.removeEventListener('keydown', esc) } }, [pinned])
  const Icon = kind === 'help' ? HelpCircle : Info
  const body = <span className="flex flex-col gap-1">{title && <span className="font-medium text-ink">{title}</span>}{text && <span className="text-muted">{text}</span>}{children}</span>
  return (
    <>
      <Tooltip content={body} disabled={pinned} wide><button ref={ref} type="button" aria-label={typeof title === 'string' ? title : 'More information'} aria-expanded={pinned} onClick={(e) => { e.stopPropagation(); e.preventDefault(); setPinned((p) => !p) }} className={cx('inline-flex items-center justify-center rounded-full text-muted hover:text-primary focus-visible:text-primary transition-colors', className)}><Icon size={size} /></button></Tooltip>
      {pinned && createPortal(<div ref={popRef} role="dialog" className="fixed z-[120] flyout flyout-in p-3 text-xs leading-relaxed max-w-[320px] text-ink" style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, visibility: pos ? 'visible' : 'hidden' }}>{body}</div>, document.body)}
    </>
  )
}
