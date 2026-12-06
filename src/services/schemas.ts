import { z } from 'zod'

/** Zod 4 models — the contract shared by the local core (Dexie), the HTTP transport (Laravel 13 / OpenAPI 3.1) and every screen. */
export const RoleSchema = z.enum(['owner', 'manager', 'cashier', 'accountant', 'field_salesman', 'warehouse', 'driver', 'support', 'supplier', 'dealer', 'referral'])
export type Role = z.infer<typeof RoleSchema>
export const ROLES: Role[] = ['owner', 'manager', 'cashier', 'accountant', 'field_salesman', 'warehouse', 'driver', 'support', 'supplier', 'dealer', 'referral']

export const PriceChannelSchema = z.enum(['vip', 'storefront', 'darazFbm', 'darazFbd', 'olx', 'woo', 'shopify', 'pakwheels', 'amazon', 'ebay'])
export type PriceChannel = z.infer<typeof PriceChannelSchema>
export const PRICE_CHANNELS: PriceChannel[] = ['vip', 'storefront', 'darazFbm', 'darazFbd', 'olx', 'woo', 'shopify', 'pakwheels', 'amazon', 'ebay']

export const OrderChannelSchema = z.enum(['POS', 'Storefront', 'Wholesale', 'Field', 'Daraz', 'WooCommerce', 'Shopify', 'Amazon', 'PakWheels', 'OLX'])
export type OrderChannel = z.infer<typeof OrderChannelSchema>
export const ORDER_CHANNELS: OrderChannel[] = ['POS', 'Storefront', 'Wholesale', 'Field', 'Daraz', 'WooCommerce', 'Shopify', 'Amazon', 'PakWheels', 'OLX']

export const OrderStageSchema = z.enum(['new', 'verified', 'allocated', 'warehouse', 'packed', 'dispatched', 'delivered', 'rma'])
export type OrderStage = z.infer<typeof OrderStageSchema>
export const ORDER_STAGES: OrderStage[] = ['new', 'verified', 'allocated', 'warehouse', 'packed', 'dispatched', 'delivered', 'rma']

export const PayMethodSchema = z.enum(['cash', 'card', 'jazzcash', 'easypaisa', 'raast', 'khata', 'advance', 'cheque', 'giftcard'])
export type PayMethod = z.infer<typeof PayMethodSchema>
export const PAY_METHODS: PayMethod[] = ['cash', 'card', 'jazzcash', 'easypaisa', 'raast', 'khata', 'advance', 'cheque', 'giftcard']
export const WALLET_METHODS: PayMethod[] = ['jazzcash', 'easypaisa', 'raast', 'card']

/* ───────── Masters ───────── */
export const ProductSchema = z.object({
  sku: z.string().min(1), name: z.string().min(1),
  lineItem: z.string().default(''), category: z.string().default(''), subCategory: z.string().default(''), group: z.string().default(''),
  brand: z.string().default(''), model: z.string().default(''), madeIn: z.string().default(''), supplier: z.string().default(''),
  size: z.string().default('Default'), color: z.string().default('Default'), costType: z.string().default('Fixed'),
  unit: z.string().default('Piece'), packSize: z.number().int().min(1).default(1),
  cost: z.number().min(0).default(0), avgCost: z.number().min(0).optional(), wholesale: z.number().min(0).default(0), retail: z.number().min(0).default(0),
  /** Raw legacy value from the POS export, kept untouched so the Owner's interpretation policy can be changed any time. */
  legacyWholesale: z.number().optional(),
  barcodes: z.array(z.string()).default([]), rack: z.string().default(''),
  status: z.enum(['ACTIVE', 'INACTIVE', 'DRAFT']).default('ACTIVE'), stockSource: z.enum(['csv', 'demo', 'count']).default('csv'),
  fitment: z.array(z.string()).default([]), oemRefs: z.array(z.string()).default([]), competitorPrice: z.number().nullable().default(null), flags: z.array(z.string()).default([]),
  stock: z.record(z.string(), z.number()).default({}), reorderLevel: z.number().default(5), minOrderQty: z.number().default(1),
  alternates: z.array(z.string()).default([]), incoming: z.number().default(0), reserved: z.number().default(0), tags: z.array(z.string()).default([]),
  priceOverrides: z.record(z.string(), z.number()).optional(), custom: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  hsCode: z.string().optional(), taxTreatment: z.enum(['standard', 'reduced', 'exempt', 'zero', 'third_schedule']).default('standard'), taxRatePct: z.number().optional(), mrp: z.number().optional(),
  trackSerial: z.boolean().default(false), images: z.array(z.string()).default([]), variantOf: z.string().optional(), anomalyReviewed: z.boolean().default(false),
  description: z.string().default(''),
  descriptionRevisions: z.array(z.object({ text: z.string(), ts: z.number(), by: z.string() })).default([]),
  updatedAt: z.number().optional(), demo: z.boolean().default(false),
})
export type Product = z.infer<typeof ProductSchema>

export const CustomerSchema = z.object({
  id: z.string(), name: z.string(), company: z.string().nullable().default(null), phone: z.string().default(''), email: z.string().optional(), cnic: z.string().optional(), ntn: z.string().optional(),
  type: z.enum(['retail', 'wholesale', 'vip', 'mechanic']).default('retail'), city: z.string().default(''), province: z.string().optional(), address: z.string().optional(), vehicle: z.string().nullable().default(null), vehicles: z.array(z.string()).default([]), tags: z.array(z.string()).default([]),
  khataBalance: z.number().default(0), creditLimit: z.number().default(0), advanceBalance: z.number().default(0),
  aging: z.object({ b0: z.number(), b31: z.number(), b61: z.number(), b90: z.number() }).default({ b0: 0, b31: 0, b61: 0, b90: 0 }),
  loyaltyPoints: z.number().default(0), lastSold: z.record(z.string(), z.number()).default({}), demo: z.boolean().default(false), atl: z.boolean().default(false), registered: z.boolean().default(false),
  referralCode: z.string().optional(), commissionPct: z.number().optional(), pendingCommission: z.number().optional(), createdAt: z.number().optional(), updatedAt: z.number().optional(), status: z.enum(['active', 'inactive']).default('active'),
})
export type Customer = z.infer<typeof CustomerSchema>

export const SupplierSchema = z.object({ id: z.string(), name: z.string(), city: z.string().default(''), leadDays: z.number().default(5), skuCount: z.number().default(0), phone: z.string().default(''), email: z.string().optional(), payable: z.number().default(0), terms: z.string().default('Cash'), demo: z.boolean().default(false), status: z.enum(['active', 'inactive']).default('active'), ntn: z.string().optional(), updatedAt: z.number().optional() })
export type Supplier = z.infer<typeof SupplierSchema>

export const BranchSchema = z.object({ id: z.string(), name: z.string(), nameUr: z.string().default(''), type: z.enum(['shop', 'warehouse', 'van']).default('shop'), short: z.string().default(''), city: z.string().default(''), address: z.string().default(''), phone: z.string().default(''), enabled: z.boolean().default(true), isDefault: z.boolean().default(false), invoicePrefix: z.string().default('INV'), sortOrder: z.number().default(0) })
export type Branch = z.infer<typeof BranchSchema>

export const BinSchema = z.object({ id: z.string(), branchId: z.string(), code: z.string(), zone: z.string().default(''), capacity: z.number().optional(), qr: z.string().optional() })
export type Bin = z.infer<typeof BinSchema>

export const UserSchema = z.object({ id: z.string(), name: z.string(), role: RoleSchema, branchIds: z.array(z.string()).default([]), pin: z.string().default(''), phone: z.string().default(''), active: z.boolean().default(true), createdAt: z.number(), lastLogin: z.number().optional() })
export type User = z.infer<typeof UserSchema>
export const DeviceSchema = z.object({ id: z.string(), name: z.string(), platform: z.enum(['web', 'android', 'ios', 'desktop']).default('web'), fingerprint: z.string().default(''), approved: z.boolean().default(false), branchId: z.string().optional(), userName: z.string().optional(), lastSeen: z.number(), registeredAt: z.number(), locked: z.boolean().default(false) })
export type Device = z.infer<typeof DeviceSchema>

/* ───────── Operations ───────── */
export const MovementSchema = z.object({ id: z.string(), ts: z.number(), sku: z.string(), branchId: z.string(), type: z.enum(['sale', 'adjust', 'transfer_in', 'transfer_out', 'grn', 'return', 'opening', 'pick', 'void', 'stocktake', 'purchase_return', 'dispatch']), qty: z.number(), before: z.number().optional(), after: z.number().optional(), reason: z.string().optional(), ref: z.string().optional(), user: z.string(), cost: z.number().optional() })
export type Movement = z.infer<typeof MovementSchema>

export const SaleLineSchema = z.object({ sku: z.string(), name: z.string(), qty: z.number(), price: z.number(), cost: z.number().default(0), priceTier: z.enum(['retail', 'wholesale', 'vip', 'custom']).default('retail'), discount: z.number().default(0), taxPct: z.number().default(0), taxAmount: z.number().default(0), hsCode: z.string().optional(), serial: z.string().optional() })
export type SaleLine = z.infer<typeof SaleLineSchema>
export const PaymentSchema = z.object({ method: PayMethodSchema, amount: z.number(), ref: z.string().optional(), txnId: z.string().optional(), chequeDate: z.string().optional(), bank: z.string().optional() })
export type Payment = z.infer<typeof PaymentSchema>
export const FiscalStateSchema = z.object({ status: z.enum(['off', 'queued', 'sent', 'failed', 'offline']), fbrNo: z.string().optional(), qrPayload: z.string().optional(), mode: z.enum(['off', 'sandbox', 'live']).default('off'), sentAt: z.number().optional(), error: z.string().optional() })
export const SaleSchema = z.object({
  id: z.string(), no: z.string(), tmpNo: z.string().optional(), ts: z.number(), branchId: z.string(), shiftId: z.string(), tillId: z.string().optional(), customerId: z.string(), customerName: z.string(),
  type: z.enum(['sale', 'quotation', 'return']).default('sale'), channel: OrderChannelSchema.default('POS'), lines: z.array(SaleLineSchema),
  subtotal: z.number(), discount: z.number().default(0), promoDiscount: z.number().default(0), loyaltyRedeemed: z.number().default(0), giftApplied: z.number().default(0),
  taxable: z.number().default(0), salesTax: z.number().default(0), furtherTax: z.number().default(0), total: z.number(), payments: z.array(PaymentSchema).default([]),
  user: z.string(), offline: z.boolean().default(false), syncState: z.enum(['local', 'queued', 'synced']).default('local'), status: z.enum(['completed', 'void', 'returned', 'draft']).default('completed'),
  referral: z.string().optional(), note: z.string().optional(), linkedSaleId: z.string().optional(), creditNoteId: z.string().optional(), fiscal: FiscalStateSchema.optional(), appliedPromotions: z.array(z.object({ id: z.string(), label: z.string(), amount: z.number() })).default([]),
  loyaltyEarned: z.number().default(0), demo: z.boolean().default(false), reprints: z.number().default(0),
  rounding: z.number().default(0), tendered: z.number().optional(), change: z.number().default(0), salesperson: z.string().optional(), discountReason: z.string().optional()
})
export type Sale = z.infer<typeof SaleSchema>
export const HeldBillSchema = z.object({ id: z.string(), ts: z.number(), branchId: z.string(), customerId: z.string(), lines: z.array(SaleLineSchema), note: z.string().default(''), user: z.string(), billDiscount: z.number().default(0), promoCode: z.string().default(''), mode: z.enum(['sale', 'quotation']).default('sale'), referral: z.string().default(''), salesperson: z.string().optional() })
export type HeldBill = z.infer<typeof HeldBillSchema>

export const ShiftSchema = z.object({
  id: z.string(), branchId: z.string(), tillId: z.string().default('main'), openedAt: z.number(), closedAt: z.number().optional(), openedBy: z.string(), closedBy: z.string().optional(), openingFloat: z.number(), denominations: z.record(z.string(), z.number()).optional(),
  status: z.enum(['open', 'closed']), totalsByMethod: z.record(z.string(), z.number()).default({}), expenses: z.number().default(0), salesCount: z.number().default(0), expectedCash: z.number().optional(), countedCash: z.number().optional(), variance: z.number().optional(),
  approvedBy: z.string().nullable().optional(), approvalId: z.string().optional(), note: z.string().optional(), demo: z.boolean().default(false),
})
export type Shift = z.infer<typeof ShiftSchema>
export const CashMovementSchema = z.object({ id: z.string(), shiftId: z.string(), branchId: z.string(), ts: z.number(), type: z.enum(['expense', 'advance', 'drop', 'recovery', 'float_add', 'cod_handover']), amount: z.number(), category: z.string().default(''), note: z.string().default(''), user: z.string(), staffName: z.string().optional() })
export type CashMovement = z.infer<typeof CashMovementSchema>

export const KhataEntrySchema = z.object({ id: z.string(), customerId: z.string(), ts: z.number(), type: z.enum(['invoice', 'payment', 'credit_note', 'pdc_bounce', 'opening', 'adjustment', 'advance']), amount: z.number(), ref: z.string().optional(), method: PayMethodSchema.optional(), note: z.string().optional(), user: z.string(), branchId: z.string().optional() })
export type KhataEntry = z.infer<typeof KhataEntrySchema>
export const PDCSchema = z.object({ id: z.string(), customerId: z.string(), chequeNo: z.string(), bank: z.string().default(''), amount: z.number(), dueDate: z.string(), status: z.enum(['pending', 'presented', 'cleared', 'bounced']).default('pending'), khataEntryId: z.string().optional(), ts: z.number(), user: z.string(), note: z.string().optional() })
export type PDC = z.infer<typeof PDCSchema>

export const DemandLineSchema = z.object({ sku: z.string().nullable(), name: z.string(), qty: z.number(), custom: z.boolean().default(false), targetPrice: z.number().nullable().default(null), vehicle: z.string().nullable().default(null), photo: z.string().optional(), status: z.enum(['open', 'ordered', 'arrived', 'fulfilled']).default('open') })
export type DemandLine = z.infer<typeof DemandLineSchema>
export const DemandSchema = z.object({ id: z.string(), customerId: z.string(), customerName: z.string(), phone: z.string().default(''), createdAt: z.number(), status: z.enum(['open', 'ordered', 'arrived', 'fulfilled', 'cancelled']).default('open'), lines: z.array(DemandLineSchema), advance: z.number().default(0), demo: z.boolean().default(false), notifyWhatsApp: z.boolean().default(true), poId: z.string().optional(), channel: z.enum(['counter', 'field', 'storefront', 'phone']).default('counter'), user: z.string().default('') })
export type Demand = z.infer<typeof DemandSchema>

export const POLineSchema = z.object({ sku: z.string(), name: z.string(), qty: z.number(), cost: z.number(), received: z.number().default(0), short: z.number().default(0), damaged: z.number().default(0), packs: z.number().optional() })
export type POLine = z.infer<typeof POLineSchema>
export const PurchaseOrderSchema = z.object({ id: z.string(), supplierId: z.string(), supplierName: z.string(), status: z.enum(['draft', 'sent', 'accepted', 'partial', 'received', 'closed', 'cancelled']).default('draft'), lines: z.array(POLineSchema), createdAt: z.number(), eta: z.number(), demandIds: z.array(z.string()).default([]), branchId: z.string(), demo: z.boolean().default(false), total: z.number().default(0), aiDraft: z.boolean().default(false), proposal: z.object({ note: z.string(), eta: z.number().optional(), ts: z.number() }).optional(), asn: z.object({ biltiNo: z.string(), ts: z.number(), carrier: z.string().optional() }).optional(), user: z.string().default('') })
export type PurchaseOrder = z.infer<typeof PurchaseOrderSchema>
export const GRNLineSchema = z.object({ sku: z.string(), name: z.string(), ordered: z.number(), good: z.number(), short: z.number().default(0), damaged: z.number().default(0), cost: z.number().optional(), bin: z.string().optional(), photo: z.string().optional() })
export type GRNLine = z.infer<typeof GRNLineSchema>
export const GRNSchema = z.object({ id: z.string(), poId: z.string(), supplierId: z.string().optional(), supplierName: z.string(), ts: z.number(), branchId: z.string(), lines: z.array(GRNLineSchema), user: z.string(), demo: z.boolean().default(false), billNo: z.string().default(''), ocrConfidence: z.number().default(1), landedCost: z.number().default(0) })
export type GRN = z.infer<typeof GRNSchema>
export const SupplierBillSchema = z.object({ id: z.string(), billNo: z.string(), supplierId: z.string(), supplierName: z.string(), poId: z.string().optional(), grnIds: z.array(z.string()).default([]), amount: z.number(), ts: z.number(), dueDate: z.number().optional(), status: z.enum(['unmatched', 'matched', 'disputed', 'partial', 'paid']).default('unmatched'), paid: z.number().default(0), variance: z.number().default(0), ocrConfidence: z.number().optional(), user: z.string().default('') })
export type SupplierBill = z.infer<typeof SupplierBillSchema>
export const SupplierPaymentSchema = z.object({ id: z.string(), ts: z.number(), supplierId: z.string(), amount: z.number(), method: PayMethodSchema, ref: z.string().optional(), billIds: z.array(z.string()).default([]), user: z.string(), note: z.string().optional() })
export type SupplierPayment = z.infer<typeof SupplierPaymentSchema>
export const DebitNoteSchema = z.object({ id: z.string(), no: z.string(), ts: z.number(), supplierId: z.string(), supplierName: z.string(), grnId: z.string().optional(), branchId: z.string(), lines: z.array(z.object({ sku: z.string(), name: z.string(), qty: z.number(), cost: z.number(), reason: z.string() })), amount: z.number(), reason: z.string(), status: z.enum(['open', 'settled']).default('open'), user: z.string() })
export type DebitNote = z.infer<typeof DebitNoteSchema>

export const OrderLineSchema = z.object({ sku: z.string(), name: z.string(), qty: z.number(), price: z.number(), picked: z.number().default(0), packed: z.boolean().default(false), rack: z.string().default(''), delivered: z.number().default(0), backordered: z.number().default(0) })
export type OrderLine = z.infer<typeof OrderLineSchema>
export const OrderSchema = z.object({
  id: z.string(), channel: OrderChannelSchema, customerId: z.string(), customerName: z.string(), phone: z.string().default(''), city: z.string().default(''), address: z.string().optional(), stage: OrderStageSchema,
  lines: z.array(OrderLineSchema), total: z.number(), createdAt: z.number(), branchId: z.string(), paymentStatus: z.enum(['paid', 'cod', 'credit', 'pending']).default('pending'),
  history: z.array(z.object({ stage: OrderStageSchema, ts: z.number(), user: z.string(), note: z.string().optional() })).default([]), demo: z.boolean().default(false), externalRef: z.string().nullable().default(null), courier: z.string().nullable().default(null), priority: z.boolean().default(false),
  tote: z.string().optional(), weightKg: z.number().optional(), boxSize: z.string().optional(), driver: z.string().optional(), trackingNo: z.string().optional(), pickListId: z.string().optional(), rmaId: z.string().optional(), notes: z.string().optional(), referral: z.string().optional(), saleId: z.string().optional(), pod: z.object({ photo: z.string().optional(), signature: z.string().optional(), ts: z.number(), by: z.string() }).optional(), codCollected: z.number().optional(),
})
export type Order = z.infer<typeof OrderSchema>
export const RMASchema = z.object({ id: z.string(), orderId: z.string(), customerId: z.string(), ts: z.number(), lines: z.array(z.object({ sku: z.string(), name: z.string(), qty: z.number(), condition: z.enum(['resaleable', 'damaged']), reason: z.string().default('') })), resolution: z.enum(['refund', 'khata_credit', 'replace', 'reject']).default('refund'), amount: z.number(), creditNoteId: z.string().optional(), user: z.string(), note: z.string().optional() })
export type RMA = z.infer<typeof RMASchema>
export const FulfilmentEventSchema = z.object({ id: z.string(), orderId: z.string(), ts: z.number(), step: z.string(), user: z.string(), detail: z.string().optional(), branchId: z.string().optional() })
export type FulfilmentEvent = z.infer<typeof FulfilmentEventSchema>
export const PickListSchema = z.object({ id: z.string(), orderIds: z.array(z.string()), lines: z.array(z.object({ orderId: z.string(), sku: z.string(), name: z.string(), rack: z.string(), qty: z.number(), picked: z.number().default(0) })), tote: z.string().optional(), status: z.enum(['open', 'done', 'cancelled']).default('open'), createdBy: z.string(), ts: z.number(), branchId: z.string() })
export type PickList = z.infer<typeof PickListSchema>

/* ───────── Finance / engagement ───────── */
export const ApprovalSchema = z.object({ id: z.string(), type: z.string(), title: z.string(), by: z.string(), amount: z.number().default(0), ts: z.number(), status: z.enum(['pending', 'approved', 'rejected']).default('pending'), record: z.object({ entity: z.string(), id: z.string() }).optional(), payload: z.unknown().optional(), resolvedBy: z.string().optional(), resolvedAt: z.number().optional(), note: z.string().optional() })
export type Approval = z.infer<typeof ApprovalSchema>
export const ApprovalRuleSchema = z.object({ id: z.string(), type: z.string(), label: z.string(), minAmount: z.number().default(0), approverRoles: z.array(RoleSchema).default(['owner', 'manager']), enabled: z.boolean().default(true) })
export type ApprovalRule = z.infer<typeof ApprovalRuleSchema>
export const CreditNoteSchema = z.object({ id: z.string(), no: z.string(), ts: z.number(), customerId: z.string(), customerName: z.string(), saleId: z.string().optional(), orderId: z.string().optional(), branchId: z.string(), amount: z.number(), method: z.enum(['cash', 'khata', 'wallet', 'giftcard']), reason: z.string(), lines: z.array(z.object({ sku: z.string(), name: z.string(), qty: z.number(), price: z.number(), resaleable: z.boolean() })), user: z.string(), restockingFee: z.number().default(0) })
export type CreditNote = z.infer<typeof CreditNoteSchema>
export const NotificationSchema = z.object({ id: z.string(), ts: z.number(), type: z.string(), severity: z.enum(['info', 'success', 'warning', 'danger']).default('info'), title: z.string(), detail: z.string().optional(), deepLink: z.object({ route: z.string(), params: z.record(z.string(), z.string()).optional(), drawer: z.object({ kind: z.string(), props: z.record(z.string(), z.unknown()) }).optional() }).optional(), read: z.boolean().default(false), forRoles: z.array(RoleSchema).optional(), recordId: z.string().optional() })
export type Notification = z.infer<typeof NotificationSchema>
export const MessageSchema = z.object({ id: z.string(), ts: z.number(), from: z.string(), kind: z.enum(['internal', 'external']), text: z.string(), attachments: z.array(z.string()).default([]) })
export const ThreadSchema = z.object({ id: z.string(), subject: z.string(), recordRef: z.string().optional(), recordEntity: z.string().optional(), participants: z.array(z.string()).default([]), queue: z.enum(['support', 'sales', 'supplier', 'internal']).default('internal'), slaMinutes: z.number().default(30), firstResponseAt: z.number().optional(), status: z.enum(['open', 'waiting', 'closed']).default('open'), messages: z.array(MessageSchema).default([]), createdAt: z.number(), updatedAt: z.number() })
export type Thread = z.infer<typeof ThreadSchema>
export type Message = z.infer<typeof MessageSchema>
export const PrintJobSchema = z.object({ id: z.string(), ts: z.number(), doc: z.string(), docId: z.string().optional(), copies: z.number().default(1), paper: z.string().default('80mm'), lang: z.string().default('en'), user: z.string(), reprint: z.number().default(0), status: z.enum(['printed', 'queued', 'failed']).default('printed'), terminalId: z.string().optional() })
export type PrintJob = z.infer<typeof PrintJobSchema>
export const LoyaltyTxnSchema = z.object({ id: z.string(), customerId: z.string(), ts: z.number(), points: z.number(), reason: z.string(), saleId: z.string().optional() })
export type LoyaltyTxn = z.infer<typeof LoyaltyTxnSchema>
export const GiftCardSchema = z.object({ code: z.string(), initial: z.number(), balance: z.number(), status: z.enum(['active', 'used', 'void']).default('active'), issuedTo: z.string().optional(), issuedAt: z.number(), expiresAt: z.number().optional(), issuedBy: z.string().default('') })
export type GiftCard = z.infer<typeof GiftCardSchema>
export const CommissionSchema = z.object({ id: z.string(), referralCode: z.string(), mechanicId: z.string(), saleId: z.string(), amount: z.number(), status: z.enum(['held', 'released', 'clawed_back', 'paid']).default('held'), holdUntil: z.number(), ts: z.number() })
export type Commission = z.infer<typeof CommissionSchema>
export const StockTakeSessionSchema = z.object({ id: z.string(), branchId: z.string(), zone: z.string().default(''), status: z.enum(['open', 'posted', 'cancelled']).default('open'), counts: z.record(z.string(), z.number()).default({}), startedBy: z.string(), startedAt: z.number(), postedAt: z.number().optional(), postedBy: z.string().optional(), variance: z.array(z.object({ sku: z.string(), expected: z.number(), counted: z.number(), diff: z.number(), value: z.number() })).optional(), note: z.string().optional() })
export type StockTakeSession = z.infer<typeof StockTakeSessionSchema>
export const PriceChangeSchema = z.object({ id: z.string(), sku: z.string(), name: z.string(), field: z.string(), from: z.number(), to: z.number(), effectiveFrom: z.number(), status: z.enum(['pending', 'approved', 'rejected', 'applied']).default('pending'), requestedBy: z.string(), ts: z.number(), approvalId: z.string().optional(), reason: z.string().optional() })
export type PriceChange = z.infer<typeof PriceChangeSchema>
export const PromotionSchema = z.object({ id: z.string(), name: z.string(), type: z.enum(['pct_off_line', 'amount_off_line', 'pct_off_basket', 'buy_x_get_y']), scope: z.object({ lineItems: z.array(z.string()).default([]), categories: z.array(z.string()).default([]), skus: z.array(z.string()).default([]), customerTypes: z.array(z.string()).default([]), channels: z.array(z.string()).default([]) }).default({ lineItems: [], categories: [], skus: [], customerTypes: [], channels: [] }), condition: z.object({ minQty: z.number().default(1), minAmount: z.number().default(0) }).default({ minQty: 1, minAmount: 0 }), benefit: z.object({ pct: z.number().default(0), amount: z.number().default(0), getQty: z.number().default(0) }).default({ pct: 0, amount: 0, getQty: 0 }), window: z.object({ from: z.number().optional(), to: z.number().optional() }).default({}), active: z.boolean().default(true), stackable: z.boolean().default(false), code: z.string().optional() })
export type Promotion = z.infer<typeof PromotionSchema>

/* ───────── Intelligence / continuity ───────── */
export const SuggestionSchema = z.object({ id: z.string(), agentId: z.string(), ts: z.number(), severity: z.enum(['info', 'warning', 'danger']).default('info'), title: z.string(), detail: z.string().default(''), explanation: z.string().default(''), action: z.object({ kind: z.string(), label: z.string(), payload: z.unknown() }).optional(), status: z.enum(['open', 'accepted', 'dismissed']).default('open'), resolvedAt: z.number().optional(), resolvedBy: z.string().optional(), recordId: z.string().optional() })
export type Suggestion = z.infer<typeof SuggestionSchema>
export const AgentRunSchema = z.object({ id: z.string(), agentId: z.string(), ts: z.number(), durationMs: z.number(), findings: z.number(), trigger: z.enum(['manual', 'schedule', 'event']).default('manual'), status: z.enum(['ok', 'error']).default('ok'), error: z.string().optional(), attempt: z.number().default(1), added: z.number().default(0) })
export type AgentRun = z.infer<typeof AgentRunSchema>
export const KbArticleSchema = z.object({ id: z.string(), question: z.string(), answer: z.string(), status: z.enum(['approved', 'pending', 'rejected']).default('pending'), source: z.enum(['owner', 'bot', 'import']).default('bot'), ts: z.number(), hits: z.number().default(0), tags: z.array(z.string()).default([]) })
export type KbArticle = z.infer<typeof KbArticleSchema>
export const OcrJobSchema = z.object({ id: z.string(), ts: z.number(), fileName: z.string(), kind: z.enum(['supplier_bill', 'receipt', 'chit']).default('supplier_bill'), fields: z.array(z.object({ key: z.string(), value: z.string(), confidence: z.number() })), lines: z.array(z.object({ text: z.string(), qty: z.number().optional(), amount: z.number().optional(), confidence: z.number() })).default([]), status: z.enum(['review', 'accepted', 'rejected']).default('review'), engine: z.string().default('manual-review'), linked: z.object({ entity: z.string(), id: z.string() }).optional() })
export type OcrJob = z.infer<typeof OcrJobSchema>
export const ImportBatchSchema = z.object({ id: z.string(), ts: z.number(), entity: z.string(), fileName: z.string(), created: z.number(), updated: z.number(), skipped: z.number(), issues: z.number(), snapshot: z.array(z.unknown()).default([]), createdIds: z.array(z.string()).default([]), user: z.string(), rolledBack: z.boolean().default(false) })
export type ImportBatch = z.infer<typeof ImportBatchSchema>
export const BackupSchema = z.object({ id: z.string(), ts: z.number(), target: z.string(), sizeBytes: z.number(), encrypted: z.boolean().default(true), verified: z.boolean().default(false), user: z.string(), checksum: z.string().optional() })
export type Backup = z.infer<typeof BackupSchema>
export const FiscalInvoiceSchema = z.object({ id: z.string(), saleId: z.string(), saleNo: z.string(), status: z.enum(['queued', 'sent', 'failed', 'offline']), mode: z.enum(['sandbox', 'live']), fbrNo: z.string().optional(), qrPayload: z.string().optional(), attempts: z.number().default(0), lastError: z.string().optional(), ts: z.number(), sentAt: z.number().optional(), amount: z.number() })
export type FiscalInvoice = z.infer<typeof FiscalInvoiceSchema>
export const PaymentIntentSchema = z.object({ id: z.string(), ts: z.number(), method: z.enum(['raast', 'jazzcash', 'easypaisa']), amount: z.number(), ref: z.string(), qrPayload: z.string(), status: z.enum(['pending', 'paid', 'expired', 'cancelled']).default('pending'), txnId: z.string().optional(), paidAt: z.number().optional(), expiresAt: z.number() })
export type PaymentIntent = z.infer<typeof PaymentIntentSchema>

/* ───────── Device / UI state ───────── */
export const DensitySchema = z.enum(['compact', 'standard', 'context'])
export type Density = z.infer<typeof DensitySchema>
export const TableViewStateSchema = z.object({ columnVisibility: z.record(z.string(), z.boolean()).default({}), columnOrder: z.array(z.string()).default([]), sorting: z.array(z.object({ id: z.string(), desc: z.boolean() })).default([]), density: DensitySchema.default('standard'), globalFilter: z.string().default(''), pinnedLeft: z.array(z.string()).default([]),
  columnSizing: z.record(z.string(), z.number()).default({}), grouping: z.array(z.string()).default([]), columnFilters: z.array(z.object({ id: z.string(), value: z.unknown() })).default([]), wrap: z.boolean().default(false), gridStyle: z.enum(['inherit', 'lines', 'zebra', 'excel', 'minimal']).default('inherit'), cardMode: z.enum(['auto', 'table', 'cards']).default('auto'), showFooter: z.boolean().default(true), expandedColumns: z.array(z.string()).optional(), cardCols: z.number().int().min(1).max(4).optional(), stickyHeader: z.boolean().default(true), stickyFooter: z.boolean().default(true), stickyColumnsCount: z.number().optional() })
export type TableViewState = z.infer<typeof TableViewStateSchema>
export const SavedViewSchema = z.object({ id: z.string(), tableId: z.string(), name: z.string().min(1), state: TableViewStateSchema, isDefault: z.boolean().default(false), updatedAt: z.number() })
export type SavedView = z.infer<typeof SavedViewSchema>
export const DraftSchema = z.object({ formId: z.string(), title: z.string().default(''), data: z.unknown(), updatedAt: z.number(), route: z.string().optional() })
export type Draft = z.infer<typeof DraftSchema>
export const OutboxItemSchema = z.object({ id: z.number().optional(), kind: z.string(), payload: z.unknown(), idempotencyKey: z.string(), status: z.enum(['queued', 'syncing', 'synced', 'failed', 'rejected']).default('queued'), createdAt: z.number(), attempts: z.number().default(0), lastError: z.string().optional(), entity: z.string().optional(), recordId: z.string().optional() })
export type OutboxItem = z.infer<typeof OutboxItemSchema>
export const AuditEventSchema = z.object({
  id: z.number().optional(),
  ts: z.number(),
  action: z.string(),
  entity: z.string(),
  entityId: z.string().optional(),
  detail: z.string().optional(),
  user: z.string(),
  role: RoleSchema,
  branchId: z.string().optional(),
  deviceId: z.string().optional(),
  hash: z.string().optional(),
  prevHash: z.string().optional(),
  result: z.enum(['success', 'failed', 'blocked', 'reversed']).optional(),
  shiftId: z.string().optional(),
  module: z.string().optional(),
  reason: z.string().optional(),
  previousValue: z.unknown().optional(),
  updatedValue: z.unknown().optional(),
  authorizedBy: z.string().optional(),
})
export type AuditEvent = z.infer<typeof AuditEventSchema>
export interface Pref { key: string; value: unknown }
export const CustomFieldDefSchema = z.object({ id: z.string(), entity: z.enum(['product', 'customer', 'order', 'supplier']), label: z.string(), type: z.enum(['text', 'number', 'select', 'toggle']), options: z.array(z.string()).optional(), showInTable: z.boolean().default(false), required: z.boolean().default(false) })
export type CustomFieldDef = z.infer<typeof CustomFieldDefSchema>

/** Laravel paginator envelope → normalised Page<T>. */
export const laravelPage = <T extends z.ZodTypeAny>(item: T) => z.object({ data: z.array(item), meta: z.object({ current_page: z.number(), per_page: z.number(), total: z.number() }).partial().optional() })

/** Master data item · predefined selectable lists (cities, units, brands, couriers, banks, reasons…) · Owner-editable, usage-counted, mergeable. */
export const MasterItemSchema = z.object({ id: z.string(), list: z.string(), code: z.string(), label: z.string(), labelUr: z.string().optional(), parent: z.string().optional(), meta: z.record(z.string(), z.unknown()).default({}), active: z.boolean().default(true), sortOrder: z.number().default(500), usage: z.number().default(0), system: z.boolean().default(false), updatedAt: z.number().default(0) })
export type MasterItem = z.infer<typeof MasterItemSchema>

/** Unknown-code scan log · feeds demand tracking (RAW-10 §5). */
export const ScanLogSchema = z.object({ id: z.string(), code: z.string(), ts: z.number(), context: z.string(), branchId: z.string(), user: z.string(), count: z.number().default(1), lastTs: z.number(), status: z.enum(['open', 'created', 'demand', 'matched', 'dismissed']).default('open'), sku: z.string().optional(), note: z.string().optional() })
export type ScanLog = z.infer<typeof ScanLogSchema>
