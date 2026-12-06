import { lazy, Suspense, useMemo, type ReactNode } from 'react'
import { Activity, Bell, Bot, Calculator, ChevronDown, EyeOff, FileEdit, GripVertical, LifeBuoy, MessageSquare, PanelRightClose, Pin, ScanLine, ShieldCheck } from 'lucide-react'
import { cx, fmtRelative } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp, useRecentAudit } from '@/services/ErpContext'
import { useDrafts, usePendingApprovals, useSuggestions, useThreads } from '@/services/live'
import { useWorkspace } from './WorkspaceContext'
import { NotificationCenter } from './NotificationCenter'
import { ResizeHandle } from './ResizeHandle'
import { ActionButton, Badge, Kebab, Spinner } from '@/components/primitives'
import { DOCK_PANELS } from './layoutStore'
import { navigate } from './router'
import { DockedBlocksHost } from './dockedBlocks'

const QuickCalc = lazy(() => import('@/modules/products/QuickCalc'))
const DockScanner = lazy(() => import('./DockScanner'))

const META: Record<string, { label: string; icon: ReactNode }> = {
  activity: { label: 'Activity', icon: <Activity size={14} /> }, notifications: { label: 'Notifications', icon: <Bell size={14} /> }, approvals: { label: 'Approvals', icon: <ShieldCheck size={14} /> }, drafts: { label: 'Drafts', icon: <FileEdit size={14} /> },
  ai: { label: 'AI Suggestions', icon: <Bot size={14} /> }, chat: { label: 'Messenger', icon: <MessageSquare size={14} /> }, calc: { label: 'Margin Calc', icon: <Calculator size={14} /> }, scanner: { label: 'Scanner', icon: <ScanLine size={14} /> }, help: { label: 'Help', icon: <LifeBuoy size={14} /> }, docked: { label: 'Docked blocks', icon: <Pin size={14} /> },
}

/** Right dock: resizable, panels reorderable/collapsible/hideable, hosts docked blocks (A1, A3, A10). */
export function RightDock() {
  const { layout: api } = useWorkspace()
  const { dock } = api.layout
  const t = useT()
  if (!dock.open) return null
  const panels = [...dock.panels.filter((p) => !dock.hidden.includes(p)), ...(dock.docked.length ? ['docked'] : [])]
  const activeId = panels.includes(dock.panel) ? dock.panel : panels[0] ?? 'activity'
  const move = (id: string, dir: -1 | 1) => { const ps = [...dock.panels]; const i = ps.indexOf(id); const j = i + dir; if (i < 0 || j < 0 || j >= ps.length) return; ps.splice(j, 0, ps.splice(i, 1)[0]!); api.dock({ panels: ps }) }
  return (
    <aside data-testid="right-dock" className="flex shrink-0 min-h-0 border-s border-line bg-surface" style={{ width: dock.width }}>
      <ResizeHandle axis="x" value={dock.width} min={260} max={720} invert onChange={(w) => api.dock({ width: w })} onReset={() => api.dock({ width: 340 })} label="Resize right dock" testId="dock-handle" className="-ms-[3px]" />
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-center gap-0.5 px-1 h-9 border-b border-line overflow-x-auto">
          {panels.map((id) => { const m = META[id] ?? { label: id, icon: null }; return <button key={id} type="button" data-testid={`dock-tab-${id}`} aria-selected={activeId === id} onClick={() => api.dock({ panel: id })} className={cx('chip !py-1 whitespace-nowrap', activeId === id ? 'bg-primary/15 text-primary' : 'text-muted hover:text-ink')} title={m.label}>{m.icon}<span className="hidden xl:inline">{m.label}</span></button> })}
          <span className="flex-1" />
          <Kebab size={14} width={220} items={[...dock.panels.map((id) => ({ label: `${dock.hidden.includes(id) ? 'Show' : 'Hide'} ${META[id]?.label ?? id}`, icon: <EyeOff size={13} />, checked: !dock.hidden.includes(id), onClick: () => api.dock({ hidden: dock.hidden.includes(id) ? dock.hidden.filter((h) => h !== id) : [...dock.hidden, id] }) })), { divider: true, label: '' }, { label: 'Move active panel left', onClick: () => move(activeId, -1) }, { label: 'Move active panel right', onClick: () => move(activeId, 1) }, { label: 'Reset dock', onClick: () => api.dock({ panels: [...DOCK_PANELS], hidden: [], width: 340, collapsed: [] }) }]} />
          <button type="button" aria-label="Close dock" onClick={() => api.dock({ open: false })} className="btn btn-ghost btn-icon-sm"><PanelRightClose size={15} /></button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto">
          <Suspense fallback={<div className="p-6 text-center"><Spinner /></div>}>
            {activeId === 'activity' && <ActivityPanel />}
            {activeId === 'notifications' && <NotificationCenter embedded />}
            {activeId === 'approvals' && <ApprovalsPanel />}
            {activeId === 'drafts' && <DraftsPanel />}
            {activeId === 'ai' && <AiPanel />}
            {activeId === 'chat' && <ChatPanel />}
            {activeId === 'calc' && <div className="p-3"><QuickCalc compact /></div>}
            {activeId === 'scanner' && <DockScanner />}
            {activeId === 'help' && <HelpPanel />}
            {activeId === 'docked' && <DockedBlocksHost />}
          </Suspense>
        </div>
        <div className="border-t border-line px-2 py-1 text-2xs text-muted flex items-center gap-1"><GripVertical size={10} /> {t('dock.hint', 'Drag the edge to resize · ⋮ to reorder / hide panels')}</div>
      </div>
    </aside>
  )
}

function ActivityPanel() {
  const audit = useRecentAudit(80)
  return <div className="text-xs">{audit.length === 0 && <div className="p-4 text-muted text-center">No activity yet</div>}{audit.map((a) => <div key={a.id} className="px-3 py-1.5 border-b border-line/60"><div className="flex items-center gap-1"><span className="font-medium truncate">{a.action}</span><span className="text-muted truncate">· {a.entity}{a.entityId ? ` ${a.entityId}` : ''}</span></div>{a.detail && <div className="text-muted truncate">{a.detail}</div>}<div className="text-2xs text-muted/80 num">{a.user} · {fmtRelative(a.ts)}{a.hash ? ` · #${a.hash.slice(0, 6)}` : ''}</div></div>)}</div>
}
function ApprovalsPanel() {
  const erp = useErp(); const list = usePendingApprovals()
  return <div className="text-xs">{list.length === 0 && <div className="p-4 text-muted text-center">Nothing waiting for approval</div>}{list.map((a) => <div key={a.id} className="px-3 py-2 border-b border-line/60 flex flex-col gap-1"><div className="font-medium">{a.title}</div><div className="text-muted">{a.by} · {fmtRelative(a.ts)}{a.amount ? <> · <Num>Rs {a.amount.toLocaleString()}</Num></> : null}</div>{erp.can('approvals.resolve') && <div className="flex gap-1"><ActionButton size="sm" variant="success" onClick={() => erp.commands.approvals.resolve(a.id, 'approved')}>Approve</ActionButton><ActionButton size="sm" variant="outline" onClick={() => erp.commands.approvals.resolve(a.id, 'rejected')}>Reject</ActionButton><button type="button" onClick={() => navigate('approvals', { id: a.id })} className="btn btn-ghost btn-sm ms-auto">Open</button></div>}</div>)}</div>
}
function DraftsPanel() {
  const drafts = useDrafts(); const erp = useErp()
  return <div className="text-xs">{drafts.length === 0 && <div className="p-4 text-muted text-center">No saved drafts</div>}{drafts.map((d) => <div key={d.formId} className="px-3 py-2 border-b border-line/60 flex items-center gap-2"><FileEdit size={13} className="text-muted" /><span className="flex-1 min-w-0"><span className="block truncate font-medium">{d.title || d.formId}</span><span className="block text-muted num">{fmtRelative(d.updatedAt)}{d.route ? ` · ${d.route}` : ''}</span></span>{d.route && <button type="button" onClick={() => navigate(d.route!.replace(/^#\/?/, '').split('?')[0]!, Object.fromEntries(new URLSearchParams(d.route!.split('?')[1] ?? '')))} className="btn btn-outline btn-sm">Resume</button>}<button type="button" onClick={() => erp.adapter.drafts.remove(d.formId)} className="btn btn-ghost btn-sm text-muted">✕</button></div>)}</div>
}
function AiPanel() {
  const erp = useErp(); const sug = useSuggestions('open')
  return <div className="text-xs"><div className="px-3 py-2 flex items-center gap-2 border-b border-line"><span className="font-medium">{sug.length} open findings</span><span className="flex-1" /><ActionButton size="sm" variant="outline" onClick={() => erp.commands.ai.runAll('manual')} progressLabel="Running…">Run agents</ActionButton></div>{sug.slice(0, 40).map((s) => <div key={s.id} className="px-3 py-2 border-b border-line/60"><div className="flex items-center gap-1.5"><Badge tone={s.severity === 'danger' ? 'danger' : s.severity === 'warning' ? 'warning' : 'info'} className="!text-2xs">{s.agentId}</Badge><span className="font-medium truncate">{s.title}</span></div>{s.detail && <div className="text-muted truncate">{s.detail}</div>}<div className="flex gap-1 mt-1"><button type="button" onClick={() => navigate('ai', { id: s.id })} className="btn btn-outline btn-sm">{s.action?.label ?? 'Open'}</button><button type="button" onClick={() => erp.commands.ai.resolve(s.id, 'dismissed')} className="btn btn-ghost btn-sm text-muted">Dismiss</button></div></div>)}</div>
}
function ChatPanel() {
  const threads = useThreads()
  return <div className="text-xs">{threads.slice(0, 30).map((th) => <button key={th.id} type="button" onClick={() => navigate('messenger', { id: th.id })} className="w-full text-start px-3 py-2 border-b border-line/60 hover:bg-surface-2"><div className="flex items-center gap-1"><span className="font-medium truncate flex-1">{th.subject}</span><Badge tone={th.status === 'open' ? 'info' : th.status === 'waiting' ? 'warning' : 'neutral'} className="!text-2xs">{th.status}</Badge></div><div className="text-muted truncate">{th.messages[th.messages.length - 1]?.text ?? '—'}</div><div className="text-2xs text-muted/80 num">{th.queue} · {fmtRelative(th.updatedAt)}</div></button>)}</div>
}
function HelpPanel() {
  const rows = useMemo(() => [['Ctrl K', 'Command palette / new tab'], ['/', 'Focus search'], ['Esc', 'Close top-most overlay'], ['F6', 'Hold bill (POS)'], ['F8', 'Charge (POS)'], ['Alt 1…9', 'Switch tab'], ['Ctrl W', 'Close tab'], ['Ctrl \\', 'Split view'], ['Ctrl B', 'Toggle rail'], ['Ctrl .', 'Toggle right dock'], ['Shift+click', 'Range select rows'], ['Drag', 'Reorder tabs, rail items, blocks, dock panels']], [])
  return <div className="p-3 text-xs flex flex-col gap-1">{rows.map(([k, v]) => <div key={k} className="flex items-center gap-2"><kbd className="kbd min-w-[64px]">{k}</kbd><span className="text-muted">{v}</span></div>)}<div className="mt-3 text-muted"><ChevronDown size={11} className="inline" /> Every block header has a hover ⋮ menu: Move, Pin, Dock, Pop out, Hide, Export, Copy, AI, Discuss, Activity, collapse defaults.</div></div>
}
