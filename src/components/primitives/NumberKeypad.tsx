import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Delete } from 'lucide-react'
import { cx } from '@/lib/format'
import { sfx } from '@/lib/sound'

export interface NumberKeypadProps {
  open: boolean; value: number | ''; onCommit: (n: number) => void; onClose: () => void
  label?: ReactNode; min?: number; max?: number; allowDecimal?: boolean
}
const KEYS = ['7', '8', '9', '⌫', '4', '5', '6', 'C', '1', '2', '3', '±', '0', '00', '.', 'OK'] as const

/**
 * Touch keypad for quantities, prices and amounts (policy `ux.numberInput.keypad`: touch · always · never).
 * Bottom sheet, 56 px keys, physical keys still work (digits · Backspace · Enter · Esc). Commits once with min/max clamping.
 */
export function NumberKeypad({ open, value, onCommit, onClose, label, min = -Infinity, max = Infinity, allowDecimal = true }: NumberKeypadProps) {
  const [buf, setBuf] = useState('')
  const [fresh, setFresh] = useState(true) // first key replaces the current value (click-to-select semantics)
  const sheet = useRef<HTMLDivElement>(null)
  useEffect(() => { if (open) { setBuf(value === '' ? '' : String(value)); setFresh(true); window.setTimeout(() => sheet.current?.focus(), 20) } }, [open, value])
  if (!open) return null
  const commit = () => { const n = Number(buf); onCommit(Math.min(max, Math.max(min, Number.isFinite(n) ? n : 0))); onClose() }
  const press = (k: string) => {
    sfx.keypad()
    if (k === 'OK') { commit(); return }
    if (k === 'C') { setBuf(''); setFresh(false); return }
    if (k === '⌫') { setBuf((b) => (fresh ? '' : b.slice(0, -1))); setFresh(false); return }
    if (k === '±') { if (min >= 0) return; setBuf((b) => (b.startsWith('-') ? b.slice(1) : b ? '-' + b : b)); setFresh(false); return }
    setBuf((b) => {
      const base = fresh ? '' : b
      if (k === '.') return !allowDecimal || base.includes('.') ? base : (base || '0') + '.'
      if (k === '00') return base === '' || base === '0' ? '0' : base + '00'
      if (base === '0') return k
      return base + k
    })
    setFresh(false)
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key) }
    else if (e.key === '.' || e.key === ',') { e.preventDefault(); press('.') }
    else if (e.key === 'Backspace') { e.preventDefault(); press('⌫') }
    else if (e.key === 'Enter') { e.preventDefault(); commit() }
    else if (e.key === 'Escape') { e.preventDefault(); onClose() }
    else if (e.key === '-') { e.preventDefault(); press('±') }
  }
  return createPortal(
    <div className="fixed inset-x-0 top-0 h-dvh z-[90] flex items-end sm:items-center sm:justify-center" role="dialog" aria-modal="true" aria-label={typeof label === 'string' ? label : 'Number keypad'} data-testid="number-keypad">
      <div className="absolute inset-0 bg-black/40" onMouseDown={onClose} />
      <div ref={sheet} tabIndex={-1} onKeyDown={onKey} className="relative w-full sm:w-[320px] bg-surface border-t sm:border border-line rounded-t-hbc-lg sm:rounded-hbc-lg shadow-hbc-lg pb-[env(safe-area-inset-bottom)] outline-none flyout-in">
        <div className="flex items-center gap-3 px-4 pt-3 pb-2 border-b border-line">
          <span className="text-xs text-muted flex-1 min-w-0 line-clamp-2">{label ?? 'Enter a number'}</span>
          <span className="num text-2xl font-semibold tabular-nums" data-testid="keypad-value" aria-live="polite">{buf || '0'}</span>
        </div>
        <div className="grid grid-cols-4 gap-2 p-3">
          {KEYS.map((k) => (
            <button key={k} type="button" data-testid={`keypad-${k === '⌫' ? 'back' : k === '±' ? 'sign' : k}`} onClick={() => press(k)} disabled={(k === '.' && !allowDecimal) || (k === '±' && min >= 0)}
              className={cx('btn h-14 text-lg num', k === 'OK' ? 'btn-primary' : k === 'C' || k === '⌫' ? 'btn-ghost border border-line' : 'btn-outline', 'disabled:opacity-30')} aria-label={k === '⌫' ? 'Backspace' : k === 'C' ? 'Clear' : k === '±' ? 'Change sign' : k === 'OK' ? 'Done' : k}>
              {k === '⌫' ? <Delete size={18} /> : k}
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  )
}
