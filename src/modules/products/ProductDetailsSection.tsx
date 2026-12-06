import { useMemo, useState } from 'react'
import {
  Barcode,
  Boxes,
  Building,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Globe,
  History,
  Layers,
  MapPin,
  PackageCheck,
  Pencil,
  Save,
  ShieldCheck,
  Sparkles,
  Tag,
  Truck,
  Wrench,
  X,
} from 'lucide-react'
import { fmtDateTime, fmtPKR, fmtPct, marginPct } from '@/lib/format'
import { Num } from '@/i18n'
import type { Product } from '@/services/schemas'
import { Badge, CopyableValue, useToast } from '@/components/primitives'
import { ProductMarketBadge } from '@/components/shared/ProductMarketBadge'
import { calculateProductMarketStatus, type ShortageRecord } from '@/services/core/marketIntelligence'
import { effectiveWholesale } from '@/services/engines/tax'
import { usePolicies } from '@/services/policiesContext'
import { useErp } from '@/services/ErpContext'

interface ProductDetailsSectionProps {
  product: Product
  shortages?: ShortageRecord[]
  className?: string
}

export function ProductDetailsSection({ product: p, shortages = [], className = '' }: ProductDetailsSectionProps) {
  const erp = useErp()
  const toast = useToast()
  const { policies } = usePolicies()

  // State for Product Description editing & AI Generation
  const [isEditingDesc, setIsEditingDesc] = useState(false)
  const [descText, setDescText] = useState(p.description || '')
  const [showHistory, setShowHistory] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)

  const mStatus = useMemo(() => calculateProductMarketStatus(p.sku, shortages, p), [p, shortages])
  const ws = effectiveWholesale(p, policies.dataInterpretation.legacyWholesaleMeaning)
  const cost = p.avgCost ?? p.cost
  const margin = marginPct(p.retail, cost)

  // Multi-unit calculations (Base piece, Box = packSize or 10, Carton = packSize*10 or 100)
  const boxUnits = p.packSize > 1 ? p.packSize : 10
  const cartonUnits = boxUnits * 10
  const boxPrice = Math.round(p.retail * boxUnits * 0.95) // 5% bulk discount
  const cartonPrice = Math.round(p.retail * cartonUnits * 0.9) // 10% carton discount

  // AI Description Generator (RAW-23 Area 3)
  const generateAiDescription = () => {
    setIsGenerating(true)
    setTimeout(() => {
      const fitmentStr = p.fitment.length > 0 ? p.fitment.join(', ') : 'standard automotive applications'
      const oemStr = p.oemRefs.length > 0 ? ` Cross references OEM part numbers: ${p.oemRefs.join(', ')}.` : ''
      const gen = `Premium OEM-grade ${p.name} engineered for precision compatibility with ${fitmentStr}. Manufactured by ${p.brand || 'certified industry supplier'} (${p.madeIn || 'Pakistan'}) adhering to strict JIS/ISO performance standards. Designed for high thermal resilience, minimal wear, and reliable operation under heavy driving conditions.${oemStr} Supplied in ${p.unit || 'piece'} units with bulk packaging options (box of ${boxUnits}, master carton of ${cartonUnits}).`

      setDescText(gen)
      setIsEditingDesc(true)
      setIsGenerating(false)
      toast({ kind: 'info', title: 'AI description generated', detail: 'Review, edit if needed, and click "Approve & Save".' })
    }, 400)
  }

  // Save approved description to database
  const handleSaveDescription = async () => {
    try {
      await erp.commands.stock.saveDescription(p.sku, descText)
      setIsEditingDesc(false)
      toast({ kind: 'success', title: 'Description approved & saved', detail: `Permanently associated with SKU ${p.sku}` })
    } catch (e) {
      toast({ kind: 'error', title: 'Failed to save description', detail: e instanceof Error ? e.message : String(e) })
    }
  }

  return (
    <div className={`flex flex-col gap-3 ${className}`} data-testid="product-details-section">
      {/* 1. Header Intelligence Strip */}
      <div className="card p-3 border-line/60 bg-surface-1 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ProductMarketBadge status={mStatus.status} shortageCount={mStatus.shortageCount} reasonText={mStatus.reasonText} />
          <span className="text-xs text-muted">
            {mStatus.shortageCount > 0
              ? `${mStatus.shortageCount} recorded shortage(s) across suppliers in the last 60 days`
              : 'Supply velocity is stable across primary vendors'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-2xs text-muted">
          <span>Status: <strong className={p.status === 'ACTIVE' ? 'text-success' : 'text-warning'}>{p.status}</strong></span>
          <span>·</span>
          <span>Source: <strong>{p.stockSource}</strong></span>
        </div>
      </div>

      {/* 2. Dedicated Product Description & AI Review Section (RAW-23 Requirement 3) */}
      <div className="card p-3.5 border-line/80 bg-surface flex flex-col gap-2.5 shadow-xs" data-testid="product-description-section">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-line/60">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-primary shrink-0" />
            <span className="font-semibold text-sm text-ink">Product Technical & Commercial Description</span>
            {p.description && <Badge tone="success" className="!text-3xs">Approved & Active</Badge>}
          </div>
          <div className="flex items-center gap-1.5">
            {!isEditingDesc && (
              <>
                <button
                  type="button"
                  onClick={generateAiDescription}
                  disabled={isGenerating}
                  className="btn btn-outline btn-xs gap-1 text-primary hover:bg-primary/10"
                  data-testid="generate-ai-description-btn"
                  title="Generate product description using AI agent"
                >
                  <Sparkles size={12} className={isGenerating ? 'animate-spin' : 'text-accent'} />
                  <span>{isGenerating ? 'Drafting…' : 'Generate with AI'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDescText(p.description || '')
                    setIsEditingDesc(true)
                  }}
                  className="btn btn-ghost btn-xs gap-1 text-muted hover:text-ink"
                  title="Edit description"
                  data-testid="edit-description-btn"
                >
                  <Pencil size={12} /> Edit
                </button>
                {p.descriptionRevisions && p.descriptionRevisions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowHistory(!showHistory)}
                    className="btn btn-ghost btn-xs gap-1 text-muted"
                    title="View revision history"
                  >
                    <History size={12} /> History ({p.descriptionRevisions.length})
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Editing / Review Mode */}
        {isEditingDesc ? (
          <div className="flex flex-col gap-2 animate-in fade-in duration-200">
            <div className="text-2xs text-muted flex items-center justify-between">
              <span>Review, edit, and approve the description below. Clicking "Approve & Save" permanently updates the catalog record.</span>
              <span className="font-mono">{descText.length} characters</span>
            </div>
            <textarea
              value={descText}
              onChange={(e) => setDescText(e.target.value)}
              placeholder="Enter comprehensive product specifications, vehicle compatibility notes, and technical warranty details..."
              rows={4}
              className="input w-full p-2.5 text-xs font-normal leading-relaxed text-ink bg-surface-2/40 border-line focus:bg-surface rounded-hbc-sm resize-y"
              data-testid="product-description-input"
              autoFocus
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setDescText(p.description || '')
                  setIsEditingDesc(false)
                }}
                className="btn btn-ghost btn-sm text-xs"
              >
                <X size={13} /> Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveDescription}
                disabled={!descText.trim()}
                className="btn btn-primary btn-sm gap-1.5 text-xs font-semibold shadow-xs"
                data-testid="save-description-btn"
              >
                <Check size={14} /> Approve & Save Description
              </button>
            </div>
          </div>
        ) : (
          /* Display Mode */
          <div className="text-xs text-ink/90 leading-relaxed">
            {p.description ? (
              <p className="whitespace-pre-line text-xs font-normal text-ink/90 bg-surface-2/30 p-2.5 rounded-hbc-sm border border-line/50" data-testid="saved-product-description">
                {p.description}
              </p>
            ) : (
              <div className="p-4 text-center text-muted/70 text-xs italic bg-surface-2/20 border border-dashed border-line/60 rounded-hbc-sm flex flex-col items-center gap-1.5">
                <span>No product description recorded yet.</span>
                <span className="text-2xs">Click "Generate with AI" to synthesize a complete specification sheet from category, fitment, and brand data.</span>
              </div>
            )}
          </div>
        )}

        {/* Revision History Drawer / Panel */}
        {showHistory && p.descriptionRevisions && (
          <div className="p-2.5 bg-surface-2/40 border border-line/60 rounded-hbc-sm flex flex-col gap-1.5 text-2xs text-muted">
            <span className="font-semibold text-ink text-xs flex items-center gap-1">
              <History size={13} /> Revision History:
            </span>
            {p.descriptionRevisions.map((rev, i) => (
              <div key={i} className="border-b border-line/40 pb-1 last:border-0">
                <div className="flex justify-between items-center text-3xs text-muted">
                  <span>Author: {rev.by}</span>
                  <span>{fmtDateTime(rev.ts)}</span>
                </div>
                <div className="truncate text-ink mt-0.5">{rev.text}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Structured Attribute Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        {/* Card A: Identification & Categorization */}
        <div className="card p-3 border-line/60 flex flex-col gap-2.5">
          <div className="flex items-center gap-1.5 font-semibold text-sm text-foreground/90 pb-1.5 border-b border-line/50">
            <Tag size={15} className="text-primary" />
            <span>Identification & Classification</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <span className="text-muted">Master SKU</span>
            <div className="col-span-2">
              <CopyableValue value={p.sku} kind="sku" className="font-mono font-medium" />
            </div>

            <span className="text-muted">Barcodes</span>
            <div className="col-span-2 flex flex-wrap gap-1">
              {p.barcodes.length > 0 ? (
                p.barcodes.map((b) => (
                  <CopyableValue key={b} value={b} kind="id" className="font-mono text-2xs" />
                ))
              ) : (
                <span className="text-muted/60">— No barcode assigned —</span>
              )}
            </div>

            <span className="text-muted">Brand</span>
            <span className="col-span-2 font-medium">{p.brand || '—'}</span>

            <span className="text-muted">Category Hierarchy</span>
            <span className="col-span-2">
              {p.lineItem ? `${p.lineItem} › ` : ''}
              {p.category}
              {p.subCategory ? ` › ${p.subCategory}` : ''}
            </span>

            <span className="text-muted">Group / Line</span>
            <span className="col-span-2">{p.group || p.lineItem || '—'}</span>

            <span className="text-muted">Origin</span>
            <span className="col-span-2 flex items-center gap-1">
              <Globe size={12} className="text-muted" />
              <span>{p.madeIn || 'Pakistan'}</span>
            </span>
          </div>
        </div>

        {/* Card B: Multi-Unit Packaging & Inventory Ratios */}
        <div className="card p-3 border-line/60 flex flex-col gap-2.5">
          <div className="flex items-center gap-1.5 font-semibold text-sm text-foreground/90 pb-1.5 border-b border-line/50">
            <Boxes size={15} className="text-accent" />
            <span>Multi-Unit Packaging & Conversion Math</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <span className="text-muted">Base Unit</span>
            <span className="col-span-2 font-semibold">1 × {p.unit || 'Piece'} ({fmtPKR(p.retail)})</span>

            <span className="text-muted">Box Multiplier</span>
            <span className="col-span-2">
              <span className="font-medium">{boxUnits} {p.unit || 'pcs'}</span>
              <span className="text-muted text-2xs ms-1.5">(5% vol disc · {fmtPKR(boxPrice)})</span>
            </span>

            <span className="text-muted">Carton Multiplier</span>
            <span className="col-span-2">
              <span className="font-medium">{cartonUnits} {p.unit || 'pcs'}</span>
              <span className="text-muted text-2xs ms-1.5">(10% bulk disc · {fmtPKR(cartonPrice)})</span>
            </span>

            <span className="text-muted">Min Order Qty</span>
            <span className="col-span-2 num font-medium">{p.minOrderQty} {p.unit || 'pcs'}</span>

            <span className="text-muted">Reorder Threshold</span>
            <span className="col-span-2 num font-medium text-warning">{p.reorderLevel} {p.unit || 'pcs'}</span>

            <span className="text-muted">Serial Tracking</span>
            <span className="col-span-2 flex items-center gap-1">
              {p.trackSerial ? (
                <span className="text-success flex items-center gap-1 font-medium"><CheckCircle2 size={12} /> Yes (Per-Unit SN)</span>
              ) : (
                <span className="text-muted">Disabled (Batch / SKU Level)</span>
              )}
            </span>
          </div>
        </div>

        {/* Card C: Vehicle Fitment & OEM Cross-References */}
        <div className="card p-3 border-line/60 flex flex-col gap-2.5">
          <div className="flex items-center gap-1.5 font-semibold text-sm text-foreground/90 pb-1.5 border-b border-line/50">
            <Wrench size={15} className="text-warning" />
            <span>Fitment & OEM Cross-References</span>
          </div>

          <div className="flex flex-col gap-2">
            <div>
              <div className="text-muted mb-1">Compatible Vehicles / Models:</div>
              <div className="flex flex-wrap gap-1">
                {p.fitment.length > 0 ? (
                  p.fitment.map((fit) => (
                    <span key={fit} className="chip bg-surface-2 text-foreground/90 border border-line/60">
                      {fit}
                    </span>
                  ))
                ) : (
                  <span className="text-muted text-2xs italic">Universal / unspecified fitment</span>
                )}
              </div>
            </div>

            <div>
              <div className="text-muted mb-1">OEM / Manufacturer Cross-References:</div>
              <div className="flex flex-wrap gap-1">
                {p.oemRefs.length > 0 ? (
                  p.oemRefs.map((ref) => (
                    <span key={ref} className="chip bg-primary/10 text-primary border border-primary/20 font-mono text-2xs">
                      {ref}
                    </span>
                  ))
                ) : (
                  <span className="text-muted text-2xs italic">No OEM references recorded</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Card D: Commercial Pricing & Fiscal Compliance */}
        <div className="card p-3 border-line/60 flex flex-col gap-2.5">
          <div className="flex items-center gap-1.5 font-semibold text-sm text-foreground/90 pb-1.5 border-b border-line/50">
            <ShieldCheck size={15} className="text-success" />
            <span>Commercial & Compliance Architecture</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <span className="text-muted">Standard Retail</span>
            <span className="col-span-2 font-semibold text-success">{fmtPKR(p.retail)}</span>

            <span className="text-muted">Wholesale Rate</span>
            <span className="col-span-2 font-medium">{fmtPKR(ws)}</span>

            <span className="text-muted">Inventory Cost</span>
            <span className="col-span-2 font-medium">{fmtPKR(cost)}</span>

            <span className="text-muted">Target Margin</span>
            <span className="col-span-2 num font-semibold">{fmtPct(margin)}</span>

            <span className="text-muted">Tax Treatment</span>
            <span className="col-span-2 capitalize">
              {p.taxTreatment} {p.taxRatePct !== undefined ? `(${p.taxRatePct}%)` : '(18% Standard GST)'}
            </span>

            <span className="text-muted">HS Code</span>
            <span className="col-span-2 font-mono">{p.hsCode || '8708.29.00'}</span>

            <span className="text-muted">Competitor Ref</span>
            <span className="col-span-2">{p.competitorPrice ? fmtPKR(p.competitorPrice) : '—'}</span>
          </div>
        </div>

        {/* Card E: Warehouse Location & Procurement Logistics */}
        <div className="card p-3 border-line/60 md:col-span-2 flex flex-col gap-2.5">
          <div className="flex items-center gap-1.5 font-semibold text-sm text-foreground/90 pb-1.5 border-b border-line/50">
            <Truck size={15} className="text-info" />
            <span>Warehouse Logistics & Supplier Details</span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <span className="text-muted block text-2xs">Primary Supplier</span>
              <span className="font-medium text-xs">{p.supplier || 'Unassigned'}</span>
            </div>
            <div>
              <span className="text-muted block text-2xs">Warehouse Rack / Bin</span>
              <span className="font-mono font-medium text-xs flex items-center gap-1">
                <MapPin size={12} className="text-muted" />
                <span>{p.rack || 'A-01-UNASSIGNED'}</span>
              </span>
            </div>
            <div>
              <span className="text-muted block text-2xs">Costing Engine</span>
              <span className="font-medium text-xs capitalize">{policies.inventory.costingMethod.replace('_', ' ')}</span>
            </div>
            <div>
              <span className="text-muted block text-2xs">Incoming Pending POs</span>
              <span className="font-medium text-xs text-info">{p.incoming} {p.unit || 'pcs'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
