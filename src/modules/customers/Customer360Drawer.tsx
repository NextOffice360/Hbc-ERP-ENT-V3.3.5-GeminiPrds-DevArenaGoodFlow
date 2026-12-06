import { useMemo, useState } from 'react'
import { WhatsAppIcon } from '@/components/shared/BrandIcons'
import { MessageCircle, Pencil, Receipt, Wallet } from 'lucide-react'
import { cx, fmtDateTime, fmtPKR, fmtRelative, waNumber } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useCustomerLive, useKhata, useLoyaltyTxns, useOrders, useRecentSales, useCommissions, useDemands, usePDCs } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import { ActionButton, Badge, ContactActionPopover, CopyableValue, PKR, QuickViewDrawer, Tabs, useToast } from '@/components/primitives'
import { Dl, PrintBar, SegmentedBar, Section } from '@/components/shared'
import { useWorkspace } from '@/shell/WorkspaceContext'
import { CustomerForm } from './CustomerForm'
import { CollectModal } from './CollectModal'
import { PdcRegister } from './PdcRegister'

/** Customer 360° (UF-03): balance & aging, statement with running balance, invoices, orders, demands, loyalty, PDCs, commissions, actions. */
export default function Customer360Drawer({ id, tab, open, onClose, index }: { id: string; tab?: string; open: boolean; onClose: () => void; index?: number }) {
  const t = useT()
  const erp = useErp()
  const toast = useToast()
  const { policies } = usePolicies()
  const { openDrawer, open: openRoute } = useWorkspace()
  const c = useCustomerLive(id)
  const khata = useKhata(id)
  const loyalty = useLoyaltyTxns(id)
  const pdcs = usePDCs(id)
  const sales = useRecentSales(800)
  const orders = useOrders()
  const demands = useDemands()
  const commissions = useCommissions(c?.type === 'mechanic' ? id : undefined)
  const [active, setActive] = useState(tab ?? 'overview')
  const [edit, setEdit] = useState(false)
  const [collect, setCollect] = useState(false)
  const mySales = useMemo(() => sales.filter((s) => s.customerId === id), [sales, id])
  const myOrders = useMemo(() => orders.filter((o) => o.customerId === id), [orders, id])
  const myDemands = useMemo(() => demands.filter((d) => d.customerId === id), [demands, id])
  const statement = useMemo(() => { const asc = [...khata].sort((a, b) => a.ts - b.ts); let run = 0; return asc.map((e) => { run += e.amount; return { ...e, run } }).reverse() }, [khata])
  const statementText = useMemo(() => c ? [`${policies.company.name} · Statement of account`, `${c.company ?? c.name} · ${c.phone}`, `Balance: ${fmtPKR(c.khataBalance)} · as of ${fmtDateTime(Date.now())}`, '-'.repeat(42), ...statement.slice(0, 40).map((e) => `${fmtDateTime(e.ts)}  ${e.type.padEnd(11)} ${e.ref ?? ''}`.padEnd(42) + `${e.amount > 0 ? '+' : ''}${fmtPKR(e.amount, { symbol: false })}  bal ${fmtPKR(e.run, { symbol: false })}`), '-'.repeat(42), policies.khata.statementIncludesRaastQr ? `Pay via Raast: ${policies.pos.raastMerchantId || 'merchant id pending'}` : ''].join('\n') : '', [c, statement, policies])
  if (!c) return <QuickViewDrawer open={open} onClose={onClose} index={index} title={id}><div className="text-sm text-muted">Customer not found.</div></QuickViewDrawer>
  const limitPct = c.creditLimit > 0 ? (c.khataBalance / c.creditLimit) * 100 : 0
  const remind = () => { const msg = (policies.messaging.templates.reminder ?? '').replace('{name}', c.name).replace('{balance}', String(c.khataBalance)).replace('{link}', `${window.location.origin}/#/portal/customer/${c.id}`).replace('{company}', policies.company.name); window.open(`https://wa.me/${waNumber(c.phone)}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener'); toast({ kind: 'info', title: 'Reminder opened in WhatsApp' }) }
  return (
    <>
      <QuickViewDrawer open={open} onClose={onClose} index={index} width="lg" title={<span className="flex items-center gap-2"><span className="truncate">{c.company ?? c.name}</span><Badge tone={c.type === 'wholesale' ? 'primary' : c.type === 'vip' ? 'accent' : c.type === 'mechanic' ? 'info' : 'neutral'}>{c.type}</Badge>{c.registered && <Badge tone="info">registered</Badge>}</span>} subtitle={<span className="flex items-center gap-2 flex-wrap"><CopyableValue value={c.id} kind="id" /><ContactActionPopover phone={c.phone} name={c.name} email={c.email} recordRef={c.id} /><span className="text-muted">{c.city}</span>{c.referralCode && <CopyableValue value={c.referralCode} kind="id" />}</span>}
        headerActions={<span className="flex gap-1">{erp.can('customers.edit') && <button type="button" onClick={() => setEdit(true)} className="btn btn-ghost btn-icon-sm" title="Edit"><Pencil size={15} /></button>}<button type="button" onClick={() => openRoute('pos')} className="btn btn-ghost btn-icon-sm" title="New sale"><Receipt size={15} /></button></span>}
        footer={<><ActionButton size="sm" icon={<Wallet size={13} />} disabled={!erp.can('khata.collect')} onClick={() => setCollect(true)}>Collect payment</ActionButton><button type="button" onClick={remind} disabled={!c.phone || c.khataBalance <= 0} className="btn btn-outline btn-sm gap-1.5" data-testid="cust-whatsapp-btn"><WhatsAppIcon size={15} /> WhatsApp reminder</button><span className="flex-1" /><PrintBar doc="statement" docId={c.id} title={`Statement ${c.company ?? c.name}`} text={statementText} compact /></>}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
          <div className="panel p-2"><div className="label">{t('f.khata')}</div><PKR value={c.khataBalance} className={cx('text-lg font-semibold', c.khataBalance > 0 && 'text-warning', c.creditLimit && c.khataBalance > c.creditLimit && 'text-danger')} />{c.creditLimit > 0 && <div className="text-2xs text-muted num">{limitPct.toFixed(0)} % of {fmtPKR(c.creditLimit)}</div>}</div>
          <div className="panel p-2"><div className="label">Advance held</div><PKR value={c.advanceBalance} className="text-lg font-semibold" /></div>
          <div className="panel p-2"><div className="label">Points</div><Num className="text-lg font-semibold">{c.loyaltyPoints}</Num><div className="text-2xs text-muted">= {fmtPKR(c.loyaltyPoints * policies.loyalty.rsPerPoint)}</div></div>
          <div className="panel p-2"><div className="label">Lifetime</div><PKR value={mySales.filter((s) => s.type === 'sale' && s.status === 'completed').reduce((a, s) => a + s.total, 0)} className="text-lg font-semibold" /><div className="text-2xs text-muted">{mySales.length} documents</div></div>
        </div>
        <SegmentedBar className="mb-3" parts={[{ value: c.aging.b0, tone: 'success', label: '0–30' }, { value: c.aging.b31, tone: 'info', label: '31–60' }, { value: c.aging.b61, tone: 'warning', label: '61–90' }, { value: c.aging.b90, tone: 'danger', label: '90+' }]} />
        <Tabs size="sm" hideEmpty active={active} onChange={setActive} tabs={[{ id: 'overview', label: 'Overview', keep: true }, { id: 'statement', label: 'Statement', count: khata.length }, { id: 'sales', label: 'Invoices', count: mySales.length }, { id: 'orders', label: 'Orders', count: myOrders.length }, { id: 'pdc', label: 'Cheques', count: pdcs.length }, { id: 'loyalty', label: 'Loyalty', count: loyalty.length }, ...(c.type === 'mechanic' ? [{ id: 'commission', label: 'Commission', count: commissions.length }] : [])]} className="mb-3" />
        {active === 'overview' && <div className="flex flex-col gap-3 text-sm"><Dl rows={[['Contact', c.name], ['Email', c.email], ['CNIC', c.cnic], ['NTN', c.ntn], ['Vehicles', [c.vehicle, ...c.vehicles].filter(Boolean).join(', ')], ['Address', c.address], ['Since', fmtDateTime(c.createdAt)], ['Open demands', String(myDemands.filter((d) => d.status === 'open').length)]]} /><Section title={'Last-sold prices (used as "custom" tier at the counter)'} collapsible className="gap-1"><div className="flex flex-wrap gap-1">{Object.entries(c.lastSold).slice(0, 12).map(([sku, px]) => <button key={sku} type="button" onClick={() => openDrawer('item360', { sku })} className="chip bg-surface-2 hover:bg-primary/10 num">{sku} · {fmtPKR(px)}</button>)}{Object.keys(c.lastSold).length === 0 && <span className="text-xs text-muted">No purchases yet</span>}</div></Section></div>}
        {active === 'statement' && <div className="text-xs">{statement.length === 0 && <div className="text-muted p-4 text-center">No khata entries</div>}{statement.map((e) => <div key={e.id} className="flex items-center gap-2 py-1 border-b border-line/50"><Num className="text-muted w-28">{fmtDateTime(e.ts)}</Num><Badge tone={e.amount > 0 ? 'warning' : 'success'} className="!text-2xs w-20 justify-center">{e.type.replace('_', ' ')}</Badge><span className="flex-1 truncate">{e.ref ? <Num>{e.ref}</Num> : null}{e.note ? <span className="text-muted"> · {e.note}</span> : null}{e.method ? <span className="text-muted"> · {e.method}</span> : null}</span><Num className={cx('w-24 text-end font-medium', e.amount > 0 ? 'text-warning' : 'text-success')}>{e.amount > 0 ? '+' : ''}{fmtPKR(e.amount)}</Num><Num className="w-24 text-end text-muted">{fmtPKR(e.run)}</Num></div>)}</div>}
        {active === 'sales' && <div className="text-xs">{mySales.map((s) => <button key={s.id} type="button" onClick={() => openDrawer('sale', { id: s.id })} className="w-full flex items-center gap-2 py-1 border-b border-line/50 hover:bg-surface-2 text-start"><Num className="font-medium w-28">{s.no}</Num><Badge className="!text-2xs">{s.type}</Badge><span className="flex-1 truncate text-muted">{s.lines.length} items · {s.payments.map((p) => p.method).join('+')}</span><Num className="text-muted">{fmtRelative(s.ts)}</Num><PKR value={s.total} className="w-24 text-end font-medium" /></button>)}</div>}
        {active === 'orders' && <div className="text-xs">{myOrders.length === 0 && <div className="text-muted p-4 text-center">No orders</div>}{myOrders.map((o) => <button key={o.id} type="button" onClick={() => openDrawer('order', { id: o.id })} className="w-full flex items-center gap-2 py-1 border-b border-line/50 hover:bg-surface-2 text-start"><Num className="font-medium w-24">{o.id}</Num><Badge tone="info" className="!text-2xs">{o.channel}</Badge><Badge className="!text-2xs">{o.stage}</Badge><span className="flex-1" /><PKR value={o.total} className="font-medium" /></button>)}</div>}
        {active === 'pdc' && <PdcRegister customerId={c.id} />}
        {active === 'loyalty' && <div className="text-xs"><div className="flex gap-2 mb-2"><ActionButton size="sm" variant="outline" onClick={() => erp.commands.marketing.adjustLoyalty(c.id, 100, 'Goodwill')}>+100 goodwill</ActionButton></div>{loyalty.map((l) => <div key={l.id} className="flex items-center gap-2 py-1 border-b border-line/50"><Num className="text-muted w-28">{fmtDateTime(l.ts)}</Num><span className="flex-1">{l.reason}</span><Num className={l.points > 0 ? 'text-success' : 'text-danger'}>{l.points > 0 ? '+' : ''}{l.points}</Num></div>)}</div>}
        {active === 'commission' && <div className="text-xs flex flex-col gap-2"><div className="flex items-center gap-2"><span>Held {fmtPKR(commissions.filter((x) => x.status === 'held').reduce((a, x) => a + x.amount, 0))} · released {fmtPKR(commissions.filter((x) => x.status === 'released').reduce((a, x) => a + x.amount, 0))}</span><span className="flex-1" /><ActionButton size="sm" disabled={!commissions.some((x) => x.status === 'released')} disabledReason="Nothing released" onClick={async () => { const n = await erp.commands.marketing.payCommission(c.id); toast({ kind: 'success', title: `Paid ${fmtPKR(n)} commission` }) }}>Pay released</ActionButton></div>{commissions.map((x) => <div key={x.id} className="flex items-center gap-2 py-1 border-b border-line/50"><Num className="text-muted w-28">{fmtDateTime(x.ts)}</Num><Badge className="!text-2xs">{x.status}</Badge><span className="flex-1 num">{x.saleId}</span><PKR value={x.amount} /></div>)}</div>}
      </QuickViewDrawer>
      <CustomerForm open={edit} id={c.id} onClose={() => setEdit(false)} />
      {collect && <CollectModal customerId={c.id} onClose={() => setCollect(false)} />}
    </>
  )
}
