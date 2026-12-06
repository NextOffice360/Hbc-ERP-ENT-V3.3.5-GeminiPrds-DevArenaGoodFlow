import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, m } from 'motion/react'
import { AlertTriangle, Info, ShieldAlert, Trash2 } from 'lucide-react'
import { cx } from '@/lib/format'
import { presets } from '@/theme/motion'
import { useEscape, useOverlayStack } from './Popover'
import { Input } from './atoms'
import { sfx } from '@/lib/sound'

export interface ConfirmOptions {
  title: ReactNode
  message?: ReactNode
  /** Bullet list of what will happen (shown with a warning icon for destructive tones). */
  consequences?: string[]
  confirmLabel?: ReactNode
  cancelLabel?: ReactNode
  tone?: 'danger' | 'warning' | 'info' | 'primary'
  /** Require the user to type this exact text before Confirm enables (wipes, restores, voids). */
  requireText?: string
  /** Optional checkbox acknowledgement, e.g. "I have printed the Z report". */
  acknowledge?: string
  icon?: ReactNode
  /** Default focused button; destructive dialogs default to Cancel. */
  defaultFocus?: 'confirm' | 'cancel'
  testId?: string
}
interface Pending extends ConfirmOptions { id: number; resolve: (ok: boolean) => void }
type ConfirmFn = (opts: ConfirmOptions | string) => Promise<boolean>
const Ctx = createContext<ConfirmFn | null>(null)
const ICON = { danger: <Trash2 size={18} />, warning: <AlertTriangle size={18} />, info: <Info size={18} />, primary: <ShieldAlert size={18} /> }

/** `const confirm = useConfirm(); if (await confirm({ title, message, tone: 'danger' })) …` — replaces window.confirm everywhere. */
export function useConfirm(): ConfirmFn {
  const c = useContext(Ctx)
  if (!c) throw new Error('useConfirm must be used inside <ConfirmProvider>')
  return c
}
export function useConfirmOptional(): ConfirmFn { return useContext(Ctx) ?? (async () => true) }

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<Pending[]>([])
  const seq = useRef(0)
  const confirm = useCallback<ConfirmFn>((opts) => new Promise<boolean>((resolve) => { const o = typeof opts === 'string' ? { title: opts } : opts; setQueue((q) => [...q, { ...o, id: ++seq.current, resolve }]) }), [])
  const current = queue[0]
  const settle = useCallback((ok: boolean) => { setQueue((q) => { const [head, ...rest] = q; head?.resolve(ok); return rest }) }, [])
  const value = useMemo(() => confirm, [confirm])
  return <Ctx.Provider value={value}>{children}{current && <ConfirmDialogView key={current.id} opts={current} onSettle={settle} />}</Ctx.Provider>
}

function ConfirmDialogView({ opts, onSettle }: { opts: Pending; onSettle: (ok: boolean) => void }) {
  const id = useId()
  const tone = opts.tone ?? 'primary'
  const destructive = tone === 'danger'
  const [typed, setTyped] = useState('')
  const [ack, setAck] = useState(false)
  const [open, setOpen] = useState(true)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const isTop = useOverlayStack(id, open)
  const close = (ok: boolean) => { if (ok && destructive) sfx.tap(); setOpen(false); window.setTimeout(() => onSettle(ok), 120) }
  useEscape(() => close(false), open, isTop)
  const canConfirm = (!opts.requireText || typed.trim() === opts.requireText) && (!opts.acknowledge || ack)
  useEffect(() => { const t = window.setTimeout(() => ((opts.defaultFocus ?? (destructive ? 'cancel' : 'confirm')) === 'confirm' ? confirmRef.current : cancelRef.current)?.focus(), 30); return () => window.clearTimeout(t) }, [destructive, opts.defaultFocus])
  useEffect(() => { const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = prev } }, [])
  const onKey = (e: React.KeyboardEvent) => { if (e.key === 'Enter' && canConfirm && !(e.target instanceof HTMLTextAreaElement)) { e.preventDefault(); close(true) } if (e.key === 'Tab') { const nodes = [cancelRef.current, confirmRef.current].filter(Boolean) as HTMLElement[]; const inputs = Array.from((e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('input')); const all = [...inputs, ...nodes]; const i = all.indexOf(document.activeElement as HTMLElement); if (e.shiftKey && i <= 0) { e.preventDefault(); all[all.length - 1]?.focus() } else if (!e.shiftKey && i === all.length - 1) { e.preventDefault(); all[0]?.focus() } } }
  const toneCls = { danger: 'bg-danger/12 text-danger', warning: 'bg-warning/15 text-warning', info: 'bg-info/12 text-info', primary: 'bg-primary/12 text-primary' }[tone]
  const btnCls = { danger: 'btn-danger', warning: 'btn-primary', info: 'btn-primary', primary: 'btn-primary' }[tone]
  return createPortal(
    <AnimatePresence>
      {open && (
        <m.div key={id} {...presets.fade} transition={{ duration: 0.1 }} className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center p-3" role="alertdialog" aria-modal="true" aria-labelledby={`${id}-t`} aria-describedby={`${id}-d`} onKeyDown={onKey} data-testid={opts.testId ?? 'confirm-dialog'}>
          <div className="absolute inset-0 bg-black/45" onMouseDown={() => close(false)} />
          <m.div {...presets.pop} transition={{ duration: 0.16 }} className="relative w-full max-w-[460px] flyout rounded-hbc-lg overflow-hidden">
            <div className="flex gap-3 p-4">
              <span className={cx('w-9 h-9 rounded-full grid place-items-center shrink-0', toneCls)}>{opts.icon ?? ICON[tone]}</span>
              <div className="min-w-0 flex-1 flex flex-col gap-2">
                <div id={`${id}-t`} className="font-semibold text-base leading-snug">{opts.title}</div>
                {opts.message && <div id={`${id}-d`} className="text-sm text-muted leading-relaxed">{opts.message}</div>}
                {opts.consequences && opts.consequences.length > 0 && <ul className="text-xs flex flex-col gap-1 mt-0.5">{opts.consequences.map((c) => <li key={c} className="flex items-start gap-1.5"><AlertTriangle size={12} className={cx('mt-0.5 shrink-0', destructive ? 'text-danger' : 'text-warning')} /><span>{c}</span></li>)}</ul>}
                {opts.requireText && <label className="flex flex-col gap-1 text-xs mt-1"><span className="text-muted">Type <code className="num font-semibold text-ink">{opts.requireText}</code> to confirm</span><Input value={typed} onChange={(e) => setTyped(e.target.value)} className="num" autoComplete="off" spellCheck={false} data-testid="confirm-type" /></label>}
                {opts.acknowledge && <label className="flex items-center gap-2 text-xs mt-1 cursor-pointer"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="w-4 h-4" style={{ accentColor: 'rgb(var(--hbc-primary))' }} /><span>{opts.acknowledge}</span></label>}
              </div>
            </div>
            <div className="px-4 py-3 bg-surface-2/60 border-t border-line flex items-center justify-end gap-2">
              <button ref={cancelRef} type="button" onClick={() => close(false)} className="btn btn-outline" data-testid="confirm-cancel">{opts.cancelLabel ?? 'Cancel'}</button>
              <button ref={confirmRef} type="button" disabled={!canConfirm} onClick={() => close(true)} className={cx('btn', btnCls)} data-testid="confirm-ok">{opts.confirmLabel ?? (destructive ? 'Delete' : 'Confirm')}</button>
            </div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
