import { detectPlatform } from './pwa'

/**
 * Native bridge contract shared by the web build, the Capacitor 8 Android/iOS wrapper and the Tauri 2 desktop wrapper.
 * Browsers cannot talk to Bluetooth-Classic ESC/POS printers, so `print` falls back to the browser dialog on the web and
 * calls the native plugin (registered under window.HbcNative) inside the wrappers. Urdu lines are sent as raster when the
 * Owner enables `hardware.urduAsRaster`.
 */
export interface NativeBridge {
  platform: 'web' | 'android' | 'ios' | 'desktop'
  printEscPos(opts: { lines: string[]; address?: string; paper: '58mm' | '80mm'; cut?: boolean; drawerKick?: boolean; rasterUrdu?: boolean }): Promise<{ ok: boolean; error?: string }>
  listPrinters(): Promise<{ id: string; name: string; kind: 'bt' | 'usb' | 'net' }[]>
  openCashDrawer(address?: string): Promise<boolean>
  scanOnce(): Promise<string | null>
  share(opts: { title: string; text: string; url?: string }): Promise<boolean>
  pickFile(accept: string): Promise<File | null>
  haptic(kind: 'light' | 'success' | 'error'): void
}
type Impl = Partial<Record<keyof NativeBridge, (...a: unknown[]) => unknown>>
const impl = (): Impl | undefined => (window as unknown as { HbcNative?: Impl }).HbcNative

export const native: NativeBridge = {
  get platform() { return detectPlatform() },
  async printEscPos(opts) {
    const n = impl()
    if (n?.printEscPos) { try { return (await n.printEscPos(opts)) as { ok: boolean } } catch (e) { return { ok: false, error: String(e) } } }
    const w = window.open('', '_blank', 'width=420,height=700'); if (!w) return { ok: false, error: 'Popup blocked' }
    w.document.write(`<html><head><style>@page{margin:4mm}body{margin:0;width:${opts.paper};font:12px ui-monospace,monospace}pre{white-space:pre-wrap;margin:0}</style></head><body><pre>${opts.lines.join('\n').replace(/</g, '&lt;')}</pre></body></html>`); w.document.close(); w.setTimeout(() => w.print(), 120)
    return { ok: true }
  },
  async listPrinters() { const n = impl(); return n?.listPrinters ? ((await n.listPrinters()) as { id: string; name: string; kind: 'bt' | 'usb' | 'net' }[]) : [] },
  async openCashDrawer(address) { const n = impl(); return n?.openCashDrawer ? !!(await n.openCashDrawer(address)) : false },
  async scanOnce() { const n = impl(); return n?.scanOnce ? ((await n.scanOnce()) as string | null) : null },
  async share(opts) { const n = impl(); if (n?.share) return !!(await n.share(opts)); if (navigator.share) { try { await navigator.share(opts); return true } catch { return false } } return false },
  async pickFile(accept) { return new Promise((resolve) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => resolve(i.files?.[0] ?? null); i.click() }) },
  haptic(kind) { const n = impl(); if (n?.haptic) { n.haptic(kind); return } if ('vibrate' in navigator) navigator.vibrate(kind === 'error' ? [40, 30, 40] : kind === 'success' ? 20 : 8) },
}
