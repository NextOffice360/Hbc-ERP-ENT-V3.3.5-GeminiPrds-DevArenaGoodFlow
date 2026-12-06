import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { cx, uid } from '@/lib/format'
import { presets } from '@/theme/motion'
import { sfx } from '@/lib/sound'
import { useMotionPolicy } from '@/theme/motion'
import { usePoliciesOptional } from '@/services/policiesContext'

export interface Toast { id: string; kind: 'success' | 'error' | 'info' | 'warning'; title: string; detail?: string; action?: { label: string; onClick: () => void }; ttl?: number; /** Keep until dismissed. */ sticky?: boolean }
type ToastInput = Omit<Toast, 'id'>
const Ctx = createContext<{ toast: (t: ToastInput) => void; dismiss: (id: string) => void; clear: () => void } | null>(null)
const ICON = { success: <CheckCircle2 size={16} />, error: <XCircle size={16} />, info: <Info size={16} />, warning: <AlertTriangle size={16} /> }
const STATUS = { success: 'success', error: 'critical', info: 'info', warning: 'warning' } as const
export interface NotificationPrefs { position: 'bottom-end' | 'bottom-start' | 'bottom-center' | 'top-end' | 'top-start' | 'top-center'; durations: Record<Toast['kind'], number>; pauseOnHover: boolean; showProgress: boolean; maxVisible: number; style: 'card' | 'solid' | 'minimal'; sounds: Record<Toast['kind'], boolean>; volume: number; newestOnTop: boolean; dedupeMs: number; width: number }
export const DEFAULT_NOTIFICATIONS: NotificationPrefs = { position: 'bottom-end', durations: { success: 4000, info: 5000, warning: 7000, error: 9000 }, pauseOnHover: true, showProgress: true, maxVisible: 4, style: 'card', sounds: { success: false, error: true, warning: true, info: false }, volume: 40, newestOnTop: false, dedupeMs: 1500, width: 360 }
const POS: Record<NotificationPrefs['position'], string> = { 'bottom-end': 'bottom-14 end-3 items-end', 'bottom-start': 'bottom-14 start-3 items-start', 'bottom-center': 'bottom-14 left-1/2 -translate-x-1/2 items-center', 'top-end': 'top-14 end-3 items-end', 'top-start': 'top-14 start-3 items-start', 'top-center': 'top-14 left-1/2 -translate-x-1/2 items-center' }

/**
 * Toasts v2 · position, per-severity duration, pause-on-hover (remaining time preserved), progress bar, max visible,
 * stacking order, style, optional sounds + volume, de-duplication — all from the `notifications` policy (Power Panel → Interaction & feedback).
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const pol = usePoliciesOptional()
  const prefs: NotificationPrefs = { ...DEFAULT_NOTIFICATIONS, ...((pol?.policies as unknown as { notifications?: Partial<NotificationPrefs> })?.notifications ?? {}) }
  const prefsRef = useRef(prefs); prefsRef.current = prefs
  const [items, setItems] = useState<Toast[]>([])
  const recent = useRef<{ key: string; ts: number }[]>([])
  const dismiss = useCallback((id: string) => setItems((xs) => xs.filter((t) => t.id !== id)), [])
  const clear = useCallback(() => setItems([]), [])
  const toast = useCallback((t: ToastInput) => {
    const p = prefsRef.current
    const key = `${t.kind}|${t.title}|${t.detail ?? ''}`; const now = Date.now()
    recent.current = recent.current.filter((r) => now - r.ts < p.dedupeMs)
    if (recent.current.some((r) => r.key === key)) return
    recent.current.push({ key, ts: now })
    const id = uid('tst')
    setItems((xs) => { const next = p.newestOnTop ? [{ ...t, id }, ...xs] : [...xs, { ...t, id }]; return p.newestOnTop ? next.slice(0, p.maxVisible) : next.slice(-p.maxVisible) })
    if (p.sounds[t.kind] && p.volume > 0) sfx.play(t.kind, p.volume / 100)
  }, [])
  const value = useMemo(() => ({ toast, dismiss, clear }), [toast, dismiss, clear])
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className={cx('fixed z-[100] flex flex-col gap-2 pointer-events-none', POS[prefs.position])} style={{ width: `min(${prefs.width}px, calc(100vw - 24px))` }} data-testid="toast-host" data-position={prefs.position} role="region" aria-label="Notifications" aria-live="polite">
        <AnimatePresence>{items.map((t) => <ToastItem key={t.id} t={t} prefs={prefs} onDismiss={() => dismiss(t.id)} />)}</AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}

function ToastItem({ t, prefs, onDismiss }: { t: Toast; prefs: NotificationPrefs; onDismiss: () => void }) {
  const { durations } = useMotionPolicy()
  const total = t.ttl ?? prefs.durations[t.kind] ?? 4200
  const [paused, setPaused] = useState(false)
  const remaining = useRef(total)
  const started = useRef(Date.now())
  const timer = useRef<number | undefined>(undefined)
  const [, force] = useState(0)
  useEffect(() => {
    if (t.sticky) return
    if (paused) { window.clearTimeout(timer.current); remaining.current -= Date.now() - started.current; return }
    started.current = Date.now()
    timer.current = window.setTimeout(onDismiss, Math.max(200, remaining.current))
    const tick = window.setInterval(() => force((n) => n + 1), 100)
    return () => { window.clearTimeout(timer.current); window.clearInterval(tick) }
  }, [paused, t.sticky]) // eslint-disable-line react-hooks/exhaustive-deps
  const left = t.sticky ? 1 : Math.max(0, (paused ? remaining.current : remaining.current - (Date.now() - started.current)) / total)
  const st = STATUS[t.kind]
  const solid = prefs.style === 'solid'
  return (
    <m.div {...presets.sheet} layout transition={{ duration: durations.toast }} className={cx('relative overflow-hidden pointer-events-auto flex items-start gap-2 w-full', prefs.style === 'minimal' ? 'rounded-hbc border border-line bg-surface shadow-hbc px-3 py-2' : 'card shadow-hbc-lg p-3', solid && 'st-solid', !solid && `st-border st-${st}`, solid && `st-${st}`)} data-testid={`toast-${t.kind}`} data-paused={paused || undefined} role={t.kind === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => prefs.pauseOnHover && setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => prefs.pauseOnHover && setPaused(true)} onBlur={() => setPaused(false)}>
      <span className={cx('shrink-0 mt-px', solid ? 'text-current' : `st-text st-${st}`)}>{ICON[t.kind]}</span>
      <div className="flex-1 min-w-0"><div className="text-sm font-medium leading-snug">{t.title}</div>{t.detail && <div className={cx('text-xs mt-0.5 break-words', solid ? 'opacity-90' : 'text-muted')}>{t.detail}</div>}{t.action && <button type="button" onClick={() => { t.action?.onClick(); onDismiss() }} className={cx('text-xs font-medium mt-1 hover:underline', solid ? 'underline' : 'text-primary')}>{t.action.label}</button>}</div>
      <button type="button" onClick={onDismiss} className={cx('shrink-0 rounded p-0.5', solid ? 'hover:bg-white/20' : 'text-muted hover:text-ink')} aria-label="Dismiss"><X size={14} /></button>
      {prefs.showProgress && !t.sticky && <span className={cx('absolute bottom-0 inset-x-0 h-[3px] opacity-60', solid ? 'bg-white/70' : `st-bgsolid st-${st}`)} style={{ transform: `scaleX(${left})`, transformOrigin: 'left', transition: paused ? 'none' : 'transform .1s linear' }} aria-hidden />}
      {paused && <span className="absolute top-1 end-7 text-2xs uppercase tracking-wide opacity-70">paused</span>}
    </m.div>
  )
}
export function useToast() { const c = useContext(Ctx); if (!c) throw new Error('useToast must be used inside <ToastProvider>'); return c.toast }
export function useToastOptional() { return useContext(Ctx)?.toast ?? (() => undefined) }
export function useToastControls() { const c = useContext(Ctx); return { dismiss: c?.dismiss ?? (() => undefined), clear: c?.clear ?? (() => undefined) } }
