import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Maximize2, Minus, Plus, RotateCcw, X, ZoomIn } from 'lucide-react'
import { cx } from '@/lib/format'
import { useEscape, useOverlayStack } from './Popover'

/** Click-to-zoom image viewer · wheel / pinch / buttons zoom, drag to pan, ←/→ between images, Esc closes. */
export function ImageLightbox({ images, index = 0, open, onClose, title }: { images: string[]; index?: number; open: boolean; onClose: () => void; title?: ReactNode }) {
  const [i, setI] = useState(index)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null)
  const pinch = useRef<number | null>(null)
  const isTop = useOverlayStack('lightbox', open)
  useEscape(onClose, open, isTop)
  useEffect(() => { if (open) { setI(index); setZoom(1); setPan({ x: 0, y: 0 }) } }, [open, index])
  useEffect(() => { if (!open) return; const fn = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') next(1); else if (e.key === 'ArrowLeft') next(-1); else if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(6, z * 1.25)); else if (e.key === '-') setZoom((z) => Math.max(1, z / 1.25)); else if (e.key === '0') reset() }; window.addEventListener('keydown', fn); return () => window.removeEventListener('keydown', fn) }, [open, images.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const stageRef = useRef<HTMLDivElement>(null)
  useEffect(() => { const el = stageRef.current; if (!el || !open) return; const fn = (e: WheelEvent) => { e.preventDefault(); setZoom((z) => Math.min(6, Math.max(1, z * (e.deltaY < 0 ? 1.15 : 1 / 1.15)))) }; el.addEventListener('wheel', fn, { passive: false }); return () => el.removeEventListener('wheel', fn) }, [open, i])
  if (!open || !images.length) return null
  const next = (d: number) => { setI((x) => (x + d + images.length) % images.length); reset() }
  const reset = () => { setZoom(1); setPan({ x: 0, y: 0 }) }
  return createPortal(
    <div className="fixed inset-0 z-[125] bg-black/90 flex flex-col select-none" role="dialog" aria-modal="true" aria-label="Image viewer" data-testid="lightbox" onClick={onClose}>
      <div className="flex items-center gap-2 px-3 py-2 text-white/90 text-sm" onClick={(e) => e.stopPropagation()}>
        <span className="truncate flex-1">{title}{images.length > 1 && <span className="opacity-70"> · {i + 1} / {images.length}</span>}</span>
        <button type="button" onClick={() => setZoom((z) => Math.max(1, z / 1.25))} className="btn btn-ghost btn-icon-sm text-white" aria-label="Zoom out"><Minus size={14} /></button>
        <span className="num text-xs w-12 text-center" data-testid="lightbox-zoom">{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={() => setZoom((z) => Math.min(6, z * 1.25))} className="btn btn-ghost btn-icon-sm text-white" aria-label="Zoom in"><Plus size={14} /></button>
        <button type="button" onClick={reset} className="btn btn-ghost btn-icon-sm text-white" aria-label="Reset zoom"><RotateCcw size={14} /></button>
        <button type="button" onClick={() => document.fullscreenElement ? document.exitFullscreen() : (document.querySelector('[data-testid="lightbox"]') as HTMLElement | null)?.requestFullscreen?.()} className="btn btn-ghost btn-icon-sm text-white" aria-label="Full screen"><Maximize2 size={14} /></button>
        <button type="button" onClick={onClose} className="btn btn-ghost btn-icon-sm text-white" aria-label="Close"><X size={16} /></button>
      </div>
      <div ref={stageRef} className="flex-1 min-h-0 relative overflow-hidden touch-none" onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => { if (zoom > 1) { drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } }}
        onPointerMove={(e) => { if (drag.current) setPan({ x: drag.current.px + (e.clientX - drag.current.x), y: drag.current.py + (e.clientY - drag.current.y) }) }}
        onPointerUp={() => { drag.current = null }}
        onTouchStart={(e) => { if (e.touches.length === 2) { const [a, b] = [e.touches[0]!, e.touches[1]!]; pinch.current = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) } }}
        onTouchMove={(e) => { if (e.touches.length === 2 && pinch.current) { const [a, b] = [e.touches[0]!, e.touches[1]!]; const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); setZoom((z) => Math.min(6, Math.max(1, z * (d / pinch.current!)))); pinch.current = d } }}
        onTouchEnd={() => { pinch.current = null }}
        onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 2.5))}>
        <img src={images[i]} alt="" draggable={false} className={cx('absolute top-1/2 left-1/2 max-w-[92vw] max-h-[82vh] object-contain transition-transform duration-75', zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in')} style={{ transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px)) scale(${zoom})` }} />
        {images.length > 1 && <><button type="button" onClick={() => next(-1)} className="absolute start-3 top-1/2 -translate-y-1/2 btn btn-ghost btn-icon text-white bg-black/40" aria-label="Previous image"><ChevronLeft size={20} /></button><button type="button" onClick={() => next(1)} className="absolute end-3 top-1/2 -translate-y-1/2 btn btn-ghost btn-icon text-white bg-black/40" aria-label="Next image"><ChevronRight size={20} /></button></>}
      </div>
      {images.length > 1 && <div className="flex gap-1 justify-center p-2" onClick={(e) => e.stopPropagation()}>{images.map((src, k) => <button key={k} type="button" onClick={() => { setI(k); reset() }} className={cx('w-12 h-12 rounded overflow-hidden border-2', k === i ? 'border-white' : 'border-transparent opacity-60')}><img src={src} alt="" className="w-full h-full object-cover" /></button>)}</div>}
    </div>,
    document.body,
  )
}

/** Thumbnail that opens the lightbox on click (RAW-10 §4 click-to-zoom). */
export function ZoomableImage({ src, images, alt = '', className, title, size = 48, rounded = 'rounded-hbc-sm' }: { src: string; images?: string[]; alt?: string; className?: string; title?: ReactNode; size?: number | string; rounded?: string }) {
  const [open, setOpen] = useState(false)
  const all = images && images.length ? images : [src]
  return (
    <>
      <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(true) }} className={cx('zoomable relative overflow-hidden shrink-0 bg-surface-2 border border-line group/img', rounded, className)} style={{ width: size, height: size }} aria-label="Zoom image" data-testid="zoomable">
        <img src={src} alt={alt} className="w-full h-full object-cover" loading="lazy" draggable={false} />
        <span className="absolute inset-0 grid place-items-center bg-black/0 group-hover/img:bg-black/25 transition-colors"><ZoomIn size={14} className="text-white opacity-0 group-hover/img:opacity-100" /></span>
      </button>
      <ImageLightbox images={all} index={Math.max(0, all.indexOf(src))} open={open} onClose={() => setOpen(false)} title={title} />
    </>
  )
}
