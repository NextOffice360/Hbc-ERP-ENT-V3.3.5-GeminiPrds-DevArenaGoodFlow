import { useCallback, useMemo } from 'react'
import { Star } from 'lucide-react'
import { cx } from '@/lib/format'
import { useErpOptional, usePref } from '@/services/ErpContext'
import { usePoliciesOptional } from '@/services/policiesContext'
import { useMasters } from '@/services/masters/hooks'
import { MASTER_META, type MasterListId } from '@/services/masters/catalog'
import { bumpMasterUsage } from '@/services/core/masters'
import { useLiveQuery } from '@/lib/hooks'
import { db } from '@/services/db'
import type { Branch, Supplier } from '@/services/schemas'
import { SearchableMultiSelect, type SelectOption } from './SearchableMultiSelect'
import { useToastOptional } from './Toast'

export interface MasterSelectProps {
  list: MasterListId | 'supplier' | 'branch'
  /** Single value (label by default; `valueKind="code"` for codes). */
  value?: string | null; onChange?: (value: string, label: string) => void
  /** Multi value. */
  values?: string[]; onChangeMany?: (values: string[]) => void; multi?: boolean
  parent?: string; placeholder?: string; allowAdd?: boolean; disabled?: boolean; className?: string; size?: 'sm' | 'md'; valueKind?: 'label' | 'code'; testId?: string; emptyText?: string
}

/**
 * Master-data select · searchable, keyboard-first, favourites ★ + recent selections on top, usage counts, Urdu labels,
 * inline "Add …" (permission-checked, audited) and optional parent filtering (province → cities, make → models).
 */
export function MasterSelect({ list, value, onChange, values, onChangeMany, multi, parent, placeholder, allowAdd = true, disabled, className, size, valueKind = 'label', testId, emptyText }: MasterSelectProps) {
  const erp = useErpOptional()
  const pol = usePoliciesOptional()
  const toast = useToastOptional()
  const items = useMasters(list, { parent })
  const suppliers = useLiveQuery<Supplier[]>(() => (list === 'supplier' ? db.suppliers.toArray() : Promise.resolve([] as Supplier[])), [list], [])
  const branches = useLiveQuery<Branch[]>(() => (list === 'branch' ? db.branches.toArray() : Promise.resolve([] as Branch[])), [list], [])
  const maxRecent = pol?.policies.ux?.recentSelections ?? 6
  const [recent, setRecent] = usePref<string[]>(`recent:master:${list}`, [])
  const [favs, setFavs] = usePref<string[]>(`fav:master:${list}`, [])
  const meta = MASTER_META[list as MasterListId]
  const canAdd = allowAdd && !!erp && !!meta && (erp.can('products.edit') || erp.can('customers.edit') || erp.can('suppliers.edit') || erp.can('orders.manage') || erp.can('stock.adjust') || erp.can('power.access')) && (pol?.policies.features['inlineMasterAdd'] !== false)
  const favSet = useMemo(() => new Set(favs), [favs])
  const options = useMemo<SelectOption[]>(() => {
    let base: SelectOption[]
    if (list === 'supplier') base = suppliers.map((s) => ({ value: valueKind === 'code' ? s.id : s.name, label: s.name, sub: s.city, keywords: s.id }))
    else if (list === 'branch') base = branches.filter((b) => b.enabled).map((b) => ({ value: b.id, label: b.name, sub: b.city }))
    else base = items.map((m) => ({ value: valueKind === 'code' ? m.code : m.label, label: m.label, sub: [m.labelUr, m.parent ? m.parent.replace(/-/g, ' ') : '', (m.meta as { symbol?: string }).symbol ? `(${(m.meta as { symbol?: string }).symbol})` : ''].filter(Boolean).join(' · ') || undefined, right: m.usage > 0 ? `${m.usage}×` : undefined, keywords: `${m.code} ${m.labelUr ?? ''}` }))
    const rank = (o: SelectOption) => (favSet.has(o.value) ? 0 : recent.includes(o.value) ? 1 : 2)
    const ri = (o: SelectOption) => recent.indexOf(o.value)
    return [...base].sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? ri(a) - ri(b) : 0) || a.label.localeCompare(b.label))
  }, [items, suppliers, branches, list, valueKind, favSet, recent])
  const single = !multi
  const current = single ? (value ? [value] : []) : (values ?? [])
  const selectedLabels = useMemo(() => Object.fromEntries(current.filter((v) => !options.some((o) => o.value === v)).map((v) => [v, v])), [current, options])
  const remember = useCallback((v: string) => { setRecent((r) => [v, ...r.filter((x) => x !== v)].slice(0, maxRecent)); if (meta) void bumpMasterUsage(list, v) }, [setRecent, maxRecent, meta, list])
  const handle = (next: string[], opts: SelectOption[]) => {
    if (single) { const v = next[0] ?? ''; if (v) remember(v); onChange?.(v, opts[0]?.label ?? v) } else { const added = next.find((v) => !current.includes(v)); if (added) remember(added); onChangeMany?.(next) }
  }
  const create = canAdd && erp ? async (label: string) => { try { const row = await erp.commands.masters.addInline(list as MasterListId, label, parent); const v = valueKind === 'code' ? row.code : row.label; handle(single ? [v] : [...current, v], [{ value: v, label: row.label }]); toast({ kind: 'success', title: `Added “${row.label}”`, detail: `to ${meta?.label ?? list} · visible to every device` }) } catch (e) { toast({ kind: 'error', title: 'Could not add', detail: e instanceof Error ? e.message : String(e) }) } } : undefined
  const toggleFav = (v: string) => setFavs((f) => (f.includes(v) ? f.filter((x) => x !== v) : [...f, v]))
  return (
    <SearchableMultiSelect
      values={current} onChange={handle} options={options} single={single} placeholder={placeholder ?? (meta ? `Select ${meta.label.toLowerCase()}…` : 'Select…')} disabled={disabled} className={className} size={size} selectedLabels={selectedLabels} emptyText={emptyText ?? (canAdd ? 'No match — type to add a new value' : 'No match')}
      onCreate={create} createLabel={(q) => `Add “${q}” to ${meta?.label ?? list}`} testId={testId}
      renderOption={(o, sel) => (
        <span className="flex-1 min-w-0 flex items-center gap-2">
          <span className="flex-1 min-w-0"><span className={cx('block truncate', sel && 'font-medium')}>{o.label}</span>{o.sub && <span className="block text-xs text-muted truncate">{o.sub}</span>}</span>
          {o.right && <span className="text-2xs text-muted num shrink-0">{o.right}</span>}
          {meta && <span role="button" aria-label={favSet.has(o.value) ? 'Remove favourite' : 'Mark favourite'} onClick={(e) => { e.stopPropagation(); toggleFav(o.value) }} className={cx('shrink-0 p-0.5 rounded hover:bg-surface', favSet.has(o.value) ? 'text-warning' : 'text-muted/40 hover:text-warning')}><Star size={12} fill={favSet.has(o.value) ? 'currentColor' : 'none'} /></span>}
        </span>
      )}
    />
  )
}
