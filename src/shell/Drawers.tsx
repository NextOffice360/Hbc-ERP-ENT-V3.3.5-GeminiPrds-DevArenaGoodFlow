import { lazy, Suspense, useMemo } from 'react'
import { DrawerChromeContext, Spinner } from '@/components/primitives'
import { useWorkspace, type DrawerReq } from './WorkspaceContext'

/** Where each drawer kind lives as a full screen (used by the header's "Open as tab" / "Pop out" controls). */
const ROUTE_OF: Record<string, (p: Record<string, string>) => [string, Record<string, string>] | null> = {
  item360: (p) => ['products', { sku: p.sku ?? '' }], customer360: (p) => ['customers', { id: p.id ?? '' }], order: (p) => ['orders', { id: p.id ?? '' }], sale: (p) => ['sales', { id: p.id ?? '' }], po: (p) => ['purchasing', { id: p.id ?? '' }],
  supplier: (p) => ['suppliers', { id: p.id ?? '' }], demand: (p) => ['demand', { id: p.id ?? '' }], thread: (p) => ['messenger', { id: p.id ?? '' }], shift: (p) => ['shift', { id: p.id ?? '' }], approval: (p) => ['approvals', { id: p.id ?? '' }],
}

const Item360 = lazy(() => import('@/modules/products/Item360Drawer'))
const Customer360 = lazy(() => import('@/modules/customers/Customer360Drawer'))
const OrderDrawer = lazy(() => import('@/modules/orders/OrderDrawer'))
const SaleDrawer = lazy(() => import('@/modules/pos/SaleDrawer'))
const PODrawer = lazy(() => import('@/modules/purchasing/PODrawer'))
const SupplierDrawer = lazy(() => import('@/modules/suppliers/SupplierDrawer'))
const DemandDrawer = lazy(() => import('@/modules/demand/DemandDrawer'))
const ThreadDrawer = lazy(() => import('@/modules/messenger/ThreadDrawer'))
const ShiftDrawer = lazy(() => import('@/modules/shift/ShiftDrawer'))
const ApprovalDrawer = lazy(() => import('@/modules/approvals/ApprovalDrawer'))

/** Global drawer host: any screen / notification / palette item opens a connected-workspace drawer by kind. Stack-aware. */
export function DrawerHost() {
  const { drawers, closeDrawer } = useWorkspace()
  return (
    <Suspense fallback={null}>
      {drawers.map((d, i) => <One key={d.id} d={d} index={i} onClose={() => closeDrawer(d.id)} />)}
    </Suspense>
  )
}
function One({ d, index, onClose }: { d: DrawerReq; index: number; onClose: () => void }) {
  const p = d.props as Record<string, string>
  const common = { index, onClose, open: true as const }
  const ws = useWorkspace()
  const chrome = useMemo(() => { const r = ROUTE_OF[d.kind]?.(p); if (!r) return null; return { onOpenAsTab: () => { ws.open(r[0], r[1], { newTab: true }); onClose() }, onPopOut: () => { ws.popOut(r[0], r[1]); onClose() } } }, [d.kind, p, ws, onClose]) // eslint-disable-line react-hooks/exhaustive-deps
  return <DrawerChromeContext.Provider value={chrome}>{body(d, p, common)}</DrawerChromeContext.Provider>
}
function body(d: DrawerReq, p: Record<string, string>, common: { index: number; onClose: () => void; open: true }) {
  switch (d.kind) {
    case 'item360': return <Suspense fallback={<Spinner />}><Item360 sku={p.sku!} tab={p.tab} {...common} /></Suspense>
    case 'customer360': return <Suspense fallback={<Spinner />}><Customer360 id={p.id!} tab={p.tab} {...common} /></Suspense>
    case 'order': return <Suspense fallback={<Spinner />}><OrderDrawer id={p.id!} {...common} /></Suspense>
    case 'sale': return <Suspense fallback={<Spinner />}><SaleDrawer id={p.id!} {...common} /></Suspense>
    case 'po': return <Suspense fallback={<Spinner />}><PODrawer id={p.id!} {...common} /></Suspense>
    case 'supplier': return <Suspense fallback={<Spinner />}><SupplierDrawer id={p.id!} tab={p.tab} {...common} /></Suspense>
    case 'demand': return <Suspense fallback={<Spinner />}><DemandDrawer id={p.id} {...common} /></Suspense>
    case 'thread': return <Suspense fallback={<Spinner />}><ThreadDrawer id={p.id!} {...common} /></Suspense>
    case 'shift': return <Suspense fallback={<Spinner />}><ShiftDrawer id={p.id!} {...common} /></Suspense>
    case 'approval': return <Suspense fallback={<Spinner />}><ApprovalDrawer id={p.id!} {...common} /></Suspense>
    default: return null
  }
}
