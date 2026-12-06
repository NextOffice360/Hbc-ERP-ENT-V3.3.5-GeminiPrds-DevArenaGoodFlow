import { useCallback } from 'react'
import { useErp } from '@/services/ErpContext'
import { SearchableMultiSelect, type SelectOption } from '@/components/primitives'
import { fmtPKR } from '@/lib/format'
import type { Customer, Product } from '@/services/schemas'

/** Adapter-bound pickers (never a hardcoded list). */
export function ProductPicker({ value, onChange, placeholder = 'Search product · SKU · barcode · vehicle…', single = true, size, excludeInactive = true }: { value: string[]; onChange: (skus: string[], products: Product[]) => void; placeholder?: string; single?: boolean; size?: 'sm' | 'md'; excludeInactive?: boolean }) {
  const erp = useErp()
  const load = useCallback(async (q: string): Promise<SelectOption[]> => { const rows = await erp.adapter.products.search(q, 40); return rows.filter((p) => !excludeInactive || p.status === 'ACTIVE').map((p) => ({ value: p.sku, label: p.name, sub: `${p.sku}${p.barcodes[0] ? ' · ' + p.barcodes[0] : ''} · rack ${p.rack || '—'}`, right: `${fmtPKR(p.retail)} · ${Object.values(p.stock).reduce((a, b) => a + b, 0)} pcs`, keywords: p.brand })) }, [erp.adapter, excludeInactive])
  return <SearchableMultiSelect values={value} loadOptions={load} single={single} size={size} placeholder={placeholder} onChange={async (skus) => { const prods = (await Promise.all(skus.map((s) => erp.adapter.products.get(s)))).filter((p): p is Product => !!p); onChange(skus, prods) }} />
}
export function CustomerPicker({ value, onChange, placeholder = 'Search customer · phone · company…', size, types }: { value: string | null; onChange: (c: Customer | null) => void; placeholder?: string; size?: 'sm' | 'md'; types?: Customer['type'][] }) {
  const erp = useErp()
  const load = useCallback(async (q: string): Promise<SelectOption[]> => { const rows = await erp.adapter.customers.search(q, 40); return rows.filter((c) => !types || types.includes(c.type)).map((c) => ({ value: c.id, label: c.company ?? c.name, sub: `${c.phone || 'no phone'} · ${c.city || '—'} · ${c.type}`, right: c.khataBalance ? `Khata ${fmtPKR(c.khataBalance)}` : undefined })) }, [erp.adapter, types])
  return <SearchableMultiSelect values={value ? [value] : []} loadOptions={load} single size={size} placeholder={placeholder} onChange={async (ids) => onChange(ids[0] ? await erp.adapter.customers.get(ids[0]) : null)} />
}
