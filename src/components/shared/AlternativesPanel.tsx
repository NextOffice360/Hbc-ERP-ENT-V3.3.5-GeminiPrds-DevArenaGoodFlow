import { useMemo, useState } from 'react'
import { LayoutGrid, Rows3, ShoppingCart, Sparkles } from 'lucide-react'
import { cx, fmtPKR } from '@/lib/format'
import { Num } from '@/i18n'
import { useErpOptional } from '@/services/ErpContext'
import { useProductsLive } from '@/services/live'
import { suggestAlternatives, type AltSuggestion } from '@/services/engines/alternatives'
import type { Product } from '@/services/schemas'
import { primaryImage } from '@/lib/productImage'
import { ZoomableImage } from '@/components/primitives/ImageLightbox'
import { Badge } from '@/components/primitives/atoms'
import { useWorkspaceOptional } from '@/shell/WorkspaceContext'
import { SkuRef } from './SkuRef'

/**
 * Alternatives / substitutes (RAW-10 §4) · declared alternates first, then explainable suggestions (same category, fitment, OEM ref,
 * brand, price band, stock). Grid or list view, one-click add-to-cart / open, inline reasons.
 */
export function AlternativesPanel({ product, onAdd, compact, limit = 8, defaultView, emptyHint }: { product: Product; onAdd?: (p: Product) => void; compact?: boolean; limit?: number; defaultView?: 'grid' | 'list'; emptyHint?: string }) {
  const erp = useErpOptional()
  const ws = useWorkspaceOptional()
  const all = useProductsLive()
  const [view, setView] = useState<'grid' | 'list'>(defaultView ?? (compact ? 'list' : 'grid'))
  const branchId = erp?.session.branchId
  const list = useMemo<AltSuggestion[]>(() => suggestAlternatives(product, all, { branchId, limit, includeOutOfStock: true }), [product, all, branchId, limit])
  const add = (p: Product) => { if (onAdd) onAdd(p); else window.dispatchEvent(new CustomEvent('hbc:scan-add', { detail: [{ item: { id: p.sku }, qty: 1 }] })) }
  if (!list.length) return <div className="text-xs text-muted" data-testid="alternatives-empty">{emptyHint ?? 'No alternatives yet — add declared alternates on the product, or tag more items with the same category / fitment.'}</div>
  return (
    <div className="flex flex-col gap-2" data-testid="alternatives">
      <div className="flex items-center gap-2 text-xs text-muted"><Sparkles size={12} className="text-accent" /><span><Num>{list.length}</Num> option{list.length === 1 ? '' : 's'} · {list.filter((a) => a.declared).length} declared · {list.filter((a) => a.inStock > 0).length} in stock</span><span className="flex-1" /><div className="inline-flex rounded-hbc-sm border border-line bg-surface-2 p-0.5" role="radiogroup" aria-label="Alternatives layout"><button type="button" role="radio" aria-checked={view === 'list'} onClick={() => setView('list')} className={cx('px-1.5 py-0.5 rounded', view === 'list' ? 'bg-surface text-ink shadow-hbc' : 'text-muted')} aria-label="List"><Rows3 size={12} /></button><button type="button" role="radio" aria-checked={view === 'grid'} onClick={() => setView('grid')} className={cx('px-1.5 py-0.5 rounded', view === 'grid' ? 'bg-surface text-ink shadow-hbc' : 'text-muted')} aria-label="Grid"><LayoutGrid size={12} /></button></div></div>
      <div className={cx(view === 'grid' ? 'grid gap-2 grid-cols-2 sm:grid-cols-3' : 'flex flex-col gap-1')}>
        {list.map((a) => { const p = a.product; return (
          <div key={p.sku} className={cx('card hr-parent', view === 'grid' ? 'p-2 flex flex-col gap-1.5' : 'p-2 flex items-center gap-2')} data-testid="alternative" data-declared={a.declared || undefined}>
            <ZoomableImage src={primaryImage(p)} images={p.images} size={view === 'grid' ? 56 : 40} title={p.name} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0"><SkuRef sku={p.sku} name={p.name} stack size="sm" className="min-w-0" />{a.declared && <Badge tone="info" className="!text-2xs shrink-0">declared</Badge>}</div>
              <div className="flex items-center gap-2 mt-0.5 text-xs"><Num className="font-semibold">{fmtPKR(p.retail)}</Num><span className={cx('num', a.inStock <= 0 ? 'text-danger' : 'text-success')}>{a.inStock <= 0 ? 'out of stock' : `${a.inStock} in stock`}</span></div>
              <div className="text-2xs text-muted truncate" title={a.reasons.join(' · ')}>{a.reasons.slice(0, 3).join(' · ')}</div>
            </div>
            <div className={cx('flex gap-1', view === 'grid' ? 'justify-end' : '')}><button type="button" onClick={() => ws?.openDrawer('item360', { sku: p.sku })} className="btn btn-ghost btn-sm">Open</button><button type="button" disabled={a.inStock <= 0 && !onAdd} onClick={() => add(p)} className="btn btn-primary btn-sm" data-testid="alternative-add"><ShoppingCart size={13} /> Add</button></div>
          </div>) })}
      </div>
    </div>
  )
}
