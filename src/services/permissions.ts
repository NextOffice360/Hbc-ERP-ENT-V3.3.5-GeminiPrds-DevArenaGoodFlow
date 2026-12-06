import type { Role } from './schemas'

export type Permission =
  | 'pos.sell' | 'pos.void' | 'pos.discount' | 'pos.return' | 'pos.quote' | 'stock.adjust' | 'stock.transfer' | 'stock.view' | 'stock.take' | 'po.create' | 'po.approve' | 'grn.post' | 'supplier.pay'
  | 'orders.manage' | 'orders.dispatch' | 'wh.operate' | 'khata.collect' | 'khata.view' | 'shift.open' | 'shift.close' | 'shift.approveVariance' | 'cash.payout'
  | 'approvals.resolve' | 'power.access' | 'power.view' | 'import.run' | 'reports.view' | 'reports.profit' | 'audit.view' | 'customers.edit' | 'suppliers.edit' | 'products.edit' | 'pricing.edit'
  | 'studios.use' | 'messenger.use' | 'messenger.external' | 'users.manage' | 'devices.approve' | 'ai.configure' | 'finance.view' | 'notes.issue'

const ALL: Permission[] = ['pos.sell', 'pos.void', 'pos.discount', 'pos.return', 'pos.quote', 'stock.adjust', 'stock.transfer', 'stock.view', 'stock.take', 'po.create', 'po.approve', 'grn.post', 'supplier.pay', 'orders.manage', 'orders.dispatch', 'wh.operate', 'khata.collect', 'khata.view', 'shift.open', 'shift.close', 'shift.approveVariance', 'cash.payout', 'approvals.resolve', 'power.access', 'power.view', 'import.run', 'reports.view', 'reports.profit', 'audit.view', 'customers.edit', 'suppliers.edit', 'products.edit', 'pricing.edit', 'studios.use', 'messenger.use', 'messenger.external', 'users.manage', 'devices.approve', 'ai.configure', 'finance.view', 'notes.issue']

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: ALL,
  manager: ALL.filter((p) => p !== 'power.access'),
  accountant: ['stock.view', 'stock.take', 'khata.collect', 'khata.view', 'shift.approveVariance', 'approvals.resolve', 'reports.view', 'reports.profit', 'audit.view', 'customers.edit', 'suppliers.edit', 'import.run', 'messenger.use', 'po.approve', 'supplier.pay', 'finance.view', 'notes.issue', 'power.view'],
  cashier: ['pos.sell', 'pos.discount', 'pos.quote', 'stock.view', 'khata.collect', 'khata.view', 'shift.open', 'shift.close', 'cash.payout', 'customers.edit', 'studios.use', 'messenger.use'],
  field_salesman: ['pos.sell', 'pos.quote', 'stock.view', 'khata.collect', 'khata.view', 'customers.edit', 'messenger.use', 'messenger.external', 'orders.manage'],
  warehouse: ['stock.view', 'stock.transfer', 'stock.adjust', 'stock.take', 'grn.post', 'wh.operate', 'orders.manage', 'orders.dispatch', 'studios.use', 'messenger.use', 'po.create'],
  driver: ['orders.manage', 'messenger.use', 'khata.collect'],
  support: ['orders.manage', 'pos.return', 'customers.edit', 'messenger.use', 'messenger.external', 'khata.view', 'stock.view'],
  supplier: ['messenger.use', 'messenger.external'],
  dealer: ['messenger.use', 'messenger.external'],
  referral: ['messenger.use', 'messenger.external'],
}
export const can = (role: Role, p: Permission) => ROLE_PERMISSIONS[role]?.includes(p) ?? false
export const DEMO_USERS: Record<Role, string> = {
  owner: 'Hassan (Owner)', manager: 'Imran (Manager)', cashier: 'Ali Raza (Cashier / Salesman)', accountant: 'Nadia (Accountant)', field_salesman: 'Kashif (Field Salesman)', warehouse: 'Hamid (Warehouse / Storekeeper)',
  driver: 'Saleem (Delivery Driver)', support: 'Sana (Support Agent)', supplier: 'Ahsan Traders (Supplier / Vendor)', dealer: 'Bismillah Auto Store (Wholesale Customer / Dealer)', referral: 'Ustad Rafiq (Referral Agent / Mechanic)',
}
