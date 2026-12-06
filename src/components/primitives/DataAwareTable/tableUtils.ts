import type { AggKind, FilterKind } from './types'

/** Pure helpers shared by the table, its filter editors and the unit tests. */
export function aggregate(values: unknown[], kind: AggKind): number {
  const nums = values.filter((v) => v !== null && v !== undefined && v !== '').map((v) => (typeof v === 'number' ? v : Number(v))).filter((n) => Number.isFinite(n))
  switch (kind) {
    case 'sum': return nums.reduce((a, b) => a + b, 0)
    case 'avg': return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0
    case 'min': return nums.length ? Math.min(...nums) : 0
    case 'max': return nums.length ? Math.max(...nums) : 0
    case 'count': return values.filter((v) => v !== null && v !== undefined && v !== '').length
    case 'uniqueCount': return new Set(values.map((v) => (typeof v === 'object' && v !== null ? JSON.stringify(v) : v))).size
  }
}
export const AGG_LABEL: Record<AggKind, string> = { sum: 'Σ', avg: 'avg', min: 'min', max: 'max', count: 'n', uniqueCount: 'distinct' }

/** Detect the best filter editor from sample values: boolean · number · date (ms timestamps / ISO) · select (≤ 40 distinct) · text. */
export function detectKind(samples: unknown[], distinctCap = 40): FilterKind {
  const vals = samples.filter((v) => v !== null && v !== undefined && v !== '')
  if (!vals.length) return 'text'
  if (vals.every((v) => typeof v === 'boolean')) return 'boolean'
  if (vals.every((v) => typeof v === 'number')) { const big = vals.every((v) => (v as number) > 946684800000 && (v as number) < 4102444800000); return big ? 'date' : 'number' }
  if (vals.every((v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v as string))) return 'date'
  const distinct = new Set(vals.map((v) => (typeof v === 'object' ? JSON.stringify(v) : String(v))))
  return distinct.size <= distinctCap ? 'select' : 'text'
}

export type FilterValue = { kind: 'text'; q: string } | { kind: 'select'; values: string[] } | { kind: 'number'; min?: number; max?: number } | { kind: 'date'; from?: number; to?: number } | { kind: 'boolean'; value: boolean | null }
export const isFilterEmpty = (f: FilterValue | undefined | null): boolean => {
  if (!f) return true
  switch (f.kind) {
    case 'text': return !f.q.trim()
    case 'select': return f.values.length === 0
    case 'number': return f.min === undefined && f.max === undefined
    case 'date': return f.from === undefined && f.to === undefined
    case 'boolean': return f.value === null || f.value === undefined
  }
}
export function matchFilter(cell: unknown, f: FilterValue): boolean {
  if (isFilterEmpty(f)) return true
  switch (f.kind) {
    case 'text': { const toks = f.q.toLowerCase().split(/\s+/).filter(Boolean); const h = (typeof cell === 'object' && cell !== null ? JSON.stringify(cell) : String(cell ?? '')).toLowerCase(); return toks.every((t) => h.includes(t)) }
    case 'select': { const s = typeof cell === 'object' && cell !== null ? JSON.stringify(cell) : String(cell ?? ''); return f.values.includes(s) }
    case 'number': { const n = typeof cell === 'number' ? cell : Number(cell); if (!Number.isFinite(n)) return false; return (f.min === undefined || n >= f.min) && (f.max === undefined || n <= f.max) }
    case 'date': { const n = typeof cell === 'number' ? cell : Date.parse(String(cell)); if (!Number.isFinite(n)) return false; return (f.from === undefined || n >= f.from) && (f.to === undefined || n <= f.to + 86399999) }
    case 'boolean': return f.value === null ? true : !!cell === f.value
  }
}
export function describeFilter(f: FilterValue, fmt: { date?: (n: number) => string; num?: (n: number) => string } = {}): string {
  const d = fmt.date ?? ((n: number) => new Date(n).toLocaleDateString()); const num = fmt.num ?? ((n: number) => String(n))
  switch (f.kind) {
    case 'text': return `contains “${f.q}”`
    case 'select': return f.values.length <= 2 ? f.values.join(', ') : `${f.values.slice(0, 2).join(', ')} +${f.values.length - 2}`
    case 'number': return f.min !== undefined && f.max !== undefined ? `${num(f.min)} – ${num(f.max)}` : f.min !== undefined ? `≥ ${num(f.min)}` : `≤ ${num(f.max!)}`
    case 'date': return f.from !== undefined && f.to !== undefined ? `${d(f.from)} – ${d(f.to)}` : f.from !== undefined ? `from ${d(f.from)}` : `until ${d(f.to!)}`
    case 'boolean': return f.value ? 'yes' : 'no'
  }
}
/** Measure the widest rendered cell of a column (header included) for auto-fit. */
let canvas: CanvasRenderingContext2D | null = null
export function measureColumn(container: HTMLElement | null, colId: string, min = 60, max = 640): number | null {
  if (!container) return null
  const cells = Array.from(container.querySelectorAll<HTMLElement>(`[data-col="${CSS.escape(colId)}"]`))
  if (!cells.length) return null
  canvas ??= document.createElement('canvas').getContext('2d')
  let w = 0
  for (const cell of cells) {
    const text = (cell.textContent ?? '').trim(); if (!text) continue
    const cs = getComputedStyle(cell); const font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
    let tw = 0
    if (canvas) { canvas.font = font; tw = canvas.measureText(text).width } else tw = text.length * 7
    const extras = cell.querySelectorAll('svg, .chip, input, button').length * 18
    w = Math.max(w, tw + extras)
  }
  if (!w) return null
  return Math.min(max, Math.max(min, Math.ceil(w) + 28))
}
