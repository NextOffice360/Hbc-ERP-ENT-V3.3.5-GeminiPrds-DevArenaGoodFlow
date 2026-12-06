import type { OpCtx } from './core/ops'
import * as sales from './core/sales'
import * as shifts from './core/shifts'
import * as stock from './core/stock'
import * as khata from './core/khata'
import * as purchasing from './core/purchasing'
import * as orders from './core/orders'
import * as approvals from './core/approvals'
import * as misc from './core/misc'
import * as agents from './core/agents'
import * as masters from './core/masters'
import * as scan from './core/scan'
import * as security from './core/security'

type Drop1<F> = F extends (ctx: OpCtx, ...rest: infer R) => infer T ? (...rest: R) => T : never
const bind = <F extends (ctx: OpCtx, ...a: never[]) => unknown>(get: () => OpCtx, f: F) => ((...a: unknown[]) => (f as unknown as (c: OpCtx, ...x: unknown[]) => unknown)(get(), ...a)) as Drop1<F>

/** The write side of the ERP: every mutation the UI can perform, bound to the live caller context. Swappable with the adapter. */
export function createCommands(get: () => OpCtx) {
  return {
    sales: { priceCart: bind(get, sales.priceCart), complete: bind(get, sales.completeSale), void: bind(get, sales.voidSale), processReturn: bind(get, sales.processReturn), hold: bind(get, sales.holdBill), recall: sales.recallBill, convertQuotation: bind(get, sales.convertQuotation), markReprint: bind(get, sales.markReprint) },
    shifts: { open: bind(get, shifts.openShift), close: bind(get, shifts.closeShift), summary: shifts.shiftSummary, cash: bind(get, shifts.addCashMovement) },
    stock: { adjust: bind(get, stock.adjustStock), transfer: bind(get, stock.transferStock), startTake: bind(get, stock.startStockTake), recordCount: stock.recordCount, postTake: bind(get, stock.postStockTake), saveProduct: bind(get, stock.saveProduct), saveDescription: bind(get, stock.saveProductDescription), bulkPatch: bind(get, stock.bulkPatchProducts), schedulePriceChange: bind(get, stock.schedulePriceChange), applyDuePriceChanges: stock.applyDuePriceChanges, saveBin: bind(get, stock.saveBin), alertDeadStock: bind(get, stock.alertDeadStock) },
    khata: { collect: bind(get, khata.collectPayment), settlePDC: bind(get, khata.settlePDC), saveCustomer: bind(get, khata.saveCustomer), merge: bind(get, khata.mergeCustomers), statement: khata.customerStatement },
    scan: { resolve: bind(get, scan.resolveScan), logUnknown: bind(get, scan.logUnknownScan), resolveLog: bind(get, scan.resolveScanLog), attach: bind(get, scan.attachCodeToProduct) },
    purchasing: { quickDemand: bind(get, purchasing.quickDemand), draftPOFor: bind(get, purchasing.draftPOFor), createDemand: bind(get, purchasing.createDemand), setDemandStatus: bind(get, purchasing.setDemandStatus), createPO: bind(get, purchasing.createPO), sendPO: bind(get, purchasing.sendPO), supplierRespond: bind(get, purchasing.supplierRespond), cancelPO: bind(get, purchasing.cancelPO), postGRN: bind(get, purchasing.postGRN), recordBill: bind(get, purchasing.recordSupplierBill), paySupplier: bind(get, purchasing.paySupplier), debitNote: bind(get, purchasing.createDebitNote), saveSupplier: bind(get, purchasing.saveSupplier), reorderProposal: bind(get, purchasing.reorderProposal) },
    orders: { create: bind(get, orders.createOrder), advance: bind(get, orders.advanceOrder), createPickList: bind(get, orders.createPickList), pick: bind(get, orders.recordPick), completePickList: bind(get, orders.completePickList), pack: bind(get, orders.packOrder), rma: bind(get, orders.createRMA), notes: bind(get, orders.saveOrderNotes), priority: bind(get, orders.setOrderPriority) },
    approvals: { request: bind(get, approvals.requestApproval), resolve: bind(get, approvals.resolveApproval) },
    notifications: { markRead: misc.markRead, markAllRead: misc.markAllRead, clear: misc.clearNotifications },
    messenger: { open: bind(get, misc.openThread), post: bind(get, misc.postMessage), setStatus: bind(get, misc.setThreadStatus) },
    print: { log: bind(get, misc.logPrint) },
    marketing: { savePromotion: bind(get, misc.savePromotion), deletePromotion: bind(get, misc.deletePromotion), issueGiftCard: bind(get, misc.issueGiftCard), adjustLoyalty: bind(get, misc.adjustLoyalty), releaseCommissions: bind(get, misc.releaseCommissions), payCommission: bind(get, misc.payCommission) },
    ai: { runAgent: bind(get, agents.runAgent), runAll: bind(get, agents.runAllAgents), tick: bind(get, agents.agentTick), resolve: bind(get, agents.resolveSuggestion), saveKb: bind(get, misc.saveKb), reviewKb: bind(get, misc.reviewKb), createOcr: bind(get, misc.createOcrJob), resolveOcr: bind(get, misc.resolveOcrJob), groomKb: bind(get, misc.groomKb) },
    masters: { save: bind(get, masters.saveMaster), addInline: bind(get, masters.addMasterInline), setActive: bind(get, masters.setMasterActive), remove: bind(get, masters.deleteMaster), merge: bind(get, masters.mergeMaster), importText: bind(get, masters.importMasters), ensure: masters.ensureMasters },
    admin: { saveUser: bind(get, misc.saveUser), removeUser: bind(get, misc.removeUser), registerDevice: misc.registerDevice, approveDevice: bind(get, misc.approveDevice), recordImport: bind(get, misc.recordImport), rollbackImport: bind(get, misc.rollbackImport), exportBackup: bind(get, misc.exportBackup), restoreBackup: bind(get, misc.restoreBackup), wipeDemo: bind(get, misc.wipeDemoData) },
    security: { verifyPin: bind(get, security.verifyManagerPin), verifyUnlock: bind(get, security.verifyUnlock), clearPinLock: bind(get, security.clearPinLock), managerPinPatch: bind(get, security.managerPinPatch), registerThisDevice: bind(get, security.registerThisDevice), renameDevice: bind(get, security.renameDevice), forgetDevice: bind(get, security.forgetDevice), purgeAudit: bind(get, security.purgeAudit) },
  }
}
export type Commands = ReturnType<typeof createCommands>
export { AGENTS } from './core/agents'
export { nextStage, stageIndex } from './core/orders'
export { DomainError, GateClosedError, PermissionError } from './core/ops'
export type { OpCtx }
