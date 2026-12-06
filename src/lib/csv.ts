/** CSV helpers · UTF-8 BOM so Excel opens Urdu correctly; `text` columns are protected from scientific notation. */
export interface CsvColumn<T> { key: string; label: string; get: (row: T) => string | number | null | undefined; text?: boolean }

export function toCSV<T>(rows: T[], cols: CsvColumn<T>[], opts: { excelSafe?: boolean; bom?: boolean } = {}): string {
  const excelSafe = opts.excelSafe ?? true
  const esc = (v: string | number | null | undefined, text?: boolean) => {
    if (v === null || v === undefined) return ''
    const s = String(v)
    if (excelSafe && text && /^\d{8,}$/.test(s)) return `"=""${s}"""`
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const head = cols.map((c) => esc(c.label)).join(',')
  const body = rows.map((r) => cols.map((c) => esc(c.get(r), c.text)).join(',')).join('\r\n')
  return (opts.bom === false ? '' : '﻿') + head + '\r\n' + body
}

export function downloadText(filename: string, text: string, mime = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function parseCSV(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const src = text.replace(/^﻿/, '')
  const out: string[][] = []; let row: string[] = []; let cell = ''; let inQ = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (inQ) { if (ch === '"') { if (src[i + 1] === '"') { cell += '"'; i++ } else inQ = false } else cell += ch }
    else if (ch === '"') inQ = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && src[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = '' }
    else cell += ch
  }
  if (cell.length || row.length) { row.push(cell); out.push(row) }
  const headers = (out.shift() ?? []).map((h) => h.trim())
  return { headers, rows: out.filter((r) => r.some((c) => c.trim() !== '')).map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()]))) }
}
