import type { Policies } from '@/services/policies'
import type { Sale, Customer } from '@/services/schemas'
import { fmtDateTime, fmtPKR } from '@/lib/format'

const pad = (s: string, n: number) => (s.length >= n ? s.slice(0, n) : s + ' '.repeat(n - s.length))
const rpad = (s: string, n: number) => (s.length >= n ? s.slice(0, n) : ' '.repeat(n - s.length) + s)

/** Plain-text receipt (58 / 80 mm) — shared by browser print, ESC/POS bridge (as text lines) and WhatsApp copy. */
export function receiptText(sale: Sale, p: Policies, opts: { lang?: 'en' | 'ur' | 'bi' | 'roman'; customer?: Customer | null; copy?: boolean; width?: number } = {}): string {
  const w = opts.width ?? (p.pos.receiptPaper === '58mm' ? 32 : 42)
  const lang = opts.lang ?? p.pos.printLanguage
  const ur = lang === 'ur' || lang === 'bi'
  const en = lang !== 'ur'
  const line = '-'.repeat(w)
  const center = (s: string) => { const padN = Math.max(0, Math.floor((w - s.length) / 2)); return ' '.repeat(padN) + s }
  const L: string[] = []
  L.push(center(p.company.name)); if (ur) L.push(center(p.company.nameUr))
  if (p.company.tagline && en) L.push(center(p.company.tagline))
  if (p.company.phone) L.push(center(p.company.phone))
  if (p.taxProfile.registrationStatus !== 'unregistered' && p.taxProfile.strn) L.push(center(`STRN ${p.taxProfile.strn}${p.taxProfile.ntn ? ' · NTN ' + p.taxProfile.ntn : ''}`))
  L.push(line)
  L.push(`${sale.type === 'quotation' ? 'QUOTATION' : sale.type === 'return' ? 'CREDIT NOTE' : 'INVOICE'} ${sale.no}${opts.copy ? ' (COPY)' : ''}`)
  if (sale.tmpNo && sale.no !== sale.tmpNo) L.push(`Offline ref ${sale.tmpNo}`)
  L.push(fmtDateTime(sale.ts)); L.push(`${en ? 'Customer' : 'گاہک'}: ${sale.customerName}`); L.push(`${en ? 'Served by' : 'سیلز مین'}: ${sale.user.split(' (')[0]}`)
  L.push(line)
  L.push(pad(en ? 'Item' : 'آئٹم', w - 20) + rpad('Qty', 5) + rpad(en ? 'Amount' : 'رقم', 15))
  for (const l of sale.lines) { L.push(pad(l.name, w)); L.push(pad(`  ${fmtPKR(l.price, { symbol: false })}${l.discount ? ` -${fmtPKR(l.discount, { symbol: false })}` : ''}`, w - 20) + rpad(String(l.qty), 5) + rpad(fmtPKR(l.qty * l.price - l.discount, { symbol: false }), 15)) }
  L.push(line)
  const row = (k: string, v: number) => L.push(pad(k, w - 15) + rpad(fmtPKR(v, { symbol: false }), 15))
  row(en ? 'Subtotal' : 'ذیلی کل', sale.subtotal)
  if (sale.discount) row(en ? 'Discount' : 'رعایت', -sale.discount)
  if (sale.promoDiscount) row('Promotion', -sale.promoDiscount)
  if (sale.salesTax) { row(`Sales tax${sale.lines[0]?.taxPct ? ' ' + sale.lines[0].taxPct + '%' : ''}`, sale.salesTax) }
  if (sale.furtherTax) row('Further tax', sale.furtherTax)
  if (sale.loyaltyRedeemed) row('Loyalty', -sale.loyaltyRedeemed)
  if (sale.giftApplied) row('Gift card', -sale.giftApplied)
  if (sale.rounding) row(en ? 'Rounding' : 'راؤنڈنگ', sale.rounding)
  L.push(pad(en ? 'TOTAL' : 'کل رقم', w - 15) + rpad(fmtPKR(sale.total, { symbol: false }), 15))
  for (const pay of sale.payments) row(`  ${pay.method}${pay.txnId ? ' ' + pay.txnId : ''}`, pay.amount)
  const paid = sale.payments.reduce((a, x) => a + x.amount, 0)
  if (sale.tendered !== undefined && sale.tendered > 0) row(en ? 'Cash tendered' : 'نقد وصول', sale.tendered)
  const change = sale.change || (paid > sale.total ? paid - sale.total : 0)
  if (change > 0) row(en ? 'Change' : 'بقایا', change)
  if (sale.discountReason) L.push(`${en ? 'Discount reason' : 'رعایت کی وجہ'}: ${sale.discountReason}`)
  if (sale.salesperson) L.push(`${en ? 'Salesperson' : 'سیلز پرسن'}: ${sale.salesperson}`)
  if (sale.note) L.push(`${en ? 'Note' : 'نوٹ'}: ${sale.note}`)
  if (sale.loyaltyEarned) L.push(`${en ? 'Points earned' : 'پوائنٹس'}: ${sale.loyaltyEarned}`)
  if (sale.fiscal?.fbrNo) { L.push(line); L.push(`FBR Invoice # ${sale.fiscal.fbrNo}`); L.push('Verify at FBR Tax Asaan') }
  L.push(line)
  if (en) L.push(p.company.footer); if (ur) L.push(p.company.footerUr)
  if (p.pos.warrantyQr) L.push(`Warranty/verify: ${window.location.origin}/#/share/${sale.no}`)
  return L.join('\n')
}
export function receiptHtml(sale: Sale, p: Policies, opts: Parameters<typeof receiptText>[2] = {}): string {
  const txt = receiptText(sale, p, opts)
  const w = p.pos.receiptPaper === '58mm' ? '58mm' : p.pos.receiptPaper === '80mm' ? '80mm' : '190mm'
  return `<html><head><title>${sale.no}</title><style>@page{margin:4mm}body{margin:0;font:12px ui-monospace,Menlo,monospace;width:${w}}pre{white-space:pre-wrap;margin:0}.ur{font-family:'Noto Nastaliq Urdu',serif}</style></head><body><pre>${txt.replace(/</g, '&lt;')}</pre></body></html>`
}
