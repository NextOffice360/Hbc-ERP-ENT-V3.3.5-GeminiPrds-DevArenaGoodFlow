import { useEffect, useState } from 'react'
import { useErp } from '@/services/ErpContext'
import { useBranchesLive } from '@/services/live'
import type { Product } from '@/services/schemas'
import { ActionButton, ActionGuardModal, Field, Input, MasterSelect, NumberInput, Select, useToast } from '@/components/primitives'
import { SkuRef } from '@/components/shared'
import { ProductPicker } from '@/components/shared/pickers'
import { Num } from '@/i18n'


/** Adjust (± with reason) and Transfer (branch → branch, multi-line) — both gated and audited through the core. */
export function AdjustTransferModal({ kind, skus, onClose, onDone }: { kind: 'adjust' | 'transfer'; skus: string[]; onClose: () => void; onDone: (ids: string[]) => void }) {
  const erp = useErp()
  const toast = useToast()
  const branches = useBranchesLive()
  const [lines, setLines] = useState<{ sku: string; name: string; qty: number; stock: Record<string, number> }[]>([])
  const [from, setFrom] = useState(erp.session.branchId)
  const [to, setTo] = useState('wh')
  const [reason, setReason] = useState('Count correction')
  const [note, setNote] = useState('')
  useEffect(() => { Promise.all(skus.map((s) => erp.adapter.products.get(s))).then((ps) => setLines(ps.filter((p): p is Product => !!p).map((p) => ({ sku: p.sku, name: p.name, qty: kind === 'adjust' ? 0 : 1, stock: p.stock })))) }, [skus, kind, erp.adapter])
  useEffect(() => { if (to === from) setTo(branches.find((b) => b.id !== from)?.id ?? to) }, [from, to, branches])
  const dirty = lines.some((l) => l.qty !== 0)
  const run = async () => {
    if (kind === 'adjust') { for (const l of lines) if (l.qty) await erp.commands.stock.adjust({ sku: l.sku, branchId: from, qty: l.qty, reason, note }); toast({ kind: 'success', title: 'Stock adjusted', detail: `${lines.filter((l) => l.qty).length} items @ ${from}` }) }
    else { const ref = await erp.commands.stock.transfer({ lines: lines.filter((l) => l.qty > 0).map((l) => ({ sku: l.sku, qty: l.qty })), from, to, note }); toast({ kind: 'success', title: `Transfer ${ref}`, detail: `${from} → ${to}` }) }
    onDone(lines.map((l) => l.sku)); onClose()
  }
  return (
    <ActionGuardModal open onClose={onClose} title={kind === 'adjust' ? 'Adjust stock' : 'Transfer stock'} subtitle={kind === 'adjust' ? 'Positive adds, negative removes · reason is required by policy' : 'Moves quantities between branches in one atomic transfer'} size="lg" dirty={dirty}
      footer={<><button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button><ActionButton data-testid="stock-modal-ok" disabled={!dirty || !erp.gateOpen} disabledReason={!erp.gateOpen ? 'Shop is closed (gate policy)' : 'Enter quantities'} confirmDialog={kind === 'adjust' ? { title: 'Post this stock adjustment?', message: `Stock at ${from} changes immediately and the movement is written to the ledger with reason “${reason}”.`, tone: 'warning', confirmLabel: 'Post adjustment' } : { title: `Transfer ${lines.filter((l) => l.qty > 0).length} items ${from} → ${to}?`, message: 'Quantities leave the source branch now and arrive at the destination in one atomic movement.', tone: 'primary', confirmLabel: 'Transfer' }} onClick={run}>{kind === 'adjust' ? 'Post adjustment' : 'Transfer'}</ActionButton></>}>
      <div className="flex flex-col gap-3 text-sm">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label={kind === 'adjust' ? 'Branch' : 'From'}><Select value={from} onChange={(e) => setFrom(e.target.value)} options={branches.map((b) => ({ value: b.id, label: b.name }))} /></Field>
          {kind === 'transfer' ? <Field label="To"><Select value={to} onChange={(e) => setTo(e.target.value)} options={branches.filter((b) => b.id !== from).map((b) => ({ value: b.id, label: b.name }))} /></Field> : <Field label="Reason" helpKey="stock.reason"><MasterSelect list="reasonAdjust" value={reason} onChange={(v) => setReason(v)} testId="adjust-reason" /></Field>}
        </div>
        <Field label="Add items"><ProductPicker value={[]} single={false} excludeInactive={false} onChange={(_, prods) => setLines((ls) => [...ls, ...prods.filter((p) => !ls.some((l) => l.sku === p.sku)).map((p) => ({ sku: p.sku, name: p.name, qty: kind === 'adjust' ? 0 : 1, stock: p.stock }))])} placeholder="Search to add more items…" /></Field>
        <div className="card overflow-x-auto"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-2 py-1.5 text-start">Item</th><th className="px-2 py-1.5 text-end">On hand @ {from}</th><th className="px-2 py-1.5 text-end">{kind === 'adjust' ? '± Qty' : 'Qty'}</th><th className="px-2 py-1.5 text-end">After</th><th /></tr></thead><tbody>{lines.map((l) => <tr key={l.sku} className="border-t border-line/60"><td className="px-2 py-1 max-w-[320px]"><SkuRef sku={l.sku} name={l.name} stack link={false} /></td><td className="px-2 py-1 text-end num">{l.stock[from] ?? 0}</td><td className="px-2 py-1 text-end"><NumberInput value={l.qty} onChange={(v) => setLines((ls) => ls.map((x) => (x.sku === l.sku ? { ...x, qty: v } : x)))} className="w-24 !min-h-[28px]" data-testid={`qty-${l.sku}`} /></td><td className="px-2 py-1 text-end num">{(l.stock[from] ?? 0) + (kind === 'adjust' ? l.qty : -l.qty)}</td><td className="px-2 py-1"><button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.sku !== l.sku))} className="btn btn-ghost btn-sm text-muted">✕</button></td></tr>)}</tbody></table>{lines.length === 0 && <div className="p-4 text-center text-muted text-xs">Add at least one item</div>}</div>
        <Field label="Note"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" /></Field>
      </div>
    </ActionGuardModal>
  )
}
