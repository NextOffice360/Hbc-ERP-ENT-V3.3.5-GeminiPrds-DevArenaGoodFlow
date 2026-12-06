import { cx, fmtPKR } from '@/lib/format'
import { Num } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { usePDCs, useCustomersLive } from '@/services/live'
import { ActionButton, Badge, PKR } from '@/components/primitives'
import { useWorkspace } from '@/shell/WorkspaceContext'

/** Post-dated cheque register: due dates, clear / bounce with automatic khata effects and alerts. */
export function PdcRegister({ customerId }: { customerId?: string }) {
  const erp = useErp()
  const pdcs = usePDCs(customerId)
  const customers = useCustomersLive()
  const { openDrawer } = useWorkspace()
  const name = (id: string) => { const c = customers.find((x) => x.id === id); return c?.company ?? c?.name ?? id }
  const today = new Date().toISOString().slice(0, 10)
  return (
    <div className="card overflow-hidden">
      <table className="w-full text-sm"><thead><tr className="table-head"><th className="px-3 py-2 text-start">Due</th>{!customerId && <th className="px-3 py-2 text-start">Customer</th>}<th className="px-3 py-2 text-start">Cheque</th><th className="px-3 py-2 text-end">Amount</th><th className="px-3 py-2">Status</th><th className="px-3 py-2 text-end">Actions</th></tr></thead>
        <tbody>{pdcs.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted text-xs">No post-dated cheques</td></tr>}{pdcs.map((p) => <tr key={p.id} className={cx('border-t border-line/60', p.status === 'pending' && p.dueDate <= today && 'bg-warning/5')}><td className="px-3 py-1.5 num text-xs">{p.dueDate}{p.status === 'pending' && p.dueDate <= today && <Badge tone="warning" className="ms-1">due</Badge>}</td>{!customerId && <td className="px-3 py-1.5"><button type="button" onClick={() => openDrawer('customer360', { id: p.customerId, tab: 'pdc' })} className="hover:text-primary">{name(p.customerId)}</button></td>}<td className="px-3 py-1.5 text-xs"><Num>{p.chequeNo}</Num><span className="text-muted"> · {p.bank}</span></td><td className="px-3 py-1.5 text-end"><PKR value={p.amount} className="font-medium" /></td><td className="px-3 py-1.5 text-center"><Badge tone={p.status === 'cleared' ? 'success' : p.status === 'bounced' ? 'danger' : 'warning'} dot>{p.status}</Badge></td><td className="px-3 py-1.5 text-end">{p.status === 'pending' && erp.can('khata.collect') && <span className="inline-flex gap-1"><ActionButton size="sm" variant="success" onClick={() => erp.commands.khata.settlePDC(p.id, 'cleared')}>Cleared</ActionButton><ActionButton size="sm" variant="danger" confirmDialog={{title: 'Mark cheque as bounced?', message: 'The amount goes back onto the customer khata and a follow-up task is created.', tone: 'warning', confirmLabel: 'Mark bounced' }} onClick={() => erp.commands.khata.settlePDC(p.id, 'bounced', 'Returned by bank')}>Bounced</ActionButton></span>}</td></tr>)}</tbody></table>
      <div className="px-3 py-1.5 text-xs text-muted border-t border-line">Pending total: {fmtPKR(pdcs.filter((p) => p.status === 'pending').reduce((a, p) => a + p.amount, 0))} · bounce re-opens the balance ({erp.ctx().policies.khata.pdcAutoReopenOnBounce ? 'on' : 'off'}) and notifies Owner / Accountant</div>
    </div>
  )
}
