import { ChevronRight, Home } from 'lucide-react'
import { cx } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { usePolicies } from '@/services/policiesContext'
import { GROUPS, moduleById } from './registry'
import { useRoute } from './router'
import { useWorkspace } from './WorkspaceContext'

const PARAM_LABEL: Record<string, string> = { sku: 'SKU', id: 'Record', tab: 'Tab', filter: 'Filter', q: 'Search', section: 'Section', step: 'Step', stage: 'Stage' }
const DRAWER_LABEL: Record<string, string> = { item360: 'Item 360°', customer360: 'Customer 360°', order: 'Order', sale: 'Invoice', po: 'Purchase order', supplier: 'Supplier', demand: 'Demand note', thread: 'Thread', shift: 'Shift', approval: 'Approval' }

/** Breadcrumb bar · group › module › record params › open drawer. Clickable module segment; hidden on phones and in Focus Zen. */
export function Breadcrumbs() {
  const t = useT()
  const route = useRoute()
  const { policies } = usePolicies()
  const { open, drawers } = useWorkspace()
  if (policies.ux?.breadcrumbs === false) return null
  const mod = moduleById(route.path)
  const group = GROUPS.find((g) => g.id === mod?.group)
  const params = Object.entries(route.params).filter(([k, v]) => v && k !== 'new')
  const top = drawers[drawers.length - 1]
  const drawerId = top ? String((top.props as Record<string, unknown>).sku ?? (top.props as Record<string, unknown>).id ?? '') : ''
  return (
    <nav aria-label="Breadcrumb" data-testid="breadcrumbs" className="flex items-center gap-1 px-3 h-7 text-xs text-muted border-b border-line/50 bg-surface/60 shrink-0 overflow-hidden whitespace-nowrap">
      <button type="button" onClick={() => open('dashboard')} className="inline-flex items-center gap-1 hover:text-ink" aria-label="Dashboard"><Home size={11} /></button>
      {group && <><ChevronRight size={11} className="rtl:rotate-180 opacity-60" /><span>{t(`grp.${group.id}`, group.label)}</span></>}
      {mod && <><ChevronRight size={11} className="rtl:rotate-180 opacity-60" /><button type="button" onClick={() => open(mod.id)} className={cx('hover:text-ink inline-flex items-center gap-1', !params.length && !top && 'text-ink font-medium')}>{t(`nav.${mod.id}`, mod.title)}</button></>}
      {params.map(([k, v]) => <span key={k} className="inline-flex items-center gap-1"><ChevronRight size={11} className="rtl:rotate-180 opacity-60" /><span className="opacity-70">{PARAM_LABEL[k] ?? k}</span><Num className="text-ink">{v}</Num></span>)}
      {top && <span className="inline-flex items-center gap-1"><ChevronRight size={11} className="rtl:rotate-180 opacity-60" /><span className="text-ink font-medium">{DRAWER_LABEL[top.kind] ?? top.kind}</span>{drawerId && <Num className="text-ink">{drawerId}</Num>}</span>}
    </nav>
  )
}
