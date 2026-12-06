import { Component, type CSSProperties, type ReactNode } from 'react'
import { db } from '@/services/db'
import { autoReload, isChunkLoadError } from '@/services/pwa'

/**
 * Last line of defence above every provider: a crash anywhere must never leave a blank, unresponsive page.
 * Plain styles on purpose (the theme may not have mounted). Offers Reload and "Reset layout & reload" — a corrupt saved
 * layout is the one piece of persisted state that can take the shell down, and clearing it loses no business data.
 */
export class AppErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  override componentDidCatch(error: Error) {
    if (isChunkLoadError(error)) { autoReload('stale app chunk'); return }
    console.error('App crashed', error)
  }
  private resetLayout = async () => {
    try { await db.prefs.where('key').startsWith('layout:').delete() } catch { /* nothing to clear */ }
    window.location.reload()
  }
  override render() {
    if (!this.state.error) return this.props.children
    const btn = (primary: boolean): CSSProperties => ({ padding: '8px 14px', borderRadius: 8, fontSize: 13, cursor: 'pointer', border: '1px solid var(--hbc-line, #334155)', background: primary ? 'var(--hbc-primary, #2563eb)' : 'transparent', color: primary ? '#fff' : 'inherit' })
    return (
      <div data-testid="app-error" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: 'var(--hbc-bg, #0b1120)', color: 'var(--hbc-ink, #e2e8f0)', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ maxWidth: 520, width: '100%', border: '1px solid var(--hbc-line, #334155)', borderRadius: 12, padding: 20, background: 'var(--hbc-surface, #111827)' }}>
          <div style={{ fontWeight: 600, fontSize: 16 }}>Haseeb Autos ERP hit a problem</div>
          <div style={{ opacity: 0.8, fontSize: 13, marginTop: 6 }}>Your data is safe. Reload to continue. If this keeps happening, reset the screen layout.</div>
          <pre style={{ fontSize: 11, opacity: 0.7, whiteSpace: 'pre-wrap', marginTop: 10 }}>{this.state.error.message.slice(0, 400)}</pre>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button type="button" onClick={() => window.location.reload()} style={btn(true)}>Reload</button>
            <button type="button" onClick={this.resetLayout} style={btn(false)}>Reset layout &amp; reload</button>
          </div>
        </div>
      </div>
    )
  }
}
