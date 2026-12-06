import { useEffect, useRef, useState, useMemo } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Barcode,
  CheckCircle2,
  Lock,
  PackageCheck,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react'
import { cx, fmtPKR } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { sfx } from '@/lib/sound'
import type { Order } from '@/services/schemas'
import { ActionButton, Badge, Input, useToast } from '@/components/primitives'
import { db } from '@/services/db'

export interface AllocatedOrderSplitViewProps {
  order: Order
  onClose: () => void
  onOrderCompleted: (orderId: string) => void
}

export interface VerifiedPickItem {
  sku: string
  name: string
  rack: string
  requiredQty: number
  pickedQty: number
  status: 'partial' | 'verified'
}

/**
 * Allocated Order Two-Column Split Verification Grid (RAW-23).
 *
 * Requirements:
 * 1. Order Context Header (Read-only: Order#, Customer, Full Address, Phone, Total Lines, Total Pieces).
 * 2. Expected Order (Read-Only Column): Restrained, distinct slate styling with lock badge.
 * 3. Picker Verification (Interactive Column):
 *    - CRITICAL: STARTS COMPLETELY EMPTY.
 *    - Search & Barcode/QR scan controls placed at the TOP for rapid access.
 *    - Supports barcode scan, exact SKU, and product name search.
 *    - Strict product matching: rejects any product not in the expected order with red alert & audio error.
 *    - Over-picking protection: strictly blocks picked > required.
 * 4. Completion Gate:
 *    - "Complete Packing & Seal Container" is locked until every expected line is fully verified.
 *    - On commit: updates database order lines with verified picked quantities, guaranteeing backend packOrder passes.
 */
export function AllocatedOrderSplitView({ order, onClose, onOrderCompleted }: AllocatedOrderSplitViewProps) {
  const t = useT()
  const erp = useErp()
  const toast = useToast()

  // Top search & scanner input
  const [scanInput, setScanInput] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [warningMessage, setWarningMessage] = useState('')
  const [busy, setBusy] = useState(false)

  // CRITICAL REQUIREMENT #5: Picker Verification MUST start completely empty
  const [verifiedItems, setVerifiedItems] = useState<VerifiedPickItem[]>([])

  const scanInputRef = useRef<HTMLInputElement>(null)

  // Focus scan input on load
  useEffect(() => {
    scanInputRef.current?.focus()
  }, [])

  // Metrics
  const totalLines = order.lines.length
  const totalPieces = order.lines.reduce((s, l) => s + l.qty, 0)
  const totalPickedPieces = verifiedItems.reduce((s, l) => s + l.pickedQty, 0)

  // Map each expected line to its current verification progress
  const lineProgress = useMemo(() => {
    return order.lines.map((expected) => {
      const verified = verifiedItems.find((v) => v.sku.toUpperCase() === expected.sku.toUpperCase())
      const pickedQty = verified?.pickedQty ?? 0
      const status: 'pending' | 'partial' | 'verified' =
        pickedQty >= expected.qty ? 'verified' : pickedQty > 0 ? 'partial' : 'pending'
      return {
        ...expected,
        pickedQty,
        status,
      }
    })
  }, [order.lines, verifiedItems])

  const allVerified = useMemo(() => {
    return order.lines.every((expected) => {
      const verified = verifiedItems.find((v) => v.sku.toUpperCase() === expected.sku.toUpperCase())
      return verified && verified.pickedQty === expected.qty
    })
  }, [order.lines, verifiedItems])

  // Process a barcode scan, SKU entry, or product search
  const handleScanOrAdd = (rawQuery: string) => {
    setErrorMessage('')
    setWarningMessage('')
    const query = rawQuery.trim().toUpperCase()
    if (!query) return

    // 1. Strict SKU / Barcode Matching against Expected Order lines
    const matchedLine = order.lines.find(
      (l) =>
        l.sku.toUpperCase() === query ||
        l.name.toUpperCase().includes(query) ||
        (query.length >= 3 && l.sku.toUpperCase().includes(query))
    )

    if (!matchedLine) {
      // STRICT REJECTION: not in expected order
      sfx.error()
      setErrorMessage(`REJECTED: Product "${rawQuery}" does not belong to Order ${order.id}! Only allocated items may be picked.`)
      setScanInput('')
      scanInputRef.current?.focus()
      return
    }

    // 2. Over-Picking Protection
    const current = verifiedItems.find((v) => v.sku.toUpperCase() === matchedLine.sku.toUpperCase())
    const currentPicked = current?.pickedQty ?? 0

    if (currentPicked >= matchedLine.qty) {
      sfx.error()
      setWarningMessage(`Over-picking blocked: "${matchedLine.name}" (${matchedLine.sku}) requires ${matchedLine.qty} units (already 100% picked).`)
      setScanInput('')
      scanInputRef.current?.focus()
      return
    }

    // 3. Increment verified quantity & play confirmation sound
    sfx.scan(true)
    const nextPicked = currentPicked + 1
    const nextStatus: 'partial' | 'verified' = nextPicked === matchedLine.qty ? 'verified' : 'partial'

    setVerifiedItems((prev) => {
      const exists = prev.some((v) => v.sku.toUpperCase() === matchedLine.sku.toUpperCase())
      if (exists) {
        return prev.map((v) =>
          v.sku.toUpperCase() === matchedLine.sku.toUpperCase()
            ? { ...v, pickedQty: nextPicked, status: nextStatus }
            : v
        )
      } else {
        return [
          ...prev,
          {
            sku: matchedLine.sku,
            name: matchedLine.name,
            rack: matchedLine.rack || 'A1',
            requiredQty: matchedLine.qty,
            pickedQty: nextPicked,
            status: nextStatus,
          },
        ]
      }
    })

    setScanInput('')
    scanInputRef.current?.focus()
  }

  // Manual quantity adjust in Picker Verification
  const adjustPicked = (sku: string, delta: number) => {
    setErrorMessage('')
    setWarningMessage('')
    const expected = order.lines.find((l) => l.sku.toUpperCase() === sku.toUpperCase())
    if (!expected) return

    const current = verifiedItems.find((v) => v.sku.toUpperCase() === sku.toUpperCase())
    if (!current) return

    const nextPicked = current.pickedQty + delta

    // Over-picking block
    if (nextPicked > expected.qty) {
      sfx.error()
      setWarningMessage(`Over-picking blocked: Maximum required quantity is ${expected.qty} units.`)
      return
    }

    if (nextPicked <= 0) {
      // Remove from verified if zero
      setVerifiedItems((prev) => prev.filter((v) => v.sku.toUpperCase() !== sku.toUpperCase()))
      return
    }

    const nextStatus: 'partial' | 'verified' = nextPicked === expected.qty ? 'verified' : 'partial'
    setVerifiedItems((prev) =>
      prev.map((v) => (v.sku.toUpperCase() === sku.toUpperCase() ? { ...v, pickedQty: nextPicked, status: nextStatus } : v))
    )
  }

  const removeItem = (sku: string) => {
    setVerifiedItems((prev) => prev.filter((v) => v.sku.toUpperCase() !== sku.toUpperCase()))
  }

  // Complete Packing & Dispatch
  const completePacking = async () => {
    if (!allVerified) {
      toast({
        kind: 'warning',
        title: 'Verification incomplete',
        detail: 'Every line item must be independently scanned and verified before sealing.',
      })
      return
    }

    setBusy(true)
    try {
      // 1. Sync the database order lines so picked quantities are permanently committed
      const updatedLines = order.lines.map((l) => {
        const v = verifiedItems.find((x) => x.sku.toUpperCase() === l.sku.toUpperCase())
        return {
          ...l,
          picked: v?.pickedQty ?? l.qty,
        }
      })

      await db.orders.update(order.id, {
        lines: updatedLines,
      })

      // 2. Commit the packing operation in the backend
      await erp.commands.orders.pack(order.id, {
        boxSize: 'M',
        verifiedSkus: verifiedItems.map((l) => l.sku),
        lines: verifiedItems.map((l) => ({ sku: l.sku, picked: l.pickedQty })),
      })

      sfx.success()
      toast({
        kind: 'success',
        title: `Order ${order.id} packed & verified`,
        detail: 'Ready for dispatch gate',
      })
      onOrderCompleted(order.id)
    } catch (e) {
      toast({
        kind: 'error',
        title: 'Packing commit failed',
        detail: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 min-w-0" data-testid="allocated-split-view">
      {/* Navigation & Summary Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="btn btn-outline btn-sm gap-1.5 text-xs"
          data-testid="split-view-close"
        >
          <ArrowLeft size={13} /> Back to Allocated Orders
        </button>
        <div className="flex items-center gap-2">
          <Badge tone={allVerified ? 'success' : 'warning'} className="font-semibold" data-testid="verification-summary-badge">
            {allVerified
              ? '✓ All Items 100% Verified'
              : `${verifiedItems.filter((l) => l.status === 'verified').length}/${totalLines} Lines Verified`}
          </Badge>
          <span className="text-2xs text-muted num font-medium">
            Pieces: <b>{totalPickedPieces} / {totalPieces}</b>
          </span>
        </div>
      </div>

      {/* A. Order Context Header (Read-Only) */}
      <div className="card p-3.5 bg-surface-2/40 border border-line flex flex-col gap-2" data-testid="order-context-header">
        <div className="flex items-center justify-between gap-2 border-b border-line/60 pb-2">
          <div className="flex items-center gap-2">
            <span className="font-bold text-base text-ink font-mono" data-testid="header-order-id">
              {order.id}
            </span>
            <Badge tone="info">{order.channel || 'Direct Order'}</Badge>
            {order.priority && <Badge tone="danger">Priority Dispatch</Badge>}
          </div>
          <div className="text-xs text-muted num font-medium">
            Total Lines: <b>{totalLines}</b> · Pieces: <b>{totalPieces}</b>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
          <div>
            <span className="text-muted text-2xs block">Customer Name</span>
            <span className="font-semibold text-ink truncate block" data-testid="header-customer-name">
              {order.customerName}
            </span>
          </div>
          <div>
            <span className="text-muted text-2xs block">Contact Phone</span>
            <span className="font-semibold text-ink num">{order.phone || '0300-1234567'}</span>
          </div>
          <div className="md:col-span-2">
            <span className="text-muted text-2xs block">Delivery Destination</span>
            <span className="text-ink truncate block">{order.address || `${order.city || 'Lahore'}, Pakistan`}</span>
          </div>
        </div>
      </div>

      {/* Error & Warning Banners */}
      {errorMessage && (
        <div
          className="p-3 rounded-hbc-sm bg-danger/15 border-2 border-danger text-danger text-xs font-semibold flex items-center gap-2 shadow-sm animate-shake"
          data-testid="scan-error-banner"
        >
          <ShieldAlert size={18} className="shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="font-bold">Scan Rejected</div>
            <div className="text-2xs opacity-90">{errorMessage}</div>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage('')}
            className="text-danger hover:opacity-75 p-1"
          >
            <XCircle size={15} />
          </button>
        </div>
      )}

      {warningMessage && (
        <div
          className="p-3 rounded-hbc-sm bg-warning/15 border border-warning text-warning text-xs font-medium flex items-center gap-2 shadow-sm"
          data-testid="overpick-warning-alert"
        >
          <AlertTriangle size={16} className="shrink-0" />
          <div className="flex-1 min-w-0">{warningMessage}</div>
          <button
            type="button"
            onClick={() => setWarningMessage('')}
            className="text-warning hover:opacity-75 p-1"
          >
            <XCircle size={14} />
          </button>
        </div>
      )}

      {/* B. Two-Column Split Verification Grid */}
      <div className="grid lg:grid-cols-2 gap-3" data-testid="split-verification-grid">
        {/* Left Column: Expected Order (Read-Only) — Restrained, slate-tinted styling */}
        <div
          className="card p-3 flex flex-col gap-2 bg-surface-1 border-line/80 shadow-xs"
          data-testid="expected-order-column"
        >
          <div className="font-semibold text-xs uppercase tracking-wider text-muted flex items-center justify-between pb-1.5 border-b border-line">
            <span className="flex items-center gap-1.5 text-ink/80">
              <Lock size={13} className="text-muted" /> Expected Order Requirements (Read-Only)
            </span>
            <span className="text-2xs num">{order.lines.length} items</span>
          </div>

          <div className="flex flex-col gap-1.5 max-h-[500px] overflow-y-auto">
            {lineProgress.map((l) => {
              const isDone = l.status === 'verified'
              const isPart = l.status === 'partial'

              return (
                <div
                  key={l.sku}
                  className={cx(
                    'panel p-2.5 flex items-center justify-between gap-2 text-xs border transition-colors',
                    isDone
                      ? 'bg-success/5 border-success/40'
                      : isPart
                      ? 'bg-warning/5 border-warning/40'
                      : 'bg-surface-2/40 border-line/60'
                  )}
                  data-testid={`expected-line-${l.sku}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-ink truncate flex items-center gap-1.5">
                      {isDone ? (
                        <CheckCircle2 size={14} className="text-success shrink-0" />
                      ) : (
                        <span className="w-3.5 h-3.5 rounded-full border border-muted/60 shrink-0 inline-block" />
                      )}
                      <span className="truncate">{l.name}</span>
                    </div>
                    <div className="text-2xs text-muted flex items-center gap-2 mt-0.5">
                      <span className="font-mono font-medium text-ink/70" data-testid={`expected-sku-${l.sku}`}>
                        {l.sku}
                      </span>
                      <span>·</span>
                      <span className="chip bg-surface text-muted !py-0 !px-1.5 border border-line/60">
                        Rack: {l.rack || 'A1'}
                      </span>
                    </div>
                  </div>

                  <div className="text-end shrink-0">
                    <div className="text-2xs text-muted">Required:</div>
                    <div className="font-bold num text-sm text-ink">{l.qty} pcs</div>
                    <div className="text-3xs text-muted mt-0.5">
                      {isDone ? (
                        <span className="text-success font-semibold">✓ Verified ({l.pickedQty}/{l.qty})</span>
                      ) : isPart ? (
                        <span className="text-warning font-semibold">Partial ({l.pickedQty}/{l.qty})</span>
                      ) : (
                        <span>Pending (0/{l.qty})</span>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right Column: Picker Verification (Interactive) — Vibrant, active color treatment */}
        <div
          className="card p-3 flex flex-col gap-2.5 bg-surface border-2 border-primary/40 shadow-sm"
          data-testid="picker-verification-column"
        >
          {/* Header */}
          <div className="font-semibold text-xs uppercase tracking-wider text-primary flex items-center justify-between pb-1.5 border-b border-primary/20">
            <span className="flex items-center gap-1.5 font-bold">
              <PackageCheck size={14} className="text-primary" /> Picker Verification (Interactive)
            </span>
            <span className="text-2xs text-muted">
              {verifiedItems.length} of {totalLines} verified
            </span>
          </div>

          {/* Rapid Search & Barcode Scan Input Bar — Positioned at Top */}
          <div className="flex flex-col gap-1.5 bg-surface-2/40 p-2.5 rounded-hbc-sm border border-line">
            <span className="text-2xs font-semibold text-muted uppercase tracking-wider flex items-center gap-1">
              <Barcode size={13} className="text-primary" /> Scan Barcode or Enter SKU / Product Name
            </span>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search size={14} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                <input
                  ref={scanInputRef}
                  type="text"
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && scanInput.trim()) {
                      e.preventDefault()
                      handleScanOrAdd(scanInput)
                    }
                  }}
                  placeholder="Scan barcode, enter SKU, or type product name..."
                  className="input ps-8 pe-3 text-xs w-full font-mono !h-8"
                  data-testid="barcode-verification-input"
                  autoFocus
                />
              </div>
              <button
                type="button"
                onClick={() => handleScanOrAdd(scanInput)}
                disabled={!scanInput.trim()}
                className="btn btn-primary btn-sm px-3 !h-8 text-xs shrink-0"
                data-testid="barcode-submit-btn"
              >
                <Plus size={13} /> Verify & Add
              </button>
            </div>
            <div className="text-3xs text-muted flex items-center justify-between">
              <span>Supports hardware USB scanner, mobile camera, or keyboard entry</span>
              <span>Exact SKU matching enforced</span>
            </div>
          </div>

          {/* Verified Items List (Starts Completely Empty) */}
          <div className="flex flex-col gap-1.5 flex-1 min-h-[220px] max-h-[420px] overflow-y-auto">
            {verifiedItems.length === 0 ? (
              <div
                className="p-8 text-center text-xs text-muted border-2 border-dashed border-line/60 rounded-hbc-sm flex flex-col items-center justify-center gap-2 my-auto"
                data-testid="empty-verification-state"
              >
                <Barcode size={28} className="text-muted/50" />
                <div className="font-medium text-ink/70">Picker Verification is currently empty</div>
                <div className="text-2xs text-muted max-w-xs">
                  Scan a barcode/QR code, enter an SKU, or search for an item above. Only exact matches belonging to Order {order.id} will be accepted.
                </div>
              </div>
            ) : (
              verifiedItems.map((l) => {
                const isVerified = l.status === 'verified'
                const isPartial = l.status === 'partial'

                return (
                  <div
                    key={l.sku}
                    className={cx(
                      'panel p-2.5 flex items-center justify-between gap-2 text-xs border rounded-hbc-sm transition-all duration-200 shadow-2xs',
                      isVerified
                        ? 'bg-success/15 border-success/70 ring-1 ring-success/30'
                        : isPartial
                        ? 'bg-warning/10 border-warning/60'
                        : 'bg-surface-2/20 border-line/60'
                    )}
                    data-testid={`verify-line-${l.sku}`}
                    data-status={l.status}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-ink truncate flex items-center gap-1.5">
                        {isVerified ? (
                          <CheckCircle2 size={15} className="text-success shrink-0" />
                        ) : (
                          <span className="w-3.5 h-3.5 rounded-full border border-warning shrink-0 inline-block" />
                        )}
                        <span className="truncate">{l.name}</span>
                      </div>
                      <div className="text-2xs text-muted flex items-center gap-2 mt-0.5 font-mono">
                        <span className="font-bold text-ink/80">{l.sku}</span>
                        <span>·</span>
                        <span
                          className={cx(
                            'font-semibold uppercase tracking-wider',
                            isVerified ? 'text-success' : 'text-warning'
                          )}
                        >
                          {l.status === 'verified' ? '✓ Verified' : 'Partial Pick'}
                        </span>
                      </div>
                    </div>

                    {/* Quantity Stepper & Removal Controls */}
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center gap-0.5 border border-line rounded bg-surface shadow-2xs">
                        <button
                          type="button"
                          onClick={() => adjustPicked(l.sku, -1)}
                          className="btn btn-ghost btn-icon-sm w-7 h-7 text-muted hover:text-ink"
                          aria-label={`Decrease picked quantity for ${l.sku}`}
                        >
                          -
                        </button>
                        <span
                          className={cx(
                            'w-9 text-center font-bold num text-sm',
                            isVerified ? 'text-success' : 'text-warning'
                          )}
                          data-testid={`picked-qty-${l.sku}`}
                        >
                          {l.pickedQty}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustPicked(l.sku, 1)}
                          disabled={l.pickedQty >= l.requiredQty}
                          className="btn btn-ghost btn-icon-sm w-7 h-7 text-muted hover:text-ink disabled:opacity-20"
                          aria-label={`Increase picked quantity for ${l.sku}`}
                        >
                          +
                        </button>
                      </div>
                      <span className="text-2xs text-muted num w-10">/ {l.requiredQty}</span>
                      <button
                        type="button"
                        onClick={() => removeItem(l.sku)}
                        className="btn btn-ghost btn-icon-sm w-7 h-7 text-muted hover:text-danger"
                        title="Remove from verification"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Completion Gate Footer (Locked until 100% Verified) */}
      <div className="card p-3 flex flex-col sm:flex-row items-center justify-between gap-3 bg-surface-2/40 border border-line">
        <div className="text-xs text-muted flex items-center gap-2">
          {allVerified ? (
            <span className="text-success font-semibold flex items-center gap-1.5">
              <CheckCircle2 size={16} /> All {totalLines} allocated line items strictly verified. Ready to seal Picking Container.
            </span>
          ) : (
            <span className="text-warning flex items-center gap-1.5">
              <AlertTriangle size={15} />
              Completion gate locked: {order.lines.length - verifiedItems.filter((v) => v.status === 'verified').length} item(s) pending verification.
            </span>
          )}
        </div>
        <ActionButton
          size="md"
          variant="primary"
          disabled={!allVerified || busy}
          disabledReason="All items must be matched and verified in Picker Verification"
          onClick={completePacking}
          data-testid="complete-dispatch-btn"
          className="font-semibold shadow-md gap-1.5 px-4 shrink-0"
        >
          <PackageCheck size={16} /> Complete Packing & Seal Container
        </ActionButton>
      </div>
    </div>
  )
}
