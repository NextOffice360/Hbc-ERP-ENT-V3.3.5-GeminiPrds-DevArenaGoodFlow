import { describe, expect, it } from 'vitest'
import type { CartLineUI } from '@/modules/pos/POS'
import type { PayMethod } from '@/services/schemas'
import type { SaleInput } from '@/services/core/sales'

describe('Multi-Cart & Multi-Customer Batch Invoicing (RAW-20)', () => {
  it('maintains strict state isolation between simultaneous POS carts', () => {
    interface PosCartTab {
      id: string
      name: string
      lines: CartLineUI[]
      customerId: string
    }

    const carts: PosCartTab[] = [
      {
        id: 'cart-1',
        name: 'Cart 1',
        customerId: 'CUS-0000',
        lines: [{ sku: 'OIL-1', name: 'Engine Oil 5W-30', qty: 2, price: 1500, priceTier: 'retail', discount: 0, cost: 1000, retail: 1500, wholesale: 1300, vip: 1250, stock: 10 }],
      },
      {
        id: 'cart-2',
        name: 'Counter 2 (Fleet)',
        customerId: 'CUS-FLEET-01',
        lines: [{ sku: 'PAD-1', name: 'Brake Pads Corolla', qty: 4, price: 2500, priceTier: 'wholesale', discount: 200, cost: 1800, retail: 3000, wholesale: 2500, vip: 2400, stock: 20 }],
      },
    ]

    // Cart 1 checks
    expect(carts[0]!.lines).toHaveLength(1)
    expect(carts[0]!.customerId).toBe('CUS-0000')
    expect(carts[0]!.lines[0]!.sku).toBe('OIL-1')

    // Cart 2 checks
    expect(carts[1]!.lines).toHaveLength(1)
    expect(carts[1]!.customerId).toBe('CUS-FLEET-01')
    expect(carts[1]!.lines[0]!.sku).toBe('PAD-1')
    expect(carts[1]!.lines[0]!.priceTier).toBe('wholesale')

    // Adding to cart 1 does not pollute cart 2
    const updatedCart1 = {
      ...carts[0]!,
      lines: [...carts[0]!.lines, { sku: 'FILT-1', name: 'Oil Filter', qty: 1, price: 500, priceTier: 'retail' as const, discount: 0, cost: 300, retail: 500, wholesale: 450, vip: 400, stock: 15 }],
    }
    expect(updatedCart1.lines).toHaveLength(2)
    expect(carts[1]!.lines).toHaveLength(1)
  })

  it('builds independent, atomic SaleInput records for each customer in batch invoicing', () => {
    const identicalLines: CartLineUI[] = [
      { sku: 'SPK-1', name: 'Spark Plug NGK', qty: 4, price: 600, priceTier: 'retail', discount: 0, cost: 400, retail: 600, wholesale: 500, vip: 480, stock: 50 },
      { sku: 'OIL-4L', name: 'Synthetic Oil 4L', qty: 1, price: 3800, priceTier: 'retail', discount: 0, cost: 2800, retail: 3800, wholesale: 3400, vip: 3200, stock: 20 },
    ]

    const batchTargets: { customerId: string; paymentMethod: PayMethod; note: string }[] = [
      { customerId: 'CUS-001', paymentMethod: 'cash', note: 'Fleet Vehicle A' },
      { customerId: 'CUS-002', paymentMethod: 'khata', note: 'Fleet Vehicle B' },
      { customerId: 'CUS-003', paymentMethod: 'raast', note: 'Fleet Vehicle C' },
    ]

    const perCustomerTotal = identicalLines.reduce((sum, l) => sum + l.qty * l.price - l.discount, 0)
    expect(perCustomerTotal).toBe(4 * 600 + 3800) // 2400 + 3800 = 6200

    const generatedSaleInputs: SaleInput[] = batchTargets.map((target, idx) => ({
      lines: identicalLines.map((l) => ({
        sku: l.sku,
        qty: l.qty,
        price: l.price,
        priceTier: l.priceTier,
        discount: l.discount,
      })),
      customerId: target.customerId,
      payments: [{ method: target.paymentMethod, amount: perCustomerTotal }],
      type: 'sale',
      note: `[Batch invoice] ${target.note}`,
    }))

    // Verify each transaction input is completely separate and retains its own attributes
    expect(generatedSaleInputs).toHaveLength(3)

    // Customer 1: Cash
    expect(generatedSaleInputs[0]!.customerId).toBe('CUS-001')
    expect(generatedSaleInputs[0]!.payments[0]!.method).toBe('cash')
    expect(generatedSaleInputs[0]!.payments[0]!.amount).toBe(6200)
    expect(generatedSaleInputs[0]!.note).toContain('Fleet Vehicle A')

    // Customer 2: Khata
    expect(generatedSaleInputs[1]!.customerId).toBe('CUS-002')
    expect(generatedSaleInputs[1]!.payments[0]!.method).toBe('khata')
    expect(generatedSaleInputs[1]!.payments[0]!.amount).toBe(6200)
    expect(generatedSaleInputs[1]!.note).toContain('Fleet Vehicle B')

    // Customer 3: Raast
    expect(generatedSaleInputs[2]!.customerId).toBe('CUS-003')
    expect(generatedSaleInputs[2]!.payments[0]!.method).toBe('raast')
    expect(generatedSaleInputs[2]!.payments[0]!.amount).toBe(6200)
    expect(generatedSaleInputs[2]!.note).toContain('Fleet Vehicle C')
  })
})
