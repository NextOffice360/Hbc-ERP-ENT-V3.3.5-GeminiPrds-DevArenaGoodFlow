import type { Column, Row, Table } from '@tanstack/react-table'
import { downloadText, toCSV, type CsvColumn } from '@/lib/csv'
import { isSystemCol } from './types'

export function columnLabel<T>(c: Column<T, unknown>): string {
  const meta = c.columnDef.meta
  if (meta?.label) return meta.label
  const h = c.columnDef.header
  return typeof h === 'string' ? h : c.id
}

/** Export visible (or selected) rows as UTF-8 BOM CSV with Excel-safe text columns (barcodes, phones, IDs). */
export function exportTableCsv<T>(table: Table<T>, opts: { fileName: string; onlySelected?: boolean; rows?: Row<T>[] }) {
  const cols = table.getVisibleLeafColumns().filter((c) => !isSystemCol(c.id) && !c.columnDef.meta?.csv?.skip)
  const rows = opts.rows ?? (opts.onlySelected ? table.getSelectedRowModel().rows : table.getRowModel().rows)
  const csvCols: CsvColumn<Row<T>>[] = cols.map((c) => ({
    key: c.id, label: columnLabel(c), text: !!c.columnDef.meta?.csv?.text,
    get: (row) => { const m = c.columnDef.meta?.csv; if (m?.value) return m.value(row.original); const v = row.getValue(c.id); return v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : (v as string | number) },
  }))
  downloadText(opts.fileName.endsWith('.csv') ? opts.fileName : `${opts.fileName}.csv`, toCSV(rows, csvCols, { excelSafe: true, bom: true }))
  return rows.length
}
