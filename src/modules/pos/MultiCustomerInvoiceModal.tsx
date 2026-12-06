import { useMemo, useState } from 'react'
import { Check, Copy, ExternalLink, FileText, Plus, Printer, Trash2, Users, Wallet, X } from 'lucide-react'
import { cx, fmtPKR, waNumber } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useCustomersLive } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import type { Customer, Payment, PayMethod, Sale } from '@/services/schemas'
import type { Priced } from '@/services/core/sales'
import type { CartLineUI } from './POS'
import { ActionButton, ActionGuardModal, Badge, Input, NumberInput, PKR, Select, useToast } from '@/components/primitives'
import { WhatsAppIcon, PrinterIcon } from '@/components/shared/BrandIcons'
import { sfx } from '@/lib/sound'

export interface CustomerBatchRow {
  key: string
  customerId: string
  paymentMethod: PayMethod
  note: string
  tendered?: number
}

export interface MultiCustomerInvoiceModalProps {
  open: boolean
  onClose: () => void
  lines: CartLineUI[]
  billDiscount: number
  promoCode?: string
  salesperson?: string
  discountReason?: string
  priced: Priced | null
  onInvoicesCreated: (sales: Sale[]) => void
}

/**
 * Intelligent Multi-Customer Invoice & Fleet Distribution Workflow (RAW-20).
 * Supports creating separate, individually managed transactions when multiple customers
 * purchase identical products with identical variants and quantities.
 *
 * Each customer strictly retains:
 * - An individually managed transaction.
 * - A separate invoice with a unique, sequential invoice number.
 * - Independent payment collection and payment records (Cash, Khata, Card, Raast, Cheque).
 * - Separate customer details, totals, and transaction history.
 */
export function MultiCustomerInvoiceModal({
  open,
  onClose,
  lines,
  billDiscount,
  promoCode,
  salesperson,
  discountReason,
  priced,
  onInvoicesCreated,
}: MultiCustomerInvoiceModalProps) {
  const t = useT()
  const erp = useErp()
  const toast = useToast()
  const { policies } = usePolicies()
  const allCustomers = useCustomersLive()

  const [targets, setTargets] = useState<CustomerBatchRow[]>([
    { key: 'c1', customerId: 'CUS-0000', paymentMethod: 'cash', note: 'Fleet 1' },
    { key: 'c2', customerId: 'CUS-0000', paymentMethod: 'cash', note: 'Fleet 2' },
  ])
  const [busy, setBusy] = useState(false)
  const [createdSales, setCreatedSales] = useState<Sale[] | null>(null)
  const [selectedCustToAdd, setSelectedCustToAdd] = useState('')

  const totalPerInvoice = priced?.total ?? lines.reduce((a, l) => a + l.qty * l.price - l.discount, 0)
  const grandTotal = totalPerInvoice * targets.length

  const addTarget = (custId = 'CUS-0000') => {
    const cust = allCustomers.find((c) => c.id === custId)
    const defaultMethod: PayMethod = cust && cust.type === 'wholesale' ? 'khata' : 'cash'
    setTargets((prev) => [
      ...prev,
      {
        key: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        customerId: custId,
        paymentMethod: defaultMethod,
        note: `Vehicle #${prev.length + 1}`,
      },
    ])
  }

  const removeTarget = (index: number) => {
    setTargets((prev) => prev.filter((_, i) => i !== index))
  }

  const updateTarget = (index: number, patch: Partial<CustomerBatchRow>) => {
    setTargets((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  const handleGenerate = async () => {
    if (targets.length < 2) {
      toast({ kind: 'warning', title: 'At least 2 customers required', detail: 'Multi-customer invoicing creates separate invoices for 2 or more customers.' })
      return
    }
    setBusy(true)
    const sales: Sale[] = []
    try {
      for (let i = 0; i < targets.length; i++) {
        const row = targets[i]!
        const cust = allCustomers.find((c) => c.id === row.customerId)
        if (row.paymentMethod === 'khata' && row.customerId === 'CUS-0000' && !policies.pos.allowKhataForWalkIn) {
          throw new Error(`Customer #${i + 1} is Walk-in; Khata requires an identified customer account.`)
        }

        const payments: Payment[] = [
          {
            method: row.paymentMethod,
            amount: totalPerInvoice,
            ref: row.paymentMethod !== 'cash' ? `Batch line ${i + 1}` : undefined,
          },
        ]

        const sale = await erp.commands.sales.complete({
          lines: lines.map((l) => ({
            sku: l.sku,
            qty: l.qty,
            price: l.price,
            priceTier: l.priceTier,
            discount: l.discount,
          })),
          customerId: row.customerId,
          payments,
          type: 'sale',
          billDiscount,
          promoCode: promoCode || undefined,
          note: row.note ? `[Batch invoice] ${row.note}` : undefined,
          salesperson,
          discountReason,
          tendered: row.paymentMethod === 'cash' ? row.tendered ?? totalPerInvoice : undefined,
        })
        sales.push(sale)
      }

      sfx.sale()
      setCreatedSales(sales)
      onInvoicesCreated(sales)
      toast({
        kind: 'success',
        title: `${sales.length} separate invoices created`,
        detail: `Each customer received a unique invoice number (${sales.map((s) => s.no).join(', ')}).`,
      })
    } catch (err) {
      toast({ kind: 'error', title: 'Batch invoice generation stopped', detail: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(false)
    }
  }

  const printAll = () => {
    if (!createdSales) return
    createdSales.forEach((s) => {
      window.dispatchEvent(new CustomEvent('hbc:open-drawer', { detail: { kind: 'sale', props: { id: s.id, print: '1' } } }))
    })
  }

  return (
    <ActionGuardModal
      open={open}
      onClose={onClose}
      size="lg"
      testId="multi-customer-modal"
      title={
        <span className="flex items-center gap-2">
          <Users size={18} className="text-primary" />
          <span>Multi-Customer Invoice Generation</span>
        </span>
      }
      subtitle="Issue identical items to multiple separate customers. Each customer gets a unique invoice number, independent payments, and separate ledger entries."
      footer={
        createdSales ? (
          <>
            <button type="button" onClick={printAll} className="btn btn-outline btn-sm gap-1.5" data-testid="batch-print-all">
              <PrinterIcon size={14} /> Print all invoices
            </button>
            <span className="flex-1" />
            <ActionButton size="sm" variant="primary" onClick={onClose} data-testid="batch-done-btn">
              Done
            </ActionButton>
          </>
        ) : (
          <>
            <span className="text-xs text-muted me-auto">
              Total across <Num>{targets.length}</Num> invoices: <b>{fmtPKR(grandTotal)}</b>
            </span>
            <button type="button" onClick={onClose} className="btn btn-ghost btn-sm">
              {t('a.cancel')}
            </button>
            <ActionButton
              size="sm"
              variant="primary"
              disabled={busy || targets.length < 2}
              onClick={handleGenerate}
              data-testid="generate-batch-btn"
            >
              {busy ? 'Generating...' : `Generate ${targets.length} Separate Invoices`}
            </ActionButton>
          </>
        )
      }
    >
      {createdSales ? (
        <div className="flex flex-col gap-4 py-2" data-testid="batch-results">
          <div className="card p-3 bg-success/10 border-success/30 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-success text-white flex items-center justify-center shrink-0">
              <Check size={18} />
            </div>
            <div>
              <div className="font-semibold text-sm">Successfully created {createdSales.length} separate invoices!</div>
              <div className="text-xs text-muted">
                Each transaction was posted independently with its own invoice number, payment entry, and ledger update.
              </div>
            </div>
          </div>

          <div className="card overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="table-head">
                  <th className="px-3 py-2 text-start">Invoice #</th>
                  <th className="px-3 py-2 text-start">Customer</th>
                  <th className="px-3 py-2 text-end">Amount</th>
                  <th className="px-3 py-2">Payment</th>
                  <th className="px-3 py-2 text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {createdSales.map((s) => {
                  const cust = allCustomers.find((c) => c.id === s.customerId)
                  const pMethod = s.payments[0]?.method ?? 'cash'
                  const msg = encodeURIComponent(
                    `Assalam o Alaikum ${cust?.name ?? 'Customer'}, aap ka invoice ${s.no} total ${fmtPKR(s.total)} ready hai. Shukriya! ${policies.company.name}`
                  )
                  return (
                    <tr key={s.id} className="border-t border-line/60" data-testid={`batch-sale-row-${s.id}`}>
                      <td className="px-3 py-2 font-mono font-medium text-primary">{s.no}</td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-ink">{cust?.company || cust?.name || 'Walk-in'}</div>
                        <div className="text-muted text-2xs">{s.note}</div>
                      </td>
                      <td className="px-3 py-2 text-end num font-semibold">{fmtPKR(s.total)}</td>
                      <td className="px-3 py-2 text-center">
                        <Badge tone={pMethod === 'khata' ? 'warning' : 'success'}>{pMethod}</Badge>
                      </td>
                      <td className="px-3 py-2 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => window.dispatchEvent(new CustomEvent('hbc:open-drawer', { detail: { kind: 'sale', props: { id: s.id } } }))}
                            className="btn btn-outline btn-sm !py-0.5 !min-h-[24px]"
                            title="Open Invoice Receipt"
                          >
                            <FileText size={12} /> Receipt
                          </button>
                          {cust?.phone && (
                            <button
                              type="button"
                              onClick={() => window.open(`https://wa.me/${waNumber(cust.phone)}?text=${msg}`, '_blank', 'noopener')}
                              className="btn btn-ghost btn-sm !py-0.5 !min-h-[24px] text-success"
                              title="Send WhatsApp Invoice"
                            >
                              <WhatsAppIcon size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 text-xs">
          {/* Cart items summary */}
          <div className="panel p-3 flex flex-col gap-1.5 bg-surface-2/40">
            <div className="font-semibold text-ink flex items-center justify-between">
              <span>Items in this batch order ({lines.length} products, {lines.reduce((sum, l) => sum + l.qty, 0)} units per invoice)</span>
              <span className="text-primary font-mono">{fmtPKR(totalPerInvoice)} / customer</span>
            </div>
            <div className="flex flex-wrap gap-1 text-muted">
              {lines.map((l) => (
                <span key={l.sku} className="chip bg-surface border border-line">
                  {l.qty}× {l.name.split(' ').slice(0, 3).join(' ')} ({fmtPKR(l.price)})
                </span>
              ))}
            </div>
          </div>

          {/* Add Customer Quick Bar */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-ink text-xs">Add customer to batch:</span>
            <Select
              size="sm"
              value={selectedCustToAdd}
              onChange={(e) => {
                if (e.target.value) {
                  addTarget(e.target.value)
                  setSelectedCustToAdd('')
                }
              }}
              placeholder="— Pick customer to add —"
              options={[
                { value: 'CUS-0000', label: 'Walk-in Customer (Retail)' },
                ...allCustomers
                  .filter((c) => c.id !== 'CUS-0000')
                  .map((c) => ({
                    value: c.id,
                    label: `${c.company ? `${c.company} (${c.name})` : c.name} · ${c.type}`,
                  })),
              ]}
              className="!w-64"
              data-testid="batch-add-cust-select"
            />
            <button
              type="button"
              onClick={() => addTarget('CUS-0000')}
              className="btn btn-outline btn-sm gap-1"
              data-testid="batch-add-walkin"
            >
              <Plus size={12} /> Add Walk-in
            </button>
          </div>

          {/* Customer list table */}
          <div className="card overflow-x-auto" data-testid="batch-targets-table">
            <table className="w-full text-xs">
              <thead>
                <tr className="table-head">
                  <th className="px-2 py-1.5 text-start">#</th>
                  <th className="px-2 py-1.5 text-start">Target Customer</th>
                  <th className="px-2 py-1.5 text-start">Payment Method</th>
                  <th className="px-2 py-1.5 text-start">Reference / Fleet Vehicle Note</th>
                  <th className="px-2 py-1.5 text-end">Invoice Amount</th>
                  <th className="px-2 py-1.5" />
                </tr>
              </thead>
              <tbody>
                {targets.map((row, idx) => {
                  const cust = allCustomers.find((c) => c.id === row.customerId)
                  return (
                    <tr key={row.key} className="border-t border-line/60" data-testid={`batch-target-row-${idx}`}>
                      <td className="px-2 py-1 text-muted num font-mono">{idx + 1}</td>
                      <td className="px-2 py-1">
                        <Select
                          size="sm"
                          value={row.customerId}
                          onChange={(e) => {
                            const newId = e.target.value
                            const targetCust = allCustomers.find((c) => c.id === newId)
                            updateTarget(idx, {
                              customerId: newId,
                              paymentMethod: targetCust?.type === 'wholesale' ? 'khata' : row.paymentMethod,
                            })
                          }}
                          options={[
                            { value: 'CUS-0000', label: 'Walk-in Customer' },
                            ...allCustomers
                              .filter((c) => c.id !== 'CUS-0000')
                              .map((c) => ({
                                value: c.id,
                                label: `${c.company ? `${c.company} (${c.name})` : c.name}`,
                              })),
                          ]}
                          className="!min-h-[26px] !w-44 text-xs"
                          data-testid={`batch-cust-select-${idx}`}
                        />
                        {cust && cust.khataBalance > 0 && (
                          <span className="block text-2xs text-warning num mt-0.5">
                            Khata: {fmtPKR(cust.khataBalance)} / {fmtPKR(cust.creditLimit)}
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1">
                        <Select
                          size="sm"
                          value={row.paymentMethod}
                          onChange={(e) => updateTarget(idx, { paymentMethod: e.target.value as PayMethod })}
                          options={[
                            { value: 'cash', label: 'Cash' },
                            { value: 'khata', label: 'Khata (Udhaar)' },
                            { value: 'card', label: 'Card' },
                            { value: 'raast', label: 'Raast / Bank' },
                            { value: 'cheque', label: 'Cheque' },
                          ]}
                          className="!min-h-[26px] !w-32 text-xs"
                          data-testid={`batch-pay-select-${idx}`}
                        />
                      </td>
                      <td className="px-2 py-1">
                        <Input
                          value={row.note}
                          onChange={(e) => updateTarget(idx, { note: e.target.value })}
                          placeholder="e.g. Vehicle # or Fleet ID"
                          className="!min-h-[26px] text-xs !w-48"
                          data-testid={`batch-note-input-${idx}`}
                        />
                      </td>
                      <td className="px-2 py-1 text-end font-semibold num text-ink">{fmtPKR(totalPerInvoice)}</td>
                      <td className="px-2 py-1 text-end">
                        <button
                          type="button"
                          onClick={() => removeTarget(idx)}
                          disabled={targets.length <= 2}
                          className="btn btn-ghost btn-icon-sm text-muted hover:text-danger disabled:opacity-20"
                          title="Remove customer"
                          data-testid={`batch-remove-${idx}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="panel p-2.5 text-2xs text-muted leading-relaxed">
            <b>How independent invoicing works:</b> Each customer above is processed as an individual, atomic transaction.
            Separate invoices with unique sequential numbers will be issued. Each customer's khata balance and loyalty points
            are updated separately, ensuring full accounting integrity and compliance.
          </div>
        </div>
      )}
    </ActionGuardModal>
  )
}
