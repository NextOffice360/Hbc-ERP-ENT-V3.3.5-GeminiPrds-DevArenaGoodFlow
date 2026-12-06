import { useMemo, useState } from 'react'
import { Check, Download, GitMerge, Pencil, Plus, Power, RefreshCw, Search, Trash2, Upload, X } from 'lucide-react'
import { cx } from '@/lib/format'
import { Num } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useMasterCounts, useMasters } from '@/services/masters/hooks'
import { MASTER_LISTS, MASTER_META, type MasterListId } from '@/services/masters/catalog'
import { useProductsLive } from '@/services/live'
import type { MasterItem } from '@/services/schemas'
import { ActionButton, Badge, Input, MasterSelect, Textarea, Toggle, Tooltip, useConfirm, useToast } from '@/components/primitives'
import { Section } from '@/components/shared'
const downloadCsv = (name: string, rows: string[][]) => { const csv = rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })); a.download = name; a.click(); URL.revokeObjectURL(a.href) }

const GROUPS: { id: string; label: string }[] = [{ id: 'geo', label: 'Places' }, { id: 'catalogue', label: 'Catalogue' }, { id: 'vehicles', label: 'Vehicles' }, { id: 'logistics', label: 'Logistics' }, { id: 'finance', label: 'Finance' }, { id: 'ops', label: 'Operations' }]

/** Power Panel → Master data · every predefined list the forms offer: add, rename, Urdu label, parent, enable/disable, merge (rewrites records), paste-import, CSV export, pull from products. */
export function MastersSection({ readOnly }: { readOnly: boolean }) {
  const erp = useErp(); const toast = useToast(); const confirm = useConfirm()
  const counts = useMasterCounts()
  const products = useProductsLive()
  const [list, setList] = useState<MasterListId>('city')
  const [q, setQ] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [edit, setEdit] = useState<MasterItem | null>(null)
  const [draft, setDraft] = useState<{ label: string; labelUr: string; parent: string }>({ label: '', labelUr: '', parent: '' })
  const [adding, setAdding] = useState(false)
  const [mergeFrom, setMergeFrom] = useState<MasterItem | null>(null)
  const [mergeInto, setMergeInto] = useState('')
  const [paste, setPaste] = useState<string | null>(null)
  const meta = MASTER_META[list]
  const items = useMasters(list, { includeInactive: true })
  const parents = useMasters(meta.parent ?? 'province', { includeInactive: true })
  const parentLabel = (code?: string) => parents.find((p) => p.code === code)?.label ?? code ?? ''
  const rows = useMemo(() => { const s = q.trim().toLowerCase(); return items.filter((m) => (showInactive || m.active) && (!s || `${m.label} ${m.labelUr ?? ''} ${m.code} ${parentLabel(m.parent)}`.toLowerCase().includes(s))).sort((a, b) => b.usage - a.usage || a.sortOrder - b.sortOrder || a.label.localeCompare(b.label)) }, [items, q, showInactive, parents]) // eslint-disable-line react-hooks/exhaustive-deps
  const guard = () => { if (readOnly) { toast({ kind: 'warning', title: 'Read-only', detail: 'Only the Owner can change master data' }); return false } return true }
  const startEdit = (m: MasterItem) => { setEdit(m); setDraft({ label: m.label, labelUr: m.labelUr ?? '', parent: m.parent ?? '' }); setAdding(false) }
  const save = async () => { if (!guard()) return; await erp.commands.masters.save({ list, label: draft.label, code: edit?.code, labelUr: draft.labelUr || undefined, parent: draft.parent || undefined }); toast({ kind: 'success', title: edit ? 'Renamed' : 'Added', detail: draft.label }); setEdit(null); setAdding(false); setDraft({ label: '', labelUr: '', parent: '' }) }
  const exportCsv = () => downloadCsv(`${list}-master.csv`, [['code', 'label', 'label_ur', 'parent', 'active', 'usage'], ...items.map((m) => [m.code, m.label, m.labelUr ?? '', m.parent ?? '', m.active ? 'yes' : 'no', String(m.usage)])])
  return (
    <div className="flex flex-col gap-4 text-sm" data-testid="pp-masters">
      <div className="flex flex-col gap-2">
        {GROUPS.map((g) => <div key={g.id} className="flex items-center gap-1.5 flex-wrap"><span className="label w-20 shrink-0">{g.label}</span>{MASTER_LISTS.filter((m) => m.group === g.id).map((m) => <button key={m.id} type="button" data-testid={`ml-${m.id}`} onClick={() => { setList(m.id); setQ(''); setEdit(null); setAdding(false) }} className={cx('chip border transition-colors', list === m.id ? 'border-primary bg-primary/10 text-primary' : 'border-line bg-surface hover:bg-surface-2')}>{m.label}<Num className="opacity-60">{counts[m.id]?.active ?? 0}</Num></button>)}</div>)}
      </div>
      <Section title={meta.label} description={meta.hint + (meta.parent ? ` · parent list: ${MASTER_META[meta.parent].label}` : '')} actions={<>
        <Toggle size="sm" checked={showInactive} onChange={setShowInactive} label="Show disabled" />
        <Tooltip content="Pull lines, categories, brands, countries and units that products already use but the lists are missing"><span><ActionButton size="sm" variant="outline" icon={<RefreshCw size={13} />} onClick={async () => { const r = await erp.commands.masters.ensure(products); toast({ kind: 'success', title: `Imported ${r.imported} values from products` }) }}>Sync from products</ActionButton></span></Tooltip>
        <button type="button" onClick={() => setPaste(paste === null ? '' : null)} className="btn btn-outline btn-sm"><Upload size={13} /> Paste list</button>
        <button type="button" onClick={exportCsv} className="btn btn-outline btn-sm"><Download size={13} /> CSV</button>
        <button type="button" data-testid="ml-add" onClick={() => { if (!guard()) return; setAdding(true); setEdit(null); setDraft({ label: '', labelUr: '', parent: '' }) }} className="btn btn-primary btn-sm"><Plus size={13} /> Add</button>
      </>}>
        {paste !== null && <div className="panel p-2 flex flex-col gap-2"><div className="text-xs text-muted">One value per line · optional <code>| parent</code> (e.g. <code>Sadiqabad | Punjab</code>) · duplicates are skipped</div><Textarea value={paste} onChange={(e) => setPaste(e.target.value)} className="num !min-h-[90px]" placeholder={'Value one\nValue two | Parent'} /><div className="flex gap-2 justify-end"><button type="button" onClick={() => setPaste(null)} className="btn btn-ghost btn-sm">Cancel</button><ActionButton size="sm" disabled={!paste.trim()} onClick={async () => { if (!guard()) return; const n = await erp.commands.masters.importText(list, paste); toast({ kind: 'success', title: `${n} values added` }); setPaste(null) }}>Import</ActionButton></div></div>}
        {(adding || edit) && <div className="panel p-2 grid sm:grid-cols-[1fr_1fr_1fr_auto] gap-2 items-end" data-testid="ml-editor">
          <label className="flex flex-col gap-1"><span className="label">Label</span><Input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} autoFocus data-testid="ml-label" onKeyDown={(e) => { if (e.key === 'Enter' && draft.label.trim()) void save() }} /></label>
          <label className="flex flex-col gap-1"><span className="label">Urdu label</span><Input value={draft.labelUr} onChange={(e) => setDraft({ ...draft, labelUr: e.target.value })} className="ur" dir="rtl" /></label>
          {meta.parent ? <label className="flex flex-col gap-1"><span className="label">{MASTER_META[meta.parent].label}</span><MasterSelect list={meta.parent} valueKind="code" value={draft.parent} onChange={(v) => setDraft({ ...draft, parent: v })} allowAdd={false} size="sm" /></label> : <span />}
          <div className="flex gap-1"><ActionButton size="sm" data-testid="ml-save" disabled={!draft.label.trim()} onClick={save} icon={<Check size={13} />}>{edit ? 'Save' : 'Add'}</ActionButton><button type="button" onClick={() => { setEdit(null); setAdding(false) }} className="btn btn-ghost btn-sm" aria-label="Cancel"><X size={13} /></button></div>
        </div>}
        <div className="flex items-center gap-2"><Search size={14} className="text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Filter ${rows.length} values…`} className="!max-w-xs" data-testid="ml-filter" /><span className="text-xs text-muted"><Num>{rows.length}</Num> shown · <Num>{counts[list]?.total ?? 0}</Num> total</span></div>
        <div className="card overflow-hidden max-h-[52vh] overflow-y-auto">
          <table className="w-full text-xs dat"><thead><tr className="table-head"><th className="px-3 py-1.5 text-start">Label</th><th className="px-3 py-1.5 text-start">Urdu</th>{meta.parent && <th className="px-3 py-1.5 text-start">{MASTER_META[meta.parent].label}</th>}<th className="px-3 py-1.5 text-start">Code</th><th className="px-3 py-1.5 text-end">Used</th><th className="px-3 py-1.5 text-center">Active</th><th className="px-3 py-1.5 text-end w-32">Actions</th></tr></thead>
            <tbody>{rows.map((m) => <tr key={m.id} className={cx('border-t border-line/60 hr-parent', !m.active && 'opacity-50')} data-testid={`ml-row-${m.code}`}>
              <td className="px-3 py-1.5"><span className="font-medium">{m.label}</span>{m.system && <Badge className="ms-1 !text-2xs">seed</Badge>}{(m.meta as { factor?: number; base?: string }).factor !== undefined && m.list === 'unit' && <span className="text-muted ms-1 num">= {(m.meta as { factor?: number }).factor} {(m.meta as { base?: string }).base}</span>}</td>
              <td className="px-3 py-1.5 ur text-end" dir="rtl">{m.labelUr}</td>
              {meta.parent && <td className="px-3 py-1.5 text-muted">{parentLabel(m.parent)}</td>}
              <td className="px-3 py-1.5 num text-muted">{m.code}</td>
              <td className="px-3 py-1.5 text-end num">{m.usage || ''}</td>
              <td className="px-3 py-1.5 text-center"><button type="button" onClick={async () => { if (!guard()) return; await erp.commands.masters.setActive(m.id, !m.active) }} className={cx('btn btn-ghost btn-icon-sm', m.active ? 'text-success' : 'text-muted')} aria-label={m.active ? 'Disable' : 'Enable'} title={m.active ? 'Disable (hidden from pickers, history keeps it)' : 'Enable'}><Power size={13} /></button></td>
              <td className="px-3 py-1.5 text-end"><span className="inline-flex gap-0.5 hr"><Tooltip content="Rename / edit"><button type="button" onClick={() => startEdit(m)} className="btn btn-ghost btn-icon-sm" aria-label="Edit"><Pencil size={13} /></button></Tooltip><Tooltip content="Merge into another value (rewrites every record)"><button type="button" onClick={() => { setMergeFrom(m); setMergeInto('') }} className="btn btn-ghost btn-icon-sm" aria-label="Merge"><GitMerge size={13} /></button></Tooltip><Tooltip content={m.usage ? 'In use — merge instead of deleting' : 'Delete'}><button type="button" disabled={m.usage > 0} onClick={async () => { if (!guard()) return; if (await confirm({ title: `Delete “${m.label}”?`, message: `Removes it from ${meta.label}. Records that already contain this text keep it.`, tone: 'danger', confirmLabel: 'Delete' })) { await erp.commands.masters.remove(m.id); toast({ kind: 'success', title: 'Deleted' }) } }} className="btn btn-ghost btn-icon-sm hover:text-danger disabled:opacity-30" aria-label="Delete"><Trash2 size={13} /></button></Tooltip></span></td>
            </tr>)}</tbody></table>
          {rows.length === 0 && <div className="p-6 text-center text-muted text-xs">No values{q ? ` match “${q}”` : ''} — add one above</div>}
        </div>
        {mergeFrom && <div className="panel p-2 flex items-center gap-2 flex-wrap" data-testid="ml-merge"><GitMerge size={14} className="text-muted" /><span>Merge <b>{mergeFrom.label}</b> into</span><div className="w-64"><MasterSelect list={list} valueKind="code" value={mergeInto} onChange={(v) => setMergeInto(v)} allowAdd={false} size="sm" /></div><ActionButton size="sm" variant="danger" disabled={!mergeInto || mergeInto === mergeFrom.code} onClick={async () => { if (!guard()) return; const into = items.find((x) => x.code === mergeInto); if (!into) return; if (!(await confirm({ title: `Merge “${mergeFrom.label}” into “${into.label}”?`, message: 'Every product, customer, supplier or order that uses the old value is rewritten and the old value is removed. This cannot be undone.', tone: 'danger', confirmLabel: 'Merge', consequences: [`${mergeFrom.usage || 'All'} records rewritten`, 'Old value removed from the list'] }))) return; const n = await erp.commands.masters.merge(mergeFrom.id, into.id); toast({ kind: 'success', title: `Merged · ${n} records updated` }); setMergeFrom(null) }}>Merge</ActionButton><button type="button" onClick={() => setMergeFrom(null)} className="btn btn-ghost btn-sm">Cancel</button></div>}
      </Section>
    </div>
  )
}
