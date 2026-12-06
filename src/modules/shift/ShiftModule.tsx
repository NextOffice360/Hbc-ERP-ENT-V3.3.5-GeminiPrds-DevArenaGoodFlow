import { useEffect, useMemo, useState } from 'react'
import { Banknote, DoorClosed, DoorOpen, History, Minus, Plus, Receipt } from 'lucide-react'
import { cx, fmtDateTime, fmtPKR, fmtRelative, fmtTime } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useCashMovements, useShifts } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import type { CashMovement, Shift } from '@/services/schemas'
import { ActionButton, Badge, Field, Input, NumberInput, PKR, Select, Textarea, Toggle, useToast, MasterSelect } from '@/components/primitives'
import { Dl, KpiStatCard, Page, PrintBar } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'
import { shiftSummary, type ShiftSummary } from '@/services/core/shifts'
import { zReportText } from './zreport'

const DENOMS = [5000, 1000, 500, 100, 50, 20, 10]
const CASH_TYPES: { value: CashMovement['type']; label: string }[] = [{ value: 'expense', label: 'Expense (chai, bijli, rickshaw…)' }, { value: 'advance', label: 'Staff advance' }, { value: 'drop', label: 'Cash drop to safe / bank' }, { value: 'float_add', label: 'Add float' }, { value: 'recovery', label: 'Khata recovery (cash)' }, { value: 'cod_handover', label: 'COD hand-over from driver' }]

/** Shop Open / Close desk (UF-01): float by denomination, live summary, petty cash, blind close with variance → approval, Z-report, history. */
export default function ShiftModule({ params = {} }: { params?: Record<string, string> }) {
  const t = useT()
  const erp = useErp()
  const { policies } = usePolicies()
  const toast = useToast()
  const { openDrawer } = useWorkspace()
  useEffect(() => { if (params.id) openDrawer('shift', { id: params.id }) }, [params.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const shifts = useShifts(80)
  const shift = erp.openShift
  const [tab, setTab] = useState<'desk' | 'history'>('desk')
  return (
    <Page help="shift" title={shift ? t('gate.open') : t('gate.closed')} sub={shift ? `Opened ${fmtDateTime(shift.openedAt)} by ${shift.openedBy} · till ${shift.tillId} · ${erp.session.branchId}` : `Open a shift on ${erp.session.branchId} to start selling. Gate rules live in Power Panel → Policies → Shop gate.`} right={<div className="flex gap-1"><button type="button" onClick={() => setTab('desk')} className={cx('btn btn-sm', tab === 'desk' ? 'btn-primary' : 'btn-outline')}><Banknote size={14} /> Desk</button><button type="button" onClick={() => setTab('history')} className={cx('btn btn-sm', tab === 'history' ? 'btn-primary' : 'btn-outline')}><History size={14} /> History</button></div>} testId="shift-module">
      {tab === 'desk' ? (shift ? <OpenDesk shift={shift} /> : <OpenForm onOpened={() => toast({ kind: 'success', title: 'Shop opened', detail: 'Gate pill, POS and dispatch are live in every tab' })} />) : (
        <div className="card overflow-x-auto"><table className="w-full text-sm"><thead><tr className="table-head text-start"><th className="px-3 py-2 text-start">Shift</th><th className="px-3 py-2 text-start">Opened</th><th className="px-3 py-2 text-start">Closed</th><th className="px-3 py-2 text-end">Sales</th><th className="px-3 py-2 text-end">Expected</th><th className="px-3 py-2 text-end">Counted</th><th className="px-3 py-2 text-end">Variance</th><th className="px-3 py-2">Status</th></tr></thead><tbody>{shifts.map((s) => <tr key={s.id} onClick={() => openDrawer('shift', { id: s.id })} className="border-t border-line/60 hover:bg-surface-2 cursor-pointer"><td className="px-3 py-1.5 num text-xs">{s.id}</td><td className="px-3 py-1.5 text-xs"><Num>{fmtDateTime(s.openedAt)}</Num><span className="text-muted"> · {s.openedBy.split(' (')[0]}</span></td><td className="px-3 py-1.5 text-xs">{s.closedAt ? <Num>{fmtTime(s.closedAt)}</Num> : <Badge tone="success" dot>open</Badge>}</td><td className="px-3 py-1.5 text-end num">{s.salesCount}</td><td className="px-3 py-1.5 text-end"><PKR value={s.expectedCash ?? 0} /></td><td className="px-3 py-1.5 text-end"><PKR value={s.countedCash ?? 0} /></td><td className={cx('px-3 py-1.5 text-end num', (s.variance ?? 0) !== 0 && 'text-danger font-medium')}>{s.variance ? fmtPKR(s.variance) : '0'}</td><td className="px-3 py-1.5 text-center">{s.status === 'closed' ? s.approvedBy === null ? <Badge tone="warning">variance → approval</Badge> : <Badge>closed</Badge> : <Badge tone="success">open</Badge>}</td></tr>)}</tbody></table></div>
      )}
      {policies.shift.blockedWhenClosed.length > 0 && !shift && <div className="text-xs text-muted">Blocked while closed: {policies.shift.blockedWhenClosed.join(' · ')}</div>}
    </Page>
  )
}

function DenomGrid({ counts, onChange }: { counts: Record<string, number>; onChange: (c: Record<string, number>) => void }) {
  const total = DENOMS.reduce((a, d) => a + d * (counts[d] ?? 0), 0)
  return <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{DENOMS.map((d) => <div key={d} className="panel p-2 flex items-center gap-1"><Num className="text-xs text-muted w-12">Rs {d}</Num><button type="button" onClick={() => onChange({ ...counts, [d]: Math.max(0, (counts[d] ?? 0) - 1) })} className="btn btn-ghost btn-icon-sm" aria-label={`One less Rs ${d} note`} title={`−1 × Rs ${d}`}><Minus size={12} /></button><NumberInput value={counts[d] ?? 0} min={0} onChange={(v) => onChange({ ...counts, [d]: Math.max(0, v) })} className="!min-h-[28px] w-14" data-testid={`denom-${d}`} /><button type="button" onClick={() => onChange({ ...counts, [d]: (counts[d] ?? 0) + 1 })} className="btn btn-ghost btn-icon-sm" aria-label={`One more Rs ${d} note`} title={`+1 × Rs ${d}`}><Plus size={12} /></button></div>)}<div className="col-span-2 sm:col-span-4 text-end text-sm">Counted: <PKR value={total} className="font-semibold" /></div></div>
}

function OpenForm({ onOpened }: { onOpened: () => void }) {
  const erp = useErp()
  const { policies } = usePolicies()
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [manual, setManual] = useState(0)
  const [note, setNote] = useState('')
  const useDenoms = policies.shift.requireDenominations
  const float = useDenoms ? DENOMS.reduce((a, d) => a + d * (counts[d] ?? 0), 0) : manual
  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-3">
      <div className="card p-4 flex flex-col gap-3">
        <div className="font-medium flex items-center gap-2"><DoorClosed size={16} className="text-danger" /> Opening float{useDenoms ? ' by denomination' : ''}</div>
        {useDenoms ? <DenomGrid counts={counts} onChange={setCounts} /> : <Field label="Opening float (Rs)"><NumberInput value={manual} onChange={setManual} data-testid="float-input" /></Field>}
        <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Cash from safe, Rs 5,000" /></Field>
        <ActionButton data-testid="open-shift-btn" onClick={async () => { await erp.commands.shifts.open({ openingFloat: float, denominations: useDenoms ? counts : undefined, note }); onOpened() }} icon={<DoorOpen size={16} />} size="lg" disabled={!erp.can('shift.open')} disabledReason="Your role cannot open the shop">Open the shop · float {fmtPKR(float)}</ActionButton>
      </div>
      <div className="card p-4 text-sm flex flex-col gap-2"><div className="font-medium">What opening does</div><ul className="text-xs text-muted list-disc ps-4 flex flex-col gap-1"><li>Unblocks POS, returns, khata collection, dispatch and stock changes on <b>{erp.session.branchId}</b> for every device.</li><li>Starts the cash expectation: float + cash sales − payouts − drops + recoveries.</li><li>{policies.shift.blindClose ? 'Blind close is ON: the cashier counts first, then sees the expected figure.' : 'Blind close is OFF: expected cash is visible while counting.'}</li><li>Variance above <b>Rs {policies.shift.varianceTolerance}</b> goes to Approvals automatically.</li></ul></div>
    </div>
  )
}

function OpenDesk({ shift }: { shift: Shift }) {
  const erp = useErp()
  const { policies } = usePolicies()
  const toast = useToast()
  const cash = useCashMovements(shift.id)
  const [sum, setSum] = useState<ShiftSummary | null>(null)
  const [closing, setClosing] = useState(false)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [counted, setCounted] = useState(0)
  const [note, setNote] = useState('')
  const [revealed, setRevealed] = useState(!policies.shift.blindClose)
  const [cm, setCm] = useState<{ type: CashMovement['type']; amount: number; category: string; note: string; staffName: string }>({ type: 'expense', amount: 0, category: '', note: '', staffName: '' })
  useEffect(() => { let alive = true; const run = () => shiftSummary(shift.id).then((s) => alive && setSum(s)).catch(() => undefined); run(); const id = window.setInterval(run, 4000); return () => { alive = false; window.clearInterval(id) } }, [shift.id, cash.length])
  const countedTotal = policies.shift.requireDenominations ? DENOMS.reduce((a, d) => a + d * (counts[d] ?? 0), 0) : counted
  const variance = sum ? countedTotal - sum.expectedCash : 0
  const methods = useMemo(() => Object.entries(sum?.byMethod ?? {}).sort((a, b) => b[1] - a[1]), [sum])
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        <KpiStatCard label="Bills" value={<Num>{sum?.salesCount ?? shift.salesCount}</Num>} sub={`${sum?.voids ?? 0} voids`} compact />
        <KpiStatCard label="Gross sales" value={<PKR value={sum?.grossSales ?? 0} />} sub={`discounts ${fmtPKR(sum?.discounts ?? 0)}`} compact tone="success" />
        <KpiStatCard label="Cash sales" value={<PKR value={sum?.byMethod.cash ?? 0} />} sub={`returns ${fmtPKR(sum?.returnsTotal ?? 0)}`} compact />
        <KpiStatCard label="Payouts / drops" value={<PKR value={(sum?.expenses ?? 0) + (sum?.drops ?? 0)} />} sub={`+ ${fmtPKR((sum?.floatAdds ?? 0) + (sum?.recoveries ?? 0) + (sum?.codHandovers ?? 0))} in`} compact tone="warning" />
        <KpiStatCard label="Expected in drawer" value={revealed || !closing ? <PKR value={sum?.expectedCash ?? shift.openingFloat} /> : '•••'} sub={`float ${fmtPKR(shift.openingFloat)}`} compact tone="primary" testId="expected-cash" />
      </div>
      <div className="grid lg:grid-cols-3 gap-3">
        <div className="card p-3 flex flex-col gap-2 text-sm"><div className="font-medium">By payment method</div>{methods.length === 0 && <span className="text-xs text-muted">No payments yet</span>}{methods.map(([m, v]) => <div key={m} className="flex items-center justify-between"><span className="capitalize">{m}</span><PKR value={v} className="font-medium" /></div>)}<div className="border-t border-line pt-2 mt-1 text-xs text-muted">Khata (credit) sales: {fmtPKR(sum?.khataSales ?? 0)} — not cash</div></div>
        <div className="card p-3 flex flex-col gap-2 text-sm">
          <div className="font-medium">Petty cash · payout · drop</div>
          <Select value={cm.type} onChange={(e) => setCm({ ...cm, type: e.target.value as CashMovement['type'] })} options={CASH_TYPES} />
          <div className="grid grid-cols-2 gap-2"><NumberInput value={cm.amount} onChange={(v) => setCm({ ...cm, amount: v })} placeholder="Amount" data-testid="cash-amount" /><MasterSelect list="expenseCategory" value={cm.category} onChange={(v) => setCm({ ...cm, category: v })} placeholder="Category (chai, bijli…)" testId="cash-category" /></div>
          {cm.type === 'advance' && <Input value={cm.staffName} onChange={(e) => setCm({ ...cm, staffName: e.target.value })} placeholder="Staff name" />}
          <Input value={cm.note} onChange={(e) => setCm({ ...cm, note: e.target.value })} placeholder="Note" />
          <ActionButton size="sm" data-testid="cash-save" disabled={cm.amount <= 0} disabledReason="Enter an amount" onClick={async () => { await erp.commands.shifts.cash({ type: cm.type, amount: cm.amount, category: cm.category, note: cm.note, staffName: cm.staffName || undefined }); setCm({ ...cm, amount: 0, note: '' }); toast({ kind: 'success', title: 'Recorded', detail: `${cm.type} · ${fmtPKR(cm.amount)}` }) }}>Record</ActionButton>
          <div className="max-h-40 overflow-y-auto text-xs flex flex-col gap-0.5 mt-1">{cash.map((c) => <div key={c.id} className="flex items-center gap-2"><Badge className="!text-2xs">{c.type}</Badge><span className="truncate flex-1">{c.category || c.note}</span><PKR value={c.amount} className={['expense', 'advance', 'drop'].includes(c.type) ? 'text-danger' : 'text-success'} /><span className="text-muted num">{fmtTime(c.ts)}</span></div>)}</div>
        </div>
        <div className="card p-3 flex flex-col gap-2 text-sm">
          <div className="font-medium flex items-center gap-2"><Receipt size={15} /> Close the shop</div>
          {!closing ? <><p className="text-xs text-muted">Count the drawer{policies.shift.blindClose ? ' (blind — expected is hidden until you enter the count)' : ''}. Variance above Rs {policies.shift.varianceTolerance} creates an approval.</p><button type="button" data-testid="start-close" onClick={() => setClosing(true)} className="btn btn-outline">Start closing count</button>{sum && <PrintBar doc="x-report" docId={shift.id} title={`X report ${shift.id}`} text={zReportText(sum, cash, policies, 'X')} compact />}</> : <>
            {policies.shift.requireDenominations ? <DenomGrid counts={counts} onChange={setCounts} /> : <Field label="Counted cash (Rs)"><NumberInput value={counted} onChange={setCounted} data-testid="counted-input" /></Field>}
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Closing note (optional)" className="!min-h-[48px]" />
            {policies.shift.blindClose && !revealed ? <Toggle checked={false} onChange={() => setRevealed(true)} label="Reveal expected cash (after counting)" size="sm" /> : <div className={cx('text-sm', variance !== 0 ? 'text-danger' : 'text-success')} data-testid="variance">Variance: <PKR value={variance} sign /> {Math.abs(variance) > policies.shift.varianceTolerance && '· needs approval'}</div>}
            <div className="flex gap-2"><button type="button" onClick={() => setClosing(false)} className="btn btn-ghost">Cancel</button><ActionButton data-testid="close-shift-btn" variant="danger" confirmDialog={{title: 'Close the shop for today?', message: 'The blind count becomes the Z report. Any variance is sent to the Owner for approval and the counter is locked until the next open.', tone: 'warning', confirmLabel: 'Close shift', acknowledge: 'The drawer has been counted completely' }} onClick={async () => { const closed = await erp.commands.shifts.close(shift.id, { countedCash: countedTotal, denominations: counts, note }); toast({ kind: closed.approvedBy === null ? 'warning' : 'success', title: 'Shop closed', detail: closed.approvedBy === null ? `Variance ${fmtPKR(closed.variance ?? 0)} sent for approval` : 'Z-report ready in History' }) }} icon={<DoorClosed size={15} />}>Close shop</ActionButton></div>
          </>}
        </div>
      </div>
      <div className="text-xs text-muted">Shift {shift.id} · {fmtRelative(shift.openedAt)} · device {erp.session.deviceId}</div>
    </div>
  )
}
export { Dl }
