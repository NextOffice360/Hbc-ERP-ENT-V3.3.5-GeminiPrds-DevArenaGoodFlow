import { useMemo, useState } from 'react'
import { Link2, PackagePlus, Plus, ScanLine, Wand2, X } from 'lucide-react'
import { cx, fmtRelative } from '@/lib/format'
import { Num } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useProductsLive, useScanLog } from '@/services/live'
import { matchUnknownCode } from '@/services/engines/alternatives'
import type { ScanLog } from '@/services/schemas'
import { ActionButton, Badge, Toggle, Tooltip, useToast } from '@/components/primitives'
import { AsyncState, Section, SkuRef, StatusBadge } from '@/components/shared'
import { ProductForm } from '../products/ProductForm'

/** Unidentified scans (RAW-10 §5) · every unknown code ever scanned, how often, where — convert to a product, a demand note or attach to an existing item. */
export function ScanLogPanel() {
  const erp = useErp(); const toast = useToast()
  const [all, setAll] = useState(false)
  const rows = useScanLog(all ? 'all' : 'open')
  const products = useProductsLive()
  const [create, setCreate] = useState<{ code: string; logId: string } | null>(null)
  const [matching, setMatching] = useState<string | null>(null)
  const suggestionsFor = useMemo(() => (code: string) => matchUnknownCode(code, products, 5), [products])
  const label = (s: ScanLog['status']) => ({ open: 'open', created: 'product created', demand: 'on demand note', matched: 'attached to product', dismissed: 'dismissed' })[s]
  return (
    <Section title="Unidentified scans" description="Codes the scanner could not find — the demand signal for items you do not stock yet. Counts aggregate repeated scans per code and branch." icon={<ScanLine size={14} />} actions={<Toggle size="sm" checked={all} onChange={setAll} label="Show resolved too" />} testId="scan-log">
      <AsyncState state={rows.length ? 'ready' : 'empty'} emptyTitle="No unidentified scans" emptyHint="When a barcode is not in the catalogue, the scanner logs it here automatically.">
        <div className="card overflow-hidden">
          <table className="w-full text-xs dat"><thead><tr className="table-head"><th className="px-3 py-1.5 text-start">Code</th><th className="px-3 py-1.5 text-end">Scans</th><th className="px-3 py-1.5 text-start">Where</th><th className="px-3 py-1.5 text-start">Last seen</th><th className="px-3 py-1.5 text-start">Status</th><th className="px-3 py-1.5 text-end">Actions</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.id} className={cx('border-t border-line/60 hr-parent', r.status !== 'open' && 'opacity-60')} data-testid={`scanlog-${r.code}`}>
              <td className="px-3 py-1.5"><Num className="font-medium">{r.code}</Num>{r.sku && <span className="ms-2"><SkuRef sku={r.sku} size="sm" /></span>}</td>
              <td className="px-3 py-1.5 text-end num"><Badge tone={r.count > 2 ? 'warning' : 'neutral'}>{r.count}×</Badge></td>
              <td className="px-3 py-1.5 text-muted">{r.context} · {r.branchId} · {r.user.split(' (')[0]}</td>
              <td className="px-3 py-1.5 text-muted num">{fmtRelative(r.lastTs)}</td>
              <td className="px-3 py-1.5">{r.status === 'open' ? <StatusBadge status="warning" size="xs">open</StatusBadge> : <StatusBadge status={r.status === 'dismissed' ? 'notice' : 'success'} size="xs">{label(r.status)}</StatusBadge>}</td>
              <td className="px-3 py-1.5 text-end">{r.status === 'open' && <span className="inline-flex gap-1 flex-wrap justify-end">
                <Tooltip content="Create the product with this barcode pre-filled"><button type="button" onClick={() => setCreate({ code: r.code, logId: r.id })} className="btn btn-primary btn-sm" data-testid="scanlog-create"><Plus size={12} /> Product</button></Tooltip>
                <ActionButton size="sm" variant="outline" icon={<PackagePlus size={12} />} onClick={async () => { const d = await erp.commands.purchasing.quickDemand({ code: r.code, qty: r.count }); await erp.commands.scan.resolveLog(r.id, 'demand'); toast({ kind: 'success', title: `Demand note ${d.id}`, detail: `${r.count} × unknown code ${r.code}` }) }}>Demand</ActionButton>
                <button type="button" onClick={() => setMatching(matching === r.id ? null : r.id)} className={cx('btn btn-outline btn-sm', matching === r.id && 'btn-primary')}><Wand2 size={12} /> Match</button>
                <button type="button" onClick={() => erp.commands.scan.resolveLog(r.id, 'dismissed')} className="btn btn-ghost btn-icon-sm text-muted" aria-label="Dismiss"><X size={12} /></button>
              </span>}
              {matching === r.id && <div className="mt-1 flex flex-col gap-1 items-end" data-testid="scanlog-suggestions">{suggestionsFor(r.code).length === 0 && <span className="text-muted">No close match in the catalogue.</span>}{suggestionsFor(r.code).map((sg) => <button key={sg.product.sku} type="button" onClick={async () => { await erp.commands.scan.attach(r.code, sg.product.sku, r.id); setMatching(null); toast({ kind: 'success', title: 'Barcode attached', detail: `${r.code} → ${sg.product.sku}` }) }} className="panel px-2 py-1 text-start flex items-center gap-2 hover:border-primary/40"><Link2 size={11} className="text-muted" /><SkuRef sku={sg.product.sku} name={sg.product.name} size="sm" link={false} /><span className="text-2xs text-muted">{sg.reason}</span></button>)}</div>}
              </td>
            </tr>)}</tbody></table>
        </div>
      </AsyncState>
      {create && <ProductForm open sku={undefined} initial={{ barcodes: [create.code] }} onClose={() => setCreate(null)} onSaved={async (sku) => { await erp.commands.scan.resolveLog(create.logId, 'created', sku); toast({ kind: 'success', title: 'Product created from scan', detail: `${create.code} → ${sku}` }) }} />}
    </Section>
  )
}
