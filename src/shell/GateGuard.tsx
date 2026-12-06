import { DoorClosed } from 'lucide-react'
import type { ReactNode } from 'react'
import { useErp, useGate } from '@/services/ErpContext'
import { useWorkspace } from './WorkspaceContext'

/** Strict Shop Open/Close gate: gated screens render a clear blocker (with the Open action) instead of disabled chaos. */
export function GateGuard({ action, children, soft }: { action: string; children: ReactNode; soft?: boolean }) {
  const gate = useGate(action)
  const erp = useErp()
  const { open } = useWorkspace()
  if (gate.allowed) return <>{children}</>
  if (soft) return <>{children}</>
  return (
    <div className="flex-1 flex items-center justify-center p-6" data-testid="gate-blocker">
      <div className="card p-6 max-w-md text-center flex flex-col items-center gap-3">
        <span className="w-14 h-14 rounded-full bg-danger/10 text-danger grid place-items-center"><DoorClosed size={28} /></span>
        <div className="text-lg font-semibold">Shop is closed</div>
        <p className="text-sm text-muted">Sales, returns, collections, dispatch and stock changes are blocked until a shift is opened on <b>{erp.session.branchId}</b>. This is an Owner policy (Power Panel → Policies → Shop gate).</p>
        {erp.can('shift.open') ? <button type="button" data-testid="gate-open-btn" onClick={() => open('shift')} className="btn btn-primary">Open the shop</button> : <span className="text-xs text-warning">Ask a Cashier, Manager or Owner to open the shift.</span>}
      </div>
    </div>
  )
}
