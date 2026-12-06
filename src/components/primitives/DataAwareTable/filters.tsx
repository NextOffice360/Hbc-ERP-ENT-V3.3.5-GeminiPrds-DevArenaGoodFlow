import { useMemo, useState } from 'react'
import type { Column, Table } from '@tanstack/react-table'
import { Filter, X } from 'lucide-react'
import { cx, fmtDate, fmtNum } from '@/lib/format'
import { Num } from '@/i18n'
import { Popover } from '../Popover'
import { Input, NumberInput, Segmented } from '../atoms'
import { SearchableMultiSelect } from '../SearchableMultiSelect'
import { columnLabel } from './exportCsv'
import { describeFilter, isFilterEmpty, type FilterValue } from './tableUtils'
import type { FilterKind } from './types'
import { isSystemCol } from './types'

/** Editor for one column filter (text · select from facets · number range · date range · boolean). */
export function ColumnFilterEditor<T>({ column, kind, value, onChange }: { column: Column<T, unknown>; kind: FilterKind; value: FilterValue | undefined; onChange: (v: FilterValue | undefined) => void }) {
  const facets = column.getFacetedUniqueValues()
  const options = useMemo(() => [...facets.entries()].map(([k, n]) => ({ value: typeof k === 'object' && k !== null ? JSON.stringify(k) : String(k ?? ''), label: String(k ?? '—'), right: `${n}` })).filter((o) => o.value !== '').sort((a, b) => Number(b.right) - Number(a.right) || a.label.localeCompare(b.label)), [facets])
  const [min, max] = column.getFacetedMinMaxValues() ?? [undefined, undefined]
  const toDateInput = (n?: number) => (n === undefined ? '' : new Date(n).toISOString().slice(0, 10))
  const fromDateInput = (s: string) => (s ? new Date(s + 'T00:00:00').getTime() : undefined)
  switch (kind) {
    case 'select': return <SearchableMultiSelect values={value?.kind === 'select' ? value.values : []} onChange={(vals) => onChange(vals.length ? { kind: 'select', values: vals } : undefined)} options={options} placeholder={`Any ${columnLabel(column).toLowerCase()}`} size="sm" />
    case 'number': return <div className="flex items-center gap-1 text-xs"><NumberInput value={value?.kind === 'number' && value.min !== undefined ? value.min : ''} onChange={(n) => onChange({ kind: 'number', min: n, max: value?.kind === 'number' ? value.max : undefined })} placeholder={min !== undefined ? `min ${fmtNum(min as number)}` : 'min'} className="!min-h-[30px]" /><span className="text-muted">–</span><NumberInput value={value?.kind === 'number' && value.max !== undefined ? value.max : ''} onChange={(n) => onChange({ kind: 'number', min: value?.kind === 'number' ? value.min : undefined, max: n })} placeholder={max !== undefined ? `max ${fmtNum(max as number)}` : 'max'} className="!min-h-[30px]" /></div>
    case 'date': return <div className="flex items-center gap-1 text-xs"><Input type="date" value={toDateInput(value?.kind === 'date' ? value.from : undefined)} onChange={(e) => onChange({ kind: 'date', from: fromDateInput(e.target.value), to: value?.kind === 'date' ? value.to : undefined })} className="!min-h-[30px] num" noSelect /><span className="text-muted">–</span><Input type="date" value={toDateInput(value?.kind === 'date' ? value.to : undefined)} onChange={(e) => onChange({ kind: 'date', from: value?.kind === 'date' ? value.from : undefined, to: fromDateInput(e.target.value) })} className="!min-h-[30px] num" noSelect /></div>
    case 'boolean': return <Segmented size="sm" value={value?.kind === 'boolean' && value.value !== null ? String(value.value) : 'any'} onChange={(v) => onChange(v === 'any' ? undefined : { kind: 'boolean', value: v === 'true' })} options={[{ value: 'any', label: 'Any' }, { value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }]} />
    default: return <Input value={value?.kind === 'text' ? value.q : ''} onChange={(e) => onChange(e.target.value ? { kind: 'text', q: e.target.value } : undefined)} placeholder={`Contains…`} className="!min-h-[30px]" autoFocus />
  }
}

/** Toolbar "Filters" button: lists filterable columns with inline editors; count badge; clear all. */
export function FiltersMenu<T>({ table, kinds, filters, setFilter, clearAll }: { table: Table<T>; kinds: Record<string, FilterKind>; filters: Record<string, FilterValue | undefined>; setFilter: (id: string, v: FilterValue | undefined) => void; clearAll: () => void }) {
  const cols = table.getAllLeafColumns().filter((c) => !isSystemCol(c.id) && c.columnDef.meta?.filter !== false && c.getIsVisible())
  const active = Object.values(filters).filter((f) => !isFilterEmpty(f)).length
  const [open, setOpen] = useState<string | null>(null)
  return (
    <Popover align="end" width={360} closeOnClick={false} trigger={({ toggle }) => <button type="button" onClick={toggle} className={cx('btn btn-outline btn-sm', active > 0 && 'border-primary text-primary')} title="Advanced filters" data-testid="table-filters"><Filter size={14} /><span className="hidden sm:inline">Filters</span>{active > 0 && <span className="chip bg-primary/15 text-primary num">{active}</span>}</button>}>
      <div className="p-2 text-sm flex flex-col gap-1 max-h-[70vh] overflow-auto">
        <div className="flex items-center justify-between px-1 pb-1"><span className="label">Filter by column</span>{active > 0 && <button type="button" onClick={clearAll} className="text-xs text-muted hover:text-danger">Clear all</button>}</div>
        {cols.map((c) => { const f = filters[c.id]; const on = !isFilterEmpty(f); const isOpen = open === c.id || on; return (
          <div key={c.id} className={cx('rounded-hbc-sm border px-2 py-1.5', on ? 'border-primary/40 bg-primary/5' : 'border-transparent hover:bg-surface-2')}>
            <button type="button" data-testid={`filter-col-${c.id}`} onClick={() => setOpen(isOpen && !on ? null : c.id)} className="w-full flex items-center gap-2 text-start text-xs"><span className="flex-1 truncate font-medium">{columnLabel(c)}</span><span className="text-2xs text-muted">{kinds[c.id]}</span>{on && <span role="button" aria-label="Clear" onClick={(e) => { e.stopPropagation(); setFilter(c.id, undefined) }} className="text-muted hover:text-danger"><X size={12} /></span>}</button>
            {isOpen && <div className="mt-1.5"><ColumnFilterEditor column={c} kind={kinds[c.id] ?? 'text'} value={f} onChange={(v) => setFilter(c.id, v)} /></div>}
          </div>) })}
      </div>
    </Popover>
  )
}

/** Active filter chips under the toolbar. */
export function FilterChips<T>({ table, filters, setFilter, clearAll, grouping, setGrouping }: { table: Table<T>; filters: Record<string, FilterValue | undefined>; setFilter: (id: string, v: FilterValue | undefined) => void; clearAll: () => void; grouping: string[]; setGrouping: (g: string[]) => void }) {
  const entries = Object.entries(filters).filter(([, f]) => !isFilterEmpty(f)) as [string, FilterValue][]
  if (!entries.length && !grouping.length) return null
  return (
    <div className="flex items-center gap-1.5 flex-wrap text-xs" data-testid="filter-chips">
      {grouping.map((g) => { const c = table.getColumn(g); return <span key={g} className="chip bg-accent/10 text-accent border border-accent/30">Grouped by {c ? columnLabel(c) : g}<button type="button" onClick={() => setGrouping(grouping.filter((x) => x !== g))} aria-label="Remove grouping"><X size={11} /></button></span> })}
      {entries.map(([id, f]) => { const c = table.getColumn(id); return <span key={id} className="chip bg-primary/10 text-primary border border-primary/30"><span className="font-medium">{c ? columnLabel(c) : id}</span><span className="opacity-80">{describeFilter(f, { date: fmtDate, num: (n) => fmtNum(n) })}</span><button type="button" onClick={() => setFilter(id, undefined)} aria-label="Remove filter"><X size={11} /></button></span> })}
      {entries.length > 1 && <button type="button" onClick={clearAll} className="text-muted hover:text-danger">Clear all</button>}
      <span className="text-muted/70 ms-auto"><Num>{table.getFilteredRowModel().rows.length.toLocaleString()}</Num> match</span>
    </div>
  )
}
