import type { KhataEntry } from '../schemas'

export interface Aging { b0: number; b31: number; b61: number; b90: number; total: number }
/** FIFO allocation of credits against debits by age; returns outstanding buckets. Debits are positive (invoice, bounce), credits negative (payment, credit note). */
export function computeAging(entries: KhataEntry[], now = Date.now()): Aging {
  const debits = entries.filter((e) => e.amount > 0).sort((a, b) => a.ts - b.ts).map((e) => ({ ts: e.ts, left: e.amount }))
  let credit = entries.filter((e) => e.amount < 0).reduce((a, e) => a - e.amount, 0)
  for (const d of debits) { if (credit <= 0) break; const take = Math.min(d.left, credit); d.left -= take; credit -= take }
  const ag: Aging = { b0: 0, b31: 0, b61: 0, b90: 0, total: 0 }
  for (const d of debits) {
    if (d.left <= 0) continue
    const days = (now - d.ts) / 86400000
    if (days <= 30) ag.b0 += d.left; else if (days <= 60) ag.b31 += d.left; else if (days <= 90) ag.b61 += d.left; else ag.b90 += d.left
    ag.total += d.left
  }
  return { b0: Math.round(ag.b0), b31: Math.round(ag.b31), b61: Math.round(ag.b61), b90: Math.round(ag.b90), total: Math.round(Math.max(0, ag.total - credit)) }
}
export const khataBalance = (entries: KhataEntry[]) => Math.round(entries.reduce((a, e) => a + e.amount, 0))
