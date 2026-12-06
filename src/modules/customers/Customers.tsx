import { useEffect, useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { WhatsAppIcon } from '@/components/shared/BrandIcons'
import { Eye, MessageCircle, Plus, Wallet } from 'lucide-react'
import { cx, fmtDateTime, fmtPKR, waNumber } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useCustomersLive, usePDCs } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import type { Customer } from '@/services/schemas'
import { Badge, ContactActionPopover, DataAwareTable, Pill, Tabs, useToast } from '@/components/primitives'
import { KpiStatCard, Page, useHiddenField, useRecency, RecencyMark } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'
import { CustomerForm } from './CustomerForm'
import { CollectModal } from './CollectModal'
import { PdcRegister } from './PdcRegister'

type Filter = 'all' | 'khata' | 'over' | 'near' | 'wholesale' | 'vip' | 'mechanic' | 'retail' | 'pdc'
/** Customers & Khata workspace (UF-03/14): aging pills, collections, PDC register, 360° drawer, reminders via WhatsApp. */
export default function Customers({ params }: { params: Record<string, string> }) {
  const t = useT()
  const erp = useErp()
  const toast = useToast()
  const { policies } = usePolicies()
  const { openDrawer } = useWorkspace()
  const recency = useRecency()
  const hidden = useHiddenField()
  const customers = useCustomersLive()
  const pdcs = usePDCs()
  const [filter, setFilter] = useState<Filter>((params.filter as Filter) ?? 'all')
  const [tab, setTab] = useState(params.tab ?? 'list')
  const [form, setForm] = useState<{ open: boolean; id?: string }>({ open: !!params.new })
  const [collect, setCollect] = useState<string | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  useEffect(() => { if (params.id) openDrawer('customer360', { id: params.id }) }, [params.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => customers.filter((c) => c.id !== 'CUS-0000').filter((c) => { switch (filter) { case 'khata': return c.khataBalance > 0; case 'over': return c.creditLimit > 0 && c.khataBalance > c.creditLimit; case 'near': return c.creditLimit > 0 && c.khataBalance >= c.creditLimit * (policies.khata.limitAlertPct / 100) && c.khataBalance <= c.creditLimit; case 'pdc': return pdcs.some((p) => p.customerId === c.id && p.status === 'pending'); case 'all': return true; default: return c.type === filter } }), [customers, filter, policies.khata.limitAlertPct, pdcs])
  const totals = useMemo(() => ({ receivable: customers.reduce((a, c) => a + Math.max(0, c.khataBalance), 0), b0: customers.reduce((a, c) => a + c.aging.b0, 0), b31: customers.reduce((a, c) => a + c.aging.b31, 0), b61: customers.reduce((a, c) => a + c.aging.b61, 0), b90: customers.reduce((a, c) => a + c.aging.b90, 0), advance: customers.reduce((a, c) => a + c.advanceBalance, 0) }), [customers])
  const columns = useMemo<ColumnDef<Customer, unknown>[]>(() => [
    { id: 'name', accessorFn: (c) => c.company ?? c.name, header: t('f.customer'), size: 220, meta: { sticky: true }, cell: ({ row }) => <span className="flex items-center gap-1.5 min-w-0"><span className="truncate font-medium">{row.original.company ?? row.original.name}</span>{row.original.company && <span className="text-muted text-xs truncate">{row.original.name}</span>}{row.original.registered && <Badge tone="info" title="Sales-tax registered buyer (no further tax)">reg</Badge>}</span> },
    { accessorKey: 'phone', header: t('f.phone'), size: 140, meta: { csv: { text: true } }, cell: ({ row }) => <ContactActionPopover phone={row.original.phone} name={row.original.company ?? row.original.name} recordRef={row.original.id} /> },
    { accessorKey: 'type', header: 'Type', size: 100, cell: ({ row }) => <Badge tone={row.original.type === 'wholesale' ? 'primary' : row.original.type === 'vip' ? 'accent' : row.original.type === 'mechanic' ? 'info' : 'neutral'}>{row.original.type}</Badge> },
    { accessorKey: 'city', header: 'City', size: 100 },
    { accessorKey: 'khataBalance', header: t('f.khata'), size: 120, meta: { align: 'end', agg: 'sum', format: (v) => <Num>{fmtPKR(v)}</Num> }, cell: ({ row }) => <Num className={cx('font-semibold', row.original.khataBalance > 0 && 'text-warning', row.original.creditLimit > 0 && row.original.khataBalance > row.original.creditLimit && 'text-danger')}>{fmtPKR(row.original.khataBalance)}</Num> },
    { accessorKey: 'creditLimit', header: t('f.creditLimit'), size: 110, meta: { align: 'end' }, cell: ({ row }) => row.original.creditLimit ? <span className="flex flex-col items-end"><Num>{fmtPKR(row.original.creditLimit)}</Num><span className="w-16 h-1 rounded-full bg-line overflow-hidden"><span className={cx('block h-full', row.original.khataBalance > row.original.creditLimit ? 'bg-danger' : 'bg-warning')} style={{ width: `${Math.min(100, (row.original.khataBalance / row.original.creditLimit) * 100)}%` }} /></span></span> : <span className="text-muted/50">—</span> },
    { id: 'b0', accessorFn: (c) => c.aging.b0, header: '0–30', size: 90, meta: { align: 'end', group: 'Aging', agg: 'sum', format: (v) => <Num>{fmtPKR(v)}</Num> }, cell: ({ getValue }) => <Num>{fmtPKR(getValue() as number)}</Num> },
    { id: 'b31', accessorFn: (c) => c.aging.b31, header: '31–60', size: 90, meta: { align: 'end', group: 'Aging', agg: 'sum', format: (v) => <Num>{fmtPKR(v)}</Num> }, cell: ({ getValue }) => <Num>{fmtPKR(getValue() as number)}</Num> },
    { id: 'b61', accessorFn: (c) => c.aging.b61, header: '61–90', size: 90, meta: { align: 'end', group: 'Aging', agg: 'sum', format: (v) => <Num>{fmtPKR(v)}</Num> }, cell: ({ getValue }) => <Num className={(getValue() as number) > 0 ? 'text-warning' : ''}>{fmtPKR(getValue() as number)}</Num> },
    { id: 'b90', accessorFn: (c) => c.aging.b90, header: '90+', size: 90, meta: { align: 'end', group: 'Aging', agg: 'sum', format: (v) => <Num>{fmtPKR(v)}</Num> }, cell: ({ getValue }) => <Num className={(getValue() as number) > 0 ? 'text-danger font-semibold' : ''}>{fmtPKR(getValue() as number)}</Num> },
    { accessorKey: 'advanceBalance', header: 'Advance', size: 100, meta: { align: 'end', defaultHidden: true }, cell: ({ row }) => <Num>{fmtPKR(row.original.advanceBalance)}</Num> },
    { accessorKey: 'loyaltyPoints', header: 'Points', size: 80, meta: { align: 'end', defaultHidden: true }, cell: ({ row }) => <Num>{row.original.loyaltyPoints}</Num> },
    { id: 'vehicle', accessorFn: (c) => [c.vehicle, ...c.vehicles].filter(Boolean).join(', '), header: 'Vehicles', size: 160, meta: { defaultHidden: true } },
    { accessorKey: 'createdAt', header: 'Since', size: 120, meta: { defaultHidden: true, csv: { value: (c) => fmtDateTime(c.createdAt) } }, cell: ({ row }) => <Num className="text-muted">{fmtDateTime(row.original.createdAt)}</Num> },
  ], [t])
  const remind = (c: Customer) => { const msg = (policies.messaging.templates.reminder ?? '').replace('{name}', c.name).replace('{balance}', String(c.khataBalance)).replace('{link}', `${window.location.origin}/#/portal/customer/${c.id}`).replace('{company}', policies.company.name); if (policies.messaging.whatsapp === 'off') { toast({ kind: 'warning', title: 'WhatsApp is off in Power Panel → Messaging' }); return } window.open(`https://wa.me/${waNumber(c.phone)}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener'); erp.adapter.audit({ action: 'Khata reminder sent', entity: 'customer', entityId: c.id, detail: `WhatsApp · Rs ${c.khataBalance}`, user: erp.session.userName, role: erp.session.role, branchId: erp.session.branchId, deviceId: erp.session.deviceId }) }
  return (
    <Page help="customers" title={t('nav.customers')} sub={`${customers.length - 1} customers · receivable ${fmtPKR(totals.receivable)} · reminders at ${policies.khata.reminderDays.join('/')} days`} right={<button type="button" onClick={() => setForm({ open: true })} className="btn btn-primary btn-sm" data-testid="new-customer"><Plus size={14} /> New customer</button>} testId="customers">
      <Tabs active={tab} onChange={setTab} tabs={[{ id: 'list', label: 'Customers' }, { id: 'pdc', label: 'Post-dated cheques', count: pdcs.filter((p) => p.status === 'pending').length, tone: 'warning' }]} />
      {tab === 'list' && <>
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
          <KpiStatCard compact label="Receivable" value={<Num>{fmtPKR(totals.receivable)}</Num>} tone="warning" onClick={() => setFilter('khata')} active={filter === 'khata'} hidden={hidden('supplierPayable') && false} />
          <KpiStatCard compact label="0–30 days" value={<Num>{fmtPKR(totals.b0)}</Num>} />
          <KpiStatCard compact label="31–60" value={<Num>{fmtPKR(totals.b31)}</Num>} />
          <KpiStatCard compact label="61–90" value={<Num>{fmtPKR(totals.b61)}</Num>} tone="warning" />
          <KpiStatCard compact label="90+ days" value={<Num>{fmtPKR(totals.b90)}</Num>} tone="danger" />
          <KpiStatCard compact label="Advances held" value={<Num>{fmtPKR(totals.advance)}</Num>} tone="info" />
        </div>
        <div className="flex flex-wrap gap-2">{([['all', 'All', customers.length - 1], ['khata', 'With khata', customers.filter((c) => c.khataBalance > 0).length], ['near', `≥ ${policies.khata.limitAlertPct} % of limit`, customers.filter((c) => c.creditLimit > 0 && c.khataBalance >= c.creditLimit * (policies.khata.limitAlertPct / 100) && c.khataBalance <= c.creditLimit).length], ['over', 'Over limit', customers.filter((c) => c.creditLimit > 0 && c.khataBalance > c.creditLimit).length], ['pdc', 'Pending cheques', new Set(pdcs.filter((p) => p.status === 'pending').map((p) => p.customerId)).size], ['wholesale', 'Dealers', customers.filter((c) => c.type === 'wholesale').length], ['vip', 'VIP', customers.filter((c) => c.type === 'vip').length], ['mechanic', 'Mechanics', customers.filter((c) => c.type === 'mechanic').length]] as [Filter, string, number][]).map(([id, label, n]) => <Pill key={id} label={label} value={n} active={filter === id} onClick={() => setFilter(id)} tone={id === 'over' ? 'danger' : id === 'near' ? 'warning' : 'neutral'} />)}</div>
        <DataAwareTable<Customer> tableId="customers" data={rows} columns={columns} getRowId={(c) => c.id} rowClassName={(c) => recency.rowClass(c.createdAt, c.updatedAt)} enableSelection selectedIds={selected} onSelectionChange={setSelected} isColumnHidden={hidden} maxHeight="calc(100vh - 360px)" exportFileName="customers" onRowClick={(c) => openDrawer('customer360', { id: c.id })}
          rowActions={(c) => [{ label: 'Customer 360°', icon: <Eye size={14} />, onClick: () => openDrawer('customer360', { id: c.id }) }, { label: 'Collect payment', icon: <Wallet size={14} />, disabled: c.khataBalance <= 0 || !erp.can('khata.collect'), onClick: () => setCollect(c.id) }, { label: 'WhatsApp reminder', icon: <WhatsAppIcon size={15} />, disabled: !c.phone || c.khataBalance <= 0, onClick: () => remind(c) }, { label: 'Edit', onClick: () => setForm({ open: true, id: c.id }), disabled: !erp.can('customers.edit') }]}
          quickActions={(c) => c.khataBalance > 0 ? <button type="button" onClick={() => setCollect(c.id)} className="btn btn-ghost btn-icon-sm" title="Collect"><Wallet size={14} /></button> : null}
          renderContext={(r) => <>{Object.keys(r.original.lastSold).length > 0 && <span>Last bought {Object.keys(r.original.lastSold).length} different items</span>}{r.original.referralCode && <Badge tone="info">ref {r.original.referralCode}</Badge>}{r.original.cnic && <span className="num">CNIC {r.original.cnic}</span>}{r.original.address && <span>{r.original.address}</span>}</>}
          bulkActions={({ rows: sel, clear }) => <><button type="button" onClick={() => { sel.filter((c) => c.khataBalance > 0 && c.phone).forEach(remind); clear() }} className="btn btn-outline btn-sm gap-1.5" data-testid="bulk-reminders"><WhatsAppIcon size={15} /> Reminders</button></>} />
      </>}
      {tab === 'pdc' && <PdcRegister />}
      <CustomerForm open={form.open} id={form.id} onClose={() => setForm({ open: false })} />
      {collect && <CollectModal customerId={collect} onClose={() => setCollect(null)} />}
    </Page>
  )
}
