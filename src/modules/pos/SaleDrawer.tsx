import { useEffect, useState } from 'react'
import { ArrowLeftRight, Ban, Printer, RefreshCw } from 'lucide-react'
import { fmtDateTime, fmtPKR } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useCustomerLive, useSale } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import { ActionButton, Badge, CopyableValue, Input, PKR, QuickViewDrawer, QrBarcodeActionBar, useToast } from '@/components/primitives'
import { Dl, PrintBar } from '@/components/shared'
import { receiptText } from '@/components/shared/receipt'
import { executiveInvoiceHtml } from '@/lib/documentTemplates'
import { ReturnModal } from './ReturnModal'
import { PaymentModal } from './PaymentModal'

/** Invoice / quotation / credit-note drawer: receipt preview in the active language, output bar, void, return, convert, reprint count, fiscal status. */
export default function SaleDrawer({ id, open, onClose, index, print }: { id: string; open: boolean; onClose: () => void; index?: number; print?: string }) {
  const t = useT()
  const erp = useErp()
  const toast = useToast()
  const { policies } = usePolicies()
  const sale = useSale(id)
  const customer = useCustomerLive(sale?.customerId ?? null)
  const [voidReason, setVoidReason] = useState('')
  const [ret, setRet] = useState(false)
  const [convert, setConvert] = useState(false)
  const text = sale ? receiptText(sale, policies, { customer }) : ''
  useEffect(() => { if (print && sale) { const w = window.open('', '_blank', 'width=750,height=900'); if (w) { w.document.write(executiveInvoiceHtml(sale, policies)); w.document.close(); w.setTimeout(() => w.print(), 150) } } }, [print, sale?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!sale) return <QuickViewDrawer open={open} onClose={onClose} index={index} title="Loading…"><span /></QuickViewDrawer>
  const kind = sale.type === 'quotation' ? 'Quotation' : sale.type === 'return' ? 'Credit note' : 'Invoice'
  return (
    <>
      <QuickViewDrawer open={open} onClose={onClose} index={index} width="lg" title={<span className="flex items-center gap-2">{kind} <CopyableValue value={sale.no} kind="id" />{sale.tmpNo && sale.no.startsWith('TMP') && <Badge tone="warning">offline · awaiting final number</Badge>}<Badge tone={sale.status === 'completed' ? 'success' : sale.status === 'void' ? 'danger' : sale.status === 'returned' ? 'warning' : 'neutral'}>{sale.status}</Badge></span>} subtitle={`${sale.customerName} · ${fmtDateTime(sale.ts)} · ${sale.user} · ${sale.branchId}`}
        footer={<><PrintBar doc={sale.type} docId={sale.no} title={`${kind} ${sale.no}`} text={text} html={() => executiveInvoiceHtml(sale, policies, { copy: sale.reprints > 0 })} onPrint={() => erp.commands.sales.markReprint(sale.id)} /><span className="flex-1" />{sale.type === 'quotation' && sale.status === 'draft' && <button type="button" onClick={() => setConvert(true)} className="btn btn-primary btn-sm"><RefreshCw size={13} /> Convert to sale</button>}{sale.type === 'sale' && sale.status === 'completed' && erp.can('pos.return') && <button type="button" onClick={() => setRet(true)} className="btn btn-outline btn-sm"><ArrowLeftRight size={13} /> Return</button>}</>}>
        <div className="flex flex-col gap-4 text-sm">
          <div className="grid sm:grid-cols-3 gap-2"><div className="panel p-2"><div className="label">{t('f.total')}</div><PKR value={sale.total} className="text-lg font-semibold" /></div><div className="panel p-2"><div className="label">Paid via</div><div className="text-sm">{sale.payments.map((p) => `${p.method} ${fmtPKR(p.amount)}${p.txnId ? ' #' + p.txnId : ''}`).join(' · ') || '—'}</div></div><div className="panel p-2"><div className="label">Tax</div><div className="text-sm">{sale.salesTax ? <>ST {fmtPKR(sale.salesTax)}{sale.furtherTax ? ` + FT ${fmtPKR(sale.furtherTax)}` : ''}</> : 'Not applied (tax profile)'}</div></div></div>
          {sale.fiscal && <div className="panel p-2 text-xs flex items-center gap-2"><Badge tone={sale.fiscal.status === 'sent' ? 'success' : sale.fiscal.status === 'failed' ? 'danger' : 'warning'}>FBR {sale.fiscal.mode} · {sale.fiscal.status}</Badge>{sale.fiscal.fbrNo ? <Num>{sale.fiscal.fbrNo}</Num> : <span className="text-muted">Transmits when registration & credentials are configured (Power Panel → Tax)</span>}</div>}
          <div className="card overflow-x-auto"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-2 py-1.5 text-start">Item</th><th className="px-2 py-1.5 text-end">Qty</th><th className="px-2 py-1.5 text-end">Price</th><th className="px-2 py-1.5 text-end">Disc</th><th className="px-2 py-1.5 text-end">Amount</th></tr></thead><tbody>{sale.lines.map((l, i) => <tr key={i} className="border-t border-line/60"><td className="px-2 py-1"><span className="block truncate max-w-[300px]">{l.name}</span><span className="text-muted num">{l.sku} · {l.priceTier}</span></td><td className="px-2 py-1 text-end num">{l.qty}</td><td className="px-2 py-1 text-end"><PKR value={l.price} /></td><td className="px-2 py-1 text-end"><PKR value={l.discount} /></td><td className="px-2 py-1 text-end"><PKR value={l.qty * l.price - l.discount} /></td></tr>)}</tbody></table></div>
          <Dl rows={[['Subtotal', fmtPKR(sale.subtotal)], ['Discount', fmtPKR(sale.discount)], ['Promotions', sale.appliedPromotions.map((p) => `${p.label} −${fmtPKR(p.amount)}`).join(', ') || '—'], ['Loyalty redeemed', fmtPKR(sale.loyaltyRedeemed)], ['Points earned', String(sale.loyaltyEarned)], ['Channel', sale.channel], ['Shift', sale.shiftId || '—'], ['Reprints', String(sale.reprints)], ['Sync', sale.syncState], ['Note', sale.note ?? '—'], ['Linked', sale.linkedSaleId ?? sale.creditNoteId ?? '—']]} />
          <QrBarcodeActionBar code={sale.no} title={`${kind} ${sale.no}`} shareText={text} compact />
          <pre className="panel p-3 text-xs font-mono whitespace-pre-wrap leading-snug" data-testid="receipt-preview">{text}</pre>
          {sale.type === 'sale' && sale.status === 'completed' && erp.can('pos.void') && <div className="panel p-2 flex items-center gap-2"><Ban size={14} className="text-danger" /><Input value={voidReason} onChange={(e) => setVoidReason(e.target.value)} placeholder="Reason to void (required)" className="!min-h-[30px] text-xs" /><ActionButton size="sm" variant="danger" confirmDialog={{title: `Void invoice ${sale.no}?`, message: 'Stock goes back to the shelf, the shift totals are corrected and any khata entry is reversed. The invoice stays in history marked VOID.', tone: 'danger', confirmLabel: 'Void invoice', consequences: ['Cannot be undone', 'Owner is notified'] }} disabled={!voidReason.trim()} disabledReason="Reason required" onClick={async () => { await erp.commands.sales.void(sale.id, voidReason); toast({ kind: 'warning', title: `${sale.no} voided`, detail: 'Stock restored · shift totals adjusted' }) }}>Void</ActionButton></div>}
          <div className="text-xs text-muted flex items-center gap-1"><Printer size={11} /> Printing logs a job; reprints are counted and audited (fraud agent watches them).</div>
        </div>
      </QuickViewDrawer>
      <ReturnModal open={ret} onClose={() => setRet(false)} saleId={sale.id} />
      <PaymentModal open={convert} onClose={() => setConvert(false)} total={sale.total} customer={customer} priced={null} mode="sale" onComplete={async (payments) => { const s = await erp.commands.sales.convertQuotation(sale.id, payments); setConvert(false); toast({ kind: 'success', title: `Sale ${s.no} from ${sale.no}` }); return s }} />
    </>
  )
}
