import { useMemo } from 'react'
import { db } from './db'
import { useLiveQuery } from '@/lib/hooks'
import type { Approval, CashMovement, Customer, FulfilmentEvent, KhataEntry, LoyaltyTxn, Movement, Notification, Order, OrderStage, Product, Role, Sale, Shift, Thread, ScanLog } from './schemas'

/**
 * Live local reads (Dexie liveQuery). Rule of thumb: paged / searchable lists go through the adapter + TanStack Query
 * (`useProductsPage` etc.); ledgers, counters, badges and 360° panels use these live hooks so every write re-renders instantly.
 */
export const useLive = useLiveQuery
export function useScanLog(status?: 'open' | 'all') { return useLiveQuery<ScanLog[]>(() => (status === 'all' ? db.scanLog.orderBy('ts').reverse().toArray() : db.scanLog.where('status').equals('open').reverse().sortBy('lastTs')), [status], []) }
export function useOpenShift(branchId: string): Shift | null { return useLiveQuery(() => db.shifts.where('branchId').equals(branchId).filter((s) => s.status === 'open').first().then((s) => s ?? null), [branchId], null) }
export function useShifts(limit = 60): Shift[] { return useLiveQuery(() => db.shifts.orderBy('openedAt').reverse().limit(limit).toArray(), [limit], []) }
export function useNotifications(role: Role, limit = 80): Notification[] { return useLiveQuery(() => db.notifications.orderBy('ts').reverse().limit(300).toArray().then((xs) => xs.filter((n) => !n.forRoles || n.forRoles.includes(role) || role === 'owner').slice(0, limit)), [role, limit], []) }
export function useUnreadCount(role: Role): number { const xs = useNotifications(role, 300); return useMemo(() => xs.filter((n) => !n.read).length, [xs]) }
export function usePendingApprovals(): Approval[] { return useLiveQuery(() => db.approvals.where('status').equals('pending').reverse().sortBy('ts'), [], []) }
export function useApprovals(limit = 200): Approval[] { return useLiveQuery(() => db.approvals.orderBy('ts').reverse().limit(limit).toArray(), [limit], []) }
export function useSalesSince(since: number, branchId?: string): Sale[] { return useLiveQuery(() => db.sales.where('ts').above(since).toArray().then((xs) => (branchId ? xs.filter((s) => s.branchId === branchId) : xs).sort((a, b) => b.ts - a.ts)), [since, branchId], []) }
export function useRecentSales(limit = 50): Sale[] { return useLiveQuery(() => db.sales.orderBy('ts').reverse().limit(limit).toArray(), [limit], []) }
export function useSale(id: string | null): Sale | null { return useLiveQuery<Sale | null>(() => (id ? db.sales.get(id).then((s) => s ?? null) : Promise.resolve(null)), [id], null) }
export function useOrders(): Order[] { return useLiveQuery(() => db.orders.orderBy('createdAt').reverse().toArray(), [], []) }
export function useOrdersByStage(): Record<OrderStage, Order[]> { const all = useOrders(); return useMemo(() => { const out = { new: [], verified: [], allocated: [], warehouse: [], packed: [], dispatched: [], delivered: [], rma: [] } as Record<OrderStage, Order[]>; for (const o of all) out[o.stage].push(o); return out }, [all]) }
export function useOrder(id: string | null): Order | null { return useLiveQuery<Order | null>(() => (id ? db.orders.get(id).then((o) => o ?? null) : Promise.resolve(null)), [id], null) }
export function useCustomerLive(id: string | null) { return useLiveQuery<Customer | null>(() => (id ? db.customers.get(id).then((c) => c ?? null) : Promise.resolve(null)), [id], null) }
export function useProductLive(sku: string | null) { return useLiveQuery<Product | null>(() => (sku ? db.products.get(sku).then((p) => p ?? null) : Promise.resolve(null)), [sku], null) }
export function useKhata(customerId: string | null) { return useLiveQuery<KhataEntry[]>(() => (customerId ? db.khata.where('customerId').equals(customerId).reverse().sortBy('ts') : Promise.resolve([] as KhataEntry[])), [customerId], []) }
export function usePDCs(customerId?: string) { return useLiveQuery(() => (customerId ? db.pdc.where('customerId').equals(customerId).toArray() : db.pdc.toArray()).then((xs) => xs.sort((a, b) => a.dueDate.localeCompare(b.dueDate))), [customerId], []) }
export function useMovements(sku: string | null, limit = 100) { return useLiveQuery<Movement[]>(() => (sku ? db.movements.where('sku').equals(sku).reverse().sortBy('ts').then((xs) => xs.slice(0, limit)) : Promise.resolve([] as Movement[])), [sku, limit], []) }
export function useRecentMovements(limit = 200) { return useLiveQuery(() => db.movements.orderBy('ts').reverse().limit(limit).toArray(), [limit], []) }
export function useDemands() { return useLiveQuery(() => db.demands.orderBy('createdAt').reverse().toArray(), [], []) }
export function usePOs() { return useLiveQuery(() => db.purchaseOrders.orderBy('createdAt').reverse().toArray(), [], []) }
export function useGRNs(poId?: string) { return useLiveQuery(() => (poId ? db.grns.where('poId').equals(poId).toArray() : db.grns.orderBy('ts').reverse().toArray()), [poId], []) }
export function useSupplierBills(supplierId?: string) { return useLiveQuery(() => (supplierId ? db.supplierBills.where('supplierId').equals(supplierId).toArray() : db.supplierBills.toArray()).then((xs) => xs.sort((a, b) => b.ts - a.ts)), [supplierId], []) }
export function useSupplierPayments(supplierId?: string) { return useLiveQuery(() => (supplierId ? db.supplierPayments.where('supplierId').equals(supplierId).toArray() : db.supplierPayments.toArray()).then((xs) => xs.sort((a, b) => b.ts - a.ts)), [supplierId], []) }
export function useDebitNotes(supplierId?: string) { return useLiveQuery(() => (supplierId ? db.debitNotes.where('supplierId').equals(supplierId).toArray() : db.debitNotes.toArray()).then((xs) => xs.sort((a, b) => b.ts - a.ts)), [supplierId], []) }
export function useSuppliersLive() { return useLiveQuery(() => db.suppliers.toArray(), [], []) }
export function useCustomersLive() { return useLiveQuery(() => db.customers.toArray(), [], []) }
export function useProductsLive() { return useLiveQuery(() => db.products.toArray(), [], []) }
export function useBranchesLive() { return useLiveQuery(() => db.branches.toArray().then((xs) => xs.sort((a, b) => a.sortOrder - b.sortOrder)), [], []) }
export function useCashMovements(shiftId: string | null) { return useLiveQuery<CashMovement[]>(() => (shiftId ? db.cashMovements.where('shiftId').equals(shiftId).reverse().sortBy('ts') : Promise.resolve([] as CashMovement[])), [shiftId], []) }
export function useHeldBills(branchId: string) { return useLiveQuery(() => db.heldBills.where('branchId').equals(branchId).toArray(), [branchId], []) }
export function useThreads() { return useLiveQuery(() => db.threads.orderBy('updatedAt').reverse().toArray(), [], []) }
export function useThread(id: string | null) { return useLiveQuery<Thread | null>(() => (id ? db.threads.get(id).then((t) => t ?? null) : Promise.resolve(null)), [id], null) }
export function useSuggestions(status: 'open' | 'all' = 'open') { return useLiveQuery(() => (status === 'open' ? db.suggestions.where('status').equals('open').toArray() : db.suggestions.toArray()).then((xs) => xs.sort((a, b) => (a.severity === b.severity ? b.ts - a.ts : a.severity === 'danger' ? -1 : b.severity === 'danger' ? 1 : a.severity === 'warning' ? -1 : 1))), [status], []) }
export function useAgentRuns(limit = 50) { return useLiveQuery(() => db.agentRuns.orderBy('ts').reverse().limit(limit).toArray(), [limit], []) }
export function useAuditLog(limit = 300) { return useLiveQuery(() => db.audit.orderBy('ts').reverse().limit(limit).toArray(), [limit], []) }
export function useOutbox() { return useLiveQuery(() => db.outbox.orderBy('createdAt').reverse().limit(200).toArray(), [], []) }
export function useDrafts() { return useLiveQuery(() => db.drafts.orderBy('updatedAt').reverse().toArray(), [], []) }
export function usePrintJobs(limit = 100) { return useLiveQuery(() => db.printJobs.orderBy('ts').reverse().limit(limit).toArray(), [limit], []) }
export function useCreditNotes(limit = 100) { return useLiveQuery(() => db.creditNotes.orderBy('ts').reverse().limit(limit).toArray(), [limit], []) }
export function useStockTakes() { return useLiveQuery(() => db.stockTakes.toArray().then((xs) => xs.sort((a, b) => b.startedAt - a.startedAt)), [], []) }
export function usePriceChanges() { return useLiveQuery(() => db.priceChanges.toArray().then((xs) => xs.sort((a, b) => b.ts - a.ts)), [], []) }
export function usePromotions() { return useLiveQuery(() => db.promotions.toArray(), [], []) }
export function useGiftCards() { return useLiveQuery(() => db.giftCards.toArray(), [], []) }
export function useCommissions(mechanicId?: string) { return useLiveQuery(() => (mechanicId ? db.commissions.where('mechanicId').equals(mechanicId).toArray() : db.commissions.toArray()), [mechanicId], []) }
export function useLoyaltyTxns(customerId: string | null) { return useLiveQuery<LoyaltyTxn[]>(() => (customerId ? db.loyaltyTxns.where('customerId').equals(customerId).reverse().sortBy('ts') : Promise.resolve([] as LoyaltyTxn[])), [customerId], []) }
export function useUsers() { return useLiveQuery(() => db.users.toArray(), [], []) }
export function useDevices() { return useLiveQuery(() => db.devices.toArray(), [], []) }
export function useKb() { return useLiveQuery(() => db.kb.toArray().then((xs) => xs.sort((a, b) => b.ts - a.ts)), [], []) }
export function useOcrJobs() { return useLiveQuery(() => db.ocrJobs.orderBy('ts').reverse().toArray(), [], []) }
export function useImportBatches() { return useLiveQuery(() => db.importBatches.orderBy('ts').reverse().toArray(), [], []) }
export function useBackups() { return useLiveQuery(() => db.backups.orderBy('ts').reverse().toArray(), [], []) }
export function useFiscalQueue() { return useLiveQuery(() => db.fiscalQueue.orderBy('ts').reverse().limit(200).toArray(), [], []) }
export function usePickLists(status?: 'open' | 'done') { return useLiveQuery(() => (status ? db.pickLists.where('status').equals(status).toArray() : db.pickLists.toArray()).then((xs) => xs.sort((a, b) => b.ts - a.ts)), [status], []) }
export function useFulfilment(orderId: string | null) { return useLiveQuery<FulfilmentEvent[]>(() => (orderId ? db.fulfilment.where('orderId').equals(orderId).sortBy('ts') : Promise.resolve([] as FulfilmentEvent[])), [orderId], []) }
export function useRMAs() { return useLiveQuery(() => db.rmas.toArray().then((xs) => xs.sort((a, b) => b.ts - a.ts)), [], []) }
export function useBins(branchId?: string) { return useLiveQuery(() => (branchId ? db.bins.where('branchId').equals(branchId).toArray() : db.bins.toArray()), [branchId], []) }
export function useCounts() { return useLiveQuery(async () => ({ products: await db.products.count(), customers: await db.customers.count(), suppliers: await db.suppliers.count(), sales: await db.sales.count(), orders: await db.orders.count(), outbox: await db.outbox.where('status').equals('queued').count(), approvals: await db.approvals.where('status').equals('pending').count(), demands: await db.demands.where('status').equals('open').count(), suggestions: await db.suggestions.where('status').equals('open').count(), threads: await db.threads.where('status').equals('open').count() }), [], { products: 0, customers: 0, suppliers: 0, sales: 0, orders: 0, outbox: 0, approvals: 0, demands: 0, suggestions: 0, threads: 0 }) }
