import { useSyncExternalStore } from 'react'

/** Hash router · `#/route/segment?k=v`. Zero dependencies, deep-linkable, works inside Capacitor/Tauri webviews and pop-out windows. */
export interface Route { path: string; params: Record<string, string> }
export function parseHash(hash = window.location.hash): Route {
  const raw = hash.replace(/^#\/?/, '')
  const [p, qs] = raw.split('?')
  const params: Record<string, string> = {}
  if (qs) for (const [k, v] of new URLSearchParams(qs)) params[k] = v
  return { path: (p || 'dashboard').replace(/\/$/, ''), params }
}
export function toHash(path: string, params?: Record<string, string | undefined>): string {
  const clean = Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== '') as [string, string][]
  const qs = clean.length ? '?' + new URLSearchParams(clean).toString() : ''
  return `#/${path}${qs}`
}
const listeners = new Set<() => void>()
let current: Route = typeof window !== 'undefined' ? parseHash() : { path: 'dashboard', params: {} }
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => { current = parseHash(); listeners.forEach((l) => l()) })
export function navigate(path: string, params?: Record<string, string | undefined>, opts: { replace?: boolean } = {}) {
  const h = toHash(path, params)
  if (window.location.hash === h) { current = parseHash(h); listeners.forEach((l) => l()); return }
  if (opts.replace) {
    // Chrome refuses history.replaceState on file:// pages (static demo opened from disk); location.replace keeps the same semantics there.
    try { window.history.replaceState(null, '', h) } catch { window.location.replace(h) }
  } else window.location.hash = h
  current = parseHash(h); listeners.forEach((l) => l())
}
export function useRoute(): Route { return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => current, () => current) }
export const routeKey = (r: { path: string; params?: Record<string, string> }) => `${r.path}${r.params && Object.keys(r.params).length ? '?' + new URLSearchParams(Object.entries(r.params).sort()).toString() : ''}`
