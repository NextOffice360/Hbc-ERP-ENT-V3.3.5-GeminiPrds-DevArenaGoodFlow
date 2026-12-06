import { useMemo, useState } from 'react'
import { ClipboardCheck, Play } from 'lucide-react'
import { cx, fmtDateTime, fmtPKR } from '@/lib/format'
import { Num } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useBranchesLive, useProductsLive, useStockTakes } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import { ActionButton, Badge, BulkScannerToggle, DedicatedBulkScanner, Field, Input, NumberInput, PKR, Select } from '@/components/primitives'
import { ProductPicker } from '@/components/shared/pickers'
import { KpiStatCard } from '@/components/shared'

/** Stock take sessions (opening-stock plan, cycle counts): scan or type counts per zone, see variance live, post as movements. */
export function StockTake() {
  const erp = useErp()
  const { policies } = usePolicies()
  const sessions = useStockTakes()
  const branches = useBranchesLive()
  const products = useProductsLive()
  const [branchId, setBranchId] = useState(erp.session.branchId)
  const [zone, setZone] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)
  const active = sessions.find((s) => s.id === activeId) ?? sessions.find((s) => s.status === 'open') ?? null
  const pmap = useMemo(() => new Map(products.map((p) => [p.sku, p])), [products])
  const rows = useMemo(() => (active ? Object.entries(active.counts).map(([sku, counted]) => { const p = pmap.get(sku); const expected = p?.stock[active.branchId] ?? 0; return { sku, name: p?.name ?? sku, rack: p?.rack ?? '', expected, counted, diff: counted - expected, value: (counted - expected) * (p?.avgCost ?? p?.cost ?? 0) } }) : []), [active, pmap])
  const zoneSkus = useMemo(() => (active?.zone ? products.filter((p) => p.rack.toUpperCase().startsWith(active.zone.toUpperCase())).length : 0), [active, products])
  const varianceValue = rows.reduce((a, r) => a + r.value, 0)
  return (
    <div className="flex flex-col gap-3">
      <div className="grid md:grid-cols-[1fr_1fr] gap-3">
        <div className="card p-3 flex flex-col gap-2 text-sm">
          <div className="font-medium flex items-center gap-2"><ClipboardCheck size={15} /> Start a session</div>
          <div className="grid grid-cols-2 gap-2"><Field label="Branch"><Select value={branchId} onChange={(e) => setBranchId(e.target.value)} options={branches.map((b) => ({ value: b.id, label: b.name }))} /></Field><Field label="Zone / rack prefix" hint="Leave blank for a full count. 'A' covers A1…A12."><Input value={zone} onChange={(e) => setZone(e.target.value.toUpperCase())} placeholder="A" className="num" /></Field></div>
          <ActionButton data-testid="stocktake-start" onClick={async () => { const s = await erp.commands.stock.startTake({ branchId, zone }); setActiveId(s.id) }} icon={<Play size={14} />} disabled={!erp.can('stock.take')}>Start {zone ? `zone ${zone}` : 'full'} count</ActionButton>
          <p className="text-xs text-muted">Opening-stock plan ({policies.inventory.openingStockMode.replace('_', ' ')}): {policies.inventory.openingStockMode === 'stock_take' ? 'count rack by rack; posting replaces the export quantities with counted ones.' : policies.inventory.openingStockMode === 'import' ? 'import a counted CSV through Import / Export.' : 'export quantities are trusted as-is.'}{policies.inventory.stockTakeFreezeSales ? ' Sales are frozen during a count.' : ''}</p>
        </div>
        <div className="card p-3 text-sm">
          <div className="font-medium mb-2">Sessions</div>
          <div className="flex flex-col gap-1 max-h-48 overflow-y-auto">{sessions.length === 0 && <span className="text-xs text-muted">No sessions yet</span>}{sessions.map((s) => <button key={s.id} type="button" onClick={() => setActiveId(s.id)} className={cx('panel p-2 text-start text-xs flex items-center gap-2', active?.id === s.id && 'border-primary')}><Badge tone={s.status === 'open' ? 'success' : s.status === 'posted' ? 'neutral' : 'danger'} dot>{s.status}</Badge><span className="flex-1 truncate">{s.branchId}{s.zone ? ` · zone ${s.zone}` : ' · full'} · <Num>{Object.keys(s.counts).length}</Num> counted</span><span className="text-muted num">{fmtDateTime(s.startedAt)}</span>{s.variance && <span className="num">{fmtPKR(s.variance.reduce((a, v) => a + v.value, 0))}</span>}</button>)}</div>
        </div>
      </div>
      {active && active.status === 'open' && (
        <div className="card p-3 flex flex-col gap-3">
          <div className="flex items-center gap-2 flex-wrap"><span className="font-medium">Counting · {active.branchId}{active.zone ? ` · zone ${active.zone} (${zoneSkus} SKUs on those racks)` : ''}</span><Badge tone="success" dot>open</Badge><span className="flex-1" /><BulkScannerToggle area="stocktake" /></div>
          <div className="grid grid-cols-3 gap-2"><KpiStatCard compact label="Counted lines" value={<Num>{rows.length}</Num>} /><KpiStatCard compact label="Lines with variance" value={<Num>{rows.filter((r) => r.diff !== 0).length}</Num>} tone="warning" /><KpiStatCard compact label="Variance value" value={<PKR value={varianceValue} />} tone={varianceValue < 0 ? 'danger' : 'success'} /></div>
          <DedicatedBulkScanner area="stocktake" title="Scan to count (each scan +1)" resolve={async (code) => { const p = await erp.adapter.products.byCode(code); return p ? { id: p.sku, code, label: p.name, sub: `${p.sku} · rack ${p.rack}` } : null }} onAdd={async (items) => { for (const r of items) await erp.commands.stock.recordCount(active.id, r.item.id, r.qty, true) }} />
          <Field label="Type a count"><ProductPicker value={[]} excludeInactive={false} onChange={(_, ps) => { const p = ps[0]; if (p) void erp.commands.stock.recordCount(active.id, p.sku, active.counts[p.sku] ?? 0) }} placeholder="Pick an item, then edit its counted quantity below" /></Field>
          <div className="card overflow-hidden max-h-80 overflow-y-auto"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-2 py-1.5 text-start">Item</th><th className="px-2 py-1.5">Rack</th><th className="px-2 py-1.5 text-end">Expected</th><th className="px-2 py-1.5 text-end">Counted</th><th className="px-2 py-1.5 text-end">Diff</th><th className="px-2 py-1.5 text-end">Value</th></tr></thead><tbody>{rows.map((r) => <tr key={r.sku} className={cx('border-t border-line/60', r.diff !== 0 && 'bg-warning/5')}><td className="px-2 py-1"><span className="block truncate max-w-[260px]">{r.name}</span><Num className="text-muted">{r.sku}</Num></td><td className="px-2 py-1 text-center num">{r.rack}</td><td className="px-2 py-1 text-end num">{r.expected}</td><td className="px-2 py-1 text-end"><NumberInput value={r.counted} min={0} onChange={(v) => erp.commands.stock.recordCount(active.id, r.sku, v)} className="w-20 !min-h-[26px]" data-testid={`count-${r.sku}`} /></td><td className={cx('px-2 py-1 text-end num font-medium', r.diff < 0 ? 'text-danger' : r.diff > 0 ? 'text-success' : 'text-muted')}>{r.diff > 0 ? '+' : ''}{r.diff}</td><td className="px-2 py-1 text-end"><PKR value={r.value} /></td></tr>)}</tbody></table>{rows.length === 0 && <div className="p-4 text-center text-muted text-xs">Scan or pick items to count</div>}</div>
          <div className="flex gap-2 justify-end"><ActionButton variant="outline" onClick={() => erp.commands.stock.recordCount(active.id, '__cancel', 0).catch(() => undefined)} disabled>Cancel session</ActionButton><ActionButton data-testid="stocktake-post" variant="primary" confirmDialog={{title: 'Post the counted quantities?', message: 'Differences become stock adjustments with the reason “Stock take” and the session is closed.', tone: 'warning', confirmLabel: 'Post counts' }} disabled={rows.length === 0} disabledReason="Count something first" onClick={() => erp.commands.stock.postTake(active.id)}>Post {rows.length} counts as stock</ActionButton></div>
        </div>
      )}
      {active && active.status === 'posted' && active.variance && <div className="card p-3 text-sm"><div className="font-medium mb-1">Posted {fmtDateTime(active.postedAt)} by {active.postedBy}</div><div className="text-xs text-muted mb-2">{active.variance.filter((v) => v.diff !== 0).length} variances · value <PKR value={active.variance.reduce((a, v) => a + v.value, 0)} /></div><div className="max-h-56 overflow-y-auto text-xs">{active.variance.filter((v) => v.diff !== 0).map((v) => <div key={v.sku} className="flex justify-between py-0.5 border-b border-line/50"><span className="num">{v.sku}</span><span className="num">{v.expected} → {v.counted} ({v.diff > 0 ? '+' : ''}{v.diff})</span></div>)}</div></div>}
    </div>
  )
}
