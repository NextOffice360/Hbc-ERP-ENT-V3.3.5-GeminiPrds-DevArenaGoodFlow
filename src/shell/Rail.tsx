import { registerDismiss } from '@/lib/dismiss'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronsLeft, ChevronsRight, ExternalLink, EyeOff, GripVertical, Pin, PlusSquare, RotateCcw, Search, X } from 'lucide-react'
import { cx } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useCounts } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import { Kebab, Tooltip, openContextMenu, contextMenusEnabled } from '@/components/primitives'
import { GROUPS, MODULES, type ModuleDef } from './registry'
import { useRoute } from './router'
import { useWorkspace } from './WorkspaceContext'

/**
 * Left navigation rail · 3 modes: expanded (icon + text, collapsible groups with small chevrons) · icons (tooltips, hover-to-expand flyout)
 * · hidden (3 px edge indicator; hover or click reveals the rail as an overlay, pin keeps it). Role + feature filtered, live badges,
 * drag-reorder with click guard, hide / restore, right-click menu — all persisted per shell.
 */
export function Rail() {
  const t = useT()
  const { can, session } = useErp()
  const { policies } = usePolicies()
  const counts = useCounts()
  const route = useRoute()
  const { layout: api, open, popOut } = useWorkspace()
  const { rail, railOrder, railHidden, railWidth, railCollapsed } = api.layout
  const [drag, setDrag] = useState<string | null>(null)
  const dragEndedAt = useRef(0)
  const [peek, setPeek] = useState(false)
  const [railSearch, setRailSearch] = useState('')
  const peekTimer = useRef<number | undefined>(undefined)
  const peekRef = useRef<HTMLElement>(null)
  useEffect(() => { if (!peek || rail === 'expanded') return; return registerDismiss({ inside: (t) => !!peekRef.current?.contains(t) || !!(t as Element).closest?.('[data-testid="rail-edge"],[data-testid="rail"]'), close: () => { window.clearTimeout(peekTimer.current); setPeek(false) }, alive: () => !peekRef.current || document.contains(peekRef.current) }) }, [peek, rail])
  const hoverExpand = policies.ux?.hoverExpandRail !== false
  const edgeIndicator = policies.ux?.railEdgeIndicator !== false
  useEffect(() => { setPeek(false) }, [rail, route.path])
  useEffect(() => () => window.clearTimeout(peekTimer.current), [])
  const visible = MODULES.filter((m) => m.id !== 'bot' && (!m.permission || can(m.permission)) && (!m.roles || m.roles.includes(session.role)) && (!m.feature || policies.features[m.feature] !== false))
  const order = (ids: ModuleDef[]) => [...ids].sort((a, b) => { const ia = railOrder.indexOf(a.id), ib = railOrder.indexOf(b.id); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) })
  const badge = (m: ModuleDef) => (m.badge ? counts[m.badge === 'orders' ? 'orders' : m.badge] : 0)
  const onDrop = (target: string) => { if (!drag || drag === target) return; const ids = order(visible).map((m) => m.id); const from = ids.indexOf(drag), to = ids.indexOf(target); ids.splice(to, 0, ids.splice(from, 1)[0]!); api.patch({ railOrder: ids }); setDrag(null); dragEndedAt.current = Date.now() }
  const itemMenu = (m: ModuleDef) => [
    { label: 'Open', onClick: () => open(m.id) }, { label: 'Open in new tab', icon: <PlusSquare size={13} />, shortcut: 'Ctrl+click', onClick: () => open(m.id, undefined, { newTab: true }) }, { label: 'Pop out to a window', icon: <ExternalLink size={13} />, onClick: () => popOut(m.id) },
    { divider: true, label: '' }, { label: 'Hide from rail', icon: <EyeOff size={13} />, disabled: api.locked, onClick: () => api.patch({ railHidden: [...railHidden, m.id] }) },
  ]
  const startPeek = () => { if (!hoverExpand) return; window.clearTimeout(peekTimer.current); peekTimer.current = window.setTimeout(() => setPeek(true), rail === 'hidden' ? 120 : 260) }
  const endPeek = () => { window.clearTimeout(peekTimer.current); peekTimer.current = window.setTimeout(() => setPeek(false), 180) }

  const list = (iconsOnly: boolean, overlay = false) => {
    const q = railSearch.trim().toLowerCase()
    const matchingModules = q
      ? visible.filter((m) => {
          const title = (t(`nav.${m.id}`, m.title) || '').toLowerCase()
          const id = m.id.toLowerCase()
          const grp = (GROUPS.find((g) => g.id === m.group)?.label || '').toLowerCase()
          return title.includes(q) || id.includes(q) || grp.includes(q)
        })
      : []

    return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden py-1 flex flex-col">
      {/* Global Side-Rail Search (RAW-23 Section 1.1) */}
      {!iconsOnly && (
        <div className="px-2 pt-1 pb-1.5 border-b border-line/60 shrink-0">
          <div className="relative">
            <Search size={13} className="absolute start-2 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
            <input
              type="text"
              value={railSearch}
              onChange={(e) => setRailSearch(e.target.value)}
              placeholder="Search modules..."
              data-testid="rail-search-input"
              className="input ps-7 pe-6 !h-7 text-xs w-full bg-surface-2/60 border-line/80 focus:bg-surface rounded-hbc-xs"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setRailSearch('')
                  ;(e.target as HTMLElement).blur()
                } else if (e.key === 'Enter' && matchingModules.length > 0) {
                  open(matchingModules[0]!.id)
                  setRailSearch('')
                  if (overlay) setPeek(false)
                }
              }}
            />
            {railSearch && (
              <button
                type="button"
                onClick={() => setRailSearch('')}
                className="absolute end-1.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink p-0.5 rounded"
                aria-label="Clear rail search"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filtered Search Results View */}
      {q && !iconsOnly ? (
        <div className="flex flex-col gap-0.5 py-1 px-1" data-testid="rail-search-results">
          {matchingModules.length === 0 ? (
            <div className="px-3 py-4 text-xs text-muted text-center">No modules match "{railSearch}"</div>
          ) : (
            matchingModules.map((m) => {
              const active = route.path === m.id
              const grp = GROUPS.find((g) => g.id === m.group)
              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`nav-${m.id}`}
                  onClick={() => {
                    open(m.id)
                    setRailSearch('')
                    if (overlay) setPeek(false)
                  }}
                  className={cx(
                    'flex items-center gap-2.5 w-full py-1.5 px-2 rounded-hbc-sm text-xs text-start transition-colors',
                    active ? 'bg-primary/10 text-primary font-medium' : 'text-ink/80 hover:bg-surface-2'
                  )}
                >
                  <span className="shrink-0 text-muted">{m.icon}</span>
                  <div className="flex-1 min-w-0">
                    <span className="block truncate">{t(`nav.${m.id}`, m.title)}</span>
                    {grp && <span className="block text-2xs text-muted truncate opacity-80">{grp.label}</span>}
                  </div>
                </button>
              )
            })
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto overflow-x-hidden py-1">
      {GROUPS.map((g) => {
        const items = order(visible.filter((m) => m.group === g.id && !railHidden.includes(m.id)))
        if (!items.length) return null
        const collapsed = railCollapsed.includes(g.id) && !iconsOnly
        return (
          <div key={g.id} className="mb-1.5">
            {!iconsOnly && <button type="button" onClick={() => api.toggleRailGroup(g.id)} aria-expanded={!collapsed} className="label w-full px-3 py-1 flex items-center justify-between hover:text-ink group/g" data-testid={`rail-group-${g.id}`}><span>{t(`grp.${g.id}`, g.label)}</span><ChevronDown size={12} className={cx('transition-transform opacity-0 group-hover/g:opacity-100', collapsed && '-rotate-90 opacity-60')} /></button>}
            {iconsOnly && <div className="mx-3 my-1 border-t border-line/60" />}
            {!collapsed && items.map((m) => {
              const active = route.path === m.id
              const n = badge(m)
              const btn = (
                <button type="button" data-testid={`nav-${m.id}`} onClick={(e) => { if (Date.now() - dragEndedAt.current < 250) return; open(m.id, undefined, { newTab: e.ctrlKey || e.metaKey }); if (overlay) setPeek(false) }} onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); open(m.id, undefined, { newTab: true }) } }} className={cx('flex items-center gap-2.5 flex-1 min-w-0 py-1.5 text-sm', iconsOnly ? 'justify-center px-0' : 'px-2.5')} aria-current={active ? 'page' : undefined} aria-label={iconsOnly ? t(`nav.${m.id}`, m.title) : undefined}>
                  <span className="relative shrink-0">{m.icon}{n > 0 && iconsOnly && <span className="absolute -top-1.5 -end-2 chip bg-danger text-white !px-1 !py-0 text-2xs num">{n > 99 ? '99+' : n}</span>}</span>
                  {!iconsOnly && <span className="truncate flex-1 text-start">{t(`nav.${m.id}`, m.title)}</span>}
                  {!iconsOnly && n > 0 && <span className={cx('chip num', m.badge === 'approvals' ? 'bg-warning/15 text-warning' : 'bg-primary/10 text-primary')}><Num>{n}</Num></span>}
                  {!iconsOnly && m.gated && <span className="w-1.5 h-1.5 rounded-full bg-success/70" title="Needs an open shift" />}
                </button>
              )
              return (
                <div key={m.id} draggable={!api.locked && !iconsOnly} onDragStart={() => setDrag(m.id)} onDragEnd={() => { dragEndedAt.current = Date.now(); setDrag(null) }} onDragOver={(e) => e.preventDefault()} onDrop={() => onDrop(m.id)} onContextMenu={(e) => { if (contextMenusEnabled()) openContextMenu(e, itemMenu(m), t(`nav.${m.id}`, m.title)) }} className={cx('group/nav relative mx-2 flex items-center rounded-hbc-sm', active ? 'bg-primary/10 text-primary' : 'text-ink/80 hover:bg-surface-2')}>
                  {iconsOnly ? <Tooltip content={<span className="flex items-center gap-2">{t(`nav.${m.id}`, m.title)}{n > 0 && <span className="chip bg-primary/15 text-primary num">{n}</span>}</span>} side="end">{btn}</Tooltip> : btn}
                  {!iconsOnly && !api.locked && <span className="opacity-0 group-hover/nav:opacity-100 flex items-center pe-1"><GripVertical size={12} className="text-muted cursor-grab" /><Kebab size={12} className="!w-5 !h-5" width={200} items={itemMenu(m)} /></span>}
                </div>
              )
            })}
          </div>
        )
      })}
      {railHidden.length > 0 && !iconsOnly && <button type="button" onClick={() => api.patch({ railHidden: [] })} className="mx-4 mt-2 text-xs text-muted hover:text-ink inline-flex items-center gap-1"><RotateCcw size={11} /> Show {railHidden.length} hidden</button>}
        </div>
      )}
    </div>
  )
}
  const footer = (iconsOnly: boolean) => (
    <div className="border-t border-line p-1.5 flex items-center justify-between gap-1">
      <Tooltip content={iconsOnly ? 'Expand navigation' : 'Collapse to icons'} shortcut="Ctrl+B" side="end"><button type="button" data-testid="rail-toggle" onClick={() => api.patch({ rail: iconsOnly ? 'expanded' : 'icons' })} className="btn btn-ghost btn-icon-sm" aria-label={iconsOnly ? 'Expand navigation' : 'Collapse to icons'}>{iconsOnly ? <ChevronsRight size={15} className="rtl:rotate-180" /> : <ChevronsLeft size={15} className="rtl:rotate-180" />}</button></Tooltip>
      {!iconsOnly && <span className="text-2xs text-muted truncate">{session.userName.split(' (')[0]} · {t(`role.${session.role}`)}</span>}
    </div>
  )
  const overlayRail = peek && (rail !== 'expanded') && (
    <nav ref={peekRef} aria-label="Modules (preview)" data-testid="rail-peek" onMouseEnter={() => window.clearTimeout(peekTimer.current)} onMouseLeave={endPeek} className="fixed top-12 bottom-0 start-0 z-40 flex flex-col bg-surface border-e border-line shadow-hbc-lg flyout-in" style={{ width: railWidth }}>
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-line text-xs text-muted"><span>Navigation</span><Tooltip content="Keep the navigation open"><button type="button" onClick={() => { api.patch({ rail: 'expanded' }); setPeek(false) }} className="btn btn-ghost btn-icon-sm" aria-label="Pin navigation" data-testid="rail-pin"><Pin size={13} /></button></Tooltip></div>
      {list(false, true)}
    </nav>
  )
  if (rail === 'hidden') {
    return (
      <>
        {edgeIndicator && <div data-testid="rail-edge" role="button" tabIndex={0} aria-label="Show navigation" title="Navigation hidden · hover or click to reveal · Ctrl+B" onMouseEnter={startPeek} onMouseLeave={endPeek} onClick={() => setPeek(true)} onFocus={() => setPeek(true)} onKeyDown={(e) => { if (e.key === 'Enter') setPeek(true) }} className="fixed top-12 bottom-0 start-0 w-[6px] z-30 group/edge cursor-pointer"><span className="absolute inset-y-0 start-0 w-[3px] bg-primary/50 group-hover/edge:w-[5px] group-hover/edge:bg-primary transition-all" /></div>}
        {overlayRail}
      </>
    )
  }
  const iconsOnly = rail === 'icons'
  return (
    <>
      <nav aria-label="Modules" data-testid="rail" data-mode={rail} onKeyDown={(e) => { if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return; const items = Array.from((e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[data-testid^="nav-"]')); const i = items.indexOf(document.activeElement as HTMLElement); if (i < 0 && e.key !== 'Home' && e.key !== 'End') return; e.preventDefault(); const n = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; items[n]?.focus() }} onMouseEnter={iconsOnly ? startPeek : undefined} onMouseLeave={iconsOnly ? endPeek : undefined} className={cx('shrink-0 border-e border-line bg-surface flex flex-col min-h-0', iconsOnly ? 'w-[60px]' : '')} style={iconsOnly ? undefined : { width: railWidth }}>
        {list(iconsOnly)}
        {footer(iconsOnly)}
      </nav>
      {iconsOnly && overlayRail}
    </>
  )
}
