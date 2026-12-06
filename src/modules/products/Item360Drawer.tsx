import { useEffect, useMemo, useState } from 'react'
import { ArrowLeftRight, ClipboardCheck, Pencil, ShoppingCart, Tag } from 'lucide-react'
import { cx, fmtDateTime, fmtPKR, fmtRelative, marginPct } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useBranchesLive, useMovements, useProductLive, useRecentSales } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import { PRICE_CHANNELS } from '@/services/schemas'
import { channelListPrice, channelNet, effectiveWholesale, marginTone } from '@/services/engines/tax'
import { ActionButton, Badge, CopyableValue, NumberInput, PKR, QuickViewDrawer, QrBarcodeActionBar, Tabs } from '@/components/primitives'
import { AlternativesPanel, Dl, ReplenishCard, useHiddenField, Section } from '@/components/shared'
import { AiAssistButton } from '@/components/shared/AiAssist'
import { ZoomableImage } from '@/components/primitives'
import { primaryImage } from '@/lib/productImage'
import { useWorkspace } from '@/shell/WorkspaceContext'
import { ProductForm } from './ProductForm'
import { AdjustTransferModal } from './StockModals'
import { LabelPrintModal } from '../studios/LabelPrintModal'
import { getShortages, calculateProductMarketStatus, type ShortageRecord } from '@/services/core/marketIntelligence'
import { ProductMarketBadge } from '@/components/shared/ProductMarketBadge'
import { ProductDetailsSection } from './ProductDetailsSection'

/** Item 360°: prices · stock per branch · barcodes/QR · fitment · alternates · ledger · sales velocity · channel prices · actions. */
export default function Item360Drawer({ sku, tab, open, onClose, index }: { sku: string; tab?: string; open: boolean; onClose: () => void; index?: number }) {
  const t = useT()
  const erp = useErp()
  const { policies } = usePolicies()
  const { openDrawer, open: openRoute } = useWorkspace()
  const hidden = useHiddenField()
  const p = useProductLive(sku)
  const branches = useBranchesLive()
  const moves = useMovements(sku, 60)
  const sales = useRecentSales(600)
  const [active, setActive] = useState(tab ?? 'overview')
  const [edit, setEdit] = useState(false)
  const [stock, setStock] = useState<'adjust' | 'transfer' | null>(null)
  const [labels, setLabels] = useState(false)
  const [ov, setOv] = useState<Record<string, number>>({})
  const [shortages, setShortages] = useState<ShortageRecord[]>([])

  useEffect(() => {
    getShortages().then(setShortages)
  }, [sku])

  const sold = useMemo(() => {
    const since = Date.now() - 30 * 86400000
    let qty = 0, rev = 0
    const custs = new Map<string, number>()
    for (const s of sales) {
      if (s.ts >= since && s.type === 'sale' && s.status === 'completed') {
        for (const l of s.lines) {
          if (l.sku === sku) {
            qty += l.qty
            rev += l.qty * l.price - l.discount
            custs.set(s.customerName, (custs.get(s.customerName) ?? 0) + l.qty)
          }
        }
      }
    }
    return { qty, rev, custs: [...custs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5) }
  }, [sales, sku])

  const mStatus = useMemo(() => {
    if (!p) return null
    return calculateProductMarketStatus(p.sku, shortages, p)
  }, [p, shortages])

  if (!p) return <QuickViewDrawer open={open} onClose={onClose} index={index} title={sku}><div className="text-sm text-muted">Product not found.</div></QuickViewDrawer>
  const total = Object.values(p.stock).reduce((a, b) => a + b, 0)
  const cost = p.avgCost ?? p.cost
  const m = marginPct(p.retail, cost)
  const ws = effectiveWholesale(p, policies.dataInterpretation.legacyWholesaleMeaning)
  const cover = sold.qty > 0 ? Math.round((total / (sold.qty / 30)) * 10) / 10 : null

  return (
    <>
      <QuickViewDrawer
        open={open}
        onClose={onClose}
        index={index}
        width="lg"
        title={
          <span className="flex items-center gap-2 min-w-0">
            <span className="truncate">{p.name}</span>
            {p.status !== 'ACTIVE' && <Badge>{p.status.toLowerCase()}</Badge>}
          </span>
        }
        subtitle={
          <span className="flex items-center gap-2 flex-wrap">
            <CopyableValue value={p.sku} kind="sku" />
            {p.barcodes[0] && <CopyableValue value={p.barcodes[0]} kind="id" />}
            {mStatus && (
              <ProductMarketBadge
                status={mStatus.status}
                shortageCount={mStatus.shortageCount}
                reasonText={mStatus.reasonText}
              />
            )}
            <Badge tone="info">{p.brand || p.category}</Badge>
            <Badge>rack <Num>{p.rack || '—'}</Num></Badge>
            {p.flags.includes('wholesale_gt_retail') && <Badge tone="warning">WS&gt;RT in export</Badge>}
          </span>
        }
        headerActions={
          <span className="flex gap-1">
            <AiAssistButton iconOnly label="AI assist" testId="item-ai" context={{ screen: 'item360', entity: 'product', id: p.sku, title: p.name }} />
            <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('hbc:scan-add', { detail: [{ item: { id: p.sku }, qty: 1 }] }))} className="btn btn-ghost btn-icon-sm" title="Add to POS cart">
              <ShoppingCart size={15} />
            </button>
            <button type="button" onClick={() => setLabels(true)} className="btn btn-ghost btn-icon-sm" title="Print label">
              <Tag size={15} />
            </button>
            {erp.can('products.edit') && (
              <button type="button" onClick={() => setEdit(true)} className="btn btn-ghost btn-icon-sm" title="Edit" data-testid="item-edit">
                <Pencil size={15} />
              </button>
            )}
          </span>
        }
        footer={
          <>
            <button type="button" onClick={() => setStock('adjust')} className="btn btn-outline btn-sm" disabled={!erp.can('stock.adjust')}>
              <ClipboardCheck size={13} /> Adjust
            </button>
            <button type="button" onClick={() => setStock('transfer')} className="btn btn-outline btn-sm" disabled={!erp.can('stock.transfer')}>
              <ArrowLeftRight size={13} /> Transfer
            </button>
            <span className="flex-1" />
            <span className="text-xs text-muted">Updated {fmtRelative(p.updatedAt ?? Date.now())}</span>
          </>
        }
      >
        <Tabs
          size="sm"
          active={active}
          onChange={setActive}
          tabs={[
            { id: 'overview', label: 'Overview' },
            { id: 'details', label: 'Product Details' },
            { id: 'alternatives', label: 'Alternatives', count: p.alternates.length || undefined },
            { id: 'replenish', label: 'Replenish' },
            { id: 'ledger', label: 'Ledger', count: moves.length },
            { id: 'prices', label: 'Channel prices' },
            { id: 'sales', label: 'Sales 30d', count: sold.qty },
          ]}
          className="mb-3"
        />

        {active === 'overview' && (
          <div className="flex flex-col gap-4 text-sm">
            <div className="flex items-start gap-3">
              <ZoomableImage src={primaryImage(p)} images={p.images} size={96} title={p.name} />
              <div className="flex-1 min-w-0 flex flex-col gap-1">
                {p.images.length > 1 && (
                  <div className="flex gap-1 flex-wrap">
                    {p.images.slice(1, 6).map((src) => (
                      <ZoomableImage key={src.slice(0, 40)} src={src} images={p.images} size={40} title={p.name} />
                    ))}
                  </div>
                )}
                <div className="flex gap-1 flex-wrap" data-testid="item-tags">
                  {p.tags.map((tg) => (
                    <button key={tg} type="button" onClick={() => openRoute('products', { tag: tg })} className="chip bg-accent/10 text-accent hover:bg-accent/20">
                      #{tg}
                    </button>
                  ))}
                  {p.tags.length === 0 && <span className="text-xs text-muted">No tags · add them in Edit</span>}
                </div>
                <div className="text-xs text-muted">{p.images.length ? `${p.images.length} image${p.images.length === 1 ? '' : 's'} · click to zoom` : 'Placeholder image · add photos in Edit'}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="panel p-2"><div className="label">{t('f.retail')}</div><PKR value={p.retail} className="text-lg font-semibold" /></div>
              <div className="panel p-2"><div className="label">{t('f.wholesale')}</div><PKR value={ws} className="text-lg font-semibold" />{p.legacyWholesale !== undefined && p.legacyWholesale !== ws && <div className="text-2xs text-muted num">export: {fmtPKR(p.legacyWholesale)}</div>}</div>
              {!hidden('cost') && <div className="panel p-2"><div className="label">{t('f.cost')} ({policies.inventory.costingMethod === 'weighted_avg' ? 'avg' : policies.inventory.costingMethod})</div><PKR value={cost} className="text-lg font-semibold" /></div>}
              {!hidden('margin') && <div className="panel p-2"><div className="label">{t('f.margin')}</div><Num className={cx('text-lg font-semibold', marginTone(m, policies.pricing.marginFloorPct, policies.pricing.marginTargetPct) === 'danger' ? 'text-danger' : marginTone(m, policies.pricing.marginFloorPct, policies.pricing.marginTargetPct) === 'warning' ? 'text-warning' : 'text-success')}>{m.toFixed(1)} %</Num></div>}
            </div>

            <div>
              <div className="label mb-1">Stock by branch · {total} total · {p.reserved} reserved · {p.incoming} incoming{cover !== null && <> · <b>{cover} days</b> cover</>}</div>
              <div className="grid grid-cols-3 gap-2">
                {branches.map((b) => (
                  <div key={b.id} className="panel p-2 flex items-center justify-between">
                    <span className="text-xs text-muted">{b.name}</span>
                    <Num className={cx('text-lg font-semibold', (p.stock[b.id] ?? 0) <= 0 && 'text-danger')}>{p.stock[b.id] ?? 0}</Num>
                  </div>
                ))}
              </div>
            </div>

            {/* Dedicated Structured Product Details Section embedded in Overview */}
            <Section title="Structured Product Details & Specifications" collapsible defaultOpen className="gap-2">
              <ProductDetailsSection product={p} shortages={shortages} />
            </Section>

            <Dl rows={[[t('f.category'), `${p.lineItem} › ${p.category}${p.subCategory ? ' › ' + p.subCategory : ''}`], [t('f.brand'), p.brand], [t('f.madeIn'), p.madeIn], [t('f.supplier'), <button key="s" type="button" className="text-primary hover:underline" onClick={() => openDrawer('supplier', { id: p.supplier })}>{p.supplier}</button>], [t('f.unit'), `${p.unit}${p.packSize > 1 ? ` · pack of ${p.packSize}` : ''} · min order ${p.minOrderQty}`], ['Reorder level', String(p.reorderLevel)], [t('f.model'), p.fitment.join(', ')], ['OEM refs', p.oemRefs.join(', ')], ['Tax', `${p.taxTreatment}${p.hsCode ? ' · HS ' + p.hsCode : ''}`], ['Competitor', p.competitorPrice ? fmtPKR(p.competitorPrice) : '—'], ['Stock source', p.stockSource], ...policies.customFields.filter((f) => f.entity === 'product').map((f) => [f.label, String(p.custom?.[f.id] ?? '—')] as [string, string])]} />

            {p.alternates.length > 0 && (
              <Section title="Alternates" collapsible className="gap-1">
                <div className="flex gap-1 flex-wrap">
                  {p.alternates.map((a) => (
                    <button key={a} type="button" onClick={() => openDrawer('item360', { sku: a })} className="chip bg-info/10 text-info hover:bg-info/20 num">
                      {a}
                    </button>
                  ))}
                </div>
              </Section>
            )}

            <Section title="Codes & sharing" collapsible className="gap-1">
              <QrBarcodeActionBar code={p.sku} barcode={p.barcodes[0] ?? p.sku} title={p.name} shareText={`${p.name}\n${p.sku} · ${fmtPKR(p.retail)}\n${policies.company.name}`} compact />
            </Section>
          </div>
        )}

        {active === 'details' && (
          <div className="py-1">
            <ProductDetailsSection product={p} shortages={shortages} />
          </div>
        )}

        {active === 'alternatives' && <AlternativesPanel product={p} />}
        {active === 'replenish' && <ReplenishCard product={p} />}
        {active === 'ledger' && (
          <div className="text-xs">
            {moves.length === 0 && <div className="text-muted p-4 text-center">No movements yet</div>}
            {moves.map((mv) => (
              <div key={mv.id} className="flex items-center gap-2 py-1 border-b border-line/50">
                <Badge tone={mv.qty < 0 ? 'danger' : 'success'} className="!text-2xs w-20 justify-center">
                  {mv.type.replace('_', ' ')}
                </Badge>
                <span className="flex-1 truncate">{mv.reason ?? ''}{mv.ref ? <Num className="text-muted"> · {mv.ref}</Num> : null}</span>
                <span className="text-muted">{mv.branchId}</span>
                <Num className={cx('font-semibold w-10 text-end', mv.qty < 0 ? 'text-danger' : 'text-success')}>{mv.qty > 0 ? '+' : ''}{mv.qty}</Num>
                <Num className="text-muted w-8 text-end">{mv.after ?? ''}</Num>
                <Num className="text-muted w-28 text-end">{fmtDateTime(mv.ts)}</Num>
              </div>
            ))}
          </div>
        )}

        {active === 'prices' && (
          <div className="flex flex-col gap-2 text-xs">
            {PRICE_CHANNELS.filter((k) => policies.pricing.channels[k]?.enabled).map((k) => {
              const r = policies.pricing.channels[k]!
              const price = ov[k] ?? channelListPrice(p, k, policies.pricing.channels, policies.pricing.roundTo)
              const n = channelNet(price, cost, r, policies.taxProfile)
              const tone = marginTone(n.netMarginPct, policies.pricing.marginFloorPct, policies.pricing.marginTargetPct)
              return (
                <div key={k} className="panel p-2 grid grid-cols-[1fr_110px_auto] gap-2 items-center">
                  <span>
                    <span className="font-medium">{r.label.replace(' Price', '')}</span>
                    <span className="block text-muted">
                      {r.commissionPct}% comm · {r.paymentFeePct}% fee{r.fixedFee ? ` · Rs ${r.fixedFee}` : ''}{r.shippingDeduction ? ` · ship Rs ${r.shippingDeduction}` : ''} · {p.priceOverrides?.[k] !== undefined ? 'override' : `retail ${r.markupPct >= 0 ? '+' : ''}${r.markupPct}%`}
                    </span>
                  </span>
                  <NumberInput value={price} onChange={(v) => setOv({ ...ov, [k]: v })} className="!min-h-[28px]" disabled={hidden('cost') && false} />
                  <span className={cx('num text-end w-28', tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-success')}>
                    {hidden('margin') ? '•••' : <>net {n.netMarginPct.toFixed(1)} %<br />{fmtPKR(Math.round(n.net))}</>}
                  </span>
                </div>
              )
            })}
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setOv({})} className="btn btn-ghost btn-sm" disabled={!Object.keys(ov).length}>Reset</button>
              <ActionButton
                size="sm"
                disabled={!Object.keys(ov).length || !erp.can('pricing.edit')}
                disabledReason="Change a price first"
                onClick={async () => {
                  await erp.commands.stock.saveProduct({ ...p, priceOverrides: { ...(p.priceOverrides ?? {}), ...ov } })
                  setOv({})
                }}
              >
                Save overrides
              </ActionButton>
            </div>
          </div>
        )}

        {active === 'sales' && (
          <div className="text-sm flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="panel p-2"><div className="label">Sold · 30d</div><Num className="text-lg font-semibold">{sold.qty}</Num></div>
              <div className="panel p-2"><div className="label">Revenue</div><PKR value={sold.rev} className="text-lg font-semibold" /></div>
              <div className="panel p-2"><div className="label">Velocity</div><Num className="text-lg font-semibold">{(sold.qty / 30).toFixed(2)}/day</Num></div>
            </div>
            <Section title="Top buyers" collapsible className="gap-1">
              {sold.custs.length === 0 && <span className="text-xs text-muted">No sales in the last 30 days</span>}
              {sold.custs.map(([c, q]) => (
                <div key={c} className="flex justify-between text-xs py-0.5 border-b border-line/50">
                  <span>{c}</span>
                  <Num>{q} pcs</Num>
                </div>
              ))}
            </Section>
          </div>
        )}
      </QuickViewDrawer>
      <ProductForm open={edit} sku={p.sku} onClose={() => setEdit(false)} onSaved={() => undefined} />
      {stock && <AdjustTransferModal kind={stock} skus={[p.sku]} onClose={() => setStock(null)} onDone={() => undefined} />}
      <LabelPrintModal open={labels} skus={[p.sku]} onClose={() => setLabels(false)} />
    </>
  )
}
