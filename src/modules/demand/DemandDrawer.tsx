import { useState } from 'react'
import { Camera, Plus, Trash2 } from 'lucide-react'
import { fmtDateTime, fmtPKR } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useLive } from '@/services/live'
import { db } from '@/services/db'
import type { Customer, Demand as DemandT, DemandLine } from '@/services/schemas'
import { useAutoDraft } from '@/services/drafts'
import { ActionButton, Badge, Field, Input, NumberInput, PKR, QuickViewDrawer, Toggle, useToast } from '@/components/primitives'
import { CustomerPicker, ProductPicker } from '@/components/shared/pickers'
import { Dl, Section } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'

/** Create or view a demand note: catalogue lines or custom items (with target price, vehicle, photo), advance, WhatsApp opt-in. */
export default function DemandDrawer({ id, open, onClose, index }: { id?: string; open: boolean; onClose: () => void; index?: number }) {
  const t = useT(); const erp = useErp(); const toast = useToast(); const { openDrawer } = useWorkspace()
  const existing = useLive<DemandT | null>(() => (id ? db.demands.get(id).then((d) => d ?? null) : Promise.resolve(null)), [id], null)
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [lines, setLines] = useState<DemandLine[]>([])
  const [custom, setCustom] = useState({ name: '', qty: 1, targetPrice: 0, vehicle: '' })
  const [advance, setAdvance] = useState(0)
  const [notify, setNotify] = useState(true)
  const dirty = !id && (lines.length > 0 || !!customer)
  const { markClean } = useAutoDraft('demand:new', { customer: customer?.id, lines, advance }, { title: 'Demand note', isDirty: () => dirty, enabled: open && !id })
  if (id) {
    const d = existing
    return <QuickViewDrawer open={open} onClose={onClose} index={index} width="md" title={d ? `Demand ${d.id}` : 'Loading…'} subtitle={d ? `${d.customerName} · ${fmtDateTime(d.createdAt)} · ${d.channel}` : ''} footer={d && <><ActionButton size="sm" variant="outline" disabled={d.status === 'arrived' || d.status === 'fulfilled'} onClick={() => erp.commands.purchasing.setDemandStatus(d.id, 'arrived')}>Mark arrived</ActionButton><ActionButton size="sm" disabled={d.status !== 'arrived'} disabledReason="Mark arrived first" onClick={() => erp.commands.purchasing.setDemandStatus(d.id, 'fulfilled')}>Fulfilled</ActionButton><span className="flex-1" /><button type="button" onClick={() => openDrawer('customer360', { id: d.customerId })} className="btn btn-ghost btn-sm">Customer 360°</button></>}>
      {d && <div className="flex flex-col gap-3 text-sm"><Badge tone={d.status === 'open' ? 'warning' : d.status === 'arrived' ? 'success' : 'info'} className="self-start">{d.status}</Badge><Dl rows={[['Phone', <Num key="p">{d.phone}</Num>], ['Advance', fmtPKR(d.advance)], ['WhatsApp alert', d.notifyWhatsApp ? 'yes' : 'no'], ['Purchase order', d.poId ? <button key="po" type="button" className="text-primary" onClick={() => openDrawer('po', { id: d.poId! })}>{d.poId}</button> : '—'], ['Taken by', d.user]]} /><div className="card overflow-x-auto"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-2 py-1.5 text-start">Item</th><th className="px-2 py-1.5 text-end">Qty</th><th className="px-2 py-1.5 text-end">Target</th><th className="px-2 py-1.5">Status</th></tr></thead><tbody>{d.lines.map((l, i) => <tr key={i} className="border-t border-line/60"><td className="px-2 py-1">{l.sku ? <button type="button" onClick={() => openDrawer('item360', { sku: l.sku! })} className="hover:text-primary text-start">{l.name}</button> : <span>{l.name} <Badge tone="info">custom</Badge></span>}{l.vehicle && <span className="block text-muted">{l.vehicle}</span>}</td><td className="px-2 py-1 text-end num">{l.qty}</td><td className="px-2 py-1 text-end num">{l.targetPrice ? fmtPKR(l.targetPrice) : '—'}</td><td className="px-2 py-1 text-center"><Badge className="!text-2xs">{l.status}</Badge></td></tr>)}</tbody></table></div></div>}
    </QuickViewDrawer>
  }
  return (
    <QuickViewDrawer open={open} onClose={onClose} index={index} width="md" title="New demand note" subtitle="For items we do not stock or that are out — feeds Purchasing and triggers an arrival alert" dirty={dirty}
      footer={<><button type="button" onClick={onClose} className="btn btn-ghost">{t('a.cancel')}</button><ActionButton data-testid="demand-save" disabled={!customer || !lines.length} disabledReason={!customer ? 'Pick a customer' : 'Add at least one line'} onClick={async () => { const d = await erp.commands.purchasing.createDemand({ customerId: customer!.id, lines, advance, notifyWhatsApp: notify }); await markClean(); toast({ kind: 'success', title: `Demand ${d.id} noted`, detail: `${d.lines.length} lines for ${d.customerName}` }); onClose() }}>Save demand</ActionButton></>}>
      <div className="flex flex-col gap-3 text-sm">
        <Field label="Customer" required><CustomerPicker value={customer?.id ?? null} onChange={setCustomer} /></Field>
        <Field label="Catalogue item"><ProductPicker value={[]} excludeInactive={false} onChange={(_, ps) => { const p = ps[0]; if (p && !lines.some((l) => l.sku === p.sku)) setLines([...lines, { sku: p.sku, name: p.name, qty: 1, custom: false, targetPrice: null, vehicle: null, status: 'open' }]) }} placeholder="Search catalogue (even out-of-stock items)…" /></Field>
        <Section title="Custom item (not in catalogue)" className="panel p-2"><div className="grid grid-cols-[1fr_70px_90px] gap-2"><Input value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} placeholder="e.g. Corolla 2018 side mirror cover chrome" /><NumberInput value={custom.qty} min={1} onChange={(v) => setCustom({ ...custom, qty: v })} /><NumberInput value={custom.targetPrice} onChange={(v) => setCustom({ ...custom, targetPrice: v })} placeholder="target" /></div><div className="flex gap-2"><Input value={custom.vehicle} onChange={(e) => setCustom({ ...custom, vehicle: e.target.value })} placeholder="Vehicle (optional)" /><label className="btn btn-outline cursor-pointer" title="Attach photo"><Camera size={14} /><input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) toast({ kind: 'info', title: 'Photo attached', detail: f.name }) }} /></label><button type="button" disabled={!custom.name.trim()} onClick={() => { setLines([...lines, { sku: null, name: custom.name.trim(), qty: custom.qty, custom: true, targetPrice: custom.targetPrice || null, vehicle: custom.vehicle || null, status: 'open' }]); setCustom({ name: '', qty: 1, targetPrice: 0, vehicle: '' }) }} className="btn btn-primary"><Plus size={14} /></button></div></Section>
        <div className="card overflow-x-auto"><table className="w-full text-xs"><tbody>{lines.map((l, i) => <tr key={i} className="border-t border-line/60 first:border-0"><td className="px-2 py-1">{l.name}{l.custom && <Badge tone="info" className="ms-1">custom</Badge>}{l.vehicle && <span className="text-muted"> · {l.vehicle}</span>}</td><td className="px-2 py-1 w-20"><NumberInput value={l.qty} min={1} onChange={(v) => setLines(lines.map((x, j) => (j === i ? { ...x, qty: v } : x)))} className="!min-h-[26px]" /></td><td className="px-2 py-1 text-end num w-24">{l.targetPrice ? <PKR value={l.targetPrice} /> : '—'}</td><td className="px-2 py-1 w-8"><button type="button" onClick={() => setLines(lines.filter((_, j) => j !== i))} className="btn btn-ghost btn-icon-sm text-muted"><Trash2 size={12} /></button></td></tr>)}</tbody></table>{lines.length === 0 && <div className="p-3 text-center text-muted text-xs">No lines yet</div>}</div>
        <div className="grid grid-cols-2 gap-3 items-end"><Field label="Advance taken (Rs)"><NumberInput value={advance} onChange={setAdvance} /></Field><Toggle checked={notify} onChange={setNotify} label="WhatsApp when it arrives" sub={customer?.phone ? customer.phone : 'no phone on file'} /></div>
      </div>
    </QuickViewDrawer>
  )
}
