import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cx } from '@/lib/format'
import { useIsMobile, useKey } from '@/lib/hooks'
import { useErp } from '@/services/ErpContext'
import { on } from '@/services/events'
import { autoReload, isChunkLoadError } from '@/services/pwa'
import { useTheme } from '@/theme/ThemeProvider'
import { EmptyState, Spinner, useToast } from '@/components/primitives'
import { useLayout, type TabDef } from './layoutStore'
import { MODULES, moduleById } from './registry'
import { navigate, parseHash, routeKey, useRoute } from './router'
import { WorkspaceProvider, useWorkspace } from './WorkspaceContext'
import { TopBar } from './TopBar'
import { TabStrip } from './TabStrip'
import { Breadcrumbs } from './Breadcrumbs'
import { Rail } from './Rail'
import { RightDock } from './RightDock'
import { BottomTray } from './BottomTray'
import { CommandPalette } from './CommandPalette'
import { MobileDrawer, MobileNav } from './MobileShell'
import { DrawerHost } from './Drawers'
import { ResizeHandle, SplitPane } from './ResizeHandle'
import { GateGuard } from './GateGuard'
import { AgentScheduler } from './AgentScheduler'
import { IdleLock } from './IdleLock'
import { LoginScreen } from './LoginScreen'

/** -HBC- workspace shell root. Shell variant flags come from the token engine; layout from layoutStore; routes from the registry. */
export function WorkspaceShell() {
  const layout = useLayout()
  const erp = useErp()
  const isPopout = useMemo(() => new URLSearchParams(window.location.search).get('popout') === '1', [])
  if (!erp.session.loggedIn && !isPopout) return <LoginScreen />
  return (
    <WorkspaceProvider layout={layout} isPopout={isPopout}>
      {isPopout ? <PopoutFrame /> : <Frame />}
      <DrawerHost />
      <CommandPalette />
      <AgentScheduler />
      <IdleLock />
    </WorkspaceProvider>
  )
}

function Frame() {
  const { layout: api, setPaletteOpen, paletteOpen } = useWorkspace()
  const { prefs } = useTheme()
  const erp = useErp()
  const route = useRoute()
  const mobile = useIsMobile()
  const toast = useToast()
  const [menu, setMenu] = useState(false)
  const shell = prefs.shell
  const { tabs, activeTabId, split, rail } = api.layout
  const touch = shell === 'touch-flow'
  const zen = shell === 'focus-zen'

  // URL ⇄ tabs: ONE reconciler. (Two separate effects — "URL → active tab" and "active tab → URL" — ran in the same flush with different
  // snapshots and undid each other forever whenever the saved active tab differed from the URL at start-up: hash flipping 40×/s, then
  // React #185 and a blank page. That is what a preview/second tab opening "/" after a session on another screen hit.)
  // Rules: nothing happens until the saved layout has loaded. On that first pass the URL wins if the page was opened with an explicit
  // deep link, otherwise the saved active tab wins. Afterwards whichever side changed since the last pass wins (back button / deep link
  // → tabs follow; tab click, close, Ctrl+Tab → URL follows). Both sides already agree after openTab()/activate()+navigate().
  const initialHash = useRef(window.location.hash.replace(/^#\/?/, ''))
  const seen = useRef({ route: '', active: '', loaded: false })
  const apiRef = useRef(api); apiRef.current = api
  useEffect(() => {
    const rk = routeKey({ path: route.path, params: route.params })
    const prev = seen.current
    seen.current = { route: rk, active: activeTabId, loaded: api.loaded }
    if (!api.loaded) return
    const active = tabs.find((t) => t.id === activeTabId)
    if (!active || routeKey({ path: active.route, params: active.params }) === rk) return
    const firstPass = !prev.loaded
    const urlWins = firstPass ? initialHash.current !== '' : rk !== prev.route && activeTabId === prev.active
    if (urlWins) { const hit = tabs.find((t) => routeKey({ path: t.route, params: t.params }) === rk); if (hit) apiRef.current.activate(hit.id); else apiRef.current.setTabRoute(active.id, route.path, route.params) }
    else navigate(active.route, active.params, { replace: true })
  }, [route.path, route.params, activeTabId, tabs, api.loaded])
  // cross-window navigation requests + first-run
  useEffect(() => on('navigate', (e) => { if (e.type === 'navigate') toast({ kind: 'info', title: 'Pop-out window opened', detail: `${e.route} is mirrored through BroadcastChannel`, ttl: 2500 }) }), [toast])
  useEffect(() => { if (!window.location.hash) navigate('dashboard', undefined, { replace: true }) }, [])

  useKey('ctrl+k', (e) => { e.preventDefault(); setPaletteOpen(!paletteOpen) }, { always: true })
  useKey('/', (e) => { const t = e.target as HTMLElement; if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') return; if (!document.querySelector('[data-search-input]')) { e.preventDefault(); setPaletteOpen(true) } })
  useKey('ctrl+w', (e) => { e.preventDefault(); api.closeTab(activeTabId) }, { always: true })
  useKey('ctrl+b', (e) => { e.preventDefault(); api.patch({ rail: rail === 'expanded' ? 'icons' : rail === 'icons' ? 'hidden' : 'expanded' }) }, { always: true })
  useKey('ctrl+.', (e) => { e.preventDefault(); api.dock({ open: !api.layout.dock.open }) }, { always: true })
  useKey('ctrl+\\', (e) => { e.preventDefault(); if (split) api.setSplit(null); else { const other = tabs.find((t) => t.id !== activeTabId); if (other) api.setSplit(other.id); else toast({ kind: 'info', title: 'Open a second tab to split' }) } }, { always: true })
  useEffect(() => { const fn = (e: KeyboardEvent) => { if (e.altKey && /^[1-9]$/.test(e.key)) { const t = tabs[Number(e.key) - 1]; if (t) { e.preventDefault(); api.activate(t.id); navigate(t.route, t.params) } } }; window.addEventListener('keydown', fn); return () => window.removeEventListener('keydown', fn) }, [tabs, api])

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0]!
  const splitTab = split ? tabs.find((t) => t.id === split.tabId) : undefined
  const content = <TabView tab={activeTab} key={activeTab.id} />
  return (
    <div className={cx('h-full flex flex-col bg-bg app-bg', zen && 'zen')} data-shell={shell} data-testid="workspace">
      <TopBar onMenu={mobile || touch ? () => setMenu(true) : undefined} />
      <div className="flex-1 flex min-h-0">
        {!mobile && !touch && <Rail />}
        {!mobile && !touch && rail === 'expanded' && <ResizeHandle axis="x" value={api.layout.railWidth} min={180} max={360} onChange={(w) => api.patch({ railWidth: w })} onReset={() => api.patch({ railWidth: 232 })} label="Resize navigation rail" testId="rail-handle" className="bg-line/30" />}
        <main className={cx('flex-1 min-w-0 min-h-0 flex flex-col', zen && 'mx-auto w-full max-w-[1400px]')}>
          {!mobile && !touch && <TabStrip />}
          {!mobile && !touch && !zen && <Breadcrumbs />}
          <div className="flex-1 min-h-0 flex">
            {splitTab && !mobile ? <SplitPane ratio={split!.ratio} onRatio={api.setSplitRatio} a={content} b={<TabView tab={splitTab} key={splitTab.id} />} /> : <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-auto" data-testid="tab-content">{content}</div>}
          </div>
        </main>
        {!mobile && !touch && <RightDock />}
      </div>
      {!mobile && !touch && !zen && <BottomTray />}
      {zen && !mobile && <div className="h-5 shrink-0 border-t border-line/40 text-2xs text-muted text-center leading-5">Focus Zen · Ctrl K palette · Ctrl B rail · Ctrl . dock · {erp.session.userName.split(' (')[0]}</div>}
      {(mobile || touch) && <MobileNav />}
      <MobileDrawer open={menu} onClose={() => setMenu(false)} />
    </div>
  )
}

/** Renders a tab's module (lazy) with gate + permission checks; each tab keeps its own scroll container. */
function TabView({ tab }: { tab: TabDef }) {
  const mod = moduleById(tab.route)
  const erp = useErp()
  const route = useRoute()
  const params = tab.params ?? route.params
  if (!mod) return <EmptyState title="Unknown screen" sub={tab.route} className="flex-1" />
  if (mod.permission && !erp.can(mod.permission)) return <EmptyState title="Not available for your role" sub={`${mod.title} needs permission "${mod.permission}". Ask the Owner.`} className="flex-1" />
  const C = mod.component
  const body: ReactNode = <Suspense fallback={<div className="flex-1 grid place-items-center p-10"><Spinner size={22} className="text-primary" /></div>}><C params={params} tabId={tab.id} /></Suspense>
  return <div className="flex-1 min-h-0 flex flex-col" data-testid={`view-${tab.route}`}><TabErrorBoundary key={tab.route + JSON.stringify(params)}>{mod.gated ? <GateGuard action="pos.sell">{body}</GateGuard> : body}</TabErrorBoundary></div>
}

/** One crashing screen must never take the workspace down: the tab shows the error with a retry, other tabs keep working. */
class TabErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  override componentDidCatch(error: Error) {
    // A screen chunk from an older build is gone after a deploy: refresh once (loop-guarded) instead of showing a dead tab.
    if (isChunkLoadError(error)) { console.warn('Stale screen chunk', error.message); autoReload('stale screen chunk'); return }
    console.error('Tab crashed', error)
  }
  override render() {
    if (this.state.error) {
      if (isChunkLoadError(this.state.error)) return <div className="p-6 m-4 card text-sm flex flex-col gap-2" data-testid="tab-stale"><div className="font-semibold">A newer version of the app is available</div><div className="text-muted">This screen belongs to the previous version. Refresh to continue.</div><button type="button" onClick={() => window.location.reload()} className="btn btn-primary btn-sm self-start">Refresh now</button></div>
      return <div className="p-6 m-4 card border-danger/40 text-sm flex flex-col gap-2" data-testid="tab-error"><div className="font-semibold text-danger">This screen hit an error</div><pre className="text-xs text-muted whitespace-pre-wrap">{this.state.error.message.slice(0, 600)}</pre><button type="button" onClick={() => this.setState({ error: null })} className="btn btn-outline btn-sm self-start">Retry</button></div>
    }
    return this.props.children
  }
}

/** Pop-out window: a single route, no chrome; shares Dexie + BroadcastChannel with the parent, so data edits reflect everywhere. */
function PopoutFrame() {
  const route = useRoute()
  const mod = moduleById(route.path) ?? MODULES[0]!
  const C = mod.component
  useEffect(() => { document.title = `${mod.title} · Haseeb Autos ERP` }, [mod.title])
  return <div className="h-full flex flex-col bg-bg" data-testid="popout"><div className="h-8 border-b border-line flex items-center px-3 text-xs text-muted gap-2"><span className="font-medium text-ink">{mod.title}</span><span>· pop-out · live-synced with the main window</span><span className="flex-1" /><button type="button" onClick={() => window.close()} className="btn btn-ghost btn-sm">Close</button></div><div className="flex-1 min-h-0 overflow-auto flex flex-col"><Suspense fallback={<Spinner />}><C params={parseHash().params} /></Suspense></div></div>
}
