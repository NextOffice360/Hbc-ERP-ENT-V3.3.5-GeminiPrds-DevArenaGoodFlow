import { describe, expect, it } from 'vitest'
import { findInconsistencies, suggestTranslation } from '@/i18n/translate'
import { STRINGS } from '@/i18n/strings'

describe('local translation assistant', () => {
  it('translates glossary phrases with high confidence and keeps codes / numbers', () => {
    const s = suggestTranslation('Credit Limit')
    expect(s.confidence).toBe('high'); expect(s.ur).toContain('کریڈٹ'); expect(s.roman).toBe('credit limit')
    const c = suggestTranslation('Rack A1')
    expect(c.roman).toBe('rack A1'); expect(c.ur).toContain('A1')
  })
  it('marks unknown words and lowers confidence instead of inventing Urdu', () => {
    const s = suggestTranslation('Turbocharger Boost Pressure')
    expect(s.confidence).toBe('low'); expect(s.unknown.length).toBeGreaterThan(0); expect(s.source).toBe('none')
    const m = suggestTranslation('Supplier Boost')
    expect(m.confidence).toBe('medium'); expect(m.unknown).toEqual(['Boost'])
  })
  it('translation memory (approved overrides) wins over the glossary', () => {
    const s = suggestTranslation('Khata', { 'x.khata': { en: 'Khata', ur: 'ادھار', roman: 'Udhaar' } })
    expect(s.source).toBe('memory'); expect(s.ur).toBe('ادھار'); expect(s.roman).toBe('Udhaar')
  })
  it('covers most of the shipped dictionary with at least medium confidence', () => {
    const keys = Object.keys(STRINGS)
    const ok = keys.filter((k) => suggestTranslation(STRINGS[k]!.en).confidence !== 'low').length
    expect(ok / keys.length).toBeGreaterThan(0.6)
  })
  it('detects inconsistent terminology for the same English term', () => {
    const r = findInconsistencies([{ key: 'a', en: 'Rack', ur: 'ریک', roman: 'rack' }, { key: 'b', en: 'rack', ur: 'شیلف', roman: 'rack' }, { key: 'c', en: 'Bin', ur: 'بن' }])
    expect(r).toHaveLength(1); expect(r[0]!.en).toBe('rack'); expect(r[0]!.variants).toHaveLength(2)
  })
})
