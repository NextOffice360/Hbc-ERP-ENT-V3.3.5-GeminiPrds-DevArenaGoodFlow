import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { cx } from '@/lib/format'
import { Num } from '@/i18n'
import { db } from '@/services/db'

export interface TourStep { target: string; title: string; body: string; placement?: 'bottom' | 'top' | 'end' | 'start'; /** Optional action before measuring (e.g. open a panel). */ before?: () => void }
export interface TourScript { id: string; title: string; steps: TourStep[] }

/* ───────── module store ───────── */
interface State { script: TourScript; step: number }
let state: State | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const get = () => state
export function startTour(script: TourScript, step = 0) { state = { script, step }; emit() }
export function stopTour() { state = null; emit() }
export const tourRunning = () => !!state
export async function markTourDone(id: string) { await db.prefs.put({ key: `tour:${id}`, value: { doneAt: Date.now() } }).catch(() => undefined) }
export async function isTourDone(id: string) { return !!(await db.prefs.get(`tour:${id}`).catch(() => undefined)) }

/**
 * Guided tour host · spotlight (box-shadow cut-out) around `data-tour` / selector targets, step card with Back · Next · Done,
 * keyboard ← → Esc, scrolls targets into view, re-measures on resize. Mount once near the root; start with `startTour(script)`.
 */
export function TourHost() {
  const s = useSyncExternalStore(subscribe, get, get)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const step = s ? s.script.steps[s.step] : undefined
  useLayoutEffect(() => {
    if (!s || !step) { setRect(null); return }
    step.before?.()
    const measure = () => { const el = document.querySelector(step.target) as HTMLElement | null; if (!el) { setRect(null); return } el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); setRect(el.getBoundingClientRect()) }
    const t = window.setTimeout(measure, 60)
    window.addEventListener('resize', measure); window.addEventListener('scroll', measure, true)
    return () => { window.clearTimeout(t); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true) }
  }, [s, step])
  const n = s ? s.script.steps.length : 0
  const next = () => { if (!s) return; if (s.step >= n - 1) { void markTourDone(s.script.id); stopTour() } else startTour(s.script, s.step + 1) }
  const back = () => { if (!s) return; if (s.step > 0) startTour(s.script, s.step - 1) }
  useEffect(() => {
    if (!s) return
    const fn = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); stopTour() } else if (e.key === 'ArrowRight') { next() } else if (e.key === 'ArrowLeft') { back() } }
    window.addEventListener('keydown', fn, true); return () => window.removeEventListener('keydown', fn, true)
  }, [s]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!s || !step) return null
  const pad = 6
  const vw = window.innerWidth, vh = window.innerHeight
  const cardW = Math.min(340, vw - 24)
  let cardStyle: React.CSSProperties
  if (rect) {
    const placement = step.placement ?? (rect.bottom + 180 < vh ? 'bottom' : rect.top > 200 ? 'top' : 'end')
    const left = Math.max(12, Math.min(rect.left, vw - cardW - 12))
    cardStyle = placement === 'bottom' ? { top: rect.bottom + pad + 10, left } : placement === 'top' ? { bottom: vh - rect.top + pad + 10, left } : placement === 'end' ? { top: Math.max(12, Math.min(rect.top, vh - 220)), left: Math.min(rect.right + pad + 10, vw - cardW - 12) } : { top: Math.max(12, rect.top), left: Math.max(12, rect.left - cardW - pad - 10) }
  } else cardStyle = { top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }
  return createPortal(
    <div className="fixed inset-0 z-[130]" data-testid="tour" role="dialog" aria-label={`${s.script.title} tour`}>
      {rect ? <div className="absolute rounded-hbc pointer-events-none transition-all duration-200" style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: '0 0 0 9999px rgb(0 0 0 / 0.55), 0 0 0 2px rgb(var(--hbc-primary))' }} /> : <div className="absolute inset-0 bg-black/55" />}
      <div className="absolute inset-0" onClick={stopTour} />
      <div className="absolute flyout p-4 flex flex-col gap-2 text-sm" style={{ ...cardStyle, width: cardW }} onClick={(e) => e.stopPropagation()} data-testid="tour-card">
        <div className="flex items-start gap-2"><div className="flex-1 min-w-0"><div className="text-xs text-muted">{s.script.title} · step <Num>{s.step + 1}</Num> of <Num>{n}</Num></div><div className="font-semibold">{step.title}</div></div><button type="button" onClick={stopTour} className="btn btn-ghost btn-icon-sm -me-2 -mt-1" aria-label="End tour"><X size={14} /></button></div>
        <div className="text-muted leading-relaxed">{step.body}{!rect && <span className="block mt-1 text-warning text-xs">This element is not on screen right now — open the screen and try again.</span>}</div>
        <div className="flex items-center gap-1 mt-1">{s.script.steps.map((_, i) => <span key={i} className={cx('h-1.5 rounded-full transition-all', i === s.step ? 'w-4 bg-primary' : 'w-1.5 bg-line')} />)}<span className="flex-1" />
          <button type="button" onClick={back} disabled={s.step === 0} className="btn btn-ghost btn-sm disabled:opacity-30"><ArrowLeft size={13} className="rtl:rotate-180" /> Back</button>
          <button type="button" onClick={next} className="btn btn-primary btn-sm" data-testid="tour-next">{s.step >= n - 1 ? <><Check size={13} /> Done</> : <>Next <ArrowRight size={13} className="rtl:rotate-180" /></>}</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
