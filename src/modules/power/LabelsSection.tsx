import { useMemo, useState } from 'react'
import { Check, Download, History, Languages, Sparkles, Upload, X } from 'lucide-react'
import { cx, fmtRelative } from '@/lib/format'
import { STRINGS } from '@/i18n/strings'
import { useMissingLabelKeys } from '@/i18n'
import { GLOSSARY, findInconsistencies, suggestTranslation, type Suggestion } from '@/i18n/translate'
import { useErp } from '@/services/ErpContext'
import { useLive } from '@/services/live'
import { db } from '@/services/db'
import { Section } from '@/components/shared'
import { AiAssistButton } from '@/components/shared/AiAssist'
import { ActionButton, Badge, Input, Pill, useToast } from '@/components/primitives'

type Ov = { en?: string; ur?: string; roman?: string }
type Lang = 'en' | 'ur' | 'roman'
interface MetaRow { status?: 'approved' | 'suggested' | 'rejected'; pending?: { ur: string; roman: string; confidence: Suggestion['confidence']; source: string }; by?: string; ts?: number; history?: { ts: number; lang: Lang; from: string; to: string; by: string }[] }
type Meta = Record<string, MetaRow>
type Filter = 'all' | 'missingUr' | 'missingRoman' | 'suggested' | 'overridden' | 'new' | 'inconsistent'
const PAGE = 60
const noUrdu = (s: string) => !s || /^[\x00-\x7F\s·•%/\-–—()]*$/.test(s)
const csvEsc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
function parseCsv(text: string): string[][] { const rows: string[][] = []; let cur = '', row: string[] = [], q = false; for (let i = 0; i < text.length; i++) { const ch = text[i]!; if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += ch } else if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = '' } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = '' } else cur += ch } if (cur || row.length) { row.push(cur); rows.push(row) } return rows.filter((r) => r.some((c) => c.trim())) }

/** Power Panel → Labels & terminology v2 (RAW-16 §8): rename in three scripts + local translation assistant with review/approve, memory, coverage, import/export, history, inconsistency and new-key detection. */
export function LabelsSection() {
  const erp = useErp(); const toast = useToast()
  const overrides = useLive<Record<string, Ov>>(async () => ((await db.prefs.get('labels'))?.value as Record<string, Ov> | undefined) ?? {}, [], {})
  const meta = useLive<Meta>(async () => ((await db.prefs.get('labelsMeta'))?.value as Meta | undefined) ?? {}, [], {})
  const missingKeys = useMissingLabelKeys()
  const [q, setQ] = useState(''); const [filter, setFilter] = useState<Filter>('all'); const [page, setPage] = useState(0); const [hist, setHist] = useState<string | null>(null)
  const entries = useMemo(() => {
    const base = Object.keys(STRINGS).map((k) => ({ key: k, en: overrides[k]?.en ?? STRINGS[k]!.en, ur: overrides[k]?.ur ?? STRINGS[k]!.ur, roman: overrides[k]?.roman ?? STRINGS[k]!.roman ?? '', isNew: false }))
    const extra = missingKeys.filter((k) => !STRINGS[k]).map((k) => ({ key: k, en: overrides[k]?.en ?? '', ur: overrides[k]?.ur ?? '', roman: overrides[k]?.roman ?? '', isNew: true }))
    return [...extra, ...base]
  }, [overrides, missingKeys])
  const incons = useMemo(() => findInconsistencies(entries.filter((e) => e.en)), [entries]); const inconsKeys = useMemo(() => new Set(incons.flatMap((i) => i.variants.map((v) => v.key))), [incons])
  const memory = useMemo(() => Object.fromEntries(Object.entries(overrides).filter(([k, o]) => o.ur && o.roman && meta[k]?.status !== 'rejected').map(([k, o]) => [k, { en: o.en ?? STRINGS[k]?.en, ur: o.ur, roman: o.roman }])), [overrides, meta])
  const stats = useMemo(() => ({ total: entries.length, ur: entries.filter((e) => !noUrdu(e.ur)).length, roman: entries.filter((e) => !!e.roman).length, suggested: Object.values(meta).filter((m) => m.status === 'suggested' && m.pending).length, overridden: Object.keys(overrides).length, newKeys: entries.filter((e) => e.isNew).length }), [entries, meta, overrides])
  const filtered = useMemo(() => { const ql = q.trim().toLowerCase(); return entries.filter((e) => (!ql || e.key.toLowerCase().includes(ql) || e.en.toLowerCase().includes(ql) || e.ur.includes(q.trim()) || e.roman.toLowerCase().includes(ql)) && (filter === 'all' || (filter === 'missingUr' && noUrdu(e.ur)) || (filter === 'missingRoman' && !e.roman) || (filter === 'suggested' && meta[e.key]?.status === 'suggested' && !!meta[e.key]?.pending) || (filter === 'overridden' && !!overrides[e.key]) || (filter === 'new' && e.isNew) || (filter === 'inconsistent' && inconsKeys.has(e.key)))) }, [entries, q, filter, meta, overrides, inconsKeys])
  const pageRows = filtered.slice(page * PAGE, page * PAGE + PAGE)
  const putMeta = (m: Meta) => db.prefs.put({ key: 'labelsMeta', value: m })
  const save = async (key: string, lang: Lang, v: string, by = erp.session.userName) => {
    const before = overrides[key]?.[lang] ?? STRINGS[key]?.[lang] ?? ''
    if (v === before) return
    await db.prefs.put({ key: 'labels', value: { ...overrides, [key]: { ...(overrides[key] ?? {}), [lang]: v || undefined } } })
    const m = meta[key] ?? {}; await putMeta({ ...meta, [key]: { ...m, status: 'approved', by, ts: Date.now(), pending: undefined, history: [{ ts: Date.now(), lang, from: before, to: v, by }, ...(m.history ?? [])].slice(0, 12) } })
    await erp.adapter.audit({ action: 'Label override', entity: 'policy', entityId: key, detail: `${lang}: ${v}`, user: erp.session.userName, role: erp.session.role })
  }
  const suggest = async (keys: string[]) => {
    let n = 0; const m: Meta = { ...meta }
    for (const k of keys) { const e = entries.find((x) => x.key === k); if (!e?.en) continue; const s = suggestTranslation(e.en, memory); if (!s.ur && !s.roman) continue; m[k] = { ...(m[k] ?? {}), status: 'suggested', pending: { ur: s.ur, roman: s.roman, confidence: s.confidence, source: s.source }, ts: Date.now() }; n++ }
    await putMeta(m); toast({ kind: n ? 'success' : 'info', title: n ? `${n} suggestion${n > 1 ? 's' : ''} ready for review` : 'Nothing to suggest' }); if (n) setFilter('suggested')
  }
  const approve = async (key: string, ur?: string, roman?: string) => { const pend = meta[key]?.pending; const u = ur ?? pend?.ur, r = roman ?? pend?.roman; if (!u && !r) return; const e = entries.find((x) => x.key === key)!; const by = `${erp.session.userName} (approved ${pend?.source ?? 'ai'} suggestion)`; const next = { ...overrides, [key]: { ...(overrides[key] ?? {}), ...(u && noUrdu(e.ur) ? { ur: u } : u && u !== e.ur ? { ur: u } : {}), ...(r && r !== e.roman ? { roman: r } : {}) } }; await db.prefs.put({ key: 'labels', value: next }); const hm = meta[key] ?? {}; await putMeta({ ...meta, [key]: { ...hm, status: 'approved', pending: undefined, by, ts: Date.now(), history: [...(u && u !== e.ur ? [{ ts: Date.now(), lang: 'ur' as Lang, from: e.ur, to: u, by }] : []), ...(r && r !== e.roman ? [{ ts: Date.now(), lang: 'roman' as Lang, from: e.roman, to: r, by }] : []), ...(hm.history ?? [])].slice(0, 12) } }); await erp.adapter.audit({ action: 'Label suggestion approved', entity: 'policy', entityId: key, detail: `${u ?? ''} / ${r ?? ''}`, user: erp.session.userName, role: erp.session.role }) }
  const reject = async (key: string) => { await putMeta({ ...meta, [key]: { ...(meta[key] ?? {}), status: 'rejected', pending: undefined, ts: Date.now() } }) }
  const bulk = async (what: 'approve' | 'reject', onlyConfident = true) => { const keys = Object.entries(meta).filter(([, m]) => m.status === 'suggested' && m.pending && (what === 'reject' || !onlyConfident || m.pending.confidence !== 'low')).map(([k]) => k); for (const k of keys) await (what === 'approve' ? approve(k) : reject(k)); toast({ kind: 'success', title: `${keys.length} suggestion${keys.length === 1 ? '' : 's'} ${what === 'approve' ? 'approved' : 'rejected'}` }) }
  const download = (name: string, text: string, type: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click() }
  const exportJson = () => download('haseeb-labels.json', JSON.stringify({ version: 2, exportedAt: new Date().toISOString(), overrides, meta }, null, 2), 'application/json')
  const exportCsv = () => download('haseeb-labels.csv', ['key,en,ur,roman,status', ...entries.map((e) => [e.key, e.en, e.ur, e.roman, meta[e.key]?.status ?? (overrides[e.key] ? 'approved' : 'default')].map((v) => csvEsc(String(v ?? ''))).join(','))].join('\n'), 'text/csv;charset=utf-8')
  const importFile = async (f: File) => {
    const text = await f.text(); let n = 0; const next = { ...overrides }
    if (f.name.endsWith('.json')) { const j = JSON.parse(text) as Record<string, unknown>; const ov = (j.overrides && typeof j.overrides === 'object' ? j.overrides : j) as Record<string, Ov>; for (const [k, o] of Object.entries(ov)) { if (o && typeof o === 'object' && k !== 'meta' && k !== 'version' && k !== 'exportedAt') { next[k] = { ...(next[k] ?? {}), ...o }; n++ } } if (j.meta && typeof j.meta === 'object') await putMeta({ ...meta, ...(j.meta as Meta) }) }
    else { const rows = parseCsv(text); const head = rows[0]?.map((h) => h.trim().toLowerCase()) ?? []; const ix = (h: string) => head.indexOf(h); for (const r of rows.slice(1)) { const k = r[ix('key')]?.trim(); if (!k) continue; const o: Ov = {}; for (const l of ['en', 'ur', 'roman'] as const) { const v = r[ix(l)]?.trim(); if (v && v !== (STRINGS[k]?.[l] ?? '')) o[l] = v } if (Object.keys(o).length) { next[k] = { ...(next[k] ?? {}), ...o }; n++ } } }
    await db.prefs.put({ key: 'labels', value: next }); await erp.adapter.audit({ action: 'Labels imported', entity: 'policy', detail: `${n} keys from ${f.name}`, user: erp.session.userName, role: erp.session.role }); toast({ kind: 'success', title: `${n} label${n === 1 ? '' : 's'} imported` })
  }
  const pills: [Filter, string, number][] = [['all', 'All', stats.total], ['missingUr', 'Untranslated Urdu', stats.total - stats.ur], ['missingRoman', 'No Roman', stats.total - stats.roman], ['suggested', 'Awaiting review', stats.suggested], ['overridden', 'Overridden', stats.overridden], ['new', 'New keys', stats.newKeys], ['inconsistent', 'Inconsistent', inconsKeys.size]]
  return (
    <div className="flex flex-col gap-4 text-sm" data-testid="labels-v2">
      <div className="panel p-3 text-xs text-muted">Rename anything the staff sees — "Khata" vs "Udhaar", "Rack" vs "Shelf" — in all three scripts; overrides apply live everywhere. The translation assistant drafts Urdu / Roman Urdu from a {Object.keys(GLOSSARY).length}-term shop glossary and your approved translations (memory); nothing goes live until you approve it.</div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs" data-testid="labels-coverage"><div className="panel p-2"><div className="label">Keys</div><div className="text-lg font-semibold num">{stats.total}</div></div><div className="panel p-2"><div className="label">Urdu coverage</div><div className="text-lg font-semibold num">{stats.total ? Math.round((stats.ur / stats.total) * 100) : 0} %</div></div><div className="panel p-2"><div className="label">Roman coverage</div><div className="text-lg font-semibold num">{stats.total ? Math.round((stats.roman / stats.total) * 100) : 0} %</div></div><div className="panel p-2"><div className="label">Awaiting review</div><div className="text-lg font-semibold num">{stats.suggested}</div></div><div className="panel p-2"><div className="label">Glossary · memory</div><div className="text-lg font-semibold num">{Object.keys(GLOSSARY).length} · {Object.keys(memory).length}</div></div></div>
      <div className="flex flex-wrap gap-1.5 items-center">{pills.map(([f, l, n]) => <Pill key={f} label={l} value={n} active={filter === f} onClick={() => { setFilter(f); setPage(0) }} />)}</div>
      <div className="flex flex-wrap gap-2 items-center">
        <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} placeholder="Filter by key, English, Urdu or Roman…" className="!w-72" data-testid="labels-search" />
        <ActionButton size="sm" variant="outline" onClick={() => suggest(entries.filter((e) => noUrdu(e.ur) || !e.roman).map((e) => e.key))} icon={<Sparkles size={13} />} data-testid="labels-suggest-missing">Suggest all missing</ActionButton>
        {stats.suggested > 0 && <><ActionButton size="sm" variant="success" onClick={() => bulk('approve')} icon={<Check size={13} />} data-testid="labels-approve-confident">Approve confident ({Object.values(meta).filter((m) => m.status === 'suggested' && m.pending && m.pending.confidence !== 'low').length})</ActionButton><ActionButton size="sm" variant="ghost" onClick={() => bulk('reject')} icon={<X size={13} />}>Reject all</ActionButton></>}
        <span className="flex-1" />
        <button type="button" onClick={exportJson} className="btn btn-outline btn-sm" data-testid="labels-export-json"><Download size={13} /> JSON</button><button type="button" onClick={exportCsv} className="btn btn-outline btn-sm"><Download size={13} /> CSV</button>
        <label className="btn btn-outline btn-sm cursor-pointer"><Upload size={13} /> Import<input type="file" accept=".json,.csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.currentTarget.value = ''; if (f) { try { await importFile(f) } catch (err) { toast({ kind: 'error', title: 'Import failed', detail: err instanceof Error ? err.message : String(err) }) } } }} /></label>
        {Object.keys(overrides).length > 0 && <ActionButton size="sm" variant="ghost" confirmDialog={{ title: `Clear ${Object.keys(overrides).length} label overrides?`, message: 'Every screen returns to the shipped dictionary. Approved history is kept.', tone: 'warning', confirmLabel: 'Clear overrides' }} onClick={async () => { await db.prefs.delete('labels'); toast({ kind: 'info', title: 'Label overrides cleared' }) }}>Clear overrides</ActionButton>}
      </div>
      {filter === 'inconsistent' && incons.length > 0 && <div className="panel p-2 text-xs" data-testid="labels-inconsistent"><div className="font-medium mb-1">Same English, different translations</div>{incons.slice(0, 20).map((i) => <div key={i.en} className="flex flex-wrap gap-2 items-center py-0.5 border-b border-line/40 last:border-0"><span className="font-medium">{i.en}</span>{i.variants.map((v) => <span key={v.key} className="chip bg-surface-2"><span className="text-muted me-1">{v.key}</span><span className="ur">{v.ur}</span>{v.roman ? ` · ${v.roman}` : ''}</span>)}</div>)}</div>}
      <div className="card overflow-x-auto"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-2 py-1.5 text-start">Key</th><th className="px-2 py-1.5 text-start">English</th><th className="px-2 py-1.5 text-start">اردو</th><th className="px-2 py-1.5 text-start">Roman Urdu</th><th className="px-2 py-1.5 text-start">Status</th><th className="px-2 py-1.5" /></tr></thead><tbody>
        {pageRows.map((e) => { const m = meta[e.key]; const pend = m?.status === 'suggested' ? m.pending : undefined; return <RowItem key={e.key} e={e} m={m} pend={pend} overridden={!!overrides[e.key]} inconsistent={inconsKeys.has(e.key)} hist={hist === e.key} onHist={() => setHist(hist === e.key ? null : e.key)} save={save} suggest={() => suggest([e.key])} approve={approve} reject={reject} memory={memory} /> })}
        {pageRows.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-muted">Nothing matches this filter.</td></tr>}
      </tbody></table></div>
      {filtered.length > PAGE && <div className="flex items-center gap-2 text-xs"><button type="button" className="btn btn-outline btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button><span className="text-muted">{page * PAGE + 1}–{Math.min(filtered.length, (page + 1) * PAGE)} of {filtered.length}</span><button type="button" className="btn btn-outline btn-sm" disabled={(page + 1) * PAGE >= filtered.length} onClick={() => setPage(page + 1)}>Next</button></div>}
      <Section title="How the assistant works" icon={<Languages size={14} />} collapsible defaultOpen={false}><ul className="text-xs text-muted list-disc ps-4 flex flex-col gap-1"><li><b>Memory first.</b> If you already approved the same English text under another key, that translation is reused (high confidence).</li><li><b>Glossary second.</b> Shop vocabulary is translated word by word; unknown words are left in English and the row is marked medium / low confidence for your review.</li><li><b>Review.</b> Suggestions never go live by themselves — approve per row, approve all confident ones, or reject. Every change is kept in the row history and the audit log.</li><li><b>New keys</b> are detected at runtime: any label a screen asks for that is not in the dictionary appears under “New keys” so you can name it in all three scripts.</li><li><b>Refine with AI</b> (sparkle button) sends only the key and English text to the provider configured in Power Panel → AI — never your data.</li></ul></Section>
    </div>
  )
}

function RowItem({ e, m, pend, overridden, inconsistent, hist, onHist, save, suggest, approve, reject, memory }: { e: { key: string; en: string; ur: string; roman: string; isNew: boolean }; m?: MetaRow; pend?: MetaRow['pending']; overridden: boolean; inconsistent: boolean; hist: boolean; onHist: () => void; save: (k: string, l: Lang, v: string) => Promise<void>; suggest: () => void; approve: (k: string, ur?: string, roman?: string) => Promise<void>; reject: (k: string) => Promise<void>; memory: Record<string, Ov> }) {
  const conf = pend?.confidence
  return <>
    <tr className={cx('border-t border-line/60', pend && 'bg-warning/5')} data-testid={`label-row-${e.key}`}>
      <td className="px-2 py-1 num text-muted whitespace-nowrap">{e.key}{e.isNew && <Badge tone="info" className="ms-1 !text-2xs">new</Badge>}{inconsistent && <Badge tone="warning" className="ms-1 !text-2xs">≠</Badge>}</td>
      <td className="px-2 py-1"><Input defaultValue={e.en} onBlur={(ev) => void save(e.key, 'en', ev.target.value)} className="!min-h-[26px] text-xs" placeholder={e.isNew ? 'English label' : undefined} /></td>
      <td className="px-2 py-1"><Input defaultValue={e.ur} key={`ur-${e.key}-${e.ur}`} onBlur={(ev) => void save(e.key, 'ur', ev.target.value)} className={cx('!min-h-[26px] text-xs ur', noUrdu(e.ur) && 'border-warning/50')} />{pend && <div className="ur text-2xs text-warning mt-0.5" data-testid={`label-pending-ur-${e.key}`}>→ {pend.ur}</div>}</td>
      <td className="px-2 py-1"><Input defaultValue={e.roman} key={`ro-${e.key}-${e.roman}`} onBlur={(ev) => void save(e.key, 'roman', ev.target.value)} className={cx('!min-h-[26px] text-xs', !e.roman && 'border-warning/50')} />{pend && <div className="text-2xs text-warning mt-0.5">→ {pend.roman}</div>}</td>
      <td className="px-2 py-1 whitespace-nowrap">{pend ? <Badge tone={conf === 'high' ? 'success' : conf === 'medium' ? 'warning' : 'danger'} className="!text-2xs">{pend.source} · {conf}</Badge> : m?.status === 'approved' ? <Badge tone="success" className="!text-2xs">approved{m.ts ? ` · ${fmtRelative(m.ts)}` : ''}</Badge> : m?.status === 'rejected' ? <Badge className="!text-2xs">rejected</Badge> : overridden ? <Badge tone="info" className="!text-2xs">custom</Badge> : <span className="text-muted">default</span>}</td>
      <td className="px-2 py-1 text-end whitespace-nowrap"><span className="inline-flex gap-0.5">
        {pend ? <><button type="button" onClick={() => void approve(e.key)} className="btn btn-icon-sm btn-primary" title="Approve suggestion" data-testid={`label-approve-${e.key}`}><Check size={12} /></button><button type="button" onClick={() => void reject(e.key)} className="btn btn-icon-sm btn-ghost" title="Reject"><X size={12} /></button></> : <button type="button" onClick={suggest} className="btn btn-icon-sm btn-ghost" title="Suggest Urdu / Roman from glossary" data-testid={`label-suggest-${e.key}`}><Sparkles size={12} /></button>}
        <AiAssistButton iconOnly label="Refine with AI" testId={`label-ai-${e.key}`} context={{ screen: 'labels', entity: 'label', record: { key: e.key, en: e.en, ur: e.ur, roman: e.roman }, extra: { memory }, onApply: (patch) => approve(e.key, patch.ur as string | undefined, patch.roman as string | undefined) }} />
        {(m?.history?.length ?? 0) > 0 && <button type="button" onClick={onHist} className={cx('btn btn-icon-sm btn-ghost', hist && 'text-primary')} title="History"><History size={12} /></button>}
      </span></td>
    </tr>
    {hist && m?.history && <tr className="bg-surface-2/40"><td colSpan={6} className="px-3 py-1.5 text-2xs text-muted"><div className="flex flex-col gap-0.5">{m.history.map((h, i) => <div key={i}><span className="num">{fmtRelative(h.ts)}</span> · {h.lang}: <span className="line-through">{h.from || '—'}</span> → <span className={cx(h.lang === 'ur' && 'ur')}>{h.to || '—'}</span> · {h.by}</div>)}</div></td></tr>}
  </>
}
