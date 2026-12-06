import { useMemo, useState } from 'react'
import { BellOff, Check, CheckCheck, ChevronDown, Clock, MoreHorizontal, Trash2 } from 'lucide-react'
import { cx, fmtRelative } from '@/lib/format'
import { useNow } from '@/lib/hooks'
import { useErp, usePref } from '@/services/ErpContext'
import { useNotifications } from '@/services/live'
import type { Notification, Role } from '@/services/schemas'
import { ActionButton, Badge, EmptyState, Kebab, Tooltip, useConfirmOptional, type MenuItem, type Tone } from '@/components/primitives'
import { useWorkspace, type DrawerKind } from './WorkspaceContext'

const TONE: Record<string, Tone> = { info: 'info', success: 'success', warning: 'warning', danger: 'danger' }
const TYPE_LABEL: Record<string, string> = { approval: 'Approvals', order: 'Orders', stock: 'Stock', stockout: 'Stock-outs', arrival: 'Arrivals', agent: 'AI agents', khata: 'Khata', shift: 'Shifts', system: 'System', message: 'Messages', sync: 'Sync', price: 'Prices' }
const HOUR = 3600000

/** Notifications visible for this device: muted types and snoozed items removed (prefs), newest first. Also used for the bell count. */
export function useVisibleNotifications(role: Role, limit = 60) {
  const list = useNotifications(role, limit)
  const [muted] = usePref<Record<string, number>>('notif:muted', {})
  const [snoozed] = usePref<Record<string, number>>('notif:snoozed', {})
  const now = Date.now()
  return useMemo(() => list.filter((n) => !((muted[n.type] ?? 0) > now) && !((snoozed[n.id] ?? 0) > now)), [list, muted, snoozed, now])
}
export function useVisibleUnread(role: Role) { const xs = useVisibleNotifications(role, 300); return xs.filter((n) => !n.read).length }

/** Notification centre v2 · grouped by type with collapsible headers and "+n" stacks; per-item ⋯ (read / unread / snooze / mute type / open); deep links; inline approvals. */
export function NotificationCenter({ onNavigate, embedded }: { onNavigate?: () => void; embedded?: boolean }) {
  const erp = useErp()
  const confirm = useConfirmOptional()
  const list = useVisibleNotifications(erp.session.role, embedded ? 200 : 80)
  const { open } = useWorkspace()
  const [filter, setFilter] = useState<'all' | 'unread'>('unread')
  const [collapsed, setCollapsed] = usePref<string[]>('notif:collapsed', [])
  const [expandedAll, setExpandedAll] = useState<string[]>([])
  const [, setMuted] = usePref<Record<string, number>>('notif:muted', {})
  const [muted] = usePref<Record<string, number>>('notif:muted', {})
  const [, setSnoozed] = usePref<Record<string, number>>('notif:snoozed', {})
  useNow(30000)
  const rows = filter === 'unread' ? list.filter((n) => !n.read) : list
  const groups = useMemo(() => { const m = new Map<string, Notification[]>(); for (const n of rows) m.set(n.type, [...(m.get(n.type) ?? []), n]); return [...m.entries()].sort((a, b) => (b[1].filter((n) => !n.read).length - a[1].filter((n) => !n.read).length) || (b[1][0]!.ts - a[1][0]!.ts)) }, [rows])
  const go = async (n: Notification) => {
    await erp.commands.notifications.markRead([n.id])
    if (n.deepLink) open(n.deepLink.route, n.deepLink.params, n.deepLink.drawer ? { drawer: { kind: n.deepLink.drawer.kind as DrawerKind, props: n.deepLink.drawer.props } } : undefined)
    onNavigate?.()
  }
  const mutedTypes = Object.entries(muted).filter(([, until]) => until > Date.now())
  const itemMenu = (n: Notification): MenuItem[] => [
    { label: 'Open record', disabled: !n.deepLink, onClick: () => void go(n) },
    { label: n.read ? 'Mark as unread' : 'Mark as read', icon: <Check size={13} />, onClick: () => void erp.commands.notifications.markRead([n.id], !n.read) },
    { divider: true, label: '' },
    { label: 'Snooze 1 hour', icon: <Clock size={13} />, onClick: () => setSnoozed((s) => ({ ...s, [n.id]: Date.now() + HOUR })) },
    { label: 'Snooze until tomorrow', icon: <Clock size={13} />, onClick: () => { const d = new Date(); d.setHours(24, 0, 0, 0); setSnoozed((s) => ({ ...s, [n.id]: d.getTime() })) } },
    { label: `Mute “${TYPE_LABEL[n.type] ?? n.type}” for today`, icon: <BellOff size={13} />, onClick: () => { const d = new Date(); d.setHours(24, 0, 0, 0); setMuted((m) => ({ ...m, [n.type]: d.getTime() })) } },
  ]
  return (
    <div className={cx('flex flex-col', embedded ? 'h-full' : 'max-h-[70vh]')} data-testid="notification-center">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-line text-xs">
        <span className="font-semibold text-sm">Notifications</span>
        <button type="button" onClick={() => setFilter('unread')} className={cx('chip', filter === 'unread' ? 'bg-primary/15 text-primary' : 'bg-surface-2 text-muted')}>Unread {list.filter((n) => !n.read).length}</button>
        <button type="button" onClick={() => setFilter('all')} className={cx('chip', filter === 'all' ? 'bg-primary/15 text-primary' : 'bg-surface-2 text-muted')}>All</button>
        <span className="flex-1" />
        <Tooltip content="Mark all as read"><button type="button" onClick={() => erp.commands.notifications.markAllRead()} className="btn btn-ghost btn-icon-sm" aria-label="Mark all read"><CheckCheck size={13} /></button></Tooltip>
        <Tooltip content="Clear all notifications"><button type="button" onClick={async () => { if (await confirm({ title: 'Clear all notifications?', message: 'Records and approvals are not affected — only this list is emptied.', tone: 'warning', confirmLabel: 'Clear' })) await erp.commands.notifications.clear(0) }} className="btn btn-ghost btn-icon-sm text-muted" aria-label="Clear all"><Trash2 size={13} /></button></Tooltip>
      </div>
      {mutedTypes.length > 0 && <div className="px-3 py-1 text-xs text-muted bg-warning/5 border-b border-line/60 flex items-center gap-2 flex-wrap"><BellOff size={11} /> Muted today: {mutedTypes.map(([k]) => <button key={k} type="button" onClick={() => setMuted((m) => { const c = { ...m }; delete c[k]; return c })} className="chip bg-surface-2 hover:bg-surface">{TYPE_LABEL[k] ?? k} ×</button>)}</div>}
      <div className="overflow-y-auto flex-1 min-h-0">
        {rows.length === 0 && <EmptyState title="All caught up" sub="New orders, approvals, stock-outs, arrivals and agent findings land here — each one opens the exact record." className="p-6" />}
        {groups.map(([type, items]) => {
          const isCollapsed = collapsed.includes(type)
          const showAll = expandedAll.includes(type)
          const shown = showAll ? items : items.slice(0, 3)
          const unread = items.filter((n) => !n.read).length
          return (
            <div key={type} data-testid={`notif-group-${type}`} className="border-b border-line/60">
              <div className="flex items-center gap-1.5 px-2 py-1.5 text-xs bg-surface-2/50 hr-parent">
                <button type="button" onClick={() => setCollapsed((c) => (c.includes(type) ? c.filter((x) => x !== type) : [...c, type]))} aria-expanded={!isCollapsed} className="flex items-center gap-1.5 flex-1 min-w-0 text-start font-medium"><ChevronDown size={12} className={cx('transition-transform', isCollapsed && '-rotate-90 rtl:rotate-90')} /><span className="truncate">{TYPE_LABEL[type] ?? type}</span><span className="chip bg-surface text-muted num">{items.length}</span>{unread > 0 && <span className="chip bg-primary/15 text-primary num">{unread} new</span>}</button>
                <span className="hr flex items-center gap-0.5">{unread > 0 && <Tooltip content="Mark this group read"><button type="button" onClick={() => erp.commands.notifications.markRead(items.map((n) => n.id))} className="btn btn-ghost btn-icon-sm" aria-label="Mark group read"><Check size={12} /></button></Tooltip>}<Kebab size={13} className="!w-6 !h-6" trigger={<MoreHorizontal size={13} />} label="Group options" items={[{ label: `Mute “${TYPE_LABEL[type] ?? type}” for today`, icon: <BellOff size={13} />, onClick: () => { const d = new Date(); d.setHours(24, 0, 0, 0); setMuted((m) => ({ ...m, [type]: d.getTime() })) } }, { label: 'Mark all in group read', onClick: () => void erp.commands.notifications.markRead(items.map((n) => n.id)) }]} /></span>
              </div>
              {!isCollapsed && shown.map((n) => (
                <div key={n.id} data-testid="notification-item" className={cx('px-3 py-2 flex gap-2 hr-parent border-t border-line/40', !n.read && 'bg-primary/[0.04]')}>
                  <span className={cx('mt-1.5 w-2 h-2 rounded-full shrink-0', n.severity === 'danger' ? 'bg-danger' : n.severity === 'warning' ? 'bg-warning' : n.severity === 'success' ? 'bg-success' : 'bg-info', !n.read && 'pulse')} />
                  <button type="button" onClick={() => go(n)} className="flex-1 min-w-0 text-start">
                    <div className="text-sm leading-snug flex items-center gap-1.5"><span className={cx('truncate', !n.read && 'font-medium')}>{n.title}</span>{n.severity !== 'info' && <Badge tone={TONE[n.severity]} className="!text-2xs !px-1.5 shrink-0">{n.severity}</Badge>}</div>
                    {n.detail && <div className="text-xs text-muted truncate">{n.detail}</div>}
                    <div className="text-2xs text-muted/80 num">{fmtRelative(n.ts)}{n.deepLink ? ` · opens ${n.deepLink.route}` : ''}</div>
                  </button>
                  {n.type === 'approval' && n.recordId && <InlineApproval id={n.recordId} />}
                  <span className="hr flex items-start gap-0.5">{!n.read && <Tooltip content="Mark read"><button type="button" onClick={() => erp.commands.notifications.markRead([n.id])} className="btn btn-ghost btn-icon-sm text-muted" aria-label="Mark read"><Check size={12} /></button></Tooltip>}<Kebab size={13} className="!w-6 !h-6" trigger={<MoreHorizontal size={13} />} label="Notification options" items={itemMenu(n)} /></span>
                </div>
              ))}
              {!isCollapsed && items.length > 3 && <button type="button" onClick={() => setExpandedAll((x) => (showAll ? x.filter((y) => y !== type) : [...x, type]))} className="w-full text-start px-8 py-1.5 text-xs text-primary hover:bg-surface-2" data-testid={`notif-more-${type}`}>{showAll ? 'Show less' : `+${items.length - 3} more`}</button>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function InlineApproval({ id }: { id: string }) {
  const erp = useErp()
  const [state, setState] = useState<'pending' | 'approved' | 'rejected' | 'gone'>('pending')
  const decide = async (d: 'approved' | 'rejected') => { try { await erp.commands.approvals.resolve(id, d); setState(d) } catch (e) { setState('gone'); throw e } }
  if (!erp.can('approvals.resolve')) return null
  if (state !== 'pending') return <Badge tone={state === 'approved' ? 'success' : state === 'rejected' ? 'danger' : 'neutral'} className="self-center">{state}</Badge>
  return <span className="flex flex-col gap-1 self-center"><ActionButton size="sm" variant="success" onClick={() => decide('approved')} progressLabel="…" successLabel="✓">Approve</ActionButton><ActionButton size="sm" variant="outline" onClick={() => decide('rejected')} progressLabel="…" successLabel="✓">Reject</ActionButton></span>
}
