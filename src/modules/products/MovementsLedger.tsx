import { useMemo } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { cx, fmtDateTime } from '@/lib/format'
import { SkuRef } from '@/components/shared'
import { Num } from '@/i18n'
import { useRecentMovements } from '@/services/live'
import type { Movement } from '@/services/schemas'
import { Badge, DataAwareTable } from '@/components/primitives'
import { useWorkspace } from '@/shell/WorkspaceContext'

const TONE: Record<string, 'success' | 'danger' | 'info' | 'warning' | 'neutral'> = { sale: 'danger', dispatch: 'danger', transfer_out: 'warning', purchase_return: 'warning', grn: 'success', return: 'success', transfer_in: 'info', adjust: 'neutral', opening: 'info', stocktake: 'warning', void: 'success', pick: 'neutral' }
export function MovementsLedger({ sku }: { sku?: string }) {
  const all = useRecentMovements(2000)
  const rows = useMemo(() => (sku ? all.filter((m) => m.sku === sku) : all), [all, sku])
  const { openDrawer } = useWorkspace()
  const columns = useMemo<ColumnDef<Movement, unknown>[]>(() => [
    { accessorKey: 'ts', header: 'When', size: 150, meta: { csv: { value: (m) => fmtDateTime(m.ts) } }, cell: ({ row }) => <Num className="text-muted">{fmtDateTime(row.original.ts)}</Num> },
    { accessorKey: 'sku', header: 'SKU · item', size: 260, meta: { csv: { text: true } }, cell: ({ row }) => <SkuRef sku={row.original.sku} size="sm" /> },
    { accessorKey: 'type', header: 'Type', size: 110, cell: ({ row }) => <Badge tone={TONE[row.original.type] ?? 'neutral'}>{row.original.type.replace('_', ' ')}</Badge> },
    { accessorKey: 'branchId', header: 'Branch', size: 80 },
    { accessorKey: 'qty', header: 'Qty', size: 70, meta: { align: 'end', agg: 'sum' }, cell: ({ row }) => <Num className={cx('font-semibold', row.original.qty < 0 ? 'text-danger' : 'text-success')}>{row.original.qty > 0 ? '+' : ''}{row.original.qty}</Num> },
    { id: 'after', accessorFn: (m) => m.after ?? '', header: 'After', size: 70, meta: { align: 'end' }, cell: ({ row }) => <Num className="text-muted">{row.original.after ?? '—'}</Num> },
    { accessorKey: 'ref', header: 'Reference', size: 130, cell: ({ row }) => <Num>{row.original.ref ?? '—'}</Num> },
    { accessorKey: 'reason', header: 'Reason', size: 220 },
    { accessorKey: 'user', header: 'By', size: 150 },
  ], [])
  return <DataAwareTable<Movement> tableId={sku ? 'movements-item' : 'movements'} data={rows} columns={columns} getRowId={(m) => m.id} maxHeight={sku ? 360 : 'calc(100vh - 280px)'} exportFileName="stock-movements" onRowClick={(m) => openDrawer('item360', { sku: m.sku, tab: 'ledger' })} defaultDensity="compact" />
}
