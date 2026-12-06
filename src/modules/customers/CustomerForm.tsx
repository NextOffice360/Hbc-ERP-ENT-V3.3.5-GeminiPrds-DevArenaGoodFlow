import { useEffect, useMemo, useState } from 'react'
import { useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useCustomerLive } from '@/services/live'
import { usePolicies } from '@/services/policiesContext'
import { CustomerSchema, type Customer } from '@/services/schemas'
import { useAutoDraft } from '@/services/drafts'
import { ValidationSummary, type FieldIssue } from '@/components/shared'
import { ActionButton, Badge, Field, Input, MasterSelect, NumberInput, QuickViewDrawer, Select, Textarea, Toggle, useToast } from '@/components/primitives'
import { PROVINCES, provinceOf } from '@/lib/geo'

const blank = (): Customer => CustomerSchema.parse({ id: `CUS-${Date.now().toString(36).toUpperCase().slice(-6)}`, name: '', phone: '', type: 'retail', city: '' })
export function CustomerForm({ open, id, onClose }: { open: boolean; id?: string; onClose: () => void }) {
  const t = useT(); const erp = useErp(); const toast = useToast(); const { policies } = usePolicies()
  const existing = useCustomerLive(id ?? null)
  const [c, setC] = useState<Customer>(blank)
  const [err, setErr] = useState('')
  useEffect(() => { if (open) setC(existing ?? blank()) }, [open, existing])
  const dirty = useMemo(() => open && JSON.stringify(c) !== JSON.stringify(existing ?? null) && (c.name !== '' || c.phone !== ''), [c, existing, open])
  const { markClean } = useAutoDraft(`customer:${id ?? 'new'}`, c, { title: `Customer ${c.name || 'new'}`, isDirty: () => dirty, enabled: open })
  const set = <K extends keyof Customer>(k: K, v: Customer[K]) => setC((x) => ({ ...x, [k]: v }))
  const canLimit = ['owner', 'manager', 'accountant'].includes(erp.session.role)
  const phoneDigits = c.phone.replace(/\D/g, '')
  const issues: FieldIssue[] = [...(!c.name.trim() ? [{ field: 'cf-name', message: 'Name is required' }] : []), ...(c.phone && !/^0?3\d{9}$/.test(phoneDigits) && !/^\d{7,13}$/.test(phoneDigits) ? [{ field: 'cf-phone', message: 'Phone looks unusual — Pakistani mobiles are 03xx-xxxxxxx', level: 'warning' as const }] : []), ...(c.cnic && !/^\d{5}-?\d{7}-?\d$/.test(c.cnic) ? [{ field: 'cf-cnic', message: 'CNIC should be 13 digits (xxxxx-xxxxxxx-x)', level: 'warning' as const }] : [])]
  return (
    <QuickViewDrawer open={open} onClose={onClose} title={id ? `Edit · ${c.company ?? c.name}` : 'New customer'} subtitle="Phone is the duplicate key · credit limit needs Owner / Manager / Accountant" width="md" dirty={dirty}
      footer={<>{err && <Badge tone="danger">{err}</Badge>}<span className="flex-1" /><button type="button" onClick={onClose} className="btn btn-ghost">{t('a.cancel')}</button><ActionButton data-testid="customer-save" disabled={!c.name.trim()} disabledReason="Name is required" onClick={async () => { setErr(''); try { await erp.commands.khata.saveCustomer(c, { isNew: !id }); await markClean(); toast({ kind: 'success', title: 'Customer saved' }); onClose() } catch (e) { setErr(e instanceof Error ? e.message : String(e)); throw e } }}>{t('a.save')}</ActionButton></>}>
      <ValidationSummary issues={issues} className="mb-3" />
      <div className="grid sm:grid-cols-2 gap-3 text-sm">
        <Field label="Name" required><Input value={c.name} onChange={(e) => set('name', e.target.value)} data-testid="cf-name" /></Field>
        <Field label="Company / shop"><Input value={c.company ?? ''} onChange={(e) => set('company', e.target.value || null)} /></Field>
        <Field label={t('f.phone')} helpKey="customer.phone"><Input value={c.phone} onChange={(e) => set('phone', e.target.value)} className="num" placeholder="03xx-xxxxxxx" data-testid="cf-phone" /></Field>
        <Field label="Type" helpKey="customer.type"><Select value={c.type} onChange={(e) => set('type', e.target.value as Customer['type'])} options={[{ value: 'retail', label: 'Retail' }, { value: 'wholesale', label: 'Wholesale Customer / Dealer' }, { value: 'vip', label: 'VIP' }, { value: 'mechanic', label: 'Referral Agent / Mechanic' }]} /></Field>
        <Field label="City"><MasterSelect list="city" value={c.city} onChange={(v) => { const prov = provinceOf(v); setC((x) => ({ ...x, city: v, province: prov ?? x.province })) }} testId="cf-city" /></Field>
        <Field label="Province" hint={c.city && provinceOf(c.city) && provinceOf(c.city) === c.province ? 'Filled from the city — change if needed' : 'Used for tax reports and delivery zones'}><Select value={c.province ?? ''} onChange={(e) => set('province', e.target.value || undefined)} placeholder="—" options={PROVINCES.map((x) => ({ value: x, label: x }))} data-testid="cf-province" /></Field>
        <Field label="Email"><Input value={c.email ?? ''} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label="CNIC" hint={`Required on invoices above Rs ${policies.taxProfile.cnicRequiredAbove.toLocaleString()} when registered`}><Input value={c.cnic ?? ''} onChange={(e) => set('cnic', e.target.value)} className="num" data-field="cf-cnic" /></Field>
        <Field label="NTN / STRN"><Input value={c.ntn ?? ''} onChange={(e) => set('ntn', e.target.value)} className="num" /></Field>
        <Field label="Tags" hint="Segments for filters and campaigns"><MasterSelect list="customerTag" multi values={c.tags ?? []} onChangeMany={(v) => set('tags', v)} placeholder="Add tags…" testId="cf-tags" /></Field>
        <Field label="Vehicles" hint="The customer's garage · used for fitment suggestions at the counter"><MasterSelect list="vehicleModel" multi values={c.vehicles} onChangeMany={(v) => set('vehicles', v)} placeholder="Add vehicles…" /></Field>
        <Field label={t('f.creditLimit')} helpKey="customer.creditLimit" right={!canLimit ? <span className="text-2xs text-muted">Owner / Manager / Accountant only</span> : undefined}><NumberInput value={c.creditLimit} onChange={(v) => set('creditLimit', v)} disabled={!canLimit} data-testid="cf-limit" /></Field>
        {!id && <Field label="Opening khata balance"><NumberInput value={c.khataBalance} onChange={(v) => set('khataBalance', v)} /></Field>}
        {c.type === 'mechanic' && <Field label="Commission %"><NumberInput value={c.commissionPct ?? policies.loyalty.referralCommissionPct} onChange={(v) => set('commissionPct', v)} /></Field>}
        <div className="sm:col-span-2 flex gap-4 flex-wrap"><Toggle checked={c.registered} onChange={(v) => set('registered', v)} label="Sales-tax registered buyer" sub="No further tax; invoice shows buyer STRN" /><Toggle checked={c.atl} onChange={(v) => set('atl', v)} label="On Active Taxpayer List" /></div>
        <Field label="Address" className="sm:col-span-2"><Textarea value={c.address ?? ''} onChange={(e) => set('address', e.target.value)} className="!min-h-[56px]" /></Field>
        {policies.customFields.filter((f) => f.entity === 'customer').map((f) => <Field key={f.id} label={f.label}><Input value={String((c as unknown as { custom?: Record<string, unknown> }).custom?.[f.id] ?? '')} onChange={() => undefined} disabled /></Field>)}
      </div>
    </QuickViewDrawer>
  )
}
