import { describe, expect, it } from 'vitest'
import { DEFAULT_MOTION, DEFAULT_UI, SHELLS, SKINS, SKIN_IDS, buildSkinFromRamps, paletteReport, toCssVars } from '@/theme/tokens'
import { contrast, ensureContrast, hexToTriplet, tripletToHex } from '@/lib/color'

describe('token engine v2', () => {
  it('every built-in skin passes the contrast report in light and dark', () => {
    const failures: string[] = []
    for (const id of SKIN_IDS) for (const mode of ['light', 'dark'] as const) for (const r of paletteReport(SKINS[id][mode])) if (!r.pass) failures.push(`${id}/${mode}: ${r.label} ${r.ratio}:1 < ${r.min}`)
    expect(failures).toEqual([])
  })
  it('emits every --hbc-* variable the CSS relies on', () => {
    const vars = toCssVars(SKINS['core-slate'].dark, SHELLS['core-os'], DEFAULT_MOTION, DEFAULT_UI)
    for (const k of ['--hbc-bg', '--hbc-primary', '--hbc-radius', '--hbc-tap', '--hbc-font-sans', '--hbc-type-xl', '--hbc-border-w', '--hbc-scrollbar-w', '--hbc-focus-w', '--hbc-btn-radius', '--hbc-acrylic']) expect(vars[k], k).toBeTruthy()
    expect(vars['--hbc-tap']).toBe('36px')
    expect(toCssVars(SKINS['core-slate'].dark, SHELLS['core-os'], DEFAULT_MOTION, { ...DEFAULT_UI, density: 'compact' })['--hbc-tap']).toBe('30px')
    expect(toCssVars(SKINS['core-slate'].dark, SHELLS['core-os'], DEFAULT_MOTION, { ...DEFAULT_UI, buttonShape: 'pill' })['--hbc-btn-radius']).toBe('9999px')
    expect(toCssVars(SKINS['core-slate'].dark, SHELLS['core-os'], DEFAULT_MOTION, { ...DEFAULT_UI, scrollbar: 'classic' })['--hbc-scrollbar-w']).toBe('12px')
  })
  it('builds AA-safe custom skins from any two 5-step ramps (all 12 Owner palettes × 12)', () => {
    const ramps = [['#FFFFFF', '#F0F0F0', '#E0E0E0', '#D0D0D0', '#C0C0C0'], ['#FFF9C4', '#FFF59D', '#FFF176', '#FFEE58', '#FDD835'], ['#FCE4EC', '#F8BBD0', '#F48FB1', '#F06292', '#EC407A'], ['#CFD8DC', '#B0BEC5', '#90A4AE', '#78909C', '#607D8B'], ['#E0F7FA', '#B2EBF2', '#80DEEA', '#4DD0E1', '#26C6DA'], ['#E1F5FE', '#B3E5FC', '#81D4FA', '#4FC3F7', '#29B6F6'], ['#A8D5BA', '#6BBF8A', '#4B9B6E', '#2E7D5C', '#1B5E3A'], ['#B3E5FC', '#81D4FA', '#4FC3F7', '#29B6F6', '#0288D1'], ['#B2EBF2', '#80DEEA', '#4DD0E1', '#26C6DA', '#00BCD4'], ['#F5F5F5', '#E0E0E0', '#BDBDBD', '#9E9E9E', '#757575'], ['#E1BEE7', '#CE93D8', '#AB47BC', '#9C27B0', '#7B1FA2'], ['#F8BBD0', '#F48FB1', '#F06292', '#EC407A', '#D81B60']]
    const bad: string[] = []
    for (const n of ramps) for (const a of ramps) { const s = buildSkinFromRamps(n, a); for (const mode of ['light', 'dark'] as const) { const pal = s[mode]; if (contrast(pal.text, pal.surface) < 4.5) bad.push(`${n[0]}×${a[0]} ${mode} text`); if (contrast(pal.primary, pal.surface) < 4.5) bad.push(`${n[0]}×${a[0]} ${mode} primary`); if (contrast(pal.onPrimary, pal.primary) < 4.5) bad.push(`${n[0]}×${a[0]} ${mode} onPrimary`) } }
    expect(bad).toEqual([])
  })
  it('colour helpers round-trip and enforce contrast', () => {
    expect(tripletToHex(hexToTriplet('#0288D1'))).toBe('#0288d1')
    expect(contrast('0 0 0', '255 255 255')).toBeCloseTo(21, 0)
    expect(contrast(ensureContrast('150 150 150', '255 255 255', 4.5), '255 255 255')).toBeGreaterThanOrEqual(4.5)
  })
})
