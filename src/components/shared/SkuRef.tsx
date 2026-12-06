import type { ReactNode } from 'react'
import { cx, fmtPKR, fmtRelative } from '@/lib/format'
import { Num } from '@/i18n'
import { useBranchesLive, useMovements, useProductLive } from '@/services/live'
import { useWorkspaceOptional } from '@/shell/WorkspaceContext'
import { Tooltip } from '@/components/primitives/Tooltip'

/** Hovercard body for a SKU (RAW-07 "Quick View"): stock by branch, prices, rack, last movement. Renders only while hovered. */
function SkuPeek({ sku }: { sku: string }) {
  const p = useProductLive(sku)
  const branches = useBranchesLive()
  const moves = useMovements(sku, 1)
  if (!p) return <span className="text-muted">Loading…</span>
  const total = Object.values(p.stock).reduce((a, b) => a + b, 0)
  return (
    <div className="flex flex-col gap-1.5 min-w-[240px]" data-testid="sku-peek">
      <div><Num className="font-semibold">{p.sku}</Num><div className="text-ink leading-snug">{p.name}</div><div className="text-muted text-xs">{[p.brand, p.category, p.rack ? `rack ${p.rack}` : ''].filter(Boolean).join(' · ')}</div></div>
      <div className="grid grid-cols-3 gap-1 text-xs">{branches.map((b) => <div key={b.id} className="panel px-1.5 py-1 text-center"><div className="text-muted">{b.short || b.id}</div><Num className={cx('font-semibold', (p.stock[b.id] ?? 0) <= 0 && 'text-danger')}>{p.stock[b.id] ?? 0}</Num></div>)}</div>
      <div className="flex items-center justify-between text-xs"><span className="text-muted">Available</span><Num className={cx('font-semibold', total <= 0 && 'text-danger')}>{total}</Num><span className="text-muted">Retail</span><Num className="font-semibold">{fmtPKR(p.retail)}</Num>{p.wholesale > 0 && <><span className="text-muted">Wholesale</span><Num>{fmtPKR(p.wholesale)}</Num></>}</div>
      {moves[0] && <div className="text-xs text-muted">Last movement: {moves[0].type} {moves[0].qty > 0 ? '+' : ''}{moves[0].qty} · {fmtRelative(moves[0].ts)}</div>}
      <div className="text-2xs text-muted/70">Click to open Item 360°</div>
    </div>
  )
}

/**
 * SKU reference · always "CODE · Title" (RAW-07 §5). Pass `name` when the row already carries it (tables, lines);
 * otherwise the title is resolved live from Dexie. Hover shows a quick-peek card (policy ux.quickPeek); click opens Item 360°.
 */
export function SkuRef({ sku, name, className, link = true, codeClassName, nameClassName, stack, right, size = 'md', peek = true }: { sku: string; name?: string | null; className?: string; link?: boolean; codeClassName?: string; nameClassName?: string; stack?: boolean; right?: ReactNode; size?: 'sm' | 'md'; peek?: boolean }) {
  const live = useProductLive(name ? null : sku)
  const title = name ?? live?.name ?? ''
  const ws = useWorkspaceOptional()
  const peekOn = peek && typeof document !== 'undefined' && document.documentElement.dataset.quickpeek !== 'off'
  const inner = (
    <span className={cx('min-w-0', stack ? 'flex flex-col leading-tight' : 'inline-flex items-baseline gap-1.5', size === 'sm' && 'text-xs')}>
      <Num className={cx('font-medium shrink-0', codeClassName)}>{sku}</Num>
      {title && <span className={cx('text-muted truncate', !stack && 'before:content-["·"] before:me-1.5', nameClassName)} title={peekOn ? undefined : title}>{title}</span>}
      {right}
    </span>
  )
  const el = !link || !ws
    ? <span className={cx('inline-flex min-w-0 max-w-full', className)} tabIndex={peekOn ? 0 : undefined}>{inner}</span>
    : <button type="button" onClick={(e) => { e.stopPropagation(); ws.openDrawer('item360', { sku }) }} className={cx('inline-flex min-w-0 max-w-full text-start hover:text-primary [&_.num]:hover:underline', className)} aria-label={`Open ${sku} ${title}`}>{inner}</button>
  return peekOn ? <Tooltip content={<SkuPeek sku={sku} />} delay={500} wide side="bottom">{el}</Tooltip> : el
}
