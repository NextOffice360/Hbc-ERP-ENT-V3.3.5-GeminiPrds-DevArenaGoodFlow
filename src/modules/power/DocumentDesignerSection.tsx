import { useState, useMemo } from 'react'
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  FileSpreadsheet,
  FileText,
  Image,
  LayoutTemplate,
  Paintbrush,
  Palette,
  Printer,
  QrCode,
  Save,
  Sliders,
  Type,
} from 'lucide-react'
import { cx, fmtPKR } from '@/lib/format'
import { Num } from '@/i18n'
import { useErp } from '@/services/ErpContext'
import { usePolicies } from '@/services/policiesContext'
import { ActionButton, Badge, Field, Input, NumberInput, Select, Textarea, Toggle, useToast } from '@/components/primitives'

export type DocumentType =
  | 'invoice'
  | 'po'
  | 'grn'
  | 'challan'
  | 'gatepass'
  | 'siv'
  | 'packingslip'
  | 'receipt'

export interface DocumentConfig {
  showLogo: boolean
  logoUrl: string
  companyTitle: string
  tagline: string
  ntnStrn: string
  showBankDetails: boolean
  bankInfo: string
  showRaastQr: boolean
  termsAndConditions: string
  showSignatureLine: boolean
  signatureTitle: string
  paperSize: '80mm' | '58mm' | 'A4' | 'A5'
  accentColor: string
}

const DEFAULT_DOC_CONFIG: Record<DocumentType, DocumentConfig> = {
  invoice: {
    showLogo: true,
    logoUrl: '/icons/icon.svg',
    companyTitle: 'Haseeb Autos (Pvt) Ltd.',
    tagline: 'Leading Genuine Auto Parts & Lubricants Distributor',
    ntnStrn: 'NTN: 8812345-7 · STRN: 3277876123456',
    showBankDetails: true,
    bankInfo: 'Meezan Bank · AC: 0201-0105882191 · IBAN: PK64MEZN0002010105882191',
    showRaastQr: true,
    termsAndConditions: '1. Goods once sold cannot be returned without original receipt within 7 days.\n2. Electrical items, globes, and sensors carry manufacturer warranty only.',
    showSignatureLine: true,
    signatureTitle: 'Authorized Signatory & Stamp',
    paperSize: 'A4',
    accentColor: '#1e40af',
  },
  po: {
    showLogo: true,
    logoUrl: '/icons/icon.svg',
    companyTitle: 'Haseeb Autos — Procurement Division',
    tagline: 'Official Vendor Purchase Contract',
    ntnStrn: 'NTN: 8812345-7 · STRN: 3277876123456',
    showBankDetails: false,
    bankInfo: '',
    showRaastQr: false,
    termsAndConditions: '1. Deliveries must strictly match confirmed OEM part numbers.\n2. Quality inspection conducted at central dock before GRN acceptance.',
    showSignatureLine: true,
    signatureTitle: 'Head of Procurement',
    paperSize: 'A4',
    accentColor: '#059669',
  },
  grn: {
    showLogo: true,
    logoUrl: '/icons/icon.svg',
    companyTitle: 'Haseeb Autos — Warehouse Receiving Dock',
    tagline: 'Goods Receipt & Inspection Note (GRN)',
    ntnStrn: 'Warehouse Dock Central',
    showBankDetails: false,
    bankInfo: '',
    showRaastQr: false,
    termsAndConditions: 'Dock tally record. Discrepancies (damaged/short) recorded for supplier debit claim.',
    showSignatureLine: true,
    signatureTitle: 'Storekeeper / Receiving Officer',
    paperSize: 'A4',
    accentColor: '#d97706',
  },
  challan: {
    showLogo: true,
    logoUrl: '/icons/icon.svg',
    companyTitle: 'Haseeb Autos — Delivery Challan',
    tagline: 'Official Goods in Transit Transport Authorization',
    ntnStrn: 'NTN: 8812345-7',
    showBankDetails: false,
    bankInfo: '',
    showRaastQr: false,
    termsAndConditions: 'Transit document. Carrier or driver must obtain receiver signature and stamp on handover.',
    showSignatureLine: true,
    signatureTitle: 'Receiver Signature & Workshop Stamp',
    paperSize: 'A5',
    accentColor: '#3b82f6',
  },
  gatepass: {
    showLogo: true,
    logoUrl: '/icons/icon.svg',
    companyTitle: 'Haseeb Autos — Warehouse Security Gate Pass',
    tagline: 'Authorized Outgoing Material Clearance',
    ntnStrn: 'Security Gate 1 Clearance',
    showBankDetails: false,
    bankInfo: '',
    showRaastQr: false,
    termsAndConditions: 'Security checkpoint: Verify carton count and vehicle number before allowing gate exit.',
    showSignatureLine: true,
    signatureTitle: 'Security Officer Sign & Stamp',
    paperSize: 'A5',
    accentColor: '#dc2626',
  },
  siv: {
    showLogo: true,
    logoUrl: '/icons/icon.svg',
    companyTitle: 'Haseeb Autos — Stock Issue Voucher (SIV)',
    tagline: 'Warehouse Custody Transfer to Van Location',
    ntnStrn: 'Internal Custody Transfer Document',
    showBankDetails: false,
    bankInfo: '',
    showRaastQr: false,
    termsAndConditions: 'Custody transfer only: Stock remains company asset in van custody until sales invoice is generated.',
    showSignatureLine: true,
    signatureTitle: 'Salesman Custody Acknowledgment',
    paperSize: 'A4',
    accentColor: '#7c3aed',
  },
  packingslip: {
    showLogo: true,
    logoUrl: '/icons/icon.svg',
    companyTitle: 'Haseeb Autos — Order Packing Slip',
    tagline: 'Verified Box Contents & Weight Manifest',
    ntnStrn: '',
    showBankDetails: false,
    bankInfo: '',
    showRaastQr: false,
    termsAndConditions: 'Inspected and sealed by warehouse quality station.',
    showSignatureLine: false,
    signatureTitle: '',
    paperSize: 'A5',
    accentColor: '#475569',
  },
  receipt: {
    showLogo: false,
    logoUrl: '',
    companyTitle: 'HASEEB AUTOS',
    tagline: 'Thermal Counter Cash Receipt',
    ntnStrn: 'NTN: 8812345-7',
    showBankDetails: false,
    bankInfo: '',
    showRaastQr: true,
    termsAndConditions: 'Shukriya! Visit again.\nExchange within 3 days with receipt.',
    showSignatureLine: false,
    signatureTitle: '',
    paperSize: '80mm',
    accentColor: '#000000',
  },
}

/**
 * Visual Document & Print Designer (RAW-23 / Section 4.H):
 * Allows the business owner to visually customize headers, footers, logos, bank details,
 * terms & conditions, and signature lines across all 8 enterprise business documents with live preview.
 */
export function DocumentDesignerSection() {
  const toast = useToast()
  const [selectedDoc, setSelectedDoc] = useState<DocumentType>('invoice')
  const [configs, setConfigs] = useState<Record<DocumentType, DocumentConfig>>(DEFAULT_DOC_CONFIG)

  const activeCfg = configs[selectedDoc]

  const updateConfig = <K extends keyof DocumentConfig>(key: K, val: DocumentConfig[K]) => {
    setConfigs((prev) => ({
      ...prev,
      [selectedDoc]: {
        ...prev[selectedDoc],
        [key]: val,
      },
    }))
  }

  const handleSave = () => {
    localStorage.setItem('hbc:doc_templates', JSON.stringify(configs))
    toast({ kind: 'success', title: 'Document Template Saved', detail: `Changes applied to ${selectedDoc.toUpperCase()} printouts.` })
  }

  const handleReset = () => {
    setConfigs(DEFAULT_DOC_CONFIG)
    toast({ kind: 'info', title: 'Templates Reset', detail: 'Restored original default print layouts.' })
  }

  return (
    <div className="flex flex-col gap-4 text-sm" data-testid="document-designer-section">
      {/* Header */}
      <div className="card p-3.5 bg-surface-2/40 border border-line flex flex-col gap-2">
        <div className="flex items-center justify-between pb-1 border-b border-line/60">
          <div className="flex items-center gap-2">
            <LayoutTemplate size={18} className="text-primary" />
            <span className="font-bold text-sm text-ink">Zero-Code Document & Print Designer</span>
          </div>
          <Badge tone="info" className="text-2xs font-semibold">WYSIWYG Print Customization</Badge>
        </div>
        <p className="text-xs text-muted leading-relaxed">
          Customize official document headers, logos, tax credentials, bank accounts, signature authorizations, and legal terms.
          Changes reflect immediately across PDF downloads, physical thermal printers, and desktop print dialogs.
        </p>
      </div>

      {/* Document Selector Pills */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'invoice', label: 'Sales Invoice (#INV)' },
          { id: 'po', label: 'Purchase Order (#PO)' },
          { id: 'grn', label: 'Goods Receipt (#GRN)' },
          { id: 'challan', label: 'Delivery Challan (#DC)' },
          { id: 'gatepass', label: 'Gate Pass (#GP)' },
          { id: 'siv', label: 'Stock Issue Voucher (#SIV)' },
          { id: 'packingslip', label: 'Packing Slip (#PS)' },
          { id: 'receipt', label: 'Counter POS Receipt' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelectedDoc(item.id as DocumentType)}
            className={cx(
              'px-3 py-1.5 rounded-hbc-sm text-xs font-medium border transition-colors',
              selectedDoc === item.id
                ? 'bg-primary text-white border-primary shadow-xs'
                : 'bg-surface hover:bg-surface-2 border-line text-ink'
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Editor & Live Preview Split Pane */}
      <div className="grid lg:grid-cols-[1fr_1.1fr] gap-4 items-start">
        {/* Left: Configuration Form */}
        <div className="card p-4 border border-line flex flex-col gap-3 bg-surface shadow-xs">
          <div className="font-bold text-xs uppercase tracking-wider text-ink pb-1.5 border-b border-line flex items-center justify-between">
            <span>Template Settings · {selectedDoc.toUpperCase()}</span>
            <span className="text-2xs text-muted">Layout: {activeCfg.paperSize}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Paper Size Format">
              <Select
                value={activeCfg.paperSize}
                onChange={(e) => updateConfig('paperSize', e.target.value as never)}
                options={[
                  { value: 'A4', label: 'A4 Full Sheet (Office Standard)' },
                  { value: 'A5', label: 'A5 Half Sheet (Voucher / Challan)' },
                  { value: '80mm', label: '80mm Thermal (POS Counter)' },
                  { value: '58mm', label: '58mm Mobile (Van Bluetooth)' },
                ]}
                className="!h-8 text-xs"
              />
            </Field>

            <Field label="Accent Brand Color">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={activeCfg.accentColor}
                  onChange={(e) => updateConfig('accentColor', e.target.value)}
                  className="w-8 h-8 rounded border border-line cursor-pointer"
                />
                <span className="font-mono text-xs">{activeCfg.accentColor}</span>
              </div>
            </Field>
          </div>

          <Field label="Company / Entity Title">
            <Input
              value={activeCfg.companyTitle}
              onChange={(e) => updateConfig('companyTitle', e.target.value)}
              className="!h-8 text-xs font-semibold"
            />
          </Field>

          <Field label="Header Subtitle / Tagline">
            <Input
              value={activeCfg.tagline}
              onChange={(e) => updateConfig('tagline', e.target.value)}
              className="!h-8 text-xs"
            />
          </Field>

          <Field label="Tax Registration (NTN / STRN)">
            <Input
              value={activeCfg.ntnStrn}
              onChange={(e) => updateConfig('ntnStrn', e.target.value)}
              className="!h-8 text-xs num"
            />
          </Field>

          <div className="p-2.5 bg-surface-2/40 rounded border border-line/60 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">Bank Details & Raast QR</span>
              <Toggle
                checked={activeCfg.showBankDetails}
                onChange={(v) => updateConfig('showBankDetails', v)}
                label=""
              />
            </div>
            {activeCfg.showBankDetails && (
              <Input
                value={activeCfg.bankInfo}
                onChange={(e) => updateConfig('bankInfo', e.target.value)}
                placeholder="Bank Name · Account Number · IBAN"
                className="!h-8 text-xs font-mono"
              />
            )}
          </div>

          <Field label="Terms & Conditions (Footer Notes)">
            <Textarea
              value={activeCfg.termsAndConditions}
              onChange={(e) => updateConfig('termsAndConditions', e.target.value)}
              rows={3}
              className="text-xs"
            />
          </Field>

          <div className="p-2.5 bg-surface-2/40 rounded border border-line/60 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">Authorized Signature & Stamp Line</span>
              <Toggle
                checked={activeCfg.showSignatureLine}
                onChange={(v) => updateConfig('showSignatureLine', v)}
                label=""
              />
            </div>
            {activeCfg.showSignatureLine && (
              <Input
                value={activeCfg.signatureTitle}
                onChange={(e) => updateConfig('signatureTitle', e.target.value)}
                placeholder="Signatory Title e.g. Warehouse Supervisor"
                className="!h-8 text-xs"
              />
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-line/60">
            <button
              type="button"
              onClick={handleReset}
              className="btn btn-ghost btn-xs text-muted hover:text-ink"
            >
              Reset to Factory Layout
            </button>
            <ActionButton
              variant="primary"
              size="sm"
              onClick={handleSave}
              className="font-bold gap-1 px-4"
            >
              <Save size={14} /> Save Template
            </ActionButton>
          </div>
        </div>

        {/* Right: Live Visual Document Preview */}
        <div className="card p-4 border-2 border-primary/30 flex flex-col gap-3 bg-surface-1 shadow-md">
          <div className="flex items-center justify-between pb-1.5 border-b border-line">
            <span className="font-bold text-xs uppercase tracking-wider text-muted flex items-center gap-1.5">
              <Eye size={14} className="text-primary" /> Live Document Print Preview
            </span>
            <Badge tone="success" className="font-mono text-2xs">WYSIWYG {activeCfg.paperSize}</Badge>
          </div>

          {/* Document Sheet Simulation */}
          <div
            className={cx(
              'bg-white text-slate-900 rounded p-4 font-sans shadow-lg mx-auto w-full transition-all border border-slate-200',
              activeCfg.paperSize === '80mm' ? 'max-w-[320px] text-xs' : 'max-w-lg text-xs'
            )}
            style={{ minHeight: '380px' }}
          >
            {/* Header */}
            <div className="border-b-2 pb-2 mb-2" style={{ borderColor: activeCfg.accentColor }}>
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="font-bold text-sm tracking-tight" style={{ color: activeCfg.accentColor }}>
                    {activeCfg.companyTitle}
                  </h2>
                  <div className="text-3xs text-slate-500">{activeCfg.tagline}</div>
                  {activeCfg.ntnStrn && <div className="text-3xs text-slate-600 font-mono mt-0.5">{activeCfg.ntnStrn}</div>}
                </div>
                <div className="text-end">
                  <div className="font-mono font-bold text-xs text-slate-800">
                    {selectedDoc.toUpperCase()}-2026-8812
                  </div>
                  <div className="text-3xs text-slate-400">Date: 05 Dec 2026</div>
                </div>
              </div>
            </div>

            {/* Sample Table */}
            <div className="mb-3">
              <table className="w-full text-3xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 font-bold">
                    <th className="py-1 px-1.5 text-start">Item & Description</th>
                    <th className="py-1 px-1 text-center">Rack</th>
                    <th className="py-1 px-1 text-end">Qty</th>
                    <th className="py-1 px-1.5 text-end">Rate</th>
                    <th className="py-1 px-1.5 text-end">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-1 px-1.5 font-medium">Brake Pads Corolla 2018-2023</td>
                    <td className="py-1 px-1 text-center text-slate-400">B-02</td>
                    <td className="py-1 px-1 text-end font-bold">2</td>
                    <td className="py-1 px-1.5 text-end">6,000</td>
                    <td className="py-1 px-1.5 text-end font-semibold">12,000</td>
                  </tr>
                  <tr>
                    <td className="py-1 px-1.5 font-medium">Synthetic Engine Oil 4L</td>
                    <td className="py-1 px-1 text-center text-slate-400">A-01</td>
                    <td className="py-1 px-1 text-end font-bold">1</td>
                    <td className="py-1 px-1.5 text-end">4,800</td>
                    <td className="py-1 px-1.5 text-end font-semibold">4,800</td>
                  </tr>
                </tbody>
              </table>

              <div className="flex justify-between items-center pt-1.5 border-t-2 border-slate-800 mt-2 text-2xs font-bold">
                <span>Net Payable:</span>
                <span className="font-mono text-sm" style={{ color: activeCfg.accentColor }}>
                  Rs 16,800
                </span>
              </div>
            </div>

            {/* Bank Info */}
            {activeCfg.showBankDetails && activeCfg.bankInfo && (
              <div className="p-1.5 bg-slate-50 border border-slate-200 rounded text-3xs text-slate-600 mb-2">
                <span className="font-bold text-slate-800 block">Bank Account / Raast Payment:</span>
                <span className="font-mono">{activeCfg.bankInfo}</span>
              </div>
            )}

            {/* Terms and Conditions */}
            {activeCfg.termsAndConditions && (
              <div className="text-3xs text-slate-500 whitespace-pre-line border-t border-slate-200 pt-1.5 mb-3">
                {activeCfg.termsAndConditions}
              </div>
            )}

            {/* Signature Line */}
            {activeCfg.showSignatureLine && (
              <div className="flex justify-end pt-4 mt-2">
                <div className="text-center w-36 border-t border-slate-400 pt-1">
                  <span className="text-3xs font-semibold text-slate-700 block">{activeCfg.signatureTitle}</span>
                  <span className="text-3xs text-slate-400 italic">Signature & Stamp</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
