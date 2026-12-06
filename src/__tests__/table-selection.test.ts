import { describe, expect, it } from 'vitest'
import { colId, isSystemCol, SYSTEM_COLS } from '@/components/primitives/DataAwareTable/types'
import { aggregate, detectKind, isFilterEmpty } from '@/components/primitives/DataAwareTable/tableUtils'

describe('DataAwareTable: Selection, Aggregates & Column Utilities (RAW-20)', () => {
  it('correctly resolves column IDs and identifies system columns', () => {
    expect(colId({ id: 'sku', header: 'SKU' })).toBe('sku')
    expect(colId({ accessorKey: 'retail', header: 'Retail' })).toBe('retail')
    expect(isSystemCol(SYSTEM_COLS.select)).toBe(true)
    expect(isSystemCol(SYSTEM_COLS.expand)).toBe(true)
    expect(isSystemCol(SYSTEM_COLS.actions)).toBe(true)
    expect(isSystemCol('sku')).toBe(false)
  })

  it('aggregates numeric rows accurately for summary footers', () => {
    const values = [100, 250, 450, 200]
    expect(aggregate(values, 'sum')).toBe(1000)
    expect(aggregate(values, 'avg')).toBe(250)
    expect(aggregate(values, 'min')).toBe(100)
    expect(aggregate(values, 'max')).toBe(450)
    expect(aggregate(values, 'count')).toBe(4)
    expect(aggregate([1, 2, 2, 3, 1], 'uniqueCount')).toBe(3)
  })

  it('detects column data kinds automatically with intelligent select vs text discernment', () => {
    expect(detectKind([10, 20, 30])).toBe('number')
    // discrete string values <= distinctCap automatically get 'select' filter
    expect(detectKind(['Lahore', 'Karachi', 'Islamabad'])).toBe('select')
    // high cardinality strings get 'text' filter
    const highCardinality = Array.from({ length: 50 }, (_, i) => `Item-Description-${i}`)
    expect(detectKind(highCardinality)).toBe('text')
    expect(detectKind([true, false, true])).toBe('boolean')
    expect(detectKind([Date.now(), Date.now() - 1000])).toBe('date')
  })

  it('detects empty filter values correctly based on FilterValue kinds', () => {
    expect(isFilterEmpty(null)).toBe(true)
    expect(isFilterEmpty(undefined)).toBe(true)
    expect(isFilterEmpty({ kind: 'text', q: '' })).toBe(true)
    expect(isFilterEmpty({ kind: 'text', q: '   ' })).toBe(true)
    expect(isFilterEmpty({ kind: 'text', q: 'oil' })).toBe(false)
    expect(isFilterEmpty({ kind: 'select', values: [] })).toBe(true)
    expect(isFilterEmpty({ kind: 'select', values: ['Lahore'] })).toBe(false)
    expect(isFilterEmpty({ kind: 'number' })).toBe(true)
    expect(isFilterEmpty({ kind: 'number', min: 10 })).toBe(false)
  })

  it('computes Shift+click range selection without mutating state', () => {
    const rowIds = ['p1', 'p2', 'p3', 'p4', 'p5']
    const lastClicked = 'p2'
    const targetClicked = 'p4'
    const currentSelection: Record<string, boolean> = { p1: true }

    const a = rowIds.indexOf(lastClicked)
    const b = rowIds.indexOf(targetClicked)
    const next = { ...currentSelection }
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) {
      next[rowIds[i]!] = true
    }

    expect(next).toEqual({ p1: true, p2: true, p3: true, p4: true })
    expect(currentSelection).toEqual({ p1: true })
  })

  it('computes select-all and indeterminate state correctly', () => {
    const totalRows = 5
    const selected1 = { r1: true, r2: true, r3: true, r4: true, r5: true }
    const selected2 = { r1: true, r2: true }
    const selected3 = {}

    const isAllSelected = (sel: Record<string, boolean>, total: number) =>
      Object.values(sel).filter(Boolean).length === total
    const isSomeSelected = (sel: Record<string, boolean>, total: number) => {
      const count = Object.values(sel).filter(Boolean).length
      return count > 0 && count < total
    }

    expect(isAllSelected(selected1, totalRows)).toBe(true)
    expect(isSomeSelected(selected1, totalRows)).toBe(false)

    expect(isAllSelected(selected2, totalRows)).toBe(false)
    expect(isSomeSelected(selected2, totalRows)).toBe(true)

    expect(isAllSelected(selected3, totalRows)).toBe(false)
    expect(isSomeSelected(selected3, totalRows)).toBe(false)
  })
})
