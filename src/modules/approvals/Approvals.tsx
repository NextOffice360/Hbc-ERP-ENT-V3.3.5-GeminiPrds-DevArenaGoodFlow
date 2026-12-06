import { useEffect, useMemo, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { cx, fmtDateTime, fmtPKR, fmtRelative } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useApprovals } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import { ActionButton, Badge, Input, Pill } from '@/components/primitives'
import { Page } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'

/** Approvals inbox: pending / decided, inline approve & reject with note, jump to the record, approver roles from the Owner's matrix. */
export default function Approvals({ params }: { params: Record<string, string> }) {
  const t = useT(); const erp = useErp(); const { policies } = usePolicies(); const { openDrawer } = useWorkspace()
  const all = useApprovals(400)
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending')
  const [notes, setNotes] = useState<Record<string, string>>({})
  useEffect(() => { if (params.id) { const a = all.find((x) => x.id === params.id); if (a && a.status !== 'pending') setFilter('all') } }, [params.id, all])
  const rows = useMemo(() => all.filter((a) => filter === 'all' || a.status === filter), [all, filter])
  const openRecord = (a: (typeof all)[number]) => { if (!a.record) return; const map: Record<string, string> = { shift: 'shift', sale: 'sale', customer: 'customer360', purchaseOrder: 'po', order: 'order', priceChange: 'item360' }; const kind = map[a.record.entity]; if (kind === 'item360') { const pc = a.title.split(' on ')[1]; if (pc) openDrawer('item360', { sku: pc }) } else if (kind) openDrawer(kind as never, { id: a.record.id }) }
  return (
    <Page title={t('nav.approvals')} sub={`${all.filter((a) => a.status === 'pending').length} waiting · rules: ${policies.approvals.rules.filter((r) => r.enabled).map((r) => r.label).join(' · ')}`} testId="approvals">
      <div className="flex flex-wrap gap-2">{(['pending', 'approved', 'rejected', 'all'] as const).map((f) => <Pill key={f} label={f} value={f === 'all' ? all.length : all.filter((a) => a.status === f).length} active={filter === f} onClick={() => setFilter(f)} tone={f === 'pending' ? 'warning' : f === 'approved' ? 'success' : f === 'rejected' ? 'danger' : 'neutral'} />)}</div>
      <div className="flex flex-col gap-2">
        {rows.length === 0 && <div className="card p-8 text-center text-sm text-muted">Nothing here</div>}
        {rows.map((a) => { const rule = policies.approvals.rules.find((r) => r.type === a.type); const canDecide = erp.can('approvals.resolve') && (!rule || rule.approverRoles.includes(erp.session.role)); return (
          <div key={a.id} className={cx('card p-3 flex flex-col md:flex-row md:items-center gap-3', params.id === a.id && 'border-primary ring-2 ring-primary/20')} data-testid={`approval-${a.id}`}>
            <span className={cx('w-9 h-9 rounded-full grid place-items-center shrink-0', a.status === 'pending' ? 'bg-warning/15 text-warning' : a.status === 'approved' ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger')}><ShieldCheck size={18} /></span>
            <div className="flex-1 min-w-0"><div className="font-medium text-sm">{a.title}</div><div className="text-xs text-muted flex items-center gap-2 flex-wrap"><Badge className="!text-2xs">{rule?.label ?? a.type}</Badge><span>by {a.by}</span><span>· {fmtRelative(a.ts)}</span>{a.amount > 0 && <span>· <Num>{fmtPKR(a.amount)}</Num></span>}{a.record && <button type="button" onClick={() => openRecord(a)} className="text-primary hover:underline">open {a.record.entity} {a.record.id}</button>}{a.status !== 'pending' && <span>· {a.status} by {a.resolvedBy?.split(' (')[0]} {a.resolvedAt ? fmtDateTime(a.resolvedAt) : ''}{a.note ? ` · "${a.note}"` : ''}</span>}</div>{rule && <div className="text-2xs text-muted">Approvers: {rule.approverRoles.map((r) => t(`role.${r}`)).join(', ')}</div>}</div>
            {a.status === 'pending' && (canDecide ? <div className="flex items-center gap-1"><Input value={notes[a.id] ?? ''} onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })} placeholder="Note" className="!min-h-[30px] text-xs w-36" /><ActionButton size="sm" variant="success" data-testid={`approve-${a.id}`} onClick={() => erp.commands.approvals.resolve(a.id, 'approved', notes[a.id])}>Approve</ActionButton><ActionButton size="sm" variant="danger" onClick={() => erp.commands.approvals.resolve(a.id, 'rejected', notes[a.id])}>Reject</ActionButton></div> : <Badge tone="neutral">waiting for {rule?.approverRoles.map((r) => t(`role.${r}`)).join(' / ') ?? 'approver'}</Badge>)}
          </div>) })}
      </div>
    </Page>
  )
}
