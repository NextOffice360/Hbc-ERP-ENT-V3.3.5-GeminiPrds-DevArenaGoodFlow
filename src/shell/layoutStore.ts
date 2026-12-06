import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { db } from '@/services/db'
import { emit, on } from '@/services/events'
import { usePolicies } from '@/services/policiesContext'
import { useTheme } from '@/theme/ThemeProvider'
import { SHELLS, type Shell } from '@/theme/tokens'
import { routeKey } from './router'

export interface TabDef { id: string; route: string; params?: Record<string, string>; title?: string; pinned?: boolean; color?: string; group?: string }
export interface TabGroup { id: string; name: string; color: string; collapsed?: boolean }
/** Recently closed tabs (session memory) for Ctrl+Shift+T. */
const closedStack: TabDef[] = []
export const popClosedTab = () => closedStack.pop()
export const closedTabCount = () => closedStack.length
export interface WorkspaceLayout {
  version: 1
  rail: 'expanded' | 'icons' | 'hidden'
  railWidth: number
  dock: { open: boolean; width: number; panel: string; panels: string[]; hidden: string[]; collapsed: string[]; docked: string[] }
  tray: boolean
  tabs: TabDef[]
  activeTabId: string
  split: { tabId: string; ratio: number } | null
  blocks: Record<string, { order: string[]; hidden: string[]; spans?: Record<string, number> }>
  panes: Record<string, number>
  railOrder: string[]
  railHidden: string[]
  railCollapsed: string[]
  tabGroups: TabGroup[]
}
export const DOCK_PANELS = ['activity', 'notifications', 'approvals', 'drafts', 'ai', 'chat', 'calc', 'scanner', 'help'] as const
export const defaultLayout = (shell: Shell, opts: { dockOpen?: boolean; tray?: boolean } = {}): WorkspaceLayout => ({
  version: 1, rail: shell === 'touch-flow' ? 'hidden' : shell === 'focus-zen' ? 'icons' : 'expanded', railWidth: SHELLS[shell].railW,
  dock: { open: opts.dockOpen ?? false, width: 340, panel: 'activity', panels: [...DOCK_PANELS], hidden: [], collapsed: [], docked: [] },
  tray: opts.tray ?? shell !== 'focus-zen', tabs: [{ id: 'home', route: 'dashboard', pinned: true }], activeTabId: 'home', split: null, blocks: {}, panes: {}, railOrder: [], railHidden: [], railCollapsed: [], tabGroups: [],
})
let tabSeq = 0
const newTabId = () => `t${Date.now().toString(36)}${(tabSeq++ % 36).toString(36)}`

/**
 * Synchronous layout store (useSyncExternalStore) persisted to Dexie prefs with a short debounce and mirrored to other
 * windows through the event bus. Synchronous updates matter: a rail click opens a tab and navigates in the same tick.
 */
interface Entry { key: string; state: Partial<WorkspaceLayout>; loaded: boolean; listeners: Set<() => void>; timer: number | null; loading: boolean }
const entries = new Map<string, Entry>()
function entry(key: string): Entry {
  let e = entries.get(key)
  if (!e) {
    e = { key, state: {}, loaded: false, listeners: new Set(), timer: null, loading: false }
    entries.set(key, e)
    e.loading = true
    db.prefs.get(key).then((row) => { if (row?.value && typeof row.value === 'object') e!.state = row.value as Partial<WorkspaceLayout> }).catch(() => undefined).finally(() => { e!.loaded = true; e!.loading = false; e!.listeners.forEach((l) => l()) })
  }
  return e
}
/** Per-window state must NOT be mirrored between windows: two tabs of the app would otherwise follow each other's clicks (and a pop-out
 *  would steal the parent's active tab). Device-level preferences (rail, dock, tray, sizes, block layouts) do sync live. */
const WINDOW_FIELDS = ['tabs', 'activeTabId', 'split', 'tabGroups'] as const
on('layout', (ev) => {
  if (ev.type !== 'layout') return
  const e = entries.get(ev.key)
  if (!e || ev.value === e.state) return
  const incoming = { ...(ev.value as Partial<WorkspaceLayout>) }
  for (const k of WINDOW_FIELDS) { if (e.state[k] !== undefined) (incoming as Record<string, unknown>)[k] = e.state[k]; else delete (incoming as Record<string, unknown>)[k] }
  e.state = incoming
  e.listeners.forEach((l) => l())
})
function write(e: Entry, next: Partial<WorkspaceLayout>) {
  e.state = next
  e.listeners.forEach((l) => l())
  if (e.timer) window.clearTimeout(e.timer)
  e.timer = window.setTimeout(() => { db.prefs.put({ key: e.key, value: e.state }).catch(() => undefined); emit({ type: 'layout', key: e.key, value: e.state }) }, 120)
}

/** Persisted per device + shell (`prefs['layout:<shell>']`). */
export function useLayout() {
  const { prefs } = useTheme()
  const { policies } = usePolicies()
  const shell = prefs.shell
  const key = `layout:${shell}`
  const e = entry(key)
  const stored = useSyncExternalStore(useCallback((l) => { e.listeners.add(l); return () => { e.listeners.delete(l) } }, [e]), () => e.state, () => e.state)
  const loaded = useSyncExternalStore(useCallback((l) => { e.listeners.add(l); return () => { e.listeners.delete(l) } }, [e]), () => e.loaded, () => e.loaded)
  const base = useMemo(() => defaultLayout(shell, { dockOpen: policies.shell.rightDockDefault, tray: policies.shell.trayDefault }), [shell, policies.shell.rightDockDefault, policies.shell.trayDefault])
  const merge = useCallback((s: Partial<WorkspaceLayout>): WorkspaceLayout => ({ ...base, ...s, dock: { ...base.dock, ...(s.dock ?? {}) }, tabs: s.tabs?.length ? s.tabs : base.tabs }), [base])
  const layout = useMemo(() => merge(stored), [merge, stored])
  const patch = useCallback((p: Partial<WorkspaceLayout> | ((l: WorkspaceLayout) => Partial<WorkspaceLayout>)) => { const cur = merge(e.state); const next = typeof p === 'function' ? p(cur) : p; if (!Object.keys(next).length) return; write(e, { ...e.state, ...next }) }, [e, merge])
  const locked = !policies.shell.allowUserLayoutChanges

  const openTab = useCallback((route: string, params?: Record<string, string>, opts: { title?: string; newTab?: boolean; activate?: boolean } = {}) => {
    patch((l) => {
      const k = routeKey({ path: route, params })
      const existing = l.tabs.find((t) => routeKey({ path: t.route, params: t.params }) === k)
      if (existing && !opts.newTab) return { activeTabId: existing.id, tabs: l.tabs.map((t) => (t.id === existing.id && opts.title ? { ...t, title: opts.title } : t)) }
      const active = l.tabs.find((t) => t.id === l.activeTabId)
      if (active && !active.pinned && !opts.newTab && active.route === route) return { tabs: l.tabs.map((t) => (t.id === active.id ? { ...t, params, title: opts.title } : t)) }
      const tab: TabDef = { id: newTabId(), route, params, title: opts.title }
      return { tabs: [...l.tabs, tab], activeTabId: opts.activate === false ? l.activeTabId : tab.id }
    })
  }, [patch])
  const closeTab = useCallback((id: string) => patch((l) => { const t = l.tabs.find((x) => x.id === id); if (!t || (t.pinned && l.tabs.length === 1)) return {}; closedStack.push(t); if (closedStack.length > 20) closedStack.shift(); const idx = l.tabs.findIndex((x) => x.id === id); const tabs = l.tabs.filter((x) => x.id !== id); const activeTabId = l.activeTabId === id ? (tabs[Math.min(idx, tabs.length - 1)]?.id ?? tabs[0]?.id ?? '') : l.activeTabId; return { tabs: tabs.length ? tabs : base.tabs, activeTabId: tabs.length ? activeTabId : base.activeTabId, split: l.split?.tabId === id ? null : l.split } }), [patch, base])
  const closeOthers = useCallback((id: string) => patch((l) => { l.tabs.filter((t) => t.id !== id && !t.pinned).forEach((t) => closedStack.push(t)); return { tabs: l.tabs.filter((t) => t.id === id || t.pinned), activeTabId: id, split: null } }), [patch])
  const closeAll = useCallback(() => patch((l) => { const keep = l.tabs.filter((t) => t.pinned); l.tabs.filter((t) => !t.pinned).forEach((t) => closedStack.push(t)); const tabs = keep.length ? keep : [{ id: 'home', route: 'dashboard', pinned: true } as TabDef]; return { tabs, activeTabId: tabs[0]!.id, split: null } }), [patch])
  const closeLeft = useCallback((id: string) => patch((l) => { const i = l.tabs.findIndex((t) => t.id === id); l.tabs.filter((t, j) => j < i && !t.pinned).forEach((t) => closedStack.push(t)); const tabs = l.tabs.filter((t, j) => j >= i || t.pinned); return { tabs, activeTabId: tabs.some((t) => t.id === l.activeTabId) ? l.activeTabId : id } }), [patch])
  const closeWhere = useCallback((pred: (t: TabDef) => boolean) => patch((l) => { const tabs = l.tabs.filter((t) => t.pinned || !pred(t)); l.tabs.filter((t) => !t.pinned && pred(t)).forEach((t) => closedStack.push(t)); const safe = tabs.length ? tabs : [{ id: 'home', route: 'dashboard', pinned: true } as TabDef]; return { tabs: safe, activeTabId: safe.some((t) => t.id === l.activeTabId) ? l.activeTabId : safe[safe.length - 1]!.id } }), [patch])
  const setTabColor = useCallback((id: string, color?: string) => patch((l) => ({ tabs: l.tabs.map((t) => (t.id === id ? { ...t, color } : t)) })), [patch])
  /** Chrome-style named groups: assign a tab (creating the group when `name` is new), keep grouped tabs adjacent. */
  const setTabGroup = useCallback((id: string, group: { id?: string; name?: string; color?: string } | null) => patch((l) => {
    let groups = [...(l.tabGroups ?? [])]
    let gid: string | undefined
    if (group) { const existing = group.id ? groups.find((g) => g.id === group.id) : groups.find((g) => g.name.toLowerCase() === (group.name ?? '').toLowerCase()); if (existing) gid = existing.id; else { gid = `g${Date.now().toString(36)}`; groups.push({ id: gid, name: group.name ?? 'Group', color: group.color ?? 'primary' }) } }
    const tabs = l.tabs.map((t) => (t.id === id ? { ...t, group: gid, color: gid ? (groups.find((g) => g.id === gid)?.color ?? t.color) : t.color } : t))
    // keep groups contiguous: move the tab next to its group mates
    if (gid) { const i = tabs.findIndex((t) => t.id === id); const [tab] = tabs.splice(i, 1); const last = tabs.map((t, k) => (t.group === gid ? k : -1)).filter((k) => k >= 0).pop(); tabs.splice(last === undefined ? i : last + 1, 0, tab!) }
    groups = groups.filter((g) => tabs.some((t) => t.group === g.id))
    return { tabs, tabGroups: groups }
  }), [patch])
  const toggleTabGroup = useCallback((gid: string) => patch((l) => ({ tabGroups: (l.tabGroups ?? []).map((g) => (g.id === gid ? { ...g, collapsed: !g.collapsed } : g)) })), [patch])
  const renameTabGroup = useCallback((gid: string, name: string, color?: string) => patch((l) => ({ tabGroups: (l.tabGroups ?? []).map((g) => (g.id === gid ? { ...g, name, color: color ?? g.color } : g)), tabs: color ? l.tabs.map((t) => (t.group === gid ? { ...t, color } : t)) : l.tabs })), [patch])
  const toggleRailGroup = useCallback((g: string) => patch((l) => ({ railCollapsed: l.railCollapsed.includes(g) ? l.railCollapsed.filter((x) => x !== g) : [...l.railCollapsed, g] })), [patch])
  const closeRight = useCallback((id: string) => patch((l) => { const i = l.tabs.findIndex((t) => t.id === id); return { tabs: l.tabs.filter((t, j) => j <= i || t.pinned), activeTabId: l.tabs.findIndex((t) => t.id === l.activeTabId) > i ? id : l.activeTabId } }), [patch])
  const pinTab = useCallback((id: string) => patch((l) => ({ tabs: l.tabs.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t)).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned)) })), [patch])
  const moveTab = useCallback((from: number, to: number) => patch((l) => { const tabs = [...l.tabs]; const [t] = tabs.splice(from, 1); tabs.splice(to, 0, t!); return { tabs } }), [patch])
  const activate = useCallback((id: string) => patch({ activeTabId: id }), [patch])
  const setTabRoute = useCallback((id: string, route: string, params?: Record<string, string>, title?: string) => patch((l) => ({ tabs: l.tabs.map((t) => (t.id === id ? { ...t, route, params, title: title ?? t.title } : t)) })), [patch])
  const duplicateTab = useCallback((id: string) => patch((l) => { const t = l.tabs.find((x) => x.id === id); if (!t) return {}; const copy = { ...t, id: newTabId(), pinned: false }; const i = l.tabs.findIndex((x) => x.id === id); const tabs = [...l.tabs]; tabs.splice(i + 1, 0, copy); return { tabs, activeTabId: copy.id } }), [patch])
  const setSplit = useCallback((tabId: string | null) => patch((l) => ({ split: tabId ? { tabId, ratio: l.split?.ratio ?? 0.5 } : null })), [patch])
  const setSplitRatio = useCallback((ratio: number) => patch((l) => (l.split ? { split: { ...l.split, ratio: Math.min(0.8, Math.max(0.2, ratio)) } } : {})), [patch])
  const setPane = useCallback((k: string, px: number) => patch((l) => ({ panes: { ...l.panes, [k]: px } })), [patch])
  const setBlocks = useCallback((area: string, fn: (b: { order: string[]; hidden: string[]; spans?: Record<string, number> }) => { order: string[]; hidden: string[]; spans?: Record<string, number> }) => patch((l) => ({ blocks: { ...l.blocks, [area]: fn(l.blocks[area] ?? { order: [], hidden: [] }) } })), [patch])
  const dock = useCallback((p: Partial<WorkspaceLayout['dock']>) => patch((l) => ({ dock: { ...l.dock, ...p } })), [patch])
  const dockBlock = useCallback((blockId: string, onDock: boolean) => patch((l) => ({ dock: { ...l.dock, open: onDock ? true : l.dock.open, panel: onDock ? 'docked' : l.dock.panel, docked: onDock ? [...new Set([...l.dock.docked, blockId])] : l.dock.docked.filter((b) => b !== blockId) } })), [patch])
  const reset = useCallback(() => write(e, {}), [e])
  return { layout, loaded, locked, shell, patch, openTab, closeTab, closeOthers, closeRight, closeAll, closeLeft, closeWhere, setTabColor, setTabGroup, toggleTabGroup, renameTabGroup, toggleRailGroup, pinTab, moveTab, activate, setTabRoute, duplicateTab, setSplit, setSplitRatio, setPane, setBlocks, dock, dockBlock, reset }
}
export type LayoutApi = ReturnType<typeof useLayout>
