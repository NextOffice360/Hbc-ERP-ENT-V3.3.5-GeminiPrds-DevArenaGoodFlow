import { useDismiss } from './dismiss'
import { useEffect, useRef, useState, useSyncExternalStore, type DependencyList, type RefObject } from 'react'
import { liveQuery } from 'dexie'

export function useMediaQuery(q: string): boolean {
  const [m, setM] = useState(() => (typeof window !== 'undefined' ? window.matchMedia(q).matches : false))
  useEffect(() => { const mq = window.matchMedia(q); const fn = () => setM(mq.matches); mq.addEventListener('change', fn); fn(); return () => mq.removeEventListener('change', fn) }, [q])
  return m
}
/* Phone breakpoint is a design token (ui.mobileBreakpoint): ThemeProvider publishes it here so every hook re-subscribes on change. */
let mobileBp = 767
const bpListeners = new Set<() => void>()
export function setMobileBreakpoint(px: number) { const v = Math.max(320, Math.min(1200, Math.round(px || 767))); if (v !== mobileBp) { mobileBp = v; bpListeners.forEach((l) => l()) } }
export const getMobileBreakpoint = () => mobileBp
export const useIsMobile = () => { const bp = useSyncExternalStore((l) => { bpListeners.add(l); return () => { bpListeners.delete(l) } }, () => mobileBp, () => mobileBp); return useMediaQuery(`(max-width: ${bp}px)`) }

/** "Click anywhere on the empty area closes it": listens in the CAPTURE phase so content that stops propagation (rows, drag handles,
 *  nested widgets) can never swallow the outside click. `ignore` refs (usually the trigger) are excluded so a toggle button does not
 *  close-then-reopen in one gesture. */
export function useOutsideClick(ref: RefObject<HTMLElement | null>, handler: () => void, enabled = true, ignore: RefObject<HTMLElement | null>[] = []) {
  useDismiss([ref, ...ignore], handler, enabled)
}

/** Global key combo ('ctrl+k', '/', 'Escape', 'F6'). Ignores typing targets unless `always`. */
export function useKey(combo: string, handler: (e: KeyboardEvent) => void, opts: { always?: boolean; enabled?: boolean } = {}) {
  const h = useRef(handler); h.current = handler
  useEffect(() => {
    if (opts.enabled === false) return
    const parts = combo.toLowerCase().split('+'); const key = parts[parts.length - 1]!
    const needCtrl = parts.includes('ctrl') || parts.includes('meta'); const needShift = parts.includes('shift')
    const fn = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== key) return
      if (needCtrl !== (e.ctrlKey || e.metaKey) || needShift !== e.shiftKey) return
      const t = e.target as HTMLElement | null
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
      if (typing && !opts.always && !needCtrl && key !== 'escape' && !key.startsWith('f')) return
      h.current(e)
    }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [combo, opts.always, opts.enabled])
}

export function useDebounced<T>(value: T, ms = 150): T {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}

/** Subscribe to a Dexie liveQuery (re-runs whenever the touched tables change). */
export function useLiveQuery<T>(querier: () => Promise<T> | T, deps: DependencyList, initial: NoInfer<T>): T {
  const [v, setV] = useState<T>(initial)
  useEffect(() => {
    const sub = liveQuery(querier).subscribe({ next: (x) => setV(x as T), error: (e) => console.error('liveQuery', e) })
    return () => sub.unsubscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return v
}

export function useNow(intervalMs = 15000): number {
  const [n, setN] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setN(Date.now()), intervalMs); return () => clearInterval(t) }, [intervalMs])
  return n
}

/** Returns a stable ref to the latest value (for event handlers inside effects). */
export function useLatest<T>(v: T) { const r = useRef(v); r.current = v; return r }
