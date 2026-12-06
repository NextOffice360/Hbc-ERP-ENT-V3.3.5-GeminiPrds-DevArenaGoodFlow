import { useErp, usePref } from '@/services/ErpContext'
import { DedicatedBulkScanner } from '@/components/primitives'
import { useWorkspace } from './WorkspaceContext'

/** Scanner panel in the dock: any scanned product opens Item 360° (or is pushed to the POS cart when POS is active). */
export default function DockScanner() {
  const erp = useErp()
  const { openDrawer } = useWorkspace()
  const [, setOn] = usePref<boolean>('scanner:dock', false)
  setOn(true)
  return (
    <div className="p-2">
      <DedicatedBulkScanner area="dock" compact title="Dock scanner" resolve={async (code) => { const p = await erp.adapter.products.byCode(code); return p ? { id: p.sku, code: p.barcodes[0] ?? p.sku, label: p.name, sub: `${p.sku} · rack ${p.rack || '—'}` } : null }} onAdd={(rows) => { const first = rows[0]; if (first) openDrawer('item360', { sku: first.item.id }); window.dispatchEvent(new CustomEvent('hbc:scan-add', { detail: rows })) }} />
    </div>
  )
}
