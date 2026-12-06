import { useEffect, useState, useSyncExternalStore } from 'react'
import { BookOpen, HelpCircle, Keyboard, Lightbulb, X } from 'lucide-react'
import { cx } from '@/lib/format'
import { GUIDES, type Guide } from '@/i18n/help'
import { SHORTCUTS } from '@/shell/shortcuts'
import { ActionGuardModal } from '@/components/primitives/ActionGuardModal'
import { Tooltip } from '@/components/primitives/Tooltip'
import { usePoliciesOptional } from '@/services/policiesContext'

/* ───────── shortcut overlay store (Ctrl+/ · Shift+?) ───────── */
let overlayOpen = false
const ls = new Set<() => void>()
const emit = () => ls.forEach((l) => l())
export const openShortcuts = () => { overlayOpen = true; emit() }
export const closeShortcuts = () => { overlayOpen = false; emit() }
export const toggleShortcuts = () => { overlayOpen = !overlayOpen; emit() }
const sub = (l: () => void) => { ls.add(l); return () => { ls.delete(l) } }
const get = () => overlayOpen

/** Keyboard shortcut overlay · mounted once; Ctrl+/ or Shift+? (outside inputs) toggles it. */
export function ShortcutsOverlay() {
  const open = useSyncExternalStore(sub, get, get)
  const [q, setQ] = useState('')
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
      if ((e.ctrlKey || e.metaKey) && e.key === '/') { e.preventDefault(); toggleShortcuts() }
      else if (!typing && e.shiftKey && e.key === '?') { e.preventDefault(); toggleShortcuts() }
    }
    window.addEventListener('keydown', fn); return () => window.removeEventListener('keydown', fn)
  }, [])
  const s = q.trim().toLowerCase()
  const groups = SHORTCUTS.map((g) => ({ ...g, items: g.items.filter((i) => !s || `${i.keys} ${i.label}`.toLowerCase().includes(s)) })).filter((g) => g.items.length)
  return (
    <ActionGuardModal open={open} onClose={closeShortcuts} title={<span className="inline-flex items-center gap-2"><Keyboard size={16} /> Keyboard shortcuts</span>} subtitle="Every important action has a key. Shortcuts never fire while you are typing in a field." size="lg" windowed id="shortcuts" testId="shortcuts-overlay">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter shortcuts…" className="input mb-3" autoFocus data-testid="shortcuts-filter" />
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
        {groups.map((g) => <div key={g.id}><div className="label mb-1">{g.title}</div>{g.items.map((i) => <div key={i.keys + i.label} className="flex items-start justify-between gap-3 py-1 border-b border-line/40"><span className="text-muted">{i.label}</span><span className="shrink-0 flex gap-1 flex-wrap justify-end">{i.keys.split(' · ').map((k) => <kbd key={k} className="kbd !text-2xs whitespace-nowrap">{k}</kbd>)}</span></div>)}</div>)}
        {!groups.length && <div className="text-muted text-xs">No shortcut matches “{q}”.</div>}
      </div>
    </ActionGuardModal>
  )
}

/** “How it works” guide button + modal for a screen (RAW-10 §2 instructional modals). */
export function HelpButton({ guide, className, compact }: { guide: string; className?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const pol = usePoliciesOptional()
  const g: Guide | undefined = GUIDES[guide]
  if (!g || pol?.policies.ux?.guides === false) return null
  return (
    <>
      <Tooltip content={`How it works: ${g.title}`}><button type="button" onClick={() => setOpen(true)} className={cx('btn btn-ghost', compact ? 'btn-icon-sm' : 'btn-sm', className)} aria-label={`How it works: ${g.title}`} data-testid={`help-${guide}`}><HelpCircle size={compact ? 14 : 15} />{!compact && <span className="hidden md:inline">How it works</span>}</button></Tooltip>
      <GuideModal guide={g} open={open} onClose={() => setOpen(false)} />
    </>
  )
}
export function GuideModal({ guide, open, onClose }: { guide: Guide; open: boolean; onClose: () => void }) {
  return (
    <ActionGuardModal open={open} onClose={onClose} title={<span className="inline-flex items-center gap-2"><BookOpen size={16} /> {guide.title}</span>} subtitle={guide.intro} size="md" windowed id={`guide-${guide.id}`} testId="guide-modal">
      <ol className="flex flex-col gap-3 text-sm">{guide.steps.map((s, i) => <li key={s.title} className="flex gap-3"><span className="w-6 h-6 rounded-full bg-primary/10 text-primary grid place-items-center text-xs font-semibold shrink-0">{i + 1}</span><div><div className="font-medium">{s.title}</div><div className="text-muted leading-relaxed">{s.body}</div></div></li>)}</ol>
      {guide.tips && guide.tips.length > 0 && <div className="mt-4 panel p-3 text-xs flex flex-col gap-1">{guide.tips.map((t) => <div key={t} className="flex items-start gap-2"><Lightbulb size={13} className="text-warning shrink-0 mt-0.5" /><span>{t}</span></div>)}</div>}
      <div className="mt-4 flex justify-end"><button type="button" onClick={onClose} className="btn btn-primary btn-sm"><X size={13} /> Got it</button></div>
    </ActionGuardModal>
  )
}
