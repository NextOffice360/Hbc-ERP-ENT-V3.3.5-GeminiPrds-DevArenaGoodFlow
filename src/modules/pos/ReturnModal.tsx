import { useEffect, useState } from 'react'
import { fmtDateTime, fmtPKR } from '@/lib/format'
import { useDebounced } from '@/lib/hooks'
import { useErp } from '@/services/ErpContext'
import { useRecentSales } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import type { CreditNote, Sale } from '@/services/schemas'
import { ActionButton, ActionGuardModal, Badge, Checkbox, Input, MasterSelect, NumberInput, PKR, Select, Textarea, useToast } from '@/components/primitives'
import { SkuRef } from '@/components/shared'
import { PinPrompt } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'

/** Return & Inspection (UF-05): find the invoice, choose lines + condition, refund route → credit note; stock & khata updated atomically. */
export function ReturnModal({ open, onClose, saleId, exchange, onCredit }: { open: boolean; onClose: () => void; saleId?: string; /** Exchange: refund goes to a gift credit that the next bill consumes. */ exchange?: boolean; onCredit?: (cn: CreditNote) => void }) {
  const erp = useErp()
  const toast = useToast()
  const { policies } = usePolicies()
  const { openDrawer } = useWorkspace()
  const sales = useRecentSales(400)
  const [q, setQ] = useState('')
  const dq = useDebounced(q, 150)
  const [sale, setSale] = useState<Sale | null>(null)
  const [lines, setLines] = useState<Record<string, { qty: number; resaleable: boolean; reason: string; on: boolean }>>({})
  const [method, setMethod] = useState<CreditNote['method']>('cash')
  const [reason, setReason] = useState('')
  const [pin, setPin] = useState(false)
  const [pinOk, setPinOk] = useState(false)
  useEffect(() => { if (open && saleId) { const s = sales.find((x) => x.id === saleId); if (s) pick(s) } }, [open, saleId, sales]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open && exchange) setMethod('giftcard') }, [open, exchange])
  const pick = (s: Sale) => { setSale(s); setLines(Object.fromEntries(s.lines.map((l) => [l.sku, { qty: l.qty, resaleable: true, reason: '', on: false }]))) }
  const matches = sales.filter((s) => s.type === 'sale' && s.status === 'completed' && (!dq || `${s.no} ${s.customerName} ${s.tmpNo ?? ''}`.toLowerCase().includes(dq.toLowerCase()))).slice(0, 8)
  const chosen = sale ? sale.lines.filter((l) => lines[l.sku]?.on) : []
  const gross = chosen.reduce((a, l) => a + (lines[l.sku]?.qty ?? 0) * l.price, 0)
  const fee = Math.round((gross * policies.pos.restockingFeePct) / 100)
  const outsideWindow = !!sale && Date.now() - sale.ts > policies.pos.returnWindowDays * 86400000
  const submit = async () => {
    const cn = await erp.commands.sales.processReturn({ saleId: sale?.id, customerId: sale?.customerId, lines: chosen.map((l) => ({ sku: l.sku, qty: lines[l.sku]!.qty, price: l.price, resaleable: lines[l.sku]!.resaleable, reason: lines[l.sku]!.reason })), method, reason, managerPinOk: pinOk })
    toast({ kind: 'success', title: `Credit note ${cn.no}`, detail: `${fmtPKR(cn.amount)} via ${cn.method}`, action: { label: 'Open', onClick: () => openDrawer('sale', { id: cn.saleId ?? '' }) } })
    onCredit?.(cn)
    setSale(null); setReason(''); setPinOk(false); onClose()
  }
  return (
    <>
      <ActionGuardModal open={open} onClose={onClose} title={exchange ? 'Exchange · return first' : 'Return & Inspection'} subtitle={`Window ${policies.pos.returnWindowDays} days · restocking fee ${policies.pos.restockingFeePct} % · approval above Rs ${policies.approvals.rules.find((r) => r.type === 'return')?.minAmount ?? 0}`} size="lg" dirty={!!sale && chosen.length > 0}
        footer={<><button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button><ActionButton data-testid="return-submit" disabled={!sale || !chosen.length || !reason.trim()} disabledReason={!sale ? 'Pick an invoice' : !chosen.length ? 'Select items' : 'Give a reason'} onClick={async () => { if (outsideWindow && !pinOk && !['owner', 'manager'].includes(erp.session.role)) { setPin(true); return } await submit() }} variant="danger">Issue credit note {gross ? fmtPKR(gross - fee) : ''}</ActionButton></>}>
        {!sale ? (
          <div className="flex flex-col gap-2"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Invoice number, TMP ref or customer…" autoFocus data-testid="return-search" />{matches.map((s) => <button key={s.id} type="button" onClick={() => pick(s)} className="panel p-2 text-start text-sm flex items-center gap-2 hover:border-primary/40"><span className="num font-medium">{s.no}</span><span className="flex-1 truncate">{s.customerName}</span><span className="text-xs text-muted num">{fmtDateTime(s.ts)}</span><PKR value={s.total} /></button>)}</div>
        ) : (
          <div className="flex flex-col gap-3 text-sm">
            <div className="flex items-center gap-2"><span className="num font-medium">{sale.no}</span><span className="text-muted">{sale.customerName} · {fmtDateTime(sale.ts)}</span>{outsideWindow && <Badge tone="warning">outside {policies.pos.returnWindowDays}-day window</Badge>}<button type="button" onClick={() => setSale(null)} className="btn btn-ghost btn-sm ms-auto">Change invoice</button></div>
            <div className="card overflow-x-auto"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-2 py-1.5 text-start">Item</th><th className="px-2 py-1.5">Sold</th><th className="px-2 py-1.5">Return qty</th><th className="px-2 py-1.5">Condition</th><th className="px-2 py-1.5 text-start">Reason</th><th className="px-2 py-1.5 text-end">Amount</th></tr></thead><tbody>{sale.lines.map((l) => { const st = lines[l.sku]!; return <tr key={l.sku} className="border-t border-line/60"><td className="px-2 py-1"><label className="flex items-center gap-2"><Checkbox checked={st.on} onChange={(v) => setLines({ ...lines, [l.sku]: { ...st, on: v } })} /><SkuRef sku={l.sku} name={l.name} stack link={false} size="sm" className="max-w-[240px]" /></label></td><td className="px-2 py-1 text-center num">{l.qty}</td><td className="px-2 py-1 text-center"><NumberInput value={st.qty} min={1} max={l.qty} onChange={(v) => setLines({ ...lines, [l.sku]: { ...st, qty: Math.min(l.qty, Math.max(1, v)) } })} className="w-16 !min-h-[26px]" /></td><td className="px-2 py-1"><Select value={st.resaleable ? 'resaleable' : 'damaged'} onChange={(e) => setLines({ ...lines, [l.sku]: { ...st, resaleable: e.target.value === 'resaleable' } })} options={[{ value: 'resaleable', label: 'Resaleable → stock' }, { value: 'damaged', label: 'Damaged → write-off' }]} className="!min-h-[26px] text-xs" /></td><td className="px-2 py-1 min-w-[160px]"><MasterSelect list="reasonReturn" value={st.reason} onChange={(v) => setLines({ ...lines, [l.sku]: { ...st, reason: v } })} size="sm" placeholder="Reason…" /></td><td className="px-2 py-1 text-end"><PKR value={st.on ? st.qty * l.price : 0} /></td></tr> })}</tbody></table></div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><div className="label mb-1">Refund via</div><Select value={method} onChange={(e) => setMethod(e.target.value as CreditNote['method'])} options={[{ value: 'cash', label: 'Cash (from drawer)' }, { value: 'khata', label: 'Khata credit', disabled: sale.customerId === 'CUS-0000' }, { value: 'wallet', label: 'Customer advance / wallet', disabled: sale.customerId === 'CUS-0000' }, { value: 'giftcard', label: 'Gift card' }]} /></div>
              <div><div className="label mb-1">Reason</div><Textarea value={reason} onChange={(e) => setReason(e.target.value)} className="!min-h-[40px]" placeholder="Why is this coming back?" data-testid="return-reason" /></div>
            </div>
            <div className="flex items-center justify-end gap-3 text-sm"><span className="text-muted">Gross {fmtPKR(gross)}</span>{fee > 0 && <span className="text-muted">fee −{fmtPKR(fee)}</span>}<span className="font-semibold">Refund <PKR value={gross - fee} /></span></div>
          </div>
        )}
      </ActionGuardModal>
      <PinPrompt open={pin} onClose={() => setPin(false)} reason="Return outside the policy window" onOk={async () => { setPinOk(true); await submit() }} />
    </>
  )
}
