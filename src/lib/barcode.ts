/**
 * In-house 1-D barcode encoders (no extra dependency): CODE128-B and EAN-13 → module string → SVG.
 * Returns a string of '1' (bar) / '0' (space) modules.
 */
const C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112']
const START_B = 104, STOP = 106

function widthsToModules(widths: string): string { let out = ''; let bar = true; for (const w of widths) { out += (bar ? '1' : '0').repeat(Number(w)); bar = !bar } return out }

export function code128(value: string): string | null {
  const chars = [...value]
  if (!chars.length || chars.some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) > 126)) return null
  const vals = chars.map((c) => c.charCodeAt(0) - 32)
  let sum = START_B
  vals.forEach((v, i) => { sum += v * (i + 1) })
  const check = sum % 103
  return [START_B, ...vals, check, STOP].map((v) => widthsToModules(C128[v]!)).join('')
}

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111']
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100']
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']

export function ean13Valid(v: string): boolean {
  if (!/^\d{13}$/.test(v)) return false
  const d = v.split('').map(Number)
  const sum = d.slice(0, 12).reduce((a, n, i) => a + n * (i % 2 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === d[12]
}
export function ean13(value: string): string | null {
  if (!ean13Valid(value)) return null
  const d = value.split('').map(Number)
  const parity = PARITY[d[0]!]!
  let out = '101'
  for (let i = 1; i <= 6; i++) out += (parity[i - 1] === 'L' ? L : G)[d[i]!]
  out += '01010'
  for (let i = 7; i <= 12; i++) out += R[d[i]!]
  return out + '101'
}

export interface BarcodeSvgOptions { height?: number; moduleWidth?: number; fontSize?: number; showText?: boolean; margin?: number }
/** Encode `value` (EAN-13 when valid, else CODE128-B) and return SVG markup + chosen symbology. */
export function barcodeSvg(value: string, opts: BarcodeSvgOptions = {}): { svg: string; format: 'EAN13' | 'CODE128' | null; width: number; height: number } {
  const { height = 40, moduleWidth = 1.6, fontSize = 11, showText = true, margin = 6 } = opts
  const ean = ean13(value)
  const mods = ean ?? code128(value)
  if (!mods) return { svg: '', format: null, width: 0, height: 0 }
  const w = mods.length * moduleWidth + margin * 2
  const textH = showText ? fontSize + 4 : 0
  const h = height + textH + margin * 2
  let rects = ''
  let x = margin
  for (let i = 0; i < mods.length; ) {
    if (mods[i] === '1') { let j = i; while (mods[j] === '1') j++; rects += `<rect x="${x.toFixed(2)}" y="${margin}" width="${((j - i) * moduleWidth).toFixed(2)}" height="${height}"/>`; x += (j - i) * moduleWidth; i = j }
    else { let j = i; while (mods[j] === '0') j++; x += (j - i) * moduleWidth; i = j }
  }
  const text = showText ? `<text x="${(w / 2).toFixed(2)}" y="${(margin + height + fontSize).toFixed(2)}" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-size="${fontSize}" letter-spacing="1">${value.replace(/[<&>]/g, '')}</text>` : ''
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(2)} ${h.toFixed(2)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${rects}</g>${text}</svg>`, format: ean ? 'EAN13' : 'CODE128', width: w, height: h }
}
