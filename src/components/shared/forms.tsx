import { AlertCircle, AlertTriangle } from 'lucide-react'
import { cx } from '@/lib/format'
import { useErpOptional } from '@/services/ErpContext'
import { useToastOptional } from '@/components/primitives'
import type { Permission } from '@/services/permissions'

export interface FieldIssue { field: string; message: string; level?: 'error' | 'warning' }

/** Summary of validation issues above a form; clicking an item focuses the field (`data-field` or `data-testid`). */
export function ValidationSummary({ issues, className, testId = 'validation-summary' }: { issues: FieldIssue[]; className?: string; testId?: string }) {
  if (!issues.length) return null
  const errors = issues.filter((i) => i.level !== 'warning'), warnings = issues.filter((i) => i.level === 'warning')
  const focus = (field: string) => { const el = document.querySelector<HTMLElement>(`[data-field="${field}"], [data-testid="${field}"]`); el?.focus(); el?.scrollIntoView({ block: 'center' }) }
  return (
    <div role="alert" aria-live="polite" data-testid={testId} className={cx('rounded-hbc border text-xs px-3 py-2 flex flex-col gap-1', errors.length ? 'border-danger/40 bg-danger/5' : 'border-warning/40 bg-warning/5', className)}>
      {errors.length > 0 && <div className="flex items-center gap-1.5 font-medium text-danger"><AlertCircle size={13} /> {errors.length === 1 ? '1 thing to fix before saving' : `${errors.length} things to fix before saving`}</div>}
      {warnings.length > 0 && errors.length === 0 && <div className="flex items-center gap-1.5 font-medium text-warning"><AlertTriangle size={13} /> Please check</div>}
      <ul className="flex flex-col gap-0.5">{issues.map((i) => <li key={i.field + i.message}><button type="button" onClick={() => focus(i.field)} className={cx('text-start hover:underline', i.level === 'warning' ? 'text-warning' : 'text-danger')}>{i.message}</button></li>)}</ul>
    </div>
  )
}

/** Why an action is unavailable, in plain words (menus, disabled buttons). */
export const needs = (permission: Permission | string) => `Needs permission “${permission}” — ask the Owner`

/** Wrap an action with a permission check that explains itself with a toast instead of failing silently. */
export function useGuardedAction() {
  const erp = useErpOptional()
  const toast = useToastOptional()
  return <A extends unknown[]>(permission: Permission, fn: (...a: A) => unknown, what = 'This action') => (...a: A) => {
    if (erp && !erp.can(permission)) { toast({ kind: 'warning', title: `${what} is not available for your role`, detail: needs(permission) }); return undefined }
    return fn(...a)
  }
}
