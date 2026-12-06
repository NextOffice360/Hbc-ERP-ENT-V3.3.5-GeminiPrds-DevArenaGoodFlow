import { useMemo, useState } from 'react'
import type { ColumnDef, Row, SortingState } from '@tanstack/react-table'
import { Eye, Pencil, Printer, Tag } from 'lucide-react'
import { cx, fmtDateTime, fmtPct, marginPct } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useAllProducts, useBranches, useBulkPatchProducts, useProduct, useProductsPage, useUpsertProduct } from '@/services/ErpContext'
import type { Product } from '@/services/schemas'
import { ActionButton, ActionGuardModal, Badge, CopyableValue, DataAwareTable, Field, Input, PKR, QuickViewDrawer, Segmented, Select, useToast, type MenuItem } from '@/components/primitives'

type Mode = 'client' | 'server'
const ROLE_HIDDEN: Record<string, Set<string>> = { owner: new Set(), cashier: new Set(['cost', 'margin', 'stockValue']) }

export function TableDemo() {
  const t = useT()
  const toast = useToast()
  const [mode, setMode] = useState<Mode>('client')
  const [role, setRole] = useState<'owner' | 'cashier'>('owner')
  const [q, setQ] = useState('')
  const [sorting, setSorting] = useState<SortingState>([])
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(50)
  const [selected, setSelected] = useState<string[]>([])
  const [flash, setFlash] = useState<Set<string>>(new Set())
  const [viewSku, setViewSku] = useState<string | null>(null)
  const [bulkOpen, setBulkOpen] = useState(false)
  const all = useAllProducts()
  const paged = useProductsPage({ q, page, perPage, sort: sorting }, mode === 'server')
  const branches = useBranches()
  const bulkPatch = useBulkPatchProducts()
  const low = 5
  const branchIds = (branches.data ?? []).map((b) => b.id)
  const total = (p: Product) => Object.values(p.stock).reduce((a, b) => a + b, 0)

  const columns = useMemo<ColumnDef<Product, unknown>[]>(() => [
    { accessorKey: 'sku', header: t('f.sku'), size: 150, meta: { sticky: true, group: 'Core', csv: { text: true } }, cell: ({ row }) => <CopyableValue value={row.original.sku} kind="sku" className="font-medium" /> },
    { id: 'barcode', accessorFn: (p) => p.barcodes[0] ?? '', header: t('f.barcode'), size: 140, meta: { group: 'Core', csv: { text: true } }, cell: ({ row }) => row.original.barcodes[0] ? <CopyableValue value={row.original.barcodes[0]} kind="id" /> : <span className="text-muted/50">—</span> },
    { accessorKey: 'name', header: t('f.name'), size: 300, meta: { group: 'Core' }, cell: ({ row }) => <span className="flex items-center gap-1.5 min-w-0"><span className="truncate">{row.original.name}</span>{row.original.flags.includes('wholesale_gt_retail') && <Badge tone="warning" title="Wholesale above retail in the POS export">WS&gt;RT</Badge>}{row.original.flags.includes('zero_price') && <Badge tone="danger">no price</Badge>}</span> },
    { accessorKey: 'brand', header: t('f.brand'), size: 110, meta: { group: 'Attributes' } },
    { accessorKey: 'category', header: t('f.category'), size: 150, meta: { group: 'Attributes' } },
    { accessorKey: 'subCategory', header: t('f.subCategory'), size: 130, meta: { group: 'Attributes', defaultHidden: true } },
    { accessorKey: 'supplier', header: t('f.supplier'), size: 150, meta: { group: 'Attributes', defaultHidden: true } },
    { accessorKey: 'madeIn', header: t('f.madeIn'), size: 90, meta: { group: 'Attributes', defaultHidden: true } },
    { accessorKey: 'rack', header: t('f.rack'), size: 80, meta: { group: 'Stock' }, cell: ({ row }) => <Badge><Num>{row.original.rack || '—'}</Num></Badge> },
    { id: 'stockMain', accessorFn: (p) => p.stock.main ?? 0, header: 'Main', size: 80, meta: { group: 'Stock', align: 'end' }, cell: ({ row }) => { const v = row.original.stock.main ?? 0; return <Num className={cx('font-semibold', v <= 0 ? 'text-danger' : v <= low ? 'text-warning' : '')}>{v}</Num> } },
    { id: 'stockTotal', accessorFn: total, header: t('f.available'), size: 90, meta: { group: 'Stock', align: 'end', title: 'All branches' }, cell: ({ row }) => <Num>{total(row.original)}</Num> },
    { id: 'status', accessorFn: (p) => (total(p) <= 0 ? 'out' : total(p) <= low ? 'low' : 'in'), header: t('f.status'), size: 90, meta: { group: 'Stock' }, cell: ({ getValue }) => { const s = getValue() as string; return <Badge tone={s === 'in' ? 'success' : s === 'low' ? 'warning' : 'danger'} dot>{s === 'in' ? t('s.inStock') : s === 'low' ? t('s.low') : t('s.out')}</Badge> } },
    { accessorKey: 'cost', header: t('f.cost'), size: 100, meta: { group: 'Sensitive', align: 'end', sensitive: 'cost' }, cell: ({ row }) => <PKR value={row.original.cost} /> },
    { accessorKey: 'retail', header: t('f.retail'), size: 100, meta: { group: 'Prices', align: 'end' }, cell: ({ row }) => <PKR value={row.original.retail} className="font-medium" /> },
    { accessorKey: 'wholesale', header: t('f.wholesale'), size: 110, meta: { group: 'Prices', align: 'end' }, cell: ({ row }) => <PKR value={row.original.wholesale} className={row.original.flags.includes('wholesale_gt_retail') ? 'text-warning' : ''} /> },
    { id: 'margin', accessorFn: (p) => marginPct(p.retail, p.cost), header: t('f.margin'), size: 80, meta: { group: 'Sensitive', align: 'end', sensitive: 'margin' }, cell: ({ getValue }) => { const m = getValue() as number; return <Num className={m < 8 ? 'text-danger' : m < 18 ? 'text-warning' : 'text-success'}>{fmtPct(m)}</Num> } },
    { id: 'stockValue', accessorFn: (p) => p.cost * total(p), header: t('f.stockValue'), size: 110, meta: { group: 'Sensitive', align: 'end', sensitive: 'stockValue', defaultHidden: true }, cell: ({ getValue }) => <PKR value={getValue() as number} /> },
    { accessorKey: 'updatedAt', header: 'Updated', size: 150, meta: { group: 'Core', defaultHidden: true, csv: { value: (p) => fmtDateTime(p.updatedAt) } }, cell: ({ row }) => <Num className="text-muted">{fmtDateTime(row.original.updatedAt)}</Num> },
  ], [t])

  const rowActions = (p: Product): MenuItem[] => [
    { label: 'Quick view', icon: <Eye size={14} />, onClick: () => setViewSku(p.sku) },
    { label: 'Edit (bulk modal)', icon: <Pencil size={14} />, onClick: () => { setSelected([p.sku]); setBulkOpen(true) } },
    { label: 'Print label', icon: <Tag size={14} />, onClick: () => toast({ kind: 'info', title: 'Label queued', detail: p.sku }) },
  ]
  const data = mode === 'client' ? all.data ?? [] : paged.data?.data ?? []
  const flashRows = (ids: string[]) => { setFlash(new Set(ids)); window.setTimeout(() => setFlash(new Set()), 1700) }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 flex-wrap text-xs">
        <Segmented size="sm" value={mode} onChange={(m) => { setMode(m); setPage(1) }} options={[{ value: 'client', label: 'Client mode · all rows virtualized' }, { value: 'server', label: 'Server mode · adapter paginates' }]} />
        <Segmented size="sm" value={role} onChange={setRole} options={[{ value: 'owner', label: t('role.owner') }, { value: 'cashier', label: `${t('role.cashier')} · cost hidden` }]} />
        <span className="text-muted">Hidden Sensitive Fields are removed from the column set, picker and CSV — not masked.</span>
      </div>
      <DataAwareTable<Product>
        tableId="bench-products" data={data} columns={columns} getRowId={(p) => p.sku}
        isLoading={mode === 'client' ? all.isLoading : paged.isLoading} isFetching={mode === 'client' ? all.isFetching : paged.isFetching}
        total={mode === 'server' ? paged.data?.total : undefined}
        manual={mode === 'server' ? { sorting: true, filtering: true, pagination: true } : undefined}
        sorting={mode === 'server' ? sorting : undefined} onSortingChange={mode === 'server' ? setSorting : undefined}
        globalFilter={mode === 'server' ? q : undefined} onGlobalFilterChange={mode === 'server' ? (v) => { setQ(v); setPage(1) } : undefined}
        page={page} perPage={perPage} onPageChange={setPage} onPerPageChange={(n) => { setPerPage(n); setPage(1) }}
        enableSelection selectedIds={selected} onSelectionChange={(ids) => setSelected(ids)}
        isColumnHidden={(k) => ROLE_HIDDEN[role]!.has(k)}
        flashIds={flash} maxHeight={560} exportFileName="haseeb-products" onRowClick={(p) => setViewSku(p.sku)}
        rowActions={rowActions} quickActions={(p) => <button type="button" onClick={() => setViewSku(p.sku)} className="btn btn-ghost btn-icon-sm" title="Quick view"><Eye size={14} /></button>}
        renderExpanded={(row) => <BranchStock p={row.original} branchIds={branchIds} />}
        renderContext={(row) => <><Badge>{row.original.lineItem}</Badge><Badge>{row.original.category}</Badge>{row.original.subCategory && <Badge>{row.original.subCategory}</Badge>}{row.original.madeIn && <Badge>Made in {row.original.madeIn}</Badge>}<span className="num">Barcodes: {row.original.barcodes.length ? row.original.barcodes.join(', ') : 'none'}</span><span className="num">Pack ×{row.original.packSize}</span><span>{row.original.stockSource === 'csv' ? 'Stock from POS export' : 'Demo stock'}</span></>}
        bulkActions={({ ids, clear }) => <>
          <button type="button" onClick={() => setBulkOpen(true)} className="btn btn-outline btn-sm"><Pencil size={13} /> Bulk edit</button>
          <button type="button" onClick={() => { toast({ kind: 'info', title: `${ids.length} labels queued` }); clear() }} className="btn btn-outline btn-sm"><Printer size={13} /> Print labels</button>
        </>}
      />
      <ProductQuickView sku={viewSku} onClose={() => setViewSku(null)} />
      <BulkEditModal open={bulkOpen} skus={selected} onClose={() => setBulkOpen(false)} onDone={(ids) => { flashRows(ids); setSelected([]) }} patch={(skus, patch) => bulkPatch.mutateAsync({ skus, patch })} />
    </div>
  )
}

function BranchStock({ p, branchIds }: { p: Product; branchIds: string[] }) {
  const ids = branchIds.length ? branchIds : Object.keys(p.stock)
  return (
    <div className="grid sm:grid-cols-3 gap-2 text-sm">
      {ids.map((b) => <div key={b} className="panel p-2 flex items-center justify-between"><span className="text-xs text-muted uppercase">{b}</span><Num className={cx('text-lg font-semibold', (p.stock[b] ?? 0) <= 0 && 'text-danger')}>{p.stock[b] ?? 0}</Num></div>)}
      <div className="sm:col-span-3 flex gap-1 flex-wrap text-xs text-muted"><span>Alternates:</span>{p.alternates.length ? p.alternates.map((a) => <Badge key={a} tone="info"><Num>{a}</Num></Badge>) : <span>none</span>}<span className="ms-auto">Reorder level <Num>{p.reorderLevel}</Num> · min order <Num>{p.minOrderQty}</Num></span></div>
    </div>
  )
}

function ProductQuickView({ sku, onClose }: { sku: string | null; onClose: () => void }) {
  const t = useT()
  const toast = useToast()
  const { data: p } = useProduct(sku)
  const upsert = useUpsertProduct()
  const [note, setNote] = useState('')
  const [rack, setRack] = useState<string | null>(null)
  const [nested, setNested] = useState(false)
  const dirty = note.length > 0 || (rack !== null && rack !== p?.rack)
  const close = () => { setNote(''); setRack(null); onClose() }
  return (
    <>
      <QuickViewDrawer open={!!sku} onClose={close} title={p?.name ?? sku ?? ''} subtitle={p ? <span className="flex items-center gap-2"><CopyableValue value={p.sku} kind="sku" />{p.barcodes[0] && <CopyableValue value={p.barcodes[0]} kind="id" />}<Badge tone="info">{p.brand || p.category}</Badge></span> : undefined} dirty={dirty} width="md"
        footer={<><button type="button" onClick={() => setNested(true)} className="btn btn-outline btn-sm">Open stacked drawer</button><span className="flex-1" /><ActionButton size="sm" disabled={!dirty} disabledReason="Change the rack or add a note first" onClick={async () => { if (p) await upsert.mutateAsync({ ...p, rack: rack ?? p.rack }); toast({ kind: 'success', title: 'Saved', detail: note ? `Note: ${note}` : `Rack → ${rack}` }); setNote(''); setRack(null) }}>{t('a.save')}</ActionButton></>}>
        {p && (
          <div className="flex flex-col gap-4 text-sm">
            <div className="grid grid-cols-3 gap-2"><div className="panel p-2"><div className="label">{t('f.retail')}</div><PKR value={p.retail} className="text-lg font-semibold" /></div><div className="panel p-2"><div className="label">{t('f.wholesale')}</div><PKR value={p.wholesale} className="text-lg font-semibold" /></div><div className="panel p-2"><div className="label">{t('f.available')}</div><Num className="text-lg font-semibold">{Object.values(p.stock).reduce((a, b) => a + b, 0)}</Num></div></div>
            <dl className="grid grid-cols-[140px_1fr] gap-x-3 gap-y-1.5 text-t-md">{([[t('f.category'), p.category], [t('f.subCategory'), p.subCategory], [t('f.brand'), p.brand], [t('f.madeIn'), p.madeIn], [t('f.supplier'), p.supplier], [t('f.unit'), `${p.unit}${p.packSize > 1 ? ` · pack of ${p.packSize}` : ''}`]] as const).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className={cx(!v && 'text-muted/50')}>{v || '—'}</dd></div>)}</dl>
            <Field label={t('f.rack')}><Input value={rack ?? p.rack} onChange={(e) => setRack(e.target.value)} /></Field>
            <Field label="Internal note (dirty-guard demo)" hint="Type anything, then press Esc or click outside — the drawer asks before discarding."><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Move to rack B4 after audit" /></Field>
          </div>
        )}
      </QuickViewDrawer>
      <QuickViewDrawer open={nested} onClose={() => setNested(false)} index={1} width="sm" title="Stacked drawer" subtitle="Second level · Esc closes only the top-most"><div className="text-sm text-muted">Nested drawers offset by 14 px per level so the parent stays visible. Shift-related content (movements, chat, audit) will live here in later milestones.</div></QuickViewDrawer>
    </>
  )
}

function BulkEditModal({ open, skus, onClose, onDone, patch }: { open: boolean; skus: string[]; onClose: () => void; onDone: (ids: string[]) => void; patch: (skus: string[], p: Partial<Product>) => Promise<number> }) {
  const t = useT()
  const toast = useToast()
  const [rack, setRack] = useState('')
  const [status, setStatus] = useState('')
  const dirty = !!rack || !!status
  const close = () => { setRack(''); setStatus(''); onClose() }
  return (
    <ActionGuardModal open={open} onClose={close} title={`Bulk edit · ${skus.length} ${t('m.items')}`} subtitle="Only filled fields change · Esc / outside click is guarded while you have edits" size="sm" dirty={dirty}
      footer={<><button type="button" onClick={close} className="btn btn-ghost">{t('a.cancel')}</button><ActionButton disabled={!dirty || !skus.length} disabledReason={!skus.length ? 'Select rows first' : 'Fill at least one field'} confirm={`${skus.length} items`} onClick={async () => { const p: Partial<Product> = {}; if (rack) p.rack = rack; if (status) p.status = status as Product['status']; const n = await patch(skus, p); toast({ kind: 'success', title: `Updated ${n} items`, detail: Object.keys(p).join(', ') }); onDone(skus); close() }}>Apply</ActionButton></>}>
      <div className="flex flex-col gap-3">
        <Field label={t('f.rack')}><Input value={rack} onChange={(e) => setRack(e.target.value)} placeholder="— keep —" /></Field>
        <Field label={t('f.status')}><Select value={status} onChange={(e) => setStatus(e.target.value)} placeholder="— keep —" options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }, { value: 'DRAFT', label: 'Draft' }]} /></Field>
      </div>
    </ActionGuardModal>
  )
}

export type { Row }
