import { useMemo, useState } from 'react'
import { Calculator } from 'lucide-react'
import { cx, fmtPKR } from '@/lib/format'
import { Num } from '@/i18n'
import { usePolicies } from '@/services/policiesContext'
import { PRICE_CHANNELS } from '@/services/schemas'
import { channelNet, marginTone, reversePrice } from '@/services/engines/tax'
import { Field, NumberInput, PROVINCE } from './calcAtoms'
import { Badge, Select, Toggle } from '@/components/primitives'

/** Margin calculator with the corrected Pakistan tax/fee engine: forward (price → net) and reverse (target margin → price) per channel. */
export default function QuickCalc({ compact }: { compact?: boolean }) {
  const { policies } = usePolicies()
  const [cost, setCost] = useState(1000)
  const [price, setPrice] = useState(1400)
  const [target, setTarget] = useState(policies.pricing.marginTargetPct)
  const [province, setProvince] = useState(policies.taxProfile.province)
  const [cod, setCod] = useState(true)
  const profile = useMemo(() => ({ ...policies.taxProfile, province }), [policies.taxProfile, province])
  const rows = useMemo(() => PRICE_CHANNELS.filter((k) => policies.pricing.channels[k]?.enabled).map((k) => { const rule = { ...policies.pricing.channels[k]!, codSharePct: cod ? policies.pricing.channels[k]!.codSharePct : 0 }; return { key: k, rule, fwd: channelNet(price, cost, rule, profile), rev: reversePrice(target, cost, rule, profile) } }), [policies, price, cost, target, profile, cod])
  const gross = price > 0 ? ((price - cost) / price) * 100 : 0
  return (
    <div className={cx('flex flex-col gap-3 text-sm', compact && 'text-xs')}>
      <div className="flex items-center gap-2 font-medium"><Calculator size={15} /> Margin calculator <Badge tone="info" className="ms-auto">{policies.taxProfile.registrationStatus === 'unregistered' ? 'Goods tax off (unregistered)' : `Goods ST ${policies.taxProfile.salesTaxGoodsPct} %`}</Badge></div>
      <div className={cx('grid gap-2', compact ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-5')}>
        <Field label="Cost"><NumberInput value={cost} onChange={setCost} /></Field>
        <Field label="Counter price"><NumberInput value={price} onChange={setPrice} /></Field>
        <Field label="Target net %"><NumberInput value={target} onChange={setTarget} /></Field>
        <Field label="Province (services tax)"><Select value={province} onChange={(e) => setProvince(e.target.value as typeof province)} options={PROVINCE} className="!min-h-[32px]" /></Field>
        <div className="flex items-end pb-1"><Toggle size="sm" checked={cod} onChange={setCod} label="COD share" sub="2 % COD vs 1 % digital (s.6A)" /></div>
      </div>
      <div className="panel p-2 flex items-center gap-4 flex-wrap"><span>Counter gross margin <Num className={cx('font-semibold', marginTone(gross, policies.pricing.marginFloorPct, policies.pricing.marginTargetPct) === 'danger' ? 'text-danger' : 'text-success')}>{gross.toFixed(1)} %</Num></span><span>Markup <Num className="font-semibold">{cost ? (((price - cost) / cost) * 100).toFixed(1) : '—'} %</Num></span><span>Price for {target} %: <Num className="font-semibold">{fmtPKR(Math.ceil(cost / (1 - target / 100)))}</Num></span></div>
      <div className="card overflow-x-auto"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-2 py-1.5 text-start">Channel</th><th className="px-2 py-1.5 text-end">Commission</th><th className="px-2 py-1.5 text-end">Pay fee</th><th className="px-2 py-1.5 text-end">Tax on fees</th><th className="px-2 py-1.5 text-end">E-com tax</th><th className="px-2 py-1.5 text-end">Other</th><th className="px-2 py-1.5 text-end">Net @ {fmtPKR(price)}</th><th className="px-2 py-1.5 text-end">Net %</th><th className="px-2 py-1.5 text-end">Break-even</th><th className="px-2 py-1.5 text-end">Price for {target} %</th></tr></thead><tbody>{rows.map((r) => { const tone = marginTone(r.fwd.netMarginPct, policies.pricing.marginFloorPct, policies.pricing.marginTargetPct); return <tr key={r.key} className="border-t border-line/60"><td className="px-2 py-1 whitespace-nowrap">{r.rule.label.replace(' Price', '')}</td><td className="px-2 py-1 text-end num">{fmtPKR(r.fwd.commission)}<span className="text-muted"> ({r.rule.commissionPct}%)</span></td><td className="px-2 py-1 text-end num">{fmtPKR(r.fwd.paymentFee)}</td><td className="px-2 py-1 text-end num">{fmtPKR(r.fwd.taxOnFees)}</td><td className="px-2 py-1 text-end num">{fmtPKR(r.fwd.ecommerceTax)}</td><td className="px-2 py-1 text-end num">{fmtPKR(r.fwd.shipping + r.fwd.fixed)}</td><td className={cx('px-2 py-1 text-end num font-semibold', r.fwd.net < 0 && 'text-danger')}>{fmtPKR(Math.round(r.fwd.net))}</td><td className={cx('px-2 py-1 text-end num font-semibold', tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-success')}>{r.fwd.netMarginPct.toFixed(1)} %</td><td className="px-2 py-1 text-end num">{fmtPKR(r.fwd.breakEvenPrice)}</td><td className="px-2 py-1 text-end num font-medium">{Number.isFinite(r.rev) ? fmtPKR(r.rev) : '∞'}</td></tr> })}</tbody></table></div>
      {!compact && <p className="text-xs text-muted">Model: commission and payment fees carry provincial sales tax on services ({province === 'punjab' ? '16' : '15'} %); e-commerce final tax under Finance Act 2025 s.6A is 1 % on digital payments and 2 % on COD, blended by the COD share you set per channel; federal goods tax applies only when the profile is registered. Edit every rate in Power Panel → Marketplace fees / Tax profile.</p>}
    </div>
  )
}
