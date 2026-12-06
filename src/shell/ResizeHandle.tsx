import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { cx } from '@/lib/format'

export interface ResizeHandleProps { axis?: 'x' | 'y'; value: number; min: number; max: number; onChange: (px: number) => void; onCommit?: (px: number) => void; onReset?: () => void; invert?: boolean; className?: string; label?: string; testId?: string }

/** Draggable divider (pointer events, keyboard arrows, double-click reset) with ARIA separator semantics. */
export function ResizeHandle({ axis = 'x', value, min, max, onChange, onCommit, onReset, invert, className, label = 'Resize', testId }: ResizeHandleProps) {
  const start = useRef<{ pos: number; value: number } | null>(null)
  const [active, setActive] = useState(false)
  const clamp = (v: number) => Math.min(max, Math.max(min, v))
  const onPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault(); (e.target as HTMLElement).setPointerCapture(e.pointerId)
    start.current = { pos: axis === 'x' ? e.clientX : e.clientY, value }; setActive(true)
    document.body.style.cursor = axis === 'x' ? 'col-resize' : 'row-resize'; document.body.style.userSelect = 'none'
  }, [axis, value])
  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => { if (!start.current) return; const d = (axis === 'x' ? e.clientX : e.clientY) - start.current.pos; const rtl = document.documentElement.dir === 'rtl' && axis === 'x'; const flip = !!invert !== rtl; onChange(clamp(start.current.value + (flip ? -d : d))) }, [axis, invert, onChange]) // eslint-disable-line react-hooks/exhaustive-deps
  const onPointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => { if (!start.current) return; (e.target as HTMLElement).releasePointerCapture(e.pointerId); start.current = null; setActive(false); document.body.style.cursor = ''; document.body.style.userSelect = ''; onCommit?.(value) }, [onCommit, value])
  const onKey = (e: React.KeyboardEvent) => { const step = e.shiftKey ? 40 : 10; let next: number | null = null; if (axis === 'x' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) next = clamp(value + (e.key === 'ArrowRight' ? step : -step) * (invert ? -1 : 1)); if (axis === 'y' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) next = clamp(value + (e.key === 'ArrowDown' ? step : -step) * (invert ? -1 : 1)); if (e.key === 'Home') next = min; if (e.key === 'End') next = max; if (next !== null) { e.preventDefault(); onChange(next); onCommit?.(next) } }
  return (
    <div role="separator" tabIndex={0} aria-label={label} aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'} aria-valuenow={Math.round(value)} aria-valuemin={min} aria-valuemax={max} data-testid={testId}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onDoubleClick={onReset} onKeyDown={onKey}
      className={cx('relative shrink-0 group/handle touch-none select-none', axis === 'x' ? 'w-1.5 cursor-col-resize' : 'h-1.5 cursor-row-resize', className)}>
      <div className={cx('absolute rounded-full transition-colors', axis === 'x' ? 'inset-y-0 left-1/2 -translate-x-1/2 w-[3px]' : 'inset-x-0 top-1/2 -translate-y-1/2 h-[3px]', active ? 'bg-primary' : 'bg-transparent group-hover/handle:bg-primary/60 group-focus-visible/handle:bg-primary/60')} />
    </div>
  )
}

/** Two live panes with a draggable divider (ratio persisted by the caller). Each pane scrolls independently. */
export function SplitPane({ a, b, ratio, onRatio, direction = 'row', className, minPx = 240 }: { a: ReactNode; b: ReactNode; ratio: number; onRatio: (r: number) => void; direction?: 'row' | 'column'; className?: string; minPx?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [measured, setMeasured] = useState(1000)
  useLayoutEffect(() => { const el = ref.current; if (!el) return; const read = () => setMeasured(direction === 'row' ? el.clientWidth : el.clientHeight); read(); const ro = new ResizeObserver(read); ro.observe(el); return () => ro.disconnect() }, [direction])
  const size = () => measured
  const px = ratio * size()
  const styleA: CSSProperties = direction === 'row' ? { width: `${ratio * 100}%` } : { height: `${ratio * 100}%` }
  return (
    <div ref={ref} className={cx('flex min-h-0 min-w-0 flex-1', direction === 'row' ? 'flex-row' : 'flex-col', className)} data-testid="split-pane">
      <div className="min-w-0 min-h-0 overflow-auto flex flex-col shrink-0" style={styleA} data-testid="split-a">{a}</div>
      <ResizeHandle axis={direction === 'row' ? 'x' : 'y'} value={px} min={minPx} max={Math.max(minPx, size() - minPx)} onChange={(v) => onRatio(v / size())} onReset={() => onRatio(0.5)} label="Resize split" testId="split-handle" className="bg-line/40" />
      <div className="min-w-0 min-h-0 overflow-auto flex flex-col flex-1" data-testid="split-b">{b}</div>
    </div>
  )
}
