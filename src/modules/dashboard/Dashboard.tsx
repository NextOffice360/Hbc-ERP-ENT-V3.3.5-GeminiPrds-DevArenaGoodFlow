import { useMemo } from 'react'
import { AlertTriangle, Bot, ClipboardList, Contact, DoorOpen, Package, PackageCheck, Receipt, ShieldCheck, TrendingUp, Wallet } from 'lucide-react'
import { cx, fmtCompact, fmtPKR, fmtRelative } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp, useRecentAudit } from '@/services/ErpContext'
import { useDemands, useOrdersByStage, usePendingApprovals, useProductsLive, useCustomersLive, useSalesSince, useSuggestions, useCashMovements, useLive } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import { ActionButton, Badge, PKR } from '@/components/primitives'
import { BlockGrid, Gauge, KpiStatCard, Page, SegmentedBar, useHiddenField, type BlockSpec } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'
import { ORDER_STAGES } from '@/services/schemas'

/** Owner dashboard · every number is a click-through filter (show, don't tell). Blocks are draggable, dockable, hideable. */
export default function Dashboard() {
  const t = useT()
  const erp = useErp()
  const { policies } = usePolicies()
  const { open, openDrawer } = useWorkspace()
  const hidden = useHiddenField()
  const dayStart = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() }, [])
  const sales14 = useSalesSince(dayStart - 13 * 86400000)
  const today = useMemo(() => sales14.filter((s) => s.ts >= dayStart && s.type === 'sale' && s.status === 'completed'), [sales14, dayStart])
  const yesterday = useMemo(() => sales14.filter((s) => s.ts >= dayStart - 86400000 && s.ts < dayStart && s.type === 'sale' && s.status === 'completed'), [sales14, dayStart])
  const products = useProductsLive()
  const customers = useCustomersLive()
  const approvals = usePendingApprovals()
  const demands = useDemands()
  const byStage = useOrdersByStage()
  const suggestions = useSuggestions('open')
  const audit = useRecentAudit(12)
  const cash = useCashMovements(erp.openShift?.id ?? null)
  const revenue = today.reduce((a, s) => a + s.total, 0)
  const revYest = yesterday.reduce((a, s) => a + s.total, 0)
  const profit = today.reduce((a, s) => a + s.lines.reduce((x, l) => x + (l.price - l.cost) * l.qty - l.discount, 0), 0)
  const byMethod = useMemo(() => { const m: Record<string, number> = {}; for (const s of today) for (const p of s.payments) m[p.method] = (m[p.method] ?? 0) + p.amount; return m }, [today])
  const low = products.filter((p) => p.status === 'ACTIVE' && Object.values(p.stock).reduce((a, b) => a + b, 0) <= (p.reorderLevel || policies.inventory.lowStockThreshold))
  const out = low.filter((p) => Object.values(p.stock).reduce((a, b) => a + b, 0) <= 0)
  const khataTop = [...customers].filter((c) => c.khataBalance > 0).sort((a, b) => b.khataBalance - a.khataBalance).slice(0, 6)
  const overdue = customers.reduce((a, c) => a + c.aging.b61 + c.aging.b90, 0)
  const openDemands = demands.filter((d) => d.status === 'open')
  const shiftSum = useLive(() => (erp.openShift ? erp.commands.shifts.summary(erp.openShift.id) : Promise.resolve(null)), [erp.openShift?.id, today.length, cash.length], null as Awaited<ReturnType<typeof erp.commands.shifts.summary>> | null)
  const expectedCash = shiftSum?.expectedCash ?? (erp.openShift?.openingFloat ?? 0)
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => { const s = dayStart - (13 - i) * 86400000; const e = s + 86400000; const rows = sales14.filter((x) => x.ts >= s && x.ts < e && x.type === 'sale' && x.status === 'completed'); return { s, total: rows.reduce((a, x) => a + x.total, 0), n: rows.length } }), [sales14, dayStart])
  const max = Math.max(1, ...days.map((d) => d.total))
  const topSellers = useMemo(() => { const m = new Map<string, { name: string; qty: number; rev: number }>(); for (const s of sales14) if (s.type === 'sale' && s.status === 'completed') for (const l of s.lines) { const r = m.get(l.sku) ?? { name: l.name, qty: 0, rev: 0 }; r.qty += l.qty; r.rev += l.qty * l.price - l.discount; m.set(l.sku, r) } return [...m.entries()].sort((a, b) => b[1].rev - a[1].rev).slice(0, 7) }, [sales14])

  const blocks: BlockSpec[] = [
    { id: 'today', title: t('dash.today', 'Today at the counter'), icon: <Receipt size={14} />, span: 2, frame: { live: 'newOrder' }, render: () => (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <KpiStatCard label={t('dash.sales', 'Sales')} value={<Money v={revenue} />} sub={`${today.length} bills`} delta={revYest ? ((revenue - revYest) / revYest) * 100 : undefined} tone="success" quickView={{ title: `Today's invoices · ${today.length}`, subtitle: `${fmtPKR(revenue)} across ${today.length} bills`, render: () => <div className="flex flex-col gap-1 text-sm">{today.length === 0 && <span className="text-muted text-xs">No invoices yet today</span>}{[...today].sort((a, b) => b.ts - a.ts).map((s) => <button key={s.id} type="button" onClick={() => openDrawer('sale', { id: s.id })} className="flex items-center gap-3 px-2 py-1.5 rounded-hbc-sm hover:bg-surface-2 text-start"><Num className="font-medium w-24">{s.no}</Num><span className="flex-1 truncate">{s.customerName}</span><span className="text-xs text-muted num">{s.lines.length} lines · {s.payments.map((p) => p.method).join('+')}</span><PKR value={s.total} className="font-medium" /></button>)}</div> }} onClick={() => open('sales', { range: 'today' })} testId="kpi-sales" />
        <KpiStatCard label={t('dash.profit', 'Gross profit')} value={<Money v={profit} />} sub={revenue ? `${((profit / revenue) * 100).toFixed(1)} % of sales` : '—'} hidden={hidden('profit')} onClick={() => open('reports', { tab: 'profit' })} />
        <KpiStatCard label="Cash" value={<Money v={byMethod.cash ?? 0} />} sub={`Wallets ${fmtCompact((byMethod.jazzcash ?? 0) + (byMethod.easypaisa ?? 0) + (byMethod.raast ?? 0))} · Card ${fmtCompact(byMethod.card ?? 0)}`} onClick={() => open('shift')} />
        <KpiStatCard label="Khata sales" value={<Money v={byMethod.khata ?? 0} />} sub={`${today.filter((s) => s.payments.some((p) => p.method === 'khata')).length} invoices on credit`} tone="warning" onClick={() => open('customers', { filter: 'khata' })} />
      </div>) },
    { id: 'gate', title: t('dash.gate', 'Shop status'), icon: <DoorOpen size={14} />, render: () => (
      <div className="flex items-center gap-3">
        <Gauge value={erp.gateOpen ? expectedCash : 0} max={Math.max(expectedCash, (erp.openShift?.openingFloat ?? 0) * 3, 1)} label="cash" tone={erp.gateOpen ? 'success' : 'danger'} />
        <div className="flex-1 min-w-0 text-sm">
          <div className="font-medium">{erp.gateOpen ? t('gate.open') : t('gate.closed')}</div>
          {erp.openShift ? <div className="text-xs text-muted">Since {fmtRelative(erp.openShift.openedAt)} · {erp.openShift.openedBy.split(' (')[0]} · float <PKR value={erp.openShift.openingFloat} /></div> : <div className="text-xs text-muted">Sales, returns, collections and dispatch are blocked.</div>}
          <div className="text-xs mt-1">Expected cash in drawer: <PKR value={erp.gateOpen ? expectedCash : 0} className="font-semibold" /></div>
          <button type="button" onClick={() => open('shift')} className={cx('btn btn-sm mt-2', erp.gateOpen ? 'btn-outline' : 'btn-primary')} data-testid="dash-gate-btn">{erp.gateOpen ? 'Shift desk / close' : t('a.openShop')}</button>
        </div>
      </div>) },
    { id: 'trend', title: t('dash.trend', '14-day sales'), icon: <TrendingUp size={14} />, render: () => (
      <div className="flex items-end gap-1 h-28">{days.map((d) => <button key={d.s} type="button" title={`${new Date(d.s).toDateString()} · ${fmtPKR(d.total)} · ${d.n} bills`} onClick={() => open('sales', { day: String(d.s) })} className="flex-1 flex flex-col items-center gap-1 group"><span className="w-full rounded-t bg-primary/70 group-hover:bg-primary transition-all" style={{ height: `${Math.max(3, (d.total / max) * 96)}px` }} /><span className="text-2xs text-muted num">{new Date(d.s).getDate()}</span></button>)}</div>) },
    { id: 'orders', title: t('dash.orders', 'Order pipeline'), icon: <PackageCheck size={14} />, frame: { live: byStage.new.length ? 'newOrder' : false }, render: () => (
      <div className="flex flex-col gap-2"><SegmentedBar parts={ORDER_STAGES.filter((s) => s !== 'delivered' && s !== 'rma').map((s) => ({ value: byStage[s].length, tone: s === 'new' ? 'info' : s === 'dispatched' ? 'success' : s === 'packed' ? 'accent' : 'primary', label: s }))} /><div className="grid grid-cols-4 gap-1">{(['new', 'allocated', 'warehouse', 'dispatched'] as const).map((s) => <button key={s} type="button" onClick={() => open('orders', { stage: s })} className="panel p-2 text-center hover:border-primary/40"><Num className="text-lg font-semibold block">{byStage[s].length}</Num><span className="text-2xs text-muted capitalize">{s}</span></button>)}</div>{byStage.rma.length > 0 && <Badge tone="danger">{byStage.rma.length} in RMA</Badge>}</div>) },
    { id: 'stock', title: t('dash.stock', 'Stock alerts'), icon: <Package size={14} />, frame: { live: out.length ? 'stockout' : false, tone: 'warn', empty: low.length === 0, emptyLabel: 'Nothing low or out of stock' }, render: () => (
      <div className="flex flex-col gap-1 text-sm"><div className="flex gap-2 mb-1"><Badge tone="danger" dot>{out.length} out</Badge><Badge tone="warning" dot>{low.length - out.length} low</Badge><button type="button" onClick={() => open('products', { filter: 'low' })} className="text-xs text-primary ms-auto hover:underline">Open list</button></div>{low.slice(0, 6).map((p) => <button key={p.sku} type="button" onClick={() => openDrawer('item360', { sku: p.sku })} className="flex items-center gap-2 text-start hover:bg-surface-2 rounded px-1 py-0.5"><span className="truncate flex-1 text-xs">{p.name}</span><Num className={cx('text-xs font-semibold', Object.values(p.stock).reduce((a, b) => a + b, 0) <= 0 ? 'text-danger' : 'text-warning')}>{Object.values(p.stock).reduce((a, b) => a + b, 0)}</Num>{p.incoming > 0 && <Badge tone="info" className="!text-2xs">+{p.incoming} incoming</Badge>}</button>)}{low.length === 0 && <span className="text-xs text-muted">All items above reorder level</span>}</div>) },
    { id: 'approvals', title: t('dash.approvals', 'Waiting for approval'), icon: <ShieldCheck size={14} />, frame: { live: approvals.length ? 'approval' : false, tone: 'warn', empty: approvals.length === 0, emptyLabel: 'Nothing pending' }, render: () => (
      <div className="flex flex-col gap-1.5 text-sm">{approvals.length === 0 && <span className="text-xs text-muted">Nothing pending</span>}{approvals.slice(0, 5).map((a) => <div key={a.id} className="flex items-center gap-2"><button type="button" onClick={() => open('approvals', { id: a.id })} className="flex-1 min-w-0 text-start"><span className="block truncate text-xs font-medium">{a.title}</span><span className="block text-2xs text-muted">{a.by.split(' (')[0]} · {fmtRelative(a.ts)}</span></button>{erp.can('approvals.resolve') && <><ActionButton size="sm" variant="success" onClick={() => erp.commands.approvals.resolve(a.id, 'approved')} successLabel="✓">OK</ActionButton><ActionButton size="sm" variant="ghost" onClick={() => erp.commands.approvals.resolve(a.id, 'rejected')} successLabel="✓">✕</ActionButton></>}</div>)}{approvals.length > 5 && <button type="button" onClick={() => open('approvals')} className="text-xs text-primary self-start">+{approvals.length - 5} more</button>}</div>) },
    { id: 'khata', title: t('dash.khata', 'Khata watch'), icon: <Contact size={14} />, render: () => (
      <div className="flex flex-col gap-1 text-sm"><div className="flex items-center gap-2 text-xs mb-1"><span className="text-muted">Receivable</span><PKR value={customers.reduce((a, c) => a + Math.max(0, c.khataBalance), 0)} className="font-semibold" /><span className="text-muted ms-2">Over 60 days</span><PKR value={overdue} className="font-semibold text-danger" /></div>{khataTop.map((c) => <button key={c.id} type="button" onClick={() => openDrawer('customer360', { id: c.id })} className="flex items-center gap-2 text-start hover:bg-surface-2 rounded px-1 py-0.5"><span className="truncate flex-1 text-xs">{c.company ?? c.name}</span><PKR value={c.khataBalance} className={cx('text-xs font-medium', c.creditLimit && c.khataBalance > c.creditLimit && 'text-danger')} />{c.creditLimit > 0 && <span className="w-14 h-1.5 rounded-full bg-line overflow-hidden"><span className={cx('block h-full', c.khataBalance > c.creditLimit ? 'bg-danger' : 'bg-warning')} style={{ width: `${Math.min(100, (c.khataBalance / c.creditLimit) * 100)}%` }} /></span>}</button>)}</div>) },
    { id: 'demands', title: t('dash.demands', 'Open demand notes'), icon: <ClipboardList size={14} />, frame: { empty: openDemands.length === 0, emptyLabel: 'No open demand notes' }, render: () => (
      <div className="flex flex-col gap-1 text-sm">{openDemands.length === 0 && <span className="text-xs text-muted">No open demands</span>}{openDemands.slice(0, 6).map((d) => <button key={d.id} type="button" onClick={() => openDrawer('demand', { id: d.id })} className="flex items-center gap-2 text-start hover:bg-surface-2 rounded px-1 py-0.5"><span className="truncate flex-1 text-xs">{d.customerName}</span><span className="text-2xs text-muted num">{d.lines.length} lines · {fmtRelative(d.createdAt)}</span>{d.advance > 0 && <Badge tone="success" className="!text-2xs">adv {fmtCompact(d.advance)}</Badge>}</button>)}<button type="button" onClick={() => open('purchasing', { tab: 'reorder' })} className="btn btn-outline btn-sm self-start mt-1">Build purchase orders</button></div>) },
    { id: 'ai', title: t('dash.ai', 'AI findings'), icon: <Bot size={14} />, frame: { live: suggestions.length ? 'aiDraft' : false, empty: suggestions.length === 0, emptyLabel: 'No open findings' }, render: () => (
      <div className="flex flex-col gap-1 text-sm">{suggestions.length === 0 && <div className="flex items-center gap-2 text-xs text-muted">No open findings <ActionButton size="sm" variant="outline" onClick={() => erp.commands.ai.runAll('manual')}>Run agents now</ActionButton></div>}{suggestions.slice(0, 5).map((s) => <button key={s.id} type="button" onClick={() => open('ai', { id: s.id })} className="flex items-start gap-2 text-start hover:bg-surface-2 rounded px-1 py-0.5"><AlertTriangle size={12} className={cx('mt-0.5 shrink-0', s.severity === 'danger' ? 'text-danger' : s.severity === 'warning' ? 'text-warning' : 'text-info')} /><span className="min-w-0"><span className="block truncate text-xs">{s.title}</span><span className="block text-2xs text-muted truncate">{s.agentId} · {s.detail}</span></span></button>)}</div>) },
    { id: 'top', title: t('dash.top', 'Top sellers · 14 days'), icon: <TrendingUp size={14} />, render: () => (
      <div className="flex flex-col gap-1">{topSellers.map(([sku, r]) => <button key={sku} type="button" onClick={() => openDrawer('item360', { sku })} className="flex items-center gap-2 text-start hover:bg-surface-2 rounded px-1 py-0.5 text-xs"><span className="truncate flex-1">{r.name}</span><Num className="text-muted">{r.qty} pcs</Num><PKR value={r.rev} compact className="font-medium" /></button>)}</div>) },
    { id: 'activity', title: t('dash.activity', 'Recent activity'), icon: <Wallet size={14} />, render: () => (
      <div className="flex flex-col gap-1 text-xs">{audit.map((a) => <div key={a.id} className="flex items-center gap-2"><span className="truncate flex-1"><b className="font-medium">{a.action}</b> <span className="text-muted">{a.entityId ?? a.entity}</span></span><span className="text-2xs text-muted num shrink-0">{a.user.split(' (')[0]} · {fmtRelative(a.ts)}</span></div>)}<button type="button" onClick={() => open('audit')} className="text-primary self-start mt-1">Full audit log</button></div>) },
  ]
  return (
    <Page ai={{ screen: 'dashboard', title: 'Dashboard' }} title={<>{t(greetingKey(), greeting())}, {erp.session.userName.split(' (')[0]}</>} sub={`${policies.company.name} · ${new Date().toDateString()} · branch ${erp.session.branchId}`} right={<><button type="button" onClick={() => open('pos')} className="btn btn-primary btn-sm">New sale</button><button type="button" onClick={() => open('demand', { new: '1' })} className="btn btn-outline btn-sm">Demand note</button></>} testId="dashboard">
      <BlockGrid area="dashboard" blocks={blocks} cols={3} />
    </Page>
  )
}
const Money = ({ v }: { v: number }) => <Num>{fmtPKR(v)}</Num>
function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening' }
function greetingKey() { const h = new Date().getHours(); return h < 12 ? 'dash.morning' : h < 17 ? 'dash.afternoon' : 'dash.evening' }
