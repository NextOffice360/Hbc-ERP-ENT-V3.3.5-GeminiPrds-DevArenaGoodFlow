import { useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { BarChart3, Download, Eye, FileText, Mail, TrendingUp, Users, Wallet } from 'lucide-react'
import { cx, fmtDate, fmtDateTime, fmtPKR } from '@/lib/format'
import { toCSV, downloadText } from '@/lib/csv'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useCustomersLive, useOrders, useProductsLive, useRecentSales, useShifts } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import type { Customer, Sale } from '@/services/schemas'
import { ActionButton, Badge, DataAwareTable, Select, Tabs, Toggle, useToast } from '@/components/primitives'
import { KpiStatCard, Page, useHiddenField } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'

type Range = 'today' | '7d' | '30d' | 'month' | '90d'
const since = (r: Range) => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  if (r === 'today') return d.getTime()
  if (r === 'month') { d.setDate(1); return d.getTime() }
  return d.getTime() - (r === '7d' ? 6 : r === '30d' ? 29 : 89) * 86400000
}

interface ProfitRow {
  id: string
  line: string
  qty: number
  rev: number
  cost: number
  profit: number
  margin: number
}

interface ItemRow {
  sku: string
  name: string
  qty: number
  rev: number
  profit: number
  cost: number
}

interface AgingRow {
  id: string
  name: string
  company: string
  phone: string
  b0: number
  b31: number
  b61: number
  b90: number
  total: number
}

/**
 * Enterprise Reports & Analytics v3 (RAW-21).
 * Features full DataAwareTable grids across all report categories with:
 * - Configurable column visibility (Show/Hide Columns picker)
 * - Multi-column sorting with Shift+click
 * - Per-column filtering and global search
 * - Excel / Card layout options and responsive density
 * - Summary aggregate totals row (Σ)
 * - CSV and PDF export
 * - Direct row click-through to Item 360°, Customer 360°, and Sale receipts.
 */
export default function Reports({ params }: { params: Record<string, string> }) {
  const t = useT()
  const erp = useErp()
  const toast = useToast()
  const { policies, set } = usePolicies()
  const hidden = useHiddenField()
  const { openDrawer } = useWorkspace()

  const [tab, setTab] = useState(params.tab ?? 'sales')
  const [range, setRange] = useState<Range>('30d')

  const sales = useRecentSales(5000)
  const products = useProductsLive()
  const customers = useCustomersLive()
  const orders = useOrders()
  const shifts = useShifts(300)

  const from = since(range)
  const rows = useMemo(() => sales.filter((s) => s.ts >= from && s.type === 'sale' && s.status === 'completed'), [sales, from])
  const revenue = rows.reduce((a, s) => a + s.total, 0)
  const profit = rows.reduce((a, s) => a + s.lines.reduce((x, l) => x + (l.price - l.cost) * l.qty - l.discount, 0), 0)

  const byDay = useMemo(() => {
    const m = new Map<string, { rev: number; n: number; profit: number }>()
    for (const s of rows) {
      const k = fmtDate(s.ts)
      const r = m.get(k) ?? { rev: 0, n: 0, profit: 0 }
      r.rev += s.total
      r.n++
      r.profit += s.lines.reduce((x, l) => x + (l.price - l.cost) * l.qty - l.discount, 0)
      m.set(k, r)
    }
    return [...m.entries()]
  }, [rows])

  const byCat = useMemo<ProfitRow[]>(() => {
    const m = new Map<string, { rev: number; qty: number; profit: number; cost: number }>()
    const pm = new Map(products.map((p) => [p.sku, p]))
    for (const s of rows) {
      for (const l of s.lines) {
        const k = pm.get(l.sku)?.lineItem || 'Other'
        const r = m.get(k) ?? { rev: 0, qty: 0, profit: 0, cost: 0 }
        const lineRev = l.qty * l.price - l.discount
        const lineProfit = (l.price - l.cost) * l.qty - l.discount
        r.rev += lineRev
        r.qty += l.qty
        r.cost += l.cost * l.qty
        r.profit += lineProfit
        m.set(k, r)
      }
    }
    return [...m.entries()].map(([k, v]) => ({
      id: k,
      line: k,
      qty: v.qty,
      rev: v.rev,
      cost: v.cost,
      profit: v.profit,
      margin: v.rev > 0 ? (v.profit / v.rev) * 100 : 0,
    })).sort((a, b) => b.rev - a.rev)
  }, [rows, products])

  const byStaff = useMemo(() => {
    const m = new Map<string, { rev: number; n: number; disc: number }>()
    for (const s of rows) {
      const r = m.get(s.user) ?? { rev: 0, n: 0, disc: 0 }
      r.rev += s.total
      r.n++
      r.disc += s.discount
      m.set(s.user, r)
    }
    return [...m.entries()].sort((a, b) => b[1].rev - a[1].rev)
  }, [rows])

  const byMethod = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of rows) for (const p of s.payments) m.set(p.method, (m.get(p.method) ?? 0) + p.amount)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [rows])

  const stockValue = products.reduce((a, p) => a + (p.avgCost ?? p.cost) * Object.values(p.stock).reduce((x, y) => x + y, 0), 0)

  const topItems = useMemo<ItemRow[]>(() => {
    const m = new Map<string, { name: string; qty: number; rev: number; profit: number; cost: number }>()
    for (const s of rows) {
      for (const l of s.lines) {
        const r = m.get(l.sku) ?? { name: l.name, qty: 0, rev: 0, profit: 0, cost: 0 }
        r.qty += l.qty
        r.rev += l.qty * l.price - l.discount
        r.cost += l.cost * l.qty
        r.profit += (l.price - l.cost) * l.qty - l.discount
        m.set(l.sku, r)
      }
    }
    return [...m.entries()].map(([sku, v]) => ({
      sku,
      name: v.name,
      qty: v.qty,
      rev: v.rev,
      cost: v.cost,
      profit: v.profit,
    })).sort((a, b) => b.rev - a.rev).slice(0, 100)
  }, [rows])

  const agingRows = useMemo<AgingRow[]>(() => {
    return [...customers]
      .filter((c) => c.khataBalance > 0)
      .map((c) => ({
        id: c.id,
        name: c.name,
        company: c.company || c.name,
        phone: c.phone,
        b0: c.aging.b0,
        b31: c.aging.b31,
        b61: c.aging.b61,
        b90: c.aging.b90,
        total: c.khataBalance,
      }))
      .sort((a, b) => b.total - a.total)
  }, [customers])

  /* ── Column Definitions for Reports DataAwareTables ── */

  // 1. Detailed Sales Invoices
  const salesColumns = useMemo<ColumnDef<Sale, unknown>[]>(() => [
    { accessorKey: 'ts', header: 'Date & Time', size: 150, meta: { sticky: true, csv: { value: (s) => fmtDateTime(s.ts) } }, cell: ({ row }) => <Num className="text-muted">{fmtDateTime(row.original.ts)}</Num> },
    { accessorKey: 'no', header: 'Invoice #', size: 130, meta: { sticky: true }, cell: ({ row }) => <span className="font-mono font-medium text-primary">{row.original.no}</span> },
    { accessorKey: 'customerName', header: 'Customer', size: 180, cell: ({ row }) => <span className="font-medium text-ink truncate">{row.original.customerName}</span> },
    { accessorKey: 'user', header: 'Cashier / Staff', size: 130 },
    { id: 'linesCount', accessorFn: (s) => s.lines.reduce((a, l) => a + l.qty, 0), header: 'Items Qty', size: 90, meta: { align: 'end', agg: 'sum' }, cell: ({ getValue }) => <Num>{Number(getValue()).toLocaleString()}</Num> },
    { id: 'paymentMethod', accessorFn: (s) => s.payments.map((p) => p.method).join(', '), header: 'Payment', size: 100, cell: ({ row }) => <div className="flex gap-1 flex-wrap">{row.original.payments.map((p) => <Badge key={p.method} tone={p.method === 'cash' ? 'neutral' : p.method === 'khata' ? 'warning' : 'info'}>{p.method}</Badge>)}</div> },
    { accessorKey: 'subtotal', header: 'Subtotal', size: 110, meta: { align: 'end', agg: 'sum', format: (v) => fmtPKR(v) }, cell: ({ row }) => <Num>{fmtPKR(row.original.subtotal)}</Num> },
    { accessorKey: 'discount', header: 'Discount', size: 100, meta: { align: 'end', agg: 'sum', format: (v) => fmtPKR(v) }, cell: ({ row }) => row.original.discount > 0 ? <Num className="text-warning">-{fmtPKR(row.original.discount)}</Num> : <span className="text-muted">—</span> },
    { accessorKey: 'salesTax', header: 'Sales Tax', size: 100, meta: { align: 'end', agg: 'sum', format: (v) => fmtPKR(v), defaultHidden: true }, cell: ({ row }) => <Num>{fmtPKR(row.original.salesTax)}</Num> },
    { accessorKey: 'total', header: 'Total (Rs)', size: 120, meta: { align: 'end', agg: 'sum', format: (v) => fmtPKR(v) }, cell: ({ row }) => <span className="font-semibold text-ink num">{fmtPKR(row.original.total)}</span> },
  ], [])

  // 2. Category / Line Profitability
  const profitColumns = useMemo<ColumnDef<ProfitRow, unknown>[]>(() => [
    { accessorKey: 'line', header: 'Product Line / Category', size: 220, meta: { sticky: true } },
    { accessorKey: 'qty', header: 'Qty Sold', size: 110, meta: { align: 'end', agg: 'sum' }, cell: ({ row }) => <Num>{row.original.qty.toLocaleString()}</Num> },
    { accessorKey: 'rev', header: 'Gross Revenue', size: 140, meta: { align: 'end', agg: 'sum', format: (v) => fmtPKR(v) }, cell: ({ row }) => <Num className="font-medium">{fmtPKR(row.original.rev)}</Num> },
    { accessorKey: 'cost', header: 'Cost (COGS)', size: 130, meta: { align: 'end', agg: 'sum', format: (v) => fmtPKR(v), sensitive: 'cost' }, cell: ({ row }) => <Num className="text-muted">{fmtPKR(row.original.cost)}</Num> },
    { accessorKey: 'profit', header: 'Gross Profit', size: 130, meta: { align: 'end', agg: 'sum', format: (v) => fmtPKR(v), sensitive: 'profit' }, cell: ({ row }) => <Num className="font-semibold text-success">{fmtPKR(row.original.profit)}</Num> },
    { accessorKey: 'margin', header: 'Profit Margin %', size: 120, meta: { align: 'end', agg: 'avg', format: (v) => `${v.toFixed(1)} %`, sensitive: 'margin' }, cell: ({ row }) => <span className={cx('num font-medium', row.original.margin < policies.pricing.marginFloorPct ? 'text-danger' : 'text-success')}>{row.original.margin.toFixed(1)} %</span> },
  ], [policies.pricing.marginFloorPct])

  // 3. Top Moving Items
  const itemsColumns = useMemo<ColumnDef<ItemRow, unknown>[]>(() => [
    { accessorKey: 'sku', header: 'SKU Code', size: 130, meta: { sticky: true }, cell: ({ row }) => <span className="font-mono text-primary font-medium">{row.original.sku}</span> },
    { accessorKey: 'name', header: 'Product Name', size: 260, cell: ({ row }) => <span className="font-medium text-ink truncate block">{row.original.name}</span> },
    { accessorKey: 'qty', header: 'Units Sold', size: 100, meta: { align: 'end', agg: 'sum' }, cell: ({ row }) => <Num className="font-semibold">{row.original.qty.toLocaleString()}</Num> },
    { accessorKey: 'rev', header: 'Total Revenue', size: 140, meta: { align: 'end', agg: 'sum', format: (v) => fmtPKR(v) }, cell: ({ row }) => <Num className="font-medium">{fmtPKR(row.original.rev)}</Num> },
    { accessorKey: 'profit', header: 'Net Profit', size: 130, meta: { align: 'end', agg: 'sum', format: (v) => fmtPKR(v), sensitive: 'profit' }, cell: ({ row }) => <Num className="text-success font-medium">{fmtPKR(row.original.profit)}</Num> },
  ], [])

  // 4. Khata Aging
  const agingColumns = useMemo<ColumnDef<AgingRow, unknown>[]>(() => [
    { accessorKey: 'company', header: 'Customer / Shop', size: 220, meta: { sticky: true } },
    { accessorKey: 'phone', header: 'Phone', size: 130, cell: ({ row }) => <Num className="text-muted">{row.original.phone || '—'}</Num> },
    { accessorKey: 'b0', header: '0–30 Days', size: 110, meta: { align: 'end', agg: 'sum', format: (v) => fmtPKR(v) }, cell: ({ row }) => <Num>{fmtPKR(row.original.b0)}</Num> },
    { accessorKey: 'b31', header: '31–60 Days', size: 110, meta: { align: 'end', agg: 'sum', format: (v) => fmtPKR(v) }, cell: ({ row }) => <Num>{fmtPKR(row.original.b31)}</Num> },
    { accessorKey: 'b61', header: '61–90 Days', size: 110, meta: { align: 'end', agg: 'sum', format: (v) => fmtPKR(v) }, cell: ({ row }) => <Num className="text-warning">{fmtPKR(row.original.b61)}</Num> },
    { accessorKey: 'b90', header: '90+ Days', size: 110, meta: { align: 'end', agg: 'sum', format: (v) => fmtPKR(v) }, cell: ({ row }) => <Num className="text-danger font-medium">{fmtPKR(row.original.b90)}</Num> },
    { accessorKey: 'total', header: 'Total Khata', size: 130, meta: { align: 'end', agg: 'sum', format: (v) => fmtPKR(v) }, cell: ({ row }) => <span className="font-bold text-ink num">{fmtPKR(row.original.total)}</span> },
  ], [])

  const exportCsv = (name: string, data: Record<string, string | number>[]) => {
    if (!data.length) return
    const cols = Object.keys(data[0]!).map((k) => ({ key: k, label: k, get: (r: Record<string, string | number>) => r[k] }))
    downloadText(`${name}-${range}.csv`, toCSV(data, cols))
    toast({ kind: 'success', title: 'CSV exported', detail: `${data.length} rows · UTF-8 BOM` })
  }

  const max = Math.max(1, ...byDay.map(([, v]) => v.rev))

  return (
    <Page
      title={t('nav.reports')}
      sub="Live analytics from local data · Full DataAwareTable grid with column customization, sorting, filtering & exports · Sensitive fields RBAC protected"
      right={
        <div className="flex items-center gap-2">
          <Select
            value={range}
            onChange={(e) => setRange(e.target.value as Range)}
            options={[
              { value: 'today', label: 'Today' },
              { value: '7d', label: 'Last 7 days' },
              { value: '30d', label: 'Last 30 days' },
              { value: 'month', label: 'This month' },
              { value: '90d', label: 'Last 90 days' },
            ]}
            className="!w-auto !min-h-[32px] text-xs"
            data-testid="report-range-select"
          />
        </div>
      }
      testId="reports"
    >
      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2" data-testid="report-kpis">
        <KpiStatCard compact label="Revenue" value={<Num>{fmtPKR(revenue)}</Num>} sub={`${rows.length} bills`} tone="success" />
        <KpiStatCard compact label="Gross profit" value={<Num>{fmtPKR(profit)}</Num>} sub={revenue ? `${((profit / revenue) * 100).toFixed(1)} %` : ''} hidden={hidden('profit')} />
        <KpiStatCard compact label="Avg bill" value={<Num>{fmtPKR(rows.length ? revenue / rows.length : 0)}</Num>} />
        <KpiStatCard compact label="Stock value" value={<Num>{fmtPKR(stockValue)}</Num>} hidden={hidden('stockValue')} />
        <KpiStatCard compact label="Receivable" value={<Num>{fmtPKR(customers.reduce((a, c) => a + Math.max(0, c.khataBalance), 0))}</Num>} tone="warning" />
      </div>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'sales', label: 'Detailed Sales' },
          { id: 'profit', label: 'Profit & Margins' },
          { id: 'items', label: 'Top Moving Items' },
          { id: 'stock', label: 'Stock Value' },
          { id: 'aging', label: 'Khata Aging' },
          { id: 'channels', label: 'Channels' },
          { id: 'staff', label: 'Staff & Shifts' },
          { id: 'tax', label: 'Tax Annex-C' },
          { id: 'schedule', label: 'Schedules' },
        ]}
      />

      {/* Tab 1: Detailed Sales Analytics with Trend and Interactive DataAwareTable */}
      {tab === 'sales' && (
        <div className="flex flex-col gap-4">
          <div className="card p-3 flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">Daily Revenue Trend ({range})</span>
              <div className="flex items-center gap-2 flex-wrap">
                {byMethod.map(([m, v]) => (
                  <Badge key={m} tone="neutral" className="!text-2xs">
                    {m}: <Num className="font-medium ms-1">{fmtPKR(v)}</Num>
                  </Badge>
                ))}
              </div>
            </div>
            <div className="flex items-end gap-1 h-32 pt-2 border-t border-line/40">
              {byDay.slice(-31).map(([d, v]) => (
                <div
                  key={d}
                  title={`${d} · ${fmtPKR(v.rev)} · ${v.n} bills`}
                  className="flex-1 bg-primary/70 hover:bg-primary rounded-t transition-all cursor-pointer"
                  style={{ height: `${Math.max(4, (v.rev / max) * 100)}%` }}
                />
              ))}
            </div>
          </div>

          <div className="card p-3 flex flex-col gap-2" data-testid="report-sales-table">
            <DataAwareTable<Sale>
              tableId="report-sales"
              data={rows}
              columns={salesColumns}
              getRowId={(s) => s.id}
              maxHeight="calc(100vh - 360px)"
              exportFileName={`sales-report-${range}`}
              onRowClick={(s) => openDrawer('sale', { id: s.id })}
              enableSelection
              rowActions={(s) => [
                { label: 'Open receipt', icon: <FileText size={14} />, onClick: () => openDrawer('sale', { id: s.id }) },
                { label: 'Customer 360°', icon: <Eye size={14} />, onClick: () => openDrawer('customer360', { id: s.customerId }) },
              ]}
              title={<span className="font-semibold text-sm">Detailed Invoices ({rows.length} sales)</span>}
            />
          </div>
        </div>
      )}

      {/* Tab 2: Category / Line Profitability Data Table */}
      {tab === 'profit' && (
        <div className="card p-3 flex flex-col gap-2" data-testid="report-profit-table">
          <DataAwareTable<ProfitRow>
            tableId="report-profit"
            data={byCat}
            columns={profitColumns}
            getRowId={(r) => r.id}
            maxHeight="calc(100vh - 360px)"
            exportFileName={`profit-by-category-${range}`}
            enableSelection
            title={<span className="font-semibold text-sm">Profitability by Product Line ({byCat.length} categories)</span>}
          />
        </div>
      )}

      {/* Tab 3: Top Moving Items Data Table */}
      {tab === 'items' && (
        <div className="card p-3 flex flex-col gap-2" data-testid="report-items-table">
          <DataAwareTable<ItemRow>
            tableId="report-items"
            data={topItems}
            columns={itemsColumns}
            getRowId={(r) => r.sku}
            maxHeight="calc(100vh - 360px)"
            exportFileName={`top-items-${range}`}
            enableSelection
            onRowClick={(r) => openDrawer('item360', { sku: r.sku })}
            rowActions={(r) => [
              { label: 'Open Item 360°', icon: <Eye size={14} />, onClick: () => openDrawer('item360', { sku: r.sku }) },
            ]}
            title={<span className="font-semibold text-sm">Top Moving Products ({topItems.length} SKUs)</span>}
          />
        </div>
      )}

      {/* Tab 4: Stock Value Breakdown */}
      {tab === 'stock' && (
        <div className="grid md:grid-cols-3 gap-2">
          <KpiStatCard label="SKUs active" value={<Num>{products.filter((p) => p.status === 'ACTIVE').length}</Num>} />
          <KpiStatCard label="Units on hand" value={<Num>{products.reduce((a, p) => a + Object.values(p.stock).reduce((x, y) => x + y, 0), 0)}</Num>} />
          <KpiStatCard
            label="Below reorder"
            value={<Num>{products.filter((p) => Object.values(p.stock).reduce((x, y) => x + y, 0) <= p.reorderLevel).length}</Num>}
            tone="warning"
            onClick={() => openDrawer('item360', { sku: products.find((p) => Object.values(p.stock).reduce((x, y) => x + y, 0) <= p.reorderLevel)?.sku ?? '' })}
          />
          <div className="md:col-span-3 card p-4 text-sm flex flex-col gap-3">
            <div className="font-semibold text-ink flex items-center justify-between">
              <span>Stock Value by Product Line</span>
              {hidden('stockValue') && <Badge>Hidden for your role</Badge>}
            </div>
            {!hidden('stockValue') &&
              Object.entries(
                products.reduce<Record<string, number>>((m, p) => {
                  const line = p.lineItem || 'Other'
                  m[line] = (m[line] ?? 0) + (p.avgCost ?? p.cost) * Object.values(p.stock).reduce((x, y) => x + y, 0)
                  return m
                }, {})
              )
                .sort((a, b) => b[1] - a[1])
                .map(([k, v]) => (
                  <div key={k} className="flex items-center gap-3 text-xs py-1 border-b border-line/40 last:border-0">
                    <span className="w-44 truncate font-medium text-ink">{k}</span>
                    <span className="flex-1 h-2 rounded-full bg-line overflow-hidden">
                      <span className="block h-full bg-primary" style={{ width: `${(v / stockValue) * 100}%` }} />
                    </span>
                    <Num className="w-32 text-end font-semibold">{fmtPKR(v)}</Num>
                  </div>
                ))}
          </div>
        </div>
      )}

      {/* Tab 5: Khata Aging Table */}
      {tab === 'aging' && (
        <div className="card p-3 flex flex-col gap-2" data-testid="report-aging-table">
          <DataAwareTable<AgingRow>
            tableId="report-aging"
            data={agingRows}
            columns={agingColumns}
            getRowId={(r) => r.id}
            maxHeight="calc(100vh - 360px)"
            exportFileName={`khata-aging-${range}`}
            enableSelection
            onRowClick={(r) => openDrawer('customer360', { id: r.id })}
            rowActions={(r) => [
              { label: 'Customer 360°', icon: <Eye size={14} />, onClick: () => openDrawer('customer360', { id: r.id }) },
            ]}
            title={<span className="font-semibold text-sm">Receivable Aging Analysis ({agingRows.length} accounts with balance)</span>}
          />
        </div>
      )}

      {/* Tab 6: Channels */}
      {tab === 'channels' && (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-head">
                <th className="px-3 py-2 text-start">Channel</th>
                <th className="px-3 py-2 text-end">Orders</th>
                <th className="px-3 py-2 text-end">Delivered</th>
                <th className="px-3 py-2 text-end">RMA</th>
                <th className="px-3 py-2 text-end">Gross Value</th>
                <th className="px-3 py-2">Enabled</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(policies.channels).map(([ch, cfg]) => {
                const os = orders.filter((o) => o.channel === ch)
                return (
                  <tr key={ch} className="border-t border-line/60">
                    <td className="px-3 py-2 font-medium">{ch}</td>
                    <td className="px-3 py-2 text-end num">{os.length}</td>
                    <td className="px-3 py-2 text-end num">{os.filter((o) => o.stage === 'delivered').length}</td>
                    <td className="px-3 py-2 text-end num">{os.filter((o) => o.stage === 'rma').length}</td>
                    <td className="px-3 py-2 text-end num font-semibold">{fmtPKR(os.reduce((a, o) => a + o.total, 0))}</td>
                    <td className="px-3 py-2 text-center">
                      <Toggle size="sm" checked={cfg.enabled} onChange={(v) => set(`channels.${ch}.enabled`, v)} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 7: Staff Performance and Shift Reconciliations */}
      {tab === 'staff' && (
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="card p-3 flex flex-col gap-2">
            <div className="font-semibold text-sm pb-1 border-b border-line">Sales Volume by Staff Member</div>
            <table className="w-full text-xs">
              <thead>
                <tr className="table-head">
                  <th className="px-2 py-1.5 text-start">Staff Member</th>
                  <th className="px-2 py-1.5 text-end">Bills</th>
                  <th className="px-2 py-1.5 text-end">Revenue</th>
                  <th className="px-2 py-1.5 text-end">Discounts Given</th>
                </tr>
              </thead>
              <tbody>
                {byStaff.map(([u, v]) => (
                  <tr key={u} className="border-t border-line/60">
                    <td className="px-2 py-1.5 font-medium">{u}</td>
                    <td className="px-2 py-1.5 text-end num">{v.n}</td>
                    <td className="px-2 py-1.5 text-end num font-semibold">{fmtPKR(v.rev)}</td>
                    <td className="px-2 py-1.5 text-end num text-warning">{fmtPKR(v.disc)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card p-3 flex flex-col gap-2">
            <div className="font-semibold text-sm pb-1 border-b border-line">Shift Cash Reconciliations</div>
            <table className="w-full text-xs">
              <thead>
                <tr className="table-head">
                  <th className="px-2 py-1.5 text-start">Shift ID · Date</th>
                  <th className="px-2 py-1.5 text-start">Cashier</th>
                  <th className="px-2 py-1.5 text-end">Bills</th>
                  <th className="px-2 py-1.5 text-end">Cash Variance</th>
                </tr>
              </thead>
              <tbody>
                {shifts
                  .filter((s) => s.openedAt >= from)
                  .map((s) => (
                    <tr
                      key={s.id}
                      className="border-t border-line/60 hover:bg-surface-2 cursor-pointer"
                      onClick={() => openDrawer('shift', { id: s.id })}
                    >
                      <td className="px-2 py-1.5 num font-mono text-primary font-medium">
                        {s.id} · {fmtDate(s.openedAt)}
                      </td>
                      <td className="px-2 py-1.5">{s.openedBy.split(' (')[0]}</td>
                      <td className="px-2 py-1.5 text-end num">{s.salesCount}</td>
                      <td className={cx('px-2 py-1.5 text-end num font-medium', s.variance ? 'text-danger' : 'text-success')}>
                        {s.variance ? fmtPKR(s.variance) : '0'}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 8: Tax Annex-C */}
      {tab === 'tax' && (
        <div className="card p-4 text-sm flex flex-col gap-3">
          <div className="font-semibold text-ink flex items-center gap-2">
            <BarChart3 size={16} className="text-primary" /> Sales Tax Summary ({range})
          </div>
          <div className="grid md:grid-cols-4 gap-2">
            <KpiStatCard compact label="Taxable sales" value={<Num>{fmtPKR(rows.reduce((a, s) => a + s.taxable, 0))}</Num>} />
            <KpiStatCard compact label="Sales tax" value={<Num>{fmtPKR(rows.reduce((a, s) => a + s.salesTax, 0))}</Num>} />
            <KpiStatCard compact label="Further tax" value={<Num>{fmtPKR(rows.reduce((a, s) => a + s.furtherTax, 0))}</Num>} />
            <KpiStatCard
              compact
              label="Invoices to registered buyers"
              value={<Num>{rows.filter((s) => customers.find((c) => c.id === s.customerId)?.registered).length}</Num>}
            />
          </div>
          <p className="text-xs text-muted">
            {policies.taxProfile.registrationStatus === 'unregistered'
              ? 'Profile is unregistered: no goods tax is charged. Historic invoices retain stored tax lines.'
              : 'Annex-C format: invoice number, buyer STRN/NTN/CNIC, taxable amount, 18% sales tax, and 4% further tax.'}
          </p>
          <button
            type="button"
            onClick={() =>
              exportCsv(
                'tax-annex',
                rows.map((s) => ({
                  invoice: s.no,
                  date: fmtDate(s.ts),
                  buyer: s.customerName,
                  buyerNtn: customers.find((c) => c.id === s.customerId)?.ntn ?? '',
                  taxable: s.taxable,
                  salesTax: s.salesTax,
                  furtherTax: s.furtherTax,
                  total: s.total,
                }))
              )
            }
            className="btn btn-outline btn-sm self-start gap-1.5"
          >
            <Download size={14} /> Export Annex-C CSV
          </button>
        </div>
      )}

      {/* Tab 9: Schedules */}
      {tab === 'schedule' && (
        <div className="card p-4 text-sm flex flex-col gap-4">
          <div className="font-semibold text-ink flex items-center gap-2">
            <Mail size={16} className="text-primary" /> Scheduled Owner Business Reports
          </div>
          <div className="flex gap-6 flex-wrap">
            <Toggle checked={policies.reporting.daily} onChange={(v) => set('reporting.daily', v)} label="Daily report digest" sub={`at ${policies.reporting.time}`} />
            <Toggle checked={policies.reporting.weekly} onChange={(v) => set('reporting.weekly', v)} label="Weekly business summary" sub="Monday morning" />
          </div>
          <div className="flex gap-4 flex-wrap">
            {Object.entries(policies.reporting.channels).map(([k, v]) => (
              <Toggle key={k} size="sm" checked={v} onChange={(on) => set(`reporting.channels.${k}`, on)} label={k} disabled={k === 'sheets' && !policies.reporting.sheetsConnected} />
            ))}
          </div>
          <p className="text-xs text-muted">
            Delivered automatically to Owner channels. Use the action below to instantly generate and copy today's complete executive summary.
          </p>
          <ActionButton
            size="sm"
            variant="outline"
            onClick={async () => {
              const txt = `${policies.company.name} · Daily Executive Report ${fmtDate(Date.now())}\nRevenue: ${fmtPKR(revenue)} in ${rows.length} bills\nGross Profit: ${fmtPKR(profit)}\nReceivable: ${fmtPKR(customers.reduce((a, c) => a + Math.max(0, c.khataBalance), 0))}`
              await navigator.clipboard.writeText(txt).catch(() => undefined)
              toast({ kind: 'success', title: 'Executive summary copied to clipboard', detail: 'Ready to paste into WhatsApp or Email' })
              await erp.adapter.audit({ action: 'Summary generated', entity: 'report', user: erp.session.userName, role: erp.session.role })
            }}
          >
            Generate & Copy Executive Summary
          </ActionButton>
        </div>
      )}
    </Page>
  )
}
