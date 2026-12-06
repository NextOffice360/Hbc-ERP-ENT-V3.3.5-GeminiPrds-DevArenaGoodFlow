import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Contact, Package, PackageCheck, Receipt, Settings, Zap } from 'lucide-react'
import { cx, fmtPKR } from '@/lib/format'
import { useDebounced } from '@/lib/hooks'
import { Num, useT } from '@/i18n'
import { useErp, useProductSearch, useCustomerSearch } from '@/services/ErpContext'
import { useOrders, useRecentSales } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import { useTheme } from '@/theme/ThemeProvider'
import { SKIN_IDS, SKINS, SHELL_IDS, SHELLS } from '@/theme/tokens'
import { useEscape, useOverlayStack } from '@/components/primitives'
import { MODULES } from './registry'
import { useWorkspace } from './WorkspaceContext'

interface Item { id: string; group: string; label: string; sub?: string; icon?: React.ReactNode; right?: string; run: () => void }

/** Ctrl+K / `/` palette · searches the adapter (products, customers), live ledgers (orders, invoices), modules, settings and actions. */
export function CommandPalette() {
  const t = useT()
  const erp = useErp()
  const theme = useTheme()
  const { policies } = usePolicies()
  const { paletteOpen, setPaletteOpen, open, openDrawer, layout: api } = useWorkspace()
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const dq = useDebounced(q, 120)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const isTop = useOverlayStack('palette', paletteOpen)
  useEscape(() => setPaletteOpen(false), paletteOpen, isTop)
  const prods = useProductSearch(dq, 8, paletteOpen && dq.length >= 2)
  const custs = useCustomerSearch(dq, 6, paletteOpen && dq.length >= 2)
  const orders = useOrders()
  const sales = useRecentSales(300)
  useEffect(() => { if (paletteOpen) { setQ(''); setHi(0); window.setTimeout(() => inputRef.current?.focus(), 20) } }, [paletteOpen])

  const items = useMemo<Item[]>(() => {
    const s = dq.trim().toLowerCase()
    const out: Item[] = []
    const close = () => setPaletteOpen(false)
    const mods = MODULES.filter((m) => m.id !== 'bot' && (!m.permission || erp.can(m.permission)) && (!m.feature || policies.features[m.feature] !== false))
    for (const m of mods) { const label = t(`nav.${m.id}`, m.title); if (!s || `${label} ${m.keywords ?? ''}`.toLowerCase().includes(s)) out.push({ id: `m-${m.id}`, group: 'Go to', label, sub: m.keywords, icon: m.icon, run: () => { open(m.id); close() } }) }
    const actions: Item[] = [
      { id: 'a-open', group: 'Actions', label: erp.gateOpen ? 'Close the shop (end shift)' : 'Open the shop (start shift)', icon: <Zap size={15} />, run: () => { open('shift'); close() } },
      { id: 'a-sale', group: 'Actions', label: 'New sale', icon: <Receipt size={15} />, run: () => { open('pos'); close() } },
      { id: 'a-demand', group: 'Actions', label: 'New demand note', icon: <Zap size={15} />, run: () => { open('demand', { new: '1' }); close() } },
      { id: 'a-product', group: 'Actions', label: 'New product', icon: <Package size={15} />, run: () => { open('products', { new: '1' }); close() } },
      { id: 'a-customer', group: 'Actions', label: 'New customer', icon: <Contact size={15} />, run: () => { open('customers', { new: '1' }); close() } },
      { id: 'a-stocktake', group: 'Actions', label: 'Start stock take', icon: <Zap size={15} />, run: () => { open('products', { tab: 'stocktake' }); close() } },
      { id: 'a-offline', group: 'Actions', label: erp.online ? 'Simulate offline' : 'Go back online', icon: <Zap size={15} />, run: () => { erp.setOnline(!erp.online); close() } },
      { id: 'a-dock', group: 'Actions', label: api.layout.dock.open ? 'Hide right dock' : 'Show right dock', icon: <Zap size={15} />, run: () => { api.dock({ open: !api.layout.dock.open }); close() } },
      { id: 'a-reset-layout', group: 'Actions', label: 'Reset workspace layout', icon: <Zap size={15} />, run: () => { api.reset(); close() } },
    ]
    for (const a of actions) if (!s || a.label.toLowerCase().includes(s)) out.push(a)
    if (s) {
      const toks = s.split(/\s+/).filter(Boolean); const has = (hay: string) => toks.every((tk) => hay.toLowerCase().includes(tk))
      for (const s of theme.skins) if (has(`skin ${s.name} ${s.label}`)) out.push({ id: `skin-${s.id}`, group: 'Settings', label: `Skin: ${s.name}`, sub: s.label, icon: <Settings size={15} />, run: () => { theme.setSkin(s.id); close() } })
      for (const id of SHELL_IDS) if (has(`shell ${SHELLS[id].name} ${SHELLS[id].label}`)) out.push({ id: `shell-${id}`, group: 'Settings', label: `Shell: ${SHELLS[id].name}`, icon: <Settings size={15} />, run: () => { theme.setShell(id); close() } })
      for (const [key, label] of [['policies', 'Policies & thresholds'], ['tax', 'Tax profile & fiscalization'], ['fees', 'Marketplace fees'], ['labels', 'Labels & terminology'], ['roles', 'Roles & Hidden Sensitive Fields'], ['company', 'Company, branches & terminals'], ['data', 'Data interpretation & seed'], ['features', 'Modules & channels'], ['ai', 'AI & agents'], ['security', 'Security & devices'], ['backup', 'Backup & restore']] as const) if (has(`setting power panel ${label}`)) out.push({ id: `pp-${key}`, group: 'Settings', label: `Power Panel → ${label}`, icon: <Settings size={15} />, run: () => { open('power', { section: key }); close() } })
      for (const p of prods.data ?? []) out.push({ id: `p-${p.sku}`, group: 'Products', label: p.name, sub: `${p.sku} · ${p.brand || p.category} · rack ${p.rack || '—'}`, right: fmtPKR(p.retail), icon: <Package size={15} />, run: () => { open('products', { sku: p.sku }, { drawer: { kind: 'item360', props: { sku: p.sku } } }); close() } })
      for (const c of custs.data ?? []) out.push({ id: `c-${c.id}`, group: 'Customers', label: c.company ?? c.name, sub: `${c.phone} · ${c.city} · ${c.type}`, right: c.khataBalance ? `Khata ${fmtPKR(c.khataBalance)}` : undefined, icon: <Contact size={15} />, run: () => { open('customers', { id: c.id }, { drawer: { kind: 'customer360', props: { id: c.id } } }); close() } })
      for (const o of orders.filter((o) => `${o.id} ${o.customerName} ${o.externalRef ?? ''} ${o.trackingNo ?? ''}`.toLowerCase().includes(s)).slice(0, 5)) out.push({ id: `o-${o.id}`, group: 'Orders', label: `${o.id} · ${o.customerName}`, sub: `${o.channel} · ${o.stage}`, right: fmtPKR(o.total), icon: <PackageCheck size={15} />, run: () => { open('orders', { id: o.id }, { drawer: { kind: 'order', props: { id: o.id } } }); close() } })
      for (const sl of sales.filter((x) => `${x.no} ${x.customerName} ${x.tmpNo ?? ''}`.toLowerCase().includes(s)).slice(0, 5)) out.push({ id: `s-${sl.id}`, group: 'Invoices', label: `${sl.no} · ${sl.customerName}`, sub: `${sl.type} · ${sl.status}`, right: fmtPKR(sl.total), icon: <Receipt size={15} />, run: () => { openDrawer('sale', { id: sl.id }); close() } })
    }
    return out.slice(0, 60)
  }, [dq, erp, policies.features, prods.data, custs.data, orders, sales, t, open, openDrawer, setPaletteOpen, theme, api])
  useEffect(() => { setHi(0) }, [items.length, dq])
  useEffect(() => { listRef.current?.querySelector<HTMLElement>(`[data-i="${hi}"]`)?.scrollIntoView({ block: 'nearest' }) }, [hi])
  if (!paletteOpen) return null
  const onKey = (e: React.KeyboardEvent) => { if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(items.length - 1, h + 1)) } else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)) } else if (e.key === 'Enter') { e.preventDefault(); items[hi]?.run() } }
  let lastGroup = ''
  return createPortal(
    <div className="fixed inset-0 z-[85] flex items-start justify-center pt-[12vh] px-3" role="dialog" aria-modal="true" aria-label="Command palette" data-testid="palette">
      <div className="absolute inset-0 bg-black/40" onMouseDown={() => setPaletteOpen(false)} />
      <div className="relative w-full max-w-2xl card shadow-hbc-lg overflow-hidden">
        <div className="flex items-center gap-2 px-3 border-b border-line">
          <ArrowRight size={16} className="text-muted" />
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder={t('a.searchAll', 'Search products, customers, orders, settings, actions…')} className="flex-1 bg-transparent outline-none py-3 text-sm" data-testid="palette-input" />
          {(prods.isFetching || custs.isFetching) && <span className="text-2xs text-muted">searching…</span>}
          <kbd className="kbd">Esc</kbd>
        </div>
        <div ref={listRef} className="max-h-[60vh] overflow-y-auto py-1">
          {items.length === 0 && <div className="p-6 text-center text-sm text-muted">{dq.length < 2 ? 'Type at least 2 characters to search records' : t('m.noResults')}</div>}
          {items.map((it, i) => { const head = it.group !== lastGroup; lastGroup = it.group; return (
            <div key={it.id}>
              {head && <div className="label px-3 pt-2 pb-1">{it.group}</div>}
              <button type="button" data-i={i} data-testid="palette-item" onMouseEnter={() => setHi(i)} onClick={it.run} className={cx('w-full flex items-center gap-2.5 px-3 py-1.5 text-start text-sm', hi === i && 'bg-primary/10')}>
                <span className="text-muted shrink-0 w-5 inline-flex justify-center">{it.icon}</span>
                <span className="flex-1 min-w-0"><span className="block truncate">{it.label}</span>{it.sub && <span className="block text-xs text-muted truncate num">{it.sub}</span>}</span>
                {it.right && <Num className="text-xs text-muted shrink-0">{it.right}</Num>}
                {hi === i && <kbd className="kbd">↵</kbd>}
              </button>
            </div>) })}
        </div>
      </div>
    </div>,
    document.body,
  )
}
