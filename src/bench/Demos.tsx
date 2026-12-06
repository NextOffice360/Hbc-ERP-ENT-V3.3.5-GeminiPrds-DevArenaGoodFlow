import { useCallback, useMemo, useState } from 'react'
import { Boxes, ChevronRight, RefreshCw, Save, Sparkles, Wallet } from 'lucide-react'
import { cx, fmtDateTime, fmtRelative } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useAllProducts, useCustomerSearch, useErp, usePref, useProductFacets, useRecentAudit } from '@/services/ErpContext'
import { useAutoDraft } from '@/services/drafts'
import type { Product } from '@/services/schemas'
import { ActionButton, ActionGuardModal, Badge, BarcodeImage, BlockFrame, BulkScannerToggle, ContactActionPopover, CopyableValue, DedicatedBulkScanner, Field, HoverActionTrigger, HoverZone, Input, Kebab, NumberInput, QrBarcodeActionBar, QrImage, QuickViewDrawer, RevealChevron, SearchableMultiSelect, Toggle, useToast, type ScanItem, type SelectOption } from '@/components/primitives'
import { useMotionPolicy } from '@/theme/motion'

const productOption = (p: Product): SelectOption => ({ value: p.sku, label: p.name, sub: `${p.sku}${p.barcodes[0] ? ' · ' + p.barcodes[0] : ''} · ${p.category}`, right: p.brand, keywords: p.barcodes.join(' ') })

/* ───────── SearchableMultiSelect ───────── */
export function MultiSelectDemo() {
  const { adapter } = useErp()
  const facets = useProductFacets()
  const [skus, setSkus] = useState<string[]>([])
  const [skuLabels, setSkuLabels] = useState<Record<string, string>>({})
  const [custs, setCusts] = useState<string[]>([])
  const [custLabels, setCustLabels] = useState<Record<string, string>>({})
  const [cat, setCat] = useState<string[]>([])
  const loadProducts = useCallback(async (q: string) => (await adapter.products.search(q, 80)).map(productOption), [adapter])
  const loadCustomers = useCallback(async (q: string) => (await adapter.customers.search(q, 50)).map((c) => ({ value: c.id, label: c.company ?? c.name, sub: `${c.phone} · ${c.city}`, right: c.type })), [adapter])
  const catOptions = useMemo(() => (facets.data?.categories ?? []).map((c) => ({ value: c, label: c })), [facets.data])
  return (
    <div className="card p-4 grid md:grid-cols-3 gap-4 text-sm">
      <Field label="Products · async (adapter.products.search)" hint="Type part of a name, SKU, barcode or vehicle. Options are fetched per keystroke (debounced) and virtualized."><SearchableMultiSelect loadOptions={loadProducts} values={skus} selectedLabels={skuLabels} onChange={(v, opts) => { setSkus(v); setSkuLabels(Object.fromEntries(opts.map((o) => [o.value, o.label]))) }} placeholder="Search 400+ SKUs…" /></Field>
      <Field label="Customers · async multi" ><SearchableMultiSelect loadOptions={loadCustomers} values={custs} selectedLabels={custLabels} onChange={(v, opts) => { setCusts(v); setCustLabels(Object.fromEntries(opts.map((o) => [o.value, o.label]))) }} placeholder="Dealers, retail, mechanics…" /></Field>
      <Field label="Category · static single-select (facets)"><SearchableMultiSelect single options={catOptions} values={cat} onChange={setCat} placeholder="Pick one category" /></Field>
      <div className="md:col-span-3 flex flex-wrap gap-1 text-xs text-muted items-center"><span>Selection:</span>{skus.map((s) => <Badge key={s} tone="primary"><Num>{s}</Num></Badge>)}{custs.map((c) => <Badge key={c} tone="accent">{custLabels[c] ?? c}</Badge>)}{cat.map((c) => <Badge key={c}>{c}</Badge>)}{!skus.length && !custs.length && !cat.length && <span>nothing yet — try "flamingo 450" or "spark plug"</span>}</div>
    </div>
  )
}

/* ───────── DedicatedBulkScanner ───────── */
export function ScannerDemo() {
  const { adapter } = useErp()
  const toast = useToast()
  const all = useAllProducts()
  const [received, setReceived] = useState<{ item: ScanItem; qty: number; at: number }[]>([])
  const resolve = useCallback(async (code: string): Promise<ScanItem | null> => { const p = await adapter.products.byCode(code); return p ? { id: p.sku, code, label: p.name, sub: `${p.sku} · Rs ${p.retail.toLocaleString()} · rack ${p.rack}` } : null }, [adapter])
  const loadOptions = useCallback(async (q: string) => (await adapter.products.search(q, 60)).map(productOption), [adapter])
  const samples = (all.data ?? []).filter((p) => p.barcodes.length).slice(0, 3)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 flex-wrap text-xs text-muted">
        <BulkScannerToggle area="bench" />
        <span>Camera decoding runs on Chrome / Edge / Android. Without a camera, type a code and press Enter — try:</span>
        {samples.map((p) => <CopyableValue key={p.sku} value={p.barcodes[0]!} kind="id" />)}
        {samples[0] && <CopyableValue value={samples[0].sku} kind="sku" />}
        <span>or an unknown code like <Num>999000</Num>.</span>
      </div>
      <DedicatedBulkScanner area="bench" resolve={resolve} loadOptions={loadOptions} title="Bulk scan → receive" onAdd={(rows) => { setReceived((r) => [...rows.map((x) => ({ ...x, at: Date.now() })), ...r]); toast({ kind: 'success', title: `${rows.reduce((a, r) => a + r.qty, 0)} units staged → added`, detail: rows.map((r) => r.item.label).slice(0, 2).join(', ') }) }} />
      {received.length > 0 && <div className="card p-2 text-xs"><div className="label px-1 pb-1">Added via scanner (demo sink)</div>{received.map((r, i) => <div key={i} className="flex items-center gap-2 px-1 py-1 border-b border-line/50 last:border-0"><span className="flex-1 truncate">{r.item.label}</span><Num>× {r.qty}</Num><Num className="text-muted">{fmtRelative(r.at)}</Num></div>)}</div>}
    </div>
  )
}

/* ───────── Overlays ───────── */
export function ModalDemo() {
  const t = useT()
  const toast = useToast()
  const [modal, setModal] = useState<'sm' | 'md' | 'lg' | 'xl' | null>(null)
  const [drawer, setDrawer] = useState(false)
  const [name, setName] = useState('')
  const [qty, setQty] = useState(0)
  const dirty = !!name || qty > 0
  const reset = () => { setName(''); setQty(0) }
  return (
    <div className="card p-4 flex flex-col gap-3 text-sm">
      <div className="flex gap-2 flex-wrap">{(['sm', 'md', 'lg', 'xl'] as const).map((s) => <button key={s} type="button" onClick={() => setModal(s)} className="btn btn-outline btn-sm">ActionGuardModal · {s}</button>)}<button type="button" onClick={() => setDrawer(true)} className="btn btn-primary btn-sm">QuickViewDrawer with form</button></div>
      <div className="text-xs text-muted">Open one, type into a field, then press <kbd className="kbd">Esc</kbd> or click the backdrop: an inline guard asks to Discard or Keep editing. With no edits it closes immediately. Focus returns to the trigger.</div>
      <ActionGuardModal open={!!modal} size={modal ?? 'md'} onClose={() => { setModal(null); reset() }} title="New customer demand" subtitle="Unsaved-guard demo" dirty={dirty}
        footer={<><button type="button" onClick={() => { setModal(null); reset() }} className="btn btn-ghost">{t('a.cancel')}</button><ActionButton disabled={!name} disabledReason="Customer name is required" onClick={async () => { await new Promise((r) => setTimeout(r, 600)); toast({ kind: 'success', title: 'Demand saved', detail: `${name} · ${qty} pcs` }); setModal(null); reset() }}>{t('a.save')}</ActionButton></>}>
        <div className="grid sm:grid-cols-2 gap-3"><Field label={t('f.customer')} required><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Bismillah Auto Store" /></Field><Field label={t('f.qty')}><NumberInput value={qty} onChange={setQty} /></Field></div>
      </ActionGuardModal>
      <QuickViewDrawer open={drawer} onClose={() => { setDrawer(false); reset() }} title="Quick view · demand" subtitle="Slide-over · 200 ms · RTL aware" dirty={dirty} width="sm" footer={<><span className="flex-1" /><ActionButton size="sm" disabled={!name} disabledReason="Customer name is required" onClick={async () => { await new Promise((r) => setTimeout(r, 500)); toast({ kind: 'success', title: 'Saved' }); setDrawer(false); reset() }}>{t('a.save')}</ActionButton></>}>
        <div className="flex flex-col gap-3"><Field label={t('f.customer')}><Input value={name} onChange={(e) => setName(e.target.value)} /></Field><Field label={t('f.qty')}><NumberInput value={qty} onChange={setQty} /></Field><div className="text-xs text-muted">Switch the language to اردو in the header: the drawer slides in from the left and all numbers stay LTR.</div></div>
      </QuickViewDrawer>
    </div>
  )
}

/* ───────── ActionButton ───────── */
export function ActionButtonDemo() {
  const erp = useErp()
  const toast = useToast()
  const [log, setLog] = useState<string[]>([])
  const push = (s: string) => setLog((l) => [`${fmtDateTime(Date.now())} · ${s}`, ...l].slice(0, 6))
  return (
    <div className="card p-4 flex flex-col gap-3 text-sm">
      <div className="flex gap-2 flex-wrap items-center">
        <ActionButton onClick={async () => { await new Promise((r) => setTimeout(r, 900)); push('Saved') }} icon={<Save size={14} />} onResult={(r) => r.queued && push('Queued offline')}>Save (900 ms)</ActionButton>
        <ActionButton variant="outline" onClick={async () => { await new Promise((r) => setTimeout(r, 2500)); push('Synced 2.5 s') }} icon={<RefreshCw size={14} />} progressLabel="Syncing…" successLabel="Synced">Slow sync</ActionButton>
        <ActionButton variant="danger" confirm="void invoice" onClick={async () => { await new Promise((r) => setTimeout(r, 400)); push('Voided after confirm') }}>Void (confirm step)</ActionButton>
        <ActionButton variant="outline" onClick={async () => { await new Promise((r) => setTimeout(r, 500)); throw new Error('Server rejected: duplicate SKU') }} onResult={(r) => !r.ok && push('Error kept form data')}>Fails on purpose</ActionButton>
        <ActionButton disabled disabledReason="Shop is closed — open the shift first" onClick={() => undefined} icon={<Wallet size={14} />}>Charge Rs 576</ActionButton>
        <ActionButton size="sm" variant="ghost" hotkey="F6" onClick={() => push('Held')}>Hold bill</ActionButton>
      </div>
      <div className="flex items-center gap-3 text-xs"><Toggle size="sm" checked={!erp.online} onChange={(v) => erp.setOnline(!v)} label="Simulate offline" sub="Successful actions then show “Queued Offline”" /><span className="flex-1" /><button type="button" onClick={() => toast({ kind: 'info', title: 'Toast host works', detail: 'Stacked, dismissible, with optional action' })} className="btn btn-outline btn-sm">Show toast</button></div>
      {log.length > 0 && <div className="panel p-2 text-xs text-muted font-mono">{log.map((l, i) => <div key={i}>{l}</div>)}</div>}
    </div>
  )
}

/* ───────── CopyableValue ───────── */
export function CopyableDemo() {
  const all = useAllProducts()
  const cust = useCustomerSearch('', 3)
  const p = all.data?.[0]
  const c = cust.data?.[0]
  return (
    <div className="card p-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
      <Field label="SKU (from adapter)"><CopyableValue value={p?.sku ?? 'FL00000'} kind="sku" className="font-medium" /></Field>
      <Field label="Barcode (text-safe)"><CopyableValue value={p?.barcodes[0] ?? '6959375198888'} kind="id" /></Field>
      <Field label="Phone"><CopyableValue value={c?.phone ?? '0300-1234567'} kind="phone" /></Field>
      <Field label="IBAN"><CopyableValue value="PK36SCBL0000001123456702" kind="iban" /></Field>
      <Field label="API key (masked · reveal)"><CopyableValue value="hbc_api_key_demo_9f8e7d6c" kind="key" masked /></Field>
      <Field label="Custom display"><CopyableValue value={p?.name ?? ''} display={<span className="truncate">{p?.name ?? '—'}</span>} /></Field>
    </div>
  )
}

/* ───────── ContactActionPopover ───────── */
export function ContactDemo() {
  const cust = useCustomerSearch('', 6)
  const audit = useRecentAudit(8)
  const dealers = (cust.data ?? []).filter((c) => c.phone)
  return (
    <div className="card p-4 grid md:grid-cols-2 gap-4 text-sm">
      <div className="flex flex-col gap-2">
        <div className="label">Customers (adapter)</div>
        {dealers.map((c) => <div key={c.id} className="flex items-center gap-2 panel p-2"><span className="flex-1 min-w-0"><span className="block truncate font-medium">{c.company ?? c.name}</span><span className="text-xs text-muted">{c.city} · {c.type}</span></span><ContactActionPopover phone={c.phone} name={c.company ?? c.name} context={c.khataBalance ? `Aap ka khata balance Rs ${c.khataBalance.toLocaleString()} hai.` : 'Haseeb Autos se rabta.'} recordRef={c.id} /></div>)}
        {!dealers.length && <span className="text-xs text-muted">Loading customers…</span>}
      </div>
      <div className="flex flex-col gap-1">
        <div className="label">Audit trail (Dexie · live)</div>
        {audit.length === 0 && <span className="text-xs text-muted">No actions yet — pick a contact action on the left.</span>}
        {audit.map((a) => <div key={a.id} className="text-xs flex items-center gap-2 py-1 border-b border-line/50"><Num className="text-muted w-32 shrink-0">{fmtDateTime(a.ts)}</Num><span className="flex-1 truncate">{a.action} · {a.entityId}</span><span className="text-muted truncate max-w-[120px]">{a.user}</span></div>)}
      </div>
    </div>
  )
}

/* ───────── Blocks: HoverActionTrigger · BlockContextMenu · BlockFrame ───────── */
const BLOCKS = { kpis: { title: 'Today at a glance', icon: <Sparkles size={15} /> }, stock: { title: 'Low stock watch', icon: <Boxes size={15} /> }, khata: { title: 'Khata receivable', icon: <Wallet size={15} /> } } as const
type BlockId = keyof typeof BLOCKS
export function BlocksDemo() {
  const toast = useToast()
  const all = useAllProducts()
  const { edge } = useMotionPolicy()
  const [order, setOrder] = usePref<BlockId[]>('bench.blocks.order', ['kpis', 'stock', 'khata'])
  const [hiddenCount, setHiddenCount] = useState(0)
  const move = (id: BlockId, dir: -1 | 1) => setOrder((o) => { const a = [...o]; const i = a.indexOf(id); const j = i + dir; if (i < 0 || j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j]!, a[i]!]; return a })
  const lows = (all.data ?? []).filter((p) => Object.values(p.stock).reduce((x, y) => x + y, 0) <= 5).slice(0, 6)
  return (
    <div className="flex flex-col gap-3">
      <div className="text-xs text-muted flex items-center gap-2 flex-wrap"><span>Hover a block header to reveal ⋮ (always visible on the Touch-Flow shell). Move Up / Down persists the order. Hide Block removes it — restore below.</span>{hiddenCount > 0 && <button type="button" onClick={() => { order.forEach((id) => localStorage.removeItem(`block:${id}`)); window.location.reload() }} className="btn btn-outline btn-sm">Restore hidden ({hiddenCount})</button>}</div>
      {order.map((id, i) => (
        <BlockFrame key={id} id={`bench-${id}`} title={BLOCKS[id].title} icon={BLOCKS[id].icon} count={id === 'stock' ? lows.length : undefined} densityControl={id === 'stock'} live={id === 'stock' && lows.length > 0 ? 'stockout' : false} tone="warn" onHiddenChange={() => setHiddenCount((n) => n + 1)}
          menu={{ onMoveUp: () => move(id, -1), onMoveDown: () => move(id, 1), canMoveUp: i > 0, canMoveDown: i < order.length - 1, onDock: () => toast({ kind: 'info', title: 'Docked', detail: `${BLOCKS[id].title} → right dock (shell milestone)` }), onPopOut: () => window.open(window.location.href, '_blank', 'width=1100,height=760'), onRefresh: () => toast({ kind: 'info', title: 'Refreshed' }), onExport: () => toast({ kind: 'info', title: 'Export queued' }), onCopyText: () => { navigator.clipboard.writeText(`*${BLOCKS[id].title}*\n${lows.map((p) => `• ${p.name}: ${Object.values(p.stock).reduce((a, b) => a + b, 0)}`).join('\n')}`); toast({ kind: 'success', title: 'Copied styled text' }) }, onAi: () => toast({ kind: 'info', title: '✨ AI dock opens in the shell milestone' }), onDiscuss: () => toast({ kind: 'info', title: '💬 Messenger thread (shell milestone)' }), onActivityLog: () => toast({ kind: 'info', title: 'Activity log (shell milestone)' }) }}>
          {({ density }) => id === 'stock' ? (
            <div className={cx('flex flex-col', density === 'compact' ? 'gap-0.5' : 'gap-1')}>
              {lows.map((p) => (
                <HoverZone key={p.sku} className={cx('flex items-center gap-2 rounded-hbc-sm px-2 hover:bg-surface-2', density === 'compact' ? 'py-0.5 text-xs' : 'py-1.5 text-sm')}>
                  <span className="flex-1 min-w-0"><span className="block truncate">{p.name}</span>{density === 'context' && <span className="block text-xs text-muted">{p.category} · rack <Num>{p.rack}</Num> · reorder at <Num>{p.reorderLevel}</Num> · supplier {p.supplier || '—'}</span>}</span>
                  <Badge tone={Object.values(p.stock).reduce((a, b) => a + b, 0) === 0 ? 'danger' : 'warning'} dot><Num>{Object.values(p.stock).reduce((a, b) => a + b, 0)}</Num> left</Badge>
                  <HoverActionTrigger><RevealChevron onClick={() => toast({ kind: 'info', title: p.name, detail: 'Row chevron → context menu' })} /><Kebab items={[{ label: 'Reorder now', onClick: () => toast({ kind: 'success', title: `PO line drafted · ${p.sku}` }) }, { label: 'Transfer from warehouse' }, { divider: true, label: '' }, { label: 'Hide from watch', danger: true }]} /></HoverActionTrigger>
                </HoverZone>
              ))}
            </div>
          ) : id === 'kpis' ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{[['Sales', 'Rs 15,980', 'success'], ['Invoices', '4', 'primary'], ['Open orders', '30', 'info'], ['Approvals', '5', 'warning']].map(([l, v, tone]) => <div key={l} className={cx('panel p-3', tone === 'warning' && edge('approval'))}><div className="label">{l}</div><Num className="text-lg font-semibold">{v}</Num></div>)}</div>
          ) : (
            <div className="text-sm text-muted flex items-center gap-2"><ChevronRight size={14} /> Collapse this block, then use ⋮ → <b>Always Collapsed</b>: the chevron locks and the preference persists across reloads.</div>
          )}
        </BlockFrame>
      ))}
    </div>
  )
}

/* ───────── QrBarcodeActionBar ───────── */
export function QrDemo() {
  const all = useAllProducts()
  const p = (all.data ?? []).find((x) => x.barcodes.length) ?? all.data?.[0]
  if (!p) return <div className="card p-4 text-sm text-muted">Loading…</div>
  return (
    <div className="card p-4 flex flex-col gap-4 text-sm">
      <div className="flex items-start gap-4 flex-wrap">
        <QrImage value={`${window.location.origin}/#/p/${p.sku}`} size={120} />
        <div className="flex flex-col gap-1"><BarcodeImage value={p.barcodes[0] ?? p.sku} height={44} /><span className="text-xs text-muted">EAN-13 when the checksum validates, otherwise CODE128-B · in-house encoder, no extra dependency</span><BarcodeImage value={p.sku} height={36} /></div>
        <div className="flex-1 min-w-[220px]"><div className="font-medium">{p.name}</div><div className="text-xs text-muted">Every document and record gets this strip: shareable link, Copy Link / Code / Image, WhatsApp · SMS · Email, PNG, print. Actions are audited.</div></div>
      </div>
      <QrBarcodeActionBar code={p.sku} barcode={p.barcodes[0]} title={p.name} shareText={`*${p.name}*\nSKU ${p.sku} · Rs ${p.retail.toLocaleString()}\n${window.location.origin}/#/p/${p.sku}`} />
    </div>
  )
}

/* ───────── DirtyStatusBar · auto-draft ───────── */
const CLEAN = { customer: '', note: '', qty: 1 }
export function DraftsDemo() {
  const t = useT()
  const toast = useToast()
  const [form, setForm] = useState(CLEAN)
  const { savedDraft, discard, markClean, dismissRestore } = useAutoDraft('bench.demand-note', form, { title: 'Demand note (bench)', isDirty: (v) => JSON.stringify(v) !== JSON.stringify(CLEAN) })
  const restorable = savedDraft && JSON.stringify(savedDraft.data) !== JSON.stringify(form)
  return (
    <div className="card p-4 flex flex-col gap-3 text-sm">
      {restorable && <div className="panel p-3 flex items-center gap-2 border-info/40 bg-info/5"><Save size={14} className="text-info" /><span className="flex-1">Draft from <Num>{fmtDateTime(savedDraft.updatedAt)}</Num> found on this device.</span><button type="button" onClick={() => { setForm(savedDraft.data as typeof CLEAN); dismissRestore() }} className="btn btn-primary btn-sm">Restore</button><button type="button" onClick={() => void discard()} className="btn btn-outline btn-sm">{t('a.discard')}</button></div>}
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label={t('f.customer')}><Input value={form.customer} onChange={(e) => setForm({ ...form, customer: e.target.value })} placeholder="Type to create a draft…" /></Field>
        <Field label="Note"><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
        <Field label={t('f.qty')}><NumberInput value={form.qty} onChange={(v) => setForm({ ...form, qty: v })} /></Field>
      </div>
      <div className="flex items-center gap-2 flex-wrap"><ActionButton onClick={async () => { await new Promise((r) => setTimeout(r, 500)); await markClean(); toast({ kind: 'success', title: 'Saved to adapter (simulated)', detail: 'Draft cleared' }); setForm(CLEAN) }} icon={<Save size={14} />}>{t('a.save')}</ActionButton><button type="button" onClick={() => { void discard(); setForm(CLEAN) }} className="btn btn-outline">{t('a.discard')} draft</button><span className="text-xs text-muted">Watch the bar at the bottom: amber while unsaved, “Saving…”, then green “Draft saved · n s ago”. Reload mid-edit and the restore prompt appears.</span></div>
    </div>
  )
}
