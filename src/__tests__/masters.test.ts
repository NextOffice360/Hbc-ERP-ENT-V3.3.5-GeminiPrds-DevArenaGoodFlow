import { describe, expect, it } from 'vitest'
import { CATALOG, MASTER_LISTS, slug } from '@/services/masters/catalog'

describe('master data catalogue', () => {
  it('covers every list with unique ids and sensible sizes', () => {
    const ids = new Set(CATALOG.map((c) => `${c.list}:${c.code}`))
    expect(ids.size).toBe(CATALOG.length)
    const by = (l: string) => CATALOG.filter((c) => c.list === l).length
    expect(by('city')).toBeGreaterThanOrEqual(120); expect(by('province')).toBe(7); expect(by('unit')).toBeGreaterThanOrEqual(15); expect(by('courier')).toBeGreaterThanOrEqual(12); expect(by('bank')).toBeGreaterThanOrEqual(25); expect(by('vehicleModel')).toBeGreaterThanOrEqual(80)
    for (const m of MASTER_LISTS) if (!['subCategory', 'brand'].includes(m.id)) expect(by(m.id), m.id).toBeGreaterThan(0) // brands & sub-categories are imported from the product file
  })
  it('parents resolve to existing codes', () => {
    const codes = new Set(CATALOG.map((c) => `${c.list}:${c.code}`))
    const parentList = Object.fromEntries(MASTER_LISTS.map((m) => [m.id, m.parent]))
    const orphans = CATALOG.filter((c) => c.parent && !codes.has(`${parentList[c.list]}:${c.parent}`)).map((c) => `${c.list}/${c.label} → ${c.parent}`)
    expect(orphans).toEqual([])
  })
  it('slugs are stable and Urdu-safe', () => { expect(slug('Dera Ghazi Khan')).toBe('dera-ghazi-khan'); expect(slug('M&P (Muller & Phipps)')).toBe('mandp-muller-and-phipps'); expect(slug('  Lahore ')).toBe('lahore') })
})
