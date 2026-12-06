import type { ReactNode } from 'react'
import { AnimatePresence, m } from 'motion/react'
import { X } from 'lucide-react'
import { cx } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { presets, useMotionPolicy } from '@/theme/motion'

/** Appears when rows are selected: count · Select all matching · actions · Clear. */
export function BulkBar({ count, total, onSelectAll, onClear, children, className, totals }: { count: number; total: number; onSelectAll?: () => void; onClear: () => void; children?: ReactNode; className?: string; totals?: { label: string; value: ReactNode }[] }) {
  const t = useT()
  const { edge } = useMotionPolicy()
  return (
    <AnimatePresence>
      {count > 0 && (
        <m.div key="bulk" {...presets.bar} className={cx('card p-2 flex items-center gap-2 flex-wrap', edge('selection'), className)} role="toolbar" aria-label="Bulk actions">
          <span className="chip bg-primary/15 text-primary"><Num>{count}</Num> {t('m.selected')}</span>
          {onSelectAll && count < total && <button type="button" onClick={onSelectAll} className="text-xs text-primary hover:underline">Select all <Num>{total.toLocaleString()}</Num> matching</button>}
          {totals?.map((x) => <span key={x.label} className="chip bg-surface-2 text-ink" data-testid="bulk-total"><span className="text-muted">Σ {x.label}</span>{x.value}</span>)}
          {children}
          <span className="flex-1" />
          <button type="button" onClick={onClear} className="btn btn-ghost btn-sm text-muted"><X size={13} /> Clear <kbd className="kbd">Esc</kbd></button>
        </m.div>
      )}
    </AnimatePresence>
  )
}
