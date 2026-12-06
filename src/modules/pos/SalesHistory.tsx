import { useMemo, useState, useEffect } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { ChevronDown, Eye, Filter, Printer } from 'lucide-react'
import { cx, fmtDateTime, fmtPKR } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useRecentSales } from '@/services/live'
import type { Sale } from '@/services/schemas'
import { Badge, DataAwareTable, Pill } from '@/components/primitives'
import { Page, useHiddenField, useRecency, RecencyMark } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'

/** Sales, quotations and credit notes — filterable pills, row click opens the receipt drawer. */
export default function SalesHistory({ params }: { params: Record<string, string> }) {
  const t = useT()
  const erp = useErp()
  const { openDrawer } = useWorkspace()
  const recency = useRecency()
  useEffect(() => { if (params.id) openDrawer('sale', { id: params.id }) }, [params.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const hidden = useHiddenField()
  const sales = useRecentSales(2000)
  const [filter, setFilter] = useState<string>(params.range === 'today' ? 'today' : params.day ? 'day' : 'all')
  const dayStart = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() }, [])
  const rows = useMemo(() => sales.filter((s) => { if (filter === 'today') return s.ts >= dayStart; if (filter === 'day' && params.day) { const d = Number(params.day); return s.ts >= d && s.ts < d + 86400000 } if (filter === 'quotation') return s.type === 'quotation'; if (filter === 'return') return s.type === 'return'; if (filter === 'void') return s.status === 'void'; if (filter === 'khata') return s.payments.some((p) => p.method === 'khata'); if (filter === 'offline') return !!s.tmpNo; return true }), [sales, filter, dayStart, params.day])
  const columns = useMemo<ColumnDef<Sale, unknown>[]>(() => [
    { accessorKey: 'no', header: t('f.invoiceNo'), size: 140, meta: { sticky: true, csv: { text: true } }, cell: ({ row }) => <span className="flex items-center gap-1"><Num className="font-medium">{row.original.no}</Num>{row.original.tmpNo && row.original.no.startsWith('TMP') && <Badge tone="warning" className="!text-2xs">offline</Badge>}</span> },
    { accessorKey: 'ts', header: t('f.date'), size: 150, meta: { csv: { value: (s) => fmtDateTime(s.ts) } }, cell: ({ row }) => <Num className="text-muted">{fmtDateTime(row.original.ts)}</Num> },
    { accessorKey: 'customerName', header: t('f.customer'), size: 200 },
    { accessorKey: 'type', header: 'Type', size: 90, cell: ({ row }) => <Badge tone={row.original.type === 'return' ? 'warning' : row.original.type === 'quotation' ? 'info' : 'neutral'}>{row.original.type}</Badge> },
    { accessorKey: 'status', header: t('f.status'), size: 100, cell: ({ row }) => <Badge tone={row.original.status === 'completed' ? 'success' : row.original.status === 'void' ? 'danger' : row.original.status === 'returned' ? 'warning' : 'neutral'} dot>{row.original.status}</Badge> },
    { id: 'items', accessorFn: (s) => s.lines.reduce((a, l) => a + l.qty, 0), header: 'Items', size: 70, meta: { align: 'end', agg: 'sum' }, cell: ({ getValue }) => <Num>{getValue() as number}</Num> },
    { accessorKey: 'total', header: t('f.total'), size: 110, meta: { align: 'end', agg: 'sum', format: (v) => <Num>{fmtPKR(v)}</Num> }, cell: ({ row }) => <Num className="font-medium">{fmtPKR(row.original.total)}</Num> },
    { id: 'pay', accessorFn: (s) => s.payments.map((p) => p.method).join('+'), header: 'Paid via', size: 130 },
    { id: 'profit', accessorFn: (s) => s.lines.reduce((a, l) => a + (l.price - l.cost) * l.qty - l.discount, 0), header: t('f.margin'), size: 100, meta: { align: 'end', sensitive: 'profit' }, cell: ({ getValue }) => <Num className={cx((getValue() as number) < 0 && 'text-danger')}>{fmtPKR(getValue() as number)}</Num> },
    { accessorKey: 'user', header: 'By', size: 150, meta: { defaultHidden: true } },
    { accessorKey: 'branchId', header: t('m.branch'), size: 80, meta: { defaultHidden: true } },
    { accessorKey: 'channel', header: t('f.channel'), size: 90, meta: { defaultHidden: true } },
  ], [t])
  const pills: [string, string, number][] = [['all', 'All', sales.length], ['today', 'Today', sales.filter((s) => s.ts >= dayStart).length], ['khata', 'On khata', sales.filter((s) => s.payments.some((p) => p.method === 'khata')).length], ['quotation', 'Quotations', sales.filter((s) => s.type === 'quotation').length], ['return', 'Credit notes', sales.filter((s) => s.type === 'return').length], ['void', 'Voided', sales.filter((s) => s.status === 'void').length], ['offline', 'Offline refs', sales.filter((s) => !!s.tmpNo).length]]
  const [showFilters, setShowFilters] = useState(true)

  return (
    <Page title={t('nav.sales')} sub="Every receipt, quotation and credit note on this device · click a row for the receipt, reprint, void, return or convert" testId="sales-history">
      <div className="flex items-center justify-between gap-2">
        {showFilters && (
          <div className="flex flex-wrap gap-2 flex-1 animate-in fade-in duration-200">
            {pills.map(([id, label, n]) => (
              <Pill key={id} label={label} value={n} active={filter === id} onClick={() => setFilter(id)} />
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className="btn btn-ghost btn-xs text-muted hover:text-ink gap-1 ms-auto"
          title={showFilters ? 'Collapse filters' : 'Expand filters'}
          data-testid="toggle-filters-btn"
        >
          <ChevronDown size={13} className={cx('transition-transform', !showFilters && '-rotate-90 rtl:rotate-90')} />
          <span>{showFilters ? 'Hide Filters' : `Filters (${pills.find((p) => p[0] === filter)?.[1] || 'All'})`}</span>
        </button>
      </div>

      <DataAwareTable<Sale>
        tableId="sales"
        data={rows}
        columns={columns}
        getRowId={(s) => s.id}
        rowClassName={(s) => recency.rowClass(s.ts)}
        maxHeight={showFilters ? 'calc(100vh - 290px)' : 'calc(100vh - 230px)'}
        onRowClick={(s) => openDrawer('sale', { id: s.id })}
        isColumnHidden={hidden}
        exportFileName="sales"
        rowActions={(s) => [
          { label: 'Open receipt', icon: <Eye size={14} />, onClick: () => openDrawer('sale', { id: s.id }) },
          { label: 'Reprint', icon: <Printer size={14} />, onClick: () => openDrawer('sale', { id: s.id, print: '1' }) },
          { label: 'Customer 360°', disabled: s.customerId === 'CUS-0000', onClick: () => openDrawer('customer360', { id: s.customerId }) },
        ]}
        renderContext={(r) => (
          <div className="flex flex-col gap-1 w-full text-xs">
            <div className="flex flex-wrap gap-1.5 items-center">
              {r.original.lines.slice(0, 4).map((l) => (
                <Badge key={l.sku}>
                  {l.qty}× {l.name.split(' ').slice(0, 3).join(' ')}
                </Badge>
              ))}
              {r.original.lines.length > 4 && <span>+{r.original.lines.length - 4} more</span>}
              {r.original.note && <span>· {r.original.note}</span>}
            </div>
            <div className="text-2xs text-muted flex items-center gap-2 mt-0.5">
              <span>Cashier: <strong>{r.original.user || 'Bilal Ahmed'}</strong></span>
              <span>·</span>
              <span>Branch: <strong>{r.original.branchId || 'main'}</strong></span>
              <span>·</span>
              <span>Payment: <strong>{r.original.payments.map((p) => p.method).join(', ') || 'cash'}</strong></span>
            </div>
          </div>
        )}
        footer={<span>{erp.session.branchId} · shows the last 2,000 documents</span>}
      />
    </Page>
  )
}
