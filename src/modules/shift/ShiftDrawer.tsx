import { useEffect, useState } from 'react'
import { fmtDateTime, fmtPKR } from '@/lib/format'
import { useCashMovements } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import { Badge, PKR, QuickViewDrawer } from '@/components/primitives'
import { Dl, PrintBar, Section } from '@/components/shared'
import { shiftSummary, type ShiftSummary } from '@/services/core/shifts'
import { zReportText } from './zreport'

export default function ShiftDrawer({ id, open, onClose, index }: { id: string; open: boolean; onClose: () => void; index?: number }) {
  const [sum, setSum] = useState<ShiftSummary | null>(null)
  const cash = useCashMovements(id)
  const { policies } = usePolicies()
  useEffect(() => { shiftSummary(id).then(setSum).catch(() => setSum(null)) }, [id, cash.length])
  const s = sum?.shift
  return (
    <QuickViewDrawer open={open} onClose={onClose} index={index} width="md" title={`Shift ${id}`} subtitle={s ? `${s.branchId} · ${fmtDateTime(s.openedAt)} → ${s.closedAt ? fmtDateTime(s.closedAt) : 'open'}` : ''} footer={sum && <PrintBar doc="z-report" docId={id} title={`Z report ${id}`} text={zReportText(sum, cash, policies)} />}>
      {sum && s && (
        <div className="flex flex-col gap-4 text-sm">
          <div className="flex items-center gap-2">{s.status === 'open' ? <Badge tone="success" dot>open</Badge> : <Badge>closed</Badge>}{s.approvedBy === null && <Badge tone="warning">variance awaiting approval</Badge>}{s.approvedBy && s.variance ? <Badge tone="success">variance approved by {s.approvedBy.split(' (')[0]}</Badge> : null}</div>
          <Dl rows={[['Opened by', s.openedBy], ['Closed by', s.closedBy ?? '—'], ['Opening float', fmtPKR(s.openingFloat)], ['Bills', String(sum.salesCount)], ['Gross sales', fmtPKR(sum.grossSales)], ['Returns', fmtPKR(sum.returnsTotal)], ['Expected cash', fmtPKR(sum.expectedCash)], ['Counted cash', s.countedCash !== undefined ? fmtPKR(s.countedCash) : '—'], ['Variance', s.variance !== undefined ? fmtPKR(s.variance) : '—'], ['Note', s.note ?? '—']]} />
          <Section title="By method" collapsible className="gap-1">{Object.entries(sum.byMethod).map(([m, v]) => <div key={m} className="flex justify-between"><span className="capitalize">{m}</span><PKR value={v} /></div>)}</Section>
          <Section title="Cash movements ({cash.length})" collapsible className="gap-1">{cash.map((c) => <div key={c.id} className="flex justify-between text-xs py-0.5 border-b border-line/50"><span>{c.type} · {c.category || c.note}</span><PKR value={c.amount} /></div>)}</Section>
          <pre className="panel p-3 text-xs font-mono whitespace-pre-wrap">{zReportText(sum, cash, policies)}</pre>
        </div>
      )}
    </QuickViewDrawer>
  )
}
