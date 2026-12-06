import { useEffect, type RefObject } from 'react'

/**
 * Global "click on the empty area closes it" layer (RAW-18).
 * One capture-phase `pointerdown` listener on `document` (plus `touchstart` for browsers without pointer events) dispatches to
 * every registered dismissible overlay — popovers, menus, selects, the context menu, pinned hints, the rail flyout. An overlay
 * closes when the event target is outside both its panel and its trigger. Because the listener is attached once in the capture
 * phase, no row / drag handle / nested widget can swallow it, and because registrations are pruned whenever their panel has left
 * the DOM (and every few seconds), a stale listener can never pile up or point at a dead node. Transient overlays also close when
 * the tab is hidden or the window loses focus. `document.documentElement.dataset.dismiss` mirrors the live registration count so
 * the soak test can prove there is no leak.
 */
export interface DismissReg { /** True when the pointer went down inside the overlay (or its trigger) — nothing happens then. */ inside: (target: Node) => boolean; close: () => void; /** False once the panel is gone; stale entries are pruned. */ alive?: () => boolean; /** Close on tab hide / window blur too (default true). */ transient?: boolean; /** Shown in the incident log. */ label?: string; /** True while staying open after an outside click is intended (a discard guard is showing). */ holds?: () => boolean }
export interface CloseIncident { ts: number; overlay: string; target: string; url: string }
const INCIDENTS_KEY = 'hbc.closeIncidents'
const describe = (n: Node | null) => { const el = n instanceof Element ? n : n?.parentElement; if (!el) return 'none'; const out: string[] = []; let e: Element | null = el; for (let i = 0; i < 4 && e; i++) { out.push(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.getAttribute('data-testid') ? `[${e.getAttribute('data-testid')}]` : ''}.${(e.className && typeof e.className === 'string' ? e.className : '').split(' ').slice(0, 3).join('.')}`); e = e.parentElement } return out.join(' < ') }
/** Last incidents where an empty-area click did not close an overlay (for support: `window.__hbcCloseIncidents`). */
export function closeIncidents(): CloseIncident[] { try { return JSON.parse(localStorage.getItem(INCIDENTS_KEY) ?? '[]') as CloseIncident[] } catch { return [] } }
function recordIncident(r: Entry, t: Node | null) { const inc: CloseIncident = { ts: Date.now(), overlay: r.label ?? 'overlay', target: describe(t), url: typeof location !== 'undefined' ? location.hash : '' }; console.warn('[hbc] empty-area click did not close an overlay', inc); const w = window as unknown as { __hbcCloseIncidents?: CloseIncident[] }; w.__hbcCloseIncidents = [...(w.__hbcCloseIncidents ?? []), inc].slice(-10); try { localStorage.setItem(INCIDENTS_KEY, JSON.stringify(w.__hbcCloseIncidents)) } catch { /* ignore */ } }
/** Portalled floating UI that sits above a drawer / modal without being part of it: clicks there must not close the overlay underneath. */
export function isFloatingTarget(t: Node, ownRoot?: Element | null): boolean { const el = t instanceof Element ? t : t.parentElement; if (!el) return false; if (el.closest('.flyout, [role=menu], [role=listbox], [role=tooltip], [data-popselect], [data-testid="context-menu"], [data-testid="toast-host"], [data-testid="idle-lock"], [data-testid="tour"]')) return true; const dlg = el.closest('[role=dialog]'); return !!dlg && dlg !== ownRoot }
interface Entry extends DismissReg { id: number }
const regs = new Map<number, Entry>()
let seq = 0
let bound = false
let sweep: ReturnType<typeof setInterval> | undefined
let lastPointer = 0

const mirror = () => { if (typeof document !== 'undefined') document.documentElement.dataset.dismiss = String(regs.size) }
const prune = () => { for (const r of [...regs.values()]) if (r.alive && !r.alive()) regs.delete(r.id); mirror() }
function onDown(e: Event) {
  // a touchstart followed by the pointerdown it generates must count once
  if (e.type === 'pointerdown') lastPointer = Date.now(); else if (Date.now() - lastPointer < 400) return
  const t = e.target as Node | null
  const asked: Entry[] = []
  for (const r of [...regs.values()]) {
    if (r.alive && !r.alive()) { regs.delete(r.id); continue }
    if (t && r.inside(t)) continue
    try { r.close(); asked.push(r) } catch { /* an overlay that throws must not block the others */ }
  }
  mirror()
  // watchdog: an overlay asked to close that is still registered 700 ms later (and not holding on purpose) is logged for support
  if (asked.length) setTimeout(() => { for (const r of asked) if (regs.has(r.id) && (!r.alive || r.alive()) && !(r.holds && r.holds())) recordIncident(r, t) }, 700)
}
function closeTransient() { for (const r of [...regs.values()]) if (r.transient !== false) { try { r.close() } catch { /* ignore */ } } }
function bind() {
  if (bound || typeof document === 'undefined') return
  bound = true
  document.addEventListener('pointerdown', onDown, true)
  document.addEventListener('touchstart', onDown, { capture: true, passive: true })
  window.addEventListener('blur', closeTransient)
  document.addEventListener('visibilitychange', () => { if (document.hidden) closeTransient() })
  sweep = setInterval(prune, 5000)
}
/** Register an open overlay; call the returned function when it closes or unmounts. */
export function registerDismiss(reg: DismissReg): () => void {
  bind()
  const id = ++seq
  regs.set(id, { id, ...reg }); mirror()
  return () => { regs.delete(id); mirror() }
}
export const dismissCount = () => regs.size
/** Hook form: `refs[0]` is the panel, the rest are triggers / allies; `enabled` is the overlay's open state. */
export function useDismiss(refs: RefObject<HTMLElement | null>[], close: () => void, enabled: boolean, opts: { transient?: boolean; guardMs?: number } = {}) {
  useEffect(() => {
    if (!enabled) return
    const openedAt = Date.now()
    return registerDismiss({
      inside: (t) => Date.now() - openedAt < (opts.guardMs ?? 0) || refs.some((r) => !!r.current && r.current.contains(t)),
      alive: () => { const p = refs[0]?.current; return p ? document.contains(p) : true },
      close, transient: opts.transient,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, close, opts.transient, opts.guardMs, ...refs])
}
if (typeof window !== 'undefined') { bind(); void sweep }
