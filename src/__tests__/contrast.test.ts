import { describe, expect, it } from 'vitest'
import { SKINS, paletteReport } from '@/theme/tokens'
import { contrast } from '@/lib/color'

/** WCAG 2.2: text 4.5:1 · UI components / borders 3:1 (borders vs surface use 1.35 as a visible-hairline floor; checked separately). */
describe('skin contrast (light + dark)', () => {
  const rows: string[] = []
  for (const s of Object.values(SKINS)) for (const m of ['light', 'dark'] as const) {
    const pal = s[m]
    const rep = paletteReport(pal)
    const extra = [
      ['Muted on background', contrast(pal.muted, pal.bg), 4.5], ['Muted on surface-2', contrast(pal.muted, pal.surface2), 4.5], ['Text on surface-2', contrast(pal.text, pal.surface2), 7],
      ['Border vs background', contrast(pal.border, pal.bg), 1.2], ['Primary on background', contrast(pal.primary, pal.bg), 4.5], ['Accent on surface (UI)', contrast(pal.accent, pal.surface), 3], ['Info on surface (UI)', contrast(pal.info, pal.surface), 3],
    ] as const
    for (const r of rep) if (!r.pass) rows.push(`${s.id} ${m} · ${r.label} = ${r.ratio} (min ${r.min})`)
    for (const [label, ratio, min] of extra) if (ratio < min) rows.push(`${s.id} ${m} · ${label} = ${Math.round(ratio * 100) / 100} (min ${min})`)
  }
  it('every built-in skin passes in both modes', () => { if (rows.length) console.log('CONTRAST FAILURES\n' + rows.join('\n')); expect(rows).toEqual([]) })
})
