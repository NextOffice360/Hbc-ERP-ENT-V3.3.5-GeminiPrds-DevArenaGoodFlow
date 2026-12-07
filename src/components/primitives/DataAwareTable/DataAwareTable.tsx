import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { flexRender, getCoreRowModel, getExpandedRowModel, getFacetedMinMaxValues, getFacetedRowModel, getFacetedUniqueValues, getFilteredRowModel, getGroupedRowModel, getSortedRowModel, useReactTable, type Column, type ColumnDef, type ColumnFiltersState, type ColumnPinningState, type ColumnSizingState, type ExpandedState, type OnChangeFn, type Row, type RowSelectionState, type SortingState, type Table } from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowDown, ArrowUp, ArrowUpDown, CheckSquare, ChevronDown, ChevronRight, Columns2, Download, EyeOff, Filter, Group, LayoutGrid, ListTree, MoreHorizontal, MoveHorizontal, Pin, PinOff, Rows3, Search, Sigma, WrapText, X } from 'lucide-react'
import { cx, fmtNum } from '@/lib/format'
import { useIsMobile, useKey, useMediaQuery } from '@/lib/hooks'
import { Num, useT } from '@/i18n'
import type { Density } from '@/services/schemas'
import { Checkbox, Spinner, Toggle } from '../atoms'
import { Kebab, Popover, type MenuItem } from '../Popover'
import { HoverActionTrigger } from '../HoverActionTrigger'
import { ViewDensityControl } from '../BlockFrame'
import { contextMenusEnabled, openContextMenu } from '../ContextMenu'
import { BulkBar } from './BulkBar'
import { ColumnPicker } from './ColumnPicker'
import { SavedViewsMenu } from './SavedViewsMenu'
import { exportTableCsv, columnLabel } from './exportCsv'
import { useTableViewState } from './useTableViewState'
import { SYSTEM_COLS, colId, isSystemCol, type FilterKind } from './types'
import { AGG_LABEL, aggregate, detectKind, isFilterEmpty, matchFilter, measureColumn, type FilterValue } from './tableUtils'
import { ColumnFilterEditor, FilterChips, FiltersMenu } from './filters'

export interface DataAwareTableProps<T> {
  tableId: string
  data: T[]
  columns: ColumnDef<T, unknown>[]
  getRowId: (row: T, index: number) => string
  /** Total rows when the server paginates (defaults to data.length). */
  total?: number
  isLoading?: boolean; isFetching?: boolean
  /** Server mode: the table only reports changes; sorting/filtering/pagination happen in the adapter. */
  manual?: { sorting?: boolean; filtering?: boolean; pagination?: boolean }
  sorting?: SortingState; onSortingChange?: (s: SortingState) => void
  globalFilter?: string; onGlobalFilterChange?: (v: string) => void
  page?: number; perPage?: number; onPageChange?: (page: number) => void; onPerPageChange?: (n: number) => void
  enableSelection?: boolean; selectedIds?: string[]; onSelectionChange?: (ids: string[], rows: T[]) => void
  renderExpanded?: (row: Row<T>) => ReactNode
  /** "Expand Context" density: inline metadata chips under each row without opening a page. */
  renderContext?: (row: Row<T>) => ReactNode
  rowActions?: (row: T) => MenuItem[]; quickActions?: (row: T) => ReactNode; onRowClick?: (row: T) => void; rowClassName?: (row: T) => string | undefined; flashIds?: ReadonlySet<string>
  bulkActions?: (sel: { ids: string[]; rows: T[]; clear: () => void }) => ReactNode
  /** Remove RBAC Hidden Sensitive Fields entirely (not just hidden): return true to drop the column. */
  isColumnHidden?: (sensitiveKey: string) => boolean
  title?: ReactNode; toolbar?: ReactNode; toolbarEnd?: ReactNode; searchPlaceholder?: string; hideSearch?: boolean; hideToolbar?: boolean
  exportFileName?: string; maxHeight?: number | string; emptyState?: ReactNode; footer?: ReactNode; defaultDensity?: Density; className?: string
  /** Default sticky leading columns when no column declares meta.sticky. */
  stickyCount?: number
  /** Card layout: auto (phones), always, never. */
  cardMode?: 'auto' | 'cards' | 'table'
  /** Title for a row in context menus / cards (defaults to the first visible cell). */
  rowTitle?: (row: T) => ReactNode
  /** Every row can expand to a structured details panel (hidden columns + `renderExpanded`). Default true. */
  expandable?: boolean
  /** Configurable sticky headers (defaults to true). When false, headers scroll naturally with content. */
  stickyHeader?: boolean
  /** Configurable sticky columns (count or boolean). */
  stickyColumns?: boolean | number
  /** Configurable sticky footer totals row (defaults to true). */
  stickyFooter?: boolean
  /** Configurable sticky rows mode ('header' | 'footer' | 'both' | 'none'). */
  stickyRows?: 'header' | 'footer' | 'both' | 'none'
}

const ROW_H: Record<Density, number> = { compact: 30, standard: 42, context: 42 }
const GRID_OPTIONS = [{ value: 'inherit', label: 'Theme default' }, { value: 'lines', label: 'Lines' }, { value: 'zebra', label: 'Zebra' }, { value: 'excel', label: 'Excel grid' }, { value: 'minimal', label: 'Minimal' }] as const

/**
 * DataAwareTable v2 · TanStack Table v8 + Virtual: sticky header, pinned columns, resize (drag · dbl-click auto-fit), reorder by drag,
 * show/hide, wrap, grouping + aggregates, advanced per-column filters with chips, footer totals, selection totals, saved views carrying
 * everything, Excel-style grid option, responsive cards, keyboard row navigation (↑↓ Enter Space Ctrl+A), right-click row menu,
 * expandable rows, density modes, shift-click range selection, bulk bar, BOM CSV export — server or client mode, persisted per tableId.
 */
export function DataAwareTable<T>(props: DataAwareTableProps<T>) {
  const { tableId, data, getRowId, total, isLoading, isFetching, manual, enableSelection, selectedIds, onSelectionChange, renderExpanded, renderContext, rowActions, quickActions, onRowClick, rowClassName, flashIds, bulkActions, isColumnHidden, title, toolbar, toolbarEnd, searchPlaceholder, hideSearch, hideToolbar, exportFileName, maxHeight = '100%', emptyState, footer, defaultDensity, className, stickyCount = 1, page, perPage, onPageChange, onPerPageChange, cardMode = 'auto', rowTitle, expandable = true, stickyHeader, stickyColumns, stickyFooter, stickyRows } = props
  const idGetter = useCallback((row: T, index: number) => (getRowId ? getRowId(row, index) : String(index)), [getRowId])
  const canExpand = expandable || !!renderExpanded
  const t = useT()
  const mobile = useIsMobile()
  const narrow = useMediaQuery('(max-width: 639px)')
  const view = useTableViewState(tableId, defaultDensity ? { density: defaultDensity } : {})
  const density = view.state.density
  const wrap = !!view.state.wrap
  const searchRef = useRef<HTMLInputElement>(null)
  const parentRef = useRef<HTMLDivElement>(null)
  const cards = cardMode === 'cards' || (cardMode === 'auto' && (mobile || view.state.cardMode === 'cards'))
  const [filtersCollapsed, setFiltersCollapsed] = useState(false)

  /* ── column kinds (auto-detected filter editors) ── */
  const userColumnsRaw = useMemo(() => props.columns.filter((c) => !(c.meta?.sensitive && isColumnHidden?.(c.meta.sensitive))), [props.columns, isColumnHidden])
  const kinds = useMemo<Record<string, FilterKind>>(() => {
    const out: Record<string, FilterKind> = {}
    const sample = data.slice(0, 250)
    for (const c of userColumnsRaw) {
      const id = colId(c); const declared = c.meta?.filter
      if (declared === false) continue
      if (declared) { out[id] = declared; continue }
      const acc = (c as { accessorFn?: (r: T, i: number) => unknown; accessorKey?: string })
      const vals = sample.map((r, i) => (acc.accessorFn ? acc.accessorFn(r, i) : acc.accessorKey ? (r as Record<string, unknown>)[acc.accessorKey] : undefined))
      out[id] = detectKind(vals)
    }
    return out
  }, [userColumnsRaw, data])
  const filterFn = useCallback((row: Row<T>, id: string, value: FilterValue) => matchFilter(row.getValue(id), value), [])
  // Data-aware defaults: numbers / currency / percentages align end with tabular figures, booleans centre — unless the column says otherwise.
  const userColumns = useMemo<ColumnDef<T, unknown>[]>(() => userColumnsRaw.map((c) => { const kind = kinds[colId(c)] as string | undefined; const numeric = kind === 'number' || kind === 'currency' || kind === 'percent'; const meta = { ...c.meta, align: c.meta?.align ?? (numeric ? 'end' : kind === 'boolean' ? 'center' : undefined), className: c.meta?.className ?? (numeric ? 'num' : undefined) } as typeof c.meta; return ({
    ...c, meta, filterFn: c.filterFn ?? (filterFn as never), enableColumnFilter: c.meta?.filter !== false, enableGrouping: !c.meta?.noGroup,
    aggregationFn: c.meta?.agg ? ((_id: string, leaf: Row<T>[]) => aggregate(leaf.map((r) => r.getValue(colId(c))), c.meta!.agg!)) : undefined,
    aggregatedCell: c.aggregatedCell ?? (({ getValue }) => { const v = getValue() as number; return c.meta?.format ? c.meta.format(v) : <Num className="font-medium">{fmtNum(v, c.meta?.agg === 'avg' ? 1 : 0)}</Num> }),
  }) }), [userColumnsRaw, filterFn, kinds])

  /* ── columns: system columns ── */
  const columns = useMemo<ColumnDef<T, unknown>[]>(() => {
    const cols: ColumnDef<T, unknown>[] = []
    if (enableSelection) cols.push({
      id: SYSTEM_COLS.select, size: 38, enableSorting: false, enableHiding: false, enableResizing: false, enableGrouping: false, enableColumnFilter: false,
      header: ({ table }) => (
        <div className="h-full w-full flex items-center justify-center cursor-pointer" onClick={(e) => e.stopPropagation()}>
          <Checkbox
            label="Select all"
            checked={table.getIsAllPageRowsSelected() || table.getIsAllRowsSelected()}
            indeterminate={table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected()}
            onChange={(v) => table.toggleAllRowsSelected(v)}
          />
        </div>
      ),
      cell: ({ row }) => (
        <div
          className="h-full w-full flex items-center justify-center cursor-pointer py-1"
          onClick={(e) => {
            e.stopPropagation()
            toggleRow(row, e.shiftKey)
          }}
          data-testid="select-cell"
        >
          <Checkbox
            label={`Select row ${row.index + 1}`}
            checked={row.getIsSelected()}
            onChange={() => undefined}
          />
        </div>
      ),
    })
    if (canExpand) cols.push({ id: SYSTEM_COLS.expand, size: 28, enableSorting: false, enableHiding: false, enableResizing: false, enableGrouping: false, enableColumnFilter: false, header: '', cell: ({ row }) => row.getIsGrouped() ? null : <button type="button" onClick={(e) => { e.stopPropagation(); row.toggleExpanded() }} className="h-full w-full flex items-center justify-center text-muted hover:text-ink" aria-label={row.getIsExpanded() ? 'Collapse details' : 'Expand details'} aria-expanded={row.getIsExpanded()} data-testid="row-expand"><ChevronRight size={14} className={cx('transition-transform rtl:rotate-180', row.getIsExpanded() && 'rotate-90 rtl:rotate-90')} /></button> })
    cols.push(...userColumns)
    if (rowActions || quickActions) cols.push({ id: SYSTEM_COLS.actions, size: 76, enableSorting: false, enableHiding: true, enableResizing: false, enableGrouping: false, enableColumnFilter: false, header: '', meta: { label: 'Actions column (instead of hover cluster)' }, cell: ({ row }) => row.getIsGrouped() ? null : <HoverActionTrigger className="justify-end w-full">{quickActions?.(row.original)}{rowActions && <Kebab items={rowActions(row.original)} />}</HoverActionTrigger> })
    return cols
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userColumns, enableSelection, canExpand, !!rowActions, !!quickActions])

  /* ── state (controlled ↔ persisted) ── */
  const [innerSorting, setInnerSorting] = useState<SortingState>(view.state.sorting)
  const sorting = props.sorting ?? innerSorting
  const handleSorting: OnChangeFn<SortingState> = useCallback((u) => { const next = typeof u === 'function' ? u(sorting) : u; if (props.onSortingChange) props.onSortingChange(next); else setInnerSorting(next); view.patch({ sorting: next }) }, [sorting, props, view])
  const [innerFilter, setInnerFilter] = useState(view.state.globalFilter)
  const globalFilter = props.globalFilter ?? innerFilter
  const setFilter = useCallback((v: string) => { if (props.onGlobalFilterChange) props.onGlobalFilterChange(v); else setInnerFilter(v); view.patch({ globalFilter: v }) }, [props, view])
  const [innerSel, setInnerSel] = useState<RowSelectionState>({})
  const rowSelection = useMemo<RowSelectionState>(() => (selectedIds ? Object.fromEntries(selectedIds.map((id) => [id, true])) : innerSel), [selectedIds, innerSel])
  const [expanded, setExpanded] = useState<ExpandedState>({})
  const defaultVisibility = useMemo(() => ({ ...Object.fromEntries(userColumns.filter((c) => c.meta?.defaultHidden).map((c) => [colId(c), false])), [SYSTEM_COLS.actions]: false }), [userColumns])
  const columnVisibility = useMemo(() => ({ ...defaultVisibility, ...view.state.columnVisibility }), [defaultVisibility, view.state.columnVisibility])
  /* ── sticky headers & columns configuration (RAW-20) ── */
  const stickyHeaderEnabled = (stickyHeader ?? true) && (stickyRows === undefined || stickyRows === 'header' || stickyRows === 'both') && (view.state.stickyHeader !== false)
  const stickyFooterEnabled = (stickyFooter ?? true) && (stickyRows === undefined || stickyRows === 'footer' || stickyRows === 'both') && (view.state.stickyFooter !== false)
  const effectiveStickyCount = typeof stickyColumns === 'number' ? stickyColumns : stickyColumns === false ? 0 : (view.state.stickyColumnsCount ?? stickyCount)
  const stickyIds = useMemo(() => {
    if (effectiveStickyCount === 0 && !view.state.pinnedLeft.length) return []
    const declared = userColumns.filter((c) => c.meta?.sticky).map(colId)
    const base = declared.length ? declared : userColumns.slice(0, effectiveStickyCount).map(colId)
    return view.state.pinnedLeft.length ? view.state.pinnedLeft : base
  }, [userColumns, effectiveStickyCount, view.state.pinnedLeft])
  const columnPinning = useMemo<ColumnPinningState>(() => ({ left: [...(enableSelection ? [SYSTEM_COLS.select] : []), ...(canExpand ? [SYSTEM_COLS.expand] : []), ...stickyIds], right: rowActions || quickActions ? [SYSTEM_COLS.actions] : [] }), [enableSelection, canExpand, stickyIds, rowActions, quickActions])
  const columnOrder = useMemo(() => { const userIds = userColumns.map(colId); const saved = view.state.columnOrder.filter((id) => userIds.includes(id)); const rest = userIds.filter((id) => !saved.includes(id)); return [...(enableSelection ? [SYSTEM_COLS.select] : []), ...(canExpand ? [SYSTEM_COLS.expand] : []), ...saved, ...rest, ...(rowActions || quickActions ? [SYSTEM_COLS.actions] : [])] }, [userColumns, view.state.columnOrder, enableSelection, canExpand, rowActions, quickActions])
  const [sizingLocal, setSizingLocal] = useState<ColumnSizingState>(view.state.columnSizing ?? {})
  useEffect(() => { setSizingLocal(view.state.columnSizing ?? {}) }, [view.state.columnSizing])
  const grouping = view.state.grouping ?? []
  const columnFilters = useMemo<ColumnFiltersState>(() => (view.state.columnFilters ?? []).filter((f) => !isFilterEmpty(f.value as FilterValue)).map((f) => ({ id: f.id, value: f.value })), [view.state.columnFilters])
  const filtersById = useMemo(() => Object.fromEntries(columnFilters.map((f) => [f.id, f.value as FilterValue])) as Record<string, FilterValue | undefined>, [columnFilters])
  const setColumnFilter = useCallback((id: string, v: FilterValue | undefined) => view.patch((s) => ({ columnFilters: [...(s.columnFilters ?? []).filter((f) => f.id !== id), ...(v && !isFilterEmpty(v) ? [{ id, value: v }] : [])] })), [view])
  const clearFilters = useCallback(() => view.patch({ columnFilters: [] }), [view])
  const setGrouping = useCallback((g: string[]) => { view.patch({ grouping: g }); setExpanded(g.length ? true : {}) }, [view])

  const table = useReactTable<T>({
    data, columns, getRowId,
    state: { sorting, globalFilter, rowSelection, expanded, columnVisibility, columnPinning, columnOrder, columnSizing: sizingLocal, grouping, columnFilters },
    onSortingChange: handleSorting, onGlobalFilterChange: (u) => setFilter(typeof u === 'function' ? u(globalFilter) : (u as string)),
    onRowSelectionChange: (u) => { const next = typeof u === 'function' ? u(rowSelection) : u; setInnerSel(next); onSelectionChange?.(Object.keys(next).filter((k) => next[k]), data.filter((r, i) => next[idGetter(r, i)])) },
    onExpandedChange: setExpanded,
    onColumnVisibilityChange: (u) => view.patch((s) => ({ columnVisibility: typeof u === 'function' ? u({ ...defaultVisibility, ...s.columnVisibility }) : u })),
    onColumnPinningChange: (u) => { const next = typeof u === 'function' ? u(columnPinning) : u; view.patch({ pinnedLeft: (next.left ?? []).filter((id) => !isSystemCol(id)) }) },
    onColumnOrderChange: (u) => { const next = typeof u === 'function' ? u(columnOrder) : u; view.patch({ columnOrder: next.filter((id) => !isSystemCol(id)) }) },
    onColumnSizingChange: (u) => setSizingLocal((s) => (typeof u === 'function' ? u(s) : u)),
    onGroupingChange: (u) => setGrouping(typeof u === 'function' ? u(grouping) : u),
    onColumnFiltersChange: (u) => { const next = typeof u === 'function' ? u(columnFilters) : u; view.patch({ columnFilters: next.map((f) => ({ id: f.id, value: f.value as FilterValue })) }) },
    columnResizeMode: 'onChange', enableColumnResizing: true,
    enableMultiSort: true, isMultiSortEvent: (e) => !!(e as unknown as { shiftKey?: boolean }).shiftKey, maxMultiSortColCount: 3, // Shift+click adds a secondary / tertiary sort
    enableRowSelection: !!enableSelection, enableExpanding: canExpand || grouping.length > 0, getRowCanExpand: (row) => row.getIsGrouped() || canExpand,
    manualSorting: !!manual?.sorting, manualFiltering: !!manual?.filtering, manualPagination: true,
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(), getFilteredRowModel: getFilteredRowModel(), getExpandedRowModel: getExpandedRowModel(), getGroupedRowModel: getGroupedRowModel(), getFacetedRowModel: getFacetedRowModel(), getFacetedUniqueValues: getFacetedUniqueValues(), getFacetedMinMaxValues: getFacetedMinMaxValues(),
    globalFilterFn: (row, _colId, value: string) => { const toks = String(value).toLowerCase().split(/\s+/).filter(Boolean); if (!toks.length) return true; const hay = row.getAllCells().filter((c) => !isSystemCol(c.column.id)).map((c) => { const v = c.getValue(); return typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '') }).join(' | ').toLowerCase(); return toks.every((tk) => hay.includes(tk)) },
  })
  // persist column sizes when a resize gesture ends
  const resizing = table.getState().columnSizingInfo.isResizingColumn
  const prevResizing = useRef<string | false>(false)
  useEffect(() => { if (prevResizing.current && !resizing) view.patch({ columnSizing: sizingLocal }); prevResizing.current = resizing }, [resizing]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ── shift-click range selection ── */
  const lastClicked = useRef<string | null>(null)
  const toggleRow = (row: Row<T>, shift: boolean) => {
    const rows = table.getRowModel().rows
    if (shift && lastClicked.current) {
      const a = rows.findIndex((r) => r.id === lastClicked.current), b = rows.findIndex((r) => r.id === row.id)
      if (a >= 0 && b >= 0) { const next = { ...rowSelection }; for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if (!rows[i]!.getIsGrouped()) next[rows[i]!.id] = true; table.setRowSelection(next); return }
    }
    lastClicked.current = row.id
    row.toggleSelected()
  }
  const selectedCount = Object.values(rowSelection).filter(Boolean).length
  const clearSelection = useCallback(() => { table.resetRowSelection(); setInnerSel({}); onSelectionChange?.([], []) }, [table, onSelectionChange])
  useKey('Escape', () => { if (selectedCount) clearSelection() }, { enabled: selectedCount > 0 })
  useKey('/', (e) => { if (!hideSearch && searchRef.current) { e.preventDefault(); searchRef.current.focus(); searchRef.current.select() } }, { enabled: !hideSearch })

  /* ── virtualization ── */
  const rows = table.getRowModel().rows
  const rowH = ROW_H[density]
  const defaultCardCols = narrow ? 1 : 2 // phones: one card per row so values are never cut; the user's choice (Cards per row) wins
  const cardCols = cards ? Math.max(1, Math.min(4, view.state.cardCols ?? defaultCardCols)) : 1
  const virt = useVirtualizer({ count: cards ? Math.ceil(rows.length / cardCols) : rows.length, getScrollElement: () => parentRef.current, estimateSize: () => (cards ? 148 : rowH + (density === 'context' && renderContext ? 26 : 0)), overscan: 12, measureElement: (el) => el.getBoundingClientRect().height })
  useEffect(() => { virt.measure() }, [density, expanded, wrap, cards, cardCols, virt])
  const items = virt.getVirtualItems()
  const padTop = items.length ? items[0]!.start : 0
  const padBottom = items.length ? virt.getTotalSize() - items[items.length - 1]!.end : 0
  const colCount = table.getVisibleLeafColumns().length

  /* ── keyboard row navigation ── */
  const [active, setActive] = useState<number>(-1)
  useEffect(() => { if (active >= rows.length) setActive(rows.length - 1) }, [rows.length, active])
  const onKeyNav = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable], [role=menu], button:not([data-row-focus])')) return
    const n = rows.length; if (!n) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const next = e.key === 'ArrowDown' ? Math.min(n - 1, active + 1) : Math.max(0, active - 1); setActive(next); virt.scrollToIndex(next, { align: 'auto' }) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); virt.scrollToIndex(0) } else if (e.key === 'End') { e.preventDefault(); setActive(n - 1); virt.scrollToIndex(n - 1) }
    else if (e.key === 'PageDown' || e.key === 'PageUp') { e.preventDefault(); const step = Math.max(1, Math.floor((parentRef.current?.clientHeight ?? 400) / rowH) - 1); const next = e.key === 'PageDown' ? Math.min(n - 1, active + step) : Math.max(0, active - step); setActive(next); virt.scrollToIndex(next) }
    else if (e.key === 'Enter' && active >= 0) { const r = rows[active]!; if (r.getIsGrouped()) r.toggleExpanded(); else onRowClick?.(r.original) }
    else if (e.key === ' ' && active >= 0 && enableSelection) { e.preventDefault(); const r = rows[active]!; if (!r.getIsGrouped()) toggleRow(r, e.shiftKey) }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && enableSelection) { e.preventDefault(); table.toggleAllRowsSelected(true) }
    else if (e.key === 'ArrowRight' && active >= 0 && rows[active]!.getCanExpand()) rows[active]!.toggleExpanded(true)
    else if (e.key === 'ArrowLeft' && active >= 0 && rows[active]!.getCanExpand()) rows[active]!.toggleExpanded(false)
  }

  /* ── floating row-action cluster (hover · keyboard focus · touch long-press) ── */
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [scrollBox, setScrollBox] = useState({ left: 0, width: 0 })
  const clusterRef = useRef<HTMLDivElement>(null)
  const hideTimer = useRef<number | undefined>(undefined)
  const actionsColumnVisible = table.getColumn(SYSTEM_COLS.actions)?.getIsVisible() ?? false
  const clusterOn = !!(rowActions || quickActions) && !actionsColumnVisible && !cards
  useEffect(() => { const el = parentRef.current; if (!el) return; const upd = () => setScrollBox({ left: el.scrollLeft, width: el.clientWidth }); upd(); el.addEventListener('scroll', upd); const ro = new ResizeObserver(upd); ro.observe(el); return () => { el.removeEventListener('scroll', upd); ro.disconnect() } }, [])
  useEffect(() => { if (active >= 0 && clusterOn) setHoverIdx(active) }, [active, clusterOn])
  const showCluster = (i: number) => { window.clearTimeout(hideTimer.current); setHoverIdx(i) }
  const scheduleHide = () => { window.clearTimeout(hideTimer.current); hideTimer.current = window.setTimeout(() => setHoverIdx(null), 160) }
  const hoverRow = hoverIdx !== null ? rows[hoverIdx] : undefined
  const hoverItem = hoverIdx !== null ? items.find((v) => v.index === hoverIdx) : undefined
  const pressTimer = useRef<number | undefined>(undefined)
  const swipe = useRef<{ x: number; y: number; idx: number } | null>(null)
  /* ── expanded details (hidden columns by default, configurable per table) ── */
  const detailColumns = useMemo(() => { const chosen = view.state.expandedColumns; const all = table.getAllLeafColumns().filter((c) => !isSystemCol(c.id)); return chosen ? all.filter((c) => chosen.includes(c.id)) : all.filter((c) => !c.getIsVisible()) }, [view.state.expandedColumns, table, columnVisibility]) // eslint-disable-line react-hooks/exhaustive-deps
  const [detailPicker, setDetailPicker] = useState(false)
  const renderDetails = (row: Row<T>) => {
    const cells = row.getAllCells().filter((c) => detailColumns.some((d) => d.id === c.column.id))
    const facts = cells.map((c) => ({ id: c.id, label: columnLabel(c.column), node: flexRender(c.column.columnDef.cell, c.getContext()), raw: c.getValue() })).filter((f) => !(f.raw === null || f.raw === undefined || f.raw === ''))
    return (
      <div className="flex flex-col gap-2.5 text-sm p-3 bg-surface-2/40 border border-line/60 rounded-hbc-sm shadow-2xs" data-testid="row-details">
        {facts.length > 0 && (
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-2.5 bg-surface p-2.5 rounded border border-line/50">
            {facts.map((f) => (
              <div key={f.id} className="min-w-0 border-b border-line/40 pb-1 last:border-0">
                <dt className="text-2xs uppercase tracking-wider text-muted font-semibold truncate">{f.label}</dt>
                <dd className="truncate text-xs font-medium text-ink mt-0.5">{f.node}</dd>
              </div>
            ))}
          </dl>
        )}
        {renderExpanded && <div className="min-w-0">{renderExpanded(row)}</div>}
        {renderContext && !renderExpanded && (
          <div className="p-2.5 bg-surface rounded border border-line/50 flex flex-wrap gap-2 items-center text-xs text-muted">
            {renderContext(row)}
          </div>
        )}
        {(rowActions || quickActions) && (
          <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-line/50 justify-end">
            {quickActions?.(row.original)}
            {rowActions?.(row.original).filter((a) => !a.divider && a.onClick).slice(0, 6).map((a, i) => (
              <button key={i} type="button" disabled={a.disabled} onClick={(e) => { e.stopPropagation(); a.onClick?.() }} className={cx('btn btn-outline btn-xs gap-1', a.danger && 'text-danger')} title={typeof a.sub === 'string' ? a.sub : undefined}>
                {a.icon}
                <span>{a.label}</span>
              </button>
            ))}
          </div>
        )}
        {facts.length === 0 && !renderExpanded && !renderContext && <div className="text-xs text-muted">All columns are already visible — choose “Expanded details…” in Table options to pick what shows here.</div>}
      </div>
    )
  }

  /* ── column drag-reorder ── */
  const dragCol = useRef<string | null>(null)
  const [dropCol, setDropCol] = useState<string | null>(null)
  // the dragged id travels in the dataTransfer payload (set in onDragStart) so a stale ref from an aborted drag can never move the wrong column
  useEffect(() => { const reset = () => { dragCol.current = null; setDropCol(null) }; window.addEventListener('dragend', reset); window.addEventListener('drop', reset); return () => { window.removeEventListener('dragend', reset); window.removeEventListener('drop', reset) } }, [])
  const onHeaderDrop = (targetId: string, payload?: string) => {
    const from = payload || dragCol.current; dragCol.current = null; setDropCol(null)
    if (!from || from === targetId || isSystemCol(targetId)) return
    const order = table.getAllLeafColumns().map((c) => c.id).filter((id) => !isSystemCol(id))
    const a = order.indexOf(from), b = order.indexOf(targetId); if (a < 0 || b < 0) return
    order.splice(a, 1); order.splice(b, 0, from)
    view.patch({ columnOrder: order })
  }
  const autoFit = (id: string) => { const w = measureColumn(parentRef.current, id); if (w) { const next = { ...sizingLocal, [id]: w }; setSizingLocal(next); view.patch({ columnSizing: next }) } }
  const autoFitAll = () => { const next = { ...sizingLocal }; for (const c of table.getVisibleLeafColumns()) { if (isSystemCol(c.id)) continue; const w = measureColumn(parentRef.current, c.id); if (w) next[c.id] = w } setSizingLocal(next); view.patch({ columnSizing: next }) }
  // First-paint auto-fit: when this table has no stored column sizes, every column is fitted to its data (header included) and the
  // remaining width is spread over the text columns — names and headers are never cut while an empty column hogs space.
  // Sizes the user dragged or saved always win; "Reset view" brings auto-fit back.
  const fitted = useRef('')
  useEffect(() => {
    if (cards || isLoading || rows.length === 0 || !view.loaded) return
    if (Object.keys(view.state.columnSizing ?? {}).length) return
    const key = table.getVisibleLeafColumns().map((c) => c.id).join('|')
    if (fitted.current === key) return
    const raf = requestAnimationFrame(() => {
      const el = parentRef.current; if (!el) return
      const next: ColumnSizingState = {}
      const natural: Record<string, number> = {}
      let total = 0; const flex: string[] = []
      for (const c of table.getVisibleLeafColumns()) {
        if (isSystemCol(c.id)) { total += c.getSize(); continue }
        const nat = measureColumn(el, c.id, 56, 1200) ?? c.getSize()
        const w = Math.min(nat, 400) // long names start capped; spare width goes back to them first (below)
        natural[c.id] = nat; next[c.id] = w; total += w
        if (c.columnDef.meta?.align !== 'end') flex.push(c.id)
      }
      let slack = el.clientWidth - total - 2
      // 1. columns that were capped get their natural width back (widest shortfall first)
      const capped = Object.keys(natural).filter((id) => natural[id]! > next[id]!).sort((a, b) => (natural[b]! - next[b]!) - (natural[a]! - next[a]!))
      for (const id of capped) { if (slack <= 0) break; const give = Math.min(slack, natural[id]! - next[id]!); next[id] = next[id]! + give; slack -= give }
      // 2. whatever is left is spread over the text columns so the grid always fills its box
      if (slack > 0 && flex.length) { const sum = flex.reduce((a, id) => a + next[id]!, 0); for (const id of flex) next[id] = Math.round(next[id]! + (slack * next[id]!) / sum) }
      fitted.current = key
      setSizingLocal(next)
    })
    return () => cancelAnimationFrame(raf)
  }, [cards, isLoading, rows.length, view.loaded, view.state.columnSizing, columnVisibility]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ── pinned & sticky cell styles (RAW-20) ── */
  const pinStyle = (column: Column<T, unknown>, header = false): CSSProperties => {
    const pinned = column.getIsPinned()
    const base: CSSProperties = { width: column.getSize(), minWidth: column.getSize(), maxWidth: column.getSize() }
    if (header) {
      if (pinned) {
        return {
          ...base,
          position: 'sticky',
          top: stickyHeaderEnabled ? 0 : undefined,
          zIndex: 35,
          [pinned === 'left' ? 'left' : 'right']: pinned === 'left' ? column.getStart('left') : column.getAfter('right'),
          boxShadow: pinned === 'left' && column.getIsLastColumn('left') ? 'inset -1px 0 0 rgb(var(--hbc-border))' : pinned === 'right' && column.getIsFirstColumn('right') ? 'inset 1px 0 0 rgb(var(--hbc-border))' : undefined,
        }
      }
      return {
        ...base,
        position: stickyHeaderEnabled ? 'sticky' : 'static',
        top: stickyHeaderEnabled ? 0 : undefined,
        zIndex: 15,
      }
    }
    if (!pinned) return base
    const isLastLeft = pinned === 'left' && column.getIsLastColumn('left')
    const isFirstRight = pinned === 'right' && column.getIsFirstColumn('right')
    return {
      ...base,
      position: 'sticky',
      zIndex: 10,
      [pinned === 'left' ? 'left' : 'right']: pinned === 'left' ? column.getStart('left') : column.getAfter('right'),
      boxShadow: isLastLeft ? 'inset -1px 0 0 rgb(var(--hbc-border))' : isFirstRight ? 'inset 1px 0 0 rgb(var(--hbc-border))' : undefined,
    }
  }
  const alignCls = (a?: string) => (a === 'end' ? 'text-end' : a === 'center' ? 'text-center' : 'text-start')
  const headerMenu = (column: Column<T, unknown>): MenuItem[] => [
    { label: 'Sort ascending', icon: <ArrowUp size={13} />, disabled: !column.getCanSort(), onClick: () => column.toggleSorting(false) },
    { label: 'Sort descending', icon: <ArrowDown size={13} />, disabled: !column.getCanSort(), onClick: () => column.toggleSorting(true) },
    { label: 'Clear sort', icon: <ArrowUpDown size={13} />, disabled: !column.getIsSorted(), onClick: () => column.clearSorting() },
    { divider: true, label: '' },
    { label: 'Filter by this column…', icon: <Filter size={13} />, disabled: !column.getCanFilter() || column.columnDef.meta?.filter === false, onClick: () => setFilterEditor(column.id) },
    { label: grouping.includes(column.id) ? 'Ungroup' : 'Group by this column', icon: <Group size={13} />, disabled: !column.getCanGroup(), onClick: () => setGrouping(grouping.includes(column.id) ? grouping.filter((g) => g !== column.id) : [...grouping, column.id]) },
    { divider: true, label: '' },
    { label: 'Auto-fit width', icon: <MoveHorizontal size={13} />, onClick: () => autoFit(column.id), sub: 'double-click the edge' },
    { label: column.getIsPinned() === 'left' ? 'Unpin column' : 'Pin to start', icon: column.getIsPinned() === 'left' ? <PinOff size={13} /> : <Pin size={13} />, onClick: () => column.pin(column.getIsPinned() === 'left' ? false : 'left') },
    { label: 'Hide column', icon: <EyeOff size={13} />, disabled: column.columnDef.enableHiding === false, onClick: () => column.toggleVisibility(false) },
  ]
  const [filterEditor, setFilterEditor] = useState<string | null>(null)
  const totalRows = total ?? (manual?.filtering ? data.length : table.getFilteredRowModel().rows.length)
  const selected = table.getSelectedRowModel().rows.map((r) => r.original)
  const selectedKeys = table.getSelectedRowModel().rows.map((r) => r.id)
  const sig = (s: { columnVisibility: unknown; sorting: unknown; density: unknown; columnOrder?: unknown; grouping?: unknown; columnFilters?: unknown; columnSizing?: unknown; wrap?: unknown }) => JSON.stringify([s.columnVisibility, s.sorting, s.density, s.columnOrder ?? [], s.grouping ?? [], s.columnFilters ?? [], s.wrap ?? false])
  const activeView = view.views.find((v) => sig(v.state) === sig(view.state))
  const aggCols = table.getVisibleLeafColumns().filter((c) => c.columnDef.meta?.agg)
  const filteredLeaf = table.getFilteredRowModel().rows
  const footerAgg = (c: Column<T, unknown>, source: Row<T>[]) => { const k = c.columnDef.meta!.agg!; const v = aggregate(source.map((r) => r.getValue(c.id)), k); return c.columnDef.meta?.format ? c.columnDef.meta.format(v) : <Num>{fmtNum(v, k === 'avg' ? 1 : 0)}</Num> }
  const showFooter = view.state.showFooter !== false && aggCols.length > 0 && !cards
  const gridStyle = view.state.gridStyle && view.state.gridStyle !== 'inherit' ? view.state.gridStyle : undefined
  const rowCtx = (e: React.MouseEvent, row: Row<T>) => { if (!rowActions || row.getIsGrouped() || !contextMenusEnabled()) return; openContextMenu(e, rowActions(row.original), rowTitle ? rowTitle(row.original) : String(row.getVisibleCells().find((c) => !isSystemCol(c.column.id))?.getValue() ?? '')) }
  const tableMenu: MenuItem[] = [
    { label: wrap ? 'Single-line cells' : 'Wrap text (auto row height)', icon: <WrapText size={13} />, onClick: () => view.patch({ wrap: !wrap }) },
    { label: showFooter ? 'Hide totals row' : 'Show totals row', icon: <Sigma size={13} />, disabled: aggCols.length === 0, onClick: () => view.patch({ showFooter: !(view.state.showFooter !== false) }) },
    { label: cards ? 'Table layout' : 'Card layout', icon: cards ? <Rows3 size={13} /> : <LayoutGrid size={13} />, disabled: mobile, onClick: () => view.patch({ cardMode: cards ? 'table' : 'cards' }) },
    { label: 'Auto-fit all columns', icon: <MoveHorizontal size={13} />, onClick: autoFitAll },
    { label: 'Expanded details…', icon: <ListTree size={13} />, sub: view.state.expandedColumns ? `${view.state.expandedColumns.length} chosen` : 'hidden columns (default)', onClick: () => setDetailPicker(true) },
    ...(cards ? [1, 2, 3].map<MenuItem>((n) => ({ label: `Cards per row · ${n}`, checked: cardCols === n, onClick: () => view.patch({ cardCols: n }) })) : []),
    { divider: true, label: '' },
    ...GRID_OPTIONS.map<MenuItem>((g) => ({ label: `Grid · ${g.label}`, checked: (view.state.gridStyle ?? 'inherit') === g.value, onClick: () => view.patch({ gridStyle: g.value }) })),
    { divider: true, label: '' },
    { divider: true, label: '' },
    { label: stickyHeaderEnabled ? 'Unfreeze header row' : 'Freeze header row (sticky)', icon: <Pin size={13} />, checked: stickyHeaderEnabled, onClick: () => view.patch({ stickyHeader: !stickyHeaderEnabled }) },
    { label: 'Freeze first column', checked: (view.state.pinnedLeft?.length ?? effectiveStickyCount) === 1, onClick: () => view.patch({ pinnedLeft: userColumns.slice(0, 1).map(colId), stickyColumnsCount: 1 }) },
    { label: 'Freeze 2 columns', checked: (view.state.pinnedLeft?.length ?? effectiveStickyCount) === 2, onClick: () => view.patch({ pinnedLeft: userColumns.slice(0, 2).map(colId), stickyColumnsCount: 2 }) },
    ...(stickyIds.length > 0 ? [{ label: 'Unfreeze all columns', icon: <PinOff size={13} />, onClick: () => view.patch({ pinnedLeft: [], stickyColumnsCount: 0 }) }] : []),
    ...(aggCols.length > 0 ? [{ label: stickyFooterEnabled ? 'Unfreeze totals row' : 'Freeze totals row (sticky)', icon: <Sigma size={13} />, checked: stickyFooterEnabled, onClick: () => view.patch({ stickyFooter: !stickyFooterEnabled }) }] : []),
    ...(canExpand || grouping.length > 0 ? [
      { divider: true, label: '' },
      { label: 'Expand all rows', icon: <ChevronDown size={13} />, onClick: () => table.toggleAllRowsExpanded(true) },
      { label: 'Collapse all rows', icon: <ChevronRight size={13} />, onClick: () => table.toggleAllRowsExpanded(false) },
    ] : []),
    ...(enableSelection ? [
      { divider: true, label: '' },
      { label: 'Select all rows', icon: <CheckSquare size={13} />, onClick: () => table.toggleAllRowsSelected(true) },
      { label: 'Clear selection', icon: <X size={13} />, disabled: selectedCount === 0, onClick: clearSelection },
    ] : []),
    { divider: true, label: '' },
    { label: 'Export CSV (all rows)', icon: <Download size={13} />, onClick: () => exportTableCsv(table, { fileName: exportFileName ?? tableId }) },
    { label: 'Export CSV (selected)', icon: <Download size={13} />, disabled: selectedCount === 0, onClick: () => exportTableCsv(table, { fileName: exportFileName ?? tableId, onlySelected: true }) },
    { label: 'Reset view', onClick: view.reset, danger: true },
  ]
  const cellCls = (c: Column<T, unknown>) => cx('px-2 border-b border-line/60 align-middle', wrap && c.columnDef.meta?.wrap !== false ? 'whitespace-normal break-words py-1.5' : 'whitespace-nowrap overflow-hidden text-ellipsis', density === 'compact' ? 'text-xs' : 'text-t-md', alignCls(c.columnDef.meta?.align), c.columnDef.meta?.className)

  return (
    <div className={cx('flex flex-col gap-2 min-h-0', className)} data-testid={`dat-${tableId}`}>
      {!hideToolbar && (
        <div className="flex items-center gap-2 flex-wrap">
          {title && <div className="font-semibold text-sm me-1">{title}</div>}
          {!hideSearch && (
            <div className="relative flex-1 min-w-[200px] max-w-xl">
              <Search size={15} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
              <input ref={searchRef} value={globalFilter} onChange={(e) => setFilter(e.target.value)} placeholder={searchPlaceholder ?? t('a.search')} className="input ps-8 pe-14" onKeyDown={(e) => { if (e.key === 'Escape') { setFilter(''); (e.target as HTMLInputElement).blur() } if (e.key === 'ArrowDown') { e.preventDefault(); parentRef.current?.focus(); setActive(0) } }} />
              <span className="absolute end-2 top-1/2 -translate-y-1/2 flex items-center gap-1">{globalFilter ? <button type="button" onClick={() => setFilter('')} className="text-muted hover:text-ink" aria-label="Clear"><X size={13} /></button> : <kbd className="kbd">/</kbd>}{isFetching && !isLoading && <Spinner size={12} className="text-muted" />}</span>
            </div>
          )}
          {toolbar}
          <span className="flex-1" />
          {!mobile && <div className="inline-flex rounded-hbc-sm border border-line bg-surface-2 p-0.5" role="radiogroup" aria-label="Layout" data-testid="layout-toggle"><button type="button" role="radio" aria-checked={!cards} onClick={() => view.patch({ cardMode: 'table' })} className={cx('rounded-[calc(var(--hbc-radius)*0.5)] px-2 py-1 inline-flex items-center gap-1 text-xs', !cards ? 'bg-surface text-ink shadow-hbc' : 'text-muted hover:text-ink')} title="Table / list"><Rows3 size={13} /><span className="hidden xl:inline">List</span></button><button type="button" role="radio" aria-checked={cards} onClick={() => view.patch({ cardMode: 'cards' })} className={cx('rounded-[calc(var(--hbc-radius)*0.5)] px-2 py-1 inline-flex items-center gap-1 text-xs', cards ? 'bg-surface text-ink shadow-hbc' : 'text-muted hover:text-ink')} title="Cards / grid"><LayoutGrid size={13} /><span className="hidden xl:inline">Grid</span></button></div>}
          <FiltersMenu table={table} kinds={kinds} filters={filtersById} setFilter={setColumnFilter} clearAll={clearFilters} />
          <button
            type="button"
            onClick={() => setFiltersCollapsed(!filtersCollapsed)}
            className="btn btn-outline btn-sm gap-1"
            title={filtersCollapsed ? 'Expand filter chips' : 'Collapse filter chips'}
            data-testid="table-collapse-filters"
          >
            <Filter size={13} />
            <ChevronDown size={12} className={cx('transition-transform duration-200', filtersCollapsed && '-rotate-90 rtl:rotate-90')} />
          </button>
          <ViewDensityControl value={density} onChange={view.setDensity} />
          <ColumnPicker table={table} onReset={view.reset} onPin={(id, pinned) => table.getColumn(id)?.pin(pinned ? 'left' : false)} />
          <SavedViewsMenu views={view.views} activeName={activeView?.name} onApply={view.applyView} onSave={view.saveCurrentAs} onSetDefault={view.setDefault} onRemove={view.removeView} />
          <button type="button" onClick={() => exportTableCsv(table, { fileName: exportFileName ?? tableId, onlySelected: selectedCount > 0 })} className="btn btn-outline btn-sm" title={`${t('a.export')} · UTF-8 BOM · barcodes protected`}><Download size={14} />{selectedCount > 0 && <span className="num">{selectedCount}</span>}</button>
          <Kebab items={tableMenu} trigger={<MoreHorizontal size={15} />} label="Table options" width={260} className="btn-outline !rounded-[var(--hbc-btn-radius)] !w-8 !h-8" />
          {toolbarEnd}
        </div>
      )}
      {!filtersCollapsed && (
        <>
          <FilterChips table={table} filters={filtersById} setFilter={setColumnFilter} clearAll={clearFilters} grouping={grouping} setGrouping={setGrouping} />
          {detailPicker && (
            <div className="card p-3 flex flex-col gap-2 text-sm" data-testid="detail-picker">
              <div className="flex items-center gap-2"><ListTree size={14} className="text-muted" /><span className="font-medium text-xs">Expanded details · choose what the ▸ panel shows</span><span className="flex-1" /><button type="button" onClick={() => view.patch({ expandedColumns: undefined })} className="btn btn-ghost btn-sm">Hidden columns (default)</button><button type="button" onClick={() => setDetailPicker(false)} className="btn btn-primary btn-sm">Done</button></div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-1">{table.getAllLeafColumns().filter((c) => !isSystemCol(c.id)).map((c) => { const on = detailColumns.some((d) => d.id === c.id); return <Toggle key={c.id} size="sm" checked={on} onChange={(v) => { const cur = detailColumns.map((d) => d.id); view.patch({ expandedColumns: v ? [...cur, c.id] : cur.filter((x) => x !== c.id) }) }} label={<span className="text-xs">{columnLabel(c)}</span>} ariaLabel={`Detail: ${columnLabel(c)}`} /> })}</div>
            </div>
          )}
          {filterEditor && table.getColumn(filterEditor) && (
            <div className="card p-2 flex items-center gap-2 flex-wrap text-sm" data-testid="inline-filter"><Filter size={14} className="text-muted" /><span className="font-medium text-xs">{columnLabel(table.getColumn(filterEditor)!)}</span><div className="flex-1 min-w-[220px] max-w-md"><ColumnFilterEditor column={table.getColumn(filterEditor)!} kind={kinds[filterEditor] ?? 'text'} value={filtersById[filterEditor]} onChange={(v) => setColumnFilter(filterEditor, v)} /></div><button type="button" onClick={() => setFilterEditor(null)} className="btn btn-ghost btn-sm">Done</button></div>
          )}
        </>
      )}
      <BulkBar count={selectedCount} total={totalRows} onSelectAll={() => table.toggleAllRowsSelected(true)} onClear={clearSelection} totals={aggCols.filter((c) => c.columnDef.meta?.agg === 'sum').map((c) => ({ label: columnLabel(c), value: footerAgg(c, table.getSelectedRowModel().rows) }))}>{bulkActions?.({ ids: selectedKeys, rows: selected, clear: clearSelection })}</BulkBar>
      <div className="flex flex-col min-h-0 border border-line rounded-hbc overflow-hidden bg-surface" style={{ maxHeight }} data-grid={gridStyle}>
        <div ref={parentRef} tabIndex={0} role="grid" aria-rowcount={rows.length} aria-multiselectable={enableSelection || undefined} onKeyDown={onKeyNav} onMouseLeave={scheduleHide} className="overflow-auto flex-1 min-h-0 relative outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-inset">
          {clusterOn && hoverRow && hoverItem && !hoverRow.getIsGrouped() && (
            <div ref={clusterRef} className="row-cluster" data-testid="row-cluster" onMouseEnter={() => window.clearTimeout(hideTimer.current)} onMouseLeave={scheduleHide} onClick={(e) => e.stopPropagation()} style={{ top: hoverItem.start + (parentRef.current?.querySelector('thead')?.offsetHeight ?? 34) + Math.max(0, (Math.min(hoverItem.size, rowH + 6) - 30) / 2), left: Math.max(0, scrollBox.left + scrollBox.width - (clusterRef.current?.offsetWidth ?? 120) - 10) }}>
              {quickActions?.(hoverRow.original)}
              {canExpand && <button type="button" className="btn btn-ghost btn-icon-sm" aria-label={hoverRow.getIsExpanded() ? 'Collapse details' : 'Expand details'} title={hoverRow.getIsExpanded() ? 'Collapse details' : 'Expand details'} onClick={() => hoverRow.toggleExpanded()}><ChevronRight size={14} className={cx('transition-transform', hoverRow.getIsExpanded() && 'rotate-90')} /></button>}
              {rowActions && <Kebab items={rowActions(hoverRow.original)} label="Row actions" />}
            </div>
          )}
          {cards ? (
            <div className="relative" style={{ height: virt.getTotalSize() }} data-card-cols={cardCols}>
              {items.map((vi) => { const group = rows.slice(vi.index * cardCols, vi.index * cardCols + cardCols); return (
                <div key={vi.key} data-index={vi.index} ref={virt.measureElement} className="absolute left-0 right-0 grid gap-2 p-1.5" style={{ transform: `translateY(${vi.start}px)`, gridTemplateColumns: `repeat(${cardCols}, minmax(0, 1fr))` }}>
                  {group.map((row) => { const rowIndex = rows.indexOf(row); const cells = row.getVisibleCells().filter((c) => !isSystemCol(c.column.id)); const [first, ...rest] = cells; const sel = row.getIsSelected(); return (
                  <div key={row.id} onClick={() => { setActive(rowIndex); onRowClick?.(row.original) }} onContextMenu={(e) => rowCtx(e, row)} onTouchStart={(e) => { const tch = e.touches[0]; if (tch) swipe.current = { x: tch.clientX, y: tch.clientY, idx: rowIndex } }} onTouchEnd={(e) => { const sw = swipe.current; swipe.current = null; const tch = e.changedTouches[0]; if (!sw || !tch) return; const dx = tch.clientX - sw.x, dy = tch.clientY - sw.y; if (Math.abs(dx) > 60 && Math.abs(dy) < 40) { if (dx < 0 && rowActions) openContextMenu({ clientX: tch.clientX, clientY: tch.clientY }, rowActions(row.original), rowTitle ? rowTitle(row.original) : undefined); else if (dx > 0 && enableSelection) toggleRow(row, false) } }} data-swipe="actions" className={cx('card p-3 flex flex-col gap-1.5 hr-parent touch-pan-y min-w-0', onRowClick && 'cursor-pointer', sel && 'border-selected/50 bg-selected/5', active === rowIndex && 'ring-2 ring-selected/30', flashIds?.has(row.id) && 'row-flash', rowClassName?.(row.original))}>
                    {row.getIsGrouped() ? <button type="button" onClick={(e) => { e.stopPropagation(); row.toggleExpanded() }} className="flex items-center gap-2 text-sm font-medium"><ChevronRight size={14} className={cx('transition-transform', row.getIsExpanded() && 'rotate-90')} />{String(row.groupingValue ?? '—')}<span className="chip bg-surface-2 text-muted num">{row.subRows.length}</span></button> : <>
                      <div className="flex items-start gap-2">{enableSelection && <Checkbox label="Select row" checked={sel} onChange={() => undefined} onClick={(e) => { e.stopPropagation(); toggleRow(row, e.shiftKey) }} className="mt-0.5" />}<div className="flex-1 min-w-0 font-medium text-sm">{first ? flexRender(first.column.columnDef.cell, first.getContext()) : null}</div>{(rowActions || quickActions) && <span className="flex items-center gap-1 -me-1">{quickActions?.(row.original)}{rowActions && <Kebab items={rowActions(row.original)} />}</span>}</div>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs">{rest.map((c) => { const v = c.getValue(); if (v === null || v === undefined || v === '') return null; return <div key={c.id} className="contents"><dt className="text-muted truncate">{columnLabel(c.column)}</dt><dd className={cx('min-w-0 break-words', alignCls(c.column.columnDef.meta?.align))}>{flexRender(c.column.columnDef.cell, c.getContext())}</dd></div> })}</dl>
                      {renderContext && <div className="flex flex-wrap gap-1 pt-1 border-t border-line/50 text-xs text-muted">{renderContext(row)}</div>}
                      {canExpand && <button type="button" onClick={(e) => { e.stopPropagation(); row.toggleExpanded() }} className="text-xs text-primary self-start inline-flex items-center gap-1" aria-expanded={row.getIsExpanded()}><ChevronRight size={11} className={cx('transition-transform', row.getIsExpanded() && 'rotate-90')} />{row.getIsExpanded() ? 'Less' : 'Details'}</button>}
                      {row.getIsExpanded() && canExpand && <div className="pt-2 border-t border-line/50">{renderDetails(row)}</div>}
                    </>}
                  </div>) })}
                </div>) })}
              {!isLoading && rows.length === 0 && <div className="p-8 text-center text-sm text-muted">{emptyState ?? t('m.noResults')}</div>}
            </div>
          ) : (
          <table className="dat border-separate border-spacing-0 text-t-md" data-resizing={resizing ? "true" : undefined} style={{ width: Math.max(table.getTotalSize(), 0), minWidth: '100%', tableLayout: 'fixed' }}>
            <colgroup>
              {table.getVisibleLeafColumns().map((col) => (
                <col key={col.id} style={{ width: col.getSize(), minWidth: col.getSize(), maxWidth: col.getSize() }} />
              ))}
            </colgroup>
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((h) => {
                    const col = h.column; const sys = isSystemCol(col.id); const sorted = col.getIsSorted(); const filtered = !isFilterEmpty(filtersById[col.id]); const meta = col.columnDef.meta
                    return (
                      <th key={h.id} data-col={col.id} style={{ ...pinStyle(col, true), height: density === 'compact' ? 30 : 36 }} onDragOver={(e) => { if (dragCol.current && !sys) { e.preventDefault(); if (dropCol !== col.id) setDropCol(col.id) } }} onDragLeave={() => setDropCol((d) => (d === col.id ? null : d))} onDrop={(e) => { e.preventDefault(); onHeaderDrop(col.id, e.dataTransfer.getData('text/plain') || undefined) }} onContextMenu={(e) => { if (!sys && contextMenusEnabled()) openContextMenu(e, headerMenu(col), columnLabel(col)) }}
                        className={cx('table-head px-2 font-semibold border-b border-line whitespace-nowrap select-none hr-parent relative', alignCls(meta?.align), col.getIsPinned() && 'bg-surface-2', dropCol === col.id && 'bg-selected/10')} title={meta?.title ?? (sorted ? undefined : 'Click to sort · Shift+click for a second sort key · drag to reorder · right-click for options')}>
                        {h.isPlaceholder ? null : sys ? (
                          <div className="flex items-center justify-center w-full min-w-0">
                            {flexRender(col.columnDef.header, h.getContext())}
                          </div>
                        ) : (
                          <div draggable={!sys} onDragStart={(e) => { if (sys) return; dragCol.current = col.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', col.id) }} onDragEnd={() => { dragCol.current = null; setDropCol(null) }} className={cx('flex items-center gap-1 min-w-0', meta?.align === 'end' ? 'justify-end text-end' : meta?.align === 'center' ? 'justify-center text-center' : 'justify-start text-start', !sys && 'cursor-grab active:cursor-grabbing')}>
                            {!sys && meta?.align === 'end' && <HoverActionTrigger><Kebab items={headerMenu(col)} size={13} className="!w-5 !h-5" width={220} /></HoverActionTrigger>}
                            <button type="button" draggable={!sys} onClick={col.getToggleSortingHandler()} className={cx('truncate inline-flex items-center gap-1 min-w-0', meta?.align === 'end' && 'justify-end text-end', meta?.align === 'center' && 'justify-center text-center', col.getCanSort() && 'hover:text-ink')} disabled={!col.getCanSort()} aria-label={`${columnLabel(col)}${col.getCanSort() ? ' · click to sort' : ''}`} tabIndex={sys ? -1 : undefined}>
                              {meta?.icon && <span className="shrink-0 opacity-70">{meta.icon}</span>}
                              <span className="truncate">{flexRender(col.columnDef.header, h.getContext())}</span>
                              {sorted === 'asc' ? <ArrowUp size={11} /> : sorted === 'desc' ? <ArrowDown size={11} /> : null}
                              {sorted && sorting.length > 1 && <span className="text-2xs num text-muted" title="Sort priority (Shift+click to add)">{col.getSortIndex() + 1}</span>}
                              {filtered && <Filter size={10} className="text-primary" />}
                              {grouping.includes(col.id) && <Group size={10} className="text-accent" />}
                            </button>
                            {!sys && meta?.align !== 'end' && <HoverActionTrigger><Kebab items={headerMenu(col)} size={13} className="!w-5 !h-5" width={220} /></HoverActionTrigger>}
                          </div>
                        )}
                        {!sys && col.getCanResize() && <div role="separator" aria-orientation="vertical" aria-label={`Resize ${columnLabel(col)}`} onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); h.getResizeHandler()(e) }} onTouchStart={(e) => { e.stopPropagation(); h.getResizeHandler()(e) }} onDoubleClick={() => autoFit(col.id)} onClick={(e) => e.stopPropagation()} data-testid={`resize-${col.id}`} className={cx('absolute top-1 bottom-1 end-0 w-1.5 cursor-col-resize rounded-full touch-none select-none hover:bg-primary/60', col.getIsResizing() ? 'bg-primary' : 'bg-transparent')} />}
                      </th>
                    )
                  })}
                </tr>
              ))}
            </thead>
            {isLoading && rows.length === 0 && (
              <tbody>{Array.from({ length: 8 }).map((_, i) => <tr key={i}>{table.getVisibleLeafColumns().map((c) => <td key={c.id} style={{ width: c.getSize(), height: rowH }} className="px-2 border-b border-line/60"><div className="skeleton h-3" style={{ width: `${40 + ((i * 17 + c.id.length * 7) % 50)}%` }} /></td>)}</tr>)}</tbody>
            )}
            {!isLoading && rows.length === 0 && <tbody><tr><td colSpan={colCount} className="p-8 text-center text-sm text-muted">{emptyState ?? t('m.noResults')}</td></tr></tbody>}
            {padTop > 0 && <tbody><tr><td colSpan={colCount} style={{ height: padTop, padding: 0, border: 0 }} /></tr></tbody>}
            {items.map((vi) => {
              const row = rows[vi.index]!
              const sel = row.getIsSelected()
              const isActive = active === vi.index
              if (row.getIsGrouped()) {
                return (
                  <tbody key={row.id} data-index={vi.index} ref={virt.measureElement} className={cx(vi.index % 2 ? 'odd' : 'even')}>
                    <tr aria-rowindex={vi.index + 1} data-group onClick={() => row.toggleExpanded()} className={cx('bg-surface-2/70 cursor-pointer font-medium', isActive && 'outline outline-2 -outline-offset-2 outline-primary/40')} style={{ height: rowH }}>
                      {row.getVisibleCells().map((cell) => { const c = cell.column; const isGroupCol = cell.getIsGrouped(); const isAgg = cell.getIsAggregated() && c.columnDef.meta?.agg; const firstUser = !isSystemCol(c.id) && table.getVisibleLeafColumns().find((x) => !isSystemCol(x.id))?.id === c.id; return (
                        <td key={cell.id} data-col={c.id} style={pinStyle(c)} className={cx('px-2 border-b border-line align-middle whitespace-nowrap bg-surface-2/70', alignCls(c.columnDef.meta?.align))}>
                          {isGroupCol || (firstUser && !row.getVisibleCells().some((x) => x.getIsGrouped())) ? <span className="inline-flex items-center gap-1.5 min-w-0"><ChevronRight size={14} className={cx('transition-transform rtl:rotate-180 shrink-0', row.getIsExpanded() && 'rotate-90 rtl:rotate-90')} /><span className="text-2xs uppercase tracking-wide text-muted">{columnLabel(table.getColumn(row.groupingColumnId ?? c.id) ?? c)}</span><span className="truncate">{String(row.groupingValue ?? '—')}</span><span className="chip bg-surface text-muted num">{row.getLeafRows().length}</span></span>
                            : isAgg ? <span className="inline-flex items-center gap-1 text-xs"><span className="text-2xs text-muted">{AGG_LABEL[c.columnDef.meta!.agg!]}</span>{flexRender(c.columnDef.aggregatedCell, cell.getContext())}</span> : null}
                        </td>) })}
                    </tr>
                  </tbody>
                )
              }
              return (
                <tbody key={row.id} data-index={vi.index} ref={virt.measureElement} className={cx('group hr-parent', vi.index % 2 ? 'odd' : 'even', flashIds?.has(row.id) && 'row-flash', rowClassName?.(row.original))}>
                  <tr aria-rowindex={vi.index + 1} aria-selected={sel || undefined} data-active={isActive || undefined} onMouseEnter={() => clusterOn && showCluster(vi.index)} onTouchStart={() => { if (!clusterOn) return; window.clearTimeout(pressTimer.current); pressTimer.current = window.setTimeout(() => showCluster(vi.index), 450) }} onTouchEnd={() => window.clearTimeout(pressTimer.current)} onTouchMove={() => window.clearTimeout(pressTimer.current)} onClick={(e) => { setActive(vi.index); if (enableSelection && (e.shiftKey || e.ctrlKey || e.metaKey)) { toggleRow(row, e.shiftKey); return } onRowClick?.(row.original) }} onContextMenu={(e) => rowCtx(e, row)} className={cx('transition-colors', onRowClick && 'cursor-pointer', isActive && 'outline outline-2 -outline-offset-2 outline-selected/40')} style={wrap ? undefined : { height: rowH }}>
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} data-col={cell.column.id} style={pinStyle(cell.column)} title={!wrap && typeof cell.getValue() === 'string' && (cell.getValue() as string).length > 18 ? (cell.getValue() as string) : undefined} data-pinned={cell.column.getIsPinned() || undefined} className={cx(cellCls(cell.column), cell.column.getIsPinned() && 'bg-surface', cell.getIsPlaceholder() && 'opacity-0')}>
                        {cell.getIsPlaceholder() ? null : flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                  {density === 'context' && renderContext && <tr><td colSpan={colCount} className="px-3 pb-2 -mt-1 text-xs text-muted border-b border-line/60"><div className="flex flex-wrap gap-1.5 items-center">{renderContext(row)}</div></td></tr>}
                  {row.getIsExpanded() && canExpand && <tr data-testid="expanded-row"><td colSpan={colCount} className="bg-surface-2/50 border-b border-line/60 px-4 py-3">{renderDetails(row)}</td></tr>}
                </tbody>
              )
            })}
            {padBottom > 0 && <tbody><tr><td colSpan={colCount} style={{ height: padBottom, padding: 0, border: 0 }} /></tr></tbody>}
            {showFooter && (
              <tfoot className={cx(stickyFooterEnabled ? "sticky bottom-0 z-20" : "static")}><tr data-testid="table-footer">{table.getVisibleLeafColumns().map((c) => <td key={c.id} data-col={c.id} style={pinStyle(c)} className={cx('px-2 h-[32px] bg-surface-2 border-t border-line text-xs font-medium whitespace-nowrap', alignCls(c.columnDef.meta?.align))}>{c.columnDef.meta?.agg ? <span className="inline-flex items-center gap-1"><span className="text-2xs text-muted">{AGG_LABEL[c.columnDef.meta.agg]}</span>{footerAgg(c, filteredLeaf)}</span> : table.getVisibleLeafColumns().find((x) => !isSystemCol(x.id))?.id === c.id ? <span className="text-muted"><Num>{filteredLeaf.length.toLocaleString()}</Num> rows</span> : null}</td>)}</tr></tfoot>
            )}
          </table>
          )}
        </div>
        <div className="border-t border-line px-3 py-1.5 text-xs text-muted bg-surface-2/60 flex items-center gap-3 flex-wrap">
          <span><Num>{(grouping.length ? filteredLeaf.length : rows.length).toLocaleString()}</Num> {t('m.of')} <Num>{totalRows.toLocaleString()}</Num> {t('m.items')}</span>
          {selectedCount > 0 && <span className="text-primary"><Num>{selectedCount}</Num> {t('m.selected')}</span>}
          {grouping.length > 0 && <span><Num>{rows.filter((r) => r.getIsGrouped()).length}</Num> groups</span>}
          {manual?.pagination && page !== undefined && perPage !== undefined && (
            <span className="inline-flex items-center gap-1 ms-auto">
              <button type="button" disabled={page <= 1} onClick={() => onPageChange?.(page - 1)} className="btn btn-ghost btn-sm">‹</button>
              <Num>page {page} / {Math.max(1, Math.ceil(totalRows / perPage))}</Num>
              <button type="button" disabled={page * perPage >= totalRows} onClick={() => onPageChange?.(page + 1)} className="btn btn-ghost btn-sm">›</button>
              {onPerPageChange && <Popover align="end" width={120} trigger={({ toggle }) => <button type="button" onClick={toggle} className="btn btn-ghost btn-sm num">{perPage} / page</button>}>{(close) => <div className="py-1">{[25, 50, 100, 250].map((n) => <button key={n} type="button" onClick={() => { onPerPageChange(n); close() }} className={cx('w-full px-3 py-1 text-start text-xs hover:bg-surface-2', n === perPage && 'text-primary font-medium')}>{n}</button>)}</div>}</Popover>}
            </span>
          )}
          {footer}
          <span className={cx('text-muted/70 hidden md:inline', !(manual?.pagination) && 'ms-auto')}>↑↓ rows · Enter open · Space select · Shift+click range · <kbd className="kbd">/</kbd> search · right-click menu</span>
        </div>
      </div>
    </div>
  )
}

export type { Table as DataAwareTableInstance }
