/** Colour utilities for the token engine: RGB triplets ("r g b"), hex, mixing, WCAG contrast. */
export type Triplet = string // "r g b"
export const hexToTriplet = (hex: string): Triplet => { const h = hex.replace('#', '').trim(); const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h; const n = parseInt(f, 16); return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}` }
export const tripletToHex = (t: Triplet): string => '#' + t.split(' ').map((x) => Math.max(0, Math.min(255, Math.round(Number(x)))).toString(16).padStart(2, '0')).join('')
export const parseTriplet = (t: Triplet): [number, number, number] => { const [r, g, b] = t.split(' ').map(Number); return [r ?? 0, g ?? 0, b ?? 0] }
export const mix = (a: Triplet, b: Triplet, amount: number): Triplet => { const x = parseTriplet(a), y = parseTriplet(b); return x.map((v, i) => Math.round(v + (y[i]! - v) * amount)).join(' ') }
export const lighten = (t: Triplet, amount: number) => mix(t, '255 255 255', amount)
export const darken = (t: Triplet, amount: number) => mix(t, '0 0 0', amount)
function channel(c: number) { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4) }
export function luminance(t: Triplet): number { const [r, g, b] = parseTriplet(t); return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b) }
/** WCAG 2.x contrast ratio between two colours (≥ 4.5 normal text, ≥ 3 large text / UI components). */
export function contrast(a: Triplet, b: Triplet): number { const l1 = luminance(a), l2 = luminance(b); const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1]; return (hi + 0.05) / (lo + 0.05) }
export const isLight = (t: Triplet) => luminance(t) > 0.45
/** Darken (or lighten) a colour step by step until it reaches the required contrast against `bg`. */
export function ensureContrast(fg: Triplet, bg: Triplet, min: number, direction: 'darker' | 'lighter' | 'auto' = 'auto'): Triplet {
  let cur = fg
  const dir = direction === 'auto' ? (isLight(bg) ? 'darker' : 'lighter') : direction
  for (let i = 0; i < 24 && contrast(cur, bg) < min; i++) cur = dir === 'darker' ? darken(cur, 0.08) : lighten(cur, 0.08)
  return cur
}
export const grade = (ratio: number): 'AAA' | 'AA' | 'AA-large' | 'fail' => (ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA-large' : 'fail')
