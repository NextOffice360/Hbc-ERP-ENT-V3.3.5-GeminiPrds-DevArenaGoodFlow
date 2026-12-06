import { useEffect, useState } from 'react'
import { AlertTriangle, Boxes, Camera, CheckCircle2, Flag, MapPin, MessageSquare, PackageCheck, Printer, Truck, XCircle } from 'lucide-react'
import { cx, fmtDateTime, fmtPKR, fmtRelative } from '@/lib/format'
import { Num } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useBranchesLive, useFulfilment, useOrder } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import { ORDER_STAGES, type OrderStage, type Product, type RMA } from '@/services/schemas'
import { nextStage, stageIndex } from '@/services/commands'
import { ActionButton, Badge, ContactActionPopover, CopyableValue, Field, Input, NumberInput, PKR, QuickViewDrawer, Select, Tabs, Textarea, useToast, MasterSelect } from '@/components/primitives'
import { Dl, PrintBar, Stepper, Section } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'
import { STAGE_LABEL, getChannelMeta } from './Orders'
import { db } from '@/services/db'
import { deliveryChallanHtml, gatePassHtml } from '@/lib/documentTemplates'

/**
 * Order Drawer (RAW-23 Enhanced):
 * Full operational visibility:
 * - Originating sales channel & platform
 * - Customer & delivery details
 * - Warehouse-wise stock availability & bin locations
 * - Ordered vs Allocated vs Picked vs Delivered
 * - Actions for verification, picking, and fulfillment
 */
export default function OrderDrawer({ id, open, onClose, index }: { id: string; open: boolean; onClose: () => void; index?: number }) {
  const erp = useErp()
  const toast = useToast()
  const { policies } = usePolicies()
  const { openDrawer, open: go } = useWorkspace()
  const o = useOrder(id)
  const events = useFulfilment(id)
  const branches = useBranchesLive()

  const [tab, setTab] = useState('lines')
  const [courier, setCourier] = useState('')
  const [tracking, setTracking] = useState('')
  const [driver, setDriver] = useState('')
  const [cod, setCod] = useState(0)
  const [note, setNote] = useState('')
  const [lineProducts, setLineProducts] = useState<Record<string, Product>>({})
  const [rma, setRma] = useState<{ open: boolean; resolution: RMA['resolution']; lines: Record<string, { qty: number; condition: 'resaleable' | 'damaged'; on: boolean }> }>({ open: false, resolution: 'refund', lines: {} })

  // Load product catalog info for warehouse stock availability
  useEffect(() => {
    if (!o) return
    const skus = o.lines.map((l) => l.sku)
    db.products.bulkGet(skus).then((prods) => {
      const map: Record<string, Product> = {}
      for (const p of prods) {
        if (p) map[p.sku] = p
      }
      setLineProducts(map)
    })
  }, [o?.id, o?.lines])

  if (!o) return <QuickViewDrawer open={open} onClose={onClose} index={index} title={id}><div className="text-sm text-muted">Order not found.</div></QuickViewDrawer>

  const next = nextStage(o.stage)
  const challan = [
    `${policies.company.name} · Delivery Challan`,
    `Order ${o.id} · Channel: ${o.channel}${o.externalRef ? ' · ref ' + o.externalRef : ''}`,
    `Customer: ${o.customerName} · ${o.phone}`,
    `Destination: ${o.address ?? ''} ${o.city}`,
    '-'.repeat(40),
    ...o.lines.map((l) => `${l.qty} × ${l.name} (Picked: ${l.picked || 0})`),
    '-'.repeat(40),
    `Total: ${fmtPKR(o.total)} · Payment: ${o.paymentStatus === 'cod' ? 'COLLECT CASH ON DELIVERY' : o.paymentStatus}`,
    o.courier ? `Courier: ${o.courier} ${o.trackingNo ?? ''}` : '',
  ].join('\n')

  const act = async (to: OrderStage) => {
    try {
      await erp.commands.orders.advance(o.id, to, {
        courier: courier || undefined,
        trackingNo: tracking || undefined,
        driver: driver || undefined,
        codCollected: cod || undefined,
        note: note || undefined,
        pod: to === 'delivered' ? { ts: Date.now(), by: erp.session.userName } : undefined,
      })
      toast({ kind: 'success', title: `${o.id} → ${STAGE_LABEL[to]}` })
      setNote('')
    } catch (e) {
      toast({ kind: 'error', title: 'Reservation / Transition Blocked', detail: e instanceof Error ? e.message : String(e), ttl: 9000 })
      throw e
    }
  }

  // Calculate overall stock availability for the order
  const stockSummary = o.lines.map((l) => {
    const prod = lineProducts[l.sku]
    const targetBranchStock = prod?.stock[o.branchId] ?? 0
    const reserved = prod?.reserved ?? 0
    const freeInTarget = Math.max(0, targetBranchStock - reserved)
    const isSufficient = freeInTarget >= l.qty
    const altBranches = branches
      .filter((b) => b.id !== o.branchId && (prod?.stock[b.id] ?? 0) > 0)
      .map((b) => ({ branch: b.name, qty: prod?.stock[b.id] ?? 0 }))

    return {
      sku: l.sku,
      name: l.name,
      ordered: l.qty,
      picked: l.picked || 0,
      rack: l.rack || prod?.rack || '—',
      targetStock: targetBranchStock,
      targetFree: freeInTarget,
      isSufficient,
      altBranches,
    }
  })

  const hasDeficit = stockSummary.some((s) => !s.isSufficient)

  return (
    <QuickViewDrawer
      open={open}
      onClose={onClose}
      index={index}
      width="xl"
      title={
        (() => {
          const channelMeta = getChannelMeta(o.channel)
          return (
            <span className="flex items-center gap-2 flex-wrap">
              <CopyableValue value={o.id} kind="id" className="font-bold font-mono text-base" />
              <Badge tone={channelMeta.tone} className="font-semibold gap-1 text-2xs">
                {channelMeta.icon}
                <span>{channelMeta.label} ({channelMeta.origin})</span>
              </Badge>
              <Badge tone={o.stage === 'rma' ? 'danger' : o.stage === 'delivered' ? 'success' : 'primary'} dot>
                {STAGE_LABEL[o.stage]}
              </Badge>
              {o.priority && <Badge tone="danger"><Flag size={10} /> Priority Dispatch</Badge>}
            </span>
          )
        })()
      }
      subtitle={
        (() => {
          const channelMeta = getChannelMeta(o.channel)
          return (
            <span className="flex items-center gap-2 flex-wrap text-xs">
              <button type="button" onClick={() => openDrawer('customer360', { id: o.customerId })} className="hover:text-primary font-medium">
                {o.customerName}
              </button>
              <ContactActionPopover phone={o.phone} name={o.customerName} recordRef={o.id} context={`Order ${o.id}`} />
              <span className="text-muted">
                Channel: <strong className="text-ink">{channelMeta.origin}</strong> {o.externalRef ? `(Ref: #${o.externalRef})` : ''} · Origin: <strong>{o.branchId === 'wh' ? 'Central Warehouse' : o.branchId}</strong> · {o.city} · {fmtRelative(o.createdAt)}
              </span>
              {hasDeficit && <Badge tone="danger">Stock Deficit in {o.branchId}</Badge>}
            </span>
          )
        })()
      }
      headerActions={
        <span className="flex gap-1">
          <button
            type="button"
            onClick={() => erp.commands.orders.priority(o.id, !o.priority)}
            className={cx('btn btn-ghost btn-icon-sm', o.priority && 'text-danger')}
            title="Priority"
          >
            <Flag size={15} />
          </button>
          <button
            type="button"
            onClick={async () => {
              const th = await erp.commands.messenger.open({ subject: `Order ${o.id}`, recordRef: o.id, recordEntity: 'order', queue: 'support' })
              go('messenger', { id: th.id })
            }}
            className="btn btn-ghost btn-icon-sm"
            title="Discuss"
          >
            <MessageSquare size={15} />
          </button>
        </span>
      }
      footer={
        <>
          <PrintBar
            doc="challan"
            docId={o.id}
            title={`Challan ${o.id}`}
            text={challan}
            html={() => deliveryChallanHtml(o, policies)}
            compact
            extra={
              <button
                type="button"
                onClick={() => {
                  const w = window.open('', '_blank', 'width=750,height=900')
                  if (w) {
                    w.document.write(
                      gatePassHtml(
                        {
                          passNo: `GP-${o.id}`,
                          vehicleNo: o.courier || 'Delivery Van / Courier',
                          driverName: o.driver || 'Authorized Carrier',
                          destination: `${o.city || 'Lahore, Pakistan'}`,
                          totalCartons: 1,
                          purpose: 'Customer Order Dispatch Clearance',
                          refDoc: o.id,
                        },
                        policies
                      )
                    )
                    w.document.close()
                    w.setTimeout(() => w.print(), 150)
                  }
                }}
                className="btn btn-outline btn-sm gap-1 text-xs"
                title="Print Security Gate Pass"
              >
                <Printer size={13} /> Gate Pass
              </button>
            }
          />
          <span className="flex-1" />
          {/* Quick Action to Verify & Pick */}
          {['allocated', 'warehouse'].includes(o.stage) && (
            <button
              type="button"
              onClick={() => {
                onClose()
                go('warehouse', { step: 'pick', orderId: o.id })
              }}
              className="btn btn-primary btn-sm gap-1"
            >
              <PackageCheck size={14} /> Verify & Pick
            </button>
          )}
          {o.stage !== 'rma' && o.stage !== 'delivered' && next && (
            <ActionButton
              data-testid="order-advance"
              onClick={() => act(next)}
              disabled={!erp.can('orders.manage') || (next === 'dispatched' && !erp.gateOpen)}
              disabledReason={next === 'dispatched' && !erp.gateOpen ? 'Shop is closed (dispatch is gated)' : 'No permission'}
            >
              → {STAGE_LABEL[next]}
            </ActionButton>
          )}
          {o.stage === 'dispatched' && (
            <ActionButton variant="success" onClick={() => act('delivered')}>
              Delivered (POD)
            </ActionButton>
          )}
        </>
      }
    >
      <Stepper
        className="mb-3"
        current={o.stage === 'rma' ? 'rma' : o.stage}
        steps={ORDER_STAGES.filter((s) => s !== 'rma' || o.stage === 'rma').map((s) => ({
          id: s,
          label: STAGE_LABEL[s],
          done: stageIndex(s) < stageIndex(o.stage),
        }))}
      />

      <Tabs
        size="sm"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'lines', label: 'Order Items', count: o.lines.length },
          { id: 'stock', label: 'Warehouse Stock', count: o.lines.length },
          { id: 'ship', label: 'Delivery & Courier' },
          { id: 'history', label: 'Fulfillment History', count: events.length },
          { id: 'rma', label: 'Return / RMA' },
        ]}
        className="mb-3"
      />

      {/* Tab 1: Order Items */}
      {tab === 'lines' && (
        <div className="flex flex-col gap-3 text-sm">
          <div className="card overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="table-head">
                  <th className="px-2.5 py-2 text-start">Product / SKU</th>
                  <th className="px-2.5 py-2 text-center">Rack</th>
                  <th className="px-2.5 py-2 text-end">Ordered</th>
                  <th className="px-2.5 py-2 text-end">Picked</th>
                  <th className="px-2.5 py-2 text-end">Price</th>
                  <th className="px-2.5 py-2 text-end">Amount</th>
                </tr>
              </thead>
              <tbody>
                {o.lines.map((l) => (
                  <tr key={l.sku} className="border-t border-line/60">
                    <td className="px-2.5 py-1.5">
                      <button type="button" onClick={() => openDrawer('item360', { sku: l.sku })} className="text-start hover:text-primary">
                        <span className="block truncate max-w-[280px] font-medium">{l.name}</span>
                        <Num className="text-muted text-2xs font-mono">{l.sku}</Num>
                      </button>
                    </td>
                    <td className="px-2.5 py-1.5 text-center num">{l.rack || '—'}</td>
                    <td className="px-2.5 py-1.5 text-end num font-semibold">{l.qty}</td>
                    <td
                      className={cx(
                        'px-2.5 py-1.5 text-end num',
                        (l.picked || 0) >= l.qty ? 'text-success font-semibold' : l.backordered ? 'text-danger' : 'text-muted'
                      )}
                    >
                      {l.picked || 0}
                      {l.backordered ? ` (−${l.backordered})` : ''}
                      {l.packed && ' ✓'}
                    </td>
                    <td className="px-2.5 py-1.5 text-end"><PKR value={l.price} /></td>
                    <td className="px-2.5 py-1.5 text-end font-medium"><PKR value={l.qty * l.price} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Dl
            rows={[
              ['Total Amount', <PKR key="t" value={o.total} className="font-semibold text-base" />],
              ['Payment Status', <Badge tone={o.paymentStatus === 'paid' ? 'success' : o.paymentStatus === 'cod' ? 'warning' : 'neutral'}>{o.paymentStatus.toUpperCase()}</Badge>],
              ['Origin Platform', `${o.channel} · ref: ${o.externalRef || 'Direct'}`],
              ['Fulfillment Stage', STAGE_LABEL[o.stage]],
              ['Delivery Address', `${o.address || '—'}, ${o.city}`],
              ['Customer Contact', `${o.phone || '—'} (${o.customerName})`],
              ['Notes', o.notes || 'No special instructions'],
            ]}
          />

          <Field label="Internal Order Note">
            <div className="flex gap-2">
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note (saved with next stage change or immediately)" />
              <ActionButton size="sm" variant="outline" disabled={!note.trim()} onClick={async () => { await erp.commands.orders.notes(o.id, `${o.notes ? o.notes + ' | ' : ''}${note}`); setNote('') }}>
                Save Note
              </ActionButton>
            </div>
          </Field>
        </div>
      )}

      {/* Tab 2: Warehouse Stock Availability Across All Warehouses (RAW-23 Task 2 & 3) */}
      {tab === 'stock' && (
        <div className="flex flex-col gap-3 text-sm" data-testid="order-warehouse-stock-tab">
          <div className="card p-3 bg-surface-1 border-line/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Boxes size={18} className="text-primary shrink-0" />
              <div>
                <div className="font-semibold text-xs text-ink">Warehouse Fulfillment & Stock Readiness</div>
                <div className="text-2xs text-muted">
                  Current Allocation Warehouse: <strong>{o.branchId === 'wh' ? 'Central Warehouse (WH)' : o.branchId}</strong>
                </div>
              </div>
            </div>
            <Badge tone={hasDeficit ? 'danger' : 'success'} className="font-semibold">
              {hasDeficit ? '⚠ Stock Deficit Detected' : '✓ 100% Stock Available to Allocate'}
            </Badge>
          </div>

          <div className="card overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="table-head">
                  <th className="px-2.5 py-2 text-start">Line Item / SKU</th>
                  <th className="px-2.5 py-2 text-end">Ordered</th>
                  <th className="px-2.5 py-2 text-center">Location</th>
                  <th className="px-2.5 py-2 text-end">Physical ({o.branchId})</th>
                  <th className="px-2.5 py-2 text-end">Free to Reserve</th>
                  <th className="px-2.5 py-2 text-start">Alternative Branches</th>
                  <th className="px-2.5 py-2 text-center">Readiness</th>
                </tr>
              </thead>
              <tbody>
                {stockSummary.map((s) => (
                  <tr key={s.sku} className="border-t border-line/60">
                    <td className="px-2.5 py-2">
                      <div className="font-semibold text-ink truncate max-w-[220px]">{s.name}</div>
                      <div className="text-2xs text-muted font-mono">{s.sku}</div>
                    </td>
                    <td className="px-2.5 py-2 text-end num font-bold">{s.ordered}</td>
                    <td className="px-2.5 py-2 text-center">
                      <span className="chip bg-surface text-muted text-2xs !py-0 !px-1.5 border border-line">
                        <MapPin size={10} className="inline me-0.5 text-muted" />
                        {s.rack}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 text-end num">{s.targetStock}</td>
                    <td className="px-2.5 py-2 text-end num font-semibold">
                      <span className={s.isSufficient ? 'text-success' : 'text-danger'}>
                        {s.targetFree}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 text-xs">
                      {s.altBranches.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {s.altBranches.map((ab) => (
                            <span key={ab.branch} className="chip bg-primary/10 text-primary text-2xs !py-0">
                              {ab.branch}: {ab.qty} pcs
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted text-2xs">— None —</span>
                      )}
                    </td>
                    <td className="px-2.5 py-2 text-center">
                      {s.isSufficient ? (
                        <Badge tone="success" className="gap-1 !text-2xs">
                          <CheckCircle2 size={11} /> Ready
                        </Badge>
                      ) : (
                        <Badge tone="danger" className="gap-1 !text-2xs">
                          <XCircle size={11} /> Short ({s.ordered - s.targetFree})
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {hasDeficit && (
            <div className="p-3 bg-danger/10 border border-danger/40 rounded-hbc-sm text-xs text-danger flex flex-col gap-1">
              <span className="font-bold flex items-center gap-1.5">
                <AlertTriangle size={15} /> Actionable Resolution Guidance:
              </span>
              <span>
                One or more lines cannot be reserved at <strong>{o.branchId}</strong> due to insufficient unreserved stock.
              </span>
              <ul className="list-disc ps-5 space-y-0.5 text-2xs">
                <li>Create an inventory transfer from an alternative branch listed above (Products & Stock → Transfer).</li>
                <li>Review and release reservations on stale draft orders in the Order Hub.</li>
                <li>Draft a Purchase Order to replenish stock from suppliers (Purchasing & GRN).</li>
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Delivery Details */}
      {tab === 'ship' && (
        <Section title="Delivery details" description="Courier, tracking, driver and cash-on-delivery for this order">
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <Field label="Courier">
              <MasterSelect list="courier" value={courier || o.courier || ''} onChange={(v) => setCourier(v)} placeholder="— choose —" testId="ship-courier" />
            </Field>
            <Field label="Tracking / CN #">
              <Input value={tracking || o.trackingNo || ''} onChange={(e) => setTracking(e.target.value)} className="num" />
            </Field>
            <Field label="Driver">
              <Input value={driver || o.driver || ''} onChange={(e) => setDriver(e.target.value)} />
            </Field>
            {o.paymentStatus === 'cod' && (
              <Field label="COD collected (Rs)">
                <NumberInput value={cod || o.codCollected || 0} onChange={setCod} />
              </Field>
            )}
            <Field label="Delivery Address" className="sm:col-span-2">
              <Textarea value={o.address ?? ''} readOnly className="!min-h-[48px]" />
            </Field>
            {o.pod && (
              <div className="sm:col-span-2 panel p-2 text-xs flex items-center gap-2">
                <Camera size={13} /> Proof of delivery · {o.pod.by} · {fmtDateTime(o.pod.ts)}
              </div>
            )}
            <div className="sm:col-span-2 text-xs text-muted flex items-center gap-1">
              <Truck size={12} /> Dispatch posts stock movements and frees reservations; delivery with COD books a cash hand-over into the open shift.
            </div>
          </div>
        </Section>
      )}

      {/* Tab 4: History */}
      {tab === 'history' && (
        <div className="text-xs">
          {[...o.history].reverse().map((h, i) => (
            <div key={i} className="flex items-center gap-2 py-1 border-b border-line/50">
              <Badge className="!text-2xs w-24 justify-center">{STAGE_LABEL[h.stage]}</Badge>
              <span className="flex-1">{h.note ?? ''}</span>
              <span className="text-muted">{h.user.split(' (')[0]}</span>
              <Num className="text-muted">{fmtDateTime(h.ts)}</Num>
            </div>
          ))}
          <div className="label mt-3 mb-1">Fulfilment events</div>
          {events.map((e) => (
            <div key={e.id} className="flex items-center gap-2 py-1 border-b border-line/50">
              <span className="font-medium">{e.step}</span>
              <span className="flex-1 truncate text-muted">{e.detail}</span>
              <span className="text-muted">{e.user.split(' (')[0]}</span>
              <Num className="text-muted">{fmtDateTime(e.ts)}</Num>
            </div>
          ))}
        </div>
      )}

      {/* Tab 5: Return / RMA */}
      {tab === 'rma' && (
        <div className="flex flex-col gap-3 text-sm">
          {o.rmaId ? (
            <Badge tone="danger">RMA {o.rmaId} open</Badge>
          ) : (
            <>
              <div className="card overflow-x-auto">
                <table className="w-full text-xs">
                  <tbody>
                    {o.lines.map((l) => {
                      const st = rma.lines[l.sku] ?? { qty: l.qty, condition: 'resaleable' as const, on: false }
                      return (
                        <tr key={l.sku} className="border-t border-line/60 first:border-0">
                          <td className="px-2 py-1">
                            <label className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={st.on}
                                onChange={(e) =>
                                  setRma({
                                    ...rma,
                                    lines: { ...rma.lines, [l.sku]: { ...st, on: e.target.checked } },
                                  })
                                }
                              />
                              <span className="truncate max-w-[220px]">{l.name}</span>
                            </label>
                          </td>
                          <td className="px-2 py-1 w-20">
                            <NumberInput
                              value={st.qty}
                              min={1}
                              max={l.qty}
                              onChange={(v) =>
                                setRma({
                                  ...rma,
                                  lines: { ...rma.lines, [l.sku]: { ...st, qty: v } },
                                })
                              }
                              className="!min-h-[26px]"
                            />
                          </td>
                          <td className="px-2 py-1 w-40">
                            <Select
                              value={st.condition}
                              onChange={(e) =>
                                setRma({
                                  ...rma,
                                  lines: { ...rma.lines, [l.sku]: { ...st, condition: e.target.value as 'resaleable' | 'damaged' } },
                                })
                              }
                              options={[
                                { value: 'resaleable', label: 'Resaleable' },
                                { value: 'damaged', label: 'Damaged' },
                              ]}
                              className="!min-h-[26px] text-xs"
                            />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <Field label="Resolution">
                <Select
                  value={rma.resolution}
                  onChange={(e) => setRma({ ...rma, resolution: e.target.value as RMA['resolution'] })}
                  options={[
                    { value: 'refund', label: 'Refund' },
                    { value: 'khata_credit', label: 'Khata credit' },
                    { value: 'replace', label: 'Replace' },
                    { value: 'reject', label: 'Reject claim' },
                  ]}
                />
              </Field>
              <ActionButton
                variant="danger"
                confirmDialog={{
                  title: 'Open a return (RMA) for this order?',
                  message: 'Selected lines are expected back; stock and refunds are handled when the items are inspected.',
                  tone: 'warning',
                  confirmLabel: 'Open RMA',
                }}
                disabled={!Object.values(rma.lines).some((l) => l.on)}
                disabledReason="Select items"
                onClick={async () => {
                  const r = await erp.commands.orders.rma({
                    orderId: o.id,
                    lines: Object.entries(rma.lines)
                      .filter(([, v]) => v.on)
                      .map(([sku, v]) => ({
                        sku,
                        name: o.lines.find((l) => l.sku === sku)?.name ?? sku,
                        qty: v.qty,
                        condition: v.condition,
                        reason: '',
                      })),
                    resolution: rma.resolution,
                  })
                  toast({ kind: 'warning', title: `RMA ${r.id} opened`, detail: `${r.resolution} · ${fmtPKR(r.amount)}` })
                }}
              >
                Open RMA
              </ActionButton>
            </>
          )}
        </div>
      )}
    </QuickViewDrawer>
  )
}
