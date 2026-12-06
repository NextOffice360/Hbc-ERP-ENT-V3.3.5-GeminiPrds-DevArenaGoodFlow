import { useEffect, useState } from 'react'
import { LOGO } from '@/lib/brand'
import { Bell, Cloud, CloudOff, Command, DoorClosed, DoorOpen, ExternalLink, HelpCircle, Keyboard, LayoutGrid, Languages, LogOut, Maximize, Menu, Minimize, Moon, PanelLeft, PanelLeftClose, PanelRight, Search, Sun, UserRound } from 'lucide-react'
import { cx, fmtTime } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useOutbox } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import { ROLES } from '@/services/schemas'
import { DEMO_USERS } from '@/services/permissions'
import { useKey } from '@/lib/hooks'
import { useTheme } from '@/theme/ThemeProvider'
import { LANGS } from '@/theme/tokens'
import { useMotionPolicy } from '@/theme/motion'
import { Badge, MenuList, Popover, Select, Tooltip, useToast } from '@/components/primitives'
import { GROUPS, MODULES } from './registry'
import { useRoute } from './router'
import { TOURS, tourForRoute } from './tours'
import { startTour } from '@/components/shared/Tour'
import { openShortcuts } from '@/components/shared/guidance'
import { useBranches } from '@/services/ErpContext'
import { useWorkspace } from './WorkspaceContext'
import { NotificationCenter, useVisibleUnread } from './NotificationCenter'
import { applyUpdate, useInstallPrompt } from '@/services/pwa'

/** Top command bar: brand + branch, search/palette, live gate pill, sync pill, bell, language, mode, dock toggle, user menu. */
export function TopBar({ onMenu }: { onMenu?: () => void }) {
  const t = useT()
  const erp = useErp()
  const theme = useTheme()
  const toast = useToast()
  const { policies } = usePolicies()
  const { edge } = useMotionPolicy()
  const unread = useVisibleUnread(erp.session.role)
  const [fs, setFs] = useState(typeof document !== 'undefined' && (!!document.fullscreenElement || document.documentElement.dataset.fullscreen === 'true'))
  useEffect(() => {
    const fn = () => setFs(!!document.fullscreenElement || document.documentElement.dataset.fullscreen === 'true')
    document.addEventListener('fullscreenchange', fn)
    return () => document.removeEventListener('fullscreenchange', fn)
  }, [])
  const toggleFs = async () => {
    const isCurrentlyFs = !!document.fullscreenElement || document.documentElement.dataset.fullscreen === 'true'
    if (isCurrentlyFs) {
      document.documentElement.dataset.fullscreen = 'off'
      setFs(false)
      try { if (document.fullscreenElement) await document.exitFullscreen() } catch { /* ignore */ }
      return
    }
    try {
      await document.documentElement.requestFullscreen()
      setFs(true)
    } catch {
      // In iframes where requestFullscreen is restricted by parent policy:
      // engage seamless full-window CSS fullscreen mode!
      document.documentElement.dataset.fullscreen = 'true'
      setFs(true)
      toast({ kind: 'info', title: 'Full screen mode enabled', detail: 'App expanded to fill entire view. Press Esc or click toggle to exit.' })
    }
  }
  useKey('Escape', () => {
    if (document.documentElement.dataset.fullscreen === 'true') {
      document.documentElement.dataset.fullscreen = 'off'
      setFs(false)
    }
  }, { always: true, enabled: fs })
  const outbox = useOutbox()
  const branches = useBranches()
  const { setPaletteOpen, open, layout: api } = useWorkspace()
  const route = useRoute()
  const railMode = api.layout.rail
  const cycleRail = () => api.patch({ rail: railMode === 'expanded' ? 'icons' : railMode === 'icons' ? 'hidden' : 'expanded' })
  const apps = MODULES.filter((m) => m.id !== 'bot' && (!m.permission || erp.can(m.permission)) && (!m.feature || policies.features[m.feature] !== false))
  const [bell, setBell] = useState(false)
  const pwa = useInstallPrompt()
  const [updateReady, setUpdateReady] = useState(false)
  useEffect(() => { const fn = () => setUpdateReady(true); window.addEventListener('hbc:sw-update', fn); return () => window.removeEventListener('hbc:sw-update', fn) }, [])
  const queued = outbox.filter((o) => o.status === 'queued' || o.status === 'syncing').length
  const failed = outbox.filter((o) => o.status === 'failed').length
  const shift = erp.openShift
  const roleItems = ROLES.filter((r) => !['supplier', 'dealer', 'referral'].includes(r)).map((r) => ({ label: t(`role.${r}`), sub: DEMO_USERS[r], checked: erp.session.role === r, onClick: () => { erp.setSession({ role: r, userName: DEMO_USERS[r], userId: `usr-${r}` }); toast({ kind: 'info', title: `Now previewing as ${t(`role.${r}`)}`, detail: 'Permissions and Hidden Sensitive Fields re-evaluated in every open tab' }) } }))
  return (
    <header data-testid="topbar" className="h-12 shrink-0 border-b border-line bg-surface/95 backdrop-blur flex items-center gap-1.5 px-2 sm:px-3 min-w-0 overflow-x-clip">
      {onMenu && <button type="button" aria-label="Menu" data-testid="mobile-menu" onClick={onMenu} className="btn btn-ghost btn-icon lg:hidden"><Menu size={18} /></button>}
      {!onMenu && <Tooltip content={`Navigation: ${railMode} · click to cycle expanded → icons → hidden`} shortcut="Ctrl+B"><button type="button" data-testid="rail-cycle" aria-label="Toggle navigation" onClick={cycleRail} className="btn btn-ghost btn-icon-sm hidden lg:inline-flex">{railMode === 'hidden' ? <PanelLeft size={16} /> : <PanelLeftClose size={16} />}</button></Tooltip>}
      {!onMenu && <Popover width={420} align="start" title="All apps" trigger={({ toggle }) => <Tooltip content="All apps & portals"><button type="button" data-testid="app-switcher" aria-label="All apps" onClick={toggle} className="btn btn-ghost btn-icon-sm hidden lg:inline-flex"><LayoutGrid size={16} /></button></Tooltip>}>{(close) => <div className="p-2 max-h-[70vh] overflow-auto">{GROUPS.map((g) => { const items = apps.filter((m) => m.group === g.id); if (!items.length) return null; return <div key={g.id} className="mb-2"><div className="label px-1 py-1">{t(`grp.${g.id}`, g.label)}</div><div className="grid grid-cols-3 gap-1">{items.map((m) => <button key={m.id} type="button" data-testid={`app-${m.id}`} onClick={() => { open(m.id); close() }} className="flex flex-col items-center gap-1 p-2 rounded-hbc-sm hover:bg-surface-2 text-xs text-center"><span className="text-primary [&>svg]:w-5 [&>svg]:h-5">{m.icon}</span><span className="truncate w-full">{t(`nav.${m.id}`, m.title)}</span></button>)}</div></div> })}</div>}</Popover>}
      <button type="button" onClick={() => open('dashboard')} className="flex items-center gap-2 min-w-0 me-1 shrink-0">
        <img src={LOGO} alt="" className="w-7 h-7 rounded shrink-0" />
        <span className="leading-tight hidden md:block text-start"><span className="block font-semibold text-sm truncate">{policies.company.name}</span><span className="block text-2xs text-muted num">ERP v3.3.5 · {erp.adapter.kind === 'preview' ? 'Preview' : 'Live'}</span></span>
      </button>
      {(branches.data?.length ?? 0) > 1 && <Select aria-label="Branch" value={erp.session.branchId} onChange={(e) => erp.setSession({ branchId: e.target.value })} options={(branches.data ?? []).filter((b) => b.enabled).map((b) => ({ value: b.id, label: theme.prefs.lang === 'ur' ? b.nameUr || b.name : b.name }))} className="!w-auto !min-h-[30px] text-xs hidden sm:block max-w-[170px]" data-testid="branch-select" />}

      <button type="button" data-testid="palette-trigger" onClick={() => setPaletteOpen(true)} className="flex-1 min-w-0 max-w-xl mx-1 input !min-h-[32px] flex items-center gap-2 text-muted text-xs cursor-text overflow-hidden">
        <Search size={14} /><span className="truncate flex-1 text-start">{t('a.searchAll', 'Search products, customers, orders, settings, actions…')}</span><span className="hidden sm:inline-flex gap-1"><kbd className="kbd">/</kbd><kbd className="kbd">Ctrl K</kbd></span>
      </button>

      {/* Gate pill — live via Dexie liveQuery in ErpProvider */}
      <button type="button" data-testid="gate-pill" onClick={() => open('shift')} className={cx('chip border !py-1 !px-2.5 whitespace-nowrap', shift ? 'bg-success/10 text-success border-success/30' : 'bg-danger/10 text-danger border-danger/30', edge('newOrder', !!shift, 'success'))} title={shift ? `Opened ${fmtTime(shift.openedAt)} by ${shift.openedBy}` : 'Open a shift to sell, return, collect or dispatch'}>
        {shift ? <DoorOpen size={13} /> : <DoorClosed size={13} />}<span className="hidden sm:inline">{shift ? t('gate.open', 'Shop Open') : t('gate.closed', 'Shop Closed')}</span>{shift && <Num className="hidden md:inline text-2xs opacity-80">{fmtTime(shift.openedAt)}</Num>}
      </button>
      {/* Sync pill — navigator.onLine + simulate offline; count = outbox rows */}
      <button type="button" data-testid="sync-pill" onClick={() => erp.setOnline(!erp.online)} className={cx('chip border !py-1 !px-2.5 whitespace-nowrap', !erp.online ? 'bg-warning/15 text-warning border-warning/30' : failed ? 'bg-danger/10 text-danger border-danger/30' : 'bg-surface-2 text-muted border-line', (queued > 0 || !erp.online) && edge('syncing', true, 'warn'))} title={erp.online ? 'Online · click to simulate offline' : 'Offline · writes queue locally · click to reconnect'}>
        {erp.online ? <Cloud size={13} /> : <CloudOff size={13} />}<span className="hidden sm:inline">{erp.online ? (queued ? 'Syncing' : t('s.synced', 'Synced')) : t('s.offline')}</span>{(queued > 0 || failed > 0) && <span data-testid="sync-count"><Num className="text-2xs">{queued}{failed ? ` · ${failed} failed` : ''}</Num></span>}
      </button>

      <Popover width={400} open={bell} onOpenChange={setBell} closeOnClick={false} align="end" trigger={({ toggle }) => <button type="button" data-testid="bell" aria-label="Notifications" onClick={toggle} className="btn btn-ghost btn-icon relative"><Bell size={17} />{unread > 0 && <span data-testid="bell-count" className="absolute top-1 end-1 min-w-[16px] h-4 px-1 rounded-full bg-danger text-white text-2xs leading-4 text-center num">{unread > 99 ? '99+' : unread}</span>}</button>}>
        {(close) => <NotificationCenter onNavigate={close} />}
      </Popover>
      <Popover width={200} align="end" trigger={({ toggle }) => <button type="button" aria-label="Language" onClick={toggle} className="btn btn-ghost btn-icon hidden sm:inline-flex" data-testid="lang-trigger"><Languages size={17} /></button>}>
        {(close) => <MenuList close={close} items={LANGS.map((l) => ({ label: <span className={l.id === 'ur' ? 'ur' : ''}>{l.native}</span>, sub: l.label, checked: theme.prefs.lang === l.id, onClick: () => theme.setLang(l.id) }))} />}
      </Popover>
      <button type="button" aria-label="Light / Dark" onClick={() => theme.setMode(theme.resolvedMode === 'dark' ? 'light' : 'dark')} className="btn btn-ghost btn-icon hidden sm:inline-flex">{theme.resolvedMode === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
      <Tooltip content={fs ? 'Exit full screen (Esc)' : 'Full screen mode'} shortcut="F11"><button type="button" data-testid="fullscreen-toggle" aria-label={fs ? 'Exit full screen' : 'Full screen'} aria-pressed={fs} onClick={toggleFs} className="btn btn-ghost btn-icon inline-flex">{fs ? <Minimize size={17} /> : <Maximize size={17} />}</button></Tooltip>
      <Tooltip content="Open in full browser window"><button type="button" data-testid="open-full-tab" aria-label="Open in full browser window" onClick={() => window.open(window.location.href, '_blank')} className="btn btn-ghost btn-icon inline-flex"><ExternalLink size={16} /></button></Tooltip>
      {theme.prefs.shell !== 'touch-flow' && <button type="button" data-testid="dock-toggle" aria-label="Right dock" aria-pressed={api.layout.dock.open} onClick={() => api.dock({ open: !api.layout.dock.open })} className={cx('btn btn-ghost btn-icon hidden lg:inline-flex', api.layout.dock.open && 'text-primary bg-primary/10')}><PanelRight size={17} /></button>}
      <Popover width={280} align="end" trigger={({ toggle }) => <button type="button" data-testid="user-menu" onClick={toggle} className="btn btn-ghost !px-1.5 gap-1.5"><span className="w-7 h-7 rounded-full bg-primary/15 text-primary grid place-items-center text-xs font-semibold">{erp.session.userName.slice(0, 1)}</span><span className="hidden xl:block text-start leading-tight"><span className="block text-xs font-medium max-w-[120px] truncate">{erp.session.userName.split(' (')[0]}</span><span className="block text-2xs text-muted">{t(`role.${erp.session.role}`)}</span></span></button>}>
        {(close) => <div><div className="px-3 py-2 border-b border-line text-xs"><div className="font-medium">{erp.session.userName}</div><div className="text-muted flex items-center gap-1"><UserRound size={11} /> {t(`role.${erp.session.role}`)} · <Num>{erp.session.deviceId}</Num></div></div><div className="label px-3 pt-2">Preview as role (Owner only)</div><MenuList dense close={close} items={roleItems} /><div className="border-t border-line"><MenuList dense close={close} items={[{ label: 'Command palette', icon: <Command size={14} />, shortcut: 'Ctrl K', onClick: () => setPaletteOpen(true) }, { label: 'Keyboard shortcuts', sub: 'Ctrl / · Shift ?', icon: <Keyboard size={14} />, onClick: openShortcuts }, { label: 'Show me around this screen', sub: (tourForRoute(route.path) ?? TOURS.shell!).title, icon: <HelpCircle size={14} />, onClick: () => startTour(tourForRoute(route.path) ?? TOURS.shell!) }, ...(pwa.available ? [{ label: 'Install app on this device', sub: 'Works offline · opens like a desktop app', onClick: () => { void pwa.install() } }] : []), ...(updateReady ? [{ label: 'Update available — reload', sub: 'New version downloaded', onClick: applyUpdate }] : []), { label: 'Lock / switch user', icon: <LogOut size={14} />, onClick: () => erp.setSession({ loggedIn: false }) }]} /></div></div>}
      </Popover>
      {updateReady && <button type="button" onClick={applyUpdate} className="chip bg-info/15 text-info border border-info/30">Update ready</button>}{erp.error && <Badge tone="danger">{erp.error}</Badge>}
    </header>
  )
}
