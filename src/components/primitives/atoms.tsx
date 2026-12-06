import { forwardRef, useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { usePoliciesOptional } from '@/services/policiesContext'
import { HELP } from '@/i18n/help'
import { HelpCircle } from 'lucide-react'
import { cx, fmtCompact, fmtPKR } from '@/lib/format'
import { Num } from '@/i18n'
import { InfoHint } from './Tooltip'
import { PopSelect } from './PopSelect'
import { NumberKeypad } from './NumberKeypad'

export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'accent'
export const toneBg: Record<Tone, string> = { neutral: 'bg-surface-2 text-muted border border-line', success: 'bg-success/15 text-success', warning: 'bg-warning/15 text-warning', danger: 'bg-danger/15 text-danger', info: 'bg-info/15 text-info', primary: 'bg-primary/15 text-primary', accent: 'bg-accent/15 text-accent' }
export const toneDot: Record<Tone, string> = { neutral: 'bg-muted', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger', info: 'bg-info', primary: 'bg-primary', accent: 'bg-accent' }
export const toneText: Record<Tone, string> = { neutral: 'text-muted', success: 'text-success', warning: 'text-warning', danger: 'text-danger', info: 'text-info', primary: 'text-primary', accent: 'text-accent' }

export function Badge({ tone = 'neutral', children, dot, className, title, pulse }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string; title?: string; pulse?: boolean }) {
  return <span className={cx('chip', toneBg[tone], className)} title={title}>{dot && <span className={cx('w-1.5 h-1.5 rounded-full shrink-0', toneDot[tone], pulse && 'pulse')} />}{children}</span>
}

/** Clickable KPI pill — the "show, don't tell" filter trigger. */
export function Pill({ label, value, tone = 'neutral', active, onClick, icon, className, hidden }: { label: ReactNode; value: ReactNode; tone?: Tone; active?: boolean; onClick?: () => void; icon?: ReactNode; className?: string; hidden?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cx('inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-all min-h-[32px]', active ? 'border-selected bg-selected/10 text-ink ring-2 ring-selected/30' : 'border-line bg-surface hover:bg-surface-2 text-ink', onClick ? 'cursor-pointer' : 'cursor-default', className)}>
      {icon && <span className={cx('shrink-0', toneText[tone])}>{icon}</span>}<span className="text-muted">{label}</span><span className={cx('font-semibold num', toneText[tone])}>{hidden ? '•••' : value}</span>
    </button>
  )
}

export function PKR({ value, hidden, compact, className, sign }: { value: number | null | undefined; hidden?: boolean; compact?: boolean; className?: string; sign?: boolean }) {
  if (hidden) return <span className={cx('text-muted/50 select-none tracking-widest', className)} title="Hidden Sensitive Field">•••</span>
  const v = value ?? 0
  return <Num className={className}>{sign && v > 0 ? '+' : ''}{compact ? 'Rs ' + fmtCompact(v) : fmtPKR(value)}</Num>
}

export function Segmented<T extends string>({ options, value, onChange, size = 'md', className }: { options: { value: T; label: ReactNode; title?: string }[]; value: T; onChange: (v: T) => void; size?: 'sm' | 'md'; className?: string }) {
  return (
    <div className={cx('inline-flex rounded-hbc-sm border border-line bg-surface-2 p-0.5', className)} role="radiogroup">
      {options.map((o) => <button key={o.value} type="button" role="radio" aria-checked={value === o.value} title={o.title} onClick={() => onChange(o.value)} className={cx('rounded-[calc(var(--hbc-radius)*0.5)] px-2.5 font-medium transition-colors whitespace-nowrap', size === 'sm' ? 'text-xs py-0.5' : 'text-xs py-1', value === o.value ? 'bg-surface text-ink shadow-hbc' : 'text-muted hover:text-ink')}>{o.label}</button>)}
    </div>
  )
}

export function Toggle({ checked, onChange, label, sub, disabled, size = 'md', ariaLabel, testId }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; sub?: ReactNode; disabled?: boolean; size?: 'sm' | 'md'; /** Accessible name when no visible label is rendered. */ ariaLabel?: string; testId?: string }) {
  const name = ariaLabel ?? (typeof label === 'string' ? label : undefined) ?? (checked ? 'Switch · on' : 'Switch · off')
  return (
    <label className={cx('inline-flex items-center gap-2 cursor-pointer select-none', disabled && 'opacity-50 cursor-not-allowed')}>
      <button type="button" role="switch" aria-checked={checked} aria-label={name} data-testid={testId} disabled={disabled} onClick={() => onChange(!checked)} className={cx('relative rounded-full transition-colors shrink-0', size === 'sm' ? 'w-8 h-[18px]' : 'w-10 h-[22px]', checked ? 'bg-primary' : 'bg-line')}>
        <span className={cx('absolute top-[2px] start-[2px] rounded-full bg-white shadow transition-transform', size === 'sm' ? 'w-[14px] h-[14px]' : 'w-[18px] h-[18px]', checked && (size === 'sm' ? 'translate-x-[14px] rtl:-translate-x-[14px]' : 'translate-x-[18px] rtl:-translate-x-[18px]'))} />
      </button>
      {(label || sub) && <span className="flex flex-col leading-tight"><span className="text-sm">{label}</span>{sub && <span className="text-xs text-muted">{sub}</span>}</span>}
    </label>
  )
}

export function Slider({ value, min = 0, max = 100, step = 1, onChange, label, suffix = '', hint, disabled }: { value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void; label: ReactNode; suffix?: string; hint?: string; disabled?: boolean }) {
  return (
    <div className={cx('flex flex-col gap-1', disabled && 'opacity-50')}>
      <div className="flex items-center justify-between gap-2"><span className="text-sm inline-flex items-center gap-1">{label}{hint && <Hint text={hint} />}</span><Num className="text-sm font-semibold">{value}{suffix}</Num></div>
      <div className="flex items-center gap-2">
        <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} className="flex-1 accent-primary" style={{ accentColor: 'rgb(var(--hbc-primary))' }} />
        <NumberInput value={value} onChange={(v) => onChange(Math.min(max, Math.max(min, v)))} min={min} max={max} step={step} className="w-20 !min-h-[28px] text-xs" disabled={disabled} />
      </div>
    </div>
  )
}

export function Field({ label, hint, helpKey, children, className, required, right }: { label?: ReactNode; hint?: string; /** Key into i18n/help.ts — renders an ⓘ with title + explanation (policy ux.fieldHints). */ helpKey?: string; children: ReactNode; className?: string; required?: boolean; right?: ReactNode }) {
  const showHints = usePoliciesOptional()?.policies.ux?.fieldHints !== false
  const h = helpKey ? HELP[helpKey] : undefined
  return (
    <label className={cx('flex flex-col gap-1 min-w-0', className)} data-help={helpKey}>
      {label && <span className="flex items-center justify-between gap-2"><span className="label inline-flex items-center gap-1">{label}{required && <span className="text-danger">*</span>}{showHints && (h ? <InfoHint title={h.title} text={h.body} /> : hint ? <Hint text={hint} /> : null)}</span>{right}</span>}
      {children}
    </label>
  )
}

/** Click-to-select: focusing any input selects the whole value for instant replacement. */
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { noSelect?: boolean }>(function Input({ className, noSelect, onFocus, ...rest }, ref) {
  return <input ref={ref} {...rest} onFocus={(e) => { if (!noSelect) e.currentTarget.select(); onFocus?.(e) }} className={cx('input', className)} />
})
const isTouch = () => typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || document.documentElement.dataset.shell === 'touch-flow')
export type NumberKind = 'qty' | 'price' | 'amount' | 'percent' | 'plain'
const groupFmt = (n: number, d: number) => new Intl.NumberFormat('en-PK', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n)
/**
 * Number input v3 · hybrid, policy-driven modes per device (ux.numberInput):
 *  - native spinner arrows: desktop `spinners` (hover / always / never) · touch `spinnersTouch`
 *  - − / + stepper buttons: `steppers` touch / always / never, plus `steppersDesktop`; buttons are visually separated and never steal focus
 *  - touch keypad: `keypad` touch / always / never, plus `keypadDesktop`
 *  - accidental changes: mouse-wheel is ignored unless `wheelChanges`; values clamp to min / max and round to the kind's precision on blur
 *  - formatting: `kind` (qty · price · amount · percent) sets decimals and shows a grouped, unit-aware read-out (1,250.00 · 12.5 %) when not editing
 *  - keyboard: ↑ / ↓ step, Shift × multiplier, Enter commits; `forceDevice` lets previews render the touch or desktop variant.
 */
export const NumberInput = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & { value: number | ''; onChange: (v: number) => void; stepper?: 'auto' | 'buttons' | 'none'; wrapperClassName?: string; kind?: NumberKind; precision?: number; allowNegative?: boolean; forceDevice?: 'desktop' | 'touch'; unit?: string }>(function NumberInput({ className, value, onChange, onFocus, onBlur, onKeyDown, min, max, step, stepper = 'auto', wrapperClassName, disabled, kind = 'plain', precision, allowNegative, forceDevice, unit, ...rest }, ref) {
  const pol = usePoliciesOptional()?.policies.ux?.numberInput
  const touch = forceDevice ? forceDevice === 'touch' : isTouch()
  const spin = touch ? (pol?.spinnersTouch ?? 'never') : (pol?.spinners ?? 'hover')
  const stepPol = pol?.steppers ?? 'touch'
  const steppersOn = stepper !== 'auto' ? stepper === 'buttons' : stepPol === 'always' ? true : touch ? stepPol === 'touch' : !!pol?.steppersDesktop
  const keyPol = pol?.keypad ?? 'touch'
  const keypadOn = !disabled && (keyPol === 'always' ? true : touch ? keyPol === 'touch' : !!pol?.keypadDesktop)
  const dp = precision ?? (kind === 'plain' ? undefined : (pol?.precision?.[kind] ?? (kind === 'price' || kind === 'percent' ? 2 : 0)))
  const st = Number(step ?? 1) || 1
  const negOk = allowNegative ?? (kind === 'plain' ? true : !!pol?.allowNegative)
  const lo = min !== undefined && min !== '' ? Number(min) : negOk ? -Infinity : 0, hi = max !== undefined && max !== '' ? Number(max) : Infinity
  const roundTo = (n: number) => (dp === undefined ? Math.round(n * 1e6) / 1e6 : Math.round(n * 10 ** dp) / 10 ** dp)
  const clamp = (n: number) => Math.min(hi, Math.max(lo, roundTo(Number.isFinite(n) ? n : 0)))
  const cur = value === '' ? 0 : Number(value)
  const bump = (dir: 1 | -1, mult = 1) => { if (disabled) return; onChange(clamp(cur + dir * st * mult)) }
  const repeat = useRef<{ t?: number; i?: number }>({})
  const startRepeat = (dir: 1 | -1) => { if (pol?.longPressRepeat === false) return; stopRepeat(); repeat.current.t = window.setTimeout(() => { repeat.current.i = window.setInterval(() => bump(dir), 80) }, 420) }
  const stopRepeat = () => { window.clearTimeout(repeat.current.t); window.clearInterval(repeat.current.i) }
  const [focused, setFocused] = useState(false)
  const [padOpen, setPadOpen] = useState(false)
  const label = (rest as Record<string, string | undefined>)['aria-label'] ?? rest.placeholder ?? rest.title
  const showFmt = !focused && kind !== 'plain' && pol?.thousands !== false && value !== '' && Number.isFinite(Number(value))
  const fmt = showFmt ? `${unit && kind !== 'percent' ? unit + ' ' : ''}${groupFmt(Number(value), dp ?? 0)}${kind === 'percent' ? ' %' : ''}` : ''
  const pad = keypadOn ? <NumberKeypad open={padOpen} value={value} min={lo} max={hi} allowDecimal={dp === undefined ? true : dp > 0} label={label} onCommit={(n) => onChange(clamp(n))} onClose={() => setPadOpen(false)} /> : null
  const input = <input ref={ref} type="number" inputMode={keypadOn ? 'none' : dp === 0 ? 'numeric' : 'decimal'} dir="ltr" data-spin={spin} data-kind={kind} data-keypad={keypadOn || undefined} data-device={touch ? 'touch' : 'desktop'} min={min ?? (negOk ? undefined : 0)} max={max} step={step ?? (dp && dp > 0 ? 'any' : undefined)} disabled={disabled} {...rest} value={value}
    onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
    onFocus={(e) => { setFocused(true); e.currentTarget.select(); onFocus?.(e) }}
    onBlur={(e) => { setFocused(false); const n = Number(e.currentTarget.value); const c = clamp(Number.isFinite(n) ? n : cur); if (c !== cur || !Number.isFinite(n)) onChange(c); onBlur?.(e) }}
    onClick={(e) => { if (keypadOn) setPadOpen(true); rest.onClick?.(e) }}
    onWheel={(e) => { if (pol?.wheelChanges) return; const el = e.currentTarget; if (document.activeElement === el) { el.blur(); window.setTimeout(() => el.focus({ preventScroll: true }), 0) } }}
    onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); bump(e.key === 'ArrowUp' ? 1 : -1, e.shiftKey ? (pol?.shiftMultiplier ?? 10) : 1) } else if (e.key === 'Enter') { const n = Number((e.target as HTMLInputElement).value); const c = clamp(Number.isFinite(n) ? n : cur); if (c !== cur) onChange(c) } onKeyDown?.(e) }}
    className={cx('input num text-end', showFmt && 'text-transparent caret-transparent', className)} />
  const field = <span className={cx('num-wrap', !steppersOn && wrapperClassName)}>{input}{showFmt && <span className="num-fmt text-ink" aria-hidden="true" data-testid={(rest as Record<string, string | undefined>)['data-testid'] ? `${(rest as Record<string, string | undefined>)['data-testid']}-fmt` : undefined}>{fmt}</span>}</span>
  if (!steppersOn) return <>{field}{pad}</>
  return (
    <>
      <span className={cx('num-stepper', wrapperClassName)} data-testid={(rest as Record<string, string | undefined>)['data-testid'] ? `${(rest as Record<string, string | undefined>)['data-testid']}-stepper` : undefined}>
        <button type="button" tabIndex={-1} aria-label="Decrease" disabled={disabled || cur <= lo} onMouseDown={(e) => e.preventDefault()} onClick={() => bump(-1)} onPointerDown={() => startRepeat(-1)} onPointerUp={stopRepeat} onPointerLeave={stopRepeat} onPointerCancel={stopRepeat}>−</button>
        {field}
        <button type="button" tabIndex={-1} aria-label="Increase" disabled={disabled || cur >= hi} onMouseDown={(e) => e.preventDefault()} onClick={() => bump(1)} onPointerDown={() => startRepeat(1)} onPointerUp={stopRepeat} onPointerLeave={stopRepeat} onPointerCancel={stopRepeat}>+</button>
      </span>
      {pad}
    </>
  )
})
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} {...rest} className={cx('input py-2 min-h-[72px]', className)} />
})
export function Select({ options, className, placeholder, native, value, defaultValue, onChange, disabled, name, id, title, required, autoFocus, searchable, clearable, size, ...rest }: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> & { options: { value: string; label: string; disabled?: boolean; sub?: string }[]; placeholder?: string; native?: boolean; searchable?: boolean | 'auto'; clearable?: boolean; size?: 'sm' | 'md' }) {
  if (native) return (
    <select {...rest} value={value} defaultValue={defaultValue} onChange={onChange} disabled={disabled} name={name} id={id} title={title} required={required} autoFocus={autoFocus} className={cx('input pe-7 appearance-none bg-no-repeat', className)} style={{ backgroundImage: 'linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%)', backgroundPosition: 'calc(100% - 14px) 50%, calc(100% - 9px) 50%', backgroundSize: '5px 5px' }}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>)}
    </select>
  )
  const fire = (v: string) => onChange?.({ target: { value: v, name: name ?? '' }, currentTarget: { value: v, name: name ?? '' } } as unknown as React.ChangeEvent<HTMLSelectElement>)
  return <PopSelect options={options} value={value === undefined ? undefined : String(value)} defaultValue={defaultValue === undefined ? undefined : String(defaultValue)} onValueChange={fire} placeholder={placeholder ?? 'Select…'} disabled={disabled} className={className} name={name} id={id} title={title} required={required} autoFocus={autoFocus} searchable={searchable} clearable={clearable ?? !!placeholder} size={size} aria-label={rest['aria-label']} data-testid={(rest as Record<string, string | undefined>)['data-testid']} />
}
export function Checkbox({ checked, indeterminate, onChange, onClick, label, className }: { checked: boolean; indeterminate?: boolean; onChange?: (v: boolean) => void; onClick?: (e: React.MouseEvent<HTMLInputElement>) => void; label?: string; className?: string }) {
  return <input type="checkbox" aria-label={label} checked={checked} ref={(el) => { if (el) el.indeterminate = !!indeterminate && !checked }} onChange={(e) => onChange?.(e.target.checked)} onClick={onClick} className={cx('w-4 h-4 rounded border-line cursor-pointer', className)} style={{ accentColor: 'rgb(var(--hbc-primary))' }} />
}

export const Kbd = ({ children }: { children: ReactNode }) => <kbd className="kbd">{children}</kbd>
export function Spinner({ size = 14, className }: { size?: number; className?: string }) { return <span className={cx('inline-block rounded-full border-2 border-current border-t-transparent spin', className)} style={{ width: size, height: size }} /> }
export function Hint({ text, className }: { text: string; className?: string }) { return <InfoHint text={text} className={className} /> }
export function EmptyState({ icon, title, sub, action, className }: { icon?: ReactNode; title: ReactNode; sub?: ReactNode; action?: ReactNode; className?: string }) {
  return <div className={cx('flex flex-col items-center justify-center text-center gap-2 p-8 text-muted', className)}>{icon && <div className="opacity-60">{icon}</div>}<div className="text-sm font-medium text-ink">{title}</div>{sub && <div className="text-xs max-w-sm">{sub}</div>}{action}</div>
}
export function Tabs({ tabs, active, onChange, className, size = 'md', hideEmpty }: { tabs: { id: string; label: ReactNode; count?: number; tone?: Tone; icon?: ReactNode; keep?: boolean }[]; active: string; onChange: (id: string) => void; className?: string; size?: 'sm' | 'md'; /** Hide tabs whose count is 0 (policy ux.hideEmptyTabs); the active tab and `keep` tabs always show. */ hideEmpty?: boolean }) {
  const hide = hideEmpty && (typeof document === 'undefined' || document.documentElement.dataset.hideEmptyTabs !== 'off')
  const visible = hide ? tabs.filter((t) => t.keep || t.id === active || t.count === undefined || t.count > 0) : tabs
  return (
    <div className={cx('flex items-center gap-1 overflow-x-auto shrink-0 shadow-[inset_0_-1px_0_var(--hbc-line)]', className)} role="tablist" data-hidden-tabs={hide ? tabs.length - visible.length : undefined}>
      {visible.map((t) => <button key={t.id} role="tab" type="button" aria-selected={active === t.id} onClick={() => onChange(t.id)} className={cx('relative inline-flex items-center gap-1.5 whitespace-nowrap px-3 font-medium transition-colors border-b-2', size === 'sm' ? 'py-1.5 text-xs' : 'py-2 text-sm', active === t.id ? 'border-selected text-ink' : 'border-transparent text-muted hover:text-ink')}>{t.icon}{t.label}{t.count !== undefined && <span className={cx('chip num', t.tone ? toneBg[t.tone] : 'bg-surface-2 text-muted')}>{t.count}</span>}</button>)}
    </div>
  )
}
export function Bar({ value, max, tone = 'primary', className, label }: { value: number; max: number; tone?: Tone; className?: string; label?: ReactNode }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return <div className={cx('flex items-center gap-2', className)}><div className="flex-1 h-1.5 rounded-full bg-line overflow-hidden"><div className={cx('h-full rounded-full transition-all', toneDot[tone])} style={{ width: `${pct}%` }} /></div>{label !== undefined && <span className="text-xs text-muted num shrink-0">{label}</span>}</div>
}
