import { useMemo } from 'react'
import { PackagePlus, TrendingDown, TrendingUp } from 'lucide-react'
import { cx } from '@/lib/format'
import { Num } from '@/i18n'
import { useErpOptional } from '@/services/ErpContext'
import { useDemands, useMovements, useSuppliersLive } from '@/services/live'
import { usePoliciesOptional } from '@/services/policiesContext'
import { replenishmentAdvice } from '@/services/engines/replenishment'
import type { Product } from '@/services/schemas'
import { ActionButton } from '@/components/primitives/ActionButton'
import { useToastOptional } from '@/components/primitives/Toast'
import { InfoHint } from '@/components/primitives/Tooltip'
import { StatusBadge } from './status'

/** Replenishment advice for one product (RAW-10 §5) · explainable numbers + one-click demand note / PO draft. */
export function ReplenishCard({ product, compact }: { product: Product; compact?: boolean }) {
  const erp = useErpOptional()
  const pol = usePoliciesOptional()?.policies
  const toast = useToastOptional()
  const moves = useMovements(product.sku, 400)
  const suppliers = useSuppliersLive()
  const demands = useDemands()
  const supplier = useMemo(() => suppliers.find((s) => s.name === product.supplier || s.id === product.supplier) ?? null, [suppliers, product.supplier])
  const openDemand = useMemo(() => demands.filter((d) => d.status === 'open' || d.status === 'ordered').reduce((a, d) => a + d.lines.filter((l) => l.sku === product.sku && l.status === 'open').reduce((x, l) => x + l.qty, 0), 0), [demands, product.sku])
  const a = useMemo(() => replenishmentAdvice(product, moves, supplier, { openDemand, policy: pol?.inventory.replenishment }), [product, moves, supplier, openDemand, pol])
  const status = a.status === 'out' ? 'critical' : a.status === 'reorder' ? 'warning' : a.status === 'low' ? 'warning' : a.status === 'dead' ? 'notice' : 'success'
  const label = { out: 'Out — order now', reorder: 'Reorder point reached', low: 'Low', dead: 'Dead stock', ok: 'Healthy' }[a.status]
  const canOrder = !!erp && erp.can('po.create')
  return (
    <div className={cx('panel p-3 flex flex-col gap-2 text-sm', compact && 'p-2')} data-testid="replenish-card" data-status={a.status}>
      <div className="flex items-center gap-2"><PackagePlus size={14} className="text-muted" /><span className="font-medium">Replenishment</span><StatusBadge status={status} size="xs">{label}</StatusBadge><span className="flex-1" /><InfoHint title="How this is calculated" text="Daily demand = 60 % of the last 30 days + 40 % of the last 90 days (policy). Reorder point = demand × lead days + safety stock. Suggested = demand × (lead + cover days) + safety − available − incoming + open demand, rounded up to the minimum order quantity." /></div>
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 text-center text-xs">
        {[['Available', a.available], ['Incoming', a.incoming], ['Demand/day', a.velocity.toFixed(2)], ['Cover (days)', a.daysOfCover ?? '—'], ['Reorder at', a.reorderPoint], ['Suggest', a.suggestedQty]].map(([k, v]) => <div key={String(k)} className="rounded-hbc-sm bg-surface px-1 py-1"><div className="text-muted truncate">{k}</div><Num className={cx('font-semibold text-sm', k === 'Suggest' && a.suggestedQty > 0 && 'text-primary')}>{String(v)}</Num></div>)}
      </div>
      <ul className="text-xs text-muted flex flex-col gap-0.5">{a.reasons.map((r) => <li key={r} className="flex items-start gap-1.5">{/^sells/.test(r) ? <TrendingUp size={11} className="mt-0.5 shrink-0" /> : <TrendingDown size={11} className="mt-0.5 shrink-0 opacity-0" />}<span>{r}</span></li>)}</ul>
      {a.suggestedQty > 0 && erp && <div className="flex gap-2 flex-wrap">
        <ActionButton size="sm" variant="outline" data-testid="replenish-demand" onClick={async () => { const d = await erp.commands.purchasing.quickDemand({ sku: product.sku, qty: a.suggestedQty, note: `Replenishment · ${a.reasons[0] ?? ''}` }); toast({ kind: 'success', title: `Demand note ${d.id}`, detail: `${a.suggestedQty} × ${product.name}` }) }}>Demand note · {a.suggestedQty}</ActionButton>
        <ActionButton size="sm" disabled={!canOrder} disabledReason="Needs po.create" data-testid="replenish-po" onClick={async () => { const po = await erp.commands.purchasing.draftPOFor([{ sku: product.sku, qty: a.suggestedQty }]); toast({ kind: 'success', title: `PO draft ${po.id}`, detail: `${supplier?.name ?? (product.supplier || 'Supplier to confirm')} · ${a.suggestedQty} × ${product.sku}` }) }}>Draft PO · {a.suggestedQty}</ActionButton>
      </div>}
    </div>
  )
}
