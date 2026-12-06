import { useState } from 'react'
import { fmtPKR } from '@/lib/format'
import { useErp } from '@/services/ErpContext'
import { useCustomerLive } from '@/services/live'
import { PAY_METHODS, type PayMethod } from '@/services/schemas'
import { ActionButton, ActionGuardModal, Badge, Field, Input, MasterSelect, NumberInput, PKR, Select, useToast } from '@/components/primitives'

/** Khata collection: any method, cheque with future date becomes a PDC; cash lands in the open shift as a recovery. */
export function CollectModal({ customerId, onClose, index }: { customerId: string; onClose: () => void; index?: number }) {
  const erp = useErp(); const toast = useToast()
  const c = useCustomerLive(customerId)
  const [amount, setAmount] = useState(0)
  const [method, setMethod] = useState<PayMethod>('cash')
  const [ref, setRef] = useState(''); const [note, setNote] = useState(''); const [chequeNo, setChequeNo] = useState(''); const [bank, setBank] = useState(''); const [chequeDate, setChequeDate] = useState('')
  void index
  if (!c) return null
  const isPdc = method === 'cheque' && chequeDate && new Date(chequeDate).getTime() > Date.now()
  return (
    <ActionGuardModal open onClose={onClose} title={`Collect from ${c.company ?? c.name}`} subtitle={<>Khata <PKR value={c.khataBalance} /> · {c.aging.b90 > 0 ? <Badge tone="danger">Rs {c.aging.b90.toLocaleString()} over 90 days</Badge> : 'no 90+ balance'}</>} size="sm" dirty={amount > 0}
      footer={<><button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button><ActionButton data-testid="collect-ok" disabled={amount <= 0 || !erp.gateOpen} disabledReason={!erp.gateOpen ? 'Shop is closed (gate policy)' : 'Enter an amount'} onClick={async () => { await erp.commands.khata.collect({ customerId, amount, method, ref, note, chequeNo, bank, chequeDate }); toast({ kind: 'success', title: isPdc ? 'Post-dated cheque registered' : `Received ${fmtPKR(amount)}`, detail: isPdc ? `Clears on ${chequeDate}` : `${c.company ?? c.name} · new balance ${fmtPKR(c.khataBalance - amount)}` }); onClose() }}>{isPdc ? 'Register cheque' : `Receive ${fmtPKR(amount)}`}</ActionButton></>}>
      <div className="flex flex-col gap-3 text-sm">
        <div className="flex gap-1 flex-wrap">{[c.khataBalance, Math.round(c.khataBalance / 2), c.aging.b90 + c.aging.b61].filter((v) => v > 0).map((v, i) => <button key={i} type="button" onClick={() => setAmount(v)} className="chip bg-surface-2 hover:bg-primary/10 num">{i === 0 ? 'Full ' : i === 1 ? 'Half ' : 'Overdue '}{fmtPKR(v)}</button>)}</div>
        <Field label="Amount"><NumberInput value={amount} onChange={setAmount} autoFocus data-testid="collect-amount" /></Field>
        <Field label="Method"><Select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)} options={PAY_METHODS.filter((m) => !['khata', 'advance', 'giftcard'].includes(m)).map((m) => ({ value: m, label: ({ cash: 'Cash', card: 'Card (POS terminal)', jazzcash: 'JazzCash', easypaisa: 'Easypaisa', raast: 'Raast / bank transfer', cheque: 'Cheque' } as Record<string, string>)[m] ?? m }))} /></Field>
        {['jazzcash', 'easypaisa', 'raast', 'card'].includes(method) && <Field label="Transaction ID"><Input value={ref} onChange={(e) => setRef(e.target.value)} className="num" /></Field>}
        {method === 'cheque' && <div className="grid grid-cols-3 gap-2"><Field label="Cheque #"><Input value={chequeNo} onChange={(e) => setChequeNo(e.target.value)} className="num" /></Field><Field label="Bank"><MasterSelect list="bank" value={bank} onChange={(v) => setBank(v)} size="sm" /></Field><Field label="Date"><Input type="date" value={chequeDate} onChange={(e) => setChequeDate(e.target.value)} /></Field></div>}
        {isPdc && <Badge tone="warning">Future date → goes to the PDC register; khata reduces when it clears</Badge>}
        <Field label="Note"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
    </ActionGuardModal>
  )
}
