import { useCallback, useState, type ReactNode } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { CheckCircle2, ChevronDown } from 'lucide-react'
import { cx } from '@/lib/format'
import { useT } from '@/i18n'
import { usePref } from '@/services/ErpContext'
import type { Density } from '@/services/schemas'
import { useMotionPolicy } from '@/theme/motion'
import type { MotionEvent } from '@/theme/tokens'
import { Segmented } from './atoms'
import { BlockContextMenu, type BlockMenuHandlers, type CollapseDefault } from './BlockContextMenu'
import { HoverActionTrigger, HoverZone } from './HoverActionTrigger'

export interface BlockPrefs { collapseDefault: CollapseDefault; collapsed: boolean; hidden: boolean; density: Density; pinned: boolean }
const DEFAULT_PREFS: BlockPrefs = { collapseDefault: 'remember', collapsed: false, hidden: false, density: 'standard', pinned: false }

/** Compact / Standard / Expand Context control. */
export function ViewDensityControl({ value, onChange, size = 'sm', className }: { value: Density; onChange: (d: Density) => void; size?: 'sm' | 'md'; className?: string }) {
  const t = useT()
  return <Segmented size={size} className={className} value={value} onChange={onChange} options={[{ value: 'compact', label: t('a.compact') }, { value: 'standard', label: t('a.standard') }, { value: 'context', label: t('a.context') }]} />
}

export interface BlockFrameProps {
  id: string; title: ReactNode; icon?: ReactNode; count?: number; subtitle?: ReactNode; children: ReactNode | ((ctx: { density: Density }) => ReactNode)
  actions?: ReactNode; className?: string; bodyClassName?: string; noPad?: boolean; collapsible?: boolean; defaultCollapsed?: boolean
  densityControl?: boolean; live?: MotionEvent | false; tone?: 'live' | 'warn' | 'success'; menu?: BlockMenuHandlers; onHiddenChange?: (hidden: boolean) => void
  /** Nothing to show → collapse to a one-line “All clear” (policy ux.collapseEmptyBlocks). */
  empty?: boolean; emptyLabel?: ReactNode
}

/**
 * Every screen block: hover-reveal ⋮ menu, collapse chevron with Always Expanded / Always Collapsed / Remember defaults,
 * optional Compact / Standard / Expand Context density, activity-aware edge, prefs persisted per block id.
 */
export function BlockFrame({ id, title, icon, count, subtitle, children, actions, className, bodyClassName, noPad, collapsible = true, defaultCollapsed = false, densityControl, live = false, tone = 'live', menu, onHiddenChange, empty, emptyLabel }: BlockFrameProps) {
  const [forceOpen, setForceOpen] = useState(false)
  const allClear = !!empty && !forceOpen && (typeof document === 'undefined' || document.documentElement.dataset.collapseEmpty !== 'off')
  const [prefs, setPrefs] = usePref<BlockPrefs>(`block:${id}`, { ...DEFAULT_PREFS, collapsed: defaultCollapsed })
  const { edge, durations } = useMotionPolicy()
  const collapsed = prefs.collapseDefault === 'collapsed' ? true : prefs.collapseDefault === 'expanded' ? false : prefs.collapsed
  const toggle = useCallback(() => { if (!collapsible || prefs.collapseDefault !== 'remember') return; setPrefs((p) => ({ ...p, collapsed: !p.collapsed })) }, [collapsible, prefs.collapseDefault, setPrefs])
  if (prefs.hidden) return null
  if (allClear) return (
    <HoverZone as="section" id={`block-${id}`} className={cx('card flex items-center gap-2 px-3 py-2 min-w-0 text-sm', className)} data-empty="true">
      {icon && <span className="text-muted shrink-0">{icon}</span>}<span className="font-medium truncate">{title}</span>
      <span className="inline-flex items-center gap-1 text-xs text-success"><CheckCircle2 size={13} /> {emptyLabel ?? 'All clear'}</span>
      <span className="flex-1" />
      <button type="button" onClick={() => setForceOpen(true)} className="text-xs text-muted hover:text-ink">Show anyway</button>
    </HoverZone>
  )
  const handlers: BlockMenuHandlers = {
    ...menu,
    onHide: () => { setPrefs((p) => ({ ...p, hidden: true })); onHiddenChange?.(true); menu?.onHide?.() },
    onPin: menu?.onPin ?? (() => setPrefs((p) => ({ ...p, pinned: !p.pinned }))), pinned: menu?.pinned ?? prefs.pinned,
    collapseDefault: prefs.collapseDefault,
    onCollapseDefault: (d) => setPrefs((p) => ({ ...p, collapseDefault: d, collapsed: d === 'collapsed' ? true : d === 'expanded' ? false : p.collapsed })),
  }
  return (
    <HoverZone as="section" id={`block-${id}`} className={cx('card flex flex-col min-w-0', live && edge(live, true, tone), prefs.pinned && 'ring-1 ring-primary/30', className)}>
      <header className={cx('block-head flex items-center gap-2 px-3 py-2', !collapsed && 'border-b border-line')}>
        <button type="button" onClick={toggle} className="flex items-center gap-2 min-w-0 flex-1 text-start" aria-expanded={!collapsed}>
          {icon && <span className="text-muted shrink-0">{icon}</span>}
          <span className="font-semibold text-sm truncate">{title}</span>
          {count !== undefined && <span className="chip bg-surface-2 text-muted num">{count}</span>}
          {subtitle && <span className="text-xs text-muted truncate hidden sm:inline">{subtitle}</span>}
        </button>
        <div className="flex items-center gap-1 shrink-0">
          {densityControl && !collapsed && <ViewDensityControl value={prefs.density} onChange={(d) => setPrefs((p) => ({ ...p, density: d }))} />}
          {actions}
          <HoverActionTrigger><BlockContextMenu {...handlers} /></HoverActionTrigger>
          {collapsible && <button type="button" onClick={toggle} disabled={prefs.collapseDefault !== 'remember'} title={prefs.collapseDefault !== 'remember' ? `Locked: Always ${prefs.collapseDefault}` : collapsed ? 'Expand' : 'Collapse'} className="btn btn-ghost btn-icon-sm disabled:opacity-40"><ChevronDown size={16} className={cx('transition-transform', collapsed && '-rotate-90 rtl:rotate-90')} /></button>}
        </div>
      </header>
      <AnimatePresence initial={false}>
        {!collapsed && (
          <m.div key="body" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: durations.collapse }} className="overflow-hidden">
            <div className={cx('min-w-0', !noPad && 'p-3', bodyClassName)}>{typeof children === 'function' ? children({ density: prefs.density }) : children}</div>
          </m.div>
        )}
      </AnimatePresence>
    </HoverZone>
  )
}
