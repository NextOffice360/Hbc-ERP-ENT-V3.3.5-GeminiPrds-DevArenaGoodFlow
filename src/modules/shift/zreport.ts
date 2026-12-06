import type { Policies } from '@/services/policies'
import type { CashMovement } from '@/services/schemas'
import type { ShiftSummary } from '@/services/core/shifts'
import { fmtDateTime, fmtPKR } from '@/lib/format'

const w = 42
const row = (k: string, v: string) => k.padEnd(w - v.length) + v
export function zReportText(s: ShiftSummary, cash: CashMovement[], p: Policies, kind: 'X' | 'Z' = 'Z'): string {
  const L: string[] = []
  L.push(p.company.name.padStart(Math.floor((w + p.company.name.length) / 2)))
  L.push(`${kind} REPORT · ${s.shift.id} · ${s.shift.branchId}`)
  L.push(`Opened ${fmtDateTime(s.shift.openedAt)} by ${s.shift.openedBy.split(' (')[0]}`)
  if (s.shift.closedAt) L.push(`Closed ${fmtDateTime(s.shift.closedAt)} by ${(s.shift.closedBy ?? '').split(' (')[0]}`)
  L.push('-'.repeat(w))
  L.push(row('Bills', String(s.salesCount))); L.push(row('Voids', String(s.voids))); L.push(row('Gross sales', fmtPKR(s.grossSales))); L.push(row('Discounts', fmtPKR(s.discounts))); L.push(row('Returns', fmtPKR(s.returnsTotal)))
  L.push('-'.repeat(w)); L.push('By method')
  for (const [m, v] of Object.entries(s.byMethod)) L.push(row(`  ${m}`, fmtPKR(v)))
  L.push('-'.repeat(w)); L.push('Cash drawer')
  L.push(row('  Opening float', fmtPKR(s.shift.openingFloat))); L.push(row('  + Cash sales', fmtPKR(s.byMethod.cash ?? 0))); L.push(row('  + Recoveries / COD / float', fmtPKR(s.recoveries + s.codHandovers + s.floatAdds))); L.push(row('  - Payouts', fmtPKR(s.expenses))); L.push(row('  - Drops', fmtPKR(s.drops)))
  L.push(row('  = Expected', fmtPKR(s.expectedCash)))
  if (s.shift.countedCash !== undefined) { L.push(row('  Counted', fmtPKR(s.shift.countedCash))); L.push(row('  Variance', fmtPKR(s.shift.variance ?? 0))) }
  if (cash.length) { L.push('-'.repeat(w)); L.push('Cash movements'); for (const c of cash) L.push(row(`  ${c.type} ${c.category || c.note}`.slice(0, 28), fmtPKR(c.amount))) }
  L.push('-'.repeat(w)); L.push(`Printed ${fmtDateTime(Date.now())}`)
  return L.join('\n')
}
