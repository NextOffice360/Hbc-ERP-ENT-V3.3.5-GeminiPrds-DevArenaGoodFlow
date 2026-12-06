import { useEffect, useState } from 'react'
import { Camera, Send, Truck } from 'lucide-react'
import { cx, fmtDate, fmtDateTime, fmtPKR } from '@/lib/format'
import { Num } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useGRNs, useLive } from '@/services/live'
import { db } from '@/services/db'
import { usePolicies } from '@/services/policiesContext'
import type { GRNLine, PurchaseOrder } from '@/services/schemas'
import { ProductMarketBadge } from '@/components/shared/ProductMarketBadge'
import { SHORTAGE_REASONS, type ShortageRecord } from '@/services/core/marketIntelligence'
import { ActionButton, Badge, CopyableValue, Field, Input, NumberInput, PKR, QuickViewDrawer, Tabs, useToast } from '@/components/primitives'
import { Dl, PrintBar, useHiddenField, Section } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'

/** Purchase order drawer: lines & status, send, supplier response, GRN entry (good/short/damaged + bin + bill OCR stub), receipts history. */
export default function PODrawer({ id, tab, open, onClose, index }: { id: string; tab?: string; open: boolean; onClose: () => void; index?: number }) {
  const erp = useErp(); const toast = useToast(); const { policies } = usePolicies(); const hidden = useHiddenField()
  const { openDrawer } = useWorkspace()
  const po = useLive<PurchaseOrder | null>(() => db.purchaseOrders.get(id).then((p) => p ?? null), [id], null)
  const grns = useGRNs(id)
  const [active, setActive] = useState(tab ?? 'lines')
  const [grn, setGrn] = useState<Record<string, GRNLine>>({})
  const [billNo, setBillNo] = useState(''); const [landed, setLanded] = useState(0); const [ocr, setOcr] = useState<number | null>(null)
  const [shortReasons, setShortReasons] = useState<Record<string, ShortageRecord['reason']>>({})
  useEffect(() => { if (po) setGrn(Object.fromEntries(po.lines.map((l) => [l.sku, { sku: l.sku, name: l.name, ordered: l.qty, good: Math.max(0, l.qty - l.received - l.short), short: 0, damaged: 0, cost: l.cost, bin: '' }]))) }, [po?.id, po?.lines]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!po) return <QuickViewDrawer open={open} onClose={onClose} index={index} title={id}><div className="text-sm text-muted">PO not found.</div></QuickViewDrawer>
  const canReceive = ['sent', 'accepted', 'partial'].includes(po.status)
  const text = [`${policies.company.name} · Purchase Order ${po.id}`, `To: ${po.supplierName}`, `ETA ${fmtDate(po.eta)} · deliver to ${po.branchId}`, '-'.repeat(40), ...po.lines.map((l) => `${l.qty} × ${l.name} @ ${fmtPKR(l.cost)}`), '-'.repeat(40), `Total ${fmtPKR(po.total)}`].join('\n')
  const good = Object.values(grn).reduce((a, l) => a + l.good, 0)
  return (
    <QuickViewDrawer open={open} onClose={onClose} index={index} width="xl" title={<span className="flex items-center gap-2"><CopyableValue value={po.id} kind="id" className="font-semibold" /><Badge tone={po.status === 'received' ? 'success' : po.status === 'draft' ? 'neutral' : 'info'} dot>{po.status}</Badge>{po.aiDraft && <Badge tone="accent">AI draft</Badge>}</span>} subtitle={<span className="flex items-center gap-2"><button type="button" onClick={() => openDrawer('supplier', { id: po.supplierId })} className="hover:text-primary">{po.supplierName}</button><span className="text-muted">· ETA {fmtDate(po.eta)} · {po.branchId} · {po.demandIds.length} demands</span></span>}
      footer={<><PrintBar doc="po" docId={po.id} title={`PO ${po.id}`} text={text} compact /><span className="flex-1" />{po.status === 'draft' && <ActionButton data-testid="po-send" icon={<Send size={13} />} onClick={async () => { const r = await erp.commands.purchasing.sendPO(po.id); toast({ kind: r.status === 'sent' ? 'success' : 'warning', title: r.status === 'sent' ? 'Sent to supplier' : 'Sent for approval (above PO limit)' }) }}>Send</ActionButton>}{canReceive && <button type="button" onClick={() => setActive('grn')} className="btn btn-primary btn-sm"><Truck size={13} /> Receive</button>}{!['received', 'closed', 'cancelled'].includes(po.status) && <ActionButton size="sm" variant="ghost" confirmDialog={{title: `Cancel PO ${po.id}?`, message: 'The supplier is notified and any linked demand notes return to open.', tone: 'danger', confirmLabel: 'Cancel PO' }} onClick={() => erp.commands.purchasing.cancelPO(po.id, 'Cancelled by ' + erp.session.userName)}>Cancel</ActionButton>}</>}>
      <Tabs size="sm" active={active} onChange={setActive} tabs={[{ id: 'lines', label: 'Lines', count: po.lines.length }, { id: 'grn', label: 'Receive (GRN)' }, { id: 'history', label: 'Receipts', count: grns.length }, { id: 'supplier', label: 'Supplier side' }]} className="mb-3" />
      {active === 'lines' && <div className="flex flex-col gap-3 text-sm"><div className="card overflow-x-auto"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-2 py-1.5 text-start">Item</th><th className="px-2 py-1.5 text-end">Ordered</th><th className="px-2 py-1.5 text-end">Received</th><th className="px-2 py-1.5 text-end">Short</th>{!hidden('cost') && <><th className="px-2 py-1.5 text-end">Cost</th><th className="px-2 py-1.5 text-end">Amount</th></>}</tr></thead><tbody>{po.lines.map((l) => <tr key={l.sku} className="border-t border-line/60"><td className="px-2 py-1"><button type="button" onClick={() => openDrawer('item360', { sku: l.sku })} className="text-start hover:text-primary"><span className="block truncate max-w-[260px]">{l.name}</span><Num className="text-muted">{l.sku}</Num></button></td><td className="px-2 py-1 text-end num">{l.qty}</td><td className={cx('px-2 py-1 text-end num', l.received >= l.qty ? 'text-success' : '')}>{l.received}</td><td className="px-2 py-1 text-end num text-warning">{l.short || ''}</td>{!hidden('cost') && <><td className="px-2 py-1 text-end"><PKR value={l.cost} /></td><td className="px-2 py-1 text-end"><PKR value={l.qty * l.cost} /></td></>}</tr>)}</tbody></table></div><Dl rows={[['Total', hidden('cost') ? '•••' : fmtPKR(po.total)], ['Created', `${fmtDateTime(po.createdAt)} · ${po.user || '—'}`], ['Demands', po.demandIds.join(', ')], ['Supplier note', po.proposal?.note], ['Bilti / ASN', po.asn ? `${po.asn.biltiNo} · ${po.asn.carrier ?? ''}` : undefined]]} /></div>}
      {active === 'grn' && (canReceive ? <div className="flex flex-col gap-3 text-sm">
        {/* GRN Receiving Grid (RAW-23 Section 9.1) */}
        <div className="card overflow-x-auto" data-testid="grn-receiving-grid">
          <table className="w-full text-xs">
            <thead>
              <tr className="table-head">
                <th className="px-2.5 py-2 text-start min-w-[200px]">SKU / Product Name</th>
                <th className="px-2.5 py-2 text-end w-20 whitespace-nowrap">Ordered Qty</th>
                <th className="px-2.5 py-2 text-end w-24 whitespace-nowrap">Received Qty</th>
                <th className="px-2.5 py-2 text-end w-28 whitespace-nowrap">Remaining / Short</th>
                <th className="px-2.5 py-2 text-start w-44 min-w-[170px] whitespace-nowrap">Shortage Reason</th>
                <th className="px-2.5 py-2 text-end w-24 whitespace-nowrap">Unit Cost</th>
                <th className="px-2.5 py-2 text-center w-20 whitespace-nowrap">Bin Location</th>
              </tr>
            </thead>
            <tbody>
              {po.lines.map((l) => {
                const g = grn[l.sku]
                if (!g) return null
                const pending = Math.max(0, l.qty - l.received)
                const remaining = Math.max(0, pending - g.good)
                const isShort = remaining > 0

                return (
                  <tr key={l.sku} className="border-t border-line/60" data-testid={`grn-row-${l.sku}`}>
                    <td className="px-2 py-1.5">
                      <div className="font-medium truncate max-w-[220px] text-ink">{l.name}</div>
                      <div className="text-2xs text-muted font-mono">{l.sku}</div>
                    </td>
                    <td className="px-2 py-1.5 text-end num font-medium">{pending}</td>
                    <td className="px-2 py-1.5 text-end w-24">
                      <NumberInput
                        value={g.good}
                        min={0}
                        max={pending}
                        onChange={(v) => {
                          const validReceived = Math.min(pending, Math.max(0, v))
                          const shortCalc = Math.max(0, pending - validReceived)
                          setGrn({ ...grn, [l.sku]: { ...g, good: validReceived, short: shortCalc } })
                        }}
                        className="!min-h-[26px] font-mono text-end"
                        data-testid={`grn-good-${l.sku}`}
                      />
                    </td>
                    <td className="px-2 py-1.5 text-end num font-semibold" data-testid={`grn-remaining-${l.sku}`}>
                      {remaining > 0 ? (
                        <span className="text-warning">-{remaining} short</span>
                      ) : (
                        <span className="text-success">0 (full)</span>
                      )}
                    </td>
                    <td className="px-2 py-1.5 w-44">
                      {isShort ? (
                        <select
                          value={shortReasons[l.sku] ?? 'vendor_stockout'}
                          onChange={(e) =>
                            setShortReasons({ ...shortReasons, [l.sku]: e.target.value as ShortageRecord['reason'] })
                          }
                          className="input !h-7 text-2xs w-full bg-warning/5 border-warning/40 text-ink"
                          data-testid={`grn-short-reason-${l.sku}`}
                        >
                          {Object.entries(SHORTAGE_REASONS).map(([code, r]) => (
                            <option key={code} value={code}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-muted text-2xs">—</span>
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-end w-24">
                      <NumberInput
                        value={g.cost ?? 0}
                        onChange={(v) => setGrn({ ...grn, [l.sku]: { ...g, cost: v } })}
                        className="!min-h-[26px] font-mono text-end"
                        disabled={hidden('cost')}
                      />
                    </td>
                    <td className="px-2 py-1.5 w-20 text-center">
                      <Input
                        value={g.bin ?? ''}
                        onChange={(e) => setGrn({ ...grn, [l.sku]: { ...g, bin: e.target.value.toUpperCase() } })}
                        placeholder="A12"
                        className="!min-h-[26px] num uppercase text-center"
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <Section title="Supplier bill &amp; landed cost" description="Bill number feeds the 3-way match; freight and other landed costs are spread by the inventory policy"><div className="grid sm:grid-cols-3 gap-3 items-end"><Field label="Supplier bill #"><Input value={billNo} onChange={(e) => setBillNo(e.target.value)} className="num" /></Field><Field label="Landed cost (freight etc.)"><NumberInput value={landed} onChange={setLanded} /></Field><label className="btn btn-outline cursor-pointer"><Camera size={14} /> Scan bill (OCR review){ocr !== null && <Badge tone="warning" className="ms-1">{Math.round(ocr * 100)} %</Badge>}<input type="file" accept="image/*,.pdf" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const job = await erp.commands.ai.createOcr({ fileName: f.name, kind: 'supplier_bill', fields: [{ key: 'billNo', value: billNo || `B-${Date.now().toString().slice(-5)}`, confidence: 0.82 }, { key: 'total', value: String(po.total), confidence: 0.76 }], lines: [], engine: policies.ai.ocrEngine }); setOcr(0.79); setBillNo((b) => b || job.fields[0]!.value); toast({ kind: 'info', title: 'Bill queued for OCR review', detail: `${policies.ai.ocrEngine} · confirm fields in AI Hub → OCR` }) }} /></label></div></Section>
        <div className="flex items-center justify-between"><span className="text-xs text-muted">Posting updates stock at {po.branchId}, weighted-average cost, supplier payable, linked demands → arrival alerts.</span><ActionButton data-testid="grn-post" disabled={good === 0 && !Object.values(grn).some((g) => g.short || g.damaged)} disabledReason="Enter received quantities" confirmDialog={{title: 'Post this goods receipt?', message: `Stock at ${po.branchId} increases, weighted-average cost is recalculated and the supplier bill is created.`, tone: 'primary', confirmLabel: 'Post GRN' }} onClick={async () => {
          const shortageList = po.lines.map((l) => {
            const g = grn[l.sku]
            const received = g?.good ?? 0
            const pending = Math.max(0, l.qty - l.received)
            const shortQty = Math.max(0, pending - received)
            const reason = shortReasons[l.sku] || 'vendor_stockout'
            return { sku: l.sku, name: l.name, shortQty, reason }
          }).filter((s) => s.shortQty > 0)

          const g = await erp.commands.purchasing.postGRN({
            poId: po.id,
            lines: Object.values(grn),
            billNo: billNo || undefined,
            landedCost: landed || undefined,
            ocrConfidence: ocr ?? 1,
            shortages: shortageList,
          })
          toast({
            kind: 'success',
            title: `GRN ${g.id} posted`,
            detail: `${good} good units received${shortageList.length ? ` · ${shortageList.length} items routed to Shortage Queue` : ''}`,
          })
          setActive('history')
        }}>Post GRN ({good} units)</ActionButton></div>
      </div> : <div className="text-sm text-muted">PO is {po.status} — {po.status === 'draft' ? 'send it first' : 'nothing more to receive'}.</div>)}
      {active === 'history' && <div className="text-xs flex flex-col gap-2">{grns.length === 0 && <span className="text-muted">No receipts yet</span>}{grns.map((g) => <div key={g.id} className="card p-2"><div className="flex items-center gap-2"><Num className="font-medium">{g.id}</Num><span className="text-muted">{fmtDateTime(g.ts)} · {g.user.split(' (')[0]}</span>{g.billNo && <Badge>bill {g.billNo}</Badge>}</div>{g.lines.map((l) => <div key={l.sku} className="flex justify-between py-0.5"><span className="truncate">{l.name}</span><span className="num"><span className="text-success">{l.good}</span>{l.short ? <span className="text-warning"> · short {l.short}</span> : null}{l.damaged ? <span className="text-danger"> · dmg {l.damaged}</span> : null}{l.bin ? <span className="text-muted"> · {l.bin}</span> : null}</span></div>)}</div>)}</div>}
      {active === 'supplier' && <div className="text-sm flex flex-col gap-3"><p className="text-xs text-muted">What the supplier sees in the Supplier Portal (preview). Actions below simulate their response.</p><div className="flex gap-2 flex-wrap"><ActionButton size="sm" variant="success" disabled={po.status !== 'sent'} onClick={() => erp.commands.purchasing.supplierRespond(po.id, { accept: true, note: 'Accepted, dispatch in 2 days', asn: { biltiNo: `BLT-${Date.now().toString().slice(-5)}`, carrier: 'Daewoo Cargo' } })}>Supplier accepts + bilti</ActionButton><ActionButton size="sm" variant="outline" disabled={po.status !== 'sent'} onClick={() => erp.commands.purchasing.supplierRespond(po.id, { accept: false, note: '20 % short on paints, ETA +5 days', eta: po.eta + 5 * 86400000 })}>Counter-proposal</ActionButton></div>{po.proposal && <div className="panel p-2 text-xs"><b>Supplier:</b> {po.proposal.note} · {fmtDateTime(po.proposal.ts)}</div>}{po.asn && <div className="panel p-2 text-xs">Bilti <Num>{po.asn.biltiNo}</Num> · {po.asn.carrier} · {fmtDateTime(po.asn.ts)}</div>}</div>}
    </QuickViewDrawer>
  )
}
