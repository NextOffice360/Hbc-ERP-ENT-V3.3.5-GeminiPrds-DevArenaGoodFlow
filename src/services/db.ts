import Dexie, { type EntityTable } from 'dexie'
import type {
  AgentRun, Approval, AuditEvent, Backup, Bin, Branch, CashMovement, Commission, CreditNote, Customer, DebitNote, Demand, Device, Draft, FiscalInvoice, FulfilmentEvent, GRN, GiftCard, HeldBill, ImportBatch, KbArticle, KhataEntry, LoyaltyTxn,
  Movement, Notification, OcrJob, Order, OutboxItem, PDC, PaymentIntent, PickList, Pref, PriceChange, PrintJob, Product, Promotion, PurchaseOrder, RMA, Sale, SavedView, Shift, StockTakeSession, Suggestion, Supplier, SupplierBill, SupplierPayment, Thread, User, MasterItem, ScanLog } from './schemas'

/**
 * Dexie 4 · local-first system of record. Version 2 adds every operational ledger. Migrations are additive.
 */
export const db = new Dexie('hbc-erp') as Dexie & {
  products: EntityTable<Product, 'sku'>; customers: EntityTable<Customer, 'id'>; suppliers: EntityTable<Supplier, 'id'>; branches: EntityTable<Branch, 'id'>; bins: EntityTable<Bin, 'id'>
  users: EntityTable<User, 'id'>; devices: EntityTable<Device, 'id'>
  prefs: EntityTable<Pref, 'key'>; policies: EntityTable<Pref, 'key'>; savedViews: EntityTable<SavedView, 'id'>; drafts: EntityTable<Draft, 'formId'>; outbox: EntityTable<OutboxItem, 'id'>; audit: EntityTable<AuditEvent, 'id'>; meta: EntityTable<Pref, 'key'>
  movements: EntityTable<Movement, 'id'>; sales: EntityTable<Sale, 'id'>; heldBills: EntityTable<HeldBill, 'id'>; shifts: EntityTable<Shift, 'id'>; cashMovements: EntityTable<CashMovement, 'id'>
  khata: EntityTable<KhataEntry, 'id'>; pdc: EntityTable<PDC, 'id'>; demands: EntityTable<Demand, 'id'>; purchaseOrders: EntityTable<PurchaseOrder, 'id'>; grns: EntityTable<GRN, 'id'>; supplierBills: EntityTable<SupplierBill, 'id'>; supplierPayments: EntityTable<SupplierPayment, 'id'>; debitNotes: EntityTable<DebitNote, 'id'>
  orders: EntityTable<Order, 'id'>; rmas: EntityTable<RMA, 'id'>; fulfilment: EntityTable<FulfilmentEvent, 'id'>; pickLists: EntityTable<PickList, 'id'>
  approvals: EntityTable<Approval, 'id'>; creditNotes: EntityTable<CreditNote, 'id'>; notifications: EntityTable<Notification, 'id'>; threads: EntityTable<Thread, 'id'>; printJobs: EntityTable<PrintJob, 'id'>
  loyaltyTxns: EntityTable<LoyaltyTxn, 'id'>; giftCards: EntityTable<GiftCard, 'code'>; commissions: EntityTable<Commission, 'id'>; stockTakes: EntityTable<StockTakeSession, 'id'>; priceChanges: EntityTable<PriceChange, 'id'>; promotions: EntityTable<Promotion, 'id'>
  suggestions: EntityTable<Suggestion, 'id'>; agentRuns: EntityTable<AgentRun, 'id'>; kb: EntityTable<KbArticle, 'id'>; ocrJobs: EntityTable<OcrJob, 'id'>; importBatches: EntityTable<ImportBatch, 'id'>; backups: EntityTable<Backup, 'id'>; fiscalQueue: EntityTable<FiscalInvoice, 'id'>; paymentIntents: EntityTable<PaymentIntent, 'id'>; masters: EntityTable<MasterItem, 'id'>; scanLog: EntityTable<ScanLog, 'id'>
}

db.version(1).stores({
  products: 'sku, name, category, brand, supplier, status, *barcodes', customers: 'id, phone, type, name', suppliers: 'id, name', branches: 'id',
  prefs: 'key', savedViews: 'id, tableId', drafts: 'formId, updatedAt', outbox: '++id, status, createdAt', audit: '++id, ts, entity', meta: 'key',
})
db.version(2).stores({
  products: 'sku, name, category, brand, supplier, status, *barcodes, variantOf', customers: 'id, phone, type, name, referralCode', suppliers: 'id, name', branches: 'id, enabled', bins: 'id, branchId, code',
  users: 'id, role', devices: 'id, approved',
  prefs: 'key', policies: 'key', savedViews: 'id, tableId', drafts: 'formId, updatedAt', outbox: '++id, status, createdAt, idempotencyKey', audit: '++id, ts, entity, entityId', meta: 'key',
  movements: 'id, ts, sku, branchId, ref, type', sales: 'id, no, ts, shiftId, customerId, status, type, branchId, syncState', heldBills: 'id, branchId', shifts: 'id, branchId, status, openedAt', cashMovements: 'id, shiftId, ts',
  khata: 'id, customerId, ts, type', pdc: 'id, customerId, status, dueDate', demands: 'id, status, customerId, createdAt', purchaseOrders: 'id, status, supplierId, createdAt', grns: 'id, poId, ts', supplierBills: 'id, supplierId, status', supplierPayments: 'id, supplierId, ts', debitNotes: 'id, supplierId, status',
  orders: 'id, stage, channel, customerId, createdAt, branchId', rmas: 'id, orderId', fulfilment: 'id, orderId, ts', pickLists: 'id, status, branchId',
  approvals: 'id, status, type, ts', creditNotes: 'id, customerId, ts', notifications: 'id, read, ts, type', threads: 'id, recordRef, queue, status, updatedAt', printJobs: 'id, ts, doc',
  loyaltyTxns: 'id, customerId, ts', giftCards: 'code, status', commissions: 'id, mechanicId, status, holdUntil', stockTakes: 'id, branchId, status', priceChanges: 'id, sku, status, effectiveFrom', promotions: 'id, active',
  suggestions: 'id, agentId, status, ts', agentRuns: 'id, agentId, ts', kb: 'id, status', ocrJobs: 'id, status, ts', importBatches: 'id, ts, entity', backups: 'id, ts', fiscalQueue: 'id, saleId, status, ts', paymentIntents: 'id, status, ref',
})
db.version(3).stores({ masters: 'id, list, code, label, parent, active, usage' })
// Another tab upgraded the schema: close this connection and reload so both tabs run the same version (prevents blocked-upgrade loops).
db.on('versionchange', () => { db.close(); if (typeof window !== 'undefined') window.setTimeout(() => window.location.reload(), 50) })
db.on('blocked', () => { console.warn('Database upgrade blocked by another open tab — close other Haseeb Autos tabs') })
db.version(4).stores({ products: 'sku, name, category, brand, supplier, status, *barcodes, variantOf, *tags', customers: 'id, phone, type, name, referralCode, *tags', scanLog: 'id, code, status, ts, branchId' })

export async function getPref<T>(key: string, fallback: T): Promise<T> { const row = await db.prefs.get(key); return row === undefined ? fallback : (row.value as T) }
export async function setPref(key: string, value: unknown): Promise<void> { await db.prefs.put({ key, value }) }
export async function wipeLocalData(): Promise<void> { await db.delete(); localStorage.clear() }
export const ENTITY_TABLES = ['products', 'customers', 'suppliers', 'branches', 'bins', 'users', 'devices', 'movements', 'sales', 'heldBills', 'shifts', 'cashMovements', 'khata', 'pdc', 'demands', 'purchaseOrders', 'grns', 'supplierBills', 'supplierPayments', 'debitNotes', 'orders', 'rmas', 'fulfilment', 'pickLists', 'approvals', 'creditNotes', 'notifications', 'threads', 'printJobs', 'loyaltyTxns', 'giftCards', 'commissions', 'stockTakes', 'priceChanges', 'promotions', 'suggestions', 'agentRuns', 'kb', 'ocrJobs', 'importBatches', 'backups', 'fiscalQueue', 'paymentIntents', 'masters', 'scanLog', 'policies', 'prefs', 'savedViews', 'drafts', 'audit', 'meta'] as const
