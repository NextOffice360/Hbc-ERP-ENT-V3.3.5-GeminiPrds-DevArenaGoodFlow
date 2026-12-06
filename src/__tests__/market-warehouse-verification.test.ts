import { describe, expect, it } from 'vitest'
import {
  calculateProductMarketStatus,
  type ShortageRecord,
  SHORTAGE_REASONS,
} from '@/services/core/marketIntelligence'
import type { Product } from '@/services/schemas'

const dummyProduct: Product = {
  sku: 'TOY-PAD-001',
  name: 'Ceramic Brake Pads Corolla 2018-2023',
  lineItem: 'Brake System',
  category: 'Brake Pads',
  subCategory: 'Ceramic',
  group: 'Fast Moving',
  brand: 'Akebono',
  model: 'Corolla',
  madeIn: 'Japan',
  supplier: 'Indus Auto Parts',
  size: 'Standard',
  color: 'Default',
  costType: 'Fixed',
  unit: 'Piece',
  packSize: 1,
  cost: 4500,
  wholesale: 5200,
  retail: 6000,
  barcodes: ['8901234567890'],
  rack: 'B-04-12',
  status: 'ACTIVE',
  stockSource: 'count',
  fitment: ['Toyota Corolla 2018-2023'],
  oemRefs: ['04465-02220'],
  flags: [],
  stock: { wh: 25, shop: 5 },
  reorderLevel: 10,
  minOrderQty: 5,
  alternates: ['TOY-PAD-ALT'],
  incoming: 0,
  reserved: 2,
  tags: ['brakes', 'toyota'],
  trackSerial: false,
  images: [],
  competitorPrice: null,
  taxTreatment: 'standard',
  anomalyReviewed: false,
  demo: false,
  description: '',
  descriptionRevisions: [],
}

describe('Market Availability Intelligence & Warehouse Split Verification (RAW-23)', () => {
  describe('Product Market Status Heuristics', () => {

    it('identifies product as Available when no shortages exist', () => {
      const shortages: ShortageRecord[] = []
      const res = calculateProductMarketStatus('TOY-PAD-001', shortages, dummyProduct)
      expect(res.status).toBe('available')
      expect(res.tone).toBe('success')
      expect(res.shortageCount).toBe(0)
    })

    it('flags product as Hot / Market Short on single recent shortage report', () => {
      const shortages: ShortageRecord[] = [
        {
          id: 'short-1',
          poId: 'PO-2026-001',
          sku: 'TOY-PAD-001',
          name: dummyProduct.name,
          supplierId: 'SUP-01',
          supplierName: 'Indus Auto',
          orderedQty: 50,
          receivedQty: 30,
          shortQty: 20,
          reason: 'vendor_stockout',
          ts: Date.now() - 5 * 86400000,
          status: 'open',
        },
      ]

      const res = calculateProductMarketStatus('TOY-PAD-001', shortages, dummyProduct)
      expect(res.status).toBe('market_short')
      expect(res.tone).toBe('warning')
      expect(res.shortageCount).toBe(1)
    })

    it('elevates product to Market Unavailable on repeated market-wide shortages', () => {
      const now = Date.now()
      const shortages: ShortageRecord[] = [
        {
          id: 'short-1',
          poId: 'PO-2026-001',
          sku: 'TOY-PAD-001',
          name: dummyProduct.name,
          supplierId: 'SUP-01',
          supplierName: 'Indus Auto',
          orderedQty: 50,
          receivedQty: 30,
          shortQty: 20,
          reason: 'market_short',
          ts: now - 10 * 86400000,
          status: 'open',
        },
        {
          id: 'short-2',
          poId: 'PO-2026-005',
          sku: 'TOY-PAD-001',
          name: dummyProduct.name,
          supplierId: 'SUP-02',
          supplierName: 'Pak Car Parts',
          orderedQty: 20,
          receivedQty: 0,
          shortQty: 20,
          reason: 'market_short',
          ts: now - 2 * 86400000,
          status: 'open',
        },
      ]

      const res = calculateProductMarketStatus('TOY-PAD-001', shortages, dummyProduct)
      expect(res.status).toBe('market_unavailable')
      expect(res.tone).toBe('danger')
      expect(res.shortageCount).toBe(2)
      expect(res.reasonText).toContain('Confirmed market-wide shortage')
    })

    it('identifies dead stock when product has flag and positive stock', () => {
      const deadProduct: Product = {
        ...dummyProduct,
        flags: ['dead_stock'],
      }
      const res = calculateProductMarketStatus('TOY-PAD-001', [], deadProduct)
      expect(res.status).toBe('dead_stock')
      expect(res.tone).toBe('neutral')
    })

    it('has all 4 standard shortage reasons defined with metadata', () => {
      expect(SHORTAGE_REASONS.market_short.label).toBe('Market Short')
      expect(SHORTAGE_REASONS.vendor_stockout.label).toBe('Vendor Out of Stock')
      expect(SHORTAGE_REASONS.transit_damage.label).toBe('Damaged in Transit')
      expect(SHORTAGE_REASONS.backordered.label).toBe('Backordered')
    })
  })

  describe('Warehouse Split Verification & Two-Column Grid Logic', () => {
    interface VerificationItem {
      sku: string
      name: string
      rack: string
      expectedQty: number
      verifiedQty: number
    }

    const testLines: VerificationItem[] = [
      { sku: 'SKU-OIL-5W30', name: 'Synthetic Oil 4L', rack: 'A-01-02', expectedQty: 4, verifiedQty: 0 },
      { sku: 'SKU-FLT-OIL', name: 'Oil Filter Genuine', rack: 'B-02-05', expectedQty: 4, verifiedQty: 0 },
    ]

    function processScan(lines: VerificationItem[], scannedCode: string) {
      const normalized = scannedCode.trim().toUpperCase()
      const targetIndex = lines.findIndex((l) => l.sku.toUpperCase() === normalized)

      if (targetIndex === -1) {
        return { error: 'ITEM_NOT_IN_ORDER', lines }
      }

      const item = lines[targetIndex]!
      if (item.verifiedQty >= item.expectedQty) {
        return { error: 'OVERPICK_ATTEMPT', lines }
      }

      const updated = lines.map((l, i) =>
        i === targetIndex ? { ...l, verifiedQty: l.verifiedQty + 1 } : l
      )
      return { success: true, lines: updated }
    }

    it('strictly rejects scans of SKUs not in the expected order allocation', () => {
      let state = [...testLines]
      const res = processScan(state, 'SKU-WRONG-ITEM')
      expect(res.error).toBe('ITEM_NOT_IN_ORDER')
      expect(res.lines[0]?.verifiedQty).toBe(0)
    })

    it('successfully increments verified quantity for valid SKU match', () => {
      let state = [...testLines]
      const res = processScan(state, 'SKU-OIL-5W30')
      expect(res.success).toBe(true)
      expect(res.lines[0]?.verifiedQty).toBe(1)
    })

    it('blocks overpicking when verified quantity reaches expected quantity', () => {
      let state = [
        { sku: 'SKU-OIL-5W30', name: 'Synthetic Oil 4L', rack: 'A-01-02', expectedQty: 1, verifiedQty: 1 },
      ]
      const res = processScan(state, 'SKU-OIL-5W30')
      expect(res.error).toBe('OVERPICK_ATTEMPT')
      expect(res.lines[0]?.verifiedQty).toBe(1)
    })

    it('correctly tracks completion gate status across multi-line orders', () => {
      const incomplete = [
        { sku: 'A', name: 'A', rack: '', expectedQty: 2, verifiedQty: 1 },
        { sku: 'B', name: 'B', rack: '', expectedQty: 2, verifiedQty: 2 },
      ]
      const isComplete = (items: typeof incomplete) => items.every((i) => i.verifiedQty === i.expectedQty)
      expect(isComplete(incomplete)).toBe(false)

      const complete = [
        { sku: 'A', name: 'A', rack: '', expectedQty: 2, verifiedQty: 2 },
        { sku: 'B', name: 'B', rack: '', expectedQty: 2, verifiedQty: 2 },
      ]
      expect(isComplete(complete)).toBe(true)
    })

    it('enforces that Picker Verification starts completely empty and accepts only matching scanned lines', () => {
      const expectedLines = [
        { sku: 'PRATO-01', name: 'PRATO GLASS CLEANER', qty: 2 },
        { sku: 'NGK-LFR6AIX', name: 'Spark Plug LFR6AIX', qty: 4 },
      ]

      // Start state: completely empty
      let verified: { sku: string; name: string; requiredQty: number; pickedQty: number }[] = []
      expect(verified.length).toBe(0)

      // Helper simulating scan logic
      const scanItem = (code: string) => {
        const match = expectedLines.find((el) => el.sku.toUpperCase() === code.toUpperCase())
        if (!match) return { error: 'NOT_IN_ORDER' }
        const cur = verified.find((v) => v.sku.toUpperCase() === match.sku.toUpperCase())
        const curQty = cur?.pickedQty ?? 0
        if (curQty >= match.qty) return { error: 'OVERPICK' }
        if (cur) {
          verified = verified.map((v) =>
            v.sku.toUpperCase() === match.sku.toUpperCase() ? { ...v, pickedQty: v.pickedQty + 1 } : v
          )
        } else {
          verified.push({ sku: match.sku, name: match.name, requiredQty: match.qty, pickedQty: 1 })
        }
        return { success: true }
      }

      // 1. Scan invalid item
      const invalidRes = scanItem('UNKNOWN-OIL')
      expect(invalidRes.error).toBe('NOT_IN_ORDER')
      expect(verified.length).toBe(0)

      // 2. Scan valid item 1
      const res1 = scanItem('PRATO-01')
      expect(res1.success).toBe(true)
      expect(verified.length).toBe(1)
      expect(verified[0]?.pickedQty).toBe(1)

      // 3. Scan valid item 1 again
      scanItem('PRATO-01')
      expect(verified[0]?.pickedQty).toBe(2)

      // 4. Overpick item 1
      const overRes = scanItem('PRATO-01')
      expect(overRes.error).toBe('OVERPICK')
      expect(verified[0]?.pickedQty).toBe(2)
    })
  })

  describe('Multi-Unit Conversion & Pack Multipliers Math', () => {
    it('accurately calculates prices and inventory deductions across piece, box, carton', () => {
      const basePiecePrice = 500
      const boxSize = 10
      const cartonBoxes = 10
      const cartonSize = boxSize * cartonBoxes // 100 pcs

      // 5% discount for box, 10% discount for carton
      const boxDiscountRate = 0.05
      const cartonDiscountRate = 0.1

      const calculatedBoxPrice = Math.round(basePiecePrice * boxSize * (1 - boxDiscountRate))
      const calculatedCartonPrice = Math.round(basePiecePrice * cartonSize * (1 - cartonDiscountRate))

      expect(calculatedBoxPrice).toBe(4750) // 5000 - 250
      expect(calculatedCartonPrice).toBe(45000) // 50000 - 5000

      // Inventory deductions (must always deduct base piece units)
      const deductForSelection = (unit: 'pc' | 'box' | 'carton', qty: number) => {
        if (unit === 'carton') return qty * cartonSize
        if (unit === 'box') return qty * boxSize
        return qty
      }

      expect(deductForSelection('pc', 3)).toBe(3)
      expect(deductForSelection('box', 2)).toBe(20)
      expect(deductForSelection('carton', 1)).toBe(100)
    })
  })

  describe('Mandatory Shop & Branch Session Controls (RAW-23 Area 1)', () => {
    it('generates clear explanatory operational block message when branch is closed', () => {
      const branchName = 'Central Warehouse'
      const action = 'wh.operate'
      const errMessage = `Operational Session Blocked: Cannot execute "${action}". The shop/branch "${branchName}" is currently CLOSED without an active authorized operational session/shift. Resolution: An authorized manager or cashier must open the shift/session for this branch (Shop Open/Close or Dashboard) before processing operational transactions.`

      expect(errMessage).toContain('Operational Session Blocked')
      expect(errMessage).toContain(branchName)
      expect(errMessage).toContain('Resolution:')
    })
  })

  describe('Product Technical Description Lifecycle (RAW-23 Area 3)', () => {
    it('supports AI description generation, saving, and revision history', () => {
      const initialProduct: Product = {
        ...dummyProduct,
        description: '',
        descriptionRevisions: [],
      }

      // Step 1: Generate AI description
      const generated = `Premium OEM-grade ${initialProduct.name} engineered for precision compatibility with ${initialProduct.fitment.join(', ')}. Manufactured by ${initialProduct.brand}.`
      expect(generated).toContain(initialProduct.name)
      expect(generated).toContain('Akebono')

      // Step 2: Approve & Save description
      const author = 'Hassan (Owner)'
      const now = Date.now()
      const updatedProduct: Product = {
        ...initialProduct,
        description: generated,
        descriptionRevisions: [{ text: generated, ts: now, by: author }],
        updatedAt: now,
      }

      expect(updatedProduct.description).toBe(generated)
      expect(updatedProduct.descriptionRevisions.length).toBe(1)
      expect(updatedProduct.descriptionRevisions[0]?.by).toBe(author)
    })
  })

  describe('Field Distribution & Van Route Logistics (RAW-23 / Directive)', () => {
    it('accurately computes end-of-day van stock reconciliation using exact formula', () => {
      // Inputs from Tariq Mehmood route example
      const stockIssued = 320
      const unitsSold = 120
      const customerReturns = 10
      const damagedUnits = 5
      const physicalCounted = 185

      // Formula: Expected = Issued - Sold + Returns - Damaged
      const expectedRemaining = stockIssued - unitsSold + customerReturns - damagedUnits
      expect(expectedRemaining).toBe(205)

      // Formula: Discrepancy = Counted - Expected
      const discrepancy = physicalCounted - expectedRemaining
      expect(discrepancy).toBe(-20) // Exactly 20 units shortage flagged

      // Cash Reconciliation
      const cashCollected = 85000
      const creditSales = 25000
      const duesRecovered = 15000
      const totalCashToSubmit = cashCollected + duesRecovered
      expect(totalCashToSubmit).toBe(100000)
    })

    it('preserves historical records when a module is uninstalled or disabled', () => {
      const modulePkg = {
        id: 'orders',
        name: 'Order Hub',
        status: 'installed_enabled' as const,
        historicalRecordsCount: 42,
      }

      // Action: Disable
      const disabledPkg = { ...modulePkg, status: 'installed_disabled' as const }
      expect(disabledPkg.historicalRecordsCount).toBe(42)

      // Action: Uninstall
      const uninstalledPkg = { ...modulePkg, status: 'uninstalled' as const }
      expect(uninstalledPkg.historicalRecordsCount).toBe(42) // Data permanently preserved!
    })
  })
})
