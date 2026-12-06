import { useState } from 'react'
import { Bell, Hash, MousePointer2, Palette, RotateCcw, Volume2 } from 'lucide-react'
import { cx } from '@/lib/format'
import type { Policies } from '@/services/policies'
import { ActionButton, Badge, Input, NumberInput, Segmented, Slider, Toggle, useToast } from '@/components/primitives'
import { Section } from '@/components/shared'
import { StatusColours } from './StatusColours'

type SP = { p: Policies; S: (path: string, value: unknown) => void }
const Row = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => <div className="grid sm:grid-cols-[minmax(200px,38%)_1fr] gap-2 items-center py-2 border-b border-line/50" data-setting={label}><div><div className="text-sm">{label}</div>{hint && <div className="text-xs text-muted">{hint}</div>}</div><div className="flex items-center gap-2 flex-wrap">{children}</div></div>

/** Power Panel → Interaction & feedback · notifications/popups, number inputs, semantic status colours, guidance. */
export function InteractionSection({ p, S }: SP) {
  const toast = useToast()
  const n = p.notifications
  const ni = p.ux.numberInput
  const [demo, setDemo] = useState(5)
  const kinds = ['success', 'info', 'warning', 'error'] as const
  return (
    <div className="flex flex-col gap-6 text-sm">
      <Section title="Notifications & popups" description="Where toasts appear, how long each severity stays, pause-on-hover, progress bar, sounds and volume. Dialog tone affects confirmation dialogs." icon={<Bell size={14} />} actions={<div className="flex gap-1">{kinds.map((k) => <button key={k} type="button" data-testid={`notif-test-${k}`} onClick={() => toast({ kind: k, title: `${k[0]!.toUpperCase() + k.slice(1)} notification`, detail: 'Hover to pause · the bar shows the remaining time', action: k === 'info' ? { label: 'Action link', onClick: () => undefined } : undefined })} className="btn btn-outline btn-sm capitalize">Test {k}</button>)}</div>}>
        <Row label="Position"><Segmented size="sm" value={n.position} onChange={(v) => S('notifications.position', v)} options={[{ value: 'top-start', label: '↖ top-start' }, { value: 'top-center', label: '↑ top' }, { value: 'top-end', label: '↗ top-end' }, { value: 'bottom-start', label: '↙ bottom-start' }, { value: 'bottom-center', label: '↓ bottom' }, { value: 'bottom-end', label: '↘ bottom-end' }]} /></Row>
        <Row label="Style"><Segmented size="sm" value={n.style} onChange={(v) => S('notifications.style', v)} options={[{ value: 'card', label: 'Card (accent edge)' }, { value: 'solid', label: 'Solid colour' }, { value: 'minimal', label: 'Minimal' }]} /></Row>
        <Row label="Duration per severity (ms)" hint="0 keeps the notification until dismissed">{kinds.map((k) => <label key={k} className="flex items-center gap-1 text-xs capitalize">{k}<NumberInput value={n.durations[k]} min={0} step={500} onChange={(v) => S(`notifications.durations.${k}`, Math.max(0, v))} className="w-24 !min-h-[28px]" stepper="none" /></label>)}</Row>
        <Row label="Behaviour"><Toggle size="sm" checked={n.pauseOnHover} onChange={(v) => S('notifications.pauseOnHover', v)} label="Pause while hovered / focused" /><Toggle size="sm" checked={n.showProgress} onChange={(v) => S('notifications.showProgress', v)} label="Show remaining-time bar" /><Toggle size="sm" checked={n.newestOnTop} onChange={(v) => S('notifications.newestOnTop', v)} label="Newest on top" /></Row>
        <Row label="Max visible · width · de-duplicate (ms)"><NumberInput value={n.maxVisible} min={1} max={10} onChange={(v) => S('notifications.maxVisible', Math.max(1, v))} className="w-20 !min-h-[28px]" /><NumberInput value={n.width} min={260} max={560} step={20} onChange={(v) => S('notifications.width', v)} className="w-24 !min-h-[28px]" /><NumberInput value={n.dedupeMs} min={0} step={250} onChange={(v) => S('notifications.dedupeMs', v)} className="w-24 !min-h-[28px]" /></Row>
        <Row label="Sounds" hint="Independent of the UI sounds token"><span className="inline-flex items-center gap-3 flex-wrap">{kinds.map((k) => <Toggle key={k} size="sm" checked={n.sounds[k]} onChange={(v) => S(`notifications.sounds.${k}`, v)} label={k} />)}<span className="inline-flex items-center gap-2 w-56"><Volume2 size={14} className="text-muted" /><Slider label="" value={n.volume} min={0} max={100} suffix="%" onChange={(v) => S('notifications.volume', v)} /></span></span></Row>
        <Row label="Dialog tone"><Segmented size="sm" value={n.dialogTone} onChange={(v) => S('notifications.dialogTone', v)} options={[{ value: 'soft', label: 'Soft' }, { value: 'strong', label: 'Strong (solid header)' }]} /></Row>
      </Section>

      <Section title="Number inputs" description="Spinner arrows, − / + stepper buttons and the touch keypad for every quantity, price and amount field." icon={<Hash size={14} />} actions={<span className="inline-flex items-center gap-2 text-xs text-muted">Try it <NumberInput value={demo} min={0} max={99} onChange={setDemo} className="w-16 !min-h-[30px]" data-testid="numberinput-demo" /></span>}>
        <Row label="Native spinner arrows"><Segmented size="sm" value={ni.spinners} onChange={(v) => S('ux.numberInput.spinners', v)} options={[{ value: 'hover', label: 'On hover / focus' }, { value: 'always', label: 'Always' }, { value: 'never', label: 'Never' }]} /></Row>
        <Row label="− / + stepper buttons" hint="Touch = only on phones, tablets and the Touch-Flow shell"><Segmented size="sm" value={ni.steppers} onChange={(v) => S('ux.numberInput.steppers', v)} options={[{ value: 'touch', label: 'Touch devices' }, { value: 'always', label: 'Always' }, { value: 'never', label: 'Never' }]} /></Row>
        <Row label="Numeric keypad" hint="Big-key pad under the field for finger entry"><Segmented size="sm" value={ni.keypad} onChange={(v) => S('ux.numberInput.keypad', v)} options={[{ value: 'touch', label: 'Touch devices' }, { value: 'always', label: 'Always' }, { value: 'never', label: 'Never' }]} /></Row>
        <Row label="Keyboard"><Toggle size="sm" checked={ni.longPressRepeat} onChange={(v) => S('ux.numberInput.longPressRepeat', v)} label="Long-press repeats" /><label className="flex items-center gap-1 text-xs">Shift + ↑↓ multiplies by <NumberInput value={ni.shiftMultiplier} min={2} max={100} onChange={(v) => S('ux.numberInput.shiftMultiplier', Math.max(2, v))} className="w-16 !min-h-[28px]" stepper="none" /></label></Row>
              <Row label="Touch devices" hint="Phones, tablets and the Touch-Flow shell; desktop keeps the settings above"><span className="text-xs text-muted">Spinners</span><Segmented size="sm" value={ni.spinnersTouch ?? 'never'} onChange={(v) => S('ux.numberInput.spinnersTouch', v)} options={[{ value: 'hover', label: 'On focus' }, { value: 'always', label: 'Always' }, { value: 'never', label: 'Never' }]} /></Row>
        <Row label="Desktop extras" hint="Combine input modes instead of choosing one"><Toggle size="sm" checked={!!ni.steppersDesktop} onChange={(v) => S('ux.numberInput.steppersDesktop', v)} label="− / + buttons on desktop too" testId="ni-steppers-desktop" /><Toggle size="sm" checked={!!ni.keypadDesktop} onChange={(v) => S('ux.numberInput.keypadDesktop', v)} label="Keypad on desktop too" /></Row>
        <Row label="Accidental changes" hint="Mouse-wheel over a focused field changes the value in some browsers"><Toggle size="sm" checked={!!ni.wheelChanges} onChange={(v) => S('ux.numberInput.wheelChanges', v)} label="Allow mouse-wheel to change values" testId="ni-wheel" /><Toggle size="sm" checked={!!ni.allowNegative} onChange={(v) => S('ux.numberInput.allowNegative', v)} label="Allow negative quantities / prices" /></Row>
        <Row label="Formatting & precision" hint="Decimals per field kind; thousands separators (en-PK) when the field is not being edited"><Toggle size="sm" checked={ni.thousands !== false} onChange={(v) => S('ux.numberInput.thousands', v)} label="1,250.00 grouping" testId="ni-thousands" />{(['qty', 'price', 'amount', 'percent'] as const).map((k) => <label key={k} className="flex items-center gap-1 text-xs">{k} <NumberInput value={ni.precision?.[k] ?? (k === 'price' || k === 'percent' ? 2 : 0)} min={0} max={4} onChange={(v) => S(`ux.numberInput.precision.${k}`, Math.max(0, Math.min(4, v)))} className="w-14 !min-h-[28px]" stepper="none" /> dp</label>)}</Row>
        <Row label="Live demo" hint="Real NumberInputs with the current settings — try typing, the wheel, Shift+↑, the buttons"><NumberDemo /></Row>
</Section>

      <Section title="Status colours" description="One colour per meaning, used by badges, toasts, row marks, notifications and dialogs. Leave empty to follow the skin." icon={<Palette size={14} />} actions={<button type="button" onClick={() => S('ux.statusColors', {})} className="btn btn-ghost btn-sm"><RotateCcw size={13} /> Skin defaults</button>}>
        <StatusColours p={p} S={S} />
        <Row label="Recency windows" hint="“New” for records created within N minutes; “Changed” when edited within M minutes"><label className="flex items-center gap-1 text-xs">new <NumberInput value={p.ux.newRecordMinutes} min={0} onChange={(v) => S('ux.newRecordMinutes', v)} className="w-20 !min-h-[28px]" /> min</label><label className="flex items-center gap-1 text-xs">changed <NumberInput value={p.ux.changedMinutes} min={0} onChange={(v) => S('ux.changedMinutes', v)} className="w-20 !min-h-[28px]" /> min</label></Row>
      </Section>

      <Section title="Guidance" description="Field hints, “How it works” guides and tooltip timing." icon={<MousePointer2 size={14} />}>
        <Row label="Field info icons"><Toggle size="sm" checked={p.ux.fieldHints} onChange={(v) => S('ux.fieldHints', v)} label="Show ⓘ beside explained fields" /></Row>
        <Row label="How-it-works guides"><Toggle size="sm" checked={p.ux.guides} onChange={(v) => S('ux.guides', v)} label="Show the guide button on screens" /><Toggle size="sm" checked={p.ux.tours} onChange={(v) => S('ux.tours', v)} label="Guided tours available" /></Row>
        <Row label="Tooltip delay"><NumberInput value={p.ux.tooltipDelayMs} min={0} max={2000} step={50} onChange={(v) => S('ux.tooltipDelayMs', v)} className="w-24 !min-h-[28px]" /><span className="text-xs text-muted">ms</span></Row>
        <Row label="Quick peek & context menus"><Toggle size="sm" checked={p.ux.quickPeek} onChange={(v) => S('ux.quickPeek', v)} label="Hovercards on SKU references" /><Toggle size="sm" checked={p.ux.contextMenus} onChange={(v) => S('ux.contextMenus', v)} label="Right-click menus" /></Row>
        <div className="flex items-center gap-2 text-xs text-muted"><Badge tone="info">Tip</Badge> Press <kbd className="kbd">Ctrl /</kbd> anywhere for the shortcut overlay. <Input className="!w-40 !min-h-[28px]" placeholder="(preview field)" readOnly /><span className={cx('text-2xs')}>← fields get ⓘ when a help key exists</span></div>
      </Section>

      <Section title="Sections, blocks & panels" description="How drawers, modals and screen blocks fold. Sticky headers and block widths are design tokens (Design System → Theme studio → Density & layout)." icon={<MousePointer2 size={14} />}>
        <Row label="Collapsible sections" hint="Every titled section in drawers and settings gets a chevron; the state is remembered per section and a drawer-level toggle folds all of them"><Toggle size="sm" checked={p.ux.sectionsCollapsible !== false} onChange={(v) => S('ux.sectionsCollapsible', v)} label="Sections can collapse" testId="ux-sections-collapsible" /></Row>
        <Row label="Empty blocks" hint="Blocks with nothing to show collapse to a one-line “All clear”"><Toggle size="sm" checked={p.ux.collapseEmptyBlocks !== false} onChange={(v) => S('ux.collapseEmptyBlocks', v)} label="Collapse empty blocks" /></Row>
      </Section>
    </div>
  )
}

/** Three real fields (qty · price · percent) rendered as desktop and as touch, so every option above can be checked without a phone. */
function NumberDemo() {
  const [v, setV] = useState({ qty: 5, price: 1250.5, pct: 12.5 })
  const [touch, setTouch] = useState(false)
  return (
    <div className="flex flex-col gap-2 w-full" data-testid="ni-demo">
      <Segmented size="sm" value={touch ? 'touch' : 'desktop'} onChange={(x) => setTouch(x === 'touch')} options={[{ value: 'desktop', label: 'Preview as desktop' }, { value: 'touch', label: 'Preview as touch' }]} />
      <div className="grid sm:grid-cols-3 gap-2 max-w-xl">
        <label className="flex flex-col gap-1 text-xs"><span className="label">Quantity</span><NumberInput kind="qty" value={v.qty} onChange={(n) => setV((s) => ({ ...s, qty: n }))} forceDevice={touch ? 'touch' : 'desktop'} data-testid="ni-demo-qty" /></label>
        <label className="flex flex-col gap-1 text-xs"><span className="label">Price (Rs)</span><NumberInput kind="price" value={v.price} onChange={(n) => setV((s) => ({ ...s, price: n }))} forceDevice={touch ? 'touch' : 'desktop'} data-testid="ni-demo-price" /></label>
        <label className="flex flex-col gap-1 text-xs"><span className="label">Discount %</span><NumberInput kind="percent" value={v.pct} max={100} onChange={(n) => setV((s) => ({ ...s, pct: n }))} forceDevice={touch ? 'touch' : 'desktop'} data-testid="ni-demo-pct" /></label>
      </div>
    </div>
  )
}
