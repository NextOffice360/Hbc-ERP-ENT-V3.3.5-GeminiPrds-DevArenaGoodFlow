import { useMemo } from 'react'
import { ErpProvider } from "@/services/ErpContext"
import { PoliciesProvider } from "@/services/policiesContext"
import { createAdapterFromEnv } from '@/services'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { MotionPolicyProvider } from '@/theme/motion'
import { ToastProvider } from '@/components/primitives/Toast'
import { ConfirmProvider } from '@/components/primitives/ConfirmDialog'
import { ContextMenuHost } from '@/components/primitives/ContextMenu'
import { MinimizedTray } from '@/components/primitives/WindowChrome'
import { TourHost } from '@/components/shared/Tour'
import { ShortcutsOverlay } from '@/components/shared/guidance'
import { WorkspaceShell } from '@/shell/WorkspaceShell'

/**
 * Provider order: data adapter (TanStack Query) → theme tokens → motion policy → toasts → screens.
 * The -HBC- workspace shell mounts here; the Milestone-1 Review Bench lives under Help & Docs → Component bench.
 */
export default function App() {
  const adapter = useMemo(() => createAdapterFromEnv(), [])
  return (
    <PoliciesProvider><ErpProvider adapter={adapter}>
      <ThemeProvider>
        <MotionPolicyProvider>
          <ToastProvider>
            <ConfirmProvider>
              <WorkspaceShell />
              <ContextMenuHost />
              <MinimizedTray />
              <TourHost />
              <ShortcutsOverlay />
            </ConfirmProvider>
          </ToastProvider>
        </MotionPolicyProvider>
      </ThemeProvider>
    </ErpProvider></PoliciesProvider>
  )
}
