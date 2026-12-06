import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { fmtPKR } from '@/lib/format'
import { useErp } from '@/services/ErpContext'
import { useBranchesLive, useSuppliersLive } from '@/services/live'
import type { POLine } from '@/services/schemas'
import { ActionButton, Field, Input, NumberInput, PKR, QuickViewDrawer, Select } from '@/components/primitives'
import { ProductPicker } from '@/components/shared/pickers'
import { useAutoDraft } from '@/services/drafts'
import { getShortages, calculateProductMarketStatus, type ShortageRecord } from '@/services/core/marketIntelligence'
import { ProductMarketBadge } from '@/components/shared/ProductMarketBadge'

export function NewPODrawer({ supplierId, lines: initial, demandIds, onClose, onCreated }: { supplierId?: string; lines?: POLine[]; demandIds?: string[]; onClose: () => void; onCreated: (id: string) => void }) {
  const erp = useErp()
  const suppliers = useSuppliersLive()
  const branches = useBranchesLive()
  const [sup, setSup] = useState(supplierId ?? '')
  const [lines, setLines] = useState<POLine[]>(initial ?? [])
  const [eta, setEta] = useState('')
  const [branchId, setBranchId] = useState('wh')
  const [shortages, setShortages] = useState<ShortageRecord[]>([])

  useEffect(() => {
    getShortages().then(setShortages)
  }, [])

  const supplier = suppliers.find((s) => s.id === sup)
  const [etaAuto, setEtaAuto] = useState(true)
  const leadEta = (days: number) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)
  useEffect(() => { if (supplier && etaAuto) setEta(leadEta(supplier.leadDays)) }, [supplier?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const total = lines.reduce((a, l) => a + l.qty * l.cost, 0)
  const { markClean } = useAutoDraft('po:new', { sup, lines }, { title: 'Purchase order draft', isDirty: () => lines.length > 0 })

  return (
    <QuickViewDrawer
      open
      onClose={onClose}
      width="md"
      title="Draft purchase order"
      subtitle={demandIds?.length ? `Links ${demandIds.length} demand note${demandIds.length > 1 ? 's' : ''} (customers alerted on arrival)` : 'Quantities round to pack size; cost defaults to last average cost'}
      dirty={lines.length > 0}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-ghost">Cancel</button>
          <ActionButton
            data-testid="po-save"
            disabled={!sup || !lines.length}
            disabledReason={!sup ? 'Pick a supplier' : 'Add lines'}
            onClick={async () => {
              const po = await erp.commands.purchasing.createPO({ supplierId: sup, lines, demandIds, eta: eta ? new Date(eta).getTime() : undefined, branchId })
              await markClean()
              onCreated(po.id)
              onClose()
            }}
          >
            Save draft · {fmtPKR(total)}
          </ActionButton>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-sm">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Supplier" required>
            <Select value={sup} onChange={(e) => setSup(e.target.value)} placeholder="— choose —" options={suppliers.filter((s) => s.status === 'active').map((s) => ({ value: s.id, label: `${s.name} · ${s.leadDays}d` }))} />
          </Field>
          <Field label="Deliver to">
            <Select value={branchId} onChange={(e) => setBranchId(e.target.value)} options={branches.map((b) => ({ value: b.id, label: b.name }))} />
          </Field>
        </div>
        <Field label="ETA" hint={supplier ? `Filled from ${supplier.name}'s ${supplier.leadDays}-day lead time · terms ${supplier.terms}${supplier.city ? ` · ${supplier.city}` : ''}${supplier.payable > 0 ? ` · payable ${fmtPKR(supplier.payable)}` : ''}` : 'Pick a supplier to fill the ETA from its lead time'}>
          <span className="flex items-center gap-2">
            <Input type="date" value={eta} onChange={(e) => { setEta(e.target.value); setEtaAuto(false) }} data-testid="po-eta" />
            {supplier && !etaAuto && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEtaAuto(true); setEta(leadEta(supplier.leadDays)) }}>Use lead time</button>}
            {supplier && etaAuto && eta && <span className="text-2xs text-muted" data-testid="po-eta-auto">auto</span>}
          </span>
        </Field>
        <Field label="Add item">
          <ProductPicker
            value={[]}
            excludeInactive={false}
            onChange={(_, ps) => {
              const p = ps[0]
              if (p && !lines.some((l) => l.sku === p.sku)) {
                setLines([...lines, { sku: p.sku, name: p.name, qty: Math.max(p.minOrderQty, p.packSize), cost: p.avgCost ?? p.cost, received: 0, short: 0, damaged: 0 }])
              }
            }}
          />
        </Field>
        <div className="card overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="table-head">
                <th className="px-2 py-1.5 text-start">Item & Market Intel</th>
                <th className="px-2 py-1.5">Qty</th>
                <th className="px-2 py-1.5">Cost</th>
                <th className="px-2 py-1.5 text-end">Amount</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => {
                const mStatus = calculateProductMarketStatus(l.sku, shortages)
                return (
                  <tr key={l.sku} className="border-t border-line/60">
                    <td className="px-2 py-1 max-w-[240px]">
                      <div className="truncate font-medium">{l.name}</div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-muted num">{l.sku}</span>
                        <ProductMarketBadge status={mStatus.status} shortageCount={mStatus.shortageCount} reasonText={mStatus.reasonText} />
                      </div>
                    </td>
                    <td className="px-2 py-1 w-20">
                      <NumberInput value={l.qty} min={1} onChange={(v) => setLines(lines.map((x, j) => (j === i ? { ...x, qty: v } : x)))} className="!min-h-[26px]" />
                    </td>
                    <td className="px-2 py-1 w-24">
                      <NumberInput value={l.cost} onChange={(v) => setLines(lines.map((x, j) => (j === i ? { ...x, cost: v } : x)))} className="!min-h-[26px]" />
                    </td>
                    <td className="px-2 py-1 text-end">
                      <PKR value={l.qty * l.cost} />
                    </td>
                    <td className="w-8">
                      <button type="button" onClick={() => setLines(lines.filter((_, j) => j !== i))} className="btn btn-ghost btn-icon-sm text-muted">
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {lines.length === 0 && <div className="p-3 text-center text-muted text-xs">No lines</div>}
        </div>
      </div>
    </QuickViewDrawer>
  )
}
