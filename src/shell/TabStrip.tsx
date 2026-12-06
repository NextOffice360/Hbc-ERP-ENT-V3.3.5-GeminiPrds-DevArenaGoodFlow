import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Columns2, Copy, ExternalLink, FolderPlus, History, Pin, PinOff, Plus, Search, X } from 'lucide-react'
import { cx } from '@/lib/format'
import { useT } from '@/i18n'
import { Popover, Tooltip, openContextMenu, type MenuItem } from '@/components/primitives'
import { useDrafts } from '@/services/live'
import { moduleById } from './registry'
import { useWorkspace } from './WorkspaceContext'
import { navigate } from './router'
import { popClosedTab, closedTabCount, type TabDef, type TabGroup } from './layoutStore'

const COLORS: { id: string; cls: string; label: string }[] = [{ id: 'primary', cls: 'bg-primary', label: 'Blue' }, { id: 'accent', cls: 'bg-accent', label: 'Accent' }, { id: 'success', cls: 'bg-success', label: 'Green' }, { id: 'warning', cls: 'bg-warning', label: 'Amber' }, { id: 'danger', cls: 'bg-danger', label: 'Red' }, { id: 'info', cls: 'bg-info', label: 'Teal' }]
const colorCls = (id?: string) => COLORS.find((c) => c.id === id)?.cls ?? 'bg-primary'

/**
 * Chrome / VS Code tab strip v3: named collapsible groups (chips), colours, pin, duplicate, split, pop out,
 * Close / others / left / right / saved / all, reopen closed (Ctrl+Shift+T), Ctrl+Tab · Ctrl+PgUp/PgDn · Ctrl+1…9 (9 = last),
 * tab search (Ctrl+Shift+F), hover previews, mouse-wheel horizontal scroll, overflow arrows, ← → focus movement, right-click menu.
 */
export function TabStrip() {
  const t = useT()
  const { layout: api, popOut, setPaletteOpen } = useWorkspace()
  const { tabs, activeTabId, split } = api.layout
  const groups: TabGroup[] = api.layout.tabGroups ?? []
  const drafts = useDrafts()
  const dragIdx = useRef<number | null>(null)
  const [overIdx, setOverIdx] = useState<number | null>(null)
  const stripRef = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState({ left: false, right: false })
  const [searchOpen, setSearchOpen] = useState(false)
  const [q, setQ] = useState('')
  const titleOf = (tab: TabDef) => tab.title ?? (moduleById(tab.route)?.title ? t(`nav.${tab.route}`, moduleById(tab.route)!.title) : tab.route)
  const isUnsaved = (tab: TabDef) => drafts.some((d) => (d.route ?? '').startsWith(`#/${tab.route}`))
  const measure = () => { const el = stripRef.current; if (!el) return; setOverflow({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 }) }
  useEffect(() => { measure(); const el = stripRef.current; if (!el) return; const ro = new ResizeObserver(measure); ro.observe(el); el.addEventListener('scroll', measure); const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth) { el.scrollLeft += e.deltaY; e.preventDefault() } }; el.addEventListener('wheel', wheel, { passive: false }); return () => { ro.disconnect(); el.removeEventListener('scroll', measure); el.removeEventListener('wheel', wheel) } }, [tabs.length])
  useEffect(() => { const el = stripRef.current?.querySelector<HTMLElement>(`[data-testid="tab-${activeTabId}"]`); el?.scrollIntoView({ inline: 'nearest', block: 'nearest' }) }, [activeTabId])
  const activate = (tab: TabDef) => { api.activate(tab.id); navigate(tab.route, tab.params) }
  const reopen = () => { const tab = popClosedTab(); if (tab) api.openTab(tab.route, tab.params, { title: tab.title, newTab: true }) }
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && e.shiftKey && e.key.toLowerCase() === 't') { e.preventDefault(); reopen() }
      else if (ctrl && e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); setSearchOpen(true) }
      else if (ctrl && (e.key === 'Tab' || e.key === 'PageDown' || e.key === 'PageUp')) { e.preventDefault(); const i = tabs.findIndex((x) => x.id === activeTabId); const dir = e.key === 'PageUp' || (e.key === 'Tab' && e.shiftKey) ? -1 : 1; const next = tabs[(i + dir + tabs.length) % tabs.length]; if (next) activate(next) }
      else if (ctrl && !e.shiftKey && !e.altKey && /^[1-9]$/.test(e.key)) { const target = e.key === '9' ? tabs[tabs.length - 1] : tabs[Number(e.key) - 1]; if (target) { e.preventDefault(); activate(target) } }
    }
    window.addEventListener('keydown', fn); return () => window.removeEventListener('keydown', fn)
  }, [tabs, activeTabId, api]) // eslint-disable-line react-hooks/exhaustive-deps
  const groupMenu = (tab: TabDef): MenuItem[] => [
    ...groups.filter((g) => g.id !== tab.group).map<MenuItem>((g) => ({ label: <span className="inline-flex items-center gap-1.5"><span className={cx('w-2.5 h-2.5 rounded-full', colorCls(g.color))} />Add to “{g.name}”</span>, onClick: () => api.setTabGroup(tab.id, { id: g.id }) })),
    { label: 'New group…', icon: <FolderPlus size={13} />, onClick: () => { const name = window.prompt('Group name', titleOf(tab).split(' ')[0] ?? 'Group'); if (name) api.setTabGroup(tab.id, { name, color: tab.color ?? 'primary' }) } },
    ...(tab.group ? [{ label: 'Remove from group', onClick: () => api.setTabGroup(tab.id, null) }] : []),
  ]
  const menu = (tab: TabDef, i: number): MenuItem[] => [
    { label: <span className="flex items-center gap-1.5"><span className="text-xs text-muted me-1">Colour</span>{COLORS.map((c) => <span key={c.id} role="button" aria-label={c.label} title={c.label} onClick={(e) => { e.stopPropagation(); api.setTabColor(tab.id, tab.color === c.id ? undefined : c.id) }} className={cx('w-4 h-4 rounded-full border-2', c.cls, tab.color === c.id ? 'border-ink' : 'border-transparent hover:border-line')} />)}<span role="button" aria-label="No colour" onClick={(e) => { e.stopPropagation(); api.setTabColor(tab.id, undefined) }} className="w-4 h-4 rounded-full border border-line grid place-items-center text-2xs">×</span></span> },
    { label: <span className="text-xs text-muted">Group</span> }, ...groupMenu(tab),
    { divider: true, label: '' },
    { label: tab.pinned ? 'Unpin tab' : 'Pin tab', icon: tab.pinned ? <PinOff size={14} /> : <Pin size={14} />, onClick: () => api.pinTab(tab.id) },
    { label: 'Duplicate', icon: <Copy size={14} />, onClick: () => api.duplicateTab(tab.id) },
    { label: split?.tabId === tab.id ? 'Exit split view' : 'Open in split view', icon: <Columns2 size={14} />, shortcut: 'Ctrl+\\', disabled: tab.id === activeTabId && split?.tabId !== tab.id, onClick: () => api.setSplit(split?.tabId === tab.id ? null : tab.id) },
    { label: 'Pop out to new window', icon: <ExternalLink size={14} />, onClick: () => popOut(tab.route, tab.params) },
    { divider: true, label: '' },
    { label: 'Close', shortcut: 'Ctrl+W', disabled: tab.pinned && tabs.length === 1, onClick: () => api.closeTab(tab.id) },
    { label: 'Close others', onClick: () => api.closeOthers(tab.id) },
    { label: 'Close to the left', disabled: i === 0, onClick: () => api.closeLeft(tab.id) },
    { label: 'Close to the right', disabled: i === tabs.length - 1, onClick: () => api.closeRight(tab.id) },
    { label: 'Close saved (keep unsaved drafts)', onClick: () => api.closeWhere((x) => !isUnsaved(x)) },
    { label: 'Close all', danger: true, onClick: () => api.closeAll() },
    { divider: true, label: '' },
    { label: 'Reopen closed tab', icon: <History size={14} />, shortcut: 'Ctrl+Shift+T', disabled: closedTabCount() === 0, onClick: reopen },
  ]
  const groupChipMenu = (g: TabGroup): MenuItem[] => [
    { label: g.collapsed ? 'Expand group' : 'Collapse group', icon: <ChevronDown size={13} />, onClick: () => api.toggleTabGroup(g.id) },
    { label: 'Rename…', onClick: () => { const name = window.prompt('Group name', g.name); if (name) api.renameTabGroup(g.id, name) } },
    { label: <span className="flex items-center gap-1.5"><span className="text-xs text-muted me-1">Colour</span>{COLORS.map((c) => <span key={c.id} role="button" aria-label={c.label} onClick={(e) => { e.stopPropagation(); api.renameTabGroup(g.id, g.name, c.id) }} className={cx('w-4 h-4 rounded-full border-2', c.cls, g.color === c.id ? 'border-ink' : 'border-transparent')} />)}</span> },
    { divider: true, label: '' },
    { label: 'Ungroup', onClick: () => tabs.filter((x) => x.group === g.id).forEach((x) => api.setTabGroup(x.id, null)) },
    { label: 'Close group', danger: true, onClick: () => api.closeWhere((x) => x.group === g.id) },
  ]
  const scrollBy = (dx: number) => stripRef.current?.scrollBy({ left: dx, behavior: 'smooth' })
  const onStripKey = (e: React.KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    const els = Array.from(stripRef.current?.querySelectorAll<HTMLElement>('[role=tab]') ?? []); const i = els.indexOf(document.activeElement as HTMLElement); if (i < 0) return
    e.preventDefault(); const n = e.key === 'Home' ? 0 : e.key === 'End' ? els.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + els.length) % els.length; els[n]?.focus()
  }
  const results = useMemo(() => { const s = q.trim().toLowerCase(); return tabs.filter((tab) => !s || `${titleOf(tab)} ${tab.route} ${JSON.stringify(tab.params ?? {})}`.toLowerCase().includes(s)) }, [tabs, q]) // eslint-disable-line react-hooks/exhaustive-deps
  const rendered = new Set<string>()
  return (
    <div className="flex items-end h-9 border-b border-line bg-surface-2/60 shrink-0 min-w-0 overflow-x-clip" role="tablist" data-testid="tabstrip" onKeyDown={onStripKey}>
      {overflow.left && <button type="button" onClick={() => scrollBy(-240)} className="btn btn-ghost btn-icon-sm mb-0.5 shrink-0" aria-label="Scroll tabs left" data-testid="tabs-scroll-left"><ChevronLeft size={14} /></button>}
      <div ref={stripRef} className="flex items-end gap-0.5 px-1 overflow-x-auto overflow-y-hidden min-w-0 flex-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((tab, i) => {
          const active = tab.id === activeTabId
          const mod = moduleById(tab.route)
          const g = tab.group ? groups.find((x) => x.id === tab.group) : undefined
          const firstOfGroup = !!g && !rendered.has(g.id); if (g) rendered.add(g.id)
          const unsaved = isUnsaved(tab)
          const hiddenByGroup = !!g?.collapsed && !active
          return (
            <span key={tab.id} className="contents">
              {g && firstOfGroup && <button type="button" onClick={() => api.toggleTabGroup(g.id)} onContextMenu={(e) => openContextMenu(e, groupChipMenu(g), g.name)} className={cx('h-7 mb-0.5 ms-1 px-2 rounded-full text-xs font-medium text-white inline-flex items-center gap-1 shrink-0', colorCls(g.color))} title={`${g.name} · ${tabs.filter((x) => x.group === g.id).length} tabs · click to ${g.collapsed ? 'expand' : 'collapse'}`} data-testid={`tab-group-${g.id}`} aria-expanded={!g.collapsed}><ChevronDown size={11} className={cx('transition-transform', g.collapsed && '-rotate-90')} />{g.name}{g.collapsed && <span className="opacity-80">· {tabs.filter((x) => x.group === g.id).length}</span>}</button>}
              {!hiddenByGroup && <Tooltip content={<span className="flex flex-col gap-0.5"><span className="font-medium">{titleOf(tab)}</span><span className="text-muted">#/{tab.route}{tab.params && Object.keys(tab.params).length ? '?' + new URLSearchParams(tab.params).toString() : ''}</span>{unsaved && <span className="text-warning">Unsaved draft</span>}{g && <span className="text-muted">Group: {g.name}</span>}</span>} delay={600} side="bottom">
                <div role="tab" tabIndex={active ? 0 : -1} aria-selected={active} data-testid={`tab-${tab.id}`} data-route={tab.route} data-color={tab.color} data-group={tab.group} draggable
                  onDragStart={() => { dragIdx.current = i }} onDragOver={(e) => { e.preventDefault(); setOverIdx(i) }} onDragLeave={() => setOverIdx(null)} onDrop={() => { if (dragIdx.current !== null && dragIdx.current !== i) api.moveTab(dragIdx.current, i); dragIdx.current = null; setOverIdx(null) }}
                  onClick={() => activate(tab)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(tab) } if (e.key === 'Delete') api.closeTab(tab.id) }} onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); api.closeTab(tab.id) } }} onContextMenu={(e) => openContextMenu(e, menu(tab, i), titleOf(tab))}
                  className={cx('group/tab relative flex items-center gap-1.5 h-8 max-w-[220px] min-w-[96px] px-3 rounded-t-hbc-sm border border-b-0 text-xs cursor-pointer select-none transition-colors shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-primary/40', active ? 'bg-surface border-line text-ink -mb-px pb-px' : 'bg-transparent border-transparent text-muted hover:bg-surface/70 hover:text-ink', overIdx === i && 'ring-2 ring-primary/40', split?.tabId === tab.id && 'italic', g && 'ms-0.5')}>
                  {(tab.color || g) && <span className={cx('absolute top-0 inset-x-2 h-[2px] rounded-b', colorCls(g?.color ?? tab.color))} />}
                  {tab.pinned ? <Pin size={11} className="shrink-0 text-primary" /> : <span className="shrink-0 text-muted [&>svg]:w-3.5 [&>svg]:h-3.5">{mod?.icon}</span>}
                  <span className="truncate">{titleOf(tab)}</span>
                  {unsaved && <span className="w-1.5 h-1.5 rounded-full bg-warning shrink-0" title="Unsaved draft in this screen" />}
                  {!(tab.pinned && tabs.length === 1) && <button type="button" aria-label="Close tab" tabIndex={-1} onClick={(e) => { e.stopPropagation(); api.closeTab(tab.id) }} className={cx('shrink-0 rounded-full p-0.5 hover:bg-danger/15 hover:text-danger', active ? 'opacity-70' : 'opacity-0 group-hover/tab:opacity-70')}><X size={11} /></button>}
                </div>
              </Tooltip>}
            </span>
          )
        })}
      </div>
      {overflow.right && <button type="button" onClick={() => scrollBy(240)} className="btn btn-ghost btn-icon-sm mb-0.5 shrink-0" aria-label="Scroll tabs right" data-testid="tabs-scroll-right"><ChevronRight size={14} /></button>}
      <Tooltip content="New tab · search anything" shortcut="Ctrl+K"><button type="button" aria-label="New tab (Ctrl+K)" onClick={() => setPaletteOpen(true)} className="btn btn-ghost btn-icon-sm mb-0.5 ms-1 shrink-0"><Plus size={14} /></button></Tooltip>
      <Popover width={320} align="end" open={searchOpen} onOpenChange={(o) => { setSearchOpen(o); if (!o) setQ('') }} closeOnClick={false} trigger={({ toggle }) => <Tooltip content="Search open tabs" shortcut="Ctrl+Shift+F"><button type="button" aria-label="Search tabs" onClick={toggle} className="btn btn-ghost btn-icon-sm mb-0.5 shrink-0" data-testid="tab-search"><Search size={13} /><ChevronDown size={10} /></button></Tooltip>}>
        {(close) => <div className="p-2 flex flex-col gap-1 text-sm" data-testid="tab-search-panel"><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) { activate(results[0]); close() } }} placeholder={`Search ${tabs.length} open tabs…`} className="input !min-h-[30px] text-xs" /><div className="max-h-[50vh] overflow-auto">{results.map((tab) => <button key={tab.id} type="button" onClick={() => { activate(tab); close() }} className={cx('w-full text-start px-2 py-1.5 rounded hover:bg-surface-2 flex items-center gap-2 text-xs', tab.id === activeTabId && 'bg-primary/5')}><span className="text-muted [&>svg]:w-3.5 [&>svg]:h-3.5">{moduleById(tab.route)?.icon}</span><span className="flex-1 min-w-0 truncate">{titleOf(tab)}</span>{tab.group && <span className={cx('w-2 h-2 rounded-full', colorCls(groups.find((g) => g.id === tab.group)?.color))} />}<span role="button" aria-label="Close tab" onClick={(e) => { e.stopPropagation(); api.closeTab(tab.id) }} className="text-muted hover:text-danger"><X size={11} /></span></button>)}{results.length === 0 && <div className="text-xs text-muted p-2">No tab matches.</div>}</div></div>}
      </Popover>
      <Tooltip content="Reopen closed tab" shortcut="Ctrl+Shift+T"><button type="button" aria-label="Reopen closed tab" onClick={reopen} disabled={closedTabCount() === 0} className="btn btn-ghost btn-icon-sm mb-0.5 shrink-0 disabled:opacity-30" data-testid="tabs-reopen"><History size={13} /></button></Tooltip>
      <span className="text-2xs text-muted pb-2 px-2 hidden xl:inline whitespace-nowrap">Ctrl+1…9 · Ctrl+Tab · Ctrl+W · right-click for groups</span>
    </div>
  )
}
