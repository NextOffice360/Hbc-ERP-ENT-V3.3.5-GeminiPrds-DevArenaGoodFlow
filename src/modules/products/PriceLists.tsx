import { useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { cx, fmtPKR } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { usePolicies } from '@/services/policiesContext'
import { PRICE_CHANNELS, type Product } from '@/services/schemas'
import { channelListPrice, channelNet, marginTone, reversePrice } from '@/services/engines/tax'
import { ActionButton, Badge, DataAwareTable, NumberInput, Toggle, useToast } from '@/components/primitives'
import { useHiddenField } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'

/** Channel price matrix: list price per channel (markup or override) with net margin after fees + tax; bulk re-price to target margin. */
export function PriceLists({ products }: { products: Product[] }) {
  const t = useT()
  const erp = useErp()
  const toast = useToast()
  const { policies } = usePolicies()
  const { openDrawer } = useWorkspace()
  const hidden = useHiddenField()
  const [showNet, setShowNet] = useState(true)
  const [target, setTarget] = useState(policies.pricing.marginTargetPct)
  const [selected, setSelected] = useState<string[]>([])
  const channels = PRICE_CHANNELS.filter((k) => policies.pricing.channels[k]?.enabled)
  const columns = useMemo<ColumnDef<Product, unknown>[]>(() => [
    { accessorKey: 'sku', header: t('f.sku'), size: 130, meta: { sticky: true, csv: { text: true } }, cell: ({ row }) => <Num className="font-medium">{row.original.sku}</Num> },
    { accessorKey: 'name', header: t('f.name'), size: 260 },
    { accessorKey: 'cost', header: t('f.cost'), size: 90, meta: { align: 'end', sensitive: 'cost' }, cell: ({ row }) => <Num>{fmtPKR(row.original.avgCost ?? row.original.cost)}</Num> },
    { accessorKey: 'retail', header: t('f.retail'), size: 90, meta: { align: 'end' }, cell: ({ row }) => <Num className="font-medium">{fmtPKR(row.original.retail)}</Num> },
    ...channels.map<ColumnDef<Product, unknown>>((k) => ({ id: `ch_${k}`, accessorFn: (p) => channelListPrice(p, k, policies.pricing.channels, policies.pricing.roundTo), header: policies.pricing.channels[k]!.label.replace(' Price', ''), size: 130, meta: { align: 'end', group: 'Channels' }, cell: ({ row }) => { const p = row.original; const price = channelListPrice(p, k, policies.pricing.channels, policies.pricing.roundTo); const n = channelNet(price, p.avgCost ?? p.cost, policies.pricing.channels[k]!, policies.taxProfile); const tone = marginTone(n.netMarginPct, policies.pricing.marginFloorPct, policies.pricing.marginTargetPct); return <span className="flex flex-col items-end leading-tight"><Num className={cx(p.priceOverrides?.[k] !== undefined && 'underline decoration-dotted')} title={p.priceOverrides?.[k] !== undefined ? 'Manual override' : `Retail ${policies.pricing.channels[k]!.markupPct >= 0 ? '+' : ''}${policies.pricing.channels[k]!.markupPct} %`}>{fmtPKR(price)}</Num>{showNet && !hidden('margin') && <Num className={cx('text-2xs', tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-success')}>net {n.netMarginPct.toFixed(0)} % · {fmtPKR(Math.round(n.net))}</Num>}</span> } })),
  ], [t, channels, policies, showNet, hidden])
  const reprice = async (skus: string[]) => {
    let n = 0
    for (const sku of skus) { const p = products.find((x) => x.sku === sku); if (!p) continue; const ov: Record<string, number> = { ...(p.priceOverrides ?? {}) }; for (const k of channels) { const r = policies.pricing.channels[k]!; if (r.commissionPct === 0 && r.paymentFeePct === 0) continue; const px = reversePrice(target, p.avgCost ?? p.cost, r, policies.taxProfile); if (Number.isFinite(px)) ov[k] = Math.max(px, channelListPrice(p, k, policies.pricing.channels, policies.pricing.roundTo)) } await erp.commands.stock.saveProduct({ ...p, priceOverrides: ov }); n++ }
    toast({ kind: 'success', title: `Re-priced ${n} items`, detail: `Marketplace prices raised where net margin was below ${target} %` })
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3 flex-wrap text-xs">
        <Toggle size="sm" checked={showNet} onChange={setShowNet} label="Show net margin after commission, payment fee, provincial tax on fees and e-commerce final tax" />
        <span className="flex-1" />
        <span>Target net margin</span><NumberInput value={target} onChange={setTarget} className="w-20 !min-h-[28px]" /><span>%</span>
        <ActionButton size="sm" variant="outline" disabled={!selected.length} disabledReason="Select rows" confirm={`${selected.length} items`} onClick={() => reprice(selected)}>Re-price selected to target</ActionButton>
        <Badge tone="info">Fee rules: Power Panel → Marketplace fees</Badge>
      </div>
      <DataAwareTable<Product> tableId="price-lists" data={products.filter((p) => p.status === 'ACTIVE')} columns={columns} getRowId={(p) => p.sku} enableSelection selectedIds={selected} onSelectionChange={setSelected} isColumnHidden={hidden} maxHeight="calc(100vh - 330px)" exportFileName="price-lists" onRowClick={(p) => openDrawer('item360', { sku: p.sku, tab: 'prices' })} />
    </div>
  )
}
