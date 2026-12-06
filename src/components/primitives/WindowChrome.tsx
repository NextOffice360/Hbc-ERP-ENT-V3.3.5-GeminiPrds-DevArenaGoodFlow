import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronUp, Copy, Expand, ExternalLink, Maximize2, Minimize2, Minus, Shrink, X } from 'lucide-react'
import { cx } from '@/lib/format'
import { Tooltip } from './Tooltip'

/**
 * Window chrome for modals / drawers: drag by title bar, resize from any edge or corner, maximize / restore,
 * browser fullscreen, minimize to a tray chip, "open as tab" hook. Geometry persists per window id.
 */
export interface WinGeom { x: number; y: number; w: number; h: number }
export type WinMode = 'normal' | 'maximized' | 'fullscreen' | 'minimized'
const LS = (id: string) => `hbc.win.${id}`
const loadGeom = (id: string): WinGeom | null => { try { const raw = localStorage.getItem(LS(id)); return raw ? (JSON.parse(raw) as WinGeom) : null } catch { return null } }
const saveGeom = (id: string, g: WinGeom) => { try { localStorage.setItem(LS(id), JSON.stringify(g)) } catch { /* ignore */ } }
/** `h === 0` means "height follows the content" (capped at 92 vh) until the user resizes the window. */
const clampGeom = (g: WinGeom, min: { w: number; h: number }): WinGeom => {
  const vw = window.innerWidth, vh = window.innerHeight
  const auto = !g.h
  const w = Math.min(Math.max(min.w, g.w), vw - 16), h = auto ? 0 : Math.min(Math.max(min.h, g.h), vh - 16)
  const hh = auto ? Math.min(Math.round(vh * 0.5), vh - 16) : h
  return { w, h, x: Math.min(Math.max(8, g.x), vw - w - 8), y: Math.min(Math.max(8, g.y), vh - hh - 8) }
}

/* ───────── Minimized tray (module store + host) ───────── */
interface TrayItem { id: string; title: ReactNode; restore: () => void; close: () => void }
let tray: TrayItem[] = []
const trayListeners = new Set<() => void>()
const trayEmit = () => trayListeners.forEach((l) => l())
const subscribeTray = (l: () => void) => { trayListeners.add(l); return () => { trayListeners.delete(l) } }
const getTray = () => tray
function trayAdd(item: TrayItem) { tray = [...tray.filter((t) => t.id !== item.id), item]; trayEmit() }
function trayRemove(id: string) { if (tray.some((t) => t.id === id)) { tray = tray.filter((t) => t.id !== id); trayEmit() } }
/** Mount once near the root: chips for minimized windows (Windows taskbar-like), bottom end, above toasts. */
export function MinimizedTray() {
  const items = useSyncExternalStore(subscribeTray, getTray, getTray)
  if (!items.length) return null
  return createPortal(
    <div className="fixed bottom-2 end-3 z-[95] flex flex-wrap gap-1.5 justify-end max-w-[60vw]" data-testid="minimized-tray">
      {items.map((it) => <div key={it.id} className="flyout flex items-center gap-1 ps-2.5 pe-1 py-1 text-xs shadow-hbc-lg"><button type="button" onClick={it.restore} className="inline-flex items-center gap-1.5 max-w-[220px] hover:text-primary" title="Restore window"><ChevronUp size={12} /><span className="truncate">{it.title}</span></button><button type="button" onClick={it.close} className="btn btn-ghost btn-icon-sm" aria-label="Close window" title="Close"><X size={12} /></button></div>)}
    </div>,
    document.body,
  )
}

type Edge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
const EDGES: { e: Edge; cls: string; cursor: string }[] = [
  { e: 'n', cls: 'top-0 left-2 right-2 h-1.5', cursor: 'ns-resize' }, { e: 's', cls: 'bottom-0 left-2 right-2 h-1.5', cursor: 'ns-resize' }, { e: 'e', cls: 'right-0 top-2 bottom-2 w-1.5', cursor: 'ew-resize' }, { e: 'w', cls: 'left-0 top-2 bottom-2 w-1.5', cursor: 'ew-resize' },
  { e: 'ne', cls: 'top-0 right-0 w-3 h-3', cursor: 'nesw-resize' }, { e: 'nw', cls: 'top-0 left-0 w-3 h-3', cursor: 'nwse-resize' }, { e: 'se', cls: 'bottom-0 right-0 w-3 h-3', cursor: 'nwse-resize' }, { e: 'sw', cls: 'bottom-0 left-0 w-3 h-3', cursor: 'nesw-resize' },
]

export interface UseWindowOpts { id: string; enabled: boolean; open: boolean; defaultWidth: number; defaultHeight?: number; minWidth?: number; minHeight?: number; title: ReactNode; onClose: () => void; panelRef: React.RefObject<HTMLElement | null> }
export function useWindowChrome({ id, enabled, open, defaultWidth, defaultHeight, minWidth = 360, minHeight = 240, title, onClose, panelRef }: UseWindowOpts) {
  const [mode, setMode] = useState<WinMode>('normal')
  const [geom, setGeom] = useState<WinGeom | null>(null)
  const [dragging, setDragging] = useState(false)
  const start = useRef<{ px: number; py: number; g: WinGeom; edge?: Edge } | null>(null)
  const min = { w: minWidth, h: minHeight }
  // initial geometry (restored or centred) whenever the window opens
  useEffect(() => {
    if (!enabled || !open) return
    const saved = loadGeom(id)
    const vw = window.innerWidth, vh = window.innerHeight
    const w = saved?.w ?? Math.min(defaultWidth, vw - 32)
    const h = saved ? saved.h : defaultHeight ? Math.min(defaultHeight, vh - 32) : 0 // 0 = content height
    setGeom(clampGeom(saved ?? { x: Math.round((vw - w) / 2), y: Math.round((vh - (h || Math.round(vh * 0.5))) / 2), w, h }, min))
    setMode('normal')
    // content-height windows: centre vertically once the real height is known
    if (!h) requestAnimationFrame(() => { const ph = panelRef.current?.offsetHeight; if (ph) setGeom((g) => (g && !g.h ? { ...g, y: Math.max(8, Math.round((window.innerHeight - ph) / 2)) } : g)) })
  }, [enabled, open, id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!open) trayRemove(id) }, [open, id])
  useEffect(() => () => trayRemove(id), [id])
  const commit = useCallback((g: WinGeom) => { setGeom(g); saveGeom(id, g) }, [id])
  const onPointerDownTitle = (e: RPointerEvent) => { if (!enabled || mode !== 'normal' || !geom || e.button !== 0) return; if ((e.target as HTMLElement).closest('button, input, select, textarea, a')) return; start.current = { px: e.clientX, py: e.clientY, g: geom }; setDragging(true); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) }
  const onPointerDownEdge = (edge: Edge) => (e: RPointerEvent) => { if (!enabled || mode !== 'normal' || !geom) return; e.stopPropagation(); start.current = { px: e.clientX, py: e.clientY, g: { ...geom, h: geom.h || panelRef.current?.offsetHeight || min.h }, edge }; setDragging(true); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } // resizing turns a content-height window into a fixed one
  const rafId = useRef<number | null>(null)
  const onPointerMove = (e: RPointerEvent) => {
    const s = start.current; if (!s) return
    const dx = e.clientX - s.px, dy = e.clientY - s.py
    if (!s.edge) {
      // GPU-accelerated hardware drag without React render thrashing (RAW-21)
      if (panelRef.current) {
        panelRef.current.style.transform = `translate3d(${dx}px, ${dy}px, 0)`
      }
      return
    }
    // Edge resizing: throttle via requestAnimationFrame to avoid layout thrashing
    if (rafId.current) return
    rafId.current = requestAnimationFrame(() => {
      rafId.current = null
      if (!start.current) return
      let { x, y, w, h } = s.g
      if (s.edge!.includes('e')) w = s.g.w + dx
      if (s.edge!.includes('s')) h = s.g.h + dy
      if (s.edge!.includes('w')) { w = s.g.w - dx; x = s.g.x + dx }
      if (s.edge!.includes('n')) { h = s.g.h - dy; y = s.g.y + dy }
      if (w < min.w) { if (s.edge!.includes('w')) x = s.g.x + s.g.w - min.w; w = min.w }
      if (h < min.h) { if (s.edge!.includes('n')) y = s.g.y + s.g.h - min.h; h = min.h }
      setGeom(clampGeom({ x, y, w, h }, min))
    })
  }
  const onPointerUp = (e: RPointerEvent) => {
    if (start.current) {
      if (panelRef.current) {
        panelRef.current.style.transform = ''
      }
      const s = start.current
      const dx = e.clientX - s.px, dy = e.clientY - s.py
      const finalGeom = !s.edge
        ? clampGeom({ ...s.g, x: s.g.x + dx, y: s.g.y + dy }, min)
        : geom ?? s.g
      commit(finalGeom)
    }
    if (rafId.current) { cancelAnimationFrame(rafId.current); rafId.current = null }
    start.current = null
    setDragging(false)
  }
  const onDoubleClickTitle = () => { if (enabled) setMode((m) => (m === 'maximized' ? 'normal' : 'maximized')) }
  const toggleMax = () => setMode((m) => (m === 'maximized' ? 'normal' : 'maximized'))
  const toggleFullscreen = async () => {
    const el = panelRef.current
    if (!el) return
    try { if (document.fullscreenElement) { await document.exitFullscreen(); setMode('normal') } else { await el.requestFullscreen(); setMode('fullscreen') } } catch { setMode((m) => (m === 'fullscreen' ? 'normal' : 'fullscreen')) }
  }
  useEffect(() => { const fn = () => { if (!document.fullscreenElement) setMode((m) => (m === 'fullscreen' ? 'normal' : m)) }; document.addEventListener('fullscreenchange', fn); return () => document.removeEventListener('fullscreenchange', fn) }, [])
  const minimize = () => { setMode('minimized'); trayAdd({ id, title, restore: () => { setMode('normal'); trayRemove(id) }, close: () => { trayRemove(id); onClose() } }) }
  useEffect(() => { if (mode !== 'minimized') trayRemove(id) }, [mode, id])
  const style: CSSProperties | undefined = !enabled ? undefined : mode === 'maximized' || mode === 'fullscreen' ? { position: 'fixed', inset: mode === 'maximized' ? 8 : 0, width: 'auto', maxWidth: 'none', maxHeight: 'none', height: 'auto' } : geom ? { position: 'fixed', left: geom.x, top: geom.y, width: geom.w, height: geom.h || 'auto', maxWidth: 'none', maxHeight: geom.h ? 'none' : '92vh', ...(dragging ? { transition: 'none !important', willChange: 'left, top, width, height', userSelect: 'none' } : {}) } : undefined
  const edges = enabled && mode === 'normal' ? EDGES.map((ed) => <div key={ed.e} onPointerDown={onPointerDownEdge(ed.e)} onPointerMove={onPointerMove} onPointerUp={onPointerUp} className={cx('absolute z-20 touch-none', ed.cls)} style={{ cursor: ed.cursor }} aria-hidden />) : null
  return { mode, geom, dragging, style, edges, titleHandlers: enabled ? { onPointerDown: onPointerDownTitle, onPointerMove, onPointerUp, onDoubleClick: onDoubleClickTitle } : {}, toggleMax, toggleFullscreen, minimize, hidden: mode === 'minimized', restore: () => setMode('normal') }
}

/** Consistent header controls (minimize · maximize/restore · fullscreen · open-as-tab · pop-out · close) with tooltips + aria labels. */
export function WindowControls({ mode, onMinimize, onToggleMax, onToggleFullscreen, onOpenAsTab, onPopOut, onClose, compact, extra }: { mode?: WinMode; onMinimize?: () => void; onToggleMax?: () => void; onToggleFullscreen?: () => void; onOpenAsTab?: () => void; onPopOut?: () => void; onClose: () => void; compact?: boolean; extra?: ReactNode }) {
  const b = compact ? 'btn btn-ghost btn-icon-sm' : 'btn btn-ghost btn-icon-sm'
  const sz = 14
  return (
    <div className="flex items-center gap-0.5 shrink-0 -me-1" data-testid="window-controls">
      {extra}
      {onOpenAsTab && <Tooltip content="Open as a workspace tab" shortcut="Ctrl+Enter"><button type="button" onClick={onOpenAsTab} className={b} aria-label="Open as tab"><ExternalLink size={sz} /></button></Tooltip>}
      {onPopOut && <Tooltip content="Pop out to a separate window"><button type="button" onClick={onPopOut} className={b} aria-label="Pop out"><Copy size={sz} /></button></Tooltip>}
      {onMinimize && <Tooltip content="Minimize to tray (keeps your work)"><button type="button" onClick={onMinimize} className={b} aria-label="Minimize"><Minus size={sz} /></button></Tooltip>}
      {onToggleMax && <Tooltip content={mode === 'maximized' ? 'Restore size' : 'Maximize'} shortcut="dbl-click title"><button type="button" onClick={onToggleMax} className={b} aria-label={mode === 'maximized' ? 'Restore' : 'Maximize'}>{mode === 'maximized' ? <Minimize2 size={sz} /> : <Maximize2 size={sz} />}</button></Tooltip>}
      {onToggleFullscreen && <Tooltip content={mode === 'fullscreen' ? 'Exit full screen' : 'Full screen'} shortcut="F11"><button type="button" onClick={onToggleFullscreen} className={b} aria-label={mode === 'fullscreen' ? 'Exit full screen' : 'Full screen'}>{mode === 'fullscreen' ? <Shrink size={sz} /> : <Expand size={sz} />}</button></Tooltip>}
      <Tooltip content="Close" shortcut="Esc"><button type="button" onClick={onClose} className={cx(b, 'hover:bg-danger/10 hover:text-danger')} aria-label="Close (Esc)"><X size={16} /></button></Tooltip>
    </div>
  )
}
