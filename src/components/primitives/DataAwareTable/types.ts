import type { ReactNode } from 'react'
import type { ColumnDef, RowData } from '@tanstack/react-table'

export type AggKind = 'sum' | 'avg' | 'min' | 'max' | 'count' | 'uniqueCount'
export type FilterKind = 'text' | 'select' | 'number' | 'date' | 'boolean'

declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Pin to the start edge (sticky). */
    sticky?: boolean
    align?: 'start' | 'end' | 'center'
    /** Group label in the Show / Hide Columns picker. */
    group?: string
    defaultHidden?: boolean
    /** RBAC Hidden Sensitive Field key (cost, margin, stockValue…). Removed entirely when hidden for the role. */
    sensitive?: string
    /** Plain-text label for CSV / picker when header is a ReactNode. */
    label?: string
    title?: string
    className?: string
    csv?: { text?: boolean; skip?: boolean; value?: (row: TData) => string | number | null | undefined }
    /** Small icon rendered before the header label (icon + text everywhere). */
    icon?: ReactNode
    /** Footer / group aggregate for numeric columns. */
    agg?: AggKind
    /** Formatter for aggregated values (defaults to a tabular number). */
    format?: (value: number) => ReactNode
    /** Advanced filter editor kind (auto-detected from data when omitted). */
    filter?: FilterKind | false
    /** Allow long text to wrap in this column when "Wrap text" is on (default true for text). */
    wrap?: boolean
    /** Disable grouping for this column. */
    noGroup?: boolean
  }
}

export const SYSTEM_COLS = { select: '__select', expand: '__expand', actions: '__actions' } as const
export const isSystemCol = (id: string) => id.startsWith('__')

export function colId<T>(c: ColumnDef<T, unknown>): string {
  if (c.id) return c.id
  const ak = (c as { accessorKey?: unknown }).accessorKey
  if (typeof ak === 'string') return ak
  const h = c.header
  return typeof h === 'string' ? h : 'col'
}
