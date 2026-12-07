import { useEffect, useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { AlertTriangle, Bot, CheckCircle2, ChevronDown, Clock, Eye, FileText, Plus, RefreshCw, ShoppingCart, Truck, XCircle } from 'lucide-react'
import { cx, fmtDate, fmtDateTime, fmtPKR, fmtRelative } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useDemands, useGRNs, usePOs, useSuppliersLive } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import type { POLine, PurchaseOrder } from '@/services/schemas'
import { ActionButton, Badge, Checkbox, DataAwareTable, Pill, Select, Tabs, useToast } from '@/components/primitives'
import { KpiStatCard, Page, useHiddenField } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'
import { NewPODrawer } from './NewPODrawer'
import {
  getShortages,
  resolveShortage,
  calculateProductMarketStatus,
  type ShortageRecord,
  SHORTAGE_REASONS,
} from '@/services/core/marketIntelligence'
import { ProductMarketBadge } from '@/components/shared/ProductMarketBadge'

/** Purchasing & GRN (UF-06): reorder agent proposals → POs → supplier response → GRN (3-way match) · all policy-driven. */
export default function Purchasing({ params }: { params: Record<string, string> }) {
  const t = useT()
  const erp = useErp()
  const toast = useToast()
  const { policies } = usePolicies()
  const hidden = useHiddenField()
  const { openDrawer } = useWorkspace()
  const pos = usePOs()
  const grns = useGRNs()
  const demands = useDemands()
  const suppliers = useSuppliersLive()

  const [tab, setTab] = useState(params.tab ?? 'pos')
  const [status, setStatus] = useState<string>('all')
  const [shortages, setShortages] = useState<ShortageRecord[]>([])
  const [shortageFilter, setShortageFilter] = useState<'all' | 'open' | 'resolved'>('open')
  const [proposals, setProposals] = useState<Awaited<ReturnType<typeof erp.commands.purchasing.reorderProposal>>>([])
  const [picked, setPicked] = useState<Record<string, Set<string>>>({})
  const [create, setCreate] = useState<{ open: boolean; supplierId?: string; lines?: POLine[]; demandIds?: string[] } | null>(params.new ? { open: true } : null)
  const [showPoFilters, setShowPoFilters] = useState(true)

  const reloadShortages = () => {
    getShortages().then(setShortages)
  }

  useEffect(() => {
    if (params.id) openDrawer('po', { id: params.id })
  }, [params.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    reloadShortages()
  }, [grns.length])

  useEffect(() => {
    if (tab === 'reorder') erp.commands.purchasing.reorderProposal().then(setProposals)
    if (tab === 'shortages') reloadShortages()
  }, [tab, erp.commands])

  const openShortages = useMemo(() => shortages.filter((s) => s.status === 'open'), [shortages])
  const filteredShortages = useMemo(() => {
    if (shortageFilter === 'all') return shortages
    return shortages.filter((s) => s.status === shortageFilter)
  }, [shortages, shortageFilter])

  const rows = useMemo(() => pos.filter((p) => status === 'all' || p.status === status), [pos, status])
  const columns = useMemo<ColumnDef<PurchaseOrder, unknown>[]>(() => [
    { accessorKey: 'id', header: 'PO', size: 110, meta: { sticky: true }, cell: ({ row }) => <span className="flex items-center gap-1"><Num className="font-medium">{row.original.id}</Num>{row.original.aiDraft && <Bot size={12} className="text-accent" />}</span> },
    { accessorKey: 'supplierName', header: t('f.supplier'), size: 200 },
    { accessorKey: 'status', header: t('f.status'), size: 110, cell: ({ row }) => <Badge tone={row.original.status === 'draft' ? 'neutral' : row.original.status === 'sent' ? 'info' : row.original.status === 'accepted' ? 'primary' : row.original.status === 'partial' ? 'warning' : row.original.status === 'received' ? 'success' : 'danger'} dot>{row.original.status}</Badge> },
    { id: 'lines', accessorFn: (p) => p.lines.length, header: 'Lines', size: 70, meta: { align: 'end' } },
    { id: 'qty', accessorFn: (p) => p.lines.reduce((a, l) => a + l.qty, 0), header: 'Qty', size: 70, meta: { align: 'end' } },
    { id: 'received', accessorFn: (p) => p.lines.reduce((a, l) => a + l.received, 0), header: 'Received', size: 90, meta: { align: 'end' } },
    { accessorKey: 'total', header: t('f.total'), size: 120, meta: { align: 'end', sensitive: 'cost', agg: 'sum', format: (v) => <Num>{fmtPKR(v)}</Num> }, cell: ({ row }) => <Num className="font-medium">{fmtPKR(row.original.total)}</Num> },
    { accessorKey: 'eta', header: 'ETA', size: 110, cell: ({ row }) => <Num className={row.original.eta < Date.now() && !['received', 'closed', 'cancelled'].includes(row.original.status) ? 'text-danger' : 'text-muted'}>{fmtDate(row.original.eta)}</Num> },
    { id: 'demands', accessorFn: (p) => p.demandIds.length, header: 'Demands', size: 80, meta: { align: 'end' } },
    { accessorKey: 'createdAt', header: 'Created', size: 120, meta: { csv: { value: (p) => fmtDateTime(p.createdAt) } }, cell: ({ row }) => <Num className="text-muted">{fmtRelative(row.original.createdAt)}</Num> },
  ], [t])

  const openDemands = demands.filter((d) => d.status === 'open')
  const overdue = pos.filter((p) => p.eta < Date.now() && ['sent', 'accepted', 'partial'].includes(p.status))

  // Shortage quick stats
  const shortageStats = useMemo(() => {
    const marketShortCount = openShortages.filter((s) => s.reason === 'market_short').length
    const vendorStockoutCount = openShortages.filter((s) => s.reason === 'vendor_stockout').length
    const damagedCount = openShortages.filter((s) => s.reason === 'transit_damage').length
    const backorderedCount = openShortages.filter((s) => s.reason === 'backordered').length
    return { marketShortCount, vendorStockoutCount, damagedCount, backorderedCount }
  }, [openShortages])

  return (
    <Page
      help="purchasing"
      title={t('nav.purchasing')}
      sub={`Reorder horizon ${policies.inventory.reorderDays} days · PO approval above ${fmtPKR(policies.approvals.rules.find((r) => r.type === 'po_draft')?.minAmount ?? 0)} · costing ${policies.inventory.costingMethod.replace('_', ' ')}`}
      right={
        <button type="button" onClick={() => setCreate({ open: true })} className="btn btn-primary btn-sm" data-testid="new-po">
          <Plus size={14} /> New PO
        </button>
      }
      testId="purchasing"
      kpiCards={
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          <KpiStatCard compact label="Open POs" value={<Num>{pos.filter((p) => ['sent', 'accepted', 'partial'].includes(p.status)).length}</Num>} onClick={() => { setTab('pos'); setStatus('all') }} />
          <KpiStatCard compact label="Overdue ETA" value={<Num>{overdue.length}</Num>} tone="danger" onClick={() => { setTab('pos'); setStatus('sent') }} />
          <KpiStatCard compact label="Open demands" value={<Num>{openDemands.length}</Num>} tone="warning" onClick={() => setTab('reorder')} />
          <KpiStatCard compact label="Short Items" value={<Num>{openShortages.length}</Num>} tone={openShortages.length > 0 ? 'danger' : 'neutral'} onClick={() => setTab('shortages')} />
          <KpiStatCard compact label="On order value" value={<Num>{fmtPKR(pos.filter((p) => ['sent', 'accepted', 'partial'].includes(p.status)).reduce((a, p) => a + p.total, 0))}</Num>} hidden={hidden('cost')} />
        </div>
      }
    >

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'pos', label: 'Purchase orders', count: pos.length },
          { id: 'reorder', label: 'Reorder & demands', count: openDemands.length, tone: 'warning' },
          { id: 'grns', label: 'GRNs', count: grns.length },
          { id: 'shortages', label: 'Short / Missing items', count: openShortages.length, tone: openShortages.length ? 'danger' : 'neutral' },
        ]}
      />

      {tab === 'pos' && (
        <>
          <div className="flex items-center justify-between gap-2">
            {showPoFilters && (
              <div className="flex flex-wrap gap-1.5 flex-1 animate-in fade-in duration-150">
                {['all', 'draft', 'sent', 'accepted', 'partial', 'received', 'cancelled'].map((s) => (
                  <Pill key={s} label={s} value={s === 'all' ? pos.length : pos.filter((p) => p.status === s).length} active={status === s} onClick={() => setStatus(s)} />
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowPoFilters(!showPoFilters)}
              className="btn btn-ghost btn-xs text-muted hover:text-ink gap-1 ms-auto"
              title={showPoFilters ? 'Collapse status filters' : 'Expand status filters'}
            >
              <ChevronDown size={13} className={cx('transition-transform duration-200', !showPoFilters && '-rotate-90 rtl:rotate-90')} />
              <span>{showPoFilters ? 'Hide Filters' : 'Status Filters'}</span>
            </button>
          </div>
          <DataAwareTable<PurchaseOrder>
            tableId="purchase-orders"
            data={rows}
            columns={columns}
            getRowId={(p) => p.id}
            isColumnHidden={hidden}
            maxHeight="calc(100vh - 380px)"
            exportFileName="purchase-orders"
            onRowClick={(p) => openDrawer('po', { id: p.id })}
            rowActions={(p) => [
              { label: 'Open', icon: <Eye size={14} />, onClick: () => openDrawer('po', { id: p.id }) },
              { label: 'Send to supplier', disabled: p.status !== 'draft', onClick: () => erp.commands.purchasing.sendPO(p.id) },
              { label: 'Receive (GRN)', icon: <Truck size={14} />, disabled: !['sent', 'accepted', 'partial'].includes(p.status), onClick: () => openDrawer('po', { id: p.id, tab: 'grn' }) },
              { label: 'Supplier', onClick: () => openDrawer('supplier', { id: p.supplierId }) },
            ]}
            renderContext={(r) => (
              <div className="w-full flex flex-wrap gap-2 items-center p-2.5 bg-surface-2/30 border border-line/50 rounded-hbc-sm text-xs">
                {r.original.lines.slice(0, 5).map((l) => {
                  const mStatus = calculateProductMarketStatus(l.sku, shortages)
                  return (
                    <span key={l.sku} className="inline-flex items-center gap-1">
                      <Badge tone="neutral">{l.qty}× {l.name.split(' ').slice(0, 3).join(' ')}</Badge>
                      {mStatus.status !== 'available' && <ProductMarketBadge status={mStatus.status} shortageCount={mStatus.shortageCount} reasonText={mStatus.reasonText} />}
                    </span>
                  )
                })}
                {r.original.proposal && <Badge tone="warning">Supplier Note: {r.original.proposal.note}</Badge>}
                {r.original.asn && <Badge tone="info">Bilti: #{r.original.asn.biltiNo}</Badge>}
              </div>
            )}
          />
        </>
      )}

      {tab === 'reorder' && (
        <div className="grid lg:grid-cols-2 gap-3">
          <div className="flex flex-col gap-2">
            <div className="font-medium text-sm flex items-center gap-2">
              <Bot size={15} className="text-accent" /> Reorder proposals (velocity × {policies.inventory.reorderDays} days, pack-rounded)
            </div>
            {proposals.length === 0 && <div className="text-xs text-muted card p-4">Nothing below reorder level right now.</div>}
            {proposals.map((g) => {
              const set = picked[g.supplier] ?? new Set(g.lines.map((l) => l.sku))
              return (
                <div key={g.supplier} className="card p-3 text-sm flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium flex-1">{g.supplier}</span>
                    <Badge>{g.lines.length} items</Badge>
                    <Num className="font-semibold">{fmtPKR(g.total)}</Num>
                  </div>
                  <div className="max-h-56 overflow-y-auto flex flex-col gap-1 text-xs">
                    {g.lines.map((l) => {
                      const mStatus = calculateProductMarketStatus(l.sku, shortages)
                      return (
                        <label key={l.sku} className="flex items-center gap-2 py-1 px-1 rounded hover:bg-surface-2">
                          <Checkbox
                            checked={set.has(l.sku)}
                            onChange={(v) =>
                              setPicked({
                                ...picked,
                                [g.supplier]: new Set(v ? [...set, l.sku] : [...set].filter((x) => x !== l.sku)),
                              })
                            }
                          />
                          <div className="flex-1 min-w-0 flex items-center gap-1.5">
                            <span className="truncate">{l.name}</span>
                            <ProductMarketBadge status={mStatus.status} shortageCount={mStatus.shortageCount} reasonText={mStatus.reasonText} />
                          </div>
                          <Num className="shrink-0">{l.qty} × {fmtPKR(l.cost)}</Num>
                        </label>
                      )
                    })}
                  </div>
                  <div className="flex gap-2 items-center">
                    <Select
                      value={g.supplierId ?? ''}
                      onChange={(e) => {
                        const s = suppliers.find((x) => x.id === e.target.value)
                        if (s) g.supplierId = s.id
                      }}
                      placeholder="— pick supplier —"
                      options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
                      className="!min-h-[30px] text-xs flex-1"
                    />
                    <ActionButton
                      size="sm"
                      data-testid={`draft-po-${g.supplier.replace(/\W/g, '')}`}
                      disabled={!g.supplierId && !suppliers.length}
                      onClick={() =>
                        setCreate({
                          open: true,
                          supplierId: g.supplierId ?? suppliers[0]?.id,
                          lines: g.lines.filter((l) => set.has(l.sku)),
                          demandIds: openDemands.filter((d) => d.lines.some((dl) => dl.sku && set.has(dl.sku))).map((d) => d.id),
                        })
                      }
                    >
                      Draft PO
                    </ActionButton>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="flex flex-col gap-2">
            <div className="font-medium text-sm flex items-center gap-2">
              <FileText size={15} /> Open demand notes ({openDemands.length})
            </div>
            {openDemands.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => openDrawer('demand', { id: d.id })}
                className="card p-2 text-start text-xs hover:border-primary/40"
              >
                <div className="flex items-center gap-2">
                  <Num className="font-medium">{d.id}</Num>
                  <span className="flex-1 truncate">{d.customerName}</span>
                  <span className="text-muted">{fmtRelative(d.createdAt)}</span>
                </div>
                <div className="text-muted truncate">{d.lines.map((l) => `${l.qty}× ${l.name}`).join(' · ')}</div>
              </button>
            ))}
            {openDemands.length > 0 && (
              <ActionButton
                variant="outline"
                onClick={() =>
                  setCreate({
                    open: true,
                    lines: openDemands.flatMap((d) =>
                      d.lines.filter((l) => l.sku).map((l) => ({ sku: l.sku!, name: l.name, qty: l.qty, cost: 0, received: 0, short: 0, damaged: 0 }))
                    ),
                    demandIds: openDemands.map((d) => d.id),
                  })
                }
              >
                Draft PO from all open demands
              </ActionButton>
            )}
            {openDemands.some((d) => d.lines.some((l) => l.custom)) && (
              <div className="text-xs text-warning">Custom (non-catalogue) demand lines must be created as products before ordering.</div>
            )}
          </div>
        </div>
      )}

      {tab === 'grns' && (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-head">
                <th className="px-3 py-2 text-start">GRN</th>
                <th className="px-3 py-2 text-start">PO</th>
                <th className="px-3 py-2 text-start">Supplier</th>
                <th className="px-3 py-2 text-end">Good</th>
                <th className="px-3 py-2 text-end">Short</th>
                <th className="px-3 py-2 text-end">Damaged</th>
                <th className="px-3 py-2 text-start">Bill</th>
                <th className="px-3 py-2 text-start">When</th>
              </tr>
            </thead>
            <tbody>
              {grns.map((g) => (
                <tr key={g.id} className="border-t border-line/60 hover:bg-surface-2 cursor-pointer" onClick={() => openDrawer('po', { id: g.poId })}>
                  <td className="px-3 py-1.5 num font-medium">{g.id}</td>
                  <td className="px-3 py-1.5 num">{g.poId}</td>
                  <td className="px-3 py-1.5">{g.supplierName}</td>
                  <td className="px-3 py-1.5 text-end num text-success">{g.lines.reduce((a, l) => a + l.good, 0)}</td>
                  <td className="px-3 py-1.5 text-end num text-warning">{g.lines.reduce((a, l) => a + l.short, 0)}</td>
                  <td className="px-3 py-1.5 text-end num text-danger">{g.lines.reduce((a, l) => a + l.damaged, 0)}</td>
                  <td className="px-3 py-1.5 text-xs">
                    {g.billNo || '—'}
                    {g.ocrConfidence < 1 && <Badge tone="warning" className="ms-1">OCR {Math.round(g.ocrConfidence * 100)}%</Badge>}
                  </td>
                  <td className="px-3 py-1.5 text-xs num text-muted">{fmtDateTime(g.ts)} · {g.user.split(' (')[0]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {grns.length === 0 && <div className="p-6 text-center text-xs text-muted">No goods received yet</div>}
        </div>
      )}

      {tab === 'shortages' && (
        <div className="flex flex-col gap-3" data-testid="shortages-queue-container">
          {/* Quick Summary Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <div className="card p-3 border-line/60 bg-surface-1">
              <div className="text-2xs uppercase tracking-wider text-muted font-semibold">Total Shortages</div>
              <div className="text-xl font-bold mt-1 text-danger flex items-center gap-2">
                <AlertTriangle size={18} />
                <span>{openShortages.length}</span>
              </div>
              <div className="text-2xs text-muted mt-0.5">Awaiting reorder or resolution</div>
            </div>
            <div className="card p-3 border-line/60 bg-surface-1">
              <div className="text-2xs uppercase tracking-wider text-muted font-semibold">Market Short</div>
              <div className="text-xl font-bold mt-1 text-warning flex items-center gap-2">
                <XCircle size={18} />
                <span>{shortageStats.marketShortCount}</span>
              </div>
              <div className="text-2xs text-muted mt-0.5">Unavailable market-wide</div>
            </div>
            <div className="card p-3 border-line/60 bg-surface-1">
              <div className="text-2xs uppercase tracking-wider text-muted font-semibold">Vendor Stockout</div>
              <div className="text-xl font-bold mt-1 text-primary flex items-center gap-2">
                <Clock size={18} />
                <span>{shortageStats.vendorStockoutCount}</span>
              </div>
              <div className="text-2xs text-muted mt-0.5">Supplier ran out of stock</div>
            </div>
            <div className="card p-3 border-line/60 bg-surface-1">
              <div className="text-2xs uppercase tracking-wider text-muted font-semibold">Damaged in Transit</div>
              <div className="text-xl font-bold mt-1 text-danger flex items-center gap-2">
                <Truck size={18} />
                <span>{shortageStats.damagedCount}</span>
              </div>
              <div className="text-2xs text-muted mt-0.5">Carrier claim / replacement required</div>
            </div>
          </div>

          {/* Action Bar & Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(['open', 'all', 'resolved'] as const).map((f) => (
                <Pill
                  key={f}
                  label={f === 'open' ? 'Open Queue' : f === 'all' ? 'All Shortages' : 'Resolved'}
                  value={f === 'open' ? openShortages.length : f === 'all' ? shortages.length : shortages.filter((s) => s.status === 'resolved').length}
                  active={shortageFilter === f}
                  onClick={() => setShortageFilter(f)}
                />
              ))}
            </div>
            {openShortages.length > 0 && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  const uniqueSuppliers = [...new Set(openShortages.map((s) => s.supplierId))]
                  setCreate({
                    open: true,
                    supplierId: uniqueSuppliers[0] || suppliers[0]?.id,
                    lines: openShortages.map((s) => ({
                      sku: s.sku,
                      name: s.name,
                      qty: s.shortQty,
                      cost: 0,
                      received: 0,
                      short: 0,
                      damaged: 0,
                    })),
                  })
                }}
              >
                <ShoppingCart size={13} /> Draft Reorder PO for All Shortages ({openShortages.length})
              </button>
            )}
          </div>

          {/* Shortages Table */}
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-head">
                  <th className="px-3 py-2 text-start">Shortage ID</th>
                  <th className="px-3 py-2 text-start">Original PO</th>
                  <th className="px-3 py-2 text-start">Product</th>
                  <th className="px-3 py-2 text-start">Supplier</th>
                  <th className="px-3 py-2 text-end">Ordered</th>
                  <th className="px-3 py-2 text-end">Recv</th>
                  <th className="px-3 py-2 text-end">Short Qty</th>
                  <th className="px-3 py-2 text-start">Reason</th>
                  <th className="px-3 py-2 text-start">Status</th>
                  <th className="px-3 py-2 text-start">Date</th>
                  <th className="px-3 py-2 text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredShortages.map((s) => {
                  const reasonMeta = SHORTAGE_REASONS[s.reason] || { label: s.reason, desc: '' }
                  return (
                    <tr key={s.id} className="border-t border-line/60 hover:bg-surface-2">
                      <td className="px-3 py-2 num font-mono text-2xs text-muted">{s.id}</td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => openDrawer('po', { id: s.poId })}
                          className="font-medium text-primary hover:underline num"
                        >
                          {s.poId}
                        </button>
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-xs flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDrawer('item360', { sku: s.sku })}
                            className="hover:underline text-start"
                          >
                            {s.name}
                          </button>
                          <ProductMarketBadge status={s.reason === 'market_short' ? 'market_short' : 'available'} shortageCount={1} />
                        </div>
                        <div className="text-2xs text-muted font-mono">{s.sku}</div>
                      </td>
                      <td className="px-3 py-2 text-xs">{s.supplierName}</td>
                      <td className="px-3 py-2 text-end num text-xs">{s.orderedQty}</td>
                      <td className="px-3 py-2 text-end num text-xs text-success">{s.receivedQty}</td>
                      <td className="px-3 py-2 text-end num font-semibold text-danger">{s.shortQty}</td>
                      <td className="px-3 py-2">
                        <Badge
                          tone={
                            s.reason === 'market_short'
                              ? 'danger'
                              : s.reason === 'vendor_stockout'
                              ? 'warning'
                              : s.reason === 'transit_damage'
                              ? 'danger'
                              : 'info'
                          }
                        >
                          {reasonMeta.label}
                        </Badge>
                      </td>
                      <td className="px-3 py-2">
                        <Badge tone={s.status === 'open' ? 'danger' : s.status === 'resolved' ? 'success' : 'neutral'} dot>
                          {s.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-xs text-muted num">{fmtRelative(s.ts)}</td>
                      <td className="px-3 py-2 text-end">
                        <div className="flex items-center justify-end gap-1">
                          {s.status === 'open' && (
                            <>
                              <button
                                type="button"
                                className="btn btn-ghost btn-xs text-success hover:bg-success/10"
                                title="Resolve shortage"
                                onClick={async () => {
                                  await resolveShortage(s.id, 'Resolved manually')
                                  reloadShortages()
                                  toast({ kind: 'success', title: 'Shortage reconciled' })
                                }}
                              >
                                <CheckCircle2 size={13} /> Resolve
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline btn-xs"
                                title="Draft reorder PO"
                                onClick={() => {
                                  setCreate({
                                    open: true,
                                    supplierId: s.supplierId,
                                    lines: [{ sku: s.sku, name: s.name, qty: s.shortQty, cost: 0, received: 0, short: 0, damaged: 0 }],
                                  })
                                }}
                              >
                                Reorder
                              </button>
                            </>
                          )}
                          {s.status === 'resolved' && (
                            <span className="text-2xs text-muted flex items-center gap-1">
                              <CheckCircle2 size={12} className="text-success" /> Reconciled
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {filteredShortages.length === 0 && (
              <div className="p-8 text-center text-xs text-muted flex flex-col items-center gap-2">
                <CheckCircle2 size={24} className="text-success/60" />
                <span>No outstanding shortages in this view. All ordered goods have been fulfilled!</span>
              </div>
            )}
          </div>
        </div>
      )}

      {create?.open && (
        <NewPODrawer
          supplierId={create.supplierId}
          lines={create.lines}
          demandIds={create.demandIds}
          onClose={() => setCreate(null)}
          onCreated={(id) => {
            toast({ kind: 'success', title: `PO ${id} drafted` })
            openDrawer('po', { id })
          }}
        />
      )}
    </Page>
  )
}
