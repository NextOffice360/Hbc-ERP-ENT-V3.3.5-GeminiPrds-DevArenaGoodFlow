import { useState } from 'react'
import { AlertTriangle, Bell, Palette, RotateCcw } from 'lucide-react'
import { cx } from '@/lib/format'
import { contrast, hexToTriplet, tripletToHex } from '@/lib/color'
import type { Policies } from '@/services/policies'
import { Badge, Input, Slider, Toggle } from '@/components/primitives'
import { STATUS_KEYS, STATUS_META, StatusBadge, type StatusKey } from '@/components/shared'

type SP = { p: Policies; S: (path: string, value: unknown) => void }
export interface StatusStyle { fg?: string; bg?: string; border?: string; icon?: string; bgAlpha?: number; borderAlpha?: number }
const PARTS: { id: keyof Pick<StatusStyle, 'fg' | 'bg' | 'border' | 'icon'>; label: string; hint: string }[] = [
  { id: 'fg', label: 'Text', hint: 'Badge text, inline status text, icons by default' }, { id: 'bg', label: 'Background', hint: 'Badge / toast tint (opacity below) and solid pills' },
  { id: 'border', label: 'Border / stripe', hint: 'Toast and card stripes, row marks, optional badge outline' }, { id: 'icon', label: 'Icon', hint: 'Icon inside badges and toasts (defaults to the text colour)' },
]
const varTriplet = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
const toHex = (v: string) => (/^#[0-9a-f]{6}$/i.test(v) ? v : /^\d+ \d+ \d+$/.test(v) ? tripletToHex(v) : '#888888')
/** Accepts "#aabbcc", "aabbcc", "rgb(1, 2, 3)" or "1 2 3"; returns a hex string or null. */
export function parseColour(input: string): string | null {
  const s = input.trim()
  if (/^#?[0-9a-f]{6}$/i.test(s)) return s.startsWith('#') ? s.toLowerCase() : '#' + s.toLowerCase()
  const m = s.match(/^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})/i) ?? s.match(/^(\d{1,3}) (\d{1,3}) (\d{1,3})$/)
  if (m) return tripletToHex(`${Math.min(255, +m[1]!)} ${Math.min(255, +m[2]!)} ${Math.min(255, +m[3]!)}`)
  return null
}
const mix = (a: string, b: string, t: number) => { const x = a.split(' ').map(Number), y = b.split(' ').map(Number); return x.map((v, i) => Math.round(v * t + y[i]! * (1 - t))).join(' ') }

/**
 * Power Panel → Interaction → Status colours v2 · one visual identity per meaning: base colour (skin default or override) plus
 * independent text / background / border / icon colours, background and border opacity, contrast check against the real surface,
 * live previews of every component that uses the status (badge, toast, row mark, notification, dialog, solid pill) and reset-to-skin.
 */
export function StatusColours({ p, S }: SP) {
  const [adv, setAdv] = useState<Record<string, boolean>>({})
  const styles = (p.ux.statusStyles ?? {}) as Record<string, StatusStyle>
  const base = (k: StatusKey) => p.ux.statusColors[k] ?? toHex(varTriplet(`--hbc-status-${k}`))
  const part = (k: StatusKey, id: keyof StatusStyle) => (styles[k]?.[id] as string | undefined) ?? base(k)
  const setStyle = (k: StatusKey, patch: Partial<StatusStyle>) => { const next = { ...(styles[k] ?? {}), ...patch }; for (const key of Object.keys(next) as (keyof StatusStyle)[]) if (next[key] === undefined) delete next[key]; S('ux.statusStyles', { ...styles, [k]: next }) }
  const reset = (k: StatusKey) => { const c = { ...p.ux.statusColors }; delete c[k]; S('ux.statusColors', c); const st = { ...styles }; delete st[k]; S('ux.statusStyles', st) }
  const surface = varTriplet('--hbc-surface') || '255 255 255'
  const contrastOf = (k: StatusKey) => { const fg = hexToTriplet(part(k, 'fg')); const bgT = hexToTriplet(part(k, 'bg')); const alpha = (styles[k]?.bgAlpha ?? 14) / 100; const eff = mix(bgT, surface, alpha); return Math.round(contrast(fg, eff) * 100) / 100 }
  const HexField = ({ k, id }: { k: StatusKey; id: keyof Pick<StatusStyle, 'fg' | 'bg' | 'border' | 'icon'> }) => {
    const v = part(k, id); const overridden = styles[k]?.[id] !== undefined
    return <div className="flex items-center gap-1.5" data-testid={`status-${k}-${id}`}><input type="color" value={v} onChange={(e) => setStyle(k, { [id]: e.target.value })} className="w-7 h-7 rounded border border-line bg-transparent cursor-pointer" aria-label={`${STATUS_META[k].label} ${PARTS.find((x) => x.id === id)!.label} colour`} /><Input defaultValue={v} key={v} onBlur={(e) => { const c = parseColour(e.target.value); if (c) setStyle(k, { [id]: c }); else e.target.value = v }} className="!min-h-[26px] !w-28 num text-xs" aria-label={`${PARTS.find((x) => x.id === id)!.label} hex or rgb`} />{overridden ? <button type="button" onClick={() => setStyle(k, { [id]: undefined })} className="text-2xs text-muted hover:text-danger" title="Back to the base colour">×</button> : <span className="text-2xs text-muted">= base</span>}</div>
  }
  return (
    <div className="flex flex-col gap-3" data-testid="status-colours">
      <div className="card p-3 flex flex-col gap-2 text-xs" data-testid="status-preview">
        <div className="flex items-center gap-2"><span className="label">Live preview</span><span className="text-muted">every component that carries a status reads the same variables</span></div>
        <div className="flex flex-wrap gap-1.5">{STATUS_KEYS.map((k) => <StatusBadge key={k} status={k} />)}</div>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2">
          <div className={cx('card p-2 flex items-start gap-2 st-border st-warning')}><AlertTriangle size={14} className="st-text st-warning mt-px" /><div className="min-w-0"><div className="font-medium">Toast · warning</div><div className="text-muted">Low stock on 7 items</div></div></div>
          <div className="card overflow-hidden"><table className="w-full"><tbody><tr className="row-mark row-mark-new"><td className="px-2 py-1.5 border-b border-line/60">New record row mark</td><td className="px-2 py-1.5 border-b border-line/60 text-end num">Rs 1,250</td></tr><tr className="row-mark row-mark-critical"><td className="px-2 py-1.5">Critical row mark</td><td className="px-2 py-1.5 text-end num">0</td></tr></tbody></table></div>
          <div className="card p-2 flex items-center gap-2"><span className="st-bg st-info chip"><Bell size={11} /> notification</span><span className="st-solid st-critical chip">solid critical</span><span className="st-text st-success font-medium">✓ synced</span></div>
          <div className="card overflow-hidden"><div className="px-3 py-2 st-bg st-important flex items-center gap-2 font-medium"><Palette size={13} /> Dialog header · important</div><div className="p-2 text-muted">Pinned / VIP dialogs use the “important” identity.</div></div>
          <div className="card p-2 flex items-center gap-2"><span className="st-bg st-changed chip">changed 2 min ago</span><span className="st-bg st-notice chip">notice</span><button type="button" className="st-bg st-success chip">hover me</button></div>
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-2">
        {STATUS_KEYS.map((k) => { const custom = p.ux.statusColors[k]; const overrides = Object.keys(styles[k] ?? {}).length; const ratio = contrastOf(k); const open = !!adv[k]; return (
          <div key={k} className="panel p-2 flex flex-col gap-2" data-testid={`status-${k}`}>
            <div className="flex items-center gap-2">
              <input type="color" value={base(k)} onChange={(e) => S('ux.statusColors', { ...p.ux.statusColors, [k]: e.target.value })} className="w-8 h-8 rounded border border-line bg-transparent cursor-pointer" aria-label={`${STATUS_META[k].label} base colour`} />
              <div className="flex-1 min-w-0"><div className="text-xs font-medium">{STATUS_META[k].label}{!custom && !overrides && <span className="text-2xs text-muted"> · skin default</span>}</div><div className="text-2xs text-muted truncate">{STATUS_META[k].hint}</div></div>
              <StatusBadge status={k} />
              <Badge tone={ratio >= 4.5 ? 'success' : ratio >= 3 ? 'warning' : 'danger'} title="Text over the tinted background on the current surface (WCAG: 4.5 text · 3 UI)"><span className="num">{ratio}:1</span></Badge>
            </div>
            <div className="flex items-center gap-2 flex-wrap text-2xs">
              <Toggle size="sm" checked={open} onChange={(v) => setAdv((a) => ({ ...a, [k]: v }))} label="Advanced (text · background · border · icon · opacity)" testId={`status-${k}-advanced`} />
              {(custom || overrides > 0) && <button type="button" onClick={() => reset(k)} className="text-muted hover:text-danger inline-flex items-center gap-1" data-testid={`status-${k}-reset`}><RotateCcw size={10} /> reset to skin</button>}
            </div>
            {open && <div className="grid gap-2 border-t border-line/60 pt-2">
              {PARTS.map((pt) => <div key={pt.id} className="grid grid-cols-[88px_1fr] gap-2 items-center"><div><div className="text-xs">{pt.label}</div><div className="text-2xs text-muted leading-tight">{pt.hint}</div></div><HexField k={k} id={pt.id} /></div>)}
              <Slider label="Background opacity" value={styles[k]?.bgAlpha ?? 14} min={0} max={100} suffix="%" onChange={(v) => setStyle(k, { bgAlpha: v })} />
              <Slider label="Border / outline opacity" value={styles[k]?.borderAlpha ?? 0} min={0} max={100} suffix="%" onChange={(v) => setStyle(k, { borderAlpha: v })} hint="0 % = no outline on badges (stripes and row marks are always solid)" />
            </div>}
          </div>) })}
      </div>
    </div>
  )
}
