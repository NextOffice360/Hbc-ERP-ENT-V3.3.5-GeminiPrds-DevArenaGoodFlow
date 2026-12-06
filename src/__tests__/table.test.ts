import { describe, expect, it } from 'vitest'
import { aggregate, describeFilter, detectKind, isFilterEmpty, matchFilter } from '@/components/primitives/DataAwareTable/tableUtils'

describe('DataAwareTable helpers', () => {
  it('aggregates sum / avg / min / max / count / distinct', () => {
    const v = [10, 20, 30, null, '40']
    expect(aggregate(v, 'sum')).toBe(100); expect(aggregate(v, 'avg')).toBe(25); expect(aggregate(v, 'min')).toBe(10); expect(aggregate(v, 'max')).toBe(40)
    expect(aggregate(v, 'count')).toBe(4); expect(aggregate(['a', 'b', 'a'], 'uniqueCount')).toBe(2)
  })
  it('detects filter kinds from samples', () => {
    expect(detectKind([true, false])).toBe('boolean'); expect(detectKind([1, 2.5, 3])).toBe('number'); expect(detectKind([Date.now(), Date.now() - 86400000])).toBe('date')
    expect(detectKind(['Karachi', 'Lahore', 'Karachi'])).toBe('select'); expect(detectKind(Array.from({ length: 60 }, (_, i) => `name ${i}`))).toBe('text'); expect(detectKind([])).toBe('text')
  })
  it('matches text / select / number / date / boolean filters and reports emptiness', () => {
    expect(matchFilter('Flamingo Polish', { kind: 'text', q: 'pol fla' })).toBe(true); expect(matchFilter('Wax', { kind: 'text', q: 'polish' })).toBe(false)
    expect(matchFilter('Karachi', { kind: 'select', values: ['Karachi', 'Lahore'] })).toBe(true); expect(matchFilter('Quetta', { kind: 'select', values: ['Karachi'] })).toBe(false)
    expect(matchFilter(250, { kind: 'number', min: 100, max: 300 })).toBe(true); expect(matchFilter(350, { kind: 'number', max: 300 })).toBe(false)
    const d = new Date('2026-11-30T10:00:00').getTime(); expect(matchFilter(d, { kind: 'date', from: new Date('2026-11-30T00:00:00').getTime(), to: new Date('2026-11-30T00:00:00').getTime() })).toBe(true)
    expect(matchFilter(true, { kind: 'boolean', value: false })).toBe(false); expect(matchFilter('x', { kind: 'boolean', value: null })).toBe(true)
    expect(isFilterEmpty({ kind: 'text', q: '  ' })).toBe(true); expect(isFilterEmpty({ kind: 'number', min: 5 })).toBe(false); expect(isFilterEmpty(undefined)).toBe(true)
  })
  it('describes filters for chips', () => {
    expect(describeFilter({ kind: 'select', values: ['a', 'b', 'c'] })).toBe('a, b +1'); expect(describeFilter({ kind: 'number', min: 1 })).toBe('≥ 1'); expect(describeFilter({ kind: 'text', q: 'oil' })).toBe('contains “oil”')
  })
})
