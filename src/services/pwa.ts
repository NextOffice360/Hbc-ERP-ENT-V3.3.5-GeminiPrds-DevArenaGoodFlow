import { useEffect, useState } from 'react'

/** PWA lifecycle: service-worker registration (production builds), update prompt, install prompt. */
interface BeforeInstallPromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let deferredPrompt: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e as BeforeInstallPromptEvent; listeners.forEach((l) => l()) })
  window.addEventListener('appinstalled', () => { deferredPrompt = null; listeners.forEach((l) => l()) })
}
export function registerServiceWorker(onUpdate?: () => void) {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  if (__HBC_DEMO__ || window.location.protocol === 'file:') return // static demo from disk: no worker, nothing to cache
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
      reg.addEventListener('updatefound', () => { const nw = reg.installing; nw?.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) onUpdate?.() }) })
      setInterval(() => reg.update().catch(() => undefined), 60 * 60 * 1000)
    } catch (e) { console.warn('SW registration failed', e) }
  })
}
export function applyUpdate() { navigator.serviceWorker?.getRegistration().then((r) => { r?.waiting?.postMessage('SKIP_WAITING'); window.setTimeout(() => window.location.reload(), 300) }) }

const PAGE_LOADED_AT = Date.now()
const RELOAD_KEY = 'hbc.autoReload'
/** One automatic refresh with a loop breaker: never twice within 10 s and at most 3 per 2 minutes (per tab). When the budget is spent
 *  the "Update ready" toast is shown instead, so a bad deploy can never turn into a flashing reload loop. */
export function autoReload(reason: string): boolean {
  let s = { at: 0, n: 0 }
  try { s = JSON.parse(sessionStorage.getItem(RELOAD_KEY) ?? 'null') ?? s } catch { /* fresh tab */ }
  const now = Date.now()
  if (now - s.at > 120_000) s = { at: 0, n: 0 }
  if (now - s.at < 10_000 || s.n >= 3) { console.warn(`[hbc] auto-reload skipped (${reason})`); window.dispatchEvent(new CustomEvent('hbc:sw-update')); return false }
  sessionStorage.setItem(RELOAD_KEY, JSON.stringify({ at: now, n: s.n + 1 }))
  console.info(`[hbc] reloading once (${reason})`)
  window.location.reload()
  return true
}
/** True for "chunk from an older build is gone" failures (dynamic import / module script / CSS chunk). */
export const isChunkLoadError = (e: unknown) => /dynamically imported module|Importing a module script failed|Loading (CSS )?chunk|preload CSS|Failed to fetch dynamically/i.test(String((e as { message?: string } | null)?.message ?? e))
/** Stale-deploy guards (production only):
 *  1. a lazy chunk of an older build no longer exists on the server → reload once (Vite's `vite:preloadError`);
 *  2. a new service worker takes control while the app is still starting (first 30 s) → refresh once so HTML, chunks and caches match;
 *     mid-session the app only shows the "Update ready" toast, so a cashier never loses a cart to an automatic reload. */
export function installReloadGuards() {
  if (typeof window === 'undefined') return
  window.addEventListener('vite:preloadError', () => { autoReload('stale chunk') }) // not cancelled: the real error still reaches the tab boundary (deduped by the 10 s guard)
  if (!('serviceWorker' in navigator)) return
  let had = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had) { had = true; return } // very first install in this browser: nothing to refresh
    if (Date.now() - PAGE_LOADED_AT < 30_000) autoReload('new build took control')
    else window.dispatchEvent(new CustomEvent('hbc:sw-update'))
  })
}
export function useInstallPrompt() {
  const [available, setAvailable] = useState(!!deferredPrompt)
  const [installed, setInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true)
  useEffect(() => { const l = () => { setAvailable(!!deferredPrompt); if (!deferredPrompt) setInstalled(window.matchMedia('(display-mode: standalone)').matches) }; listeners.add(l); return () => { listeners.delete(l) } }, [])
  const install = async () => { if (!deferredPrompt) return false; await deferredPrompt.prompt(); const r = await deferredPrompt.userChoice; deferredPrompt = null; setAvailable(false); return r.outcome === 'accepted' }
  return { available, installed, install }
}
/** Runtime platform: PWA/browser, Capacitor (Android/iOS) or Tauri (desktop). Drives printer / scanner bridges. */
export function detectPlatform(): 'web' | 'android' | 'ios' | 'desktop' {
  const w = window as unknown as { Capacitor?: { getPlatform?: () => string }; __TAURI__?: unknown; __TAURI_INTERNALS__?: unknown }
  if (w.__TAURI__ || w.__TAURI_INTERNALS__) return 'desktop'
  const p = w.Capacitor?.getPlatform?.()
  if (p === 'android' || p === 'ios') return p
  return 'web'
}
