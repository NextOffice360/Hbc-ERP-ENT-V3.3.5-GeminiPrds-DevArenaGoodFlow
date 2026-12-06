import { useEffect, useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { ArrowLeftRight, Calculator, ChevronDown, ClipboardCheck, Eye, ListChecks, Package, Pencil, Plus, Printer, Tag, TrendingUp, Barcode, Layers, MapPin, Boxes, Banknote } from 'lucide-react'
import { cx, fmtDateTime, fmtPct, fmtPKR, marginPct } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useAllProducts, useBranches, useErp } from '@/services/ErpContext'
import { usePolicies } from '@/services/policiesContext'
import type { Product } from '@/services/schemas'
import { effectiveWholesale } from '@/services/engines/tax'
import { ActionButton, ActionGuardModal, Badge, CopyableValue, DataAwareTable, Field, Input, PKR, Pill, Select, Tabs, ZoomableImage, useToast, type MenuItem } from '@/components/primitives'
import { primaryImage } from '@/lib/productImage'
import { Page, useHiddenField, needs, useRecency, RecencyMark } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'
import { ProductForm } from './ProductForm'
import { StockTake } from './StockTake'
import { PriceLists } from './PriceLists'
import { MovementsLedger } from './MovementsLedger'
import QuickCalc from './QuickCalc'
import { AdjustTransferModal } from './StockModals'
import { LabelPrintModal } from '../studios/LabelPrintModal'
import { getShortages, calculateProductMarketStatus, type ShortageRecord } from '@/services/core/marketIntelligence'
import { ProductMarketBadge } from '@/components/shared/ProductMarketBadge'

type Filter = 'all' | 'in' | 'low' | 'out' | 'nobarcode' | 'anomaly' | 'draft' | 'dead' | 'incoming'
/** Products & Stock workspace (UF-07/08): KPI pills filter the table; tabs for stock take, price lists, ledger, calculator. */
export default function Products({ params }: { params: Record<string, string> }) {
  const t = useT()
  const erp = useErp()
  const toast = useToast()
  const { policies } = usePolicies()
  const { openDrawer } = useWorkspace()
  const recency = useRecency()
  const hidden = useHiddenField()
  const all = useAllProducts()
  const branches = useBranches()
  const [tab, setTab] = useState(params.tab ?? 'catalogue')
  const [tag, setTag] = useState(params.tag ?? '')
  const [filter, setFilter] = useState<Filter>((params.filter as Filter) ?? 'all')
  const [selected, setSelected] = useState<string[]>([])
  const [form, setForm] = useState<{ open: boolean; sku?: string }>({ open: !!params.new })
  const [bulk, setBulk] = useState(false)
  const [labels, setLabels] = useState(false)
  const [stockModal, setStockModal] = useState<{ kind: 'adjust' | 'transfer'; skus: string[] } | null>(null)
  const [flash, setFlash] = useState<Set<string>>(new Set())
  const [shortages, setShortages] = useState<ShortageRecord[]>([])
  const [showProductFilters, setShowProductFilters] = useState(true)
  useEffect(() => { getShortages().then(setShortages) }, [])
  useEffect(() => { if (params.sku) openDrawer('item360', { sku: params.sku }) }, [params.sku]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (params.tab) setTab(params.tab); if (params.filter) setFilter(params.filter as Filter); if (params.tag !== undefined) setTag(params.tag) }, [params.tab, params.filter, params.tag])
  const low = policies.inventory.lowStockThreshold
  const total = (p: Product) => Object.values(p.stock).reduce((a, b) => a + b, 0)
  const rows = all.data ?? []
  const counts = useMemo(() => ({ all: rows.length, in: rows.filter((p) => total(p) > (p.reorderLevel || low)).length, low: rows.filter((p) => total(p) > 0 && total(p) <= (p.reorderLevel || low)).length, out: rows.filter((p) => total(p) <= 0 && p.status === 'ACTIVE').length, nobarcode: rows.filter((p) => p.barcodes.length === 0).length, anomaly: rows.filter((p) => p.flags.some((f) => ['wholesale_gt_retail', 'cost_gt_wholesale', 'zero_price', 'incomplete'].includes(f)) && !p.anomalyReviewed).length, draft: rows.filter((p) => p.status !== 'ACTIVE').length, dead: 0, incoming: rows.filter((p) => p.incoming > 0).length }), [rows, low])
  const data = useMemo(() => rows.filter((p) => { if (tag && !p.tags.includes(tag)) return false; const n = total(p); switch (filter) { case 'in': return n > (p.reorderLevel || low); case 'low': return n > 0 && n <= (p.reorderLevel || low); case 'out': return n <= 0 && p.status === 'ACTIVE'; case 'nobarcode': return p.barcodes.length === 0; case 'anomaly': return p.flags.some((f) => ['wholesale_gt_retail', 'cost_gt_wholesale', 'zero_price', 'incomplete'].includes(f)) && !p.anomalyReviewed; case 'draft': return p.status !== 'ACTIVE'; case 'incoming': return p.incoming > 0; default: return true } }), [rows, filter, low, tag])
  const tagCounts = useMemo(() => { const m = new Map<string, number>(); for (const p of rows) for (const tg of p.tags) m.set(tg, (m.get(tg) ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]) }, [rows])
  const branchIds = (branches.data ?? []).map((b) => b.id)
  const meaning = policies.dataInterpretation.legacyWholesaleMeaning

  const columns = useMemo<ColumnDef<Product, unknown>[]>(() => [
    { id: 'image', accessorFn: (p) => p.images[0] ?? '', header: '', size: 44, enableSorting: false, meta: { group: 'Core', label: 'Image', filter: false, csv: { skip: true } }, cell: ({ row }) => <ZoomableImage src={primaryImage(row.original)} images={row.original.images} size={30} title={row.original.name} rounded="rounded" /> },
    { accessorKey: 'sku', header: t('f.sku'), size: 150, meta: { sticky: true, group: 'Core', csv: { text: true }, icon: <Barcode size={12} /> }, cell: ({ row }) => <CopyableValue value={row.original.sku} kind="sku" className="font-medium" /> },
    { id: 'barcode', accessorFn: (p) => p.barcodes[0] ?? '', header: t('f.barcode'), size: 140, meta: { group: 'Core', csv: { text: true } }, cell: ({ row }) => row.original.barcodes[0] ? <CopyableValue value={row.original.barcodes[0]} kind="id" /> : <span className="text-muted/50">—</span> },
    { accessorKey: 'name', header: t('f.name'), size: 300, meta: { group: 'Core', icon: <Package size={12} /> }, cell: ({ row }) => <span className="flex items-center gap-1.5 min-w-0"><span className="truncate">{row.original.name}</span><RecencyMark updatedAt={row.original.updatedAt} label={false} />{row.original.status !== 'ACTIVE' && <Badge tone="neutral">{row.original.status.toLowerCase()}</Badge>}{policies.dataInterpretation.anomalyBadgeVisible && !row.original.anomalyReviewed && row.original.flags.includes('wholesale_gt_retail') && <Badge tone="warning" title={`Legacy wholesale above retail · interpreted as "${meaning}" (Power Panel → Data)`}>WS&gt;RT</Badge>}{row.original.flags.includes('zero_price') && <Badge tone="danger">no price</Badge>}{row.original.flags.includes('cost_gt_wholesale') && <Badge tone="danger">cost&gt;WS</Badge>}</span> },
    { accessorKey: 'brand', header: t('f.brand'), size: 110, meta: { group: 'Attributes', icon: <Tag size={12} /> } },
    { accessorKey: 'category', header: t('f.category'), size: 150, meta: { group: 'Attributes', icon: <Layers size={12} /> } },
    { accessorKey: 'lineItem', header: 'Line', size: 110, meta: { group: 'Attributes', defaultHidden: true } },
    { id: 'tags', accessorFn: (p) => p.tags.join(', '), header: 'Tags', size: 160, meta: { group: 'Attributes', filter: 'text' }, cell: ({ row }) => <span className="flex gap-1 flex-wrap">{row.original.tags.map((tg) => <button key={tg} type="button" onClick={(e) => { e.stopPropagation(); setTag(tag === tg ? '' : tg) }} className={cx('chip', tag === tg ? 'bg-accent text-white' : 'bg-accent/10 text-accent')}>#{tg}</button>)}</span> },
    { accessorKey: 'supplier', header: t('f.supplier'), size: 150, meta: { group: 'Attributes', defaultHidden: true } },
    { accessorKey: 'madeIn', header: t('f.madeIn'), size: 90, meta: { group: 'Attributes', defaultHidden: true } },
    { accessorKey: 'rack', header: t('f.rack'), size: 80, meta: { group: 'Stock', icon: <MapPin size={12} /> }, cell: ({ row }) => <Badge tone="info"><Num>{row.original.rack || '—'}</Num></Badge> },
    ...branchIds.map<ColumnDef<Product, unknown>>((b) => ({ id: `stock_${b}`, accessorFn: (p) => p.stock[b] ?? 0, header: b.toUpperCase(), size: 70, meta: { group: 'Stock', align: 'end', defaultHidden: b !== erp.session.branchId && b !== 'wh' }, cell: ({ getValue }) => { const v = getValue() as number; return <Num className={cx('font-semibold', v <= 0 ? 'text-danger' : v <= low ? 'text-warning' : '')}>{v}</Num> } })),
    { id: 'stockTotal', accessorFn: total, header: t('f.available'), size: 90, meta: { group: 'Stock', align: 'end', title: 'All branches', agg: 'sum', icon: <Boxes size={12} /> }, cell: ({ row }) => <Num>{total(row.original)}</Num> },
    { accessorKey: 'reserved', header: t('f.reserved'), size: 80, meta: { group: 'Stock', align: 'end', defaultHidden: true, agg: 'sum' }, cell: ({ row }) => <Num>{row.original.reserved}</Num> },
    { accessorKey: 'incoming', header: t('f.incoming'), size: 80, meta: { group: 'Stock', align: 'end', defaultHidden: true, agg: 'sum' }, cell: ({ row }) => <Num>{row.original.incoming}</Num> },
    { id: 'status', accessorFn: (p) => (total(p) <= 0 ? 'out' : total(p) <= (p.reorderLevel || low) ? 'low' : 'in'), header: t('f.status'), size: 90, meta: { group: 'Stock' }, cell: ({ getValue }) => { const s = getValue() as string; return <Badge tone={s === 'in' ? 'success' : s === 'low' ? 'warning' : 'danger'} dot>{s === 'in' ? t('s.inStock') : s === 'low' ? t('s.low') : t('s.out')}</Badge> } },
    { accessorKey: 'cost', header: t('f.cost'), size: 100, meta: { group: 'Sensitive', align: 'end', sensitive: 'cost' }, cell: ({ row }) => <PKR value={row.original.avgCost ?? row.original.cost} /> },
    { accessorKey: 'retail', header: t('f.retail'), size: 100, meta: { group: 'Prices', align: 'end', agg: 'avg', format: (v) => <PKR value={Math.round(v)} />, icon: <Banknote size={12} /> }, cell: ({ row }) => <PKR value={row.original.retail} className="font-medium" /> },
    { id: 'wholesale', accessorFn: (p) => effectiveWholesale(p, meaning), header: t('f.wholesale'), size: 110, meta: { group: 'Prices', align: 'end' }, cell: ({ row }) => <PKR value={effectiveWholesale(row.original, meaning)} className={row.original.flags.includes('wholesale_gt_retail') ? 'text-warning' : ''} /> },
    { id: 'margin', accessorFn: (p) => marginPct(p.retail, p.avgCost ?? p.cost), header: t('f.margin'), size: 80, meta: { group: 'Sensitive', align: 'end', sensitive: 'margin' }, cell: ({ getValue }) => { const m = getValue() as number; return <Num className={m < policies.pricing.marginFloorPct ? 'text-danger' : m < policies.pricing.marginTargetPct ? 'text-warning' : 'text-success'}>{fmtPct(m)}</Num> } },
    { id: 'stockValue', accessorFn: (p) => (p.avgCost ?? p.cost) * total(p), header: t('f.stockValue'), size: 110, meta: { group: 'Sensitive', align: 'end', sensitive: 'stockValue', defaultHidden: true, agg: 'sum', format: (v) => <PKR value={v} /> }, cell: ({ getValue }) => <PKR value={getValue() as number} /> },
    { accessorKey: 'updatedAt', header: 'Updated', size: 150, meta: { group: 'Core', defaultHidden: true, csv: { value: (p) => fmtDateTime(p.updatedAt) } }, cell: ({ row }) => <Num className="text-muted">{fmtDateTime(row.original.updatedAt)}</Num> },
    ...policies.customFields.filter((f) => f.entity === 'product' && f.showInTable).map<ColumnDef<Product, unknown>>((f) => ({ id: `cf_${f.id}`, accessorFn: (p) => p.custom?.[f.id] ?? '', header: f.label, size: 120, meta: { group: 'Custom fields' } })),
  ], [t, branchIds, erp.session.branchId, low, policies, meaning])
  const rowActions = (p: Product): MenuItem[] => [
    { label: 'Item 360°', icon: <Eye size={14} />, onClick: () => openDrawer('item360', { sku: p.sku }) },
    { label: 'Edit', icon: <Pencil size={14} />, onClick: () => setForm({ open: true, sku: p.sku }), disabled: !erp.can('products.edit'), sub: !erp.can('products.edit') ? needs('products.edit') : undefined },
    { label: 'Adjust stock', icon: <ClipboardCheck size={14} />, onClick: () => setStockModal({ kind: 'adjust', skus: [p.sku] }), disabled: !erp.can('stock.adjust'), sub: !erp.can('stock.adjust') ? needs('stock.adjust') : undefined },
    { label: 'Transfer', icon: <ArrowLeftRight size={14} />, onClick: () => setStockModal({ kind: 'transfer', skus: [p.sku] }), disabled: !erp.can('stock.transfer'), sub: !erp.can('stock.transfer') ? needs('stock.transfer') : undefined },
    { label: 'Print label', icon: <Tag size={14} />, onClick: () => { setSelected([p.sku]); setLabels(true) } },
    { divider: true, label: '' },
    { label: 'Sell at counter', onClick: () => window.dispatchEvent(new CustomEvent('hbc:scan-add', { detail: [{ item: { id: p.sku }, qty: 1 }] })) },
  ]
  const flashRows = (ids: string[]) => { setFlash(new Set(ids)); window.setTimeout(() => setFlash(new Set()), 1700) }
  const pills: [Filter, string, number, 'neutral' | 'success' | 'warning' | 'danger' | 'info'][] = [['all', 'All', counts.all, 'neutral'], ['in', t('s.inStock'), counts.in, 'success'], ['low', t('s.low'), counts.low, 'warning'], ['out', t('s.out'), counts.out, 'danger'], ['incoming', 'Incoming', counts.incoming, 'info'], ['nobarcode', 'No barcode', counts.nobarcode, 'neutral'], ['anomaly', 'Price anomalies', counts.anomaly, 'warning'], ['draft', 'Draft / inactive', counts.draft, 'neutral']]
  return (
    <Page help="products" ai={{ screen: 'products', title: 'Products', rows: rows.slice(0, 2000).map((r) => ({ category: r.category, brand: r.brand, status: r.status, retail: r.retail, stock: Object.values(r.stock).reduce((a, b) => a + b, 0) })), columns: ['category', 'brand', 'status', 'retail', 'stock'] }} title={t('nav.products')} sub={`${rows.length} SKUs · ${policies.inventory.costingMethod.replace('_', ' ')} costing · legacy wholesale read as "${meaning}"`} right={<><button type="button" onClick={() => setForm({ open: true })} className="btn btn-primary btn-sm" disabled={!erp.can('products.edit')} data-testid="new-product"><Plus size={14} /> New product</button><button type="button" onClick={() => setStockModal({ kind: 'transfer', skus: selected })} className="btn btn-outline btn-sm"><ArrowLeftRight size={14} /> Transfer</button></>} testId="products">
      <Tabs active={tab} onChange={setTab} tabs={[{ id: 'catalogue', label: 'Catalogue', icon: <Package size={14} /> }, { id: 'stocktake', label: 'Stock take', icon: <ListChecks size={14} /> }, { id: 'prices', label: 'Price lists', icon: <Tag size={14} /> }, { id: 'ledger', label: 'Movements', icon: <TrendingUp size={14} /> }, { id: 'calc', label: 'Margin calculator', icon: <Calculator size={14} /> }]} />
      {tab === 'catalogue' && <>
        <div className="flex items-center justify-between gap-2">
          {showProductFilters && (
            <div className="flex flex-wrap gap-2 items-center flex-1 animate-in fade-in duration-150">
              {pills.map(([id, label, n, tone]) => (
                <Pill key={id} label={label} value={n} tone={tone} active={filter === id} onClick={() => setFilter(id)} />
              ))}
              {tagCounts.length > 0 && (
                <span className="flex gap-1 flex-wrap items-center ms-2" data-testid="tag-pills">
                  <span className="text-2xs text-muted uppercase tracking-wide">Tags</span>
                  {tagCounts.slice(0, 12).map(([tg, n]) => (
                    <button
                      key={tg}
                      type="button"
                      onClick={() => setTag(tag === tg ? '' : tg)}
                      className={cx(
                        'chip',
                        tag === tg ? 'bg-accent text-white' : 'bg-accent/10 text-accent hover:bg-accent/20'
                      )}
                    >
                      #{tg} <Num>{n}</Num>
                    </button>
                  ))}
                  {tag && (
                    <button type="button" onClick={() => setTag('')} className="text-xs text-muted hover:text-danger">
                      clear
                    </button>
                  )}
                </span>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowProductFilters(!showProductFilters)}
            className="btn btn-ghost btn-xs text-muted hover:text-ink gap-1 ms-auto"
            title={showProductFilters ? 'Collapse category filters' : 'Expand category filters'}
          >
            <ChevronDown size={13} className={cx('transition-transform duration-200', !showProductFilters && '-rotate-90 rtl:rotate-90')} />
            <span>{showProductFilters ? 'Hide Filters' : 'Filter Tags'}</span>
          </button>
        </div>
        <DataAwareTable<Product> tableId="products" data={data} columns={columns} getRowId={(p) => p.sku} rowClassName={(p) => recency.rowClass(undefined, p.updatedAt)} isLoading={all.isLoading} isFetching={all.isFetching} enableSelection selectedIds={selected} onSelectionChange={setSelected} isColumnHidden={hidden} flashIds={flash} maxHeight="calc(100vh - 300px)" exportFileName="haseeb-products" onRowClick={(p) => openDrawer('item360', { sku: p.sku })} rowActions={rowActions}
          quickActions={(p) => <button type="button" onClick={() => openDrawer('item360', { sku: p.sku })} className="btn btn-ghost btn-icon-sm" title="Item 360°"><Eye size={14} /></button>}
          renderContext={(row) => {
            const mStatus = calculateProductMarketStatus(row.original.sku, shortages, row.original)
            return (
              <div className="w-full flex flex-wrap gap-2 items-center p-2.5 bg-surface-2/30 border border-line/50 rounded-hbc-sm text-xs">
                <Badge tone="neutral">{row.original.lineItem}</Badge>
                <Badge tone="primary">{row.original.category}</Badge>
                {mStatus.status !== 'available' && (
                  <ProductMarketBadge status={mStatus.status} shortageCount={mStatus.shortageCount} reasonText={mStatus.reasonText} />
                )}
                {row.original.fitment.slice(0, 3).map((f) => <Badge key={f} tone="info">{f}</Badge>)}
                <span className="num">Barcodes: {row.original.barcodes.length ? row.original.barcodes.join(', ') : 'none'}</span>
                <span className="num">Pack ×{row.original.packSize} · min {row.original.minOrderQty} · reorder {row.original.reorderLevel}</span>
                {row.original.alternates.length > 0 && <span className="num">Alt: {row.original.alternates.join(', ')}</span>}
                <span>{row.original.stockSource === 'csv' ? 'Stock from POS export' : row.original.stockSource === 'count' ? 'Counted' : 'Demo stock'}</span>
              </div>
            )
          }}
          bulkActions={({ ids, clear }) => <>
            <button type="button" onClick={() => setBulk(true)} className="btn btn-outline btn-sm"><Pencil size={13} /> Bulk edit</button>
            <button type="button" onClick={() => setLabels(true)} className="btn btn-outline btn-sm"><Printer size={13} /> Print labels</button>
            <button type="button" onClick={() => setStockModal({ kind: 'transfer', skus: ids })} className="btn btn-outline btn-sm"><ArrowLeftRight size={13} /> Transfer</button>
            <ActionButton size="sm" variant="outline" onClick={async () => { await erp.commands.stock.bulkPatch(ids, { anomalyReviewed: true }); flashRows(ids); clear() }}>Mark anomalies reviewed</ActionButton>
          </>} />
      </>}
      {tab === 'stocktake' && <StockTake />}
      {tab === 'prices' && <PriceLists products={rows} />}
      {tab === 'ledger' && <MovementsLedger />}
      {tab === 'calc' && <div className="card p-4 max-w-4xl"><QuickCalc /></div>}
      <ProductForm open={form.open} sku={form.sku} onClose={() => setForm({ open: false })} onSaved={(sku) => { flashRows([sku]); toast({ kind: 'success', title: 'Product saved', detail: sku }) }} />
      <BulkEditModal open={bulk} skus={selected} onClose={() => setBulk(false)} onDone={(ids) => { flashRows(ids); setSelected([]) }} />
      <LabelPrintModal open={labels} skus={selected} onClose={() => setLabels(false)} />
      {stockModal && <AdjustTransferModal kind={stockModal.kind} skus={stockModal.skus} onClose={() => setStockModal(null)} onDone={(ids) => flashRows(ids)} />}
    </Page>
  )
}

function BulkEditModal({ open, skus, onClose, onDone }: { open: boolean; skus: string[]; onClose: () => void; onDone: (ids: string[]) => void }) {
  const t = useT(); const erp = useErp(); const toast = useToast()
  const [p, setP] = useState<{ rack: string; status: string; supplier: string; category: string; reorderLevel: number | ''; taxTreatment: string }>({ rack: '', status: '', supplier: '', category: '', reorderLevel: '', taxTreatment: '' })
  const dirty = Object.values(p).some((v) => v !== '' && v !== undefined)
  const close = () => { setP({ rack: '', status: '', supplier: '', category: '', reorderLevel: '', taxTreatment: '' }); onClose() }
  return (
    <ActionGuardModal open={open} onClose={close} title={`Bulk edit · ${skus.length} ${t('m.items')}`} subtitle="Only filled fields change" size="sm" dirty={dirty}
      footer={<><button type="button" onClick={close} className="btn btn-ghost">{t('a.cancel')}</button><ActionButton disabled={!dirty || !skus.length} disabledReason={!skus.length ? 'Select rows first' : 'Fill at least one field'} confirm={`${skus.length} items`} onClick={async () => { const patch: Partial<Product> = {}; if (p.rack) patch.rack = p.rack; if (p.status) patch.status = p.status as Product['status']; if (p.supplier) patch.supplier = p.supplier; if (p.category) patch.category = p.category; if (p.reorderLevel !== '') patch.reorderLevel = Number(p.reorderLevel); if (p.taxTreatment) patch.taxTreatment = p.taxTreatment as Product['taxTreatment']; const n = await erp.commands.stock.bulkPatch(skus, patch); toast({ kind: 'success', title: `Updated ${n} items` }); onDone(skus); close() }}>Apply</ActionButton></>}>
      <div className="flex flex-col gap-3">
        <Field label={t('f.rack')}><Input value={p.rack} onChange={(e) => setP({ ...p, rack: e.target.value })} placeholder="— keep —" /></Field>
        <Field label={t('f.status')}><Select value={p.status} onChange={(e) => setP({ ...p, status: e.target.value })} placeholder="— keep —" options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }, { value: 'DRAFT', label: 'Draft' }]} /></Field>
        <Field label={t('f.supplier')}><Input value={p.supplier} onChange={(e) => setP({ ...p, supplier: e.target.value })} placeholder="— keep —" /></Field>
        <Field label={t('f.category')}><Input value={p.category} onChange={(e) => setP({ ...p, category: e.target.value })} placeholder="— keep —" /></Field>
        <Field label="Reorder level"><Input type="number" value={p.reorderLevel} onChange={(e) => setP({ ...p, reorderLevel: e.target.value === '' ? '' : Number(e.target.value) })} placeholder="— keep —" /></Field>
        <Field label="Tax treatment"><Select value={p.taxTreatment} onChange={(e) => setP({ ...p, taxTreatment: e.target.value })} placeholder="— keep —" options={[{ value: 'standard', label: 'Standard rate' }, { value: 'reduced', label: 'Reduced rate' }, { value: 'third_schedule', label: 'Third Schedule (MRP)' }, { value: 'exempt', label: 'Exempt' }, { value: 'zero', label: 'Zero-rated' }]} /></Field>
      </div>
    </ActionGuardModal>
  )
}
