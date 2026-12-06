import { useEffect, useMemo, useState } from 'react'
import { Bot, Boxes, Building2, Database, Download, Gauge, Languages, LayoutGrid, LayoutTemplate, ListTree, MousePointer2, ShoppingCart, Palette, Percent, Puzzle, Receipt, Search, ShieldCheck, SlidersHorizontal, Sparkles, Table2, Users, Volume2 } from 'lucide-react'
import { cx, fmtDateTime, fmtPKR } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useBackups, useBranchesLive, useLive, useProductsLive } from '@/services/live'
import { db } from '@/services/db'
import { usePolicies } from '@/services/policiesContext'
import { DEFAULT_POLICIES, PROVINCE_LABELS, type Policies } from '@/services/policies'
import { ORDER_CHANNELS, PRICE_CHANNELS, ROLES, type Branch, type Role } from '@/services/schemas'
import { ThemeStudio } from '@/theme/ThemeStudio'
import { MastersSection } from './MastersSection'
import { InteractionSection } from './InteractionSection'
import { PosSection } from './PosSection'
import { FeesSection } from './FeesSection'
import { LabelsSection } from './LabelsSection'
import { AiSection } from './AiSection'
import { SecuritySection } from './SecuritySection'
import { ModulesSection } from './ModulesSection'
import { DocumentDesignerSection } from './DocumentDesignerSection'
import { PluginsSection } from './PluginsSection'
import { Row, SearchCtx } from './powerRow'
import { ActionButton, Badge, Checkbox, Field, Input, NumberInput, Select, Slider, Toggle, useConfirm, useToast } from '@/components/primitives'
import { Page } from '@/components/shared'

type Section =
  | 'modules'
  | 'plugins'
  | 'designer'
  | 'theme'
  | 'motion'
  | 'audio'
  | 'interaction'
  | 'pos'
  | 'policies'
  | 'tax'
  | 'fees'
  | 'labels'
  | 'masters'
  | 'roles'
  | 'fields'
  | 'views'
  | 'features'
  | 'company'
  | 'ai'
  | 'security'
  | 'backup'
  | 'data'

const SECTIONS: { id: Section; label: string; icon: React.ReactNode; roles?: Role[] }[] = [
  { id: 'modules', label: 'Module Manager', icon: <Boxes size={15} />, roles: ['owner', 'manager'] },
  { id: 'plugins', label: 'Plugins & Extensions', icon: <Puzzle size={15} />, roles: ['owner'] },
  { id: 'designer', label: 'Document & Print Designer', icon: <LayoutTemplate size={15} />, roles: ['owner', 'manager'] },
  { id: 'theme', label: 'Shells & skins', icon: <Palette size={15} /> },
  { id: 'motion', label: 'Animations', icon: <Sparkles size={15} /> },
  { id: 'audio', label: 'Audio & sounds', icon: <Volume2 size={15} /> },
  { id: 'interaction', label: 'Interaction & feedback', icon: <MousePointer2 size={15} /> },
  { id: 'pos', label: 'Counter POS', icon: <ShoppingCart size={15} /> },
  { id: 'policies', label: 'Policies & thresholds', icon: <SlidersHorizontal size={15} /> },
  { id: 'tax', label: 'Tax profile & FBR', icon: <Receipt size={15} />, roles: ['owner', 'accountant'] },
  { id: 'fees', label: 'Marketplace fees', icon: <Percent size={15} />, roles: ['owner', 'accountant'] },
  { id: 'labels', label: 'Labels & terminology', icon: <Languages size={15} /> },
  { id: 'masters', label: 'Master data (lists)', icon: <ListTree size={15} /> },
  { id: 'roles', label: 'Roles & hidden fields', icon: <Users size={15} /> },
  { id: 'fields', label: 'Custom fields', icon: <Puzzle size={15} /> },
  { id: 'views', label: 'Columns, views & blocks', icon: <Table2 size={15} /> },
  { id: 'features', label: 'Modules & channels', icon: <LayoutGrid size={15} /> },
  { id: 'company', label: 'Company, branches & terminals', icon: <Building2 size={15} /> },
  { id: 'ai', label: 'AI, bot & agents', icon: <Bot size={15} /> },
  { id: 'security', label: 'Security & devices', icon: <ShieldCheck size={15} /> },
  { id: 'backup', label: 'Backup & restore', icon: <Download size={15} /> },
  { id: 'data', label: 'Data interpretation & seed', icon: <Database size={15} /> },
]

/** Power Panel (14 sections) · the Owner's control room: every decision is a live, persisted, auditable setting. */
export default function PowerPanel({ params }: { params: Record<string, string> }) {
  const t = useT(); const erp = useErp(); const toast = useToast(); const { policies: p, set, reset, replace, dirtyPaths } = usePolicies()
  const [section, setSection] = useState<Section>((params.section as Section) ?? 'theme')
  useEffect(() => { if (params.section) setSection(params.section as Section) }, [params.section])
  const readOnly = !erp.can('power.access')
  const visible = SECTIONS.filter((s) => !s.roles || s.roles.includes(erp.session.role))
  const [q, setQ] = useState('')
  const ql = q.trim().toLowerCase()
  const DESC: Record<string, string> = {
    "modules": "Module Manager: Enable, disable, install and uninstall functional packages with strict historical data protection and dependency tracking",
    "plugins": "Plugins & Extensions: Connect third-party integrations, logistics carriers (TCS, Trax), marketplace webhooks and FBR POS",
    "designer": "Document & Print Designer: Visual WYSIWYG customization of Invoices, POs, GRNs, Challans, Gate Passes, SIVs and receipts",
    "theme": "Theme Studio: shells, skins, light/dark, language, colours & contrast, typography, shape, surfaces, controls, density, tables, Owner defaults and locks — each section with a live preview",
    "motion": "Animation intensity, speed and per-event edges",
    "audio": "Sound effects on/off, master and per-event volume, sound libraries, custom sounds, background music, device mute",
    "interaction": "Notifications & popups, number inputs, status colours, hints and guides",
    "pos": "Counter layout, quick keys, discounts, overrides, salesperson, exchange, scanning",
    "policies": "Thresholds, limits, rounding, costing, approvals",
    "tax": "Registration status, province, FBR Tier-1, NTN/STRN, rates",
    "fees": "Channel fee rules with sources, price & profit calculator, reverse pricing, channel comparison and order-channel health",
    "labels": "Rename anything in English, Urdu or Roman Urdu · translation assistant with review, memory, coverage, import/export",
    "masters": "Pick-lists used by every form: cities, units, brands, couriers, banks, reasons…",
    "roles": "Permissions per role and Hidden Sensitive Fields",
    "fields": "Extra fields on products, customers, orders and suppliers",
    "views": "Default columns, saved views and dashboard blocks",
    "features": "Switch modules, channels, messaging providers and hardware on or off",
    "company": "Company identity, branches, terminals and printers",
    "ai": "Provider routing & privacy, usage, assistant, knowledge base grooming, OCR thresholds, per-agent schedules, scopes and health",
    "security": "Hashed Manager PIN with lockout, idle lock & sessions, device registry, IP rules, audit retention / export / verify",
    "backup": "Export, scheduled targets and restore",
    "data": "How the legacy export is interpreted · demo seed controls"
  }
  const searching = ql.length > 1
  const S = (path: string, value: unknown) => { if (readOnly) { toast({ kind: 'warning', title: 'Read-only', detail: 'Only the Owner can change settings' }); return } set(path, value); erp.adapter.audit({ action: 'Setting changed', entity: 'policy', entityId: path, detail: JSON.stringify(value).slice(0, 80), user: erp.session.userName, role: erp.session.role, branchId: erp.session.branchId, deviceId: erp.session.deviceId }).catch(() => undefined) }
  const renderSection = (id: Section) => {
    switch (id) {
      case 'modules': return <ModulesSection />
      case 'plugins': return <PluginsSection />
      case 'designer': return <DocumentDesignerSection />
      case 'theme': return <ThemeStudio section="appearance" />
      case 'interaction': return <InteractionSection p={p} S={S} />
      case 'pos': return <PosSection p={p} S={S} />
      case 'motion': return <ThemeStudio compact section="motion" />
      case 'audio': return <ThemeStudio compact section="audio" />
      case 'policies': return <PoliciesSection p={p} S={S} />
      case 'tax': return <TaxSection p={p} S={S} />
      case 'fees': return <FeesSection p={p} S={S} />
      case 'labels': return <LabelsSection />
      case 'masters': return <MastersSection readOnly={readOnly} />
      case 'roles': return <RolesSection p={p} S={S} />
      case 'fields': return <FieldsSection p={p} S={S} />
      case 'views': return <ViewsSection p={p} S={S} />
      case 'features': return <FeaturesSection p={p} S={S} />
      case 'company': return <CompanySection p={p} S={S} />
      case 'ai': return <AiSection p={p} S={S} />
      case 'security': return <SecuritySection p={p} S={S} />
      case 'backup': return <BackupSection p={p} S={S} />
      case 'data': return <DataSection p={p} S={S} />
      default: return null
    }
  }
  return (
    <Page help="power" title={t('nav.power')} sub={readOnly ? 'Viewing as ' + t(`role.${erp.session.role}`) + ' · read-only' : `Changes apply instantly to every open tab and device · ${dirtyPaths.length} changed this session`} right={<><div className="relative"><Search size={14} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search settings…" className="ps-8 !w-64" data-testid="pp-search" noSelect /></div><ActionButton size="sm" variant="ghost" confirmDialog={{title: 'Reset every setting to the hybrid defaults?', message: 'Tax profile, policies, fees, roles, labels and theme defaults return to the shipped values on every device. Data (products, sales, khata) is untouched.', tone: 'danger', confirmLabel: 'Reset all settings', requireText: 'RESET' }} onClick={reset} disabled={readOnly}>Reset to hybrid defaults</ActionButton><button type="button" onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' })); a.download = 'haseeb-policies.json'; a.click() }} className="btn btn-outline btn-sm">Export settings</button><label className="btn btn-outline btn-sm cursor-pointer">Import<input type="file" accept=".json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; await replace(JSON.parse(await f.text()) as Policies); toast({ kind: 'success', title: 'Settings imported' }) }} /></label></>} testId="power-panel">
      <div className="grid lg:grid-cols-[240px_1fr] gap-3 min-h-0 flex-1">
        <nav className="card p-1.5 flex lg:flex-col gap-0.5 overflow-x-auto lg:overflow-y-auto">{visible.map((s) => <button key={s.id} type="button" data-testid={`pp-${s.id}`} onClick={() => setSection(s.id)} className={cx('flex items-center gap-2 px-2.5 py-1.5 rounded-hbc-sm text-sm text-start whitespace-nowrap', section === s.id ? 'bg-primary/10 text-primary font-medium' : 'hover:bg-surface-2')}>{s.icon}<span>{s.label}</span></button>)}</nav>
        <div className="card p-4 overflow-y-auto min-h-0" data-testid={`pp-section-${section}`}>
          <SearchCtx.Provider value={searching ? ql : ''}>
          {!searching && <div className="text-xs text-muted mb-3 -mt-1">{DESC[section]}</div>}
          {searching ? <div className="flex flex-col gap-6" data-testid="pp-search-results">{(['modules', 'plugins', 'designer', 'interaction', 'pos', 'policies', 'tax', 'fees', 'roles', 'fields', 'views', 'features', 'company', 'ai', 'security', 'backup', 'data'] as Section[]).filter((id) => visible.some((v) => v.id === id)).map((id) => <div key={id} className="[&:not(:has([data-setting]))]:hidden"><div className="label mb-1">{SECTIONS.find((x) => x.id === id)?.label}</div>{renderSection(id)}</div>)}<div className="text-xs text-muted">Theme, animations, labels and master data have their own search — open the section.</div></div> : renderSection(section)}
          </SearchCtx.Provider>
        </div>
      </div>
    </Page>
  )
}
type SP = { p: Policies; S: (path: string, v: unknown) => void }

function PoliciesSection({ p, S }: SP) {
  return <div className="flex flex-col gap-1 text-sm">
    <div className="label mb-1">Shop gate</div>
    <Row label="Blind close" hint="Cashier counts before seeing the expected cash"><Toggle checked={p.shift.blindClose} onChange={(v) => S('shift.blindClose', v)} /></Row>
    <Row label="Variance tolerance (Rs)" hint="Above this a Shift variance approval is created"><NumberInput value={p.shift.varianceTolerance} onChange={(v) => S('shift.varianceTolerance', v)} className="w-32" /></Row>
    <Row label="Float by denomination"><Toggle checked={p.shift.requireDenominations} onChange={(v) => S('shift.requireDenominations', v)} /></Row>
    <Row label="Multiple tills per branch"><Toggle checked={p.shift.multiTill} onChange={(v) => S('shift.multiTill', v)} /></Row>
    <Row label="Blocked while closed" hint="Toggle each action the gate blocks">{['pos.sell', 'pos.return', 'cash.payout', 'khata.collect', 'orders.dispatch', 'stock.adjust', 'stock.transfer', 'grn.post'].map((a) => <label key={a} className="flex items-center gap-1 text-xs"><Checkbox checked={p.shift.blockedWhenClosed.includes(a)} onChange={(v) => S('shift.blockedWhenClosed', v ? [...p.shift.blockedWhenClosed, a] : p.shift.blockedWhenClosed.filter((x) => x !== a))} />{a}</label>)}</Row>
    <div className="label mt-4 mb-1">Pricing & discounts</div>
    <Row label="Margin floor %" hint="Red below this"><Slider label="" value={p.pricing.marginFloorPct} onChange={(v) => S('pricing.marginFloorPct', v)} max={60} suffix="%" /></Row>
    <Row label="Margin target %" hint="Green at or above"><Slider label="" value={p.pricing.marginTargetPct} onChange={(v) => S('pricing.marginTargetPct', v)} max={80} suffix="%" /></Row>
    <Row label="Max discount without Manager PIN %"><NumberInput value={p.pricing.maxDiscountWithoutPin} onChange={(v) => S('pricing.maxDiscountWithoutPin', v)} className="w-24" /></Row>
    <Row label="Price change needs approval above %" hint="Staff edits beyond this queue for the Owner"><NumberInput value={p.pricing.priceChangeApprovalPct} onChange={(v) => S('pricing.priceChangeApprovalPct', v)} className="w-24" /><Toggle size="sm" checked={p.features.priceApprovals} onChange={(v) => S('features.priceApprovals', v)} label="enabled" /></Row>
    <Row label="Dealers get wholesale tier automatically"><Toggle checked={p.pricing.dealersUseWholesaleTier} onChange={(v) => S('pricing.dealersUseWholesaleTier', v)} /></Row>
    <Row label="Round totals to"><Select value={String(p.pricing.roundTo)} onChange={(e) => S('pricing.roundTo', Number(e.target.value))} options={[{ value: '1', label: 'Rs 1' }, { value: '5', label: 'Rs 5' }, { value: '10', label: 'Rs 10' }]} className="!w-32" /></Row>
    <div className="label mt-4 mb-1">Inventory (Decision 4)</div>
    <Row label="Costing method" hint="Weighted average is the hybrid default; switch any time — applies to receipts from the switch onward"><Select value={p.inventory.costingMethod} onChange={(e) => S('inventory.costingMethod', e.target.value)} options={[{ value: 'weighted_avg', label: 'Weighted average (default)' }, { value: 'fixed', label: 'Fixed cost (manual)' }, { value: 'fifo', label: 'FIFO (approximated per receipt)' }]} className="w-full max-w-md" /></Row>
    <Row label="Opening stock plan"><Select value={p.inventory.openingStockMode} onChange={(e) => S('inventory.openingStockMode', e.target.value)} options={[{ value: 'stock_take', label: 'Count rack by rack (stock take sessions)' }, { value: 'import', label: 'Import counted CSV' }, { value: 'trust_export', label: 'Trust the POS export quantities' }]} className="w-full max-w-md" /></Row>
    <Row label="Low stock threshold (default reorder level)"><NumberInput value={p.inventory.lowStockThreshold} onChange={(v) => S('inventory.lowStockThreshold', v)} className="w-24" /></Row>
    <Row label="Reorder horizon (days of cover)"><NumberInput value={p.inventory.reorderDays} onChange={(v) => S('inventory.reorderDays', v)} className="w-24" /></Row>
    <Row label="Allow negative stock"><Toggle checked={p.inventory.allowNegativeStock} onChange={(v) => S('inventory.allowNegativeStock', v)} /></Row>
    <Row label="Reason required on adjustments"><Toggle checked={p.inventory.requireReasonOnAdjust} onChange={(v) => S('inventory.requireReasonOnAdjust', v)} /></Row>
    <Row label="Auto-reserve stock when an order is verified"><Toggle checked={p.inventory.autoReserveOnVerify} onChange={(v) => S('inventory.autoReserveOnVerify', v)} /></Row>
    <div className="label mt-4 mb-1">Counter & khata</div>
    <Row label="Return window (days)"><NumberInput value={p.pos.returnWindowDays} onChange={(v) => S('pos.returnWindowDays', v)} className="w-24" /><span className="text-xs text-muted">restocking fee</span><NumberInput value={p.pos.restockingFeePct} onChange={(v) => S('pos.restockingFeePct', v)} className="w-20" /><span className="text-xs">%</span></Row>
    <Row label="Quotation validity (days)"><NumberInput value={p.pos.quotationValidityDays} onChange={(v) => S('pos.quotationValidityDays', v)} className="w-24" /></Row>
    <Row label="Wallet payments need a transaction ID"><Toggle checked={p.pos.requireTxnIdForWallets} onChange={(v) => S('pos.requireTxnIdForWallets', v)} /><Toggle size="sm" checked={p.pos.duplicateTxnGuard} onChange={(v) => S('pos.duplicateTxnGuard', v)} label="duplicate guard" /></Row>
    <Row label="Khata for walk-in customers"><Toggle checked={p.pos.allowKhataForWalkIn} onChange={(v) => S('pos.allowKhataForWalkIn', v)} /></Row>
    <Row label="Show last-sold price pill"><Toggle checked={p.pos.showLastSoldPill} onChange={(v) => S('pos.showLastSoldPill', v)} /></Row>
    <Row label="Khata alert at % of limit"><NumberInput value={p.khata.limitAlertPct} onChange={(v) => S('khata.limitAlertPct', v)} className="w-24" /><Toggle size="sm" checked={p.khata.overLimitNeedsApproval} onChange={(v) => S('khata.overLimitNeedsApproval', v)} label="over-limit needs approval" /></Row>
    <Row label="Reminder days"><Input value={p.khata.reminderDays.join(', ')} onChange={(e) => S('khata.reminderDays', e.target.value.split(',').map((x) => Number(x.trim())).filter(Boolean))} className="w-40 num" /></Row>
    <Row label="Raast merchant ID" hint="Static counter QR + dynamic per-bill QR"><Input value={p.pos.raastMerchantId} onChange={(e) => S('pos.raastMerchantId', e.target.value)} className="w-56 num" /><Toggle size="sm" checked={p.pos.raastQrAtCounter} onChange={(v) => S('pos.raastQrAtCounter', v)} label="show QR" /></Row>
    <div className="label mt-4 mb-1">Loyalty & referral</div>
    <Row label="Loyalty"><Toggle checked={p.loyalty.enabled} onChange={(v) => S('loyalty.enabled', v)} /><span className="text-xs text-muted">points per Rs</span><NumberInput value={p.loyalty.pointsPerRs} step={0.001} onChange={(v) => S('loyalty.pointsPerRs', v)} className="w-24" /><span className="text-xs text-muted">Rs per point</span><NumberInput value={p.loyalty.rsPerPoint} onChange={(v) => S('loyalty.rsPerPoint', v)} className="w-20" /></Row>
    <Row label="Referral / mechanic commission"><Toggle checked={p.loyalty.referralEnabled} onChange={(v) => S('loyalty.referralEnabled', v)} /><NumberInput value={p.loyalty.referralCommissionPct} onChange={(v) => S('loyalty.referralCommissionPct', v)} className="w-20" /><span className="text-xs">% · hold</span><NumberInput value={p.loyalty.referralHoldDays} onChange={(v) => S('loyalty.referralHoldDays', v)} className="w-20" /><span className="text-xs">days (return clawback)</span></Row>
    <Row label="Gift cards"><Toggle checked={p.loyalty.giftCardsEnabled} onChange={(v) => S('loyalty.giftCardsEnabled', v)} /></Row>
    <div className="label mt-4 mb-1">Approval matrix</div>
    {p.approvals.rules.map((r, i) => <Row key={r.id} label={r.label} hint={r.type}><Toggle size="sm" checked={r.enabled} onChange={(v) => S(`approvals.rules.${i}.enabled`, v)} /><span className="text-xs text-muted">from Rs</span><NumberInput value={r.minAmount} onChange={(v) => S(`approvals.rules.${i}.minAmount`, v)} className="w-28" />{ROLES.filter((x) => ['owner', 'manager', 'accountant'].includes(x)).map((role) => <label key={role} className="flex items-center gap-1 text-xs"><Checkbox checked={r.approverRoles.includes(role)} onChange={(v) => S(`approvals.rules.${i}.approverRoles`, v ? [...r.approverRoles, role] : r.approverRoles.filter((x) => x !== role))} />{role}</label>)}</Row>)}
  </div>
}

function TaxSection({ p, S }: SP) {
  const tp = p.taxProfile
  return <div className="flex flex-col gap-1 text-sm">
    <div className="panel p-3 text-xs text-muted mb-2">Decision 1 (hybrid): registration status, province, Tier-1 flag and identifiers are settings. Unregistered = no goods tax on receipts (hybrid default from the brief); switch the moment registration happens. Fiscalization runs off → sandbox → live.</div>
    <Row label="Sales-tax registration" hint="Drives whether goods tax and further tax appear on receipts"><Select value={tp.registrationStatus} onChange={(e) => { S('taxProfile.registrationStatus', e.target.value); if (e.target.value !== 'unregistered') S('taxProfile.chargeSalesTax', true) }} options={[{ value: 'unregistered', label: 'Not registered (no sales tax charged)' }, { value: 'registered', label: 'Registered (STRN)' }, { value: 'tier1', label: 'Registered · Tier-1 retailer (POS integration mandatory)' }]} className="w-full max-w-md" /></Row>
    <Row label="Province" hint="Provincial sales tax on services (marketplace fees)"><Select value={tp.province} onChange={(e) => S('taxProfile.province', e.target.value)} options={Object.entries(PROVINCE_LABELS).map(([v, l]) => ({ value: v, label: l }))} className="w-full max-w-md" /></Row>
    <Row label="NTN / STRN / FBR POS id"><Input value={tp.ntn} onChange={(e) => S('taxProfile.ntn', e.target.value)} placeholder="NTN" className="w-32 num" /><Input value={tp.strn} onChange={(e) => S('taxProfile.strn', e.target.value)} placeholder="STRN" className="w-40 num" /><Input value={tp.fbrPosId} onChange={(e) => S('taxProfile.fbrPosId', e.target.value)} placeholder="POS id" className="w-28 num" /></Row>
    <Row label="Charge sales tax on goods"><Toggle checked={tp.chargeSalesTax} onChange={(v) => S('taxProfile.chargeSalesTax', v)} disabled={tp.registrationStatus === 'unregistered'} /><NumberInput value={tp.salesTaxGoodsPct} onChange={(v) => S('taxProfile.salesTaxGoodsPct', v)} className="w-20" /><span className="text-xs">%</span><Toggle size="sm" checked={tp.priceIncludesTax} onChange={(v) => S('taxProfile.priceIncludesTax', v)} label="prices include tax" /></Row>
    <Row label="Further tax for unregistered buyers"><Toggle checked={tp.applyFurtherTaxToUnregistered} onChange={(v) => S('taxProfile.applyFurtherTaxToUnregistered', v)} /><NumberInput value={tp.furtherTaxPct} onChange={(v) => S('taxProfile.furtherTaxPct', v)} className="w-20" /><span className="text-xs">%</span></Row>
    <Row label="Third Schedule items taxed on MRP"><Toggle checked={tp.thirdScheduleOnMrp} onChange={(v) => S('taxProfile.thirdScheduleOnMrp', v)} /></Row>
    <Row label="CNIC required on invoices above (Rs)"><NumberInput value={tp.cnicRequiredAbove} onChange={(v) => S('taxProfile.cnicRequiredAbove', v)} className="w-32" /></Row>
    <Row label="E-commerce final tax (s.6A)" hint="Withheld by payment intermediaries / couriers, modelled in channel net"><NumberInput value={tp.ecommerceDigitalPct} onChange={(v) => S('taxProfile.ecommerceDigitalPct', v)} className="w-20" /><span className="text-xs">% digital</span><NumberInput value={tp.ecommerceCodPct} onChange={(v) => S('taxProfile.ecommerceCodPct', v)} className="w-20" /><span className="text-xs">% COD</span></Row>
    <Row label="Fiscalization (FBR POS integration)"><Select value={tp.fiscalization} onChange={(e) => S('taxProfile.fiscalization', e.target.value)} options={[{ value: 'off', label: 'Off' }, { value: 'sandbox', label: 'Sandbox (test invoices, simulated)' }, { value: 'live', label: 'Live (needs credentials)' }]} className="w-full max-w-md" /><Select value={tp.fiscalIntegrator} onChange={(e) => S('taxProfile.fiscalIntegrator', e.target.value)} options={[{ value: 'pral', label: 'PRAL direct' }, { value: 'licensed', label: 'Licensed integrator' }]} className="!w-48" /></Row>
    <Row label="Offline transmission window (hours)"><NumberInput value={tp.offlineTransmitWindowHours} onChange={(v) => S('taxProfile.offlineTransmitWindowHours', v)} className="w-24" /><Toggle size="sm" checked={tp.printFbrLogo} onChange={(v) => S('taxProfile.printFbrLogo', v)} label="print FBR logo + QR" /></Row>
    {tp.fiscalization === 'live' && !tp.fbrPosId && <Badge tone="danger">Live mode needs the POS id and integrator credentials — invoices will queue as failed until then.</Badge>}
  </div>
}

function RolesSection({ p, S }: SP) {
  const t = useT(); const fields = ['cost', 'margin', 'stockValue', 'profit', 'supplierPayable', 'retail', 'wholesale']
  return <div className="flex flex-col gap-2 text-sm"><div className="panel p-3 text-xs text-muted">Hidden Sensitive Fields are removed from tables, pickers, CSV exports and drawers — not just blurred. Owner always sees everything.</div><div className="card overflow-x-auto"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-2 py-1.5 text-start">Role</th>{fields.map((f) => <th key={f} className="px-2 py-1.5">{f}</th>)}</tr></thead><tbody>{ROLES.map((r) => <tr key={r} className="border-t border-line/60"><td className="px-2 py-1 font-medium whitespace-nowrap">{t(`role.${r}`)}</td>{fields.map((f) => <td key={f} className="px-2 py-1 text-center"><Checkbox checked={(p.hiddenFields[r] ?? []).includes(f)} onChange={(v) => S(`hiddenFields.${r}`, v ? [...(p.hiddenFields[r] ?? []), f] : (p.hiddenFields[r] ?? []).filter((x) => x !== f))} label={`hide ${f} for ${r}`} /></td>)}</tr>)}</tbody></table></div><Row label="Default shell by role" hint="Warehouse & drivers get Touch-Flow, accountant Classic-Desk">{(['owner', 'manager', 'cashier', 'accountant', 'warehouse', 'driver', 'field_salesman'] as Role[]).map((r) => <span key={r} className="inline-flex items-center gap-1 text-xs">{t(`role.${r}`).split(' / ')[0]}<Select value={p.shell.defaultShellByRole[r] ?? 'core-os'} onChange={(e) => S(`shell.defaultShellByRole.${r}`, e.target.value)} options={['core-os', 'classic-desk', 'touch-flow', 'focus-zen'].map((s) => ({ value: s, label: s }))} className="!min-h-[24px] !w-32 text-xs py-0" /></span>)}</Row></div>
}

function FieldsSection({ p, S }: SP) {
  const [draft, setDraft] = useState({ entity: 'product', label: '', type: 'text', options: '' })
  return <div className="flex flex-col gap-2 text-sm"><div className="panel p-3 text-xs text-muted">Custom fields appear in forms, Item 360° / Customer 360° and optionally as table columns and CSV columns.</div>{p.customFields.map((f, i) => <div key={f.id} className="panel p-2 flex items-center gap-2 text-xs"><Badge>{f.entity}</Badge><Input value={f.label} onChange={(e) => S(`customFields.${i}.label`, e.target.value)} className="!min-h-[26px] !w-48" /><span className="text-muted">{f.type}{f.options?.length ? ` (${f.options.join(', ')})` : ''}</span><Toggle size="sm" checked={f.showInTable} onChange={(v) => S(`customFields.${i}.showInTable`, v)} label="table column" /><Toggle size="sm" checked={f.required} onChange={(v) => S(`customFields.${i}.required`, v)} label="required" /><span className="flex-1" /><button type="button" onClick={() => S('customFields', p.customFields.filter((_, j) => j !== i))} className="btn btn-ghost btn-sm text-danger">Remove</button></div>)}<div className="panel p-2 flex items-center gap-2 flex-wrap text-xs"><Select value={draft.entity} onChange={(e) => setDraft({ ...draft, entity: e.target.value })} options={['product', 'customer', 'order', 'supplier'].map((x) => ({ value: x, label: x }))} className="!w-32 !min-h-[28px]" /><Input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} placeholder="Label" className="!w-48 !min-h-[28px]" /><Select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value })} options={['text', 'number', 'select', 'toggle'].map((x) => ({ value: x, label: x }))} className="!w-28 !min-h-[28px]" />{draft.type === 'select' && <Input value={draft.options} onChange={(e) => setDraft({ ...draft, options: e.target.value })} placeholder="Options, comma separated" className="!w-56 !min-h-[28px]" />}<ActionButton size="sm" disabled={!draft.label.trim()} onClick={() => { S('customFields', [...p.customFields, { id: `cf-${Date.now().toString(36)}`, entity: draft.entity, label: draft.label, type: draft.type, options: draft.type === 'select' ? draft.options.split(',').map((x) => x.trim()).filter(Boolean) : undefined, showInTable: false, required: false }]); setDraft({ entity: 'product', label: '', type: 'text', options: '' }) }}>Add field</ActionButton></div></div>
}

function ViewsSection({ p, S }: SP) {
  const erp = useErp(); const toast = useToast()
  const prefs = useLive<{ key: string }[]>(() => db.prefs.toArray().then((xs) => xs.filter((x) => x.key.startsWith('table:') || x.key.startsWith('block:') || x.key.startsWith('layout:') || x.key.startsWith('blocks:'))), [], [])
  return <div className="flex flex-col gap-2 text-sm"><Row label="Right dock open by default"><Toggle checked={p.shell.rightDockDefault} onChange={(v) => S('shell.rightDockDefault', v)} /></Row><Row label="Bottom tray by default"><Toggle checked={p.shell.trayDefault} onChange={(v) => S('shell.trayDefault', v)} /></Row><Row label="Staff may rearrange layout" hint="Off = Owner layout is locked for everyone"><Toggle checked={p.shell.allowUserLayoutChanges} onChange={(v) => S('shell.allowUserLayoutChanges', v)} /></Row><Row label="Lock skin for all users"><Toggle checked={p.shell.lockSkin} onChange={(v) => S('shell.lockSkin', v)} /></Row><Row label="Device layout memory" hint={`${prefs.length} saved table / block / layout preferences on this device`}><ActionButton size="sm" variant="outline" confirmDialog={{title: 'Reset this section to defaults?', tone: 'warning', confirmLabel: 'Reset section' }} onClick={async () => { await db.prefs.bulkDelete(prefs.map((x) => x.key)); await erp.adapter.audit({ action: 'Layout reset', entity: 'policy', user: erp.session.userName, role: erp.session.role }); toast({ kind: 'info', title: 'Columns, blocks and layouts reset on this device' }) }}>Reset all views on this device</ActionButton></Row></div>
}

function FeaturesSection({ p, S }: SP) {
  const groups: [string, string[]][] = [['Modules', ['loyalty', 'referral', 'giftcards', 'pdc', 'quotations', 'stockTake', 'serials', 'kits', 'promotions', 'priceApprovals']], ['Portals & apps', ['storefront', 'customerPortal', 'supplierPortal', 'fieldApp', 'driverApp']], ['Intelligence & ops', ['messenger', 'aiBot', 'agents', 'ocr', 'sheetsSync', 'backups', 'multiCurrency']]]
  return <div className="flex flex-col gap-3 text-sm">{groups.map(([g, keys]) => <div key={g}><div className="label mb-1">{g}</div><div className="flex flex-wrap gap-3">{keys.map((k) => <Toggle key={k} size="sm" checked={p.features[k] !== false} onChange={(v) => S(`features.${k}`, v)} label={k} />)}</div></div>)}<div className="label mt-2">Messaging providers (Decision 5)</div><Row label="WhatsApp"><Select value={p.messaging.whatsapp} onChange={(e) => S('messaging.whatsapp', e.target.value)} options={[{ value: 'off', label: 'Off' }, { value: 'wa_me_link', label: 'wa.me links (no API, works today)' }, { value: 'business_api', label: 'WhatsApp Business API (needs credentials)' }]} className="w-full max-w-md" /></Row><Row label="SMS gateway"><Select value={p.messaging.sms} onChange={(e) => S('messaging.sms', e.target.value)} options={[{ value: 'off', label: 'Off' }, { value: 'gateway', label: 'Gateway (needs credentials)' }]} className="!w-56" /></Row><Row label="Email (SMTP)"><Select value={p.messaging.email} onChange={(e) => S('messaging.email', e.target.value)} options={[{ value: 'off', label: 'Off' }, { value: 'smtp', label: 'SMTP (needs credentials)' }]} className="!w-56" /></Row><Row label="Arrival alerts for demands"><Toggle checked={p.messaging.arrivalAlert} onChange={(v) => S('messaging.arrivalAlert', v)} /></Row>{Object.entries(p.messaging.templates).map(([k, v]) => <Row key={k} label={`Template · ${k}`} hint="{name} {ref} {balance} {link} {company} {total}"><Input value={v} onChange={(e) => S(`messaging.templates.${k}`, e.target.value)} /></Row>)}<div className="label mt-2">Multi-currency reference rates</div><div className="flex flex-wrap gap-2 text-xs">{p.shell.currencies.map((c, i) => <span key={c.code} className="panel px-2 py-1 inline-flex items-center gap-1">{c.code}<NumberInput value={c.rate} step={0.1} onChange={(v) => S(`shell.currencies.${i}.rate`, v)} className="!min-h-[24px] w-20" /></span>)}</div></div>
}

function CompanySection({ p, S }: SP) {
  const erp = useErp(); const toast = useToast(); const branches = useBranchesLive()
  const [nb, setNb] = useState<Branch>({ id: '', name: '', nameUr: '', type: 'shop', short: '', city: '', address: '', phone: '', enabled: true, isDefault: false, invoicePrefix: 'INV', sortOrder: 99 })
  return <div className="flex flex-col gap-2 text-sm">
    <div className="grid sm:grid-cols-2 gap-3"><Field label="Company name"><Input value={p.company.name} onChange={(e) => S('company.name', e.target.value)} /></Field><Field label="Urdu name"><Input value={p.company.nameUr} onChange={(e) => S('company.nameUr', e.target.value)} className="ur" /></Field><Field label="Phone"><Input value={p.company.phone} onChange={(e) => S('company.phone', e.target.value)} className="num" /></Field><Field label="City"><Input value={p.company.city} onChange={(e) => S('company.city', e.target.value)} /></Field><Field label="Address" className="sm:col-span-2"><Input value={p.company.address} onChange={(e) => S('company.address', e.target.value)} /></Field></div>
    <div className="label mt-3">Branches (Decision 4 · editable list)</div>
    {branches.map((b) => <div key={b.id} className="panel p-2 grid grid-cols-2 md:grid-cols-7 gap-2 items-center text-xs"><Num className="font-medium">{b.id}</Num><Input value={b.name} onChange={(e) => erp.adapter.branches.save({ ...b, name: e.target.value })} className="!min-h-[26px]" /><Input value={b.nameUr} onChange={(e) => erp.adapter.branches.save({ ...b, nameUr: e.target.value })} className="!min-h-[26px] ur" /><Select value={b.type} onChange={(e) => erp.adapter.branches.save({ ...b, type: e.target.value as Branch['type'] })} options={[{ value: 'shop', label: 'shop' }, { value: 'warehouse', label: 'warehouse' }, { value: 'van', label: 'van' }]} className="!min-h-[26px]" /><Input value={b.invoicePrefix} onChange={(e) => erp.adapter.branches.save({ ...b, invoicePrefix: e.target.value.toUpperCase() })} className="!min-h-[26px] num" placeholder="INV prefix" /><Toggle size="sm" checked={b.enabled} onChange={(v) => erp.adapter.branches.save({ ...b, enabled: v })} label="enabled" /><Toggle size="sm" checked={b.isDefault} onChange={() => { branches.forEach((x) => erp.adapter.branches.save({ ...x, isDefault: x.id === b.id })); S('inventory.defaultBranchId', b.id) }} label="default" /></div>)}
    <div className="panel p-2 grid grid-cols-2 md:grid-cols-6 gap-2 items-center text-xs"><Input value={nb.id} onChange={(e) => setNb({ ...nb, id: e.target.value.toLowerCase().replace(/\W/g, '') })} placeholder="id (b3)" className="!min-h-[26px] num" /><Input value={nb.name} onChange={(e) => setNb({ ...nb, name: e.target.value })} placeholder="Name" className="!min-h-[26px]" /><Input value={nb.short} onChange={(e) => setNb({ ...nb, short: e.target.value.toUpperCase() })} placeholder="SHORT" className="!min-h-[26px] num" /><Input value={nb.city} onChange={(e) => setNb({ ...nb, city: e.target.value })} placeholder="City" className="!min-h-[26px]" /><Select value={nb.type} onChange={(e) => setNb({ ...nb, type: e.target.value as Branch['type'] })} options={[{ value: 'shop', label: 'shop' }, { value: 'warehouse', label: 'warehouse' }, { value: 'van', label: 'van' }]} className="!min-h-[26px]" /><ActionButton size="sm" disabled={!nb.id || !nb.name} onClick={async () => { await erp.adapter.branches.save({ ...nb, sortOrder: branches.length }); toast({ kind: 'success', title: `Branch ${nb.name} added` }); setNb({ ...nb, id: '', name: '', short: '', city: '' }) }}>Add branch</ActionButton></div>
    <div className="label mt-3">Terminals & hardware (Decision 5)</div>
    {p.hardware.terminals.map((tm, i) => <div key={tm.id} className="panel p-2 grid grid-cols-2 md:grid-cols-7 gap-2 items-center text-xs"><Input value={tm.name} onChange={(e) => S(`hardware.terminals.${i}.name`, e.target.value)} className="!min-h-[26px]" /><Select value={tm.branchId} onChange={(e) => S(`hardware.terminals.${i}.branchId`, e.target.value)} options={branches.map((b) => ({ value: b.id, label: b.name }))} className="!min-h-[26px]" /><Select value={tm.printer} onChange={(e) => S(`hardware.terminals.${i}.printer`, e.target.value)} options={[{ value: 'browser', label: 'Browser print' }, { value: 'escpos_bt', label: 'ESC/POS Bluetooth (app)' }, { value: 'escpos_usb', label: 'ESC/POS USB (desktop)' }, { value: 'escpos_net', label: 'ESC/POS network' }]} className="!min-h-[26px]" /><Input value={tm.printerAddress} onChange={(e) => S(`hardware.terminals.${i}.printerAddress`, e.target.value)} placeholder="address / IP" className="!min-h-[26px] num" /><Select value={tm.paper} onChange={(e) => S(`hardware.terminals.${i}.paper`, e.target.value)} options={['58mm', '80mm', 'A4', 'A5'].map((x) => ({ value: x, label: x }))} className="!min-h-[26px]" /><Select value={tm.scannerMode} onChange={(e) => S(`hardware.terminals.${i}.scannerMode`, e.target.value)} options={[{ value: 'both', label: 'Gun + camera' }, { value: 'wedge', label: 'Gun only' }, { value: 'camera', label: 'Camera only' }]} className="!min-h-[26px]" /><span className="flex gap-2"><Toggle size="sm" checked={tm.drawerKick} onChange={(v) => S(`hardware.terminals.${i}.drawerKick`, v)} label="drawer" /><Toggle size="sm" checked={tm.customerDisplay} onChange={(v) => S(`hardware.terminals.${i}.customerDisplay`, v)} label="display" /></span></div>)}
    <div className="flex gap-2 items-center"><ActionButton size="sm" variant="outline" onClick={() => S('hardware.terminals', [...p.hardware.terminals, { id: `T${p.hardware.terminals.length + 1}`, name: `Counter ${p.hardware.terminals.length + 1}`, branchId: 'main', printer: 'browser', printerAddress: '', paper: '80mm', drawerKick: false, customerDisplay: false, scannerMode: 'both', enabled: true }])}>Add terminal</ActionButton><Select value={p.hardware.escposBridge} onChange={(e) => S('hardware.escposBridge', e.target.value)} options={[{ value: 'auto', label: 'Bridge: auto-detect' }, { value: 'capacitor', label: 'Capacitor (Android)' }, { value: 'tauri', label: 'Tauri (desktop)' }, { value: 'none', label: 'Browser only' }]} className="!w-56" /><Toggle size="sm" checked={p.hardware.urduAsRaster} onChange={(v) => S('hardware.urduAsRaster', v)} label="Urdu as raster on thermal" /></div>
  </div>
}

function BackupSection({ p, S }: SP) {
  const ask = useConfirm()
  const erp = useErp(); const toast = useToast(); const backups = useBackups()
  return <div className="flex flex-col gap-2 text-sm"><Row label="Targets">{Object.entries(p.backup.targets).map(([k, v]) => <Toggle key={k} size="sm" checked={v} onChange={(on) => S(`backup.targets.${k}`, on)} label={k} disabled={k !== 'local'} />)}<span className="text-xs text-muted">(cloud targets need OAuth / keys)</span></Row><Row label="Schedule"><Select value={p.backup.schedule} onChange={(e) => S('backup.schedule', e.target.value)} options={[{ value: 'off', label: 'Off' }, { value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }]} className="!w-32" /><Input value={p.backup.time} onChange={(e) => S('backup.time', e.target.value)} className="w-24 num" /><span className="text-xs text-muted">retention</span><NumberInput value={p.backup.retentionDays} onChange={(v) => S('backup.retentionDays', v)} className="w-20" /><span className="text-xs">days</span></Row><Row label="Encrypt backups"><Toggle checked={p.backup.encrypt} onChange={(v) => S('backup.encrypt', v)} /><span className="text-xs text-muted">(AES-GCM with the Owner passphrase in the native wrappers)</span></Row><div className="flex gap-2"><ActionButton onClick={async () => { const { blob, record } = await erp.commands.admin.exportBackup(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `haseeb-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); toast({ kind: 'success', title: 'Backup exported', detail: `${(record.sizeBytes / 1024).toFixed(0)} KB · checksum ${record.checksum}` }) }} icon={<Download size={14} />}>Export full backup now</ActionButton><label className="btn btn-outline cursor-pointer">Restore from file<input type="file" accept=".json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; if (!(await ask({ title: 'Restore this backup?', message: 'Replaces all local data on this device with the backup file. Unsynced changes on this device are lost.', tone: 'danger', confirmLabel: 'Restore', requireText: 'RESTORE' }))) { e.target.value = ''; return } const n = await erp.commands.admin.restoreBackup(f); toast({ kind: 'success', title: `Restored ${n} rows` }) }} /></label></div><div className="card overflow-x-auto"><table className="w-full text-xs"><thead><tr className="table-head"><th className="px-3 py-1.5 text-start">When</th><th className="px-3 py-1.5 text-start">Target</th><th className="px-3 py-1.5 text-end">Size</th><th className="px-3 py-1.5 text-start">By</th><th className="px-3 py-1.5">Checksum</th></tr></thead><tbody>{backups.map((b) => <tr key={b.id} className="border-t border-line/60"><td className="px-3 py-1 num">{fmtDateTime(b.ts)}</td><td className="px-3 py-1">{b.target}</td><td className="px-3 py-1 text-end num">{(b.sizeBytes / 1024).toFixed(0)} KB</td><td className="px-3 py-1">{b.user.split(' (')[0]}</td><td className="px-3 py-1 text-center num">{b.checksum}</td></tr>)}</tbody></table>{backups.length === 0 && <div className="p-4 text-center text-muted text-xs">No backups yet</div>}</div></div>
}

function DataSection({ p, S }: SP) {
  const erp = useErp(); const toast = useToast(); const products = useProductsLive()
  const report = useLive<Record<string, unknown> | null>(async () => ((await db.meta.get('importReport'))?.value as Record<string, unknown>) ?? null, [], null)
  const seededAt = useLive<number | null>(async () => ((await db.meta.get('seededAt'))?.value as number) ?? null, [], null)
  const wsgt = products.filter((x) => x.flags.includes('wholesale_gt_retail')); const zero = products.filter((x) => x.flags.includes('zero_price')); const msp = products.filter((x) => x.flags.includes('msp_variant'))
  const di = p.dataInterpretation
  return <div className="flex flex-col gap-2 text-sm">
    <div className="panel p-3 text-xs text-muted">Decisions 2 & 3 (hybrid): the legacy export is never rewritten. These switches change how the system <i>reads</i> it, instantly and reversibly. Badges stay visible until the Owner marks an item reviewed.</div>
    <Row label={`Legacy "Wholesale" column (${wsgt.length} SKUs above retail)`} hint="Applies wherever a wholesale price is used: POS tier, dealer portal, price lists"><Select value={di.legacyWholesaleMeaning} onChange={(e) => S('dataInterpretation.legacyWholesaleMeaning', e.target.value)} options={[{ value: 'wholesale', label: 'It is the wholesale price (use as-is)' }, { value: 'list_price', label: 'It is a list / MRP price → cap wholesale at retail' }, { value: 'ignore', label: 'Ignore where it exceeds retail → use retail' }]} className="w-full max-w-md" /></Row>
    <Row label="Show anomaly badges"><Toggle checked={di.anomalyBadgeVisible} onChange={(v) => S('dataInterpretation.anomalyBadgeVisible', v)} /><ActionButton size="sm" variant="outline" disabled={!wsgt.length} confirm={`${wsgt.length} items`} onClick={async () => { await erp.commands.stock.bulkPatch(wsgt.map((x) => x.sku), { anomalyReviewed: true }); toast({ kind: 'success', title: 'Marked reviewed' }) }}>Mark all WS&gt;RT reviewed</ActionButton></Row>
    <Row label={`Zero-price SKUs (${zero.length})`} hint="Draft = visible in catalogue, not sellable; inactive = hidden; ask-price = sellable with price typed at counter"><Select value={di.zeroPriceHandling} onChange={(e) => S('dataInterpretation.zeroPriceHandling', e.target.value)} options={[{ value: 'draft', label: 'Keep as draft (default)' }, { value: 'inactive', label: 'Inactive' }, { value: 'sellable_ask_price', label: 'Sellable — ask price at counter' }]} className="w-full max-w-md" /><ActionButton size="sm" variant="outline" disabled={!zero.length} onClick={async () => { await erp.commands.stock.bulkPatch(zero.map((x) => x.sku), { status: di.zeroPriceHandling === 'inactive' ? 'INACTIVE' : di.zeroPriceHandling === 'draft' ? 'DRAFT' : 'ACTIVE' }); toast({ kind: 'success', title: `Applied to ${zero.length} items` }) }}>Apply now</ActionButton></Row>
    <Row label={`MSP colour variants (${msp.length} materialised, ${(report?.orphanBarcodeCodes as string[] | undefined)?.length ?? 0} codes in export)`} hint="Orphan barcode codes MSP0001-000…022"><Select value={di.mspVariantHandling} onChange={(e) => S('dataInterpretation.mspVariantHandling', e.target.value)} options={[{ value: 'draft', label: 'Create as draft products (default)' }, { value: 'active', label: 'Create as active products' }, { value: 'ignore', label: 'Ignore (barcodes only)' }]} className="w-full max-w-md" /><ActionButton size="sm" variant="outline" onClick={async () => { if (di.mspVariantHandling === 'ignore') { await db.products.bulkDelete(msp.map((x) => x.sku)) } else { await erp.commands.stock.bulkPatch(msp.map((x) => x.sku), { status: di.mspVariantHandling === 'active' ? 'ACTIVE' : 'DRAFT' }) } toast({ kind: 'success', title: 'Variant policy applied' }) }}>Apply now</ActionButton></Row>
    <Row label="Incomplete names"><Select value={di.incompleteNameHandling} onChange={(e) => S('dataInterpretation.incompleteNameHandling', e.target.value)} options={[{ value: 'draft', label: 'Draft' }, { value: 'inactive', label: 'Inactive' }]} className="!w-40" /></Row>
    <Row label="Category normalisation" hint="Merge case / spacing variants when importing"><Toggle checked={di.categoryNormalisation} onChange={(v) => S('dataInterpretation.categoryNormalisation', v)} /></Row>
    <div className="label mt-3">Seed & demo data</div>
    <div className="panel p-3 text-xs flex flex-col gap-1"><div>Seeded {seededAt ? fmtDateTime(seededAt) : '—'} from {(report?.sourceFiles as string[] | undefined)?.join(', ')}</div><div className="flex flex-wrap gap-2">{report && Object.entries(report).filter(([k, v]) => typeof v === 'number').map(([k, v]) => <Badge key={k}>{k} <Num>{String(v)}</Num></Badge>)}</div></div>
    <div className="flex gap-2 flex-wrap"><ActionButton variant="outline" confirmDialog={{title: 'Re-seed the demo data?', message: 'Replaces products, customers, suppliers and all operational demo records with the shipped sample set. Your settings stay.', tone: 'danger', confirmLabel: 'Re-seed', requireText: 'RESEED' }} onClick={async () => { await erp.adapter.reseed(); toast({ kind: 'success', title: 'Re-seeded from the POS export + demo ledgers' }) }}>Re-seed demo data</ActionButton><ActionButton variant="danger" confirmDialog={{title: 'Wipe all demo data?', message: 'Clears every demo record so the system starts empty for go-live. Settings, users and master lists stay.', tone: 'danger', confirmLabel: 'Wipe demo data', requireText: 'WIPE', consequences: ['All demo sales, orders, khata and stock movements are deleted', 'Cannot be undone — export a backup first'] }} onClick={async () => { await erp.commands.admin.wipeDemo(); toast({ kind: 'warning', title: 'Demo data removed', detail: 'Real catalogue kept; start with a stock take' }) }}>Go live: wipe demo, keep real catalogue</ActionButton></div>
    <div className="text-xs text-muted">Default costing {p.inventory.costingMethod} · stock value now {fmtPKR(products.reduce((a, x) => a + (x.avgCost ?? x.cost) * Object.values(x.stock).reduce((y, z) => y + z, 0), 0))} · default branch {p.inventory.defaultBranchId}</div>
  </div>
}
export { DEFAULT_POLICIES, Gauge }
