import { lazy, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react'
import { Activity, BarChart3, Bot, Boxes, Brain, ClipboardList, Contact, Download, FileText, Gauge, LayoutDashboard, MessageSquare, Package, PackageCheck, Printer, Receipt, Settings, ShieldCheck, ShoppingCart, Store, Truck, Users, Wallet, Warehouse, Palette } from 'lucide-react'
import type { Permission } from '@/services/permissions'
import type { Role } from '@/services/schemas'

export interface ModuleDef {
  id: string; title: string; titleKey?: string; icon: ReactNode; group: 'daily' | 'sales' | 'supply' | 'money' | 'insight' | 'system' | 'portals'
  component: LazyExoticComponent<ComponentType<{ params: Record<string, string>; tabId?: string }>>
  permission?: Permission; roles?: Role[]; feature?: string; mobile?: boolean; badge?: 'approvals' | 'demands' | 'orders' | 'suggestions' | 'threads' | 'outbox'; gated?: boolean; keywords?: string
}
const L = (f: () => Promise<{ default: ComponentType<{ params: Record<string, string>; tabId?: string }> }>) => lazy(f)

/** Single source of truth for navigation: rail, palette, tabs, mobile nav, pop-outs and notifications all resolve routes here. */
export const MODULES: ModuleDef[] = [
  { id: 'dashboard', title: 'Dashboard', icon: <LayoutDashboard size={17} />, group: 'daily', component: L(() => import('@/modules/dashboard/Dashboard')), mobile: true, keywords: 'home kpi today' },
  { id: 'shift', title: 'Shop Open / Close', icon: <Gauge size={17} />, group: 'daily', component: L(() => import('@/modules/shift/ShiftModule')), permission: 'shift.open', mobile: true, keywords: 'gate till cash float z report' },
  { id: 'pos', title: 'Counter POS', icon: <ShoppingCart size={17} />, group: 'daily', component: L(() => import('@/modules/pos/POS')), permission: 'pos.sell', mobile: true, gated: true, keywords: 'sale bill invoice checkout' },
  { id: 'products', title: 'Products & Stock', icon: <Package size={17} />, group: 'daily', component: L(() => import('@/modules/products/Products')), permission: 'stock.view', mobile: true, keywords: 'inventory sku barcode rack price list' },
  { id: 'customers', title: 'Customers & Khata', icon: <Contact size={17} />, group: 'sales', component: L(() => import('@/modules/customers/Customers')), permission: 'khata.view', mobile: true, keywords: 'credit ledger udhaar dealer vip' },
  { id: 'demand', title: 'Demand Notes', icon: <ClipboardList size={17} />, group: 'sales', component: L(() => import('@/modules/demand/Demand')), permission: 'pos.sell', badge: 'demands', mobile: true, keywords: 'request not in stock' },
  { id: 'orders', title: 'Order Hub', icon: <PackageCheck size={17} />, group: 'sales', component: L(() => import('@/modules/orders/Orders')), permission: 'orders.manage', badge: 'orders', mobile: true, keywords: 'pipeline daraz woocommerce storefront rma' },
  { id: 'distribution', title: 'Van & Field Sales', icon: <Truck size={17} />, group: 'sales', component: L(() => import('@/modules/distribution/VanDistribution')), permission: 'pos.sell', mobile: true, keywords: 'van route salesman mobile distribution settlement custody issue' },
  { id: 'warehouse', title: 'Warehouse Floor', icon: <Warehouse size={17} />, group: 'supply', component: L(() => import('@/modules/warehouse/Warehouse')), permission: 'wh.operate', mobile: true, keywords: 'pick pack dispatch tote bin' },
  { id: 'purchasing', title: 'Purchasing & GRN', icon: <Truck size={17} />, group: 'supply', component: L(() => import('@/modules/purchasing/Purchasing')), permission: 'po.create', keywords: 'purchase order receive supplier bill' },
  { id: 'suppliers', title: 'Suppliers', icon: <Store size={17} />, group: 'supply', component: L(() => import('@/modules/suppliers/Suppliers')), permission: 'stock.view', keywords: 'vendor payable debit note' },
  { id: 'finance', title: 'Finance', icon: <Wallet size={17} />, group: 'money', component: L(() => import('@/modules/finance/Finance')), permission: 'finance.view', keywords: 'cash book receivable payable pdc credit note fbr' },
  { id: 'approvals', title: 'Approvals', icon: <ShieldCheck size={17} />, group: 'money', component: L(() => import('@/modules/approvals/Approvals')), permission: 'approvals.resolve', badge: 'approvals', mobile: true, keywords: 'pending approve reject' },
  { id: 'reports', title: 'Reports', icon: <BarChart3 size={17} />, group: 'insight', component: L(() => import('@/modules/reports/Reports')), permission: 'reports.view', keywords: 'sales profit stock aging' },
  { id: 'ai', title: 'AI Agents & Assistant', icon: <Brain size={17} />, group: 'insight', component: L(() => import('@/modules/ai/AiHub')), permission: 'reports.view', feature: 'agents', badge: 'suggestions', keywords: 'suggestions reorder anomaly bot knowledge ocr' },
  { id: 'messenger', title: 'Messenger', icon: <MessageSquare size={17} />, group: 'insight', component: L(() => import('@/modules/messenger/Messenger')), permission: 'messenger.use', feature: 'messenger', badge: 'threads', mobile: true, keywords: 'chat thread support whatsapp' },
  { id: 'studios', title: 'Studios & Print', icon: <Printer size={17} />, group: 'system', component: L(() => import('@/modules/studios/Studios')), permission: 'studios.use', keywords: 'label receipt template qr card' },
  { id: 'import', title: 'Import / Export', icon: <Download size={17} />, group: 'system', component: L(() => import('@/modules/import/ImportExport')), permission: 'import.run', keywords: 'csv excel bulk' },
  { id: 'audit', title: 'Audit Log', icon: <Activity size={17} />, group: 'system', component: L(() => import('@/modules/audit/AuditLog')), permission: 'audit.view', keywords: 'history who did what' },
  { id: 'users', title: 'Staff & Devices', icon: <Users size={17} />, group: 'system', component: L(() => import('@/modules/users/UsersDevices')), permission: 'users.manage', keywords: 'roles pin device approve' },
  { id: 'power', title: 'Power Panel', icon: <Settings size={17} />, group: 'system', component: L(() => import('@/modules/power/PowerPanel')), permission: 'power.view', keywords: 'settings policies theme tax fees labels' },
  { id: 'portals', title: 'Portals & Apps', icon: <Boxes size={17} />, group: 'portals', component: L(() => import('@/modules/portals/Portals')), keywords: 'storefront customer supplier dealer field driver' },
  { id: 'sales', title: 'Sales History', icon: <Receipt size={17} />, group: 'sales', component: L(() => import('@/modules/pos/SalesHistory')), permission: 'pos.sell', keywords: 'invoices returns quotations reprint' },
  { id: 'design', title: 'Design System', icon: <Palette size={17} />, group: 'system', component: L(() => import('@/modules/design/DesignSystem')), permission: 'power.view', keywords: 'theme tokens skins playground components contrast typography' },
  { id: 'docs', title: 'Help & Docs', icon: <FileText size={17} />, group: 'system', component: L(() => import('@/modules/docs/Docs')), keywords: 'manual blueprint shortcuts' },
  { id: 'bot', title: 'Assistant', icon: <Bot size={17} />, group: 'insight', component: L(() => import('@/modules/ai/AiHub')), permission: 'reports.view', feature: 'aiBot', keywords: 'ask' },
]
export const GROUPS: { id: ModuleDef['group']; label: string }[] = [{ id: 'daily', label: 'Daily' }, { id: 'sales', label: 'Sales' }, { id: 'supply', label: 'Supply' }, { id: 'money', label: 'Money' }, { id: 'insight', label: 'Insight' }, { id: 'system', label: 'System' }, { id: 'portals', label: 'Portals' }]
export const moduleById = (id: string) => MODULES.find((m) => m.id === id)
export const MOBILE_NAV = ['dashboard', 'pos', 'products', 'orders', 'customers']
