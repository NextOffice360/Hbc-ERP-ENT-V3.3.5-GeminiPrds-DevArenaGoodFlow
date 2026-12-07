import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { sfx } from '@/lib/sound'
import { ArrowLeftRight, Camera, LayoutGrid, MoreVertical, Minus, PauseCircle, Percent, Pin, Plus, Repeat, RotateCcw, Rows3, ScanSearch, Search, ShoppingCart, StickyNote, Tag, Trash2, UserPlus, UserRound, Users, X } from 'lucide-react'
import { cx, fmtPKR, fmtRelative, marginPct } from '@/lib/format'
import { useDebounced, useIsMobile, useKey } from '@/lib/hooks'
import { Num, useT } from '@/i18n'
import { useErp, usePref, useProductFacets, useProductSearch } from '@/services/ErpContext'
import { useHeldBills, useCustomerLive, useProductsLive, useRecentSales, useUsers } from '@/services/live'
import type { Policies } from '@/services/policies'
import { POS_SORTS, salesStats, searchSuggestions, sortProducts, topSkus, type PosSort } from './posHelpers'
import { usePolicies } from '@/services/policiesContext'
import type { Customer, HeldBill, Payment, Product, Sale, SaleLine } from '@/services/schemas'
import { effectiveWholesale } from '@/services/engines/tax'
import type { Priced } from '@/services/core/sales'
import { primaryImage } from '@/lib/productImage'
import { ActionButton, ActionGuardModal, Badge, BulkScannerToggle, DedicatedBulkScanner, Kebab, MasterSelect, NumberInput, PKR, Popover, Select, Textarea, Tooltip, ZoomableImage, openContextMenu, useToast, type MenuItem } from '@/components/primitives'
import { CustomerPicker } from '@/components/shared/pickers'
import { AlternativesPanel, HelpButton, PinPrompt, StatusBadge, useHiddenField } from '@/components/shared'
import { useAutoDraft } from '@/services/drafts'
import { useWorkspace } from '@/shell/WorkspaceContext'
import { PaymentModal } from './PaymentModal'
import { ReturnModal } from './ReturnModal'
import { ProductForm } from '../products/ProductForm'
import { CustomerForm } from '../customers/CustomerForm'
import { MultiCustomerInvoiceModal } from './MultiCustomerInvoiceModal'
import { StandaloneMobileScannerModal } from './StandaloneMobileScannerModal'

export interface CartLineUI { sku: string; name: string; qty: number; price: number; priceTier: SaleLine['priceTier']; discount: number; cost: number; retail: number; wholesale: number; vip: number; stock: number; lastSold?: number; image?: string; unit?: string; packSize?: number; unitMultiplier?: number }
interface CartState { lines: CartLineUI[]; customerId: string; note: string; billDiscount: number; promoCode: string; referral: string; mode: 'sale' | 'quotation'; salesperson?: string; discountReason?: string }
const EMPTY: CartState = { lines: [], customerId: 'CUS-0000', note: '', billDiscount: 0, promoCode: '', referral: '', mode: 'sale' }

/** "10%" → percent of base, "150" → amount. */
export function parseDiscount(input: string, base: number): number { const s = input.trim(); if (!s) return 0; if (s.endsWith('%')) { const pct = Number(s.slice(0, -1)); return Number.isFinite(pct) ? Math.max(0, Math.round((base * pct) / 100)) : 0 } const n = Number(s); return Number.isFinite(n) ? Math.max(0, n) : 0 }
/** Discount field that accepts an amount or a percentage (policy `pricing.lineDiscountMode`). */
function DiscountInput({ value, base, onChange, className, testId, mode = 'both', inputRef }: { value: number; base: number; onChange: (amount: number) => void; className?: string; testId?: string; mode?: 'amount' | 'percent' | 'both'; inputRef?: (el: HTMLInputElement | null) => void }) {
  const [txt, setTxt] = useState(value ? String(value) : '')
  useEffect(() => { setTxt((t) => (parseDiscount(t, base) === value ? t : value ? String(value) : '')) }, [value, base])
  const pct = base > 0 && value > 0 ? (value / base) * 100 : 0
  return <span className="inline-flex items-center gap-1"><input ref={inputRef} value={txt} onChange={(e) => { setTxt(e.target.value); onChange(parseDiscount(e.target.value, base)) }} onFocus={(e) => e.currentTarget.select()} placeholder={mode === 'percent' ? '%' : mode === 'amount' ? 'Rs' : 'Rs or %'} className={cx('input num text-end', className)} data-testid={testId} inputMode="decimal" />{pct > 0 && !txt.endsWith('%') && <span className="text-2xs text-muted num">{pct.toFixed(1)}%</span>}</span>
}

/** Counter POS v2 (UF-02/04/15 + RAW-10 §7): grid/list/tiles, quick keys, qty prefix, price check, discounts with reasons, overrides with PIN, salesperson, note, exchange, alternatives, scanner v2, F-key map. */
export default function POS({ params }: { params: Record<string, string> }) {
  const t = useT()
  const erp = useErp()
  const toast = useToast()
  const { policies, set: setPolicy } = usePolicies()
  const { openDrawer } = useWorkspace()
  const hidden = useHiddenField()
  const mobile = useIsMobile()
  /* ── multi-cart state (RAW-20) ── */
  const [cartTabs, setCartTabs] = useState<{ id: string; name: string; cart: CartState; exchangeCredit?: { code: string; amount: number } | null }[]>([
    { id: 'cart-1', name: 'Cart 1', cart: EMPTY, exchangeCredit: null },
  ])
  const [activeCartId, setActiveCartId] = useState<string>('cart-1')
  const [multiCustOpen, setMultiCustOpen] = useState(false)
  const [scannerOpen, setScannerOpen] = useState(false)
  const activeTab = useMemo(
    () => cartTabs.find((t) => t.id === activeCartId) ?? cartTabs[0] ?? { id: 'cart-1', name: 'Cart 1', cart: EMPTY, exchangeCredit: null },
    [cartTabs, activeCartId]
  )
  const cart = activeTab.cart
  const exchangeCredit = activeTab.exchangeCredit ?? null

  const setCart = useCallback((updater: CartState | ((prev: CartState) => CartState)) => {
    setCartTabs((prev) => prev.map((t) => {
      if (t.id === activeTab.id) {
        const nextCart = typeof updater === 'function' ? updater(t.cart) : updater
        return { ...t, cart: nextCart }
      }
      return t
    }))
  }, [activeTab.id])

  const setExchangeCredit = useCallback((credit: { code: string; amount: number } | null) => {
    setCartTabs((prev) => prev.map((t) => (t.id === activeTab.id ? { ...t, exchangeCredit: credit } : t)))
  }, [activeTab.id])

  const addCartTab = useCallback(() => {
    if (cartTabs.length >= 8) {
      toast({ kind: 'warning', title: 'Maximum 8 simultaneous carts reached' })
      return
    }
    const newId = `cart-${Date.now()}`
    const newName = `Cart ${cartTabs.length + 1}`
    setCartTabs((prev) => [...prev, { id: newId, name: newName, cart: EMPTY, exchangeCredit: null }])
    setActiveCartId(newId)
    sfx.tap()
    toast({ kind: 'info', title: `New independent cart: ${newName}` })
  }, [cartTabs.length, toast])

  const removeCartTab = useCallback((id: string) => {
    if (cartTabs.length <= 1) return
    const target = cartTabs.find((t) => t.id === id)
    if (target && target.cart.lines.length > 0) {
      if (!window.confirm(`Close "${target.name}" with ${target.cart.lines.length} items?`)) return
    }
    setCartTabs((prev) => {
      const next = prev.filter((t) => t.id !== id)
      if (activeCartId === id) {
        setActiveCartId(next[0]?.id ?? 'cart-1')
      }
      return next
    })
    sfx.tap()
  }, [cartTabs, activeCartId])

  const [q, setQ] = useState('')
  const dq = useDebounced(q, 120)
  const [cat, setCat] = useState('')
  const [priced, setPriced] = useState<Priced | null>(null)
  const [payOpen, setPayOpen] = useState(false)
  const [retOpen, setRetOpen] = useState<false | 'return' | 'exchange'>(params.return ? 'return' : false)
  const [pinOpen, setPinOpen] = useState<false | 'discount' | 'khata' | 'price'>(false)
  const [pinOk, setPinOk] = useState(false)
  const [lastSale, setLastSale] = useState<Sale | null>(null)
  const [cartSheet, setCartSheet] = useState(false)
  const [view, setView] = usePref<'grid' | 'list'>('pos:view', policies.pos.layout)
  const [priceCheck, setPriceCheck] = useState(false)
  const [peek, setPeek] = useState<Product | null>(null)
  const [alt, setAlt] = useState<Product | null>(null)
  const [noteOpen, setNoteOpen] = useState(false)
  const [focused, setFocused] = useState<string | null>(null)
  const [newProduct, setNewProduct] = useState<{ code: string; logId?: string } | null>(null)
  const [newCustomer, setNewCustomer] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const qtyRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const discRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const customer = useCustomerLive(cart.customerId)
  const held = useHeldBills(erp.session.branchId)
  const facets = useProductFacets()
  const allProducts = useProductsLive()
  const users = useUsers()
  const results = useProductSearch(dq, 80, true)
  // RAW-16 §6 · Owner-configurable browsing: sort, recent / frequent chips, suggestions, tile info, branch-only, quick-key style
  const recentSales = useRecentSales(300)
  const stats = useMemo(() => salesStats(recentSales), [recentSales])
  const [sort, setSort] = usePref<PosSort>('pos:sort', policies.pos.defaultSort ?? 'name')
  const [recentSkus, setRecentSkus] = usePref<string[]>('pos:recent', [])
  const ti: Partial<Policies['pos']['tileInfo']> = policies.pos.tileInfo ?? {}
  const showStock = policies.pos.stockIndicators !== false
  const { savedDraft, markClean, dismissRestore } = useAutoDraft('pos.cart', cart, { title: 'POS cart', isDirty: (c) => c.lines.length > 0, route: '#/pos' })
  const branchId = erp.session.branchId
  const quickKeys = useMemo(() => (policies.pos.quickKeys[branchId] ?? policies.pos.quickKeys['*'] ?? []).map((sku) => allProducts.find((p) => p.sku === sku)).filter((p): p is Product => !!p), [policies.pos.quickKeys, branchId, allProducts])
  const canPin = ['owner', 'manager'].includes(erp.session.role)

  // live pricing through the domain core — the UI never computes totals itself
  useEffect(() => { let alive = true; if (!cart.lines.length) { setPriced(null); return } erp.commands.sales.priceCart({ lines: cart.lines.map((l) => ({ sku: l.sku, qty: l.qty, price: l.price, priceTier: l.priceTier, discount: l.discount })), customerId: cart.customerId, billDiscount: cart.billDiscount, promoCode: cart.promoCode || undefined }).then((p) => alive && setPriced(p)).catch((e) => { console.error('priceCart failed', e); if (alive) setPriced(null) }); return () => { alive = false } }, [cart, erp.commands, policies])

  const tierPrice = useCallback((p: Product, tier: SaleLine['priceTier'], cust?: Customer | null) => { const ws = effectiveWholesale(p, policies.dataInterpretation.legacyWholesaleMeaning); const vip = p.priceOverrides?.vip ?? Math.round(p.retail * (1 + (policies.pricing.channels.vip?.markupPct ?? -5) / 100)); if (tier === 'wholesale') return ws || p.retail; if (tier === 'vip') return vip; if (tier === 'custom') return cust?.lastSold[p.sku] ?? p.retail; return p.retail }, [policies])
  const defaultTier = useCallback((cust: Customer | null): SaleLine['priceTier'] => (cust?.type === 'wholesale' && policies.pricing.dealersUseWholesaleTier ? 'wholesale' : cust?.type === 'vip' ? 'vip' : 'retail'), [policies])
  const addProduct = useCallback((p: Product, qty = 1) => {
    if (priceCheck) { setPeek(p); return }
    if (p.status !== 'ACTIVE') { toast({ kind: 'warning', title: `${p.name} is ${p.status.toLowerCase()}`, detail: 'Activate it in Products first' }); return }
    if (p.retail <= 0 && policies.dataInterpretation.zeroPriceHandling !== 'sellable_ask_price') { toast({ kind: 'warning', title: 'No price on this item', detail: 'Set a price or allow "ask price" in Power Panel → Data' }); return }
    const here = p.stock[branchId] ?? 0
    if (here <= 0 && !policies.inventory.allowNegativeStock) { const elsewhere = Object.entries(p.stock).filter(([b, v]) => b !== branchId && v > 0).map(([b, v]) => `${v} at ${b}`).join(', '); toast({ kind: 'warning', title: `Out of stock at ${branchId}: ${p.name.split(' ').slice(0, 4).join(' ')}`, detail: elsewhere ? `${elsewhere} — transfer first, or allow negative stock in Power Panel → Policies` : 'Out everywhere — offer an alternative or raise a demand note', action: { label: 'Alternatives', onClick: () => setAlt(p) } }); return }
    setCart((c) => { const i = c.lines.findIndex((l) => l.sku === p.sku); const tier = defaultTier(customer); const stock = p.stock[branchId] ?? 0; if (i >= 0) { const n = [...c.lines]; n[i] = { ...n[i]!, qty: n[i]!.qty + qty }; return { ...c, lines: n } } return { ...c, lines: [...c.lines, { sku: p.sku, name: p.name, qty, price: tierPrice(p, tier, customer), priceTier: tier, discount: 0, cost: p.avgCost ?? p.cost, retail: p.retail, wholesale: effectiveWholesale(p, policies.dataInterpretation.legacyWholesaleMeaning), vip: tierPrice(p, 'vip'), stock, lastSold: customer?.lastSold[p.sku], image: p.images[0], unit: 'pc', packSize: p.packSize || 1, unitMultiplier: 1 }] } })
    setFocused(p.sku)
    setRecentSkus([p.sku, ...recentSkus.filter((s) => s !== p.sku)].slice(0, 12))
    if (mobile) setCartSheet(false)
  }, [customer, defaultTier, tierPrice, branchId, mobile, policies, toast, priceCheck, recentSkus, setRecentSkus])
  const setLine = (sku: string, patch: Partial<CartLineUI>) => setCart((c) => ({ ...c, lines: c.lines.map((l) => (l.sku === sku ? { ...l, ...patch } : l)) }))
  const removeLine = (sku: string) => setCart((c) => ({ ...c, lines: c.lines.filter((l) => l.sku !== sku) }))
  const clear = () => { setCart(EMPTY); setPinOk(false); setExchangeCredit(null); markClean() }
  const isMgr = ['owner', 'manager'].includes(erp.session.role)
  const belowGuard = (l: CartLineUI, price: number) => { if (price < l.cost && !policies.pricing.allowBelowCost && !isMgr) { toast({ kind: 'error', title: 'Below cost', detail: `Cost is ${fmtPKR(l.cost)} — selling below cost is not allowed (Power Panel → Policies)` }); return false } if (!pinOk && policies.pricing.priceOverrideNeedsPin && marginPct(price, l.cost) < policies.pricing.marginFloorPct && !isMgr) { setPinOpen('price'); return false } return true }
  const onCode = async (raw: string) => { const r = await erp.commands.scan.resolve(raw); if (r.product) { addProduct(r.product, r.qty); setQ('') } else { toast({ kind: 'warning', title: 'Unknown code', detail: `${r.code} — logged for demand`, action: { label: 'Create product', onClick: () => setNewProduct({ code: r.code }) } }); if (policies.scan.logUnknown) void erp.commands.scan.logUnknown(r.code, 'pos') } }
  const pinSku = async (sku: string) => { if (!canPin) { toast({ kind: 'warning', title: 'Owner / Manager only', detail: 'Quick keys are a branch setting' }); return } const cur = policies.pos.quickKeys[branchId] ?? []; const limit = policies.pos.quickKeyLimit ?? 24; if (!cur.includes(sku) && cur.length >= limit) { toast({ kind: 'warning', title: `Quick-key limit is ${limit}`, detail: 'Raise it in Power Panel → Counter POS or unpin another item' }); return } const next = cur.includes(sku) ? cur.filter((s) => s !== sku) : [...cur, sku].slice(0, limit); await setPolicy('pos.quickKeys', { ...policies.pos.quickKeys, [branchId]: next }); toast({ kind: 'success', title: cur.includes(sku) ? 'Removed from quick keys' : 'Pinned to quick keys' }) }

  const hold = async () => { if (!cart.lines.length) return; await erp.commands.sales.hold(cart.lines.map((l) => ({ sku: l.sku, name: l.name, qty: l.qty, price: l.price, cost: l.cost, priceTier: l.priceTier, discount: l.discount, taxPct: 0, taxAmount: 0 })), cart.customerId, cart.note, { billDiscount: cart.billDiscount, promoCode: cart.promoCode, mode: cart.mode, referral: cart.referral, salesperson: cart.salesperson }); toast({ kind: 'info', title: 'Bill held', detail: 'Recall it from Held (F7)' }); clear() }
  const recall = async (hb: HeldBill) => { const bill = await erp.commands.sales.recall(hb.id); if (!bill) return; const prods = await Promise.all(bill.lines.map((l) => erp.adapter.products.get(l.sku))); setCart({ ...EMPTY, customerId: bill.customerId, note: bill.note, billDiscount: bill.billDiscount ?? 0, promoCode: bill.promoCode ?? '', mode: bill.mode ?? 'sale', referral: bill.referral ?? '', salesperson: bill.salesperson, lines: bill.lines.map((l, i) => { const p = prods[i]; return { sku: l.sku, name: l.name, qty: l.qty, price: l.price, priceTier: l.priceTier, discount: l.discount, cost: l.cost, retail: p?.retail ?? l.price, wholesale: p ? effectiveWholesale(p, policies.dataInterpretation.legacyWholesaleMeaning) : l.price, vip: p ? tierPrice(p, 'vip') : l.price, stock: p?.stock[branchId] ?? 0, image: p?.images[0] } }) }) }
  const discPct = priced && priced.subtotal > 0 ? (priced.discount / priced.subtotal) * 100 : 0
  const needsPin = cart.mode === 'sale' && discPct > policies.pricing.maxDiscountWithoutPin && !pinOk && !isMgr
  const needsReason = cart.mode === 'sale' && policies.pos.discountReasonRequired && discPct >= policies.pos.discountReasonAbovePct && discPct > 0 && !cart.discountReason
  const startPay = () => { if (needsReason) { toast({ kind: 'warning', title: 'Discount reason required', detail: `Discounts of ${policies.pos.discountReasonAbovePct} % or more need a reason` }); return } if (needsPin) { setPinOpen('discount'); return } setPayOpen(true) }
  const complete = async (payments: Payment[], extra: { redeemPoints?: number; giftCode?: string; tendered?: number }) => {
    const sale = await erp.commands.sales.complete({ lines: cart.lines.map((l) => ({ sku: l.sku, qty: l.qty, price: l.price, priceTier: l.priceTier, discount: l.discount })), customerId: cart.customerId, payments, type: cart.mode, billDiscount: cart.billDiscount, promoCode: cart.promoCode || undefined, referral: cart.referral || undefined, note: cart.note || undefined, managerPinOk: pinOk, salesperson: cart.salesperson, discountReason: cart.discountReason, ...extra })
    setLastSale(sale); setPayOpen(false); clear(); sfx.sale()
    toast({ kind: 'success', title: `${sale.type === 'quotation' ? 'Quotation' : 'Sale'} ${sale.no}`, detail: sale.tmpNo ? 'Offline — final number assigned on sync' : `${fmtPKR(sale.total)}${sale.change ? ` · change ${fmtPKR(sale.change)}` : ''} · receipt ready`, action: { label: 'Open receipt', onClick: () => openDrawer('sale', { id: sale.id }) } })
    if (policies.pos.autoPrintOnSave) openDrawer('sale', { id: sale.id, print: '1' })
    if (policies.pos.drawerKickOnCash && payments.some((p) => p.method === 'cash')) { (window as unknown as { HbcNative?: { openDrawer?: () => void } }).HbcNative?.openDrawer?.(); toast({ kind: 'info', title: 'Cash drawer opened', ttl: 1500 }) }
    return sale
  }

  /* ── keyboard map ── */
  useKey('f2', (e) => { e.preventDefault(); const sku = focused ?? cart.lines[cart.lines.length - 1]?.sku; if (sku) qtyRefs.current[sku]?.focus() }, { always: true })
  useKey('f3', (e) => { e.preventDefault(); const sku = focused ?? cart.lines[cart.lines.length - 1]?.sku; if (sku) discRefs.current[sku]?.focus() }, { always: true })
  useKey('f4', (e) => { e.preventDefault(); (document.querySelector('[data-testid="pos-customer"] button') as HTMLElement | null)?.click() }, { always: true })
  useKey('f5', (e) => { e.preventDefault(); setPriceCheck((v) => !v) }, { always: true })
  useKey('f6', (e) => { e.preventDefault(); void hold() }, { always: true })
  useKey('f7', (e) => { e.preventDefault(); (document.querySelector('[data-testid="held-btn"]') as HTMLElement | null)?.click() }, { always: true })
  useKey('f8', (e) => { e.preventDefault(); if (cart.lines.length) startPay() }, { always: true })
  useKey('f9', (e) => { e.preventDefault(); setNoteOpen((v) => !v) }, { always: true })
  useKey('f10', (e) => { e.preventDefault(); (document.querySelector('[data-testid="quick-keys"] button') as HTMLElement | null)?.focus() }, { always: true })
  useKey('n', (e) => { if (e.altKey) { e.preventDefault(); addCartTab() } }, { always: true })
  useKey('w', (e) => { if (e.altKey && cartTabs.length > 1) { e.preventDefault(); removeCartTab(activeCartId) } }, { always: true })
  useKey('Delete', () => { if (focused && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName ?? '')) removeLine(focused) })
  useKey('Escape', () => setCartSheet(false), { always: true, enabled: cartSheet })
  useKey('/', (e) => { e.preventDefault(); searchRef.current?.focus(); searchRef.current?.select() })
  useEffect(() => { const fn = (e: Event) => { const rows = (e as CustomEvent<{ item: { id: string }; qty: number }[]>).detail; rows?.forEach(async (r) => { const p = await erp.adapter.products.get(r.item.id); if (p) addProduct(p, r.qty) }) }; window.addEventListener('hbc:scan-add', fn); return () => window.removeEventListener('hbc:scan-add', fn) }, [addProduct, erp.adapter])

  const catCounts = useMemo(() => { const m = new Map<string, number>(); for (const p of allProducts) if (p.status === 'ACTIVE') m.set(p.lineItem || 'Other', (m.get(p.lineItem || 'Other') ?? 0) + 1); return m }, [allProducts])
  const filtered = useMemo(() => (results.data ?? []).filter((p) => (!cat || p.category === cat || p.lineItem === cat) && p.status === 'ACTIVE'), [results.data, cat])
  const browse = useMemo(() => (!dq && cat ? allProducts.filter((p) => p.status === 'ACTIVE' && (p.lineItem === cat || p.category === cat)).slice(0, 120) : []), [dq, cat, allProducts])
  const shownBase = dq ? filtered : browse
  const shown = useMemo(() => { const base = policies.pos.branchOnlyProducts ? shownBase.filter((p) => (p.stock[branchId] ?? 0) > 0 || p.incoming > 0) : shownBase; return dq && sort === 'name' ? base : sortProducts(base, sort, branchId, stats) }, [shownBase, policies.pos.branchOnlyProducts, branchId, sort, stats, dq])
  const activeSet = useMemo(() => new Set(allProducts.filter((p) => p.status === 'ACTIVE').map((p) => p.sku)), [allProducts])
  const bySku = useCallback((skus: string[]) => skus.map((s) => allProducts.find((p) => p.sku === s)).filter((p): p is Product => !!p && p.status === 'ACTIVE'), [allProducts])
  const frequent = useMemo(() => (policies.pos.frequentChips ? bySku(topSkus(stats, 'frequent', policies.pos.chipCount ?? 8, activeSet)) : []), [policies.pos.frequentChips, policies.pos.chipCount, stats, activeSet, bySku])
  const recent = useMemo(() => (policies.pos.recentChips ? bySku(recentSkus).slice(0, policies.pos.chipCount ?? 8) : []), [policies.pos.recentChips, policies.pos.chipCount, recentSkus, bySku])
  const suggestions = useMemo(() => (dq && policies.pos.searchSuggestions && !results.isLoading && filtered.length === 0 ? searchSuggestions(dq, allProducts.filter((p) => p.status === 'ACTIVE'), 6) : []), [dq, policies.pos.searchSuggestions, results.isLoading, filtered.length, allProducts])
  const cartTotal = priced?.total ?? 0
  const tileMenu = (p: Product): MenuItem[] => [
    { label: 'Add ×1', icon: <Plus size={13} />, onClick: () => addProduct(p) }, { label: 'Add ×5', onClick: () => addProduct(p, 5) }, { label: 'Add ×10', onClick: () => addProduct(p, 10) },
    { divider: true, label: '' }, { label: 'Price check', icon: <ScanSearch size={13} />, onClick: () => setPeek(p) }, { label: 'Alternatives', icon: <Repeat size={13} />, onClick: () => setAlt(p) }, { label: 'Item 360°', onClick: () => openDrawer('item360', { sku: p.sku }) },
    { divider: true, label: '' }, { label: (policies.pos.quickKeys[branchId] ?? []).includes(p.sku) ? 'Unpin from quick keys' : 'Pin to quick keys', icon: <Pin size={13} />, disabled: !canPin, sub: canPin ? undefined : 'Owner / Manager', onClick: () => void pinSku(p.sku) },
  ]
  const stockOf = (p: Product) => p.stock?.[branchId] ?? 0
  const stockBadge = (p: Product): ReactNode => {
    const s = stockOf(p)
    const total = Object.values(p.stock || {}).reduce((a, b) => a + b, 0)
    return s <= 0 ? (
      <StatusBadge status="critical" size="xs" icon={false}>out{total > 0 ? ` · ${total} elsewhere` : ''}</StatusBadge>
    ) : s <= (p.reorderLevel || policies.inventory.lowStockThreshold) ? (
      <StatusBadge status="warning" size="xs" icon={false}>only {s}</StatusBadge>
    ) : (
      <Num className="text-2xs text-muted">{s}{total !== s ? `/${total}` : ''}</Num>
    )
  }

  const CartPanel = (
    <div className="flex flex-col h-full min-h-0" data-testid="pos-cart">
      {/* Multi-cart counter tabs bar (RAW-20) */}
      <div className="flex items-center gap-1 px-2 py-1.5 border-b border-line bg-surface-2/70 overflow-x-auto text-xs shrink-0" data-testid="pos-cart-tabs">
        {cartTabs.map((ct, idx) => {
          const isActive = ct.id === activeCartId
          const count = ct.cart.lines.reduce((sum, l) => sum + l.qty, 0)
          return (
            <div
              key={ct.id}
              onClick={() => setActiveCartId(ct.id)}
              className={cx(
                'px-2.5 py-1 rounded-hbc-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer border select-none group/ct',
                isActive
                  ? 'bg-surface border-line shadow-hbc text-primary font-medium'
                  : 'border-transparent text-muted hover:text-ink hover:bg-surface/60'
              )}
              data-testid={`cart-tab-${idx + 1}`}
              title={`${ct.name} · ${count} items (Alt+${idx + 1})`}
            >
              <ShoppingCart size={12} className={isActive ? 'text-primary' : 'text-muted'} />
              <span className="truncate max-w-[100px]">{ct.name}</span>
              {count > 0 && <span className="chip bg-primary/15 text-primary !text-2xs num !px-1 !py-0">{count}</span>}
              {cartTabs.length > 1 && (
                <button
                  type="button"
                  aria-label={`Close ${ct.name}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    removeCartTab(ct.id)
                  }}
                  className="text-muted hover:text-danger -me-1 p-0.5 rounded opacity-60 hover:opacity-100"
                  data-testid={`close-cart-tab-${idx + 1}`}
                >
                  <X size={11} />
                </button>
              )}
            </div>
          )
        })}
        {cartTabs.length < 8 && (
          <button
            type="button"
            onClick={addCartTab}
            className="btn btn-ghost btn-icon-sm text-muted hover:text-primary shrink-0"
            title="New independent cart (Alt+N)"
            data-testid="add-cart-tab"
            aria-label="Add new cart"
          >
            <Plus size={13} />
          </button>
        )}
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => setMultiCustOpen(true)}
          disabled={!cart.lines.length}
          className="btn btn-outline btn-sm !min-h-[24px] !py-0.5 text-2xs gap-1 shrink-0"
          data-testid="multi-customer-btn"
          title="Batch invoice identical items to multiple separate customers"
        >
          <Users size={12} className="text-primary" /> Batch
        </button>
        {cart.lines.length > 0 && (
          <button
            type="button"
            onClick={clear}
            className="btn btn-ghost btn-sm !min-h-[24px] !py-0.5 text-2xs text-muted hover:text-danger gap-1 shrink-0"
            data-testid="pos-clear-cart"
            title="Clear all items from this cart"
          >
            <Trash2 size={11} /> Clear
          </button>
        )}
      </div>
      <div className="flex items-center gap-2 p-2 border-b border-line">
        <UserRound size={15} className="text-muted shrink-0" />
        <div className="flex-1 min-w-0" data-testid="pos-customer"><CustomerPicker value={cart.customerId === 'CUS-0000' ? null : cart.customerId} size="sm" placeholder="Walk-in customer · F4 to attach" onChange={(c) => { const id = c?.id ?? 'CUS-0000'; const tier = defaultTier(c); setCart((s) => ({ ...s, customerId: id, lines: s.lines.map((l) => ({ ...l, priceTier: tier, price: tier === 'wholesale' ? l.wholesale || l.retail : tier === 'vip' ? l.vip : l.retail, lastSold: c?.lastSold[l.sku] })) })) }} /></div>
        {customer && customer.id !== 'CUS-0000' ? <><button type="button" onClick={() => openDrawer('customer360', { id: customer.id })} className="chip bg-surface-2 text-xs hover:text-primary" title="Open customer 360°">{customer.type}{customer.khataBalance > 0 && <> · khata <Num>{fmtPKR(customer.khataBalance)}</Num></>}</button><button type="button" onClick={() => setCart((s) => ({ ...s, customerId: 'CUS-0000' }))} className="btn btn-ghost btn-icon-sm" aria-label="Detach customer"><X size={13} /></button></> : <Tooltip content="New customer"><button type="button" onClick={() => setNewCustomer(true)} className="btn btn-ghost btn-icon-sm" aria-label="New customer" data-testid="pos-new-customer"><UserPlus size={14} /></button></Tooltip>}
      </div>
      {policies.pos.askSalesperson && <div className="px-2 py-1 border-b border-line/60 flex items-center gap-2 text-xs"><span className="text-muted">Salesperson</span><Select size="sm" value={cart.salesperson ?? ''} onChange={(e) => setCart((c) => ({ ...c, salesperson: e.target.value || undefined }))} placeholder="— self —" options={users.map((u) => ({ value: u.name, label: u.name }))} className="!w-48" data-testid="pos-salesperson" /></div>}
      <div className="flex-1 overflow-y-auto min-h-0">
        {cart.lines.length === 0 && <div className="p-8 text-center text-sm text-muted flex flex-col items-center gap-2"><ShoppingCart size={28} className="opacity-40" />Scan, type a code (3*CODE for qty) or pick products.<span className="text-xs">F4 customer · F5 price check · F6 hold · F7 recall · F8 charge · F9 note</span></div>}
        {cart.lines.map((l) => { const lineBase = l.qty * l.price; const low = l.stock <= l.qty; return (
          <div key={l.sku} className={cx('px-2 py-1.5 border-b border-line/60 hr-parent', focused === l.sku && 'bg-primary/5')} data-testid="cart-line" data-focused={focused === l.sku || undefined} onClick={() => setFocused(l.sku)} onContextMenu={(e) => openContextMenu(e, [{ label: 'Item 360°', onClick: () => openDrawer('item360', { sku: l.sku }) }, { label: 'Alternatives', icon: <Repeat size={13} />, onClick: async () => { const p = await erp.adapter.products.get(l.sku); if (p) setAlt(p) } }, { label: 'Remove', danger: true, onClick: () => removeLine(l.sku) }], l.name)}>
            <div className="flex items-start gap-2">
              {policies.pos.showThumbnails && <ZoomableImage src={l.image ?? primaryImage({ sku: l.sku, name: l.name })} size={34} title={l.name} rounded="rounded" />}
              <button type="button" onClick={() => openDrawer('item360', { sku: l.sku })} className="flex-1 min-w-0 text-start"><span className="block text-sm truncate">{l.name}</span><span className="text-2xs text-muted num flex items-center gap-1.5 flex-wrap"><span>{l.sku}</span>{low && <StatusBadge status={l.stock <= 0 ? 'critical' : 'warning'} size="xs" icon={false}>{l.stock <= 0 ? 'no stock' : `only ${l.stock}`}</StatusBadge>}{l.lastSold && policies.pos.showLastSoldPill && <button type="button" onClick={(e) => { e.stopPropagation(); setLine(l.sku, { price: l.lastSold!, priceTier: 'custom' }) }} className="chip bg-info/10 text-info !text-2xs" title="Apply last sold price">last {fmtPKR(l.lastSold)}</button>}{!hidden('margin') && policies.pos.showMarginToCashier !== false && <span className={cx(marginPct(l.price, l.cost) < policies.pricing.marginFloorPct ? 'text-danger' : 'text-muted')}>{marginPct(l.price, l.cost).toFixed(0)}%</span>}</span></button>
              <div className="flex items-center gap-0.5"><button type="button" onClick={() => (l.qty <= 1 ? removeLine(l.sku) : setLine(l.sku, { qty: l.qty - 1 }))} className="btn btn-ghost btn-icon-sm" aria-label="One less"><Minus size={12} /></button><NumberInput ref={(el) => { qtyRefs.current[l.sku] = el }} value={l.qty} min={1} onChange={(v) => setLine(l.sku, { qty: Math.max(1, v) })} className="w-12 !min-h-[28px] !px-1 text-center" data-testid="line-qty" stepper="none" /><button type="button" onClick={() => setLine(l.sku, { qty: l.qty + 1 })} className="btn btn-ghost btn-icon-sm" aria-label="One more"><Plus size={12} /></button></div>
              <PKR value={lineBase - l.discount} className="w-24 text-end text-sm font-medium" />
            </div>
            <div className="flex items-center gap-1 mt-1 text-xs">
              <Select size="sm" value={l.priceTier} onChange={(e) => { const tier = e.target.value as SaleLine['priceTier']; const price = tier === 'wholesale' ? l.wholesale || l.retail : tier === 'vip' ? l.vip : tier === 'retail' ? l.retail : l.price; if (belowGuard(l, price)) setLine(l.sku, { priceTier: tier, price }) }} options={[{ value: 'retail', label: `Retail ${fmtPKR(l.retail)}` }, { value: 'wholesale', label: `Wholesale ${fmtPKR(l.wholesale)}` }, { value: 'vip', label: `VIP ${fmtPKR(l.vip)}` }, { value: 'custom', label: 'Custom' }]} className="!min-h-[26px] !w-auto text-xs py-0" />
              {/* Multi-unit selector (pc · box · carton) with auto-calculated multiplier (RAW-22) */}
              <Select
                native
                size="sm"
                value={l.unit ?? 'pc'}
                onChange={(e) => {
                  const newUnit = e.target.value
                  const pack = l.packSize && l.packSize > 1 ? l.packSize : 10
                  const mult = newUnit === 'carton' ? pack * 10 : newUnit === 'box' ? pack : 1
                  const baseP = l.priceTier === 'wholesale' ? l.wholesale || l.retail : l.priceTier === 'vip' ? l.vip : l.retail
                  const discRate = newUnit === 'carton' ? 0.90 : newUnit === 'box' ? 0.95 : 1
                  const newPrice = Math.round(baseP * mult * discRate)
                  setLine(l.sku, { unit: newUnit, unitMultiplier: mult, price: newPrice })
                }}
                options={[
                  { value: 'pc', label: 'Pieces (pc)' },
                  { value: 'box', label: `Box (${l.packSize && l.packSize > 1 ? l.packSize : 10} pcs)` },
                  { value: 'carton', label: `Carton (${(l.packSize && l.packSize > 1 ? l.packSize : 10) * 10} pcs)` },
                ]}
                className="!min-h-[26px] !w-auto text-xs py-0"
                data-testid="line-unit-select"
              />
              <NumberInput value={l.price} onChange={(v) => { if (belowGuard(l, v)) setLine(l.sku, { price: v, priceTier: 'custom' }) }} className="w-24 !min-h-[26px] text-xs font-mono" data-testid="line-price" stepper="none" />
              {l.unitMultiplier && l.unitMultiplier > 1 && (
                <span className="text-2xs text-muted num whitespace-nowrap">(= {l.qty * l.unitMultiplier} pcs)</span>
              )}
              <span className="text-muted">disc</span><DiscountInput inputRef={(el) => { discRefs.current[l.sku] = el }} value={l.discount} base={lineBase} onChange={(a) => setLine(l.sku, { discount: Math.min(lineBase, a) })} className="w-20 !min-h-[26px] text-xs" testId="line-discount" mode={policies.pricing.lineDiscountMode} />
              <span className="flex-1" />
              <Kebab size={13} width={210} items={[{ label: 'Open Item 360°', onClick: () => openDrawer('item360', { sku: l.sku }) }, { label: 'Alternatives', icon: <Repeat size={13} />, sub: 'Find a substitute', onClick: async () => { const p = await erp.adapter.products.get(l.sku); if (p) setAlt(p) } }, { label: 'Pin to quick keys', icon: <Pin size={13} />, disabled: !canPin, onClick: () => void pinSku(l.sku) }, { label: 'Remove', danger: true, onClick: () => removeLine(l.sku) }]} />
              <button type="button" onClick={() => removeLine(l.sku)} className="btn btn-ghost btn-icon-sm hr text-muted hover:text-danger" aria-label="Remove line"><Trash2 size={12} /></button>
            </div>
          </div>) })}
      </div>
      <div className="border-t border-line p-2 text-sm flex flex-col gap-1 bg-surface-2/40" data-testid="pos-totals">
        <div className="flex items-center gap-2 text-xs flex-wrap"><Percent size={12} className="text-muted" /><span className="text-muted">Bill discount</span><DiscountInput value={cart.billDiscount} base={priced?.subtotal ?? 0} onChange={(a) => setCart((c) => ({ ...c, billDiscount: a }))} className="w-20 !min-h-[26px] text-xs" testId="bill-discount" mode={policies.pricing.lineDiscountMode} /><input value={cart.promoCode} onChange={(e) => setCart((c) => ({ ...c, promoCode: e.target.value }))} placeholder="Promo code" className="input !min-h-[26px] text-xs w-24" />{policies.loyalty.referralEnabled && <input value={cart.referral} onChange={(e) => setCart((c) => ({ ...c, referral: e.target.value.toUpperCase() }))} placeholder="Mechanic ref" className="input !min-h-[26px] text-xs w-24 num" />}<Tooltip content="Invoice note (F9)"><button type="button" onClick={() => setNoteOpen((v) => !v)} className={cx('btn btn-ghost btn-icon-sm', (noteOpen || cart.note) && 'text-primary')} aria-label="Invoice note" data-testid="note-toggle"><StickyNote size={13} /></button></Tooltip></div>
        {(noteOpen || cart.note) && <Textarea value={cart.note} onChange={(e) => setCart((c) => ({ ...c, note: e.target.value }))} placeholder="Note printed on the receipt (vehicle, promise, delivery…)" className="!min-h-[40px] text-xs" data-testid="pos-note" />}
        {(discPct >= policies.pos.discountReasonAbovePct && discPct > 0) && (policies.pos.discountReasonRequired || cart.discountReason) && <div className="flex items-center gap-2 text-xs"><span className="text-muted">Reason</span><div className="flex-1"><MasterSelect list="discountReason" value={cart.discountReason ?? ''} onChange={(v) => setCart((c) => ({ ...c, discountReason: v }))} size="sm" placeholder="Why the discount?" testId="discount-reason" /></div></div>}
        <Row k="Subtotal" v={priced?.subtotal ?? 0} />
        {!!priced?.discount && <Row k={`Discounts (${discPct.toFixed(1)} %)`} v={-priced.discount} tone="warning" />}
        {!!priced?.promoDiscount && <Row k={`Promotions · ${priced.appliedPromotions.map((p) => p.label).join(', ')}`} v={-priced.promoDiscount} tone="success" />}
        {policies.pos.showTaxBreakdown && !!priced?.salesTax && <Row k={`Sales tax ${policies.taxProfile.priceIncludesTax ? '(included)' : ''}`} v={priced.salesTax} />}
        {policies.pos.showTaxBreakdown && !!priced?.furtherTax && <Row k="Further tax (unregistered buyer)" v={priced.furtherTax} />}
        {!!priced?.rounding && <Row k="Rounding" v={priced.rounding} />}
        {exchangeCredit && <div className="flex items-center justify-between text-xs text-success" data-testid="exchange-credit"><span>Exchange credit {exchangeCredit.code}</span><PKR value={-exchangeCredit.amount} /></div>}
        <div className="flex items-center justify-between text-lg font-semibold pt-1"><span>{t('f.total')}</span><span data-testid="cart-total"><PKR value={cartTotal} /></span></div>
        {priced?.needsCnic && <Badge tone="warning">CNIC required above Rs {policies.taxProfile.cnicRequiredAbove.toLocaleString()}</Badge>}
        {needsPin && <Badge tone="warning" className="self-start">Discount above {policies.pricing.maxDiscountWithoutPin} % — Manager PIN</Badge>}
        <div className="grid grid-cols-[auto_auto_1fr] gap-1 pt-1">
          <Tooltip content="Hold this bill" shortcut="F6"><button type="button" onClick={hold} disabled={!cart.lines.length} className="btn btn-outline"><PauseCircle size={15} /> {t('a.hold')}</button></Tooltip>
          <Popover width={300} trigger={({ toggle }) => <button type="button" onClick={toggle} className="btn btn-outline relative" title="Held bills (F7)" data-testid="held-btn">Held{held.length > 0 && <span className="chip bg-primary text-on-primary ms-1 num">{held.length}</span>}</button>}>{(close) => <div className="p-1 text-xs">{held.length === 0 && <div className="p-3 text-muted">No held bills</div>}{held.map((hb) => <button key={hb.id} type="button" onClick={() => { recall(hb); close() }} className="w-full text-start px-2 py-1.5 hover:bg-surface-2 rounded flex items-center gap-2"><span className="flex-1 min-w-0"><span className="block truncate">{hb.lines.length} items · {fmtPKR(hb.lines.reduce((a, l) => a + l.qty * l.price - l.discount, 0) - (hb.billDiscount ?? 0))}{hb.mode === 'quotation' ? ' · quotation' : ''}</span><span className="text-muted">{hb.note || hb.customerId} · {fmtRelative(hb.ts)}</span></span><RotateCcw size={12} /></button>)}</div>}</Popover>
          <ActionButton data-testid="charge-btn" size="lg" disabled={!cart.lines.length || (!erp.gateOpen && cart.mode === 'sale')} disabledReason={!erp.gateOpen ? 'Shop is closed' : 'Cart is empty'} onClick={startPay} hotkey="F8">{cart.mode === 'quotation' ? 'Save quotation' : `${t('a.charge')} ${fmtPKR(cartTotal)}`}</ActionButton>
        </div>
      </div>
    </div>
  )

  const tile = (p: Product) => {
    const s = stockOf(p)
    if (view === 'list') return (
      <div
        key={p.sku}
        role="button"
        tabIndex={0}
        data-testid="pos-product"
        onClick={() => addProduct(p)}
        onKeyDown={(e) => { if (e.key === 'Enter') addProduct(p) }}
        onContextMenu={(e) => openContextMenu(e, tileMenu(p), p.name)}
        className={cx(
          'card p-2 flex items-center gap-2.5 hover:border-primary/50 cursor-pointer hr-parent min-w-0 transition-colors border shadow-2xs rounded-hbc-sm',
          s <= 0 && showStock && 'opacity-80'
        )}
      >
        {policies.pos.showThumbnails && (
          <div className="w-10 h-10 rounded-hbc-sm overflow-hidden shrink-0 bg-surface-2 border border-line/60">
            <img src={primaryImage(p)} alt="" className="w-full h-full object-cover" loading="lazy" />
          </div>
        )}
        <div className="flex-1 min-w-0 flex flex-col justify-center">
          <div className="font-semibold text-xs text-ink truncate" title={p.name}>
            {p.name}
          </div>
          <div className="text-3xs text-muted font-mono truncate mt-0.5 flex items-center gap-1.5">
            <span className="text-primary font-bold">{p.sku}</span>
            {p.rack && <span>· Rack {p.rack}</span>}
            {p.brand && <span>· {p.brand}</span>}
            {customer?.lastSold?.[p.sku] && <span>· last {fmtPKR(customer.lastSold[p.sku]!)}</span>}
          </div>
        </div>
        <div className="shrink-0 flex items-center gap-2">
          {showStock && ti.stock !== false && stockBadge(p)}
          {ti.price !== false && (
            <span className="w-24 text-end font-bold text-xs num text-ink font-mono">
              {fmtPKR(p.retail)}
            </span>
          )}
        </div>
        <div className="hr flex items-center gap-0.5 shrink-0">
          <button type="button" onClick={(e) => { e.stopPropagation(); setPeek(p) }} className="btn btn-ghost btn-icon-sm" aria-label="Price check">
            <ScanSearch size={13} />
          </button>
          {s <= 0 && (
            <button type="button" onClick={(e) => { e.stopPropagation(); setAlt(p) }} className="btn btn-ghost btn-icon-sm" aria-label="Alternatives">
              <Repeat size={13} />
            </button>
          )}
        </div>
      </div>
    )

    return (
      <div
        key={p.sku}
        role="button"
        tabIndex={0}
        data-testid="pos-product"
        onClick={() => addProduct(p)}
        onKeyDown={(e) => { if (e.key === 'Enter') addProduct(p) }}
        onContextMenu={(e) => openContextMenu(e, tileMenu(p), p.name)}
        className={cx(
          'card text-start flex flex-col gap-1 hover:border-primary/50 transition-colors cursor-pointer hr-parent relative min-w-0 overflow-hidden',
          policies.pos.tileDensity === 'compact' ? 'p-1.5 min-h-[72px]' : 'p-2 min-h-[96px]',
          s <= 0 && showStock && 'opacity-80'
        )}
        data-density={policies.pos.tileDensity ?? 'comfortable'}
      >
        <span className="flex items-start gap-2">
          {policies.pos.showThumbnails && <ZoomableImage src={primaryImage(p)} images={p.images} size={policies.pos.tileDensity === 'compact' ? 28 : 40} title={p.name} rounded="rounded" />}
          <span className="text-xs leading-snug line-clamp-2 min-h-[2.4em] flex-1">{p.name}</span>
        </span>
        <span className="flex items-center justify-between gap-1 mt-auto flex-wrap min-w-0">
          {ti.price !== false && <PKR value={p.retail} className="text-sm font-semibold" />}
          {showStock && ti.stock !== false && stockBadge(p)}
        </span>
        {(ti.sku !== false || ti.rack !== false || ti.brand || ti.lastSold !== false) && (
          <span className="text-2xs text-muted num truncate">
            {[ti.sku !== false ? p.sku : null, ti.rack !== false ? p.rack || '—' : null, ti.brand && p.brand ? p.brand : null, ti.lastSold !== false && customer?.lastSold?.[p.sku] ? `last ${fmtPKR(customer.lastSold[p.sku]!)}` : null].filter(Boolean).join(' · ')}
          </span>
        )}
        <span className="hr absolute top-1 end-1 flex gap-0.5">
          <button type="button" onClick={(e) => { e.stopPropagation(); setPeek(p) }} className="btn btn-icon-sm bg-surface/90 border border-line" aria-label="Price check"><ScanSearch size={12} /></button>
          {s <= 0 && <button type="button" onClick={(e) => { e.stopPropagation(); setAlt(p) }} className="btn btn-icon-sm bg-surface/90 border border-line" aria-label="Alternatives"><Repeat size={12} /></button>}
        </span>
      </div>
    )
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col" data-testid="pos" data-price-check={priceCheck || undefined}>
      {savedDraft && cart.lines.length === 0 && <div className="m-2 card p-2 text-xs flex items-center gap-2 border-warning/40"><span className="flex-1">Unfinished cart from {fmtRelative(savedDraft.updatedAt)} · {(savedDraft.data as CartState).lines.length} items</span><button type="button" onClick={() => { setCart(savedDraft.data as CartState); dismissRestore() }} className="btn btn-primary btn-sm">Restore</button><button type="button" onClick={() => { markClean(); dismissRestore() }} className="btn btn-ghost btn-sm">Discard</button></div>}
      <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_460px]">
        <div className="flex flex-col min-h-0 min-w-0 border-e border-line">
          <div className="p-2 flex items-center gap-2 border-b border-line flex-wrap">
            <div className="relative flex-1 min-w-[200px]"><Search size={15} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-muted" /><input ref={searchRef} data-search-input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) { if (filtered.length === 1 && !/^\d+\s*[*x×]/i.test(q)) { addProduct(filtered[0]!); setQ('') } else void onCode(q.trim()) } if (e.key === 'Escape') setQ('') }} placeholder={`${t('a.search')} · 3*CODE`} className="input ps-8" autoFocus data-testid="pos-search" /></div>
            <button type="button" onClick={() => setScannerOpen(true)} className="btn btn-primary btn-sm gap-1.5" data-testid="open-mobile-scanner" title="Open full-screen mobile camera scanner"><Camera size={14} /> Mobile Scan</button>
            <BulkScannerToggle area="pos" />
            <Tooltip content={priceCheck ? 'Price check ON · clicks show details instead of adding' : 'Price check mode'} shortcut="F5"><button type="button" onClick={() => setPriceCheck((v) => !v)} className={cx('btn btn-sm', priceCheck ? 'btn-primary' : 'btn-outline')} aria-pressed={priceCheck} data-testid="price-check-toggle"><ScanSearch size={14} /> Price check</button></Tooltip>
            <div className="inline-flex rounded-hbc-sm border border-line bg-surface-2 p-0.5" role="radiogroup" aria-label="Product layout" data-testid="pos-layout"><button type="button" role="radio" aria-checked={view === 'grid'} onClick={() => setView('grid')} className={cx('px-2 py-1 rounded', view === 'grid' ? 'bg-surface shadow-hbc' : 'text-muted')} aria-label="Grid"><LayoutGrid size={13} /></button><button type="button" role="radio" aria-checked={view === 'list'} onClick={() => setView('list')} className={cx('px-2 py-1 rounded', view === 'list' ? 'bg-surface shadow-hbc' : 'text-muted')} aria-label="List"><Rows3 size={13} /></button></div>
            {policies.pos.sortControl !== false && <Select size="sm" value={sort} onChange={(e) => setSort(e.target.value as PosSort)} options={POS_SORTS} className="!w-auto !min-h-[32px] text-xs" data-testid="pos-sort" aria-label="Sort products" />}
            <Select size="sm" value={cart.mode} onChange={(e) => setCart((c) => ({ ...c, mode: e.target.value as CartState['mode'] }))} options={[{ value: 'sale', label: 'Sale' }, { value: 'quotation', label: 'Quotation' }]} className="!w-auto !min-h-[32px] text-xs" data-testid="pos-mode" />
            <button type="button" onClick={() => setRetOpen('return')} className="btn btn-outline btn-sm" title="Return & Inspection"><ArrowLeftRight size={14} /> Return</button>
            {policies.pos.exchangeEnabled && <Tooltip content="Return items and apply the credit to this bill"><button type="button" onClick={() => setRetOpen('exchange')} className="btn btn-outline btn-sm" data-testid="exchange-btn"><Repeat size={14} /> Exchange</button></Tooltip>}
            {lastSale && <button type="button" onClick={() => openDrawer('sale', { id: lastSale.id })} className="btn btn-ghost btn-sm" title="Last receipt"><Tag size={14} /> {lastSale.no}</button>}
            <HelpButton guide="pos" compact />
          </div>
          {quickKeys.length > 0 && <div className={cx('px-2 py-1 border-b border-line/60', policies.pos.quickKeyStyle === 'tiles' ? 'grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-6 gap-1' : 'flex gap-1 overflow-x-auto')} data-testid="quick-keys" data-style={policies.pos.quickKeyStyle ?? 'chips'}>{quickKeys.map((p) => <button key={p.sku} type="button" onClick={() => addProduct(p)} onContextMenu={(e) => openContextMenu(e, tileMenu(p), p.name)} className={policies.pos.quickKeyStyle === 'tiles' ? 'card px-2 py-1.5 text-start flex items-center gap-2 hover:border-primary/50 min-w-0' : 'chip bg-primary/10 text-primary hover:bg-primary/20 whitespace-nowrap !py-1.5'} title={`${p.name} · ${fmtPKR(p.retail)}`}>{policies.pos.quickKeyImages ? <img src={primaryImage(p)} alt="" className="w-6 h-6 rounded object-cover shrink-0" /> : <Pin size={10} />}<span className="truncate text-xs">{p.name.split(' ').slice(0, 3).join(' ')}</span><Num className="opacity-70 text-xs">{fmtPKR(p.retail)}</Num>{policies.pos.quickKeyShowStock && <Num className={cx('text-2xs', (p.stock[branchId] ?? 0) <= 0 ? 'text-danger' : 'text-muted')} title="Stock here">{p.stock[branchId] ?? 0}</Num>}</button>)}</div>}
          {(recent.length > 0 || frequent.length > 0) && <div className="px-2 py-1 flex gap-1 overflow-x-auto border-b border-line/60 text-xs items-center" data-testid="pos-chips">{recent.length > 0 && <><span className="text-2xs text-muted uppercase tracking-wide shrink-0">Recent</span>{recent.map((p) => <button key={`r-${p.sku}`} type="button" onClick={() => addProduct(p)} className="chip bg-surface-2 whitespace-nowrap hover:text-primary" title={p.name} data-testid="pos-chip-recent">{p.name.split(' ').slice(0, 3).join(' ')}</button>)}</>}{frequent.length > 0 && <><span className="text-2xs text-muted uppercase tracking-wide shrink-0 ms-2">Frequent</span>{frequent.map((p) => <button key={`f-${p.sku}`} type="button" onClick={() => addProduct(p)} className="chip bg-surface-2 whitespace-nowrap hover:text-primary" title={p.name} data-testid="pos-chip-frequent">{p.name.split(' ').slice(0, 3).join(' ')}</button>)}</>}</div>}
          <div className="px-2 py-1 flex gap-1 overflow-x-auto border-b border-line/60 text-xs" data-testid="pos-categories">
            <button type="button" onClick={() => setCat('')} className={cx('chip', !cat ? 'bg-primary/15 text-primary' : 'bg-surface-2 text-muted')}>All</button>
            {(facets.data?.lineItems ?? []).map((c) => <button key={c} type="button" onClick={() => setCat(c === cat ? '' : c)} className={cx('chip whitespace-nowrap', cat === c ? 'bg-primary/15 text-primary' : 'bg-surface-2 text-muted')}>{c}{catCounts.get(c) ? <Num className="opacity-60 ms-1">{catCounts.get(c)}</Num> : null}</button>)}
          </div>
          <div className="p-2"><DedicatedBulkScanner area="pos" compact onCreate={(code, logId) => setNewProduct({ code, logId })} resolve={async (code) => { const p = await erp.adapter.products.byCode(code); return p ? { id: p.sku, code, label: p.name, sub: `${p.sku} · ${fmtPKR(p.retail)}` } : null }} onAdd={async (rows) => { for (const r of rows) { const p = await erp.adapter.products.get(r.item.id); if (p) addProduct(p, r.qty) } }} /></div>
          <div className={cx('flex-1 overflow-y-auto p-2 content-start', view === 'grid' ? (policies.pos.tileDensity === 'compact' ? 'grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-6 2xl:grid-cols-8 gap-1.5' : 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2') : 'flex flex-col gap-1')} data-testid="pos-results" data-sort={sort}>
            {results.isLoading && dq && <div className="col-span-full text-center text-xs text-muted p-6">Searching…</div>}
            {!dq && !cat && policies.pos.categoryTiles && <div className="col-span-full grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2" data-testid="category-tiles">{(facets.data?.lineItems ?? []).map((c) => <button key={c} type="button" onClick={() => setCat(c)} className="card p-3 text-start hover:border-primary/50 flex items-center justify-between gap-2"><span className="text-sm font-medium truncate">{c}</span><Num className="chip bg-surface-2 text-muted">{catCounts.get(c) ?? 0}</Num></button>)}</div>}
            {shown.map(tile)}
            {!results.isLoading && dq && filtered.length === 0 && <div className="col-span-full text-center text-xs text-muted p-6 flex flex-col items-center gap-2">No active products match “{dq}”.{suggestions.length > 0 && <span className="flex flex-wrap gap-1 justify-center items-center" data-testid="pos-suggest"><span className="text-muted">Did you mean:</span>{suggestions.map((p) => <button key={p.sku} type="button" onClick={() => { addProduct(p); setQ('') }} className="chip bg-surface-2 hover:text-primary">{p.name.split(' ').slice(0, 4).join(' ')}</button>)}</span>}<span className="flex gap-2"><button type="button" onClick={() => void onCode(dq)} className="btn btn-outline btn-sm">Look up as code</button><button type="button" onClick={() => setNewProduct({ code: dq })} className="btn btn-outline btn-sm"><Plus size={13} /> Create product</button><button type="button" onClick={async () => { const d = await erp.commands.purchasing.quickDemand({ code: dq, qty: 1, customerId: cart.customerId !== 'CUS-0000' ? cart.customerId : undefined }); toast({ kind: 'success', title: `Demand note ${d.id}` }) }} className="btn btn-outline btn-sm">Add demand note</button></span></div>}
          </div>
        </div>
        {!mobile ? <div className="min-h-0 flex flex-col">{CartPanel}</div> : (
          <>
            <button type="button" onClick={() => setCartSheet(true)} className="fixed bottom-16 inset-x-3 z-30 btn btn-primary shadow-hbc-lg justify-between" data-testid="mobile-cart-btn"><span><ShoppingCart size={16} className="inline me-1" /> {cart.lines.reduce((a, l) => a + l.qty, 0)} items</span><span className="num">{fmtPKR(cartTotal)}</span></button>
            {cartSheet && <div className="fixed inset-0 z-[55] flex flex-col justify-end" data-testid="pos-cart-sheet"><div className="absolute inset-0 bg-black/40" data-testid="sheet-backdrop" onClick={() => setCartSheet(false)} /><div className="relative bg-surface rounded-t-hbc-lg border-t border-line h-[85vh] flex flex-col">{CartPanel}</div></div>}
          </>
        )}
      </div>
      <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} total={cartTotal} customer={customer} priced={priced} mode={cart.mode} onComplete={complete} managerPinOk={pinOk} onRequestPin={() => setPinOpen('khata')} initialGift={exchangeCredit?.code} />
      <ReturnModal open={!!retOpen} exchange={retOpen === 'exchange'} onClose={() => setRetOpen(false)} onCredit={(cn) => { if (retOpen === 'exchange' && cn.method === 'giftcard') { setExchangeCredit({ code: `GC-${cn.no}`, amount: cn.amount }); toast({ kind: 'success', title: `Exchange credit ${fmtPKR(cn.amount)} ready`, detail: 'Add the replacement items and charge — the credit is applied as a gift card payment' }) } }} />
      <PinPrompt open={!!pinOpen} onClose={() => setPinOpen(false)} reason={pinOpen === 'khata' ? 'Khata over the credit limit' : pinOpen === 'price' ? `Price below the ${policies.pricing.marginFloorPct} % margin floor` : `Discount ${discPct.toFixed(1)} % above policy ${policies.pricing.maxDiscountWithoutPin} %`} onOk={() => { setPinOk(true); if (pinOpen === 'discount' || pinOpen === 'khata') setPayOpen(true) }} />
      <ActionGuardModal open={!!peek} onClose={() => setPeek(null)} title={peek ? peek.name : ''} subtitle={peek ? `${peek.sku}${peek.barcodes[0] ? ' · ' + peek.barcodes[0] : ''} · price check` : ''} size="md" windowed id="price-check" testId="price-check-modal">{peek && <PriceCheck p={peek} branchId={branchId} tierPrice={tierPrice} onAdd={(x) => { setPeek(null); setPriceCheck(false); addProduct(x) }} onAlt={() => { setAlt(peek); setPeek(null) }} />}</ActionGuardModal>
      <ActionGuardModal open={!!alt} onClose={() => setAlt(null)} title={alt ? `Alternatives for ${alt.name}` : ''} subtitle="Declared alternates first, then similar items in stock — one click adds to the cart" size="lg" windowed id="pos-alternatives" testId="alternatives-modal">{alt && <AlternativesPanel product={alt} onAdd={(p) => { addProduct(p); setAlt(null) }} />}</ActionGuardModal>
      {newProduct && <ProductForm open sku={undefined} initial={{ barcodes: [newProduct.code] }} onClose={() => setNewProduct(null)} onSaved={async (sku) => { if (newProduct.logId) await erp.commands.scan.resolveLog(newProduct.logId, 'created', sku); const p = await erp.adapter.products.get(sku); if (p) addProduct(p) }} />}
      <CustomerForm open={newCustomer} onClose={() => setNewCustomer(false)} />
      {scannerOpen && (
        <StandaloneMobileScannerModal
          open={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onAddItems={(items) => {
            for (const it of items) addProduct(it.product, it.qty)
            toast({ kind: 'success', title: `Added ${items.length} scanned items to cart` })
          }}
        />
      )}
      {multiCustOpen && (
        <MultiCustomerInvoiceModal
          open={multiCustOpen}
          onClose={() => setMultiCustOpen(false)}
          lines={cart.lines}
          billDiscount={cart.billDiscount}
          promoCode={cart.promoCode}
          salesperson={cart.salesperson}
          discountReason={cart.discountReason}
          priced={priced}
          onInvoicesCreated={() => {
            clear()
            sfx.sale()
          }}
        />
      )}
    </div>
  )
}
function Row({ k, v, tone }: { k: string; v: number; tone?: 'warning' | 'success' }) { return <div className={cx('flex items-center justify-between text-xs', tone === 'warning' && 'text-warning', tone === 'success' && 'text-success')}><span className="truncate">{k}</span><PKR value={v} /></div> }

/** Price-check card: tiers, stock by branch, quick add, alternatives. */
function PriceCheck({ p, branchId, tierPrice, onAdd, onAlt }: { p: Product; branchId: string; tierPrice: (p: Product, tier: SaleLine['priceTier']) => number; onAdd: (p: Product) => void; onAlt: () => void }) {
  const total = Object.values(p.stock).reduce((a, b) => a + b, 0)
  return (
    <div className="flex flex-col gap-3 text-sm" data-testid="price-check">
      <div className="flex items-start gap-3"><ZoomableImage src={primaryImage(p)} images={p.images} size={88} title={p.name} /><div className="flex-1 grid grid-cols-3 gap-2 text-center">{(['retail', 'wholesale', 'vip'] as const).map((tier) => <div key={tier} className="panel p-2"><div className="label">{tier}</div><PKR value={tierPrice(p, tier)} className="text-base font-semibold" /></div>)}</div></div>
      <div className="grid grid-cols-3 gap-2 text-center">{Object.entries(p.stock).map(([b, v]) => <div key={b} className={cx('panel p-2', b === branchId && 'border-primary/40')}><div className="label">{b}</div><Num className={cx('text-base font-semibold', v <= 0 && 'text-danger')}>{v}</Num></div>)}</div>
      <div className="text-xs text-muted">{p.brand && <>Brand {p.brand} · </>}{p.category} · rack {p.rack || '—'} · {total} total{p.fitment.length ? ` · fits ${p.fitment.slice(0, 3).join(', ')}` : ''}</div>
      <div className="flex gap-2 justify-end"><button type="button" onClick={onAlt} className="btn btn-outline btn-sm"><Repeat size={13} /> Alternatives</button><button type="button" onClick={() => onAdd(p)} className="btn btn-primary btn-sm" disabled={(p.stock[branchId] ?? 0) <= 0}><Plus size={13} /> Add to cart</button></div>
    </div>
  )
}
