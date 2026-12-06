import { useEffect, useMemo, useState } from 'react'
import { fmtPKR, marginPct } from '@/lib/format'
import { useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useProductLive, useBranchesLive, useProductsLive, useSuppliersLive } from '@/services/live'
import { AiAssistButton } from '@/components/shared/AiAssist'
import { usePolicies } from '@/services/policiesContext'
import { ProductSchema, type Product } from '@/services/schemas'
import { useAutoDraft } from '@/services/drafts'
import { ActionButton, Badge, Field, Input, MasterSelect, NumberInput, QuickViewDrawer, Select, Textarea, Toggle, ZoomableImage, useToast } from '@/components/primitives'
import { primaryImage, resizeImageFile } from '@/lib/productImage'
import { ImagePlus, Link2, Trash2 } from 'lucide-react'
import { barcodeSvg, ean13Valid } from '@/lib/barcode'
import { ValidationSummary, type FieldIssue } from '@/components/shared'

const blank = (branches: string[]): Product => ({ ...ProductSchema.parse({ sku: 'NEW', name: 'New product', stock: Object.fromEntries(branches.map((b) => [b, 0])), demo: false }), sku: '', name: '' })

/** Create / edit product · auto-draft, barcode validation, custom fields, tax treatment, opening stock per branch, live margin. */
export function ProductForm({ open, sku, onClose, onSaved, initial }: { open: boolean; sku?: string; onClose: () => void; onSaved: (sku: string) => void; /** Pre-filled values for a new product (e.g. a scanned barcode). */ initial?: Partial<Product> }) {
  const t = useT()
  const erp = useErp()
  const { policies } = usePolicies()
  const branches = useBranchesLive()
  const existing = useProductLive(sku ?? null)
  const all = useProductsLive(); const suppliers = useSuppliersLive()
  const [p, setP] = useState<Product>(() => blank(['main', 'wh', 'b2']))
  const [barcodeText, setBarcodeText] = useState('')
  const [err, setErr] = useState('')
  const [imgUrl, setImgUrl] = useState('')
  const toast = useToast()
  const isNew = !sku
  useEffect(() => { if (!open) return; if (existing) { setP(existing); setBarcodeText(existing.barcodes.join(', ')) } else if (isNew) { const b = { ...blank(branches.map((b) => b.id)), ...(initial ?? {}) }; setP(b); setBarcodeText((b.barcodes ?? []).join(', ')) } }, [open, existing, isNew, branches]) // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = useMemo(() => open && JSON.stringify(p) !== JSON.stringify(existing ?? blank(branches.map((b) => b.id))), [p, existing, open, branches])
  const { savedDraft, markClean, dismissRestore } = useAutoDraft(`product:${sku ?? 'new'}`, p, { title: `Product ${p.sku || 'new'}`, isDirty: () => dirty, enabled: open, route: `#/products?${sku ? 'sku=' + sku : 'new=1'}` })
  const set = <K extends keyof Product>(k: K, v: Product[K]) => setP((x) => ({ ...x, [k]: v }))
  const codes = barcodeText.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean)
  // RAW-16 §10 · data-aware suggestions from the catalogue itself (no typing what the shop already knows)
  const sugg = useMemo(() => {
    const same = all.filter((x) => x.sku !== p.sku && x.status !== 'DRAFT')
    const rank = (xs: string[]) => { const m = new Map<string, number>(); for (const v of xs) if (v) m.set(v, (m.get(v) ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k) }
    const inCat = p.category ? same.filter((x) => x.category === p.category) : []
    const subs = rank(inCat.map((x) => x.subCategory)).filter((s) => s !== p.subCategory).slice(0, 5)
    const brands = rank(inCat.map((x) => x.brand)).filter((b) => b !== p.brand).slice(0, 5)
    const pool = same.filter((x) => (p.brand && x.brand === p.brand) || (p.category && x.category === p.category))
    const fits = rank(pool.flatMap((x) => x.fitment)).filter((f) => !p.fitment.includes(f)).slice(0, 6)
    const sup = suppliers.find((s) => s.name === p.supplier || s.id === p.supplier)
    const costs = sup ? same.filter((x) => x.supplier === p.supplier && x.category === p.category).map((x) => x.avgCost ?? x.cost).filter((c) => c > 0) : []
    return { subs, brands, fits, sup, avgCost: costs.length ? Math.round(costs.reduce((a, b) => a + b, 0) / costs.length) : 0, n: costs.length }
  }, [all, p.sku, p.category, p.subCategory, p.brand, p.fitment, p.supplier, suppliers])
  const badCodes = codes.filter((c) => /^\d{13}$/.test(c) && !ean13Valid(c))
  const margin = marginPct(p.retail, p.cost)
  const issues: FieldIssue[] = [...(!p.sku.trim() ? [{ field: 'pf-sku', message: 'SKU is required' }] : []), ...(!p.name.trim() ? [{ field: 'pf-name', message: 'Product name is required' }] : []), ...(badCodes.length ? [{ field: 'pf-barcode', message: `Invalid EAN-13 check digit: ${badCodes.join(', ')}` }] : []), ...(p.retail > 0 && p.cost > p.retail ? [{ field: 'pf-retail', message: 'Retail price is below cost — margin is negative', level: 'warning' as const }] : []), ...(p.wholesale > p.retail && p.retail > 0 ? [{ field: 'pf-wholesale', message: 'Wholesale price is above retail', level: 'warning' as const }] : [])]
  const save = async () => {
    setErr('')
    try { const saved = await erp.commands.stock.saveProduct({ ...p, sku: p.sku.trim().toUpperCase(), barcodes: codes, legacyWholesale: isNew ? undefined : p.legacyWholesale }, { isNew }); await markClean(); onSaved(saved.sku); onClose() } catch (e) { setErr(e instanceof Error ? e.message : String(e)); throw e }
  }
  return (
    <QuickViewDrawer open={open} onClose={onClose} title={isNew ? 'New product' : `Edit · ${p.name}`} subtitle={isNew ? 'SKU + name are required · barcode is optional (label studio can print a CODE128 of the SKU)' : p.sku} width="lg" dirty={dirty}
      footer={<>{err && <Badge tone="danger">{err}</Badge>}<span className="flex-1" /><button type="button" onClick={onClose} className="btn btn-ghost">{t('a.cancel')}</button><ActionButton data-testid="product-save" onClick={save} disabled={!p.sku.trim() || !p.name.trim() || badCodes.length > 0} disabledReason={badCodes.length ? `Invalid EAN-13 check digit: ${badCodes.join(', ')}` : 'SKU and name are required'}>{t('a.save')}</ActionButton></>}>
      {savedDraft && !dirty && <div className="card p-2 mb-3 text-xs flex items-center gap-2 border-warning/40"><span className="flex-1">Unsaved draft found</span><button type="button" onClick={() => { setP(savedDraft.data as Product); dismissRestore() }} className="btn btn-primary btn-sm">Restore</button><button type="button" onClick={() => { markClean(); dismissRestore() }} className="btn btn-ghost btn-sm">Discard</button></div>}
      <ValidationSummary issues={issues} className="mb-3" />
      <div className="grid sm:grid-cols-2 gap-3 text-sm">
        <Field label={t('f.sku')} required helpKey="product.sku"><Input value={p.sku} onChange={(e) => set('sku', e.target.value)} disabled={!isNew} className="num" data-testid="pf-sku" /></Field>
        <Field label={t('f.status')}><Select value={p.status} onChange={(e) => set('status', e.target.value as Product['status'])} options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }, { value: 'DRAFT', label: 'Draft (not sellable)' }]} /></Field>
        <Field label={t('f.name')} required className="sm:col-span-2"><Input value={p.name} onChange={(e) => set('name', e.target.value)} data-testid="pf-name" /></Field>
        <Field label="Line" hint="Top level of the catalogue tree · pick from the list or add a new line inline"><MasterSelect list="line" value={p.lineItem} onChange={(v) => set('lineItem', v)} testId="pf-line" /></Field>
        <Field label={t('f.category')} hint="Drives promotions, reports and the storefront menu"><MasterSelect list="category" value={p.category} onChange={(v) => set('category', v)} testId="pf-category" /></Field>
        <Field label="Sub-category"><MasterSelect list="subCategory" value={p.subCategory} onChange={(v) => set('subCategory', v)} placeholder="Optional" /></Field>
        <Field label={t('f.brand')}><MasterSelect list="brand" value={p.brand} onChange={(v) => set('brand', v)} testId="pf-brand" /></Field>
        <Field label={t('f.supplier')} hint="Preferred supplier for reorder proposals"><MasterSelect list="supplier" value={p.supplier} onChange={(v) => set('supplier', v)} allowAdd={false} /></Field>
        <Field label="Made in"><MasterSelect list="country" value={p.madeIn} onChange={(v) => set('madeIn', v)} placeholder="Country of origin" /></Field>
        <Field label={t('f.model')} hint="Vehicles this part fits · pick models or add new ones (year ranges can be typed, e.g. Corolla 2014-2020)"><MasterSelect list="vehicleModel" multi values={p.fitment} onChangeMany={(v) => set('fitment', v)} placeholder="Select vehicles…" /></Field>
        <Field label="OEM / cross references" hint="Searchable like barcodes"><Input value={p.oemRefs.join(', ')} onChange={(e) => set('oemRefs', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} className="num" /></Field>
        <div className="sm:col-span-2 panel p-2 flex flex-col gap-1.5 text-xs" data-testid="pf-suggestions">
          <div className="flex items-center gap-2 flex-wrap"><span className="label">Suggestions from your catalogue</span><span className="text-muted">click to fill</span><span className="flex-1" /><AiAssistButton label="AI assist" testId="pf-ai" context={{ screen: 'productForm', entity: 'product', title: 'Product form', record: p as unknown as Record<string, unknown>, onApply: (patch) => setP((x) => ({ ...x, ...(patch as Partial<Product>) })) }} /></div>
          {sugg.subs.length > 0 && <div className="flex items-center gap-1 flex-wrap"><span className="text-muted w-24 shrink-0">Sub-category</span>{sugg.subs.map((s) => <button key={s} type="button" onClick={() => set('subCategory', s)} className="chip bg-surface-2 hover:text-primary" data-testid="pf-suggest-sub">{s}</button>)}</div>}
          {sugg.brands.length > 0 && <div className="flex items-center gap-1 flex-wrap"><span className="text-muted w-24 shrink-0">Brand</span>{sugg.brands.map((s) => <button key={s} type="button" onClick={() => set('brand', s)} className="chip bg-surface-2 hover:text-primary" data-testid="pf-suggest-brand">{s}</button>)}</div>}
          {sugg.fits.length > 0 && <div className="flex items-center gap-1 flex-wrap"><span className="text-muted w-24 shrink-0">Fitment</span>{sugg.fits.map((s) => <button key={s} type="button" onClick={() => set('fitment', [...p.fitment, s])} className="chip bg-surface-2 hover:text-primary" data-testid="pf-suggest-fit">+ {s}</button>)}</div>}
          {sugg.sup && <div className="flex items-center gap-1 flex-wrap" data-testid="pf-supplier-chip"><span className="text-muted w-24 shrink-0">Supplier</span><span className="chip bg-info/10 text-info">{sugg.sup.name} · {sugg.sup.leadDays}-day lead · {sugg.sup.terms}{sugg.sup.city ? ` · ${sugg.sup.city}` : ''}</span>{sugg.avgCost > 0 && <button type="button" onClick={() => set('cost', sugg.avgCost)} className="chip bg-surface-2 hover:text-primary" title={`Average cost of ${sugg.n} ${p.category} items from this supplier`}>avg cost {fmtPKR(sugg.avgCost)}</button>}</div>}
          {!sugg.subs.length && !sugg.brands.length && !sugg.fits.length && !sugg.sup && <span className="text-muted">Pick a category, brand or supplier and matching sub-categories, brands, vehicles and supplier terms appear here.</span>}
        </div>
        <Field label={t('f.barcode')} helpKey="product.barcode" className="sm:col-span-2"><Input value={barcodeText} onChange={(e) => setBarcodeText(e.target.value)} className="num" placeholder="6959375198888, ALT-CODE" data-field="pf-barcode" />{codes[0] && barcodeSvg(codes[0], { height: 28 }).svg && <span className="mt-1 inline-block bg-white rounded p-1 [&_svg]:h-8" dangerouslySetInnerHTML={{ __html: barcodeSvg(codes[0], { height: 28 }).svg! }} />}</Field>
        <Field label={t('f.cost')} helpKey="product.cost"><NumberInput value={p.cost} onChange={(v) => set('cost', v)} data-testid="pf-cost" /></Field>
        <Field label={t('f.retail')} right={<span className={margin < policies.pricing.marginFloorPct ? 'text-danger text-xs' : 'text-success text-xs'}>margin {margin.toFixed(1)} %</span>}><NumberInput value={p.retail} onChange={(v) => set('retail', v)} data-testid="pf-retail" /></Field>
        <Field label={t('f.wholesale')} helpKey="product.wholesale"><NumberInput value={p.wholesale} onChange={(v) => set('wholesale', v)} data-field="pf-wholesale" /></Field>
        <Field label="MRP (Third Schedule)"><NumberInput value={p.mrp ?? 0} onChange={(v) => set('mrp', v || undefined)} /></Field>
        <Field label="Tax treatment" helpKey="product.tax"><Select value={p.taxTreatment} onChange={(e) => set('taxTreatment', e.target.value as Product['taxTreatment'])} options={[{ value: 'standard', label: `Standard ${policies.taxProfile.salesTaxGoodsPct} %` }, { value: 'reduced', label: 'Reduced rate' }, { value: 'third_schedule', label: 'Third Schedule (tax on MRP)' }, { value: 'exempt', label: 'Exempt' }, { value: 'zero', label: 'Zero-rated' }]} /></Field>
        <Field label="HS code"><Input value={p.hsCode ?? ''} onChange={(e) => set('hsCode', e.target.value)} className="num" /></Field>
        <Field label={t('f.unit')} hint="Selling unit · conversions are managed in Power Panel → Master data"><MasterSelect list="unit" value={p.unit} onChange={(v) => set('unit', v)} allowAdd={false} /></Field>
        <Field label="Pack size"><NumberInput value={p.packSize} onChange={(v) => set('packSize', Math.max(1, v))} /></Field>
        <Field label="Reorder level" helpKey="product.reorder"><NumberInput value={p.reorderLevel} onChange={(v) => set('reorderLevel', v)} /></Field>
        <Field label="Min order qty" helpKey="product.minOrder"><NumberInput value={p.minOrderQty} onChange={(v) => set('minOrderQty', v)} /></Field>
        <Field label={t('f.rack')}><Input value={p.rack} onChange={(e) => set('rack', e.target.value)} className="num" /></Field>
        <Field label="Competitor price"><NumberInput value={p.competitorPrice ?? 0} onChange={(v) => set('competitorPrice', v || null)} /></Field>
        {isNew && <div className="sm:col-span-2"><div className="label mb-1">Opening stock (creates movements)</div><div className="grid grid-cols-3 gap-2">{branches.map((b) => <Field key={b.id} label={b.name}><NumberInput value={p.stock[b.id] ?? 0} onChange={(v) => set('stock', { ...p.stock, [b.id]: v })} /></Field>)}</div></div>}
        {policies.customFields.filter((f) => f.entity === 'product').map((f) => <Field key={f.id} label={f.label} required={f.required}>{f.type === 'toggle' ? <Toggle checked={!!p.custom?.[f.id]} onChange={(v) => set('custom', { ...(p.custom ?? {}), [f.id]: v })} /> : f.type === 'select' ? <Select value={String(p.custom?.[f.id] ?? '')} onChange={(e) => set('custom', { ...(p.custom ?? {}), [f.id]: e.target.value })} placeholder="—" options={(f.options ?? []).map((o) => ({ value: o, label: o }))} /> : <Input type={f.type === 'number' ? 'number' : 'text'} value={String(p.custom?.[f.id] ?? '')} onChange={(e) => set('custom', { ...(p.custom ?? {}), [f.id]: f.type === 'number' ? Number(e.target.value) : e.target.value })} />}</Field>)}
        <Field label="Tags" helpKey="product.tags" className="sm:col-span-2"><MasterSelect list="productTag" multi values={p.tags ?? []} onChangeMany={(v) => set('tags', v)} placeholder="Add tags…" testId="pf-tags" /></Field>
        <div className="sm:col-span-2 flex flex-col gap-2" data-testid="pf-images"><div className="label inline-flex items-center gap-1">Images <span className="text-2xs normal-case tracking-normal text-muted">· click to zoom · first image is the thumbnail</span></div>
          <div className="flex flex-wrap gap-2 items-start">
            {(p.images ?? []).map((src, i) => <div key={src.slice(0, 40) + i} className="relative group/pi"><ZoomableImage src={src} images={p.images} size={72} title={p.name} /><button type="button" onClick={() => set('images', (p.images ?? []).filter((_, j) => j !== i))} className="absolute -top-1.5 -end-1.5 btn btn-icon-sm bg-danger text-white opacity-0 group-hover/pi:opacity-100" aria-label="Remove image"><Trash2 size={11} /></button>{i > 0 && <button type="button" onClick={() => { const imgs = [...(p.images ?? [])]; const [x] = imgs.splice(i, 1); imgs.unshift(x!); set('images', imgs) }} className="absolute bottom-0 inset-x-0 text-2xs bg-black/60 text-white opacity-0 group-hover/pi:opacity-100">make first</button>}</div>)}
            {(p.images ?? []).length === 0 && <div className="flex items-center gap-2 text-xs text-muted"><ZoomableImage src={primaryImage(p)} size={56} title="Placeholder" /> No image yet — the placeholder shows brand initials.</div>}
            <label className="btn btn-outline btn-sm cursor-pointer"><ImagePlus size={13} /> Upload<input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.currentTarget.value = ''; if (!f) return; try { const url = await resizeImageFile(f); set('images', [...(p.images ?? []), url]) } catch (err2) { toast({ kind: 'error', title: 'Could not read the image', detail: err2 instanceof Error ? err2.message : String(err2) }) } }} /></label>
            <span className="inline-flex gap-1"><Input value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} placeholder="https://…/image.jpg" className="!w-56 !min-h-[30px] text-xs" noSelect /><button type="button" disabled={!/^https?:\/\//.test(imgUrl)} onClick={() => { set('images', [...(p.images ?? []), imgUrl.trim()]); setImgUrl('') }} className="btn btn-outline btn-sm" aria-label="Add image URL"><Link2 size={13} /></button></span>
          </div>
        </div>
        <Field label="Alternates (SKUs)" className="sm:col-span-2" helpKey="product.alternates"><Input value={p.alternates.join(', ')} onChange={(e) => set('alternates', e.target.value.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean))} className="num" /></Field>
        <Field label="Product Description (Technical & Marketing)" className="sm:col-span-2" hint="Commercial description, vehicle compatibility notes and warranty details">
          <Textarea
            value={p.description ?? ''}
            onChange={(e) => set('description', e.target.value)}
            placeholder="Enter technical specifications, engine fitment, warranty notes..."
            rows={3}
            data-testid="pf-description"
          />
        </Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea value={String(p.custom?.notes ?? '')} onChange={(e) => set('custom', { ...(p.custom ?? {}), notes: e.target.value })} /></Field>
        {!isNew && p.legacyWholesale !== undefined && p.legacyWholesale !== p.wholesale && <div className="sm:col-span-2 text-xs text-muted">Legacy export wholesale was {fmtPKR(p.legacyWholesale)} — kept for reference; interpretation policy: {policies.dataInterpretation.legacyWholesaleMeaning}.</div>}
        {!isNew && erp.session.role !== 'owner' && policies.features.priceApprovals && <div className="sm:col-span-2 text-xs text-warning">Price changes ≥ {policies.pricing.priceChangeApprovalPct} % are sent for Owner approval instead of applying immediately.</div>}
      </div>
    </QuickViewDrawer>
  )
}
