import type { ReactNode } from 'react'
import { AlertOctagon, AlertTriangle, Bell, CheckCircle2, Info, RefreshCw, Sparkles, Star } from 'lucide-react'
import { cx, fmtRelative } from '@/lib/format'
import { usePoliciesOptional } from '@/services/policiesContext'

/** Semantic statuses with one colour each (policy `ux.statusColors` → `--hbc-status-*`). */
export type StatusKey = 'critical' | 'warning' | 'success' | 'info' | 'new' | 'changed' | 'notice' | 'important'
export const STATUS_META: Record<StatusKey, { label: string; hint: string; icon: ReactNode; fallback: string }> = {
  critical: { label: 'Critical / alert', hint: 'Blocking problems: out of stock, over limit, failed sync, variance beyond tolerance', icon: <AlertOctagon size={12} />, fallback: 'danger' },
  warning: { label: 'Warning', hint: 'Needs attention soon: low stock, near limit, pending approval', icon: <AlertTriangle size={12} />, fallback: 'warning' },
  success: { label: 'Success / done', hint: 'Completed, synced, paid, in stock', icon: <CheckCircle2 size={12} />, fallback: 'success' },
  info: { label: 'Information', hint: 'Neutral facts and hints', icon: <Info size={12} />, fallback: 'info' },
  new: { label: 'New record', hint: 'Created recently (window is a policy)', icon: <Sparkles size={12} />, fallback: 'primary' },
  changed: { label: 'Changed / activity', hint: 'Edited or moved recently; detected activity', icon: <RefreshCw size={12} />, fallback: 'accent' },
  notice: { label: 'Notice', hint: 'Low-priority notes and system messages', icon: <Bell size={12} />, fallback: 'muted' },
  important: { label: 'Important', hint: 'Pinned, priority, VIP', icon: <Star size={12} />, fallback: 'warning' },
}
export const STATUS_KEYS = Object.keys(STATUS_META) as StatusKey[]

/** Badge coloured by the semantic status (never by a per-screen choice). */
export function StatusBadge({ status, children, icon = true, className, title, size = 'sm' }: { status: StatusKey; children?: ReactNode; icon?: boolean; className?: string; title?: string; size?: 'sm' | 'xs' }) {
  return <span className={cx('chip st-bg', `st-${status}`, size === 'xs' && '!text-2xs !px-1.5', className)} title={title ?? STATUS_META[status].hint} data-status={status}>{icon && STATUS_META[status].icon}{children ?? STATUS_META[status].label}</span>
}

/** Recency windows from policy: "new" when created within `newRecordMinutes`, "changed" when updated within `changedMinutes`. */
export function useRecency() {
  const pol = usePoliciesOptional()
  const newMin = pol?.policies.ux?.newRecordMinutes ?? 60
  const chMin = pol?.policies.ux?.changedMinutes ?? 15
  const now = Date.now()
  return {
    of(createdAt?: number | null, updatedAt?: number | null): StatusKey | null {
      if (createdAt && now - createdAt < newMin * 60000) return 'new'
      if (updatedAt && now - updatedAt < chMin * 60000 && (!createdAt || updatedAt - createdAt > 1000)) return 'changed'
      return null
    },
    rowClass(createdAt?: number | null, updatedAt?: number | null): string | undefined { const s = this.of(createdAt, updatedAt); return s ? `row-mark row-mark-${s}` : undefined },
  }
}
/** Small dot / chip shown beside a title when the record is new or recently changed. */
export function RecencyMark({ createdAt, updatedAt, className, label = true }: { createdAt?: number | null; updatedAt?: number | null; className?: string; label?: boolean }) {
  const r = useRecency()
  const s = r.of(createdAt, updatedAt)
  if (!s) return null
  const ts = s === 'new' ? createdAt! : updatedAt!
  return <span className={cx('inline-flex items-center gap-1 st-text', `st-${s}`, className)} title={`${STATUS_META[s].label} · ${fmtRelative(ts)}`} data-recency={s}><span className="w-1.5 h-1.5 rounded-full bg-current" />{label && <span className="text-2xs font-medium uppercase tracking-wide">{s}</span>}</span>
}
