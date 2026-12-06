import { createPortal } from 'react-dom'
import { LOGO } from '@/lib/brand'
import { AnimatePresence, m } from 'motion/react'
import { useMotionPolicy } from '@/theme/motion'
import { Plus, X } from 'lucide-react'
import { cx } from '@/lib/format'
import { useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { usePolicies } from '@/services/policiesContext'
import { useCounts } from '@/services/live'
import { GROUPS, MODULES, MOBILE_NAV } from './registry'
import { useRoute } from './router'
import { useWorkspace } from './WorkspaceContext'
import { useEscape, useOverlayStack } from '@/components/primitives'

/** Bottom nav + FAB + full module drawer for phones (also the Touch-Flow navigation on tablets). Every item navigates. */
export function MobileNav() {
  const t = useT()
  const route = useRoute()
  const { open, setPaletteOpen } = useWorkspace()
  const erp = useErp()
  const counts = useCounts()
  const { policies } = usePolicies()
  const navIds = (policies.shell.mobileNav?.length ? policies.shell.mobileNav : MOBILE_NAV)
  const items = navIds.map((id) => MODULES.find((m) => m.id === id)).filter((m): m is NonNullable<typeof m> => !!m && (!m.permission || erp.can(m.permission))).slice(0, 5)
  const fabPos = policies.ux?.mobileFab ?? 'right'
  /* Sleek off-canvas edge indicator that never eats screen space or covers buttons on mobile view (RAW-22) */
  const fab = (
    <button
      type="button"
      aria-label="Quick actions"
      data-testid="fab"
      data-pos={fabPos}
      onClick={() => setPaletteOpen(true)}
      className="fixed end-0 top-1/2 -translate-y-1/2 z-40 flex items-center justify-center group/fab focus:outline-none"
      title="Quick actions & search (Ctrl K)"
    >
      <span className="w-3.5 h-12 rounded-l-full bg-primary/80 hover:bg-primary text-white flex items-center justify-center shadow-md transition-all duration-200 group-hover/fab:w-6 border-y border-l border-white/20">
        <Plus size={13} className="group-hover/fab:scale-125 transition-transform" />
      </span>
    </button>
  )
  return (
    <>
      {fabPos !== 'center' && fab}
      <nav data-testid="mobile-nav" className="shrink-0 border-t border-line bg-surface/95 backdrop-blur grid pb-[env(safe-area-inset-bottom)]" style={{ gridTemplateColumns: `repeat(${items.length + (fabPos === 'center' ? 1 : 0)}, minmax(0, 1fr))` }}>
        {items.slice(0, fabPos === 'center' ? 2 : items.length).map((mm) => <NavBtn key={mm.id} active={route.path === mm.id} label={t(`nav.${mm.id}`, mm.title)} icon={mm.icon} badge={mm.badge ? counts[mm.badge] : 0} onClick={() => open(mm.id)} testId={`mnav-${mm.id}`} />)}
        {fabPos === 'center' && fab}
        {fabPos === 'center' && items.slice(2).map((mm) => <NavBtn key={mm.id} active={route.path === mm.id} label={t(`nav.${mm.id}`, mm.title)} icon={mm.icon} badge={mm.badge ? counts[mm.badge] : 0} onClick={() => open(mm.id)} testId={`mnav-${mm.id}`} />)}
      </nav>
    </>
  )
}
function NavBtn({ active, label, icon, badge, onClick, testId }: { active: boolean; label: string; icon: React.ReactNode; badge?: number; onClick: () => void; testId: string }) {
  return <button type="button" data-testid={testId} onClick={onClick} className={cx('flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[52px] text-2xs relative', active ? 'text-primary' : 'text-muted')}><span className="relative">{icon}{!!badge && <span className="absolute -top-1 -end-2 chip bg-danger text-white !px-1 !py-0 text-2xs">{badge}</span>}</span><span className="truncate max-w-[72px]">{label}</span></button>
}

export function MobileDrawer({ open: isOpen, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT()
  const erp = useErp()
  const { policies } = usePolicies()
  const { open } = useWorkspace()
  const counts = useCounts()
  const isTop = useOverlayStack('mobile-drawer', isOpen)
  useEscape(onClose, isOpen, isTop)
  const { durations } = useMotionPolicy() // hooks must not live inside the conditional JSX below (RAW-16 fix: drawer crashed on open)
  const visible = MODULES.filter((mm) => mm.id !== 'bot' && (!mm.permission || erp.can(mm.permission)) && (!mm.feature || policies.features[mm.feature] !== false))
  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <m.div key="md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60]" data-testid="mobile-drawer">
          <div className="absolute inset-0 bg-black/40" onClick={onClose} />
          <m.div initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40, opacity: 0, transition: { duration: durations.exit.offcanvas } }} transition={{ duration: durations.offcanvas }} className="absolute inset-y-0 start-0 w-[84vw] max-w-[340px] bg-surface border-e border-line flex flex-col">
            <div className="flex items-center gap-2 px-3 h-12 border-b border-line"><img src={LOGO} alt="" className="w-7 h-7 rounded" /><span className="font-semibold text-sm flex-1">{policies.company.name}</span><button type="button" aria-label="Close" onClick={onClose} className="btn btn-ghost btn-icon"><X size={18} /></button></div>
            <div className="flex-1 overflow-y-auto py-2">
              {GROUPS.map((g) => { const items = visible.filter((mm) => mm.group === g.id); if (!items.length) return null; return <div key={g.id} className="mb-2"><div className="label px-4 py-1">{t(`grp.${g.id}`, g.label)}</div>{items.map((mm) => <button key={mm.id} type="button" data-testid={`mdrawer-${mm.id}`} onClick={() => { open(mm.id); onClose() }} className="w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-surface-2 min-h-tap"><span className="text-muted">{mm.icon}</span><span className="flex-1 text-start">{t(`nav.${mm.id}`, mm.title)}</span>{mm.badge && counts[mm.badge] > 0 && <span className="chip bg-primary/10 text-primary num">{counts[mm.badge]}</span>}</button>)}</div> })}
            </div>
            <div className="border-t border-line p-3 text-xs text-muted">{erp.session.userName} · {t(`role.${erp.session.role}`)}</div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
