import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Clock, Info, X } from 'lucide-react'
import { cx } from '@/lib/format'
import { useErpOptional } from '@/services/ErpContext'
import { useConfirmOptional, type ConfirmOptions } from './ConfirmDialog'
import { sfx } from '@/lib/sound'

type Variant = 'primary' | 'outline' | 'ghost' | 'danger' | 'success'
type State = 'idle' | 'confirm' | 'running' | 'success' | 'queued' | 'error'
const VCLASS: Record<Variant, string> = { primary: 'btn-primary', outline: 'btn-outline', ghost: 'btn-ghost', danger: 'btn-danger', success: 'btn-success' }

export interface ActionButtonProps {
  onClick: () => Promise<unknown> | unknown
  children: ReactNode
  variant?: Variant; size?: 'sm' | 'md' | 'lg'; disabled?: boolean; disabledReason?: string; icon?: ReactNode; className?: string; title?: string; type?: 'button' | 'submit'; block?: boolean
  successLabel?: ReactNode; progressLabel?: ReactNode; queuedLabel?: ReactNode; confirm?: string; hotkey?: string
  /** Full confirmation dialog (destructive / important actions) shown before `onClick` runs. */
  confirmDialog?: ConfirmOptions | (() => ConfirmOptions)
  /** Reports the outcome so forms can keep data on error. */
  onResult?: (r: { ok: boolean; queued: boolean; error?: unknown }) => void
  'data-testid'?: string; id?: string; autoFocus?: boolean
}

/**
 * Stateful action button: inline spinner + % fill + live label while running, double-click lock,
 * 1.5 s ✓ success, "Queued Offline" when the device is offline, error state that preserves form data,
 * optional inline confirm step and an explainable disabled tooltip.
 */
export function ActionButton({ onClick, children, variant = 'primary', size = 'md', disabled, disabledReason, icon, className, title, type = 'button', block, successLabel = 'Done', progressLabel = 'Working…', queuedLabel = 'Queued Offline', confirm, confirmDialog, hotkey, onResult, id, autoFocus, ...rest }: ActionButtonProps) {
  const ask = useConfirmOptional()
  const [state, setState] = useState<State>('idle')
  const [pct, setPct] = useState(0)
  const [err, setErr] = useState('')
  const erp = useErpOptional()
  const online = erp?.online ?? true
  const timer = useRef<number | null>(null)
  const mounted = useRef(true)
  useEffect(() => () => { mounted.current = false; if (timer.current) window.clearInterval(timer.current) }, [])

  const run = async () => {
    if (state === 'running' || disabled) return
    if (confirmDialog) { const ok = await ask(typeof confirmDialog === 'function' ? confirmDialog() : confirmDialog); if (!ok || !mounted.current) return }
    else if (confirm && state !== 'confirm') { setState('confirm'); window.setTimeout(() => mounted.current && setState((s) => (s === 'confirm' ? 'idle' : s)), 3000); return }
    setState('running'); setPct(8); setErr('')
    const start = Date.now()
    timer.current = window.setInterval(() => setPct((p) => Math.min(88, p + Math.max(1, (90 - p) / 8))), 120)
    try {
      await onClick()
      await new Promise((r) => setTimeout(r, Math.max(0, 350 - (Date.now() - start))))
      if (!mounted.current) return
      setPct(100); setState(online ? 'success' : 'queued'); onResult?.({ ok: true, queued: !online }); sfx.success()
      window.setTimeout(() => mounted.current && setState('idle'), online ? 1500 : 2200)
    } catch (e) {
      if (!mounted.current) return
      setErr(e instanceof Error ? e.message : String(e)); setState('error'); onResult?.({ ok: false, queued: false, error: e }); sfx.error()
      window.setTimeout(() => mounted.current && setState('idle'), 3200)
    } finally {
      if (timer.current) { window.clearInterval(timer.current); timer.current = null }
      window.setTimeout(() => mounted.current && setPct(0), 1600)
    }
  }
  const isDisabled = !!disabled && state === 'idle'
  const sizeCls = size === 'sm' ? 'btn-sm' : size === 'lg' ? 'min-h-[48px] px-5 text-base' : ''
  return (
    <span className={cx('relative inline-flex', block && 'w-full')} title={isDisabled && disabledReason ? disabledReason : title}>
      <button type={type} id={id} autoFocus={autoFocus} data-testid={rest['data-testid']} data-state={state} onClick={run} disabled={isDisabled || state === 'running'} aria-busy={state === 'running'} aria-live="polite"
        className={cx('btn relative overflow-hidden', VCLASS[state === 'error' ? 'danger' : state === 'success' ? 'success' : variant], sizeCls, block && 'w-full', state === 'confirm' && 'ring-2 ring-warning', className)}>
        {state === 'running' && <span className="absolute inset-y-0 start-0 bg-white/20 transition-all duration-150" style={{ width: `${pct}%` }} />}
        <span className="relative inline-flex items-center gap-1.5">
          {state === 'running' && <span className="inline-block w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent spin" />}
          {state === 'success' && <Check size={15} />}{state === 'queued' && <Clock size={15} />}{state === 'error' && <X size={15} />}{state === 'idle' && icon}
          {state === 'confirm' ? `Confirm: ${confirm}` : state === 'running' ? <>{progressLabel} <span className="num text-xs opacity-80">{Math.round(pct)}%</span></> : state === 'success' ? successLabel : state === 'queued' ? queuedLabel : state === 'error' ? (err || 'Failed — data kept') : children}
          {hotkey && state === 'idle' && <kbd className="kbd ms-1 opacity-70">{hotkey}</kbd>}
        </span>
      </button>
      {isDisabled && disabledReason && <Info size={12} className="absolute -top-1 -end-1 text-muted bg-surface rounded-full" />}
    </span>
  )
}
