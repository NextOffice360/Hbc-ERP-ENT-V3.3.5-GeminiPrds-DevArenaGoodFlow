import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { fmtPKR } from '@/lib/format'
import { useErp } from '@/services/ErpContext'
import { useBranchesLive } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import { ORDER_CHANNELS, type Customer, type Order, type OrderChannel } from '@/services/schemas'
import { ActionButton, Field, Input, MasterSelect, NumberInput, PKR, QuickViewDrawer, Select, Textarea, useToast } from '@/components/primitives'
import { SkuRef, ValidationSummary, type FieldIssue } from '@/components/shared'
import { CustomerPicker, ProductPicker } from '@/components/shared/pickers'
import { useWorkspace } from '@/shell/WorkspaceContext'

/** Manual order capture (phone / WhatsApp / wholesale / marketplace entered by hand when API sync is off). */
export function NewOrderDrawer({ onClose }: { onClose: () => void }) {
  const erp = useErp(); const toast = useToast(); const { policies } = usePolicies(); const { openDrawer } = useWorkspace()
  const branches = useBranchesLive()
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [channel, setChannel] = useState<OrderChannel>('Wholesale')
  const [lines, setLines] = useState<Order['lines']>([])
  const [address, setAddress] = useState(''); const [city, setCity] = useState(''); const [pay, setPay] = useState<Order['paymentStatus']>('cod'); const [ref, setRef] = useState(''); const [branchId, setBranchId] = useState('wh'); const [notes, setNotes] = useState('')
  const total = lines.reduce((a, l) => a + l.qty * l.price, 0)
  const channels = ORDER_CHANNELS.filter((c) => policies.channels[c]?.enabled && c !== 'POS')
  const issues: FieldIssue[] = [...(!customer ? [{ field: 'order-customer', message: 'Pick a customer' }] : []), ...(!lines.length ? [{ field: 'order-items', message: 'Add at least one item' }] : []), ...(lines.some((l) => l.qty <= 0) ? [{ field: 'order-items', message: 'Every line needs a quantity' }] : []), ...(pay === 'cod' && !address.trim() ? [{ field: 'order-address', message: 'Cash-on-delivery orders need a delivery address', level: 'warning' as const }] : [])]
  return (
    <QuickViewDrawer open onClose={onClose} width="md" title="New order" subtitle="Enters the pipeline at 'New'; verification reserves stock when auto-reserve is on" dirty={lines.length > 0 || !!customer}
      footer={<><button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button><ActionButton data-testid="order-save" disabled={!customer || !lines.length} disabledReason={!customer ? 'Pick a customer' : 'Add items'} onClick={async () => { const o = await erp.commands.orders.create({ channel, customerId: customer!.id, customerName: customer!.company ?? customer!.name, phone: customer!.phone, city: city || customer!.city, address, lines, branchId, paymentStatus: pay, externalRef: ref || null, courier: null, priority: false, notes: notes || undefined }); toast({ kind: 'success', title: `Order ${o.id} created`, action: { label: 'Open', onClick: () => openDrawer('order', { id: o.id }) } }); onClose() }}>Create order {fmtPKR(total)}</ActionButton></>}>
      <div className="flex flex-col gap-3 text-sm">
        <ValidationSummary issues={issues} />
        <div className="grid grid-cols-2 gap-3"><Field label="Channel"><Select value={channel} onChange={(e) => setChannel(e.target.value as OrderChannel)} options={channels.map((c) => ({ value: c, label: c }))} /></Field><Field label="Fulfil from"><Select value={branchId} onChange={(e) => setBranchId(e.target.value)} options={branches.map((b) => ({ value: b.id, label: b.name }))} /></Field></div>
        <Field label="Customer" required><CustomerPicker value={customer?.id ?? null} onChange={(c) => { setCustomer(c); if (c) { setCity(c.city); setAddress(c.address ?? '') } }} /></Field>
        <Field label="Add items"><ProductPicker value={[]} onChange={(_, ps) => { const p = ps[0]; if (p && !lines.some((l) => l.sku === p.sku)) setLines([...lines, { sku: p.sku, name: p.name, qty: 1, price: customer?.type === 'wholesale' ? p.wholesale || p.retail : p.retail, picked: 0, packed: false, rack: p.rack, delivered: 0, backordered: 0 }]) }} /></Field>
        <div className="card overflow-x-auto"><table className="w-full text-xs"><tbody>{lines.map((l, i) => <tr key={l.sku} className="border-t border-line/60 first:border-0"><td className="px-2 py-1 max-w-[240px]"><SkuRef sku={l.sku} name={l.name} stack link={false} size="sm" /></td><td className="px-2 py-1 w-20"><NumberInput value={l.qty} min={1} onChange={(v) => setLines(lines.map((x, j) => (j === i ? { ...x, qty: v } : x)))} className="!min-h-[26px]" /></td><td className="px-2 py-1 w-24"><NumberInput value={l.price} onChange={(v) => setLines(lines.map((x, j) => (j === i ? { ...x, price: v } : x)))} className="!min-h-[26px]" /></td><td className="px-2 py-1 text-end w-24"><PKR value={l.qty * l.price} /></td><td className="w-8"><button type="button" onClick={() => setLines(lines.filter((_, j) => j !== i))} className="btn btn-ghost btn-icon-sm text-muted"><Trash2 size={12} /></button></td></tr>)}</tbody></table>{lines.length === 0 && <div className="p-3 text-center text-muted text-xs">No items yet</div>}</div>
        <div className="grid grid-cols-2 gap-3"><Field label="City"><MasterSelect list="city" value={city} onChange={(v) => setCity(v)} /></Field><Field label="Payment"><Select value={pay} onChange={(e) => setPay(e.target.value as Order['paymentStatus'])} options={[{ value: 'cod', label: 'Cash on delivery' }, { value: 'paid', label: 'Paid (advance / online)' }, { value: 'credit', label: 'Khata / credit' }, { value: 'pending', label: 'Pending' }]} /></Field></div>
        <Field label="Delivery address"><Textarea value={address} onChange={(e) => setAddress(e.target.value)} className="!min-h-[48px]" /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Channel reference"><Input value={ref} onChange={(e) => setRef(e.target.value)} className="num" placeholder="Marketplace order #" /></Field><Field label="Notes"><Input value={notes} onChange={(e) => setNotes(e.target.value)} /></Field></div>
      </div>
    </QuickViewDrawer>
  )
}
