import { useMemo, useState } from 'react'
import { Calculator, CheckCircle2, ExternalLink, Percent, Radio, Scale } from 'lucide-react'
import { cx, fmtDateTime, fmtPKR, fmtRelative } from '@/lib/format'
import { Num } from '@/i18n'
import { Row, type SP } from './powerRow'
import { Section } from '@/components/shared'
import { AiAssistButton } from '@/components/shared/AiAssist'
import { ProductPicker } from '@/components/shared/pickers'
import { useOutbox, useProductsLive } from '@/services/live'
import { Badge, Input, NumberInput, Select, Toggle } from '@/components/primitives'
import { ORDER_CHANNELS, PRICE_CHANNELS } from '@/services/schemas'
import type { ChannelFeeRule } from '@/services/policies'
import { channelEconomics, compareChannels, priceForMargin, priceForProfit, type ChannelTax } from '@/services/engines/pricing'
import { channelListPrice } from '@/services/engines/tax'

const NUM_COLS = [['markupPct', 'Markup %'], ['commissionPct', 'Commission %'], ['paymentFeePct', 'Payment fee %'], ['fixedFee', 'Fixed Rs'], ['shippingDeduction', 'Shipping Rs'], ['codSharePct', 'COD share %'], ['codFeeFixed', 'COD fee Rs'], ['returnsPct', 'Returns %'], ['packaging', 'Packaging Rs'], ['handling', 'Handling Rs']] as const
const money = (n: number) => (Number.isFinite(n) ? fmtPKR(n) : '∞')

/** Power Panel → Marketplace fees (RAW-16 §7): fee rules with sources, price & profitability calculator, reverse pricing, channel comparison, order-channel health. */
export function FeesSection({ p, S }: SP) {
  const products = useProductsLive(); const outbox = useOutbox()
  const tax: ChannelTax = { province: p.taxProfile.province, provincialServiceTaxPct: p.taxProfile.provincialServiceTaxPct, ecommerceDigitalPct: p.taxProfile.ecommerceDigitalPct, ecommerceCodPct: p.taxProfile.ecommerceCodPct }
  const [sku, setSku] = useState(''); const prod = products.find((x) => x.sku === sku)
  const [c, setC] = useState({ cost: 1000, landed: 0, discountPct: 0, returnsPct: 0, targetMargin: p.pricing.marginTargetPct, targetProfit: 200, price: 0 })
  const [showSources, setShowSources] = useState(false)
  const cost = prod ? (prod.avgCost ?? prod.cost) : c.cost
  const inputs = { cost, landed: c.landed, discountPct: c.discountPct, returnsPct: c.returnsPct || undefined }
  const current = prod ? Object.fromEntries(PRICE_CHANNELS.map((k) => [k, channelListPrice(prod, k, p.pricing.channels, p.pricing.roundTo)])) : c.price > 0 ? Object.fromEntries(PRICE_CHANNELS.map((k) => [k, c.price])) : undefined
  const rows = useMemo(() => compareChannels(inputs, p.pricing.channels, tax, { marginFloorPct: p.pricing.marginFloorPct, marginTargetPct: c.targetMargin, roundTo: p.pricing.roundTo }, current).sort((a, b) => Number(b.enabled) - Number(a.enabled)), [inputs.cost, inputs.landed, inputs.discountPct, inputs.returnsPct, p.pricing, tax.province, tax.provincialServiceTaxPct, tax.ecommerceDigitalPct, tax.ecommerceCodPct, c.targetMargin, c.price, prod]) // eslint-disable-line react-hooks/exhaustive-deps
  const best = rows.filter((r) => r.enabled && r.atCurrent).sort((a, b) => b.atCurrent!.net - a.atCurrent!.net)[0]
  const unverified = PRICE_CHANNELS.filter((k) => { const r = p.pricing.channels[k]; return r && (r.commissionPct > 0 || r.paymentFeePct > 0) && !r.source?.verified })
  const outboxFor = (ch: string) => outbox.filter((o) => (o.payload as { channel?: string } | undefined)?.channel === ch || o.kind.toLowerCase().includes(ch.toLowerCase()))
  const lastSynced = (ch: string) => outboxFor(ch).filter((o) => o.status === 'synced').map((o) => o.createdAt).sort((a, b) => b - a)[0]
  return (
    <div className="flex flex-col gap-6 text-sm">
      <Section title="Channel fee rules" description="Per-channel deductions feed the calculator, price lists, the Competitor Watch agent and Item 360° channel prices. Values are editable research defaults until you mark the source verified against your own contract." icon={<Percent size={14} />} testId="fees-rules" actions={<span className="flex items-center gap-2">{unverified.length > 0 && <Badge tone="warning" title={unverified.join(', ')}>{unverified.length} unverified</Badge>}<button type="button" onClick={() => setShowSources((v) => !v)} className="btn btn-outline btn-sm" data-testid="fees-toggle-sources">{showSources ? 'Hide' : 'Show'} fee sources</button></span>}>
        <div className="card overflow-x-auto"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-2 py-1.5 text-start">Channel</th><th className="px-2 py-1.5">On</th>{NUM_COLS.map(([k, l]) => <th key={k} className="px-2 py-1.5 whitespace-nowrap">{l}</th>)}<th className="px-2 py-1.5 whitespace-nowrap">Fee on COD</th><th className="px-2 py-1.5">Source</th></tr></thead><tbody>
          {PRICE_CHANNELS.map((k) => { const r = p.pricing.channels[k]; if (!r) return null; const path = `pricing.channels.${k}`; return <tr key={k} className="border-t border-line/60" data-testid={`fees-row-${k}`}>
            <td className="px-2 py-1 whitespace-nowrap"><Input value={r.label} onChange={(e) => S(`${path}.label`, e.target.value)} className="!min-h-[26px] text-xs !w-44" /></td>
            <td className="px-2 py-1 text-center"><Toggle size="sm" checked={r.enabled} onChange={(v) => S(`${path}.enabled`, v)} ariaLabel={`${r.label} enabled`} /></td>
            {NUM_COLS.map(([f]) => <td key={f} className="px-2 py-1"><NumberInput value={(r[f] as number | undefined) ?? 0} kind={f.endsWith('Pct') ? 'percent' : 'amount'} onChange={(v) => S(`${path}.${f}`, v)} className="!min-h-[26px] w-20" stepper="none" allowNegative={f === 'markupPct'} /></td>)}
            <td className="px-2 py-1 text-center"><Toggle size="sm" checked={r.paymentFeeOnCod !== false} onChange={(v) => S(`${path}.paymentFeeOnCod`, v)} ariaLabel={`${r.label} payment fee on COD`} /></td>
            <td className="px-2 py-1 text-center whitespace-nowrap">{r.commissionPct > 0 || r.paymentFeePct > 0 ? <Badge tone={r.source?.verified ? 'success' : 'warning'} title={r.source?.url || 'No source recorded'}>{r.source?.verified ? 'verified' : 'unverified'}</Badge> : <span className="text-muted">—</span>}</td>
          </tr> })}
        </tbody></table></div>
        <div className="text-2xs text-muted">Formula per unit: net = price × (1 − commission − payment fee − tax on fees − e-commerce final tax − returns − discount) − fixed − shipping − COD fee × COD share − packaging − handling − cost − landed. Payment fee applies to the card share only when “Fee on COD” is off.</div>
        {showSources && <div className="flex flex-col gap-2" data-testid="fees-sources">
          <div className="text-xs text-muted">Where each commission came from. Research defaults were retrieved from public fee pages (third-party summaries where the marketplace publishes rates only inside its seller centre). Open the link, compare with your seller account and press <b>Mark verified</b>; the badge turns green until you change the number again.</div>
          {PRICE_CHANNELS.map((k) => { const r = p.pricing.channels[k]; if (!r || (r.commissionPct === 0 && r.paymentFeePct === 0 && !r.source?.url)) return null; const s: NonNullable<ChannelFeeRule['source']> = r.source ?? { url: '', verified: false, note: '' }; return <div key={k} className="panel p-2 grid md:grid-cols-[160px_1fr_150px_auto] gap-2 items-center text-xs" data-testid={`fees-source-${k}`}>
            <span className="font-medium truncate">{r.label}</span>
            <span className="flex items-center gap-1 min-w-0"><Input value={s.url} onChange={(e) => S(`pricing.channels.${k}.source`, { ...s, url: e.target.value, verified: false })} placeholder="https://… official fee page" className="!min-h-[26px] text-xs flex-1" data-testid={`fees-source-url-${k}`} />{s.url && <a href={s.url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-icon-sm" title="Open source"><ExternalLink size={12} /></a>}</span>
            <span className="text-muted whitespace-nowrap">{s.retrievedAt ? `retrieved ${fmtRelative(s.retrievedAt)}` : 'not retrieved'}{s.verifiedAt ? ` · verified ${fmtRelative(s.verifiedAt)}` : ''}</span>
            <button type="button" onClick={() => S(`pricing.channels.${k}.source`, { ...s, verified: !s.verified, verifiedAt: !s.verified ? Date.now() : undefined })} className={cx('btn btn-sm', s.verified ? 'btn-outline' : 'btn-primary')} data-testid={`fees-verify-${k}`}><CheckCircle2 size={12} /> {s.verified ? 'Unverify' : 'Mark verified'}</button>
            {s.note && <span className="md:col-span-4 text-muted">{s.note}</span>}
          </div> })}
        </div>}
        <Row label="Provincial services tax on fees %" hint={`Auto from province (${p.taxProfile.province}); override here`}><NumberInput value={p.taxProfile.provincialServiceTaxPct} kind="percent" onChange={(v) => S('taxProfile.provincialServiceTaxPct', v)} className="w-20" /></Row>
        <Row label="E-commerce final tax" hint="Finance Act 2025 s.6A · digital payments vs cash on delivery · set in Tax profile"><span className="text-xs">digital <Num>{p.taxProfile.ecommerceDigitalPct}</Num> % · COD <Num>{p.taxProfile.ecommerceCodPct}</Num> %</span></Row>
      </Section>

      <Section title="Price & profit calculator" description="Pick a product (uses its average cost and current channel prices) or type a cost. Every channel shows break-even, the minimum viable price at your margin floor and the recommended price at the target margin — plus the reverse price for a profit in rupees." icon={<Calculator size={14} />} testId="fees-calc" actions={prod ? <AiAssistButton context={{ screen: 'fees', entity: 'product', id: prod.sku, title: 'Marketplace fees' }} label="Explain" /> : undefined}>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 items-end">
          <div className="sm:col-span-2"><div className="label mb-1">Product (optional)</div><ProductPicker value={sku ? [sku] : []} onChange={(skus) => setSku(skus[0] ?? '')} placeholder="Search a product to price…" size="sm" /></div>
          <label className="text-xs">Cost Rs{prod && <span className="text-muted"> · from product</span>}<NumberInput value={cost} kind="amount" onChange={(v) => setC({ ...c, cost: v })} disabled={!!prod} className="mt-1" data-testid="fees-calc-cost" /></label>
          <label className="text-xs">Landed cost Rs <span className="text-muted">freight / duty per unit</span><NumberInput value={c.landed} kind="amount" onChange={(v) => setC({ ...c, landed: v })} className="mt-1" /></label>
          <label className="text-xs">Target margin %<NumberInput value={c.targetMargin} kind="percent" onChange={(v) => setC({ ...c, targetMargin: v })} className="mt-1" data-testid="fees-calc-margin" /></label>
          <label className="text-xs">Target profit Rs / unit<NumberInput value={c.targetProfit} kind="amount" onChange={(v) => setC({ ...c, targetProfit: v })} className="mt-1" data-testid="fees-calc-profit" /></label>
          <label className="text-xs">Promotion discount %<NumberInput value={c.discountPct} kind="percent" onChange={(v) => setC({ ...c, discountPct: v })} className="mt-1" /></label>
          <label className="text-xs">Returns allowance % <span className="text-muted">blank = channel rule</span><NumberInput value={c.returnsPct} kind="percent" onChange={(v) => setC({ ...c, returnsPct: v })} className="mt-1" /></label>
          {!prod && <label className="text-xs">Test a selling price Rs<NumberInput value={c.price} kind="amount" onChange={(v) => setC({ ...c, price: v })} className="mt-1" data-testid="fees-calc-price" /></label>}
        </div>
        <div className="card overflow-x-auto" data-testid="fees-compare"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-2 py-1.5 text-start">Channel</th><th className="px-2 py-1.5 text-end">Break-even</th><th className="px-2 py-1.5 text-end">Min viable<br /><span className="font-normal text-muted">{p.pricing.marginFloorPct} % floor</span></th><th className="px-2 py-1.5 text-end">Recommended<br /><span className="font-normal text-muted">{c.targetMargin} % target</span></th><th className="px-2 py-1.5 text-end">Price for<br /><span className="font-normal text-muted">{fmtPKR(c.targetProfit)} profit</span></th><th className="px-2 py-1.5 text-end">Current price</th><th className="px-2 py-1.5 text-end">Net / unit</th><th className="px-2 py-1.5 text-end">Net margin</th><th className="px-2 py-1.5 text-start">Deductions at current</th></tr></thead><tbody>
          {rows.map((r) => { const rule = p.pricing.channels[r.key]!; const forProfit = priceForProfit(c.targetProfit, inputs, rule, tax); const cur = r.atCurrent; const warn = cur?.warnings[0] ?? r.atRecommended.warnings[0]; return <tr key={r.key} className={cx('border-t border-line/60', !r.enabled && 'opacity-50')} data-testid={`fees-cmp-${r.key}`}>
            <td className="px-2 py-1 whitespace-nowrap"><span className="font-medium">{r.label}</span>{best?.key === r.key && <Badge tone="success" className="ms-1 !text-2xs">best net</Badge>}{!r.enabled && <span className="text-muted ms-1">(off)</span>}</td>
            <td className="px-2 py-1 text-end num">{money(r.breakEven)}</td><td className="px-2 py-1 text-end num">{money(r.minViable)}</td><td className="px-2 py-1 text-end num font-medium" data-testid={`fees-rec-${r.key}`}>{money(r.recommended)}</td><td className="px-2 py-1 text-end num">{money(forProfit)}</td>
            <td className="px-2 py-1 text-end num">{cur ? fmtPKR(cur.price) : <span className="text-muted">—</span>}</td>
            <td className={cx('px-2 py-1 text-end num', cur && cur.net < 0 && 'text-danger')}>{cur ? fmtPKR(cur.net) : '—'}</td>
            <td className={cx('px-2 py-1 text-end num', cur && (cur.netMarginPct < p.pricing.marginFloorPct ? 'text-danger' : cur.netMarginPct < c.targetMargin ? 'text-warning' : 'text-success'))}>{cur ? `${cur.netMarginPct.toFixed(1)} %` : '—'}</td>
            <td className="px-2 py-1 text-muted whitespace-nowrap">{cur ? `comm ${fmtPKR(cur.commission)} · pay ${fmtPKR(cur.paymentFee)} · tax ${fmtPKR(cur.taxOnFees + cur.ecommerceTax)} · fixed ${fmtPKR(cur.fixed + cur.shipping + cur.codFee + cur.packaging + cur.handling)}` : `variable ${r.atRecommended.variablePct} % · fixed ${fmtPKR(r.atRecommended.fixedPerOrder)}`}{warn && <span className="block text-warning">⚠ {warn}</span>}</td>
          </tr> })}
        </tbody></table></div>
        {rows[0] && <div className="text-2xs text-muted">Check: at {money(rows[0].recommended)} on {rows[0].label} the net margin is {channelEconomics(Number.isFinite(rows[0].recommended) ? rows[0].recommended : 0, inputs, p.pricing.channels[rows[0].key]!, tax).netMarginPct.toFixed(1)} % (target {c.targetMargin} %); reverse price for {c.targetMargin} % = {money(priceForMargin(c.targetMargin, inputs, p.pricing.channels[rows[0].key]!, tax))} before rounding to {p.pricing.roundTo}.</div>}
      </Section>

      <Section title="Order channels & health" description="Where orders come from. Manual = staff enter orders by hand · API = synced when credentials exist on the server. Health reads the sync outbox on this device." icon={<Radio size={14} />} testId="channel-health">
        <div className="grid md:grid-cols-2 gap-2">{ORDER_CHANNELS.map((ch) => { const cfg = p.channels[ch]; const ob = outboxFor(ch); const pending = ob.filter((o) => o.status === 'queued' || o.status === 'syncing').length; const failed = ob.filter((o) => o.status === 'failed' || o.status === 'rejected').length; const last = lastSynced(ch); const needsCreds = cfg?.enabled && cfg.mode === 'api' && !cfg.credentialsSet; const tone = !cfg?.enabled ? 'neutral' : failed ? 'danger' : needsCreds ? 'warning' : 'success'; return <div key={ch} className="panel p-2 flex items-center gap-2 text-xs flex-wrap" data-testid={`channel-${ch}`}>
          <Toggle size="sm" checked={cfg?.enabled ?? false} onChange={(v) => S(`channels.${ch}.enabled`, v)} label={cfg?.label || ch} />
          <Select value={cfg?.mode ?? 'manual'} onChange={(e) => S(`channels.${ch}.mode`, e.target.value)} options={[{ value: 'manual', label: 'manual' }, { value: 'api', label: 'API' }]} className="!min-h-[24px] !w-24 text-2xs py-0" />
          {cfg?.mode === 'api' && <label className="flex items-center gap-1 text-2xs">every <NumberInput value={cfg.syncIntervalMin} kind="plain" onChange={(v) => S(`channels.${ch}.syncIntervalMin`, v)} className="!min-h-[24px] w-14" stepper="none" /> min</label>}
          <span className="flex-1" />
          <Badge tone={tone} dot>{!cfg?.enabled ? 'off' : cfg.mode === 'manual' ? 'manual entry' : needsCreds ? 'needs credentials' : 'configured'}</Badge>
          {cfg?.enabled && <span className="text-muted whitespace-nowrap"><Num>{pending}</Num> pending · <Num className={failed ? 'text-danger' : ''}>{failed}</Num> failed{last ? ` · synced ${fmtRelative(last)}` : ''}</span>}
        </div> })}</div>
        <div className="text-2xs text-muted flex items-center gap-1"><Scale size={11} /> Credentials and sync run on the API server (Laravel); this panel never stores marketplace secrets. Last full policy save: {fmtDateTime(Date.now())}.</div>
      </Section>
    </div>
  )
}
