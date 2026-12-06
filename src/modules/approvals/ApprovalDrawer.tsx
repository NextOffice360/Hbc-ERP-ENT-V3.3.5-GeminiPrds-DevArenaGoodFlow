import { fmtDateTime, fmtPKR } from '@/lib/format'
import { useErp } from '@/services/ErpContext'
import { useLive } from '@/services/live'
import { db } from '@/services/db'
import type { Approval } from '@/services/schemas'
import { ActionButton, Badge, QuickViewDrawer } from '@/components/primitives'
import { Dl, Section } from '@/components/shared'

export default function ApprovalDrawer({ id, open, onClose, index }: { id: string; open: boolean; onClose: () => void; index?: number }) {
  const erp = useErp()
  const a = useLive<Approval | null>(() => db.approvals.get(id).then((x) => x ?? null), [id], null)
  return (
    <QuickViewDrawer open={open} onClose={onClose} index={index} width="sm" title={a?.title ?? 'Approval'} subtitle={a ? `${a.type} · ${a.by}` : ''} footer={a?.status === 'pending' && erp.can('approvals.resolve') && <><ActionButton variant="success" onClick={() => erp.commands.approvals.resolve(a.id, 'approved')}>Approve</ActionButton><ActionButton variant="danger" onClick={() => erp.commands.approvals.resolve(a.id, 'rejected')}>Reject</ActionButton></>}>
      {a && <Section title="Request" description="What was asked, by whom, and the decision taken" testId="approval-section"><div className="flex flex-col gap-3 text-sm"><Badge tone={a.status === 'pending' ? 'warning' : a.status === 'approved' ? 'success' : 'danger'} className="self-start">{a.status}</Badge><Dl rows={[['Requested', fmtDateTime(a.ts)], ['Amount', fmtPKR(a.amount)], ['Record', a.record ? `${a.record.entity} ${a.record.id}` : '—'], ['Decided by', a.resolvedBy], ['Decided at', a.resolvedAt ? fmtDateTime(a.resolvedAt) : undefined], ['Note', a.note]]} />{a.payload ? <pre className="panel p-2 text-xs overflow-auto">{JSON.stringify(a.payload, null, 2)}</pre> : null}</div></Section>}
    </QuickViewDrawer>
  )
}
