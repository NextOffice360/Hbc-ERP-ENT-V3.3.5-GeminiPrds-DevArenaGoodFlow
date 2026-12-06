import { type ReactNode } from 'react'
import { ArrowDown, Bell, Check, GripVertical, Layers, Loader2, Package, Search } from 'lucide-react'
import { cx, fmtPKR } from '@/lib/format'
import { Num } from '@/i18n'
import { Badge, Checkbox, Input, NumberInput, Segmented, Select, Spinner, Tabs, Toggle } from '@/components/primitives'

/**
 * Live previews for the Theme Studio. Every preview is built from the real component classes (card, btn, input, table-head, chip…)
 * so it reflects the current tokens instantly — nothing is simulated except the hover / focus states, which use the same CSS
 * variables the real :hover / :focus rules read (--hbc-hover-bg, --hbc-focus-color, --hbc-focus-halo).
 */
export function PreviewFrame({ title, hint, children, className, testId }: { title: ReactNode; hint?: ReactNode; children: ReactNode; className?: string; testId?: string }) {
  return (
    <div className={cx('card flex flex-col min-w-0 overflow-hidden', className)} data-testid={testId ?? 'studio-preview'}>
      <div className="px-3 py-2 border-b border-line flex items-center gap-2"><span className="label">Live preview</span><span className="text-xs font-medium">{title}</span>{hint && <span className="text-2xs text-muted ms-auto text-end">{hint}</span>}</div>
      <div className="p-3 flex flex-col gap-3 min-w-0">{children}</div>
    </div>
  )
}
const HOVER = { backgroundImage: 'linear-gradient(var(--hbc-hover-bg), var(--hbc-hover-bg))' } as const
const FOCUS = { boxShadow: '0 0 0 var(--hbc-focus-w) rgb(var(--hbc-focus-color) / var(--hbc-focus-halo))', borderColor: 'rgb(var(--hbc-focus-color))' } as const
const OUTLINE = { outline: 'var(--hbc-focus-w) solid rgb(var(--hbc-focus-color) / 0.8)', outlineOffset: 2 } as const

/** Buttons, inputs and selection in every state — the matrix the Owner tunes with focus / hover / selected / disabled tokens. */
export function ControlsPreview() {
  const states: { label: string; style?: React.CSSProperties; disabled?: boolean; busy?: boolean }[] = [{ label: 'Normal' }, { label: 'Hover', style: HOVER }, { label: 'Focus', style: OUTLINE }, { label: 'Disabled', disabled: true }, { label: 'Working', busy: true }]
  return (
    <>
      <div className="grid grid-cols-[auto_repeat(5,minmax(0,1fr))] gap-x-2 gap-y-2 items-center text-2xs text-muted">
        <span />{states.map((s) => <span key={s.label} className="text-center">{s.label}</span>)}
        {(['btn-primary', 'btn-outline', 'btn-ghost'] as const).map((v) => <div key={v} className="contents">
          <span className="text-xs text-ink">{v.replace('btn-', '')}</span>
          {states.map((s) => <button key={s.label} type="button" tabIndex={-1} disabled={s.disabled} style={s.style} className={cx('btn btn-sm w-full', v)}>{s.busy ? <Loader2 size={13} className="spin" /> : <Check size={13} />}<span className="hidden xl:inline">Save</span></button>)}
        </div>)}
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <label className="flex flex-col gap-1"><span className="label">Input</span><Input placeholder="Type…" readOnly /></label>
        <label className="flex flex-col gap-1"><span className="label">Focused</span><Input defaultValue="Focused field" readOnly style={FOCUS} /></label>
        <label className="flex flex-col gap-1"><span className="label">Invalid</span><Input defaultValue="03xx" aria-invalid="true" readOnly /></label>
        <label className="flex flex-col gap-1"><span className="label">Disabled</span><Input value="Read only" disabled readOnly /></label>
        <label className="flex flex-col gap-1 col-span-2"><span className="label">Number with steppers</span><NumberInput value={12} onChange={() => undefined} stepper="buttons" /></label>
      </div>
      <div className="flex items-center gap-3 flex-wrap text-xs">
        <Tabs size="sm" active="b" onChange={() => undefined} tabs={[{ id: 'a', label: 'Tab' }, { id: 'b', label: 'Selected' }, { id: 'c', label: 'Tab', count: 3 }]} className="flex-1 min-w-[160px]" />
        <Segmented size="sm" value="on" onChange={() => undefined} options={[{ value: 'on', label: 'Selected' }, { value: 'off', label: 'Other' }]} />
        <Toggle size="sm" checked onChange={() => undefined} label="Toggle" /><label className="inline-flex items-center gap-1"><Checkbox checked onChange={() => undefined} /> Checkbox</label>
      </div>
    </>
  )
}

/** Layered surfaces: page → card → panel → flyout → window, with the current shadows, borders and radius. */
export function SurfacesPreview() {
  return (
    <div className="rounded-hbc bg-bg app-bg p-3 flex flex-col gap-3 border border-line min-w-0">
      <div className="card p-3 flex flex-col gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold"><Package size={14} className="text-muted" /> Card <span className="chip bg-surface-2 text-muted ms-auto">surface</span></div>
        <div className="panel p-2 text-xs flex items-center justify-between"><span>Panel · surface-2</span><Badge tone="info" dot>info</Badge></div>
        <div className="flex gap-2"><div className="flyout p-2 text-xs flex-1">Flyout · menu / popover<br /><span className="text-muted">shadow-lg</span></div><div className="card p-2 text-xs flex-1 flex flex-col gap-1" style={{ boxShadow: 'var(--hbc-shadow-lg)' }}><span className="font-medium">Window</span><span className="text-muted">modal / drawer</span></div></div>
      </div>
      <div className="flex items-center gap-2 text-xs"><div className="h-6 flex-1 rounded-hbc-sm border border-line bg-surface" title="border" /><div className="h-6 flex-1 rounded-hbc border border-line bg-surface-2" /><div className="h-6 flex-1 rounded-hbc-lg bg-primary/15 border border-primary/30" /><div className="h-6 w-16 overflow-y-auto border border-line rounded-hbc-sm text-2xs text-muted leading-6 px-1"><div style={{ height: 60 }}>scrollbar</div></div></div>
    </div>
  )
}

/** Type specimen: headings, body, small text, label, numbers and Urdu. */
export function TypePreview() {
  return (
    <div className="flex flex-col gap-2 min-w-0">
      <div className="h1 truncate">Haseeb Autos · حسیب آٹوز</div>
      <div className="h2 truncate">Daily sales · Rs <Num>1,25,430</Num></div>
      <div className="h3">Block heading</div>
      <p className="text-sm">Body text explains what a screen does in plain shop English. Numbers stay tabular: <Num>FL00000 · 0311-6289652 · 30 Nov 2026</Num>.</p>
      <p className="text-xs text-muted">Secondary / hint text at the small size. <span className="text-2xs">Smallest text (labels, chips, table heads).</span></p>
      <div className="flex items-center gap-2 flex-wrap"><span className="label">Field label</span><span className="chip bg-primary/15 text-primary">chip</span><kbd className="kbd">Ctrl K</kbd><span className="table-head rounded px-1.5 py-0.5">Table head</span></div>
      <p className="ur text-sm">یہ اردو کا نمونہ ہے — دکان کی سادہ زبان۔</p>
    </div>
  )
}

/** Shape: radius, border width/tone and button shape on the elements that show it most. */
export function ShapePreview() {
  return (
    <div className="flex flex-col gap-3 min-w-0">
      <div className="flex gap-2 flex-wrap"><button type="button" className="btn btn-primary btn-sm">Primary</button><button type="button" className="btn btn-outline btn-sm">Outline</button><button type="button" className="btn btn-outline btn-icon-sm" aria-label="icon"><Search size={13} /></button><span className="chip bg-surface-2 text-muted border border-line">chip</span></div>
      <div className="grid grid-cols-3 gap-2 text-2xs text-muted"><div className="card h-14 grid place-items-center">card</div><div className="panel h-14 grid place-items-center">panel</div><div className="flyout h-14 grid place-items-center">flyout</div></div>
      <Input placeholder="Input radius follows the shape" readOnly />
      <div className="flex items-center gap-2 text-xs"><span className="text-muted">Hairline</span><span className="flex-1 hairline" /><span className="text-muted">border</span><span className="w-10 h-5 border border-line rounded-hbc-sm" /><span className="w-10 h-5 border-2 border-line rounded-hbc-sm" /></div>
    </div>
  )
}

/** Mini data grid: alignment by data type, head style, grid lines, selected + hovered rows, sort indicator, density. */
export function TablePreview() {
  const rows = [
    { sku: 'FL00000', name: 'Flamingo Dashboard Polish 450ml', qty: 10, price: 338, status: 'In stock', date: '30 Nov' },
    { sku: 'FL00001', name: 'Flamingo F024E Perfume', qty: 2, price: 238, status: 'Low', date: '29 Nov' },
    { sku: 'PRA0031', name: 'Prato Glass Cleaner', qty: 0, price: 395, status: 'Out', date: '28 Nov' },
  ]
  return (
    <div className="dat border border-line rounded-hbc overflow-hidden min-w-0">
      <table className="w-full text-t-md border-separate border-spacing-0">
        <thead><tr>{[['SKU', 'start'], ['Product', 'start'], ['Qty', 'end'], ['Retail', 'end'], ['Status', 'center'], ['Date', 'start']].map(([h, a]) => <th key={h} className={cx('table-head px-2 h-[34px] text-' + a, h === 'Product' && 'text-ink')}><span className="inline-flex items-center gap-1">{h}{h === 'Product' && <ArrowDown size={11} />}</span></th>)}</tr></thead>
        {rows.map((r, i) => <tbody key={r.sku} className="group"><tr aria-selected={i === 1 || undefined} style={i === 0 ? { ['--row-hover' as string]: 1 } : undefined}>
          <td className="px-2 py-2 border-b border-line/60 num" style={i === 0 ? HOVER : undefined}>{r.sku}</td><td className="px-2 py-2 border-b border-line/60 truncate max-w-[140px]" style={i === 0 ? HOVER : undefined}>{r.name}</td>
          <td className="px-2 py-2 border-b border-line/60 text-end num" style={i === 0 ? HOVER : undefined}>{r.qty}</td><td className="px-2 py-2 border-b border-line/60 text-end num" style={i === 0 ? HOVER : undefined}>{fmtPKR(r.price)}</td>
          <td className="px-2 py-2 border-b border-line/60 text-center" style={i === 0 ? HOVER : undefined}><Badge tone={r.qty === 0 ? 'danger' : r.qty < 5 ? 'warning' : 'success'} dot>{r.status}</Badge></td><td className="px-2 py-2 border-b border-line/60 num text-muted" style={i === 0 ? HOVER : undefined}>{r.date}</td>
        </tr></tbody>)}
      </table>
      <div className="px-2 py-1 text-2xs text-muted flex gap-3 border-t border-line"><span>row 1 hovered</span><span>row 2 selected</span><span className="ms-auto">numbers end-aligned · text start · status centred</span></div>
    </div>
  )
}

/** Layout: block grid with sticky header inside a scroll box, spacing unit and tap size. */
export function LayoutPreview() {
  return (
    <div className="flex flex-col gap-3 min-w-0">
      <div className="h-40 overflow-y-auto rounded-hbc border border-line bg-bg p-2">
        <div className="card flex flex-col">
          <header className="block-head flex items-center gap-2 px-3 py-2 border-b border-line text-sm font-semibold"><GripVertical size={12} className="text-muted/60" /> Block with sticky header <span className="chip bg-surface-2 text-muted ms-auto">scroll me</span></header>
          <div className="p-3 flex flex-col gap-2 text-xs text-muted">{Array.from({ length: 9 }).map((_, i) => <div key={i} className="flex items-center justify-between border-b border-line/50 pb-1"><span>Row {i + 1}</span><Num>{(i + 1) * 1250}</Num></div>)}</div>
        </div>
      </div>
      <div className="flex items-end gap-2 text-2xs text-muted">{[1, 2, 3, 4, 6].map((n) => <div key={n} className="flex flex-col items-center gap-1"><div className="bg-primary/60 rounded-sm" style={{ width: `calc(var(--hbc-space) * ${n})`, height: `calc(var(--hbc-space) * ${n})` }} /><span>×{n}</span></div>)}<div className="ms-auto flex items-center gap-2"><span>tap</span><span className="border border-dashed border-line rounded-hbc-sm grid place-items-center" style={{ width: 'var(--hbc-tap)', height: 'var(--hbc-tap)' }}><Check size={14} /></span><span>row</span><span className="border border-dashed border-line rounded-hbc-sm w-16" style={{ height: 'var(--hbc-row-h)' }} /></div></div>
    </div>
  )
}

/** Appearance: a miniature workspace (top bar, rail, page) in the current skin / shell / mode. */
export function AppearancePreview({ skinName, shellName, mode }: { skinName: string; shellName: string; mode: string }) {
  return (
    <div className="rounded-hbc border border-line overflow-hidden bg-bg app-bg text-2xs min-w-0">
      <div className="h-8 px-2 flex items-center gap-2 border-b border-line bg-surface"><span className="w-4 h-4 rounded-full bg-primary" /><span className="font-semibold text-xs">Haseeb Autos</span><span className="flex-1 h-5 rounded-hbc-sm border border-line bg-surface-2 flex items-center px-2 text-muted"><Search size={10} className="me-1" />Search…</span><Bell size={12} className="text-muted" /></div>
      <div className="grid grid-cols-[72px_1fr]">
        <div className="border-e border-line bg-surface p-1.5 flex flex-col gap-1">{['Dashboard', 'POS', 'Products', 'Khata'].map((l, i) => <span key={l} className={cx('px-1.5 py-1 rounded-hbc-sm truncate', i === 1 ? 'bg-selected/10 text-selected font-medium' : 'text-muted')}>{l}</span>)}</div>
        <div className="p-2 flex flex-col gap-2">
          <div className="flex items-center gap-2"><span className="text-xs font-semibold">Dashboard</span><button type="button" className="btn btn-primary btn-sm ms-auto !min-h-6 !text-2xs">New sale</button></div>
          <div className="grid grid-cols-3 gap-1.5">{[['Sales', '15,980', 'text-success'], ['Cash', '3,431', ''], ['Khata', '0', 'text-warning']].map(([k, v, c]) => <div key={k} className="card p-1.5"><div className="label !text-[9px]">{k}</div><div className={cx('font-semibold num', c)}>Rs {v}</div></div>)}</div>
          <div className="card p-1.5 flex items-center gap-1"><Layers size={10} className="text-muted" /><span className="font-medium">{skinName}</span><span className="text-muted">· {shellName} · {mode}</span><Spinner size={9} className="ms-auto text-muted" /></div>
        </div>
      </div>
    </div>
  )
}

/** Palette roles with their contrast partners. */
export function PalettePreview({ pal }: { pal: Record<string, string> }) {
  const roles: [string, string, string][] = [['Text', pal.text!, pal.surface!], ['Muted', pal.muted!, pal.surface!], ['Primary', pal.onPrimary!, pal.primary!], ['Accent', pal.surface!, pal.accent!], ['Success', pal.surface!, pal.success!], ['Warning', pal.surface!, pal.warning!], ['Danger', pal.surface!, pal.danger!], ['Info', pal.surface!, pal.info!]]
  return (
    <div className="grid grid-cols-2 gap-1.5 text-xs">
      {roles.map(([label, fg, bg]) => <div key={label} className="rounded-hbc-sm border border-line px-2 py-1.5 flex items-center justify-between" style={{ background: `rgb(${bg})`, color: `rgb(${fg})` }}><span>{label}</span><span className="num opacity-80">Aa 12</span></div>)}
      <div className="col-span-2 rounded-hbc-sm border border-line p-2 flex items-center gap-2" style={{ background: `rgb(${pal.bg})` }}><div className="flex-1 rounded-hbc-sm p-2" style={{ background: `rgb(${pal.surface})`, color: `rgb(${pal.text})`, border: `1px solid rgb(${pal.border})` }}>Surface on background<div style={{ color: `rgb(${pal.muted})` }}>muted · hairline border</div></div><div className="w-16 rounded-hbc-sm p-2" style={{ background: `rgb(${pal.surface2})`, color: `rgb(${pal.text})` }}>surface-2</div></div>
    </div>
  )
}
