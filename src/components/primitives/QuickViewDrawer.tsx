import { isFloatingTarget, registerDismiss } from '@/lib/dismiss'
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, m } from 'motion/react'
import { cx } from '@/lib/format'
import { useIsMobile } from '@/lib/hooks'
import { presets, useMotionPolicy } from '@/theme/motion'
import { useTheme } from '@/theme/ThemeProvider'
import { GuardBar, useOverlayFocus, useOverlayGuard } from './overlayGuard'
import { useEscape, useOverlayStack } from './Popover'
import { WindowControls } from './WindowChrome'
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react'
import { Tooltip } from './Tooltip'
import { SectionsControlCtx } from './sectionsControl'

export interface QuickViewDrawerProps {
  open: boolean; title: ReactNode; subtitle?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; headerActions?: ReactNode
  width?: 'sm' | 'md' | 'lg' | 'xl' | number; side?: 'end' | 'start'; dirty?: boolean; dirtyMessage?: string; index?: number; className?: string; noPad?: boolean; closeOnOutside?: boolean
  /** Drag the inner edge to resize (width persists under `id`); maximize to full width; open-as-tab / pop-out hooks. */
  resizable?: boolean; maximizable?: boolean; id?: string; onOpenAsTab?: () => void; onPopOut?: () => void; icon?: ReactNode; testId?: string
}
const WIDTH = { sm: 440, md: 600, lg: 800, xl: 1080 }
const LS = (id: string) => `hbc.drawer.${id}`
/** Host-provided defaults for the header controls (open-as-tab / pop-out) so every connected-workspace drawer gets them without prop drilling. */
export const DrawerChromeContext = createContext<{ onOpenAsTab?: () => void; onPopOut?: () => void } | null>(null)

/** 200 ms slide-over (speed-policy scaled), stackable, RTL-aware, Esc + outside click with unsaved guard, resizable + maximizable. */
export function QuickViewDrawer({ open, title, subtitle, onClose, children, footer, headerActions, width = 'md', side = 'end', dirty, dirtyMessage, index = 0, className, noPad, closeOnOutside = true, resizable = true, maximizable = true, id: drawerId, onOpenAsTab, onPopOut, icon, testId }: QuickViewDrawerProps) {
  const id = useId()
  const mobile = useIsMobile()
  const { dir } = useTheme()
  const chrome = useContext(DrawerChromeContext)
  const openAsTab = onOpenAsTab ?? chrome?.onOpenAsTab
  const popOut = onPopOut ?? chrome?.onPopOut
  const { durations } = useMotionPolicy()
  const rootRef = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const { guardOpen, attemptClose, confirmDiscard, cancelDiscard } = useOverlayGuard(dirty, onClose)
  const isTop = useOverlayStack(id, open)
  useEscape(attemptClose, open, isTop)
  // RAW-19: empty-area closing goes through the shared dismiss layer too (top-most overlay only), so it never depends on the backdrop element receiving the event
  useEffect(() => { if (!open || !closeOnOutside) return; return registerDismiss({ label: 'drawer', inside: (t) => !isTop() || !!panelRef.current?.contains(t) || isFloatingTarget(t, rootRef.current), close: attemptClose, holds: () => !!dirty, transient: false }) }, [open, closeOnOutside, isTop, attemptClose, dirty])
  useOverlayFocus(open, panelRef)
  const physicalEnd = (side === 'end') !== (dir === 'rtl')
  const base = typeof width === 'number' ? width : WIDTH[width]
  const key = drawerId ?? (typeof width === 'string' ? `w-${width}` : 'custom')
  const [w, setW] = useState<number>(() => { try { const v = localStorage.getItem(LS(key)); return v ? Number(v) : base } catch { return base } })
  const [max, setMax] = useState(false)
  const drag = useRef<{ px: number; w: number } | null>(null)
  const manual = useRef<boolean>((() => { try { return localStorage.getItem(LS(key)) !== null } catch { return false } })())
  const bodyRef = useRef<HTMLDivElement>(null)
  useEffect(() => { if (!open) setMax(false) }, [open])
  // collapse / expand every Section in the body at once (the toggle appears when the body has 2+ collapsible sections)
  const [secCount, setSecCount] = useState(0); const [secVersion, setSecVersion] = useState(0); const [secOpen, setSecOpen] = useState(true)
  useEffect(() => { if (open) { setSecOpen(true); setSecVersion(0) } }, [open])
  const sectionsCtl = useMemo(() => ({ register: () => { setSecCount((n) => n + 1); return () => setSecCount((n) => Math.max(0, n - 1)) }, version: secVersion, open: secOpen }), [secVersion, secOpen])
  // Auto-size to content: a body wider than the drawer (lines table, wide grid) grows the drawer — up to the viewport — unless the
  // user has sized this drawer by hand (their width wins; double-click the handle to return to auto).
  useEffect(() => {
    if (!open || mobile || max) return
    const el = bodyRef.current; if (!el) return
    let raf = 0
    const fit = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (manual.current || !bodyRef.current) return; const need = bodyRef.current.scrollWidth - bodyRef.current.clientWidth; if (need > 4) setW((cur) => Math.min(window.innerWidth - 48, cur + need + 8)) }) }
    fit()
    const ro = new ResizeObserver(fit); ro.observe(el)
    const mo = new MutationObserver(fit); mo.observe(el, { childList: true, subtree: true })
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect() }
  }, [open, mobile, max])
  const [isResizing, setIsResizing] = useState(false)
  const wRef = useRef(w)
  wRef.current = w
  const onDown = (e: React.PointerEvent) => { if (!resizable || mobile || max) return; drag.current = { px: e.clientX, w }; setIsResizing(true); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return
    const delta = (e.clientX - d.px) * (physicalEnd ? -1 : 1)
    const newW = Math.min(window.innerWidth - 48, Math.max(320, d.w + delta))
    // Direct DOM width update during drag to prevent 60-120fps React re-render thrashing (RAW-21)
    if (panelRef.current) {
      panelRef.current.style.width = `${newW}px`
    }
    wRef.current = newW
  }
  const onUp = (e?: React.PointerEvent) => {
    if (drag.current) {
      manual.current = true
      const finalW = wRef.current || w
      setW(finalW)
      try { localStorage.setItem(LS(key), String(finalW)) } catch { /* ignore */ }
    }
    drag.current = null
    setIsResizing(false)
    if (e) try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId) } catch { /* ignore */ }
  }
  const resetWidth = () => { manual.current = false; try { localStorage.removeItem(LS(key)) } catch { /* ignore */ } setW(base) }
  const onKeyResize = (e: React.KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const dir = (e.key === 'ArrowRight') !== physicalEnd ? 1 : -1; setW((x) => Math.min(window.innerWidth - 48, Math.max(320, x + 24 * dir))) } }
  const effective = mobile ? 'calc(100vw - 32px)' : max ? `calc(100vw - ${24 + index * 14}px)` : Math.min(w, window.innerWidth - 48)
  return createPortal(
    <AnimatePresence>
      {open && (
        <m.div ref={rootRef} key={id} {...presets.fade} exit={{ opacity: 0, transition: { duration: durations.exit.scale } }} transition={{ duration: durations.scale }} className="fixed inset-0" style={{ zIndex: 50 + index }} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} data-testid={testId}>
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px]" data-testid="drawer-backdrop" onMouseDown={() => closeOnOutside && attemptClose()} />
          <m.div ref={panelRef} {...(physicalEnd ? presets.drawerEnd : presets.drawerStart)} exit={{ ...(physicalEnd ? presets.drawerEnd : presets.drawerStart).exit, transition: { duration: durations.exit.drawer } }} transition={isResizing ? { duration: 0 } : { duration: durations.drawer }} data-max={max || undefined} data-drawer-panel=""
            className={cx('absolute top-0 bottom-0 bg-surface border-line shadow-hbc-lg flex flex-col', isResizing && 'dragging-smooth', physicalEnd ? 'right-0 border-l' : 'left-0 border-r', className)}
            style={{ width: effective, transition: isResizing ? 'none !important' : undefined, willChange: isResizing ? 'width' : undefined, userSelect: isResizing ? 'none' : undefined, [physicalEnd ? 'marginRight' : 'marginLeft']: index * 14 }}>
            {resizable && !mobile && !max && <div role="separator" aria-orientation="vertical" aria-label="Resize drawer" tabIndex={0} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onKeyDown={onKeyResize} onDoubleClick={resetWidth} title="Drag to resize · double-click for automatic width" className={cx('absolute top-0 bottom-0 w-2 cursor-col-resize z-20 group touch-none', physicalEnd ? '-left-1' : '-right-1')}><span className="absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 h-10 w-1 rounded-full bg-line group-hover:bg-primary group-focus-visible:bg-primary transition-colors" /></div>}
            <div className="flex items-start gap-2 px-4 py-3 border-b border-line" style={mobile ? { touchAction: 'pan-y' } : undefined} onPointerDown={(e) => { if (mobile) swipe.current = { x: e.clientX, y: e.clientY } }} onPointerMove={(e) => { const sw = swipe.current; if (!sw) return; const dx = e.clientX - sw.x, dy = Math.abs(e.clientY - sw.y); if (dy > 40) { swipe.current = null; return } if ((physicalEnd ? dx : -dx) > 60) { swipe.current = null; attemptClose() } }} onPointerUp={() => { swipe.current = null }} onPointerCancel={() => { swipe.current = null }} data-swipe-close={mobile ? 'true' : undefined}>
              {icon && <span className="mt-0.5 text-muted shrink-0">{icon}</span>}
              <div className="flex-1 min-w-0"><div id={`${id}-title`} className="font-semibold text-base leading-snug break-words line-clamp-2">{title}</div>{subtitle && <div className="text-xs text-muted mt-0.5 line-clamp-2">{subtitle}</div>}</div>
              {secCount >= 2 && <Tooltip content={secOpen ? 'Collapse all sections' : 'Expand all sections'}><button type="button" onClick={() => { setSecOpen((o) => !o); setSecVersion((v) => v + 1) }} className="btn btn-ghost btn-icon-sm" aria-label={secOpen ? 'Collapse all sections' : 'Expand all sections'} data-testid="sections-toggle">{secOpen ? <ChevronsDownUp size={14} /> : <ChevronsUpDown size={14} />}</button></Tooltip>}
              {headerActions}
              <WindowControls mode={max ? 'maximized' : 'normal'} onToggleMax={maximizable && !mobile ? () => setMax((m) => !m) : undefined} onOpenAsTab={openAsTab} onPopOut={!mobile ? popOut : undefined} onClose={attemptClose} />
            </div>
            <GuardBar open={guardOpen} message={dirtyMessage} onDiscard={confirmDiscard} onKeep={cancelDiscard} />
            <div ref={bodyRef} className={cx('flex-1 overflow-y-auto overflow-x-auto overscroll-contain min-h-0', !noPad && 'p-4')}><SectionsControlCtx.Provider value={sectionsCtl}>{children}</SectionsControlCtx.Provider></div>
            {footer && <div className={cx('border-t border-line px-4 py-3 bg-surface-2/60 flex items-center gap-2 flex-wrap', mobile && 'pb-[max(0.75rem,env(safe-area-inset-bottom))]')}>{footer}</div>}
          </m.div>
        </m.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
