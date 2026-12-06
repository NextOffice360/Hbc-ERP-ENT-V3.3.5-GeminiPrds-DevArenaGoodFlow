import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { LayoutApi } from './layoutStore'
import { navigate } from './router'
import { emit, on } from '@/services/events'

/** Drawers that any screen, notification or palette item can open by kind. */
export type DrawerKind = 'item360' | 'customer360' | 'order' | 'sale' | 'po' | 'supplier' | 'shift' | 'demand' | 'thread' | 'approval' | 'grn' | 'print'
export interface DrawerReq { kind: DrawerKind; props: Record<string, unknown>; id: string }

interface Ws { layout: LayoutApi; open: (route: string, params?: Record<string, string>, opts?: { title?: string; newTab?: boolean; drawer?: { kind: DrawerKind; props: Record<string, unknown> } }) => void; drawers: DrawerReq[]; openDrawer: (kind: DrawerKind, props?: Record<string, unknown>) => void; closeDrawer: (id?: string) => void; paletteOpen: boolean; setPaletteOpen: (v: boolean) => void; popOut: (route: string, params?: Record<string, string>) => void; isPopout: boolean }
const Ctx = createContext<Ws | null>(null)

export function WorkspaceProvider({ layout, children, isPopout = false }: { layout: LayoutApi; children: ReactNode; isPopout?: boolean }) {
  const [drawers, setDrawers] = useState<DrawerReq[]>([])
  const [paletteOpen, setPaletteOpen] = useState(false)
  const seq = useRef(0)
  const openDrawer = useCallback((kind: DrawerKind, props: Record<string, unknown> = {}) => setDrawers((d) => [...d.filter((x) => !(x.kind === kind && JSON.stringify(x.props) === JSON.stringify(props))), { kind, props, id: `${kind}-${++seq.current}` }]), [])
  const closeDrawer = useCallback((id?: string) => setDrawers((d) => (id ? d.filter((x) => x.id !== id) : d.slice(0, -1))), [])
  const open = useCallback<Ws['open']>((route, params, opts) => {
    if (isPopout) { navigate(route, params); if (opts?.drawer) openDrawer(opts.drawer.kind, opts.drawer.props); return }
    layout.openTab(route, params, { title: opts?.title, newTab: opts?.newTab })
    navigate(route, params)
    if (opts?.drawer) window.setTimeout(() => openDrawer(opts.drawer!.kind, opts.drawer!.props), 60)
  }, [layout, openDrawer, isPopout])
  const popOut = useCallback((route: string, params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString()
    const w = window.open(`${window.location.pathname}?popout=1#/${route}${qs ? '?' + qs : ''}`, `hbc-${route}-${Date.now()}`, 'width=1100,height=760,menubar=no,toolbar=no')
    if (w) { emit({ type: 'navigate', route, params }); const back = () => window.focus(); w.addEventListener('beforeunload', back) }
  }, [])
  useEffect(() => on('navigate', (e) => { if (e.type === 'navigate' && isPopout) { /* parent asked for focus-sync; nothing to do by default */ } }), [isPopout])
  const value = useMemo<Ws>(() => ({ layout, open, drawers, openDrawer, closeDrawer, paletteOpen, setPaletteOpen, popOut, isPopout }), [layout, open, drawers, openDrawer, closeDrawer, paletteOpen, popOut, isPopout])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export function useWorkspace(): Ws { const c = useContext(Ctx); if (!c) throw new Error('useWorkspace must be used inside <WorkspaceProvider>'); return c }
export function useWorkspaceOptional(): Ws | null { return useContext(Ctx) }
