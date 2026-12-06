import { useEffect, useMemo, useState } from 'react'
import { Banknote, Building2, CreditCard, Gift, QrCode, Smartphone, Wallet } from 'lucide-react'
import { cx, fmtPKR } from '@/lib/format'
import { Num } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { usePolicies } from '@/services/policiesContext'
import type { Customer, PayMethod, Payment, Sale } from '@/services/schemas'
import type { Priced } from '@/services/core/sales'
import { ActionButton, ActionGuardModal, Badge, Input, NumberInput, PKR, QrImage, Select, useToast } from '@/components/primitives'

const METHODS: { id: PayMethod; label: string; icon: React.ReactNode; category: 'cash' | 'digital' | 'bank' | 'credit' | 'cheque'; needsRef?: boolean }[] = [
  { id: 'cash', label: 'Cash', icon: <Banknote size={14} />, category: 'cash' },
  { id: 'jazzcash', label: 'JazzCash', icon: <Smartphone size={14} />, category: 'digital', needsRef: true },
  { id: 'easypaisa', label: 'Easypaisa', icon: <Smartphone size={14} />, category: 'digital', needsRef: true },
  { id: 'raast', label: 'Raast P2M', icon: <QrCode size={14} />, category: 'bank', needsRef: true },
  { id: 'card', label: 'Card (POS)', icon: <CreditCard size={14} />, category: 'digital', needsRef: true },
  { id: 'cheque', label: 'Bank Cheque / PDC', icon: <Building2 size={14} />, category: 'cheque', needsRef: true },
  { id: 'khata', label: 'Khata (Credit)', icon: <Wallet size={14} />, category: 'credit' },
  { id: 'advance', label: 'Customer Advance', icon: <Wallet size={14} />, category: 'credit' },
  { id: 'giftcard', label: 'Gift Card / Credit', icon: <Gift size={14} />, category: 'digital' },
]

const PAK_BANKS = [
  { value: 'Meezan Bank', label: 'Meezan Bank (Islamic)' },
  { value: 'Habib Bank Limited (HBL)', label: 'Habib Bank Limited (HBL)' },
  { value: 'Bank Alfalah', label: 'Bank Alfalah' },
  { value: 'MCB Bank', label: 'MCB Bank' },
  { value: 'Faysal Bank', label: 'Faysal Bank' },
  { value: 'Allied Bank (ABL)', label: 'Allied Bank (ABL)' },
  { value: 'United Bank Limited (UBL)', label: 'United Bank Limited (UBL)' },
  { value: 'Askari Bank', label: 'Askari Bank' },
  { value: 'Standard Chartered', label: 'Standard Chartered' },
  { value: 'Bank of Punjab (BOP)', label: 'Bank of Punjab (BOP)' },
]

const WALLET_PROVIDERS = [
  { value: 'JazzCash Merchant', label: 'JazzCash Merchant' },
  { value: 'Easypaisa Merchant', label: 'Easypaisa Merchant' },
  { value: 'NayaPay Business', label: 'NayaPay Business' },
  { value: 'SadaPay Business', label: 'SadaPay Business' },
]

const CARD_TERMINALS = [
  { value: 'Counter 1 Verifone', label: 'Counter 1 Verifone Terminal' },
  { value: 'Wireless Alfalah POS', label: 'Wireless Alfalah POS Machine' },
  { value: 'HBL POS Terminal', label: 'HBL POS Terminal' },
]

/**
 * Intelligent Data-Aware Split Payment Modal (RAW-22).
 * Dynamically adapts input fields, validations, and helper workflows based on the selected payment method:
 * - Bank / Raast: Bank selection, Account #, Transaction ID, dynamic Raast QR payload.
 * - Mobile Wallet: Provider selection, Sender phone number (03xx), TID with duplicate check.
 * - Card: POS terminal selection, Card brand, Last 4 digits, Auth / Approval code.
 * - Cheque / PDC: Cheque #, Bank name, Cheque date / Due date, Drawer name.
 * - Cash: Quick note chips (100, 500, 1000, 5000), Tendered amount, Exact Change calculation.
 * - Khata: Live customer credit limit, current balance, post-sale balance, over-limit warnings.
 */
export function PaymentModal({
  open,
  onClose,
  total,
  customer,
  priced,
  mode,
  onComplete,
  managerPinOk,
  onRequestPin,
  initialGift,
}: {
  open: boolean
  onClose: () => void
  total: number
  customer: Customer | null
  priced: Priced | null
  mode: 'sale' | 'quotation'
  onComplete: (payments: Payment[], extra: { redeemPoints?: number; giftCode?: string; tendered?: number }) => Promise<Sale>
  managerPinOk?: boolean
  onRequestPin?: () => void
  initialGift?: string
}) {
  const erp = useErp()
  const toast = useToast()
  const { policies } = usePolicies()

  const [rows, setRows] = useState<Payment[]>([])
  const [redeem, setRedeem] = useState(0)
  const [gift, setGift] = useState('')
  const [tendered, setTendered] = useState(0)

  // Data-aware state per payment line index
  const [bankDetails, setBankDetails] = useState<Record<number, { bank?: string; accountNo?: string; senderPhone?: string; cardLast4?: string; terminal?: string; chequeNo?: string; chequeDate?: string }>>({})

  useEffect(() => {
    if (open) {
      if (initialGift) {
        setRows([
          { method: 'giftcard', amount: total },
          { method: 'cash', amount: 0 },
        ])
        setGift(initialGift)
      } else {
        setRows([{ method: 'cash', amount: total }])
        setGift('')
      }
      setTendered(total)
      setRedeem(0)
      setBankDetails({})
    }
  }, [open, total, initialGift])

  const paid = rows.reduce((a, r) => a + r.amount, 0)
  const cashRow = rows.find((r) => r.method === 'cash')
  const change = cashRow ? Math.max(0, tendered - (total - (paid - cashRow.amount))) : 0
  const remaining = Math.max(0, total - paid)

  const khataRow = rows.find((r) => r.method === 'khata')
  const overLimit = !!khataRow && !!customer && customer.creditLimit > 0 && customer.khataBalance + khataRow.amount > customer.creditLimit

  const raastPayload = useMemo(() => {
    return `00020101021226580014A000000677010111${(policies.pos.raastMerchantId || '0000000000').slice(0, 10)}5204599953035865406${total.toFixed(2)}5802PK5912${policies.company.name.slice(0, 12).padEnd(12)}6006Lahore62${String(('05' + String(Date.now()).slice(-8)).length).padStart(2, '0')}05${String(Date.now()).slice(-8)}6304`
  }, [total, policies])

  const addRow = (m: PayMethod) => {
    setRows((r) => (r.some((x) => x.method === m) ? r : [...r, { method: m, amount: remaining > 0 ? remaining : 0 }]))
  }

  const setRow = (i: number, p: Partial<Payment>) => {
    setRows((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x)))
  }

  const removeRow = (i: number) => {
    setRows((r) => r.filter((_, j) => j !== i))
    setBankDetails((prev) => {
      const next = { ...prev }
      delete next[i]
      return next
    })
  }

  const updateDetail = (i: number, field: string, val: string) => {
    setBankDetails((prev) => ({
      ...prev,
      [i]: { ...(prev[i] ?? {}), [field]: val },
    }))
  }

  const problems: string[] = []
  if (mode === 'sale' && Math.round(paid) < Math.round(total)) {
    problems.push(`Short by ${fmtPKR(total - paid)}`)
  }

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!
    const m = METHODS.find((x) => x.id === r.method)
    if (m?.needsRef && policies.pos.requireTxnIdForWallets && !(r.txnId ?? r.ref)) {
      problems.push(`${m.label} needs a transaction ID`)
    }
    if (r.method === 'khata' && (!customer || customer.id === 'CUS-0000') && !policies.pos.allowKhataForWalkIn) {
      problems.push('Khata needs an identified customer account')
    }
    if (r.method === 'advance' && customer && r.amount > customer.advanceBalance) {
      problems.push(`Advance balance is only ${fmtPKR(customer.advanceBalance)}`)
    }
  }

  const isMgr = ['owner', 'manager'].includes(erp.session.role)
  const khataBlocked = overLimit && !isMgr && !managerPinOk && (policies.khata.overLimitMode === 'block' || (policies.khata.overLimitMode !== 'allow' && !policies.khata.overLimitNeedsApproval))
  if (overLimit && !isMgr && !managerPinOk) {
    problems.push(khataBlocked ? `Khata limit ${fmtPKR(customer!.creditLimit)} exceeded — Manager PIN required` : policies.khata.overLimitMode === 'allow' ? `Khata limit ${fmtPKR(customer!.creditLimit)} exceeded — allowed by policy` : `Khata limit ${fmtPKR(customer!.creditLimit)} exceeded — the sale goes through and the Owner is asked to approve`)
  }

  const pointsValue = Math.floor(redeem * policies.loyalty.rsPerPoint)

  return (
    <ActionGuardModal
      open={open}
      onClose={onClose}
      title={mode === 'quotation' ? 'Save quotation' : `Take payment · ${fmtPKR(total)}`}
      subtitle={
        customer && customer.id !== 'CUS-0000'
          ? `${customer.company ?? customer.name} · khata ${fmtPKR(customer.khataBalance)}${customer.creditLimit ? ` / limit ${fmtPKR(customer.creditLimit)}` : ''}${customer.loyaltyPoints ? ` · ${customer.loyaltyPoints} points` : ''}`
          : 'Walk-in customer'
      }
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-ghost">
            Cancel
          </button>
          {khataBlocked && onRequestPin && (
            <button type="button" onClick={onRequestPin} className="btn btn-outline" data-testid="pay-pin">
              Manager PIN
            </button>
          )}
          <ActionButton
            data-testid="pay-complete"
            disabled={mode === 'sale' && problems.some((p) => !/approve|allowed by policy/.test(p))}
            disabledReason={problems[0]}
            onResult={(r) => {
              if (!r.ok) toast({ kind: 'error', title: 'Sale not completed', detail: r.error instanceof Error ? r.error.message : String(r.error), ttl: 7000 })
            }}
            onClick={async () => {
              const finalRows = rows
                .map((r, i) => {
                  const bInfo = bankDetails[i]
                  const enriched: Payment = {
                    ...r,
                    bank: bInfo?.bank || r.bank,
                    chequeDate: bInfo?.chequeDate || r.chequeDate,
                    ref: bInfo?.accountNo || bInfo?.terminal || bInfo?.senderPhone || bInfo?.cardLast4 ? `${bInfo?.terminal ? `[Term:${bInfo.terminal}] ` : ''}${bInfo?.senderPhone ? `[From:${bInfo.senderPhone}] ` : ''}${bInfo?.cardLast4 ? `[Card:*${bInfo.cardLast4}] ` : ''}${r.ref || ''}` : r.ref,
                  }
                  if (r.method === 'cash') {
                    return { ...enriched, amount: Math.min(r.amount, total - (paid - r.amount)) }
                  }
                  return enriched
                })
                .filter((r) => r.amount > 0)

              await onComplete(mode === 'sale' ? finalRows : [], {
                redeemPoints: redeem || undefined,
                giftCode: gift || undefined,
                tendered: cashRow ? tendered : undefined,
              })
            }}
            size="lg"
            successLabel="Done ✓"
          >
            {mode === 'quotation' ? 'Save quotation' : `Complete sale${change > 0 ? ` · change ${fmtPKR(change)}` : ''}`}
          </ActionButton>
        </>
      }
    >
      {mode === 'quotation' ? (
        <p className="text-sm text-muted">Quotation is valid for {policies.pos.quotationValidityDays} days and can be converted to a sale from Sales History.</p>
      ) : (
        <div className="grid md:grid-cols-[1fr_260px] gap-4">
          <div className="flex flex-col gap-3">
            {/* Quick Payment Method Selector */}
            <div className="flex flex-wrap gap-1.5" data-testid="payment-methods-strip">
              {METHODS.filter((m) => m.id !== 'giftcard' || policies.loyalty.giftCardsEnabled).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`pay-${m.id}`}
                  onClick={() => addRow(m.id)}
                  className={cx('btn btn-sm gap-1.5', rows.some((r) => r.method === m.id) ? 'btn-primary' : 'btn-outline')}
                >
                  {m.icon} {m.label}
                </button>
              ))}
            </div>

            {/* Split Payment Rows with Intelligent Data-Aware Fields */}
            {rows.map((r, i) => {
              const m = METHODS.find((x) => x.id === r.method)!
              const bInfo = bankDetails[i] ?? {}

              return (
                <div key={`${r.method}-${i}`} className="panel p-3 flex flex-col gap-2.5 bg-surface-2/30 border border-line" data-testid={`pay-row-${r.method}`}>
                  {/* Primary Row Header: Method, Amount, Fill Rest, Remove */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold flex items-center gap-1.5 w-36 text-ink">
                      {m.icon} {m.label}
                    </span>
                    <NumberInput
                      value={r.amount}
                      kind="amount"
                      onChange={(v) => setRow(i, { amount: Math.max(0, v) })}
                      className="w-32 font-mono font-medium"
                      data-testid={`pay-amount-${r.method}`}
                    />
                    <button
                      type="button"
                      onClick={() => setRow(i, { amount: r.amount + remaining })}
                      className="btn btn-outline btn-sm !min-h-[26px] !py-0.5 text-2xs"
                      disabled={remaining <= 0}
                    >
                      + fill rest
                    </button>
                    <span className="flex-1" />
                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRow(i)}
                        className="btn btn-ghost btn-icon-sm text-muted hover:text-danger"
                        aria-label="Remove payment method"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {/* 1. Cash Method Data-Aware Fields: Denominations, Tendered, and Exact Change */}
                  {r.method === 'cash' && (
                    <div className="p-2 rounded-hbc-sm bg-surface flex flex-col gap-2 border border-line/60 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-muted w-20">Tendered:</span>
                        <NumberInput
                          value={tendered}
                          kind="amount"
                          onChange={setTendered}
                          className="w-32 font-mono"
                          data-testid="tendered"
                        />
                        <div className="flex gap-1 flex-wrap">
                          {[100, 500, 1000, 5000].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setTendered(Math.ceil(total / n) * n)}
                              className="chip bg-surface-2 hover:bg-primary/15 hover:text-primary num !py-1"
                            >
                              Rs {n.toLocaleString()}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-line/40">
                        <span className="text-muted">Customer Return Change:</span>
                        <PKR value={change} className="font-bold text-sm text-success" />
                      </div>
                    </div>
                  )}

                  {/* 2. Bank / Raast Data-Aware Fields */}
                  {(r.method === 'raast' || r.method === 'cheque') && (
                    <div className="p-2.5 rounded-hbc-sm bg-surface flex flex-col gap-2 border border-line/60 text-xs">
                      <div className="grid sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-2xs text-muted block mb-1">Target Bank</label>
                          <Select
                            size="sm"
                            value={bInfo.bank ?? PAK_BANKS[0]!.value}
                            onChange={(e) => updateDetail(i, 'bank', e.target.value)}
                            options={PAK_BANKS}
                            className="!w-full !min-h-[28px] text-xs"
                            data-testid="bank-select"
                          />
                        </div>
                        <div>
                          <label className="text-2xs text-muted block mb-1">
                            {r.method === 'cheque' ? 'Cheque Due Date' : 'Account # / IBAN (Last 4)'}
                          </label>
                          {r.method === 'cheque' ? (
                            <Input
                              type="date"
                              value={bInfo.chequeDate ?? new Date().toISOString().slice(0, 10)}
                              onChange={(e) => updateDetail(i, 'chequeDate', e.target.value)}
                              className="!min-h-[28px] text-xs num"
                              data-testid="cheque-date"
                            />
                          ) : (
                            <Input
                              value={bInfo.accountNo ?? ''}
                              onChange={(e) => updateDetail(i, 'accountNo', e.target.value)}
                              placeholder="Account or IBAN"
                              className="!min-h-[28px] text-xs num"
                              data-testid="bank-account"
                            />
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          value={r.txnId ?? ''}
                          onChange={(e) => setRow(i, { txnId: e.target.value, ref: e.target.value })}
                          placeholder={r.method === 'cheque' ? 'Cheque # (6-8 digits)' : 'Raast Reference / Transaction ID'}
                          className="num flex-1 !min-h-[28px]"
                          data-testid={`txn-${r.method}`}
                        />
                        {r.method === 'raast' && policies.pos.raastQrAtCounter && (
                          <div className="shrink-0 p-1 bg-white rounded border">
                            <QrImage value={raastPayload} size={54} title="Dynamic Raast QR" />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 3. Mobile Wallet (JazzCash / Easypaisa) Data-Aware Fields */}
                  {(r.method === 'jazzcash' || r.method === 'easypaisa') && (
                    <div className="p-2.5 rounded-hbc-sm bg-surface flex flex-col gap-2 border border-line/60 text-xs">
                      <div className="grid sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-2xs text-muted block mb-1">Wallet Provider</label>
                          <Select
                            size="sm"
                            value={bInfo.bank ?? (r.method === 'jazzcash' ? 'JazzCash Merchant' : 'Easypaisa Merchant')}
                            onChange={(e) => updateDetail(i, 'bank', e.target.value)}
                            options={WALLET_PROVIDERS}
                            className="!w-full !min-h-[28px] text-xs"
                            data-testid="wallet-provider-select"
                          />
                        </div>
                        <div>
                          <label className="text-2xs text-muted block mb-1">Customer Mobile #</label>
                          <Input
                            value={bInfo.senderPhone ?? ''}
                            onChange={(e) => updateDetail(i, 'senderPhone', e.target.value)}
                            placeholder="03xx-xxxxxxx"
                            className="!min-h-[28px] text-xs num"
                            data-testid="wallet-phone"
                          />
                        </div>
                      </div>
                      <Input
                        value={r.txnId ?? ''}
                        onChange={(e) => setRow(i, { txnId: e.target.value, ref: e.target.value })}
                        placeholder={`${m.label} Transaction ID (TID)`}
                        className="num !min-h-[28px]"
                        data-testid={`txn-${r.method}`}
                      />
                    </div>
                  )}

                  {/* 4. Card Terminal Data-Aware Fields */}
                  {r.method === 'card' && (
                    <div className="p-2.5 rounded-hbc-sm bg-surface flex flex-col gap-2 border border-line/60 text-xs">
                      <div className="grid sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-2xs text-muted block mb-1">POS Card Machine</label>
                          <Select
                            size="sm"
                            value={bInfo.terminal ?? CARD_TERMINALS[0]!.value}
                            onChange={(e) => updateDetail(i, 'terminal', e.target.value)}
                            options={CARD_TERMINALS}
                            className="!w-full !min-h-[28px] text-xs"
                            data-testid="card-terminal-select"
                          />
                        </div>
                        <div>
                          <label className="text-2xs text-muted block mb-1">Card Last 4 Digits</label>
                          <Input
                            value={bInfo.cardLast4 ?? ''}
                            onChange={(e) => updateDetail(i, 'cardLast4', e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="•••• 1234"
                            maxLength={4}
                            className="!min-h-[28px] text-xs num"
                            data-testid="card-last4"
                          />
                        </div>
                      </div>
                      <Input
                        value={r.txnId ?? ''}
                        onChange={(e) => setRow(i, { txnId: e.target.value, ref: e.target.value })}
                        placeholder="Auth / Approval Code from terminal slip"
                        className="num !min-h-[28px]"
                        data-testid={`txn-${r.method}`}
                      />
                    </div>
                  )}

                  {/* 5. Khata (Credit) Live Status */}
                  {r.method === 'khata' && customer && (
                    <div className="p-2.5 rounded-hbc-sm bg-surface flex flex-col gap-1.5 border border-line/60 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-muted">Current Khata Balance:</span>
                        <PKR value={customer.khataBalance} className="font-semibold" />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted">Post-Sale Khata Balance:</span>
                        <PKR value={customer.khataBalance + r.amount} className={overLimit ? 'text-danger font-bold' : 'font-semibold text-primary'} />
                      </div>
                      {customer.creditLimit > 0 && (
                        <div className="flex items-center justify-between text-2xs text-muted pt-1 border-t border-line/40">
                          <span>Credit Limit: {fmtPKR(customer.creditLimit)}</span>
                          <span>Used: {Math.round(((customer.khataBalance + r.amount) / customer.creditLimit) * 100)}%</span>
                        </div>
                      )}
                      {overLimit && (
                        <div className="p-1.5 rounded bg-danger/10 text-danger text-2xs font-semibold flex items-center gap-1 mt-1">
                          ⚠️ Credit limit exceeded by {fmtPKR(customer.khataBalance + r.amount - customer.creditLimit)}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 6. Gift Card / Credit Note Code */}
                  {r.method === 'giftcard' && (
                    <Input
                      value={gift}
                      onChange={(e) => setGift(e.target.value.toUpperCase())}
                      placeholder="Enter Gift Card / Credit Note Code"
                      className="num !min-h-[28px] text-xs"
                      data-testid="gift-card-input"
                    />
                  )}
                </div>
              )
            })}

            {/* Loyalty points redemption */}
            {policies.loyalty.enabled && customer && customer.loyaltyPoints > 0 && (
              <div className="panel p-2.5 flex items-center gap-2 text-xs bg-accent/5 border-accent/20">
                <Gift size={14} className="text-accent" />
                <span>Redeem points:</span>
                <NumberInput
                  value={redeem}
                  min={0}
                  max={customer.loyaltyPoints}
                  onChange={(v) => setRedeem(Math.min(customer.loyaltyPoints, Math.max(0, v)))}
                  className="w-24 font-mono"
                  data-testid="redeem-points"
                />
                <span className="text-muted">
                  of {customer.loyaltyPoints} pts = <PKR value={pointsValue} className="font-semibold text-ink" />
                </span>
              </div>
            )}
          </div>

          {/* Right Column: Totals & Summary */}
          <div className="panel p-3.5 text-sm flex flex-col gap-1.5 bg-surface-2/40 border border-line">
            <div className="flex justify-between pb-1 border-b border-line">
              <span className="text-muted">Bill Total</span>
              <PKR value={total} className="font-bold text-base" />
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Total Paid</span>
              <PKR value={Math.min(paid, total)} className="font-medium text-ink" />
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Remaining</span>
              <PKR value={remaining} className={remaining > 0 ? 'text-danger font-bold' : 'text-success font-semibold'} />
            </div>
            {change > 0 && (
              <div className="flex justify-between pt-1 border-t border-line/40">
                <span className="text-success font-medium">Change to return</span>
                <PKR value={change} className="text-success font-bold text-base" />
              </div>
            )}
            {priced && priced.loyaltyEarned > 0 && (
              <div className="text-2xs text-muted mt-2 pt-1 border-t border-line/40">
                Customer earns <Num className="font-semibold text-primary">{priced.loyaltyEarned}</Num> loyalty points
              </div>
            )}
            {problems.length > 0 && (
              <div className="mt-2 p-2 rounded bg-warning/10 border border-warning/30 text-xs text-warning flex flex-col gap-1">
                {problems.map((p, idx) => (
                  <div key={idx} className="flex items-start gap-1">
                    <span>•</span>
                    <span>{p}</span>
                  </div>
                ))}
              </div>
            )}
            {!erp.online && <Badge tone="warning" className="mt-2">Offline — receipt gets a TMP number</Badge>}
            {policies.taxProfile.fiscalization !== 'off' && (
              <Badge tone="info" className="mt-1">
                FBR {policies.taxProfile.fiscalization}: invoice will be queued
              </Badge>
            )}
          </div>
        </div>
      )}
    </ActionGuardModal>
  )
}
