import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Keyboard, Pin, Receipt, ShoppingCart, Trash2, X } from 'lucide-react'
import { fmtPKR } from '@/lib/format'
import { Num } from '@/i18n'
import type { Policies } from '@/services/policies'
import { useBranchesLive, useProductsLive } from '@/services/live'
import { NumberInput, Segmented, Select, Toggle } from '@/components/primitives'
import { POS_SORTS } from '@/modules/pos/posHelpers'
import { ProductPicker } from '@/components/shared/pickers'
import { Section } from '@/components/shared'
import { SHORTCUTS } from '@/shell/shortcuts'

type SP = { p: Policies; S: (path: string, value: unknown) => void }
const Row = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => <div className="grid sm:grid-cols-[minmax(200px,38%)_1fr] gap-2 items-center py-2 border-b border-line/50" data-setting={label}><div><div className="text-sm">{label}</div>{hint && <div className="text-xs text-muted">{hint}</div>}</div><div className="flex items-center gap-2 flex-wrap">{children}</div></div>

/** Power Panel → Counter POS · layout, quick keys per branch, discounts & overrides, salesperson, exchange, drawer, receipt extras. */
export function PosSection({ p, S }: SP) {
  const branches = useBranchesLive()
  const products = useProductsLive()
  const [branch, setBranch] = useState('')
  const key = branch || branches[0]?.id || 'main'
  const keys = p.pos.quickKeys[key] ?? []
  const picked = useMemo(() => keys.map((sku) => products.find((x) => x.sku === sku)).filter((x): x is NonNullable<typeof x> => !!x), [keys, products])
  const limit = p.pos.quickKeyLimit ?? 24
  const setKeys = (next: string[]) => S('pos.quickKeys', { ...p.pos.quickKeys, [key]: next.slice(0, limit) })
  const move = (sku: string, dir: -1 | 1) => { const i = keys.indexOf(sku); const j = i + dir; if (i < 0 || j < 0 || j >= keys.length) return; const n = [...keys]; const t = n[i]!; n[i] = n[j]!; n[j] = t; setKeys(n) }
  const [drag, setDrag] = useState<string | null>(null)
  const ti = p.pos.tileInfo ?? { price: true, stock: true, rack: true, lastSold: true, brand: false, sku: true }
  return (
    <div className="flex flex-col gap-6 text-sm">
      <Section title="Layout & browsing" description="How the product area looks at the counter. Cashiers can still switch grid / list per device." icon={<ShoppingCart size={14} />}>
        <Row label="Default product layout"><Segmented size="sm" value={p.pos.layout} onChange={(v) => S('pos.layout', v)} options={[{ value: 'grid', label: 'Grid tiles' }, { value: 'list', label: 'List rows' }]} /></Row>
        <Row label="Browsing aids"><Toggle size="sm" checked={p.pos.categoryTiles} onChange={(v) => S('pos.categoryTiles', v)} label="Category tiles when the search is empty" /><Toggle size="sm" checked={p.pos.showThumbnails} onChange={(v) => S('pos.showThumbnails', v)} label="Product thumbnails" /><Toggle size="sm" checked={p.pos.showLastSoldPill} onChange={(v) => S('pos.showLastSoldPill', v)} label="“Last sold” price pill" /><Toggle size="sm" checked={p.pos.showMarginToCashier} onChange={(v) => S('pos.showMarginToCashier', v)} label="Margin % visible to cashiers" /></Row>
        <Row label="Tax breakdown on the cart"><Toggle size="sm" checked={p.pos.showTaxBreakdown} onChange={(v) => S('pos.showTaxBreakdown', v)} label="Show sales tax / further tax rows" /></Row>
        <Row label="Tile density" hint="Compact fits more tiles per row on the counter screen"><Segmented size="sm" value={p.pos.tileDensity ?? 'comfortable'} onChange={(v) => S('pos.tileDensity', v)} options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]} /></Row>
        <Row label="Tile information" hint="What each product tile shows besides the name">{([['price', 'Price'], ['stock', 'Stock badge'], ['sku', 'SKU'], ['rack', 'Rack'], ['brand', 'Brand'], ['lastSold', 'Last sold price']] as const).map(([k, l]) => <Toggle key={k} size="sm" checked={ti[k] !== false} onChange={(v) => S('pos.tileInfo', { ...ti, [k]: v })} label={l} testId={`pos-tile-${k}`} />)}</Row>
        <Row label="Default sort" hint="Order of tiles when browsing a category; cashiers can change it per device when the sort control is on"><Select size="sm" value={p.pos.defaultSort ?? 'name'} onChange={(e) => S('pos.defaultSort', e.target.value)} options={POS_SORTS} className="!w-44" data-testid="pos-default-sort" /><Toggle size="sm" checked={p.pos.sortControl !== false} onChange={(v) => S('pos.sortControl', v)} label="Sort control in the toolbar" /></Row>
        <Row label="Recent & frequent chips" hint="A chip row under the quick keys: items added recently on this device and the best sellers of the last 300 bills"><Toggle size="sm" checked={p.pos.recentChips !== false} onChange={(v) => S('pos.recentChips', v)} label="Recently added" testId="pos-recent-chips" /><Toggle size="sm" checked={p.pos.frequentChips !== false} onChange={(v) => S('pos.frequentChips', v)} label="Frequently sold" /><label className="flex items-center gap-1 text-xs">up to <NumberInput value={p.pos.chipCount ?? 8} kind="plain" min={1} max={20} onChange={(v) => S('pos.chipCount', v)} className="w-14 !min-h-[28px]" stepper="none" /> each</label></Row>
        <Row label="Search help"><Toggle size="sm" checked={p.pos.searchSuggestions !== false} onChange={(v) => S('pos.searchSuggestions', v)} label="“Did you mean” suggestions when nothing matches" testId="pos-suggestions" /><Toggle size="sm" checked={p.pos.stockIndicators !== false} onChange={(v) => S('pos.stockIndicators', v)} label="Stock indicators on tiles (out / only n)" testId="pos-stock-indicators" /></Row>
        <Row label="Branch-only products" hint="Hide items with no stock and nothing incoming at this branch while browsing (search still finds everything)"><Toggle size="sm" checked={!!p.pos.branchOnlyProducts} onChange={(v) => S('pos.branchOnlyProducts', v)} label="Only show what this branch can sell" testId="pos-branch-only" /></Row>
      </Section>
      <Section title="Quick keys" description={`Hot buttons above the catalogue — up to ${limit} per branch, shown in this order. Drag a chip or use the arrows to reorder; Owner / Manager can also pin from any tile.`} icon={<Pin size={14} />} actions={branches.length > 1 ? <Segmented size="sm" value={key} onChange={setBranch} options={branches.map((b) => ({ value: b.id, label: b.name }))} /> : undefined}>
        <div className="flex flex-wrap gap-1.5" data-testid="pp-quick-keys">{picked.map((x, i) => <span key={x.sku} draggable onDragStart={() => setDrag(x.sku)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag && drag !== x.sku) { const n = keys.filter((k) => k !== drag); n.splice(n.indexOf(x.sku), 0, drag); setKeys(n) } setDrag(null) }} className="chip bg-primary/10 text-primary border border-primary/20 cursor-grab" data-testid={`pp-qk-${x.sku}`}><button type="button" onClick={() => move(x.sku, -1)} disabled={i === 0} className="opacity-60 hover:opacity-100 disabled:opacity-20" aria-label="Move earlier"><ChevronLeft size={11} /></button>{x.name.split(' ').slice(0, 3).join(' ')} <Num className="opacity-70">{fmtPKR(x.retail)}</Num>{p.pos.quickKeyShowStock && <Num className="opacity-70">· {Object.values(x.stock).reduce((a, b) => a + b, 0)}</Num>}<button type="button" onClick={() => move(x.sku, 1)} disabled={i === picked.length - 1} className="opacity-60 hover:opacity-100 disabled:opacity-20" aria-label="Move later"><ChevronRight size={11} /></button><button type="button" onClick={() => setKeys(keys.filter((k) => k !== x.sku))} aria-label={`Remove ${x.sku}`}><X size={11} /></button></span>)}{picked.length === 0 && <span className="text-xs text-muted">No quick keys yet for {key}.</span>}</div>
        <div className="max-w-md"><ProductPicker value={[]} single={false} excludeInactive onChange={(_, ps) => setKeys([...new Set([...keys, ...ps.map((x) => x.sku)])])} placeholder="Search products to pin…" /></div>
        {keys.length > 0 && <button type="button" onClick={() => setKeys([])} className="btn btn-ghost btn-sm text-muted self-start"><Trash2 size={12} /> Clear quick keys for {key}</button>}
        <Row label="Limit per branch" hint="Pinning beyond the limit is refused at the counter with a hint"><NumberInput value={limit} kind="plain" min={4} max={96} onChange={(v) => S('pos.quickKeyLimit', Math.max(4, v))} className="w-20" data-testid="pos-qk-limit" /><span className="text-xs text-muted">{keys.length} / {limit} used for {key}</span></Row>
        <Row label="Style" hint="Chips scroll in one row; tiles wrap into a grid with more detail"><Segmented size="sm" value={p.pos.quickKeyStyle ?? 'chips'} onChange={(v) => S('pos.quickKeyStyle', v)} options={[{ value: 'chips', label: 'Chips' }, { value: 'tiles', label: 'Tiles' }]} /><Toggle size="sm" checked={!!p.pos.quickKeyImages} onChange={(v) => S('pos.quickKeyImages', v)} label="Images" testId="pos-qk-images" /><Toggle size="sm" checked={!!p.pos.quickKeyShowStock} onChange={(v) => S('pos.quickKeyShowStock', v)} label="Stock on each key" testId="pos-qk-stock" /></Row>
      </Section>
      <Section title="Discounts, overrides & attribution" description="Guard rails for the counter. Managers and the Owner bypass PIN prompts; everything is still recorded on the invoice." icon={<Receipt size={14} />}>
        <Row label="Line discount entry"><Segmented size="sm" value={p.pricing.lineDiscountMode} onChange={(v) => S('pricing.lineDiscountMode', v)} options={[{ value: 'both', label: 'Amount or %' }, { value: 'amount', label: 'Amount only' }, { value: 'percent', label: '% only' }]} /></Row>
        <Row label="Discount reason" hint="Ask why when the discount reaches the threshold (reasons are a master list)"><Toggle size="sm" checked={p.pos.discountReasonRequired} onChange={(v) => S('pos.discountReasonRequired', v)} label="Required" /><label className="flex items-center gap-1 text-xs">from <NumberInput value={p.pos.discountReasonAbovePct} min={0} max={100} onChange={(v) => S('pos.discountReasonAbovePct', v)} className="w-16 !min-h-[28px]" stepper="none" /> %</label><span className="text-xs text-muted">· Manager PIN above <Num>{p.pricing.maxDiscountWithoutPin}</Num> % (Policies)</span></Row>
        <Row label="Price overrides"><Toggle size="sm" checked={p.pricing.priceOverrideNeedsPin} onChange={(v) => S('pricing.priceOverrideNeedsPin', v)} label={`PIN when below the ${p.pricing.marginFloorPct} % margin floor`} /><Toggle size="sm" checked={p.pricing.allowBelowCost} onChange={(v) => S('pricing.allowBelowCost', v)} label="Allow selling below cost" /></Row>
        <Row label="Khata over the limit"><Segmented size="sm" value={p.khata.overLimitMode} onChange={(v) => S('khata.overLimitMode', v)} options={[{ value: 'block', label: 'Block (PIN)' }, { value: 'approval', label: 'Allow + Owner approval' }, { value: 'allow', label: 'Allow silently' }]} /></Row>
        <Row label="Salesperson on every bill"><Toggle size="sm" checked={p.pos.askSalesperson} onChange={(v) => S('pos.askSalesperson', v)} label="Show a salesperson picker in the cart" /></Row>
        <Row label="Exchange & drawer"><Toggle size="sm" checked={p.pos.exchangeEnabled} onChange={(v) => S('pos.exchangeEnabled', v)} label="Exchange button (return → credit → new bill)" /><Toggle size="sm" checked={p.pos.drawerKickOnCash} onChange={(v) => S('pos.drawerKickOnCash', v)} label="Open the cash drawer after cash sales" /></Row>
      </Section>
      <Section title="Scanning" description="Behaviour of the counter and warehouse scanners." icon={<Keyboard size={14} />}>
        <Row label="Quantity prefix"><Toggle size="sm" checked={p.scan.qtyPrefix} onChange={(v) => S('scan.qtyPrefix', v)} label="“3*CODE” sets the quantity" /><Toggle size="sm" checked={p.scan.autoIncrement} onChange={(v) => S('scan.autoIncrement', v)} label="Repeated scans add quantity" /><Toggle size="sm" checked={p.scan.beep} onChange={(v) => S('scan.beep', v)} label="Beep" /></Row>
        <Row label="Unknown codes"><Toggle size="sm" checked={p.scan.logUnknown} onChange={(v) => S('scan.logUnknown', v)} label="Log for demand tracking" /><Toggle size="sm" checked={p.scan.matchSuggestions} onChange={(v) => S('scan.matchSuggestions', v)} label="Suggest close matches" /></Row>
        <div className="text-xs text-muted">Keyboard map at the counter: {SHORTCUTS.find((g) => g.id === 'pos')!.items.map((i) => `${i.keys} ${i.label}`).join(' · ')}</div>
      </Section>
    </div>
  )
}
