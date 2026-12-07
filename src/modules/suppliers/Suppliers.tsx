import { useEffect, useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { Eye, Plus } from 'lucide-react'
import { fmtPKR } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { usePOs, useSupplierBills, useSuppliersLive } from '@/services/live'
import type { Supplier } from '@/services/schemas'
import { Badge, ContactActionPopover, DataAwareTable, Pill } from '@/components/primitives'
import { KpiStatCard, Page, useHiddenField } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'
import { SupplierForm } from './SupplierDrawer'

export default function Suppliers({ params }: { params: Record<string, string> }) {
  const t = useT(); const erp = useErp(); const hidden = useHiddenField(); const { openDrawer } = useWorkspace()
  const suppliers = useSuppliersLive(); const pos = usePOs(); const bills = useSupplierBills()
  const [filter, setFilter] = useState<'all' | 'payable' | 'disputed' | 'inactive'>('all')
  const [form, setForm] = useState<{ open: boolean; id?: string }>({ open: !!params.new })
  useEffect(() => { if (params.id) openDrawer('supplier', { id: params.id }) }, [params.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => suppliers.filter((s) => filter === 'all' ? true : filter === 'payable' ? s.payable > 0 : filter === 'disputed' ? bills.some((b) => b.supplierId === s.id && b.status === 'disputed') : s.status === 'inactive'), [suppliers, filter, bills])
  const columns = useMemo<ColumnDef<Supplier, unknown>[]>(() => [
    { accessorKey: 'name', header: t('f.supplier'), size: 240, meta: { sticky: true }, cell: ({ row }) => <span className="flex items-center gap-1.5"><span className="font-medium truncate">{row.original.name}</span>{row.original.status === 'inactive' && <Badge>inactive</Badge>}</span> },
    { accessorKey: 'city', header: 'City', size: 100 },
    { accessorKey: 'phone', header: t('f.phone'), size: 140, meta: { csv: { text: true } }, cell: ({ row }) => <ContactActionPopover phone={row.original.phone} name={row.original.name} recordRef={row.original.id} /> },
    { accessorKey: 'leadDays', header: 'Lead days', size: 90, meta: { align: 'end' } },
    { accessorKey: 'terms', header: 'Terms', size: 90 },
    { accessorKey: 'skuCount', header: 'SKUs', size: 70, meta: { align: 'end', agg: 'sum' } },
    { id: 'openPOs', accessorFn: (s) => pos.filter((p) => p.supplierId === s.id && ['sent', 'accepted', 'partial'].includes(p.status)).length, header: 'Open POs', size: 90, meta: { align: 'end' } },
    { accessorKey: 'payable', header: 'Payable', size: 120, meta: { align: 'end', sensitive: 'supplierPayable', agg: 'sum', format: (v) => <Num>{fmtPKR(v)}</Num> }, cell: ({ row }) => <Num className={row.original.payable > 0 ? 'font-semibold text-warning' : ''}>{fmtPKR(row.original.payable)}</Num> },
    { id: 'disputed', accessorFn: (s) => bills.filter((b) => b.supplierId === s.id && b.status === 'disputed').length, header: 'Disputed bills', size: 110, meta: { align: 'end' }, cell: ({ getValue }) => (getValue() as number) > 0 ? <Badge tone="danger">{getValue() as number}</Badge> : <span className="text-muted/50">—</span> },
    { accessorKey: 'ntn', header: 'NTN', size: 110, meta: { defaultHidden: true, csv: { text: true } } },
  ], [t, pos, bills])
  return (
    <Page
      title={t('nav.suppliers')}
      sub={`${suppliers.length} suppliers · payable ${fmtPKR(suppliers.reduce((a, s) => a + s.payable, 0))} · 3-way match on bills`}
      right={<button type="button" onClick={() => setForm({ open: true })} className="btn btn-primary btn-sm" disabled={!erp.can('suppliers.edit')}><Plus size={14} /> New supplier</button>}
      testId="suppliers"
      kpiCards={
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <KpiStatCard compact label="Total payable" value={<Num>{fmtPKR(suppliers.reduce((a, s) => a + s.payable, 0))}</Num>} tone="warning" hidden={hidden('supplierPayable')} onClick={() => setFilter('payable')} />
          <KpiStatCard compact label="Open POs" value={<Num>{pos.filter((p) => ['sent', 'accepted', 'partial'].includes(p.status)).length}</Num>} />
          <KpiStatCard compact label="Disputed bills" value={<Num>{bills.filter((b) => b.status === 'disputed').length}</Num>} tone="danger" onClick={() => setFilter('disputed')} />
          <KpiStatCard compact label="Unmatched bills" value={<Num>{bills.filter((b) => b.status === 'unmatched').length}</Num>} />
        </div>
      }
    >
      <div className="flex gap-2 flex-wrap">{(['all', 'payable', 'disputed', 'inactive'] as const).map((f) => <Pill key={f} label={f} value={f === 'all' ? suppliers.length : f === 'payable' ? suppliers.filter((s) => s.payable > 0).length : f === 'disputed' ? new Set(bills.filter((b) => b.status === 'disputed').map((b) => b.supplierId)).size : suppliers.filter((s) => s.status === 'inactive').length} active={filter === f} onClick={() => setFilter(f)} />)}</div>
      <DataAwareTable<Supplier> tableId="suppliers" data={rows} columns={columns} getRowId={(s) => s.id} isColumnHidden={hidden} maxHeight="calc(100vh - 330px)" exportFileName="suppliers" onRowClick={(s) => openDrawer('supplier', { id: s.id })} rowActions={(s) => [{ label: 'Open', icon: <Eye size={14} />, onClick: () => openDrawer('supplier', { id: s.id }) }, { label: 'Edit', onClick: () => setForm({ open: true, id: s.id }), disabled: !erp.can('suppliers.edit') }, { label: 'New PO', onClick: () => openDrawer('supplier', { id: s.id, tab: 'pos' }) }]} />
      <SupplierForm open={form.open} id={form.id} onClose={() => setForm({ open: false })} />
    </Page>
  )
}
