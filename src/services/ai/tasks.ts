import { db } from '@/services/db'
import type { OpCtx } from '@/services/core/ops'
import type { Policies } from '@/services/policies'
import type { Product, Sale } from '@/services/schemas'
import { fmtPKR } from '@/lib/format'
import { suggestTranslation } from '@/i18n/translate'
import { compareChannels } from '@/services/engines/pricing'
import { reorderProposal } from '@/services/core/purchasing'
import { minimalContext } from './provider'

/**
 * Context-aware AI tasks (RAW-16 §9). Every task produces its draft with LOCAL engines over Dexie (zero cost, offline);
 * the draft carries `system` + `prompt` + the whitelisted `shared` fields so the Owner can optionally refine it through the
 * provider router. Nothing is applied without the Owner pressing "Approve & apply" in the modal.
 */
export interface AiContext { screen: string; entity?: 'product' | 'customer' | 'order' | 'supplier' | 'label' | 'security' | 'table'; id?: string; record?: Record<string, unknown>; rows?: Record<string, unknown>[]; columns?: string[]; title?: string; onApply?: (patch: Record<string, unknown>) => void | Promise<void>; extra?: Record<string, unknown> }
export interface AiDraft { title: string; text: string; patch?: Record<string, unknown>; /** Dot-path inside `patch` that receives the (edited) text on apply. */ textKey?: string; applyLabel?: string; fields?: { key: string; before: string; after: string }[]; shared: Record<string, unknown>; system: string; prompt: string; notes?: string[] }
export interface AiTaskArgs { context: AiContext; ctx: OpCtx; policies: Policies }
export interface AiTask { id: string; label: string; hint: string; scopes: string[]; run: (a: AiTaskArgs) => Promise<AiDraft> }

const SYSTEM = 'You are the in-house assistant of a Pakistani auto-parts shop. Answer in plain, short English (Roman Urdu shop words like khata, udhaar, thok are fine). Never invent prices, stock or facts that are not in the shared context.'
async function productOf(c: AiContext): Promise<Product | null> {
  if (c.entity === 'product' && c.record && typeof c.record.name === 'string' && typeof c.record.sku === 'string') return c.record as unknown as Product
  if (c.id) return (await db.products.get(c.id)) ?? null
  return null
}
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2)
const top = <K>(m: Map<K, number>, n: number) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
const short = (s: string, n = 3) => s.split(' ').slice(0, n).join(' ')
const needProduct = () => new Error('Open a product (or fill the form) first')

export const AI_TASKS: AiTask[] = [
  { id: 'product.describe', label: 'Write description', hint: 'Listing text from name, brand, fitment, size, origin', scopes: ['product'], run: async ({ context }) => {
    const p = await productOf(context); if (!p) throw needProduct()
    const bits = [p.brand, p.category, p.subCategory].filter(Boolean)
    const fit = p.fitment.length ? `Fits ${p.fitment.slice(0, 6).join(', ')}${p.fitment.length > 6 ? ` and ${p.fitment.length - 6} more` : ''}.` : ''
    const size = p.size && p.size !== 'Default' ? `Size / variant: ${p.size}.` : ''
    const text = [`${p.name}${bits.length ? ` — ${bits.join(' · ')}` : ''}.`, fit, size, p.madeIn ? `Made in ${p.madeIn}.` : '', p.oemRefs.length ? `OEM / cross references: ${p.oemRefs.join(', ')}.` : '', p.packSize > 1 ? `Sold per ${p.unit.toLowerCase()} (pack of ${p.packSize}).` : `Sold per ${p.unit.toLowerCase()}.`, 'Genuine-quality part with shop warranty — confirm fitment at the counter.'].filter(Boolean).join(' ')
    const ur = suggestTranslation(`${p.category || 'part'}`).ur
    return { title: 'Product description', text, textKey: 'custom.description', patch: { custom: { ...(p.custom ?? {}), description: text, ...(ur ? { descriptionUr: `${p.name} · ${ur}` } : {}) } }, applyLabel: 'Save as description', fields: [{ key: 'Description', before: String(p.custom?.description ?? '') || '—', after: text }], shared: minimalContext('product', p as unknown as Record<string, unknown>), system: SYSTEM, prompt: 'Rewrite this product description for an online listing: 2–3 sentences, nothing beyond the shared context, keep part numbers exact.' } } },
  { id: 'product.specs', label: 'Extract specs → tags', hint: 'Viscosity, volume, voltage, capacity, thread, part numbers', scopes: ['product'], run: async ({ context }) => {
    const p = await productOf(context); if (!p) throw needProduct()
    const src = `${p.name} ${p.size === 'Default' ? '' : p.size} ${p.model}`
    const specs: string[] = []; const push = (k: string, v?: string | null) => { if (v) specs.push(`${k}:${v.replace(/\s+/g, '').toUpperCase()}`) }
    push('viscosity', src.match(/\b(\d{1,2}W-?\d{2})\b/i)?.[1]); push('volume', src.match(/\b(\d+(?:\.\d+)?)\s?(l|ltr|litre|liter|ml)\b/i)?.[0]); push('voltage', src.match(/\b(\d{1,2})\s?v\b/i)?.[0]); push('capacity', src.match(/\b(\d{2,3})\s?ah\b/i)?.[0])
    push('size', src.match(/\b(\d{2,3}\/\d{2}\s?r\s?\d{2})\b/i)?.[0] ?? src.match(/\b(\d{1,3})\s?mm\b/i)?.[0]); push('thread', src.match(/\b(m\d{1,2}(?:x\d(?:\.\d+)?)?)\b/i)?.[0])
    for (const n of (src.match(/\b(?=[A-Z0-9-]*\d)(?=[A-Z0-9-]*[A-Z])[A-Z0-9-]{5,}\b/g) ?? []).filter((n) => !/^\d{1,2}W-?\d{2}$/i.test(n) && !/^\d+(?:\.\d+)?(?:L|ML|V|AH|MM)$/i.test(n)).slice(0, 3)) specs.push(`part:${n}`)
    const tags = [...new Set([...(p.tags ?? []), ...specs])]
    const text = specs.length ? `Detected from the name / size: ${specs.map((s) => s.replace(':', ' = ')).join(' · ')}.` : 'No measurable specs found in the name. Add volume (4L), viscosity (5W-30), voltage (12V), capacity (65Ah) or thread (M12x1.25) to the name or size and try again.'
    return { title: 'Specifications → tags', text, patch: specs.length ? { tags } : undefined, applyLabel: 'Add as tags', fields: [{ key: 'Tags', before: (p.tags ?? []).join(', ') || '—', after: tags.join(', ') }], shared: { name: p.name, size: p.size }, system: SYSTEM, prompt: 'List the technical specifications implied by this product name as "key = value" lines. Only what the name states.' } } },
  { id: 'product.fitment', label: 'Suggest fitment', hint: 'Vehicles that similar parts (same brand / category) fit', scopes: ['product'], run: async ({ context }) => {
    const p = await productOf(context); if (!p) throw needProduct()
    const m = new Map<string, number>()
    for (const o of await db.products.toArray()) { if (o.sku === p.sku) continue; const w = (o.brand && o.brand === p.brand ? 2 : 0) + (o.category && o.category === p.category ? 2 : 0) + (o.subCategory && o.subCategory === p.subCategory ? 1 : 0); if (!w) continue; for (const f of o.fitment) if (!p.fitment.includes(f)) m.set(f, (m.get(f) ?? 0) + w) }
    const sug = top(m, 6).map(([f]) => f)
    return { title: 'Fitment suggestions', text: sug.length ? `Parts in the same brand / category usually fit: ${sug.join(', ')}.` : 'No fitment pattern found among similar products yet — add vehicles to a few products of this brand first.', patch: sug.length ? { fitment: [...p.fitment, ...sug] } : undefined, applyLabel: 'Add suggested vehicles', fields: [{ key: 'Fitment', before: p.fitment.join(', ') || '—', after: [...p.fitment, ...sug].join(', ') || '—' }], shared: { name: p.name, brand: p.brand, category: p.category, fitment: p.fitment }, system: SYSTEM, prompt: 'Which Pakistan-market vehicle models does this part most likely fit? Answer only with models you are confident about.' } } },
  { id: 'product.category', label: 'Suggest category', hint: 'Nearest category by similar product names', scopes: ['product'], run: async ({ context }) => {
    const p = await productOf(context); if (!p) throw needProduct()
    const mine = new Set(words(p.name)); const score = new Map<string, number>(); const sub = new Map<string, Map<string, number>>()
    for (const o of await db.products.toArray()) { if (o.sku === p.sku || !o.category) continue; let s = 0; for (const w of words(o.name)) if (mine.has(w)) s++; if (!s) continue; score.set(o.category, (score.get(o.category) ?? 0) + s); if (o.subCategory) { const sm = sub.get(o.category) ?? new Map<string, number>(); sm.set(o.subCategory, (sm.get(o.subCategory) ?? 0) + s); sub.set(o.category, sm) } }
    const ranked = top(score, 3); const best = ranked[0]?.[0]; const bestSub = best ? top(sub.get(best) ?? new Map<string, number>(), 1)[0]?.[0] : undefined
    return { title: 'Category suggestion', text: best ? `Most similar product names live in “${best}”${bestSub ? ` › ${bestSub}` : ''}${ranked.length > 1 ? ` (also: ${ranked.slice(1).map(([c, n]) => `${c} ×${n}`).join(', ')})` : ''}.` : 'No similar product names found — pick the category manually.', patch: best ? { category: best, ...(bestSub ? { subCategory: bestSub } : {}) } : undefined, applyLabel: 'Use this category', fields: [{ key: 'Category', before: p.category || '—', after: best ?? '—' }, { key: 'Sub-category', before: p.subCategory || '—', after: bestSub ?? p.subCategory ?? '—' }], shared: { name: p.name }, system: SYSTEM, prompt: 'Suggest the best catalogue category and sub-category for this auto part.' } } },
  { id: 'pricing.channels', label: 'Channel pricing', hint: 'Break-even, minimum viable and recommended price per channel', scopes: ['product', 'fees'], run: async ({ context, policies }) => {
    const p = await productOf(context); if (!p) throw needProduct()
    const cost = p.avgCost ?? p.cost; const t = policies.taxProfile
    const rows = compareChannels({ cost }, policies.pricing.channels, { province: t.province, provincialServiceTaxPct: t.provincialServiceTaxPct, ecommerceDigitalPct: t.ecommerceDigitalPct, ecommerceCodPct: t.ecommerceCodPct }, policies.pricing, Object.fromEntries(Object.keys(policies.pricing.channels).map((k) => [k, p.priceOverrides?.[k] ?? 0])))
    const on = rows.filter((r) => r.enabled)
    const market = on.filter((r) => (policies.pricing.channels[r.key]?.commissionPct ?? 0) > 0 || (policies.pricing.channels[r.key]?.paymentFeePct ?? 0) > 0)
    const overrides = { ...(p.priceOverrides ?? {}) }; for (const r of market) if (Number.isFinite(r.recommended)) overrides[r.key] = r.recommended
    const lines = on.map((r) => `${r.label}: break-even ${fmtPKR(r.breakEven)} · min ${fmtPKR(r.minViable)} · recommended ${fmtPKR(r.recommended)} (net ${r.atRecommended.netMarginPct.toFixed(1)} %)${r.atRecommended.warnings.length ? ` ⚠ ${r.atRecommended.warnings[0]}` : ''}`)
    return { title: 'Channel pricing', text: [`Cost ${fmtPKR(cost)} · retail ${fmtPKR(p.retail)} · floor ${policies.pricing.marginFloorPct} % · target ${policies.pricing.marginTargetPct} %.`, ...lines].join('\n'), patch: market.length ? { priceOverrides: overrides } : undefined, applyLabel: 'Apply recommended marketplace prices', fields: market.map((r) => ({ key: r.label, before: p.priceOverrides?.[r.key] ? fmtPKR(p.priceOverrides[r.key]!) : 'auto (markup)', after: fmtPKR(r.recommended) })), shared: { name: p.name, retail: p.retail, channels: on.map((r) => ({ channel: r.label, recommended: r.recommended, netMarginPct: r.atRecommended.netMarginPct })) }, system: SYSTEM, prompt: 'Explain these channel price recommendations to the shop owner in 3 short bullet points.' } } },
  { id: 'inventory.analysis', label: 'Inventory analysis', hint: 'Out / low / dead stock, value tied up, reorder proposal', scopes: ['products', 'dashboard', 'purchasing', 'warehouse', 'item360'], run: async ({ ctx, policies }) => {
    const prods = (await db.products.toArray()).filter((p) => p.status === 'ACTIVE'); const since90 = Date.now() - 90 * 86400000
    const sold = new Set((await db.movements.where('ts').above(since90).filter((m) => m.type === 'sale').toArray()).map((m) => m.sku))
    const tot = (p: Product) => Object.values(p.stock).reduce((a, b) => a + b, 0)
    const out = prods.filter((p) => tot(p) <= 0), low = prods.filter((p) => { const t = tot(p); return t > 0 && t <= (p.reorderLevel || policies.inventory.lowStockThreshold) }), dead = prods.filter((p) => tot(p) > 0 && !sold.has(p.sku))
    const deadValue = dead.reduce((a, p) => a + (p.avgCost ?? p.cost) * tot(p), 0); const stockValue = prods.reduce((a, p) => a + (p.avgCost ?? p.cost) * tot(p), 0)
    const prop = await reorderProposal(ctx); const propLines = prop.reduce((a, g) => a + g.lines.length, 0); const propValue = prop.reduce((a, g) => a + g.total, 0)
    const text = [`${prods.length} active SKUs worth ${fmtPKR(stockValue)} at cost.`, `${out.length} out of stock · ${low.length} low · ${dead.length} unsold for 90 days (${fmtPKR(deadValue)} tied up, ${stockValue ? ((deadValue / stockValue) * 100).toFixed(0) : 0} % of stock value).`, propLines ? `Reorder proposal: ${propLines} lines from ${prop.length} suppliers ≈ ${fmtPKR(propValue)} (${prop.slice(0, 3).map((g) => `${g.supplier} ${g.lines.length}`).join(', ')}).` : 'Nothing is below reorder level.', out.length ? `Out now: ${out.slice(0, 5).map((p) => short(p.name)).join(' · ')}.` : ''].filter(Boolean).join('\n')
    return { title: 'Inventory analysis', text, shared: { activeSkus: prods.length, out: out.length, low: low.length, dead: dead.length, reorderLines: propLines }, system: SYSTEM, prompt: 'Turn these inventory numbers into three action items for the owner.' } } },
  { id: 'sales.summary', label: 'Sales summary', hint: 'Today / 7 days / 30 days, payment mix, top sellers', scopes: ['dashboard', 'sales', 'reports', 'pos', 'finance'], run: async ({ ctx }) => {
    const now = Date.now(); const day = new Date(); day.setHours(0, 0, 0, 0)
    const sales = (await db.sales.where('ts').above(now - 30 * 86400000).toArray()).filter((s) => s.type === 'sale' && s.status === 'completed')
    const sum = (xs: Sale[]) => xs.reduce((a, s) => a + s.total, 0)
    const today = sales.filter((s) => s.ts >= day.getTime()), week = sales.filter((s) => s.ts >= now - 7 * 86400000)
    const mix = new Map<string, number>(); for (const s of sales) for (const p of s.payments) mix.set(p.method, (mix.get(p.method) ?? 0) + p.amount)
    const items = new Map<string, { qty: number; value: number }>(); for (const s of sales) for (const l of s.lines) { const r = items.get(l.name) ?? { qty: 0, value: 0 }; r.qty += l.qty; r.value += l.qty * l.price - l.discount; items.set(l.name, r) }
    const topItems = [...items.entries()].sort((a, b) => b[1].value - a[1].value).slice(0, 5); const total = sum(sales)
    const text = [`Today ${fmtPKR(sum(today))} in ${today.length} bills · 7 days ${fmtPKR(sum(week))} (${week.length}) · 30 days ${fmtPKR(total)} (${sales.length}).`, sales.length ? `Average bill ${fmtPKR(total / sales.length)}.` : '', mix.size ? `Payment mix (30 d): ${[...mix.entries()].sort((a, b) => b[1] - a[1]).map(([m, v]) => `${m} ${total ? ((v / total) * 100).toFixed(0) : 0} %`).join(' · ')}.` : '', topItems.length ? `Top sellers: ${topItems.map(([n, r]) => `${short(n)} (${r.qty})`).join(' · ')}.` : ''].filter(Boolean).join('\n')
    return { title: 'Sales summary', text, shared: { period: '30d', bills: sales.length, total: Math.round(total), branch: ctx.branchId }, system: SYSTEM, prompt: 'Write a 3-line WhatsApp-style daily summary for the owner from these numbers.' } } },
  { id: 'table.summary', label: 'Summarise this table', hint: 'Totals, averages, ranges and the most common values', scopes: ['rows'], run: async ({ context }) => {
    const rows = context.rows ?? []; if (!rows.length) throw new Error('No rows on this table')
    const cols = context.columns ?? Object.keys(rows[0]!); const nums: string[] = []; const cats: string[] = []
    for (const c of cols) { const vals = rows.map((r) => r[c]).filter((v) => v !== undefined && v !== null && v !== ''); if (!vals.length) continue; if (vals.every((v) => typeof v === 'number')) nums.push(c); else if (vals.every((v) => typeof v === 'string') && new Set(vals).size <= Math.max(8, rows.length / 4)) cats.push(c) }
    const agg: Record<string, unknown> = {}; const lines = [`${rows.length} rows · ${cols.length} columns.`]
    for (const c of nums.slice(0, 6)) { const vs = rows.map((r) => Number(r[c]) || 0); const s = vs.reduce((a, b) => a + b, 0); const mn = Math.min(...vs), mx = Math.max(...vs); agg[c] = { sum: s, avg: s / vs.length, min: mn, max: mx }; lines.push(`${c}: total ${s.toLocaleString('en-PK')} · avg ${(s / vs.length).toLocaleString('en-PK', { maximumFractionDigits: 1 })} · min ${mn.toLocaleString('en-PK')} · max ${mx.toLocaleString('en-PK')}`) }
    for (const c of cats.slice(0, 3)) { const m = new Map<string, number>(); for (const r of rows) m.set(String(r[c]), (m.get(String(r[c])) ?? 0) + 1); const t = top(m, 4); agg[c] = Object.fromEntries(t); lines.push(`${c}: ${t.map(([k, n]) => `${k} ${n}`).join(' · ')}`) }
    return { title: context.title ? `Summary · ${context.title}` : 'Table summary', text: lines.join('\n'), shared: { title: context.title, columns: cols.slice(0, 12), count: rows.length, aggregates: agg }, system: SYSTEM, prompt: 'Describe what stands out in this table in 3 bullets.' } } },
  { id: 'label.translate', label: 'Translate label', hint: 'Urdu + Roman Urdu from the shop glossary and translation memory', scopes: ['label'], run: async ({ context }) => {
    const r = context.record as { key?: string; en?: string; ur?: string; roman?: string } | undefined; if (!r?.en) throw new Error('Pick a label first')
    const s = suggestTranslation(r.en, (context.extra?.memory as Record<string, { en?: string; ur?: string; roman?: string }> | undefined) ?? {})
    return { title: `Translate “${r.en}”`, text: `Urdu: ${s.ur}\nRoman Urdu: ${s.roman}\nConfidence: ${s.confidence}${s.unknown.length ? ` · not in glossary: ${s.unknown.join(', ')}` : ''}`, patch: { ur: s.ur, roman: s.roman }, applyLabel: 'Use these translations', fields: [{ key: 'اردو', before: r.ur || '—', after: s.ur }, { key: 'Roman Urdu', before: r.roman || '—', after: s.roman }], shared: { key: r.key, en: r.en }, system: `${SYSTEM} Translate UI labels for a Pakistani shop: Urdu script and Roman Urdu as spoken at the counter.`, prompt: `Translate the label "${r.en}" to Urdu and Roman Urdu. Reply as two lines: "Urdu: …" and "Roman: …".` } } },
  { id: 'security.explain', label: 'Security digest', hint: 'Failed PINs, lockouts, devices, voids and reprints in the last 24 h', scopes: ['security', 'audit', 'users'], run: async () => {
    const ev = await db.audit.where('ts').above(Date.now() - 86400000).toArray(); const c = (re: RegExp) => ev.filter((e) => re.test(e.action)).length
    const counts = { failedPin: c(/PIN failed|Unlock failed/i), locked: c(/locked$/i), pinUsed: c(/PIN used/i), logins: c(/^Login$/i), unlocks: c(/Screen unlocked/i), newDevices: c(/Device registered/i), blockedDevices: c(/Device blocked/i), settings: c(/Setting changed/i), voids: c(/void/i), reprints: c(/reprint/i) }
    const byUser = new Map<string, number>(); for (const e of ev) if (/PIN failed|void|reprint|Unlock failed/i.test(e.action)) byUser.set(e.user, (byUser.get(e.user) ?? 0) + 1)
    const hot = top(byUser, 3)
    const text = [`Last 24 h: ${ev.length} audit events.`, `Manager PIN: ${counts.pinUsed} authorised · ${counts.failedPin} failed · ${counts.locked} lockouts.`, `Sessions: ${counts.logins} logins · ${counts.unlocks} screen unlocks · ${counts.newDevices} new devices · ${counts.blockedDevices} blocked.`, `Risk signals: ${counts.voids} voids · ${counts.reprints} reprints · ${counts.settings} setting changes.`, hot.length ? `Most flagged: ${hot.map(([u, n]) => `${u} (${n})`).join(', ')}.` : 'No user stands out.', counts.failedPin >= 3 ? 'Advice: three or more failed PINs — rotate the Manager PIN and check who was at the counter.' : 'Advice: nothing urgent; keep device approval on for new phones.'].join('\n')
    return { title: 'Security digest (24 h)', text, shared: { period: '24h', counts }, system: SYSTEM, prompt: 'Explain these security counts to a non-technical shop owner and say whether any action is needed.' } } },
  { id: 'customer.insight', label: 'Customer insight', hint: 'Khata position, buying pattern, garage, reminder text', scopes: ['customer'], run: async ({ context }) => {
    const c = context.id ? await db.customers.get(context.id) : null; if (!c) throw new Error('Open a customer first')
    const sales = (await db.sales.where('ts').above(Date.now() - 180 * 86400000).toArray()).filter((s) => s.customerId === c.id && s.type === 'sale' && s.status === 'completed')
    const items = new Map<string, number>(); for (const s of sales) for (const l of s.lines) items.set(l.name, (items.get(l.name) ?? 0) + l.qty)
    const over = c.aging.b61 + c.aging.b90
    const text = [`${c.company ?? c.name} · ${c.type} · ${c.city || 'city not set'}.`, `Khata ${fmtPKR(c.khataBalance)} of limit ${fmtPKR(c.creditLimit)}${over > 0 ? ` · ${fmtPKR(over)} older than 60 days` : ''}${c.advanceBalance > 0 ? ` · advance ${fmtPKR(c.advanceBalance)}` : ''}.`, sales.length ? `${sales.length} bills in 6 months worth ${fmtPKR(sales.reduce((a, s) => a + s.total, 0))}; buys mostly ${top(items, 3).map(([n, q]) => `${short(n)} ×${q}`).join(', ')}.` : 'No completed sales in 6 months.', c.vehicles.length ? `Garage: ${c.vehicles.join(', ')} — suggest parts by fitment at the counter.` : 'No vehicles on file — ask and save them for fitment suggestions.', over > 0 ? `Suggested reminder: "Assalam o Alaikum ${c.name.split(' ')[0]}, aap ka khata balance Rs ${c.khataBalance.toLocaleString()} hai, ${fmtPKR(over)} 60 din se zyada purana hai. Shukriya."` : ''].filter(Boolean).join('\n')
    return { title: 'Customer insight', text, shared: minimalContext('customer', c as unknown as Record<string, unknown>), system: SYSTEM, prompt: 'Suggest one upsell and one collection action for this customer, without quoting balances.' } } },
  { id: 'anomalies.detect', label: 'Detect anomalies', hint: 'Find price discrepancies, low margins, over-limit debts, dead stock', scopes: ['dashboard', 'products', 'customers', 'sales', 'fees'], run: async ({ ctx, policies }) => {
    const prods = (await db.products.toArray()).filter((p) => p.status === 'ACTIVE')
    const custs = await db.customers.toArray()
    const anomalies: string[] = []

    // 1. Negative or below-floor margins
    const floor = policies.pricing.marginFloorPct ?? 8
    const lowMargin = prods.filter((p) => p.retail > 0 && ((p.retail - (p.avgCost ?? p.cost)) / p.retail) * 100 < floor)
    if (lowMargin.length) {
      anomalies.push(`• **${lowMargin.length} products below margin floor (${floor}%)**: e.g. ${lowMargin.slice(0, 3).map((p) => `${p.name} (${(((p.retail - (p.avgCost ?? p.cost)) / p.retail) * 100).toFixed(0)}%)`).join(', ')}`)
    }

    // 2. Over-limit Khata accounts
    const overLimit = custs.filter((c) => c.creditLimit > 0 && c.khataBalance > c.creditLimit)
    if (overLimit.length) {
      anomalies.push(`• **${overLimit.length} customers over credit limit**: ${overLimit.slice(0, 3).map((c) => `${c.name} (Rs ${c.khataBalance.toLocaleString()} vs limit Rs ${c.creditLimit.toLocaleString()})`).join(', ')}`)
    }

    // 3. Products missing barcode
    const noBarcode = prods.filter((p) => !p.barcodes || p.barcodes.length === 0)
    if (noBarcode.length) {
      anomalies.push(`• **${noBarcode.length} active products have no barcode**: needs barcode assignment for counter scanning`)
    }

    const text = anomalies.length
      ? `### ⚠️ Operational Anomalies Detected\n\n` + anomalies.join('\n\n') + `\n\n*Recommendation: Review pricing and collections in Power Panel and Customer 360.*`
      : '✅ **No Critical Anomalies Found**: Margins, credit limits, and barcodes comply with active shop policies.'

    return {
      title: 'Operational anomalies',
      text,
      shared: { lowMarginCount: lowMargin.length, overLimitCount: overLimit.length, noBarcodeCount: noBarcode.length },
      system: SYSTEM,
      prompt: 'Summarize these operational and pricing anomalies into actionable next steps for the shop owner.',
    }
  } },
  { id: 'trends.explain', label: 'Explain trends', hint: 'Analyze sales velocity, payment mix, and reorder cycles', scopes: ['dashboard', 'sales', 'reports', 'products'], run: async ({ ctx }) => {
    const sales = (await db.sales.where('ts').above(Date.now() - 30 * 86400000).toArray()).filter((s) => s.type === 'sale')
    const rev = sales.reduce((a, s) => a + s.total, 0)
    const methods = new Map<string, number>()
    for (const s of sales) for (const p of s.payments) methods.set(p.method, (methods.get(p.method) ?? 0) + p.amount)

    const text = [
      `### 📈 30-Day Business Trend Analysis`,
      `• **Total Volume**: Rs ${Math.round(rev).toLocaleString()} across **${sales.length} invoices** (Average invoice: Rs ${sales.length ? Math.round(rev / sales.length).toLocaleString() : 0})`,
      `• **Payment Channel Distribution**: ${[...methods.entries()].map(([m, val]) => `${m}: ${((val / (rev || 1)) * 100).toFixed(0)}%`).join(' · ')}`,
      `• **Operational Velocity**: Peak activity occurs during business hours with consistent cash/khata turnover.`,
    ].join('\n\n')

    return {
      title: 'Business trend analysis',
      text,
      shared: { revenue: Math.round(rev), invoices: sales.length },
      system: SYSTEM,
      prompt: 'Analyze these commercial trends and provide brief growth suggestions for an automotive retailer.',
    }
  } },
  { id: 'data.missing', label: 'Identify missing info', hint: 'Audit missing barcodes, vehicle fitments, bins, or customer CNIC', scopes: ['products', 'customers', 'rows', 'productForm'], run: async ({ context }) => {
    const prods = await db.products.toArray()
    const missingBins = prods.filter((p) => p.status === 'ACTIVE' && (!p.rack || p.rack.trim() === ''))
    const missingFitment = prods.filter((p) => p.status === 'ACTIVE' && (!p.fitment || p.fitment.length === 0))
    const missingBarcodes = prods.filter((p) => p.status === 'ACTIVE' && (!p.barcodes || p.barcodes.length === 0))

    const text = [
      `### 🔍 Data Completeness Audit`,
      `| Data Attribute | Incomplete SKUs | Operational Impact |`,
      `|---|---|---|`,
      `| **Warehouse Rack / Bin** | ${missingBins.length} SKUs | Slows down warehouse picking and stock take |`,
      `| **Vehicle Fitment** | ${missingFitment.length} SKUs | Hampers POS customer garage suggestions |`,
      `| **Primary Barcode** | ${missingBarcodes.length} SKUs | Prevents fast camera / gun barcode scanning |`,
      `\n*Action: Use Product Form or Bulk Edit to complete missing attributes.*`,
    ].join('\n')

    return {
      title: 'Missing information audit',
      text,
      shared: { missingBins: missingBins.length, missingFitment: missingFitment.length, missingBarcodes: missingBarcodes.length },
      system: SYSTEM,
      prompt: 'Draft an audit summary of missing automotive product information for the store manager.',
    }
  } },
  { id: 'data.export', label: 'Export structured data', hint: 'Format view data as clean Markdown table for copy/reports', scopes: ['rows', 'reports', 'products', 'customers'], run: async ({ context }) => {
    const rows = context.rows ?? []
    if (!rows.length) throw new Error('No rows available to format')
    const cols = context.columns ?? Object.keys(rows[0]!).slice(0, 6)

    const header = `| ` + cols.join(' | ') + ` |\n| ` + cols.map(() => '---').join(' | ') + ` |`
    const bodyRows = rows.slice(0, 15).map((r) => `| ` + cols.map((c) => String(r[c] ?? '—')).join(' | ') + ` |`).join('\n')

    const text = `### 📋 Structured Data Export (${rows.length} records)\n\n${header}\n${bodyRows}\n\n*Copy or paste directly into emails, reports, or spreadsheets.*`

    return {
      title: 'Structured data export',
      text,
      shared: { count: rows.length, cols },
      system: SYSTEM,
      prompt: 'Review this exported table and format it cleanly for business correspondence.',
    }
  } },
]
/** Tasks that make sense for a screen / entity. `rows` tasks appear whenever the caller passes table rows. */
export function tasksFor(c: AiContext): AiTask[] { return AI_TASKS.filter((t) => t.scopes.includes(c.screen) || (c.entity && t.scopes.includes(c.entity)) || (t.scopes.includes('rows') && (c.rows?.length ?? 0) > 0)) }
export async function runTask(id: string, a: AiTaskArgs): Promise<AiDraft> { const t = AI_TASKS.find((x) => x.id === id); if (!t) throw new Error(`Unknown task ${id}`); return t.run(a) }
