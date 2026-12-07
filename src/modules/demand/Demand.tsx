import { useMemo, useState, useEffect } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { WhatsAppIcon } from '@/components/shared/BrandIcons'
import { Eye, MessageCircle, Plus, Truck } from 'lucide-react'
import { fmtDateTime, fmtPKR, fmtRelative, waNumber } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useDemands } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import type { Demand as DemandT } from '@/services/schemas'
import { Badge, DataAwareTable, Pill, Tabs, useToast } from '@/components/primitives'
import { ScanLogPanel } from './ScanLogPanel'
import { useScanLog } from '@/services/live'
import { ClipboardList, ScanLine } from 'lucide-react'
import { Page } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'
import DemandDrawer from './DemandDrawer'

/** Demand notes (UF-06): capture requests for items not in stock, group into POs, arrival alerts via WhatsApp. */
export default function Demand({ params }: { params: Record<string, string> }) {
  const t = useT(); const erp = useErp(); const toast = useToast(); const { policies } = usePolicies()
  const { openDrawer, open } = useWorkspace()
  useEffect(() => { if (params.id) openDrawer('demand', { id: params.id }) }, [params.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const demands = useDemands()
  const [filter, setFilter] = useState<DemandT['status'] | 'all'>('open')
  const [create, setCreate] = useState(!!params.new)
  const [tab, setTab] = useState<'notes' | 'scans'>(params.tab === 'scans' ? 'scans' : 'notes')
  const openScans = useScanLog('open')
  const rows = useMemo(() => demands.filter((d) => filter === 'all' || d.status === filter), [demands, filter])
  const columns = useMemo<ColumnDef<DemandT, unknown>[]>(() => [
    { accessorKey: 'id', header: 'Demand', size: 110, meta: { sticky: true }, cell: ({ row }) => <Num className="font-medium">{row.original.id}</Num> },
    { accessorKey: 'customerName', header: t('f.customer'), size: 200 },
    { accessorKey: 'phone', header: t('f.phone'), size: 130, meta: { csv: { text: true } }, cell: ({ row }) => <Num>{row.original.phone}</Num> },
    { id: 'lines', accessorFn: (d) => d.lines.length, header: 'Lines', size: 80, meta: { align: 'end' }, cell: ({ getValue }) => <Num className="font-semibold text-end">{getValue() as number}</Num> },
    { id: 'custom', accessorFn: (d) => d.lines.filter((l) => l.custom).length, header: 'Custom items', size: 120, meta: { align: 'center' }, cell: ({ getValue }) => (getValue() as number) > 0 ? <Badge tone="info">{getValue() as number} custom</Badge> : <span className="text-muted/50">—</span> },
    { accessorKey: 'advance', header: 'Advance', size: 110, meta: { align: 'end' }, cell: ({ row }) => <Num className="font-semibold text-end">{row.original.advance ? fmtPKR(row.original.advance) : '—'}</Num> },
    { accessorKey: 'status', header: t('f.status'), size: 100, meta: { align: 'center' }, cell: ({ row }) => <Badge tone={row.original.status === 'open' ? 'warning' : row.original.status === 'ordered' ? 'info' : row.original.status === 'arrived' ? 'success' : 'neutral'} dot>{row.original.status}</Badge> },
    { accessorKey: 'poId', header: 'PO', size: 100, meta: { align: 'center' }, cell: ({ row }) => row.original.poId ? <button type="button" onClick={(e) => { e.stopPropagation(); openDrawer('po', { id: row.original.poId! }) }} className="text-primary hover:underline num font-mono font-medium">{row.original.poId}</button> : <span className="text-muted/50">—</span> },
    { accessorKey: 'channel', header: t('f.channel'), size: 90, meta: { defaultHidden: true } },
    { accessorKey: 'createdAt', header: t('f.date'), size: 140, meta: { csv: { value: (d) => fmtDateTime(d.createdAt) } }, cell: ({ row }) => <Num className="text-muted">{fmtRelative(row.original.createdAt)}</Num> },
  ], [t, openDrawer])
  const arrival = (d: DemandT) => { const msg = (policies.messaging.templates.arrival ?? '').replace('{name}', d.customerName).replace('{ref}', d.id).replace('{company}', policies.company.name); window.open(`https://wa.me/${waNumber(d.phone)}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener'); toast({ kind: 'info', title: 'Arrival alert opened in WhatsApp' }) }
  return (
    <Page title={t('nav.demand')} sub="Items customers asked for that we did not have — the feed for purchase orders and arrival alerts" right={<><button type="button" onClick={() => setCreate(true)} className="btn btn-primary btn-sm" data-testid="new-demand"><Plus size={14} /> New demand</button><button type="button" onClick={() => open('purchasing', { tab: 'reorder' })} className="btn btn-outline btn-sm"><Truck size={14} /> Build POs</button></>} testId="demand">
      <Tabs active={tab} onChange={(id) => setTab(id as 'notes' | 'scans')} tabs={[{ id: 'notes', label: 'Demand notes', icon: <ClipboardList size={14} />, count: demands.filter((d) => d.status === 'open').length }, { id: 'scans', label: 'Unidentified scans', icon: <ScanLine size={14} />, count: openScans.length, tone: openScans.length ? 'warning' : undefined }]} />
      {tab === 'scans' && <ScanLogPanel />}
      {tab === 'notes' && <div className="flex flex-wrap gap-2">{(['open', 'ordered', 'arrived', 'fulfilled', 'all'] as const).map((s) => <Pill key={s} label={s} value={s === 'all' ? demands.length : demands.filter((d) => d.status === s).length} active={filter === s} onClick={() => setFilter(s)} tone={s === 'open' ? 'warning' : s === 'arrived' ? 'success' : 'neutral'} />)}</div>}
      {tab === 'notes' &&       <DataAwareTable<DemandT> tableId="demands" data={rows} columns={columns} getRowId={(d) => d.id} maxHeight="calc(100vh - 260px)" exportFileName="demand-notes" onRowClick={(d) => openDrawer('demand', { id: d.id })}
        rowActions={(d) => [{ label: 'Open', icon: <Eye size={14} />, onClick: () => openDrawer('demand', { id: d.id }) }, { label: 'WhatsApp arrival alert', icon: <WhatsAppIcon size={15} />, disabled: !d.phone, onClick: () => arrival(d) }, { label: 'Mark arrived', disabled: d.status !== 'ordered' && d.status !== 'open', onClick: () => erp.commands.purchasing.setDemandStatus(d.id, 'arrived') }, { label: 'Mark fulfilled', disabled: d.status !== 'arrived', onClick: () => erp.commands.purchasing.setDemandStatus(d.id, 'fulfilled') }, { label: 'Cancel', danger: true, onClick: () => erp.commands.purchasing.setDemandStatus(d.id, 'cancelled') }]}
        renderContext={(r) => <>{r.original.lines.map((l, i) => <Badge key={i} tone={l.custom ? 'info' : 'neutral'}>{l.qty}× {l.name}{l.targetPrice ? ` @ ${fmtPKR(l.targetPrice)}` : ''}</Badge>)}</>} />}
      {create && <DemandDrawer open onClose={() => setCreate(false)} />}
    </Page>
  )
}
