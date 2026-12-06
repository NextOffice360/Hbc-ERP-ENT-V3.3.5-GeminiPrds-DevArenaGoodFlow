import { db } from '../db'
import { emit } from '../events'
import type { Commission, CreditNote, Customer, HeldBill, KhataEntry, LoyaltyTxn, Payment, Product, Sale, SaleLine } from '../schemas'
import { WALLET_METHODS } from '../schemas'
import { computeSaleTax } from '../engines/tax'
import { applyPromotions } from '../engines/promotions'
import { DomainError, applyMovement, assertCan, assertGate, audit, enqueue, nextNo, notify, touch, uid, type OpCtx } from './ops'
import { computeAging } from '../engines/khata'
import { needsApproval, requestApproval } from './approvals'

export interface CartLine { sku: string; qty: number; price: number; priceTier?: SaleLine['priceTier']; discount?: number; serial?: string }
export interface SaleInput { lines: CartLine[]; customerId: string; payments: Payment[]; type?: 'sale' | 'quotation'; channel?: Sale['channel']; billDiscount?: number; promoCode?: string; redeemPoints?: number; giftCode?: string; referral?: string; note?: string; managerPinOk?: boolean; demo?: boolean; tendered?: number; salesperson?: string; discountReason?: string }

export interface Priced { lines: SaleLine[]; subtotal: number; /** Manual discounts only (line + bill); promotions are reported in `promoDiscount`. */ discount: number; promoDiscount: number; loyaltyRedeemed: number; giftApplied: number; taxable: number; salesTax: number; furtherTax: number; /** Difference introduced by the rounding policy (signed). */ rounding: number; total: number; appliedPromotions: Sale['appliedPromotions']; needsCnic: boolean; loyaltyEarned: number }

/** Price a cart under current policies: promotions → tax → loyalty/gift → total. Pure given its inputs; used live by POS and by completeSale. */
export async function priceCart(ctx: OpCtx, input: Pick<SaleInput, 'lines' | 'customerId' | 'billDiscount' | 'promoCode' | 'redeemPoints' | 'giftCode' | 'channel'>, products?: Map<string, Product>, customer?: Customer | null): Promise<Priced> {
  const map = products ?? new Map((await db.products.bulkGet(input.lines.map((l) => l.sku))).filter((p): p is Product => !!p).map((p) => [p.sku, p]))
  const cust = customer === undefined ? (await db.customers.get(input.customerId)) ?? null : customer
  const promos = ctx.policies.features.promotions ? await db.promotions.filter((p) => p.active).toArray() : []
  const baseLines = input.lines.map((l) => ({ sku: l.sku, qty: l.qty, price: l.price, discount: l.discount ?? 0 }))
  const promo = applyPromotions(baseLines, map, promos, { customerType: cust?.type ?? 'retail', channel: input.channel ?? 'POS', now: Date.now(), code: input.promoCode })
  const lines: SaleLine[] = input.lines.map((l) => { const p = map.get(l.sku); return { sku: l.sku, name: p?.name ?? l.sku, qty: l.qty, price: l.price, cost: p?.avgCost ?? p?.cost ?? 0, priceTier: l.priceTier ?? 'retail', discount: (l.discount ?? 0) + (promo.lineDiscounts[l.sku] ?? 0), taxPct: 0, taxAmount: 0, hsCode: p?.hsCode, serial: l.serial } })
  const subtotal = lines.reduce((a, l) => a + l.qty * l.price, 0)
  const lineDisc = input.lines.reduce((a, l) => a + Math.max(0, l.discount ?? 0), 0)
  const billDiscount = Math.max(0, input.billDiscount ?? 0)
  const tax = computeSaleTax(lines, map, ctx.policies.taxProfile, { registered: !!cust?.registered }, billDiscount + promo.basketDiscount)
  for (const lt of tax.lines) { const l = lines.find((x) => x.sku === lt.sku); if (l) { l.taxPct = lt.taxPct; l.taxAmount = lt.taxAmount } }
  let total = tax.total
  const loy = ctx.policies.loyalty
  const redeemable = loy.enabled && cust ? Math.min(input.redeemPoints ?? 0, cust.loyaltyPoints) : 0
  const loyaltyRedeemed = Math.min(total, Math.floor(redeemable * loy.rsPerPoint))
  total -= loyaltyRedeemed
  let giftApplied = 0
  if (input.giftCode && loy.giftCardsEnabled) { const g = await db.giftCards.get(input.giftCode.toUpperCase()); if (g && g.status === 'active' && (!g.expiresAt || g.expiresAt > Date.now())) { giftApplied = Math.min(total, g.balance); total -= giftApplied } }
  const roundTo = ctx.policies.pricing.roundTo || 1
  const unrounded = Math.max(0, total)
  total = Math.max(0, Math.round(unrounded / roundTo) * roundTo)
  const rounding = Math.round((total - unrounded) * 100) / 100
  const loyaltyEarned = loy.enabled && cust && cust.id !== 'CUS-0000' ? Math.floor(total * loy.pointsPerRs) : 0
  const promoTotal = promo.basketDiscount + Object.values(promo.lineDiscounts).reduce((a, b) => a + b, 0)
  return { lines, subtotal, discount: lineDisc + billDiscount, promoDiscount: promoTotal, loyaltyRedeemed, giftApplied, taxable: tax.taxable, salesTax: tax.salesTax, furtherTax: tax.furtherTax, rounding, total, appliedPromotions: promo.applied.map((a) => ({ ...a, amount: Math.min(a.amount, promoTotal) })), needsCnic: tax.needsCnic, loyaltyEarned }
}

/** Complete a counter / wholesale / field sale (or save a quotation). One transaction: sale + stock + khata + loyalty + gift + shift totals + audit + outbox. */
export async function completeSale(ctx: OpCtx, input: SaleInput): Promise<Sale> {
  const type = input.type ?? 'sale'
  assertCan(ctx, type === 'quotation' ? 'pos.quote' : 'pos.sell')
  if (!input.lines.length) throw new DomainError('Cart is empty')
  const shift = type === 'sale' ? await assertGate(ctx, 'pos.sell') : null
  const products = new Map((await db.products.bulkGet(input.lines.map((l) => l.sku))).filter((p): p is Product => !!p).map((p) => [p.sku, p]))
  for (const l of input.lines) { if (!products.has(l.sku)) throw new DomainError(`Unknown SKU ${l.sku}`); if (l.qty <= 0) throw new DomainError('Quantity must be positive'); if (l.price < 0) throw new DomainError('Price cannot be negative') }
  const customer = (await db.customers.get(input.customerId)) ?? null
  const priced = await priceCart(ctx, input, products, customer)
  const pol = ctx.policies
  // discount policy → PIN / approval
  const discPct = priced.subtotal > 0 ? ((priced.discount) / priced.subtotal) * 100 : 0
  if (type === 'sale' && discPct > pol.pricing.maxDiscountWithoutPin && !input.managerPinOk && !['owner', 'manager'].includes(ctx.role)) throw new DomainError(`Discount ${discPct.toFixed(1)} % exceeds ${pol.pricing.maxDiscountWithoutPin} % — Manager PIN required`, 'pin_required')
  // payments
  const payments = type === 'sale' ? input.payments.filter((p) => p.amount > 0) : []
  const paid = payments.reduce((a, p) => a + p.amount, 0)
  if (type === 'sale' && Math.round(paid) < Math.round(priced.total)) throw new DomainError(`Payments Rs ${paid} are short of total Rs ${priced.total}`, 'short_paid')
  const khataAmt = payments.filter((p) => p.method === 'khata').reduce((a, p) => a + p.amount, 0)
  if (khataAmt > 0) {
    if (!customer || customer.id === 'CUS-0000') { if (!pol.pos.allowKhataForWalkIn) throw new DomainError('Khata (credit) needs a named customer', 'khata_customer') }
    else if (customer.creditLimit > 0 && customer.khataBalance + khataAmt > customer.creditLimit && !input.managerPinOk && !['owner', 'manager'].includes(ctx.role)) {
      // policy: block (needs PIN) · approval (sale proceeds, Owner approval raised below) · allow
      if (pol.khata.overLimitMode === 'block' || (pol.khata.overLimitMode !== 'allow' && !pol.khata.overLimitNeedsApproval)) throw new DomainError(`Khata would exceed limit Rs ${customer.creditLimit} (balance Rs ${customer.khataBalance}) — Manager PIN required`, 'khata_limit')
    }
  if (type === 'sale' && pol.pos.discountReasonRequired && discPct >= pol.pos.discountReasonAbovePct && discPct > 0 && !input.discountReason?.trim()) throw new DomainError(`A reason is required for discounts of ${pol.pos.discountReasonAbovePct} % or more`, 'discount_reason')
  }
  for (const p of payments) {
    if (pol.pos.requireTxnIdForWallets && WALLET_METHODS.includes(p.method) && !(p.txnId ?? p.ref)) throw new DomainError(`${p.method} needs a transaction ID`, 'txn_id')
    if (pol.pos.duplicateTxnGuard && p.txnId) { const dup = await db.sales.filter((s) => s.status !== 'void' && s.payments.some((x) => x.txnId === p.txnId)).first(); if (dup) throw new DomainError(`Transaction ID ${p.txnId} was already used on ${dup.no}`, 'dup_txn') }
    if (p.method === 'giftcard' && !input.giftCode) throw new DomainError('Gift card code missing')
  }
  const branch = await db.branches.get(ctx.branchId)
  const numbering = await nextNo(type === 'quotation' ? 'QT' : branch?.invoicePrefix || 'INV', branch?.short || ctx.branchId.toUpperCase(), ctx.online)
  const sale: Sale = {
    id: uid(type === 'quotation' ? 'qt' : 'inv'), no: numbering.no, tmpNo: numbering.tmpNo, ts: Date.now(), branchId: ctx.branchId, shiftId: shift?.id ?? '', tillId: shift?.tillId, customerId: input.customerId, customerName: customer?.company ?? customer?.name ?? 'Walk-in Customer',
    type, channel: input.channel ?? 'POS', lines: priced.lines, subtotal: priced.subtotal, discount: priced.discount, promoDiscount: priced.promoDiscount, loyaltyRedeemed: priced.loyaltyRedeemed, giftApplied: priced.giftApplied, taxable: priced.taxable, salesTax: priced.salesTax, furtherTax: priced.furtherTax, total: priced.total,
    payments, user: ctx.user, offline: !ctx.online, syncState: ctx.online ? 'local' : 'queued', status: type === 'quotation' ? 'draft' : 'completed', referral: input.referral, note: input.note, appliedPromotions: priced.appliedPromotions, loyaltyEarned: priced.loyaltyEarned, demo: !!input.demo, reprints: 0,
    rounding: priced.rounding, tendered: input.tendered, change: input.tendered !== undefined ? Math.max(0, Math.round((input.tendered - payments.filter((p) => p.method !== 'cash').reduce((a, p) => a + p.amount, 0) - priced.total) * 100) / 100) : 0, salesperson: input.salesperson, discountReason: input.discountReason,
    fiscal: pol.taxProfile.fiscalization !== 'off' && type === 'sale' ? { status: ctx.online ? 'queued' : 'offline', mode: pol.taxProfile.fiscalization } : undefined,
  }
  await db.transaction('rw', [db.sales, db.products, db.movements, db.customers, db.khata, db.loyaltyTxns, db.giftCards, db.commissions, db.shifts, db.fiscalQueue, db.audit, db.meta, db.outbox, db.notifications, db.approvals], async () => {
    await db.sales.add(sale)
    if (type === 'sale') {
      for (const l of sale.lines) await applyMovement(ctx, { sku: l.sku, branchId: ctx.branchId, type: 'sale', qty: -l.qty, ref: sale.no, reason: 'Counter sale', cost: l.cost })
      if (customer && customer.id !== 'CUS-0000') {
        const lastSold = { ...customer.lastSold }; for (const l of sale.lines) lastSold[l.sku] = l.price
        const patch: Partial<Customer> = { lastSold, updatedAt: Date.now() }
        if (khataAmt > 0) { const ke: KhataEntry = { id: uid('kh'), customerId: customer.id, ts: Date.now(), type: 'invoice', amount: khataAmt, ref: sale.no, user: ctx.user, branchId: ctx.branchId }; await db.khata.add(ke); patch.khataBalance = customer.khataBalance + khataAmt; const a = { ...customer.aging }; a.b0 += khataAmt; patch.aging = a }
        if (priced.loyaltyRedeemed > 0 || priced.loyaltyEarned > 0) { const used = Math.round(priced.loyaltyRedeemed / pol.loyalty.rsPerPoint); patch.loyaltyPoints = customer.loyaltyPoints - used + priced.loyaltyEarned; if (used) await db.loyaltyTxns.add({ id: uid('lt'), customerId: customer.id, ts: Date.now(), points: -used, reason: 'Redeemed at counter', saleId: sale.id } as LoyaltyTxn); if (priced.loyaltyEarned) await db.loyaltyTxns.add({ id: uid('lt'), customerId: customer.id, ts: Date.now(), points: priced.loyaltyEarned, reason: 'Earned on purchase', saleId: sale.id } as LoyaltyTxn) }
        await db.customers.update(customer.id, patch)
        if (patch.khataBalance !== undefined && customer.creditLimit > 0 && patch.khataBalance >= customer.creditLimit * (pol.khata.limitAlertPct / 100)) await notify({ type: 'khata', severity: patch.khataBalance > customer.creditLimit ? 'danger' : 'warning', title: `${sale.customerName} khata at Rs ${patch.khataBalance}`, detail: `Limit Rs ${customer.creditLimit}`, deepLink: { route: 'customers', params: { id: customer.id }, drawer: { kind: 'customer360', props: { id: customer.id } } }, forRoles: ['owner', 'manager', 'accountant'] })
        if (khataAmt > 0 && customer.creditLimit > 0 && customer.khataBalance + khataAmt > customer.creditLimit && pol.khata.overLimitMode !== 'allow') await requestApproval(ctx, { type: 'khata_limit', title: `${sale.customerName} over credit limit by Rs ${customer.khataBalance + khataAmt - customer.creditLimit}`, amount: khataAmt, record: { entity: 'customer', id: customer.id }, payload: { saleNo: sale.no } })
      }
      if (priced.giftApplied > 0 && input.giftCode) { const g = await db.giftCards.get(input.giftCode.toUpperCase()); if (g) await db.giftCards.update(g.code, { balance: g.balance - priced.giftApplied, status: g.balance - priced.giftApplied <= 0 ? 'used' : 'active' }) }
      if (input.referral && pol.loyalty.referralEnabled) { const mech = await db.customers.where('referralCode').equals(input.referral.toUpperCase()).first(); if (mech) { const amt = Math.round((sale.total * (mech.commissionPct ?? pol.loyalty.referralCommissionPct)) / 100); const c: Commission = { id: uid('cms'), referralCode: mech.referralCode!, mechanicId: mech.id, saleId: sale.id, amount: amt, status: 'held', holdUntil: Date.now() + pol.loyalty.referralHoldDays * 86400000, ts: Date.now() }; await db.commissions.add(c); await db.customers.update(mech.id, { pendingCommission: (mech.pendingCommission ?? 0) + amt }) } }
      if (shift) { const tb = { ...shift.totalsByMethod }; for (const p of payments) tb[p.method] = (tb[p.method] ?? 0) + p.amount; await db.shifts.update(shift.id, { totalsByMethod: tb, salesCount: shift.salesCount + 1 }) }
      if (sale.fiscal) await db.fiscalQueue.add({ id: uid('fbr'), saleId: sale.id, saleNo: sale.no, status: sale.fiscal.status === 'offline' ? 'offline' : 'queued', mode: sale.fiscal.mode as 'sandbox' | 'live', attempts: 0, ts: Date.now(), amount: sale.total })
      if (discPct > pol.pricing.maxDiscountWithoutPin && needsApproval(ctx, 'discount_override', priced.discount)) await requestApproval(ctx, { type: 'discount_override', title: `Discount ${discPct.toFixed(1)} % on ${sale.no} (${sale.customerName})`, amount: priced.discount, record: { entity: 'sale', id: sale.id } })
    }
    await audit(ctx, type === 'quotation' ? 'Quotation saved' : 'Sale completed', 'sale', sale.id, `${sale.no} · Rs ${sale.total} · ${payments.map((p) => p.method).join('+') || 'quotation'}`)
    await enqueue(type === 'quotation' ? 'quotation.create' : 'sale.create', sale, 'sale', sale.id)
  })
  touch('sales', [sale.id]); touch('products'); touch('customers')
  if (type === 'sale') emit({ type: 'notification', id: sale.id, title: `${sale.no} · Rs ${sale.total}`, severity: 'success' })
  return sale
}

export async function voidSale(ctx: OpCtx, saleId: string, reason: string): Promise<Sale> {
  assertCan(ctx, 'pos.void')
  const s = await db.sales.get(saleId)
  if (!s) throw new DomainError('Sale not found')
  if (s.status !== 'completed') throw new DomainError(`Cannot void a ${s.status} sale`)
  if (!reason.trim()) throw new DomainError('A reason is required to void')
  await db.transaction('rw', [db.sales, db.products, db.movements, db.customers, db.khata, db.shifts, db.audit, db.meta, db.outbox, db.notifications, db.loyaltyTxns, db.giftCards, db.commissions, db.fiscalQueue], async () => {
    for (const l of s.lines) await applyMovement(ctx, { sku: l.sku, branchId: s.branchId, type: 'void', qty: l.qty, ref: s.no, reason: `Void: ${reason}` })
    const khataAmt = s.payments.filter((p) => p.method === 'khata').reduce((a, p) => a + p.amount, 0)
    const c = s.customerId !== 'CUS-0000' ? await db.customers.get(s.customerId) : undefined
    if (c) {
      const patch: Partial<Customer> = {}
      if (khataAmt > 0) { await db.khata.add({ id: uid('kh'), customerId: c.id, ts: Date.now(), type: 'adjustment', amount: -khataAmt, ref: s.no, note: 'Void', user: ctx.user }); patch.khataBalance = c.khataBalance - khataAmt }
      const usedPts = Math.round(s.loyaltyRedeemed / (ctx.policies.loyalty.rsPerPoint || 1))
      if (s.loyaltyEarned || usedPts) { patch.loyaltyPoints = Math.max(0, c.loyaltyPoints - s.loyaltyEarned + usedPts); if (s.loyaltyEarned) await db.loyaltyTxns.add({ id: uid('lt'), customerId: c.id, ts: Date.now(), points: -s.loyaltyEarned, reason: `Void ${s.no}`, saleId: s.id } as LoyaltyTxn); if (usedPts) await db.loyaltyTxns.add({ id: uid('lt'), customerId: c.id, ts: Date.now(), points: usedPts, reason: `Void ${s.no} · points restored`, saleId: s.id } as LoyaltyTxn) }
      const advAmt = s.payments.filter((p) => p.method === 'advance').reduce((a, p) => a + p.amount, 0)
      if (advAmt > 0) patch.advanceBalance = c.advanceBalance + advAmt
      if (Object.keys(patch).length) await db.customers.update(c.id, patch)
    }
    if (s.giftApplied > 0) { const g = await db.giftCards.filter((x) => x.status !== 'void' && s.payments.some((p) => p.method === 'giftcard')).first(); if (g) await db.giftCards.update(g.code, { balance: g.balance + s.giftApplied, status: 'active' }) }
    const cms = await db.commissions.where('status').equals('held').filter((x) => x.saleId === s.id).toArray()
    for (const cm of cms) { await db.commissions.update(cm.id, { status: 'clawed_back' }); const mech = await db.customers.get(cm.mechanicId); if (mech) await db.customers.update(mech.id, { pendingCommission: Math.max(0, (mech.pendingCommission ?? 0) - cm.amount) }) }
    const fq = await db.fiscalQueue.filter((f) => f.saleId === s.id && (f.status === 'queued' || f.status === 'offline')).first(); if (fq) await db.fiscalQueue.update(fq.id, { status: 'failed', lastError: 'Sale voided before submission' })
    const shift = s.shiftId ? await db.shifts.get(s.shiftId) : undefined
    if (shift && shift.status === 'open') { const tb = { ...shift.totalsByMethod }; for (const p of s.payments) tb[p.method] = (tb[p.method] ?? 0) - p.amount; await db.shifts.update(shift.id, { totalsByMethod: tb, salesCount: Math.max(0, shift.salesCount - 1) }) }
    await db.sales.update(saleId, { status: 'void', note: `${s.note ? s.note + ' · ' : ''}VOID: ${reason}` })
    await audit(ctx, 'Sale voided', 'sale', saleId, `${s.no} · ${reason}`)
    await enqueue('sale.void', { id: saleId, reason }, 'sale', saleId)
  })
  touch('sales', [saleId]); touch('products')
  return (await db.sales.get(saleId))!
}

export interface ReturnInput { saleId?: string; customerId?: string; lines: { sku: string; qty: number; price: number; resaleable: boolean; reason?: string }[]; method: CreditNote['method']; reason: string; managerPinOk?: boolean }
/** Return & Inspection → credit note; resaleable stock goes back, damaged goes to a 'DAMAGED' pseudo-bin via movement reason. */
export async function processReturn(ctx: OpCtx, input: ReturnInput): Promise<CreditNote> {
  assertCan(ctx, 'pos.return')
  await assertGate(ctx, 'pos.return')
  if (!input.lines.length) throw new DomainError('Select at least one item to return')
  const orig = input.saleId ? await db.sales.get(input.saleId) : null
  if (input.saleId && !orig) throw new DomainError('Original sale not found')
  if (orig && ctx.policies.pos.returnWindowDays > 0 && Date.now() - orig.ts > ctx.policies.pos.returnWindowDays * 86400000 && !input.managerPinOk && !['owner', 'manager'].includes(ctx.role)) throw new DomainError(`Return window of ${ctx.policies.pos.returnWindowDays} days has passed — Manager PIN required`, 'pin_required')
  if (orig) {
    const prior = await db.creditNotes.filter((cn) => cn.saleId === orig.id).toArray()
    for (const l of input.lines) { const ol = orig.lines.find((x) => x.sku === l.sku); if (!ol) throw new DomainError(`${l.sku} was not on ${orig.no}`); const already = prior.reduce((a, cn) => a + cn.lines.filter((x) => x.sku === l.sku).reduce((x, y) => x + y.qty, 0), 0); if (l.qty > ol.qty - already) throw new DomainError(`Only ${ol.qty - already} × ${ol.name} can still be returned from ${orig.no}${already ? ` (${already} already returned)` : ''}`) }
  }
  const customerId = input.customerId ?? orig?.customerId ?? 'CUS-0000'
  const customer = await db.customers.get(customerId)
  const gross = input.lines.reduce((a, l) => a + l.qty * l.price, 0)
  const fee = Math.round((gross * ctx.policies.pos.restockingFeePct) / 100)
  const amount = gross - fee
  if (needsApproval(ctx, 'return', amount) && !input.managerPinOk && !['owner', 'manager'].includes(ctx.role)) throw new DomainError(`Refund Rs ${amount} needs manager approval`, 'approval_required')
  const branch = await db.branches.get(ctx.branchId)
  const { no } = await nextNo('CN', branch?.short ?? 'MAIN', ctx.online)
  const cn: CreditNote = { id: uid('cn'), no, ts: Date.now(), customerId, customerName: customer?.company ?? customer?.name ?? 'Walk-in Customer', saleId: orig?.id, branchId: ctx.branchId, amount, method: input.method, reason: input.reason, lines: input.lines.map((l) => ({ sku: l.sku, name: orig?.lines.find((x) => x.sku === l.sku)?.name ?? l.sku, qty: l.qty, price: l.price, resaleable: l.resaleable })), user: ctx.user, restockingFee: fee }
  const names = new Map((await db.products.bulkGet(input.lines.map((l) => l.sku))).filter((p): p is Product => !!p).map((p) => [p.sku, p.name]))
  cn.lines = cn.lines.map((l) => ({ ...l, name: names.get(l.sku) ?? l.name }))
  await db.transaction('rw', [db.creditNotes, db.sales, db.products, db.movements, db.customers, db.khata, db.shifts, db.audit, db.meta, db.outbox, db.notifications, db.giftCards, db.loyaltyTxns], async () => {
    await db.creditNotes.add(cn)
    for (const l of input.lines) await applyMovement(ctx, { sku: l.sku, branchId: ctx.branchId, type: 'return', qty: l.resaleable ? l.qty : 0, ref: cn.no, reason: l.resaleable ? 'Return · resaleable' : `Return · damaged (${l.reason ?? 'inspection'})` })
    const shift = await db.shifts.where('branchId').equals(ctx.branchId).filter((s) => s.status === 'open').first()
    const ret: Sale = { id: uid('ret'), no: cn.no, ts: Date.now(), branchId: ctx.branchId, shiftId: shift?.id ?? '', customerId, customerName: cn.customerName, type: 'return', channel: 'POS', lines: cn.lines.map((l) => ({ sku: l.sku, name: l.name, qty: l.qty, price: l.price, cost: 0, priceTier: 'retail', discount: 0, taxPct: 0, taxAmount: 0 })), subtotal: gross, discount: 0, promoDiscount: 0, loyaltyRedeemed: 0, giftApplied: 0, taxable: 0, salesTax: 0, furtherTax: 0, total: amount, payments: input.method === 'cash' ? [{ method: 'cash', amount }] : input.method === 'khata' ? [{ method: 'khata', amount }] : [], user: ctx.user, offline: !ctx.online, syncState: ctx.online ? 'local' : 'queued', status: 'completed', linkedSaleId: orig?.id, creditNoteId: cn.id, appliedPromotions: [], loyaltyEarned: 0, demo: false, reprints: 0, rounding: 0, change: 0 }
    await db.sales.add(ret)
    if (orig) await db.sales.update(orig.id, { status: 'returned', creditNoteId: cn.id })
    if (input.method === 'khata' && customer) { await db.khata.add({ id: uid('kh'), customerId, ts: Date.now(), type: 'credit_note', amount: -amount, ref: cn.no, user: ctx.user }); const entries = await db.khata.where('customerId').equals(customerId).toArray(); await db.customers.update(customerId, { khataBalance: customer.khataBalance - amount, aging: computeAging(entries) }) }
    if (customer && orig && orig.loyaltyEarned > 0 && orig.total > 0) { const claw = Math.min(orig.loyaltyEarned, Math.round(orig.loyaltyEarned * (gross / orig.total))); if (claw > 0) { await db.customers.update(customerId, { loyaltyPoints: Math.max(0, (await db.customers.get(customerId))!.loyaltyPoints - claw) }); await db.loyaltyTxns.add({ id: uid('lt'), customerId, ts: Date.now(), points: -claw, reason: `Return ${cn.no}`, saleId: orig.id } as LoyaltyTxn) } }
    if (input.method === 'wallet' && customer) await db.customers.update(customerId, { advanceBalance: customer.advanceBalance + amount })
    if (input.method === 'giftcard') await db.giftCards.add({ code: `GC-${cn.no}`, initial: amount, balance: amount, status: 'active', issuedTo: customerId, issuedAt: Date.now(), issuedBy: ctx.user })
    if (shift && input.method === 'cash') { const tb = { ...shift.totalsByMethod }; tb.cash = (tb.cash ?? 0) - amount; await db.shifts.update(shift.id, { totalsByMethod: tb }) }
    await audit(ctx, 'Return & Inspection', 'creditNote', cn.id, `${cn.no} · Rs ${amount} via ${input.method} · ${input.reason}`)
    await enqueue('return.create', cn, 'creditNote', cn.id)
  })
  touch('sales'); touch('creditNotes', [cn.id]); touch('products'); touch('customers')
  return cn
}

export async function holdBill(ctx: OpCtx, lines: SaleLine[], customerId: string, note = '', extra: { billDiscount?: number; promoCode?: string; mode?: 'sale' | 'quotation'; referral?: string; salesperson?: string } = {}): Promise<HeldBill> {
  const hb: HeldBill = { id: uid('hold'), ts: Date.now(), branchId: ctx.branchId, customerId, lines, note, user: ctx.user, billDiscount: extra.billDiscount ?? 0, promoCode: extra.promoCode ?? '', mode: extra.mode ?? 'sale', referral: extra.referral ?? '', salesperson: extra.salesperson }
  await db.heldBills.add(hb); touch('heldBills', [hb.id]); return hb
}
export async function recallBill(id: string): Promise<HeldBill | null> { const hb = await db.heldBills.get(id); if (hb) { await db.heldBills.delete(id); touch('heldBills', [id]) } return hb ?? null }

export async function convertQuotation(ctx: OpCtx, quotationId: string, payments: Payment[]): Promise<Sale> {
  const q = await db.sales.get(quotationId)
  if (!q || q.type !== 'quotation') throw new DomainError('Quotation not found')
  if (Date.now() - q.ts > ctx.policies.pos.quotationValidityDays * 86400000) throw new DomainError(`Quotation expired after ${ctx.policies.pos.quotationValidityDays} days — re-price it`)
  const sale = await completeSale(ctx, { lines: q.lines.map((l) => ({ sku: l.sku, qty: l.qty, price: l.price, priceTier: l.priceTier, discount: l.discount })), customerId: q.customerId, payments, note: `From quotation ${q.no}`, channel: q.channel })
  await db.sales.update(q.id, { status: 'completed', linkedSaleId: sale.id })
  touch('sales', [q.id])
  return sale
}
export async function markReprint(ctx: OpCtx, saleId: string) { const s = await db.sales.get(saleId); if (!s) return; await db.sales.update(saleId, { reprints: s.reprints + 1 }); await audit(ctx, 'Receipt reprinted', 'sale', saleId, `${s.no} · copy ${s.reprints + 1}`); touch('sales', [saleId]) }
