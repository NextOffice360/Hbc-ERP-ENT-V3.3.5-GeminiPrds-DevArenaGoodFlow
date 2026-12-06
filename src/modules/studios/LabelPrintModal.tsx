import { useEffect, useState } from 'react'
import { fmtPKR } from '@/lib/format'
import { barcodeSvg } from '@/lib/barcode'
import { useErp, usePref } from '@/services/ErpContext'
import { usePolicies } from '@/services/policiesContext'
import type { Product } from '@/services/schemas'
import { ActionButton, ActionGuardModal, Field, NumberInput, Select, Toggle } from '@/components/primitives'

export interface LabelTemplate { size: '38x25' | '50x30' | '70x40'; showPrice: boolean; showName: boolean; showUrdu: boolean; showCompany: boolean; code: 'barcode' | 'sku' }
export const DEFAULT_LABEL: LabelTemplate = { size: '50x30', showPrice: true, showName: true, showUrdu: false, showCompany: true, code: 'barcode' }
const SIZES = { '38x25': [38, 25], '50x30': [50, 30], '70x40': [70, 40] } as const

export function labelHtml(items: { p: Product; copies: number }[], tpl: LabelTemplate, company: string): string {
  const [w, h] = SIZES[tpl.size]
  const cells = items.flatMap(({ p, copies }) => Array.from({ length: copies }, () => { const code = tpl.code === 'barcode' && p.barcodes[0] ? p.barcodes[0] : p.sku; const svg = barcodeSvg(code, { height: Math.round(h * 1.1) }).svg ?? ''; return `<div class="l">${tpl.showCompany ? `<div class="c">${company}</div>` : ''}${tpl.showName ? `<div class="n">${p.name.slice(0, 44)}</div>` : ''}<div class="b">${svg}</div><div class="s">${code}${tpl.showPrice ? `<b>${fmtPKR(p.retail)}</b>` : ''}</div></div>` }))
  return `<html><head><title>Labels</title><style>@page{size:${w}mm ${h}mm;margin:0}body{margin:0;font-family:system-ui}.l{width:${w}mm;height:${h}mm;box-sizing:border-box;padding:1.5mm;page-break-after:always;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}.c{font-size:6pt;color:#333}.n{font-size:6.5pt;line-height:1.1;font-weight:600}.b svg{width:100%;height:${Math.round(h * 0.38)}mm}.s{font:6.5pt ui-monospace,monospace;display:flex;justify-content:space-between}</style></head><body>${cells.join('')}</body></html>`
}

/** Label studio quick print: template persisted, copies per SKU, uses in-house CODE128/EAN-13 SVG encoder (no paid libs). */
export function LabelPrintModal({ open, skus, onClose }: { open: boolean; skus: string[]; onClose: () => void }) {
  const erp = useErp()
  const { policies } = usePolicies()
  const [tpl, setTpl] = usePref<LabelTemplate>('label:template', DEFAULT_LABEL)
  const [items, setItems] = useState<{ p: Product; copies: number }[]>([])
  useEffect(() => { if (open) Promise.all(skus.map((s) => erp.adapter.products.get(s))).then((ps) => setItems(ps.filter((p): p is Product => !!p).map((p) => ({ p, copies: 1 })))) }, [open, skus, erp.adapter])
  const print = async () => { const w = window.open('', '_blank', 'width=600,height=700'); if (!w) return; w.document.write(labelHtml(items, tpl, policies.company.name)); w.document.close(); w.setTimeout(() => w.print(), 200); await erp.commands.print.log({ doc: 'label', docId: items.map((i) => i.p.sku).join(','), copies: items.reduce((a, i) => a + i.copies, 0), paper: tpl.size, lang: 'en' }) }
  const preview = items[0] ? labelHtml([{ p: items[0].p, copies: 1 }], tpl, policies.company.name) : ''
  return (
    <ActionGuardModal open={open} onClose={onClose} title={`Print labels · ${items.length} SKU${items.length === 1 ? '' : 's'}`} subtitle="Template saved on this device · thermal 38×25 / 50×30 / 70×40 mm" size="lg" footer={<><button type="button" onClick={onClose} className="btn btn-ghost">Close</button><ActionButton onClick={print} disabled={!items.length} data-testid="labels-print">Print {items.reduce((a, i) => a + i.copies, 0)} labels</ActionButton></>}>
      <div className="grid md:grid-cols-[1fr_260px] gap-4 text-sm">
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2"><Field label="Size"><Select value={tpl.size} onChange={(e) => setTpl({ ...tpl, size: e.target.value as LabelTemplate['size'] })} options={Object.keys(SIZES).map((s) => ({ value: s, label: s + ' mm' }))} /></Field><Field label="Code"><Select value={tpl.code} onChange={(e) => setTpl({ ...tpl, code: e.target.value as LabelTemplate['code'] })} options={[{ value: 'barcode', label: 'Barcode (EAN-13) or SKU fallback' }, { value: 'sku', label: 'SKU as CODE128' }]} /></Field></div>
          <div className="flex gap-3 flex-wrap"><Toggle size="sm" checked={tpl.showName} onChange={(v) => setTpl({ ...tpl, showName: v })} label="Name" /><Toggle size="sm" checked={tpl.showPrice} onChange={(v) => setTpl({ ...tpl, showPrice: v })} label="Price" /><Toggle size="sm" checked={tpl.showCompany} onChange={(v) => setTpl({ ...tpl, showCompany: v })} label="Company" /></div>
          <div className="card overflow-hidden max-h-64 overflow-y-auto"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-2 py-1 text-start">Item</th><th className="px-2 py-1">Code</th><th className="px-2 py-1 text-end">Copies</th></tr></thead><tbody>{items.map((it) => <tr key={it.p.sku} className="border-t border-line/60"><td className="px-2 py-1 truncate max-w-[240px]">{it.p.name}</td><td className="px-2 py-1 text-center num">{tpl.code === 'barcode' && it.p.barcodes[0] ? it.p.barcodes[0] : it.p.sku}</td><td className="px-2 py-1 text-end"><NumberInput value={it.copies} min={1} onChange={(v) => setItems((xs) => xs.map((x) => (x.p.sku === it.p.sku ? { ...x, copies: Math.max(1, v) } : x)))} className="w-16 !min-h-[26px]" /></td></tr>)}</tbody></table></div>
        </div>
        <div><div className="label mb-1">Preview</div>{preview ? <iframe title="label preview" srcDoc={preview.replace('page-break-after:always', '')} className="w-full h-40 bg-white rounded border border-line" /> : <div className="text-xs text-muted">Select products</div>}</div>
      </div>
    </ActionGuardModal>
  )
}
