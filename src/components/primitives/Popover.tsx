import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, m } from 'motion/react'
import { MoreVertical } from 'lucide-react'
import { cx } from '@/lib/format'
import { useIsMobile, useOutsideClick } from '@/lib/hooks'
import { presets } from '@/theme/motion'

/* ───────── Overlay stack: Esc closes only the top-most overlay ───────── */
const stack: string[] = []
export function useOverlayStack(id: string, open: boolean) {
  useEffect(() => { if (!open) return; stack.push(id); return () => { const i = stack.lastIndexOf(id); if (i >= 0) stack.splice(i, 1) } }, [id, open])
  return useCallback(() => stack[stack.length - 1] === id, [id])
}
export function useEscape(onClose: () => void, enabled: boolean, isTop?: () => boolean) {
  useEffect(() => {
    if (!enabled) return
    const fn = (e: KeyboardEvent) => { if (e.key === 'Escape' && (!isTop || isTop())) { e.stopPropagation(); onClose() } }
    window.addEventListener('keydown', fn, true)
    return () => window.removeEventListener('keydown', fn, true)
  }, [onClose, enabled, isTop])
}

/* ───────── Popover (portal, auto-positioned, RTL-aware) ───────── */
let popId = 0
export function Popover({ trigger, children, align = 'start', open: ctrlOpen, onOpenChange, className, width, closeOnClick = true, sheetOnMobile = true, title }: { trigger: (p: { open: boolean; toggle: () => void }) => ReactNode; children: ReactNode | ((close: () => void) => ReactNode); align?: 'start' | 'end'; open?: boolean; onOpenChange?: (o: boolean) => void; className?: string; width?: number; closeOnClick?: boolean; sheetOnMobile?: boolean; title?: ReactNode }) {
  const mobile = useIsMobile()
  const sheet = mobile && sheetOnMobile && document.documentElement.dataset.sheets !== 'off'
  const [inner, setInner] = useState(false)
  const open = ctrlOpen ?? inner
  const [id] = useState(() => `pop-${++popId}`)
  const setOpen = useCallback((o: boolean) => { setInner(o); onOpenChange?.(o) }, [onOpenChange])
  const tRef = useRef<HTMLSpanElement>(null)
  const pRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left?: number; right?: number; maxH: number }>({ top: 0, maxH: 400 })
  useLayoutEffect(() => {
    if (!open || !tRef.current) return
    const r = tRef.current.getBoundingClientRect()
    const rtl = document.documentElement.dir === 'rtl'
    const below = window.innerHeight - r.bottom
    const openUp = below < 260 && r.top > below
    const alignEnd = align === 'end' ? !rtl : rtl
    const w = width ?? 240
    const horiz = alignEnd ? { right: Math.max(8, window.innerWidth - r.right) } : { left: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) }
    setPos({ ...horiz, ...(openUp ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }), maxH: Math.max(160, (openUp ? r.top : below) - 16) })
  }, [open, align, width])
  const isTop = useOverlayStack(id, open)
  useOutsideClick(pRef, () => setOpen(false), open, [tRef])
  useEscape(() => setOpen(false), open, isTop)
  const close = () => setOpen(false)
  return (
    <>
      <span ref={tRef} className="inline-flex max-w-full">{trigger({ open, toggle: () => setOpen(!open) })}</span>
      {createPortal(
        <AnimatePresence>
          {open && sheet && (
            <m.div key={id + '-sheet'} {...presets.fade} transition={{ duration: 0.12 }} className="fixed inset-0 z-[80] flex items-end" onClick={() => setOpen(false)}>
              <div className="absolute inset-0 bg-black/40" />
              <m.div ref={pRef} {...presets.sheet} transition={{ duration: 0.16 }} className={cx('relative w-full bg-surface rounded-t-hbc-lg border-t border-line shadow-hbc-lg max-h-[72vh] overflow-auto pb-[env(safe-area-inset-bottom)]', className)} onClick={(e) => { e.stopPropagation(); if (closeOnClick && typeof children !== 'function') setOpen(false) }}>
                <div className="mx-auto mt-2 mb-1 h-1 w-10 rounded-full bg-line" />{title && <div className="px-4 pb-1 text-xs text-muted">{title}</div>}
                {typeof children === 'function' ? children(close) : children}
              </m.div>
            </m.div>
          )}
          {open && !sheet && (
            <m.div key={id} ref={pRef} {...presets.pop} transition={{ duration: 0.12 }} className={cx('fixed z-[80] flyout flyout-in overflow-auto', className)} style={{ top: pos.top, bottom: pos.bottom, left: pos.left, right: pos.right, width, maxHeight: pos.maxH }} onClick={() => closeOnClick && typeof children !== 'function' && setOpen(false)}>
              {typeof children === 'function' ? children(close) : children}
            </m.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}

/* ───────── Menus ───────── */
export interface MenuItem { label: ReactNode; icon?: ReactNode; onClick?: () => void; danger?: boolean; divider?: boolean; disabled?: boolean; sub?: ReactNode; checked?: boolean; shortcut?: string }
export function MenuList({ items, close, dense }: { items: MenuItem[]; close?: () => void; dense?: boolean }) {
  return (
    <div className={cx('py-1', dense ? 'text-xs' : 'text-sm')} role="menu">
      {items.map((it, i) => it.divider ? <div key={i} className="border-t border-line my-1" /> : (
        <button key={i} type="button" role="menuitem" disabled={it.disabled} onClick={(e) => { e.stopPropagation(); it.onClick?.(); close?.() }} className={cx('w-full flex items-center gap-2 px-3 py-1.5 text-start hover:bg-surface-2 disabled:opacity-40', it.danger && 'text-danger')}>
          <span className="w-4 shrink-0 inline-flex justify-center text-muted">{it.icon}</span>
          <span className="flex-1 min-w-0"><span className="block truncate">{it.label}</span>{it.sub && <span className="block text-xs text-muted truncate">{it.sub}</span>}</span>
          {it.shortcut && <kbd className="kbd">{it.shortcut}</kbd>}
          {it.checked !== undefined && <span className={cx('w-2 h-2 rounded-full', it.checked ? 'bg-primary' : 'bg-line')} />}
        </button>
      ))}
    </div>
  )
}
/** ⋮ trigger + menu. */
export function Kebab({ items, align = 'end', trigger, className, size = 16, label = 'More actions', width = 232 }: { items: MenuItem[]; align?: 'start' | 'end'; trigger?: ReactNode; className?: string; size?: number; label?: string; width?: number }) {
  return (
    <Popover align={align} width={width} trigger={({ toggle }) => <button type="button" onClick={(e) => { e.stopPropagation(); toggle() }} className={cx('btn btn-ghost btn-icon-sm', className)} aria-label={label} title={label}>{trigger ?? <MoreVertical size={size} />}</button>}>
      {(close) => <MenuList items={items} close={close} />}
    </Popover>
  )
}
