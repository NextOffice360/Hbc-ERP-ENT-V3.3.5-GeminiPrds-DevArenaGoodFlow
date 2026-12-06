import { useState, type ReactNode } from 'react'
import { LOGO } from '@/lib/brand'
import { Boxes, CheckSquare, Cloud, CloudOff, Contact, Copy, FileEdit, LayoutGrid, Moon, Palette, QrCode, ScanLine, SlidersHorizontal, Sparkles, Sun, Table2 } from 'lucide-react'
import { cx, fmtPKR } from '@/lib/format'
import { Num, useT } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { useTheme } from '@/theme/ThemeProvider'
import { LANGS, SKINS, SKIN_IDS } from '@/theme/tokens'
import { ThemeStudio } from '@/theme/ThemeStudio'
import { Badge, DirtyStatusBar, Segmented, Select } from '@/components/primitives'
import { TableDemo } from './TableDemo'
import { ActionButtonDemo, BlocksDemo, ContactDemo, CopyableDemo, DraftsDemo, ModalDemo, MultiSelectDemo, QrDemo, ScannerDemo } from './Demos'

const SECTIONS: { id: string; label: string; icon: ReactNode }[] = [
  { id: 'theme', label: 'Token Engine · skins, shells, language, motion', icon: <Palette size={15} /> },
  { id: 'table', label: 'DataAwareTable', icon: <Table2 size={15} /> },
  { id: 'multiselect', label: 'SearchableMultiSelect', icon: <CheckSquare size={15} /> },
  { id: 'scanner', label: 'DedicatedBulkScanner', icon: <ScanLine size={15} /> },
  { id: 'overlays', label: 'QuickViewDrawer · ActionGuardModal', icon: <LayoutGrid size={15} /> },
  { id: 'actionbutton', label: 'ActionButton', icon: <Sparkles size={15} /> },
  { id: 'copyable', label: 'CopyableValue', icon: <Copy size={15} /> },
  { id: 'contact', label: 'ContactActionPopover', icon: <Contact size={15} /> },
  { id: 'blocks', label: 'HoverActionTrigger · BlockContextMenu · BlockFrame', icon: <SlidersHorizontal size={15} /> },
  { id: 'qr', label: 'QrBarcodeActionBar', icon: <QrCode size={15} /> },
  { id: 'drafts', label: 'DirtyStatusBar · auto-draft', icon: <FileEdit size={15} /> },
]

/** Milestone 1 review bench: every primitive wired to the adapter (no inline mock arrays). */
export function ReviewBench({ embedded = false }: { embedded?: boolean } = {}) {
  const erp = useErp()
  const theme = useTheme()
  const t = useT()
  const [active, setActive] = useState('theme')
  const go = (id: string) => { setActive(id); document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  return (
    <div className="min-h-full flex flex-col">
      {!embedded && <header className="sticky top-0 z-30 h-12 border-b border-line bg-surface/95 backdrop-blur flex items-center gap-2 px-3">
        <img src={LOGO} alt="" className="w-7 h-7 rounded" />
        <div className="leading-tight me-2 hidden sm:block"><div className="font-semibold text-sm">Haseeb Autos ERP</div><div className="text-2xs text-muted">v3.3.5-SOT · Milestone 1 · Review Bench</div></div>
        {erp.health && <Badge className="hidden md:inline-flex" tone={erp.health.ok ? 'success' : 'danger'} dot pulse={!erp.health.ok}>{erp.health.kind === 'preview' ? 'Preview adapter' : 'Live API'} · <Num>{erp.health.counts?.products ?? 0}</Num> products · <Num>{erp.health.latencyMs}ms</Num></Badge>}
        {erp.error && <Badge tone="danger">{erp.error}</Badge>}
        <span className="flex-1" />
        <button type="button" onClick={() => erp.setOnline(!erp.online)} className={cx('chip border !py-1 !px-2.5', erp.online ? 'bg-success/10 text-success border-success/20' : 'bg-warning/15 text-warning border-warning/30')} title="Simulate offline to see Queued Offline states">{erp.online ? <Cloud size={13} /> : <CloudOff size={13} />} {erp.online ? t('s.online') : t('s.offline')}</button>
        <Segmented size="sm" value={theme.prefs.lang} onChange={theme.setLang} options={LANGS.map((l) => ({ value: l.id, label: <span className={l.id === 'ur' ? 'ur' : ''}>{l.native}</span>, title: l.label }))} />
        <Select value={theme.prefs.skin} onChange={(e) => theme.setSkin(e.target.value as typeof theme.prefs.skin)} options={SKIN_IDS.map((id) => ({ value: id, label: SKINS[id].name }))} className="!w-48 !min-h-[30px] text-xs hidden md:block" />
        <button type="button" onClick={() => theme.setMode(theme.resolvedMode === 'dark' ? 'light' : 'dark')} className="btn btn-ghost btn-icon" title="Light / Dark">{theme.resolvedMode === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
      </header>}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)]">
        <nav className={cx("hidden lg:block border-e border-line p-2 self-start overflow-auto", !embedded && "sticky top-12 h-[calc(100vh-48px)]")}>
          <div className="label px-3 py-2">Milestone 1 primitives</div>
          {SECTIONS.map((s) => <button key={s.id} type="button" onClick={() => go(s.id)} className={cx('w-full flex items-center gap-2 px-3 py-1.5 rounded-hbc-sm text-sm text-start', active === s.id ? 'bg-primary/10 text-primary font-medium' : 'text-ink/80 hover:bg-surface-2')}>{s.icon}<span className="truncate">{s.label}</span></button>)}
          <div className="px-3 pt-4 text-xs text-muted leading-relaxed">
            <div className="label mb-1">Stack (locked)</div>
            React 19.3 · TS 5.9 · Vite 8.4 · Tailwind 4.3 · TanStack Table 8 / Query 5 / Virtual 3 · Zod 4 · motion 14 · Dexie 4 · html5-qrcode · lucide
            <div className="label mt-3 mb-1">Live sample · <Num>{t('f.price')}</Num></div>
            <div className="flex flex-col gap-0.5"><Num>{fmtPKR(125430)}</Num><Num>0300-1234567</Num><Num>FL00000 · 6959375198888</Num></div>
          </div>
        </nav>

        <main className="p-3 md:p-5 flex flex-col gap-6 pb-24 min-w-0">
          <Section id="theme" title="-HBC- Token Engine" sub="8 skins × light/dark · 4 structural shells · 4 language modes · motion policy sliders. Everything applies instantly through runtime CSS variables — no CSS rebuild." onEnter={setActive}><div className="card p-4"><ThemeStudio /></div></Section>
          <Section id="table" title="DataAwareTable" sub="TanStack Table v8 + Virtual: sticky header & pinned columns, show/hide columns, saved views, expandable rows, Compact / Standard / Expand Context, shift-click range, bulk bar, hover-reveal ⋮, RBAC column removal, UTF-8 BOM CSV, client or server mode." onEnter={setActive}><TableDemo /></Section>
          <Section id="multiselect" title="SearchableMultiSelect" sub="Virtualized fuzzy multi-select; async loader bound to the adapter; chips, select-all-filtered, keyboard navigation, bottom sheet under 768px." onEnter={setActive}><MultiSelectDemo /></Section>
          <Section id="scanner" title="DedicatedBulkScanner" sub="html5-qrcode continuous camera scan (lazy-loaded) → staging grid with duplicate detection, qty, unknown codes, torch, camera switch, image fallback, manual multi-select fallback, Add All. Show/Hide persisted per area." onEnter={setActive}><ScannerDemo /></Section>
          <Section id="overlays" title="QuickViewDrawer · ActionGuardModal" sub="200 ms slide-over and modal (speed-policy scaled), Esc + click-outside with an inline unsaved guard, focus restore, stacking, RTL-aware side, bottom sheet on phones." onEnter={setActive}><ModalDemo /></Section>
          <Section id="actionbutton" title="ActionButton" sub="Inline spinner + % fill + live label, double-click lock, 1.5 s ✓, Queued Offline, error keeps form data, confirm step, explainable disabled state." onEnter={setActive}><ActionButtonDemo /></Section>
          <Section id="copyable" title="CopyableValue" sub="Click-to-copy with feedback for SKU, phone, ID, IBAN; masked API keys with reveal." onEnter={setActive}><CopyableDemo /></Section>
          <Section id="contact" title="ContactActionPopover" sub="Call · WhatsApp (prefilled) · SMS · Email · In-App Messenger · Copy — every action lands in the audit log." onEnter={setActive}><ContactDemo /></Section>
          <Section id="blocks" title="HoverActionTrigger · BlockContextMenu · BlockFrame" sub="WhatsApp-style hover reveal, the standard ⋮ block menu, Move Up/Down, collapse defaults (Always Expanded / Collapsed / Remember), density control, activity-aware edges." onEnter={setActive}><BlocksDemo /></Section>
          <Section id="qr" title="QrBarcodeActionBar" sub="Shareable link, QR (qrcode) and 1-D barcode (in-house EAN-13 / CODE128 encoder), Copy Link / Code / Image, Quick Share, print." onEnter={setActive}><QrDemo /></Section>
          <Section id="drafts" title="DirtyStatusBar · auto-draft" sub="useAutoDraft writes to Dexie after 600 ms; the bar shows Unsaved → Saving → Draft saved, offline and outbox counts. Reload the page to see the restore prompt." onEnter={setActive}><DraftsDemo /></Section>
        </main>
      </div>
      {!embedded && <DirtyStatusBar />}
    </div>
  )
}

function Section({ id, title, sub, children, onEnter }: { id: string; title: string; sub: string; children: ReactNode; onEnter: (id: string) => void }) {
  return (
    <section id={`sec-${id}`} className="scroll-mt-16 flex flex-col gap-3" onMouseEnter={() => onEnter(id)}>
      <div><h2 className="text-lg font-semibold tracking-tight">{title}</h2><p className="text-xs text-muted max-w-3xl">{sub}</p></div>
      {children}
    </section>
  )
}
