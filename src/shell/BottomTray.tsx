import { ChevronDown, ChevronUp, DoorOpen, FileEdit, RefreshCw } from 'lucide-react'
import { cx, fmtPKR, fmtRelative } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp, useOutboxCount } from '@/services/ErpContext'
import { useDraftStatuses } from '@/services/drafts'
import { useOutbox, useSalesSince } from '@/services/live'
import { useWorkspace } from './WorkspaceContext'
import { DirtyStatusBar } from '@/components/primitives'

/** Bottom tray · shift summary, drafts, outbox, sync; collapsible (persisted). DirtyStatusBar renders inline here. */
export function BottomTray() {
  const t = useT()
  const erp = useErp()
  const { layout: api, open } = useWorkspace()
  const drafts = useDraftStatuses()
  const queued = useOutboxCount()
  const outbox = useOutbox()
  const failed = outbox.filter((o) => o.status === 'failed').length
  const start = new Date(); start.setHours(0, 0, 0, 0)
  const today = useSalesSince(start.getTime(), erp.session.branchId)
  const total = today.filter((s) => s.type === 'sale' && s.status === 'completed').reduce((a, s) => a + s.total, 0)
  const collapsed = !api.layout.tray
  return (
    <div data-testid="tray" className={cx('shrink-0 border-t border-line bg-surface-2/70 text-xs', collapsed ? 'h-6' : 'min-h-8')}>
      <div className="h-full flex items-center gap-3 px-3 overflow-x-auto">
        <button type="button" data-testid="tray-toggle" aria-expanded={!collapsed} onClick={() => api.patch({ tray: collapsed })} className="text-muted hover:text-ink inline-flex items-center gap-1">{collapsed ? <ChevronUp size={12} /> : <ChevronDown size={12} />}{!collapsed && 'Tray'}</button>
        {!collapsed && <>
          <button type="button" onClick={() => open('shift')} className="inline-flex items-center gap-1 hover:text-ink"><DoorOpen size={12} className={erp.gateOpen ? 'text-success' : 'text-danger'} />{erp.gateOpen ? <>Shift since <Num>{fmtRelative(erp.openShift!.openedAt)}</Num> · <Num>{today.filter((s) => s.type === 'sale' && s.status === 'completed').length}</Num> bills · <Num>{fmtPKR(total)}</Num></> : t('gate.closed', 'Shop Closed')}</button>
          <span className="text-line">|</span>
          {drafts.length > 0 ? <span className="inline-flex items-center gap-1"><FileEdit size={12} /> <Num>{drafts.length}</Num> form{drafts.length > 1 ? 's' : ''}{drafts.some((d) => d.dirty) && <span className="text-warning">· unsaved</span>}</span> : <span className="text-muted">No drafts</span>}
          <span className="text-line">|</span>
          <button type="button" onClick={() => erp.adapter.sync.flush()} className="inline-flex items-center gap-1 hover:text-ink" title="Flush outbox now"><RefreshCw size={12} className={queued ? 'spin' : ''} />{queued ? <><Num>{queued}</Num> queued</> : 'Outbox empty'}{failed ? <span className="text-danger"> · {failed} failed</span> : null}</button>
          <span className="flex-1" />
          <DirtyStatusBar inline className="!p-0 [&>div]:!shadow-none [&>div]:!border-0 [&>div]:!bg-transparent [&>div]:!py-0" />
          <span className="text-muted hidden md:inline num">{erp.session.deviceId} · {erp.adapter.kind === 'preview' ? 'Preview adapter' : 'Live API'}</span>
        </>}
      </div>
    </div>
  )
}
