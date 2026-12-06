import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cx } from '@/lib/format'
import { MenuList, useEscape, useOverlayStack, type MenuItem } from './Popover'
import { useDismiss } from '@/lib/dismiss'

/* ───────── Imperative context-menu store (single host) ───────── */
interface MenuState { x: number; y: number; items: MenuItem[]; title?: ReactNode; key: number }
let state: MenuState | null = null
const listeners = new Set<() => void>()
let key = 0
let openedAt = 0
function set(next: MenuState | null) { state = next; listeners.forEach((l) => l()) }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const get = () => state

/** Open a context menu at a pointer position (or at an element) with the given items. Works from table rows, cards, tabs, blocks. */
export function openContextMenu(e: { clientX: number; clientY: number; preventDefault?: () => void; stopPropagation?: () => void } | HTMLElement, items: MenuItem[], title?: ReactNode) {
  if (!items.length) return
  openedAt = Date.now()
  if (e instanceof HTMLElement) { const r = e.getBoundingClientRect(); set({ x: r.left, y: r.bottom + 4, items, title, key: ++key }); return }
  e.preventDefault?.(); e.stopPropagation?.()
  set({ x: e.clientX, y: e.clientY, items, title, key: ++key })
}
export const closeContextMenu = () => set(null)
export const contextMenusEnabled = () => typeof document !== 'undefined' && document.documentElement.dataset.ctxmenu !== 'off'

/** Mount once near the app root. Renders the active context menu; closes on outside click, Esc, scroll, resize. */
export function ContextMenuHost() {
  const s = useSyncExternalStore(subscribe, get, get)
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const open = !!s
  const isTop = useOverlayStack('ctxmenu', open)
  useEscape(closeContextMenu, open, isTop)
  useDismiss([ref], closeContextMenu, open, { guardMs: 80 })
  useLayoutEffect(() => {
    if (!s || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    const rtl = document.documentElement.dir === 'rtl'
    let left = rtl ? s.x - r.width : s.x
    let top = s.y
    if (left + r.width > window.innerWidth - 6) left = Math.max(6, window.innerWidth - r.width - 6)
    if (left < 6) left = 6
    if (top + r.height > window.innerHeight - 6) top = Math.max(6, s.y - r.height)
    setPos({ top, left })
    const first = ref.current.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)'); first?.focus({ preventScroll: true })
  }, [s])
  useEffect(() => {
    if (!open) return
    // guards: a right-click that opens a menu also emits mousedown (and focus() can emit a scroll) in the same gesture — never let those close the menu we just opened
    const scroll = (e: Event) => { if (Date.now() - openedAt < 400) return; if (ref.current && e.target instanceof Node && ref.current.contains(e.target)) return; closeContextMenu() }
    const any = () => { if (Date.now() - openedAt < 400) return; closeContextMenu() }
    window.addEventListener('scroll', scroll, true); window.addEventListener('resize', any); window.addEventListener('blur', any)
    return () => { window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', any); window.removeEventListener('blur', any) }
  }, [open])
  const onKey = (e: React.KeyboardEvent) => {
    if (!ref.current) return
    const items = Array.from(ref.current.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)'))
    const i = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus() }
    if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus() }
    if (e.key === 'Home') { e.preventDefault(); items[0]?.focus() }
    if (e.key === 'End') { e.preventDefault(); items[items.length - 1]?.focus() }
  }
  if (!s) return null
  return createPortal(
    <div key={s.key} ref={ref} role="menu" aria-label="Context menu" data-testid="context-menu" onKeyDown={onKey} onContextMenu={(e) => e.preventDefault()} className="fixed z-[115] flyout flyout-in min-w-[200px] max-w-[320px] overflow-hidden" style={{ top: pos.top, left: pos.left, '--flyout-origin': 'top left' } as React.CSSProperties}>
      {s.title && <div className="px-3 pt-2 pb-1 text-xs text-muted truncate border-b border-line/60">{s.title}</div>}
      <MenuList items={s.items} close={closeContextMenu} />
    </div>,
    document.body,
  )
}

/** Declarative wrapper: right-click (or long-press on touch) anywhere inside opens the menu. */
export function ContextMenu({ items, children, title, className, disabled, as: Tag = 'div' }: { items: MenuItem[] | (() => MenuItem[]); children: ReactNode; title?: ReactNode; className?: string; disabled?: boolean; as?: 'div' | 'span' | 'tr' | 'li' }) {
  const press = useRef<number | undefined>(undefined)
  const resolve = () => (typeof items === 'function' ? items() : items)
  const Comp = Tag as unknown as 'div'
  return (
    <Comp className={cx('contents', className)} onContextMenu={(e) => { if (disabled || !contextMenusEnabled()) return; openContextMenu(e, resolve(), title) }}
      onTouchStart={(e) => { if (disabled) return; const t = e.touches[0]; if (!t) return; const x = t.clientX, y = t.clientY; press.current = window.setTimeout(() => openContextMenu({ clientX: x, clientY: y }, resolve(), title), 520) }}
      onTouchEnd={() => window.clearTimeout(press.current)} onTouchMove={() => window.clearTimeout(press.current)}>
      {children}
    </Comp>
  )
}
