import { createElement, type ElementType, type HTMLAttributes, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cx } from '@/lib/format'

/** Parent zone whose `.hr` children reveal on hover / focus-within (always visible on the Touch-Flow shell). */
export function HoverZone<T extends ElementType = 'div'>({ as, className, children, ...rest }: { as?: T; className?: string; children: ReactNode } & Omit<HTMLAttributes<HTMLElement>, 'children'>) {
  return createElement(as ?? 'div', { className: cx('hr-parent', className), ...rest }, children)
}

/** Wraps a `⌄` / `⋮` trigger (or any quick-action icons) so it stays hidden until the row/card is hovered. */
export function HoverActionTrigger({ children, className, force, stop = true }: { children: ReactNode; className?: string; force?: boolean; stop?: boolean }) {
  return <span className={cx('hr inline-flex items-center gap-0.5', className)} data-force={force ? 'true' : undefined} onClick={stop ? (e) => e.stopPropagation() : undefined}>{children}</span>
}

/** The WhatsApp-style `⌄` chevron that opens a context menu on rows / bubbles / cards. */
export function RevealChevron({ onClick, label = 'Actions', className }: { onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; label?: string; className?: string }) {
  return <button type="button" aria-label={label} title={label} onClick={(e) => { e.stopPropagation(); onClick(e) }} className={cx('btn btn-ghost btn-icon-sm bg-surface/80 backdrop-blur border border-line shadow-hbc', className)}><ChevronDown size={14} /></button>
}
