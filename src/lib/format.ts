const nf0 = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 })
const nf2 = new Intl.NumberFormat('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function fmtPKR(n: number | null | undefined, opts: { symbol?: boolean; decimals?: boolean } = {}): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—'
  const useDec = opts.decimals ?? Math.abs(n % 1) > 0.004
  return (opts.symbol === false ? '' : 'Rs ') + (useDec ? nf2 : nf0).format(n)
}
export const fmtNum = (n: number | null | undefined, d = 0) => (n === null || n === undefined || Number.isNaN(n) ? '—' : new Intl.NumberFormat('en-PK', { maximumFractionDigits: d }).format(n))
export const fmtPct = (n: number | null | undefined, d = 1) => (n === null || n === undefined || !Number.isFinite(n) ? '—' : `${n.toFixed(d)}%`)
export function fmtCompact(n: number): string {
  const a = Math.abs(n)
  if (a >= 10_000_000) return `${(n / 10_000_000).toFixed(2)} Cr`
  if (a >= 100_000) return `${(n / 100_000).toFixed(1)} L`
  if (a >= 1000) return `${(n / 1000).toFixed(1)}k`
  return nf0.format(n)
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export function fmtDate(ts: number | undefined | null): string { if (!ts) return '—'; const d = new Date(ts); return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` }
export function fmtTime(ts: number | undefined | null): string { if (!ts) return '—'; const d = new Date(ts); let h = d.getHours(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${String(d.getMinutes()).padStart(2, '0')} ${ap}` }
export const fmtDateTime = (ts: number | undefined | null) => (ts ? `${fmtDate(ts)} · ${fmtTime(ts)}` : '—')
export function fmtRelative(ts: number): string {
  const m = Math.round((Date.now() - ts) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.round(h / 24)
  return d < 30 ? `${d}d ago` : fmtDate(ts)
}
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
export const marginPct = (price: number, cost: number) => (price > 0 ? ((price - cost) / price) * 100 : 0)
export const cx = (...xs: Array<string | false | null | undefined | 0>) => xs.filter(Boolean).join(' ')
export function waNumber(phone: string): string { const d = phone.replace(/\D/g, ''); return d.startsWith('0') ? '92' + d.slice(1) : d }
export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
let counter = 0
export function uid(prefix = 'id'): string { counter = (counter + 1) % 1296; return `${prefix}-${Date.now().toString(36)}${counter.toString(36).padStart(2, '0')}` }
