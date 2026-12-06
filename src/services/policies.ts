import { z } from 'zod'
import { ApprovalRuleSchema, CustomFieldDefSchema, PRICE_CHANNELS, ORDER_CHANNELS, RoleSchema } from './schemas'

/**
 * Policy registry · the "zero hardcoding" layer. Every threshold, rule, label, fee, interpretation, provider and
 * hardware choice lives here with a hybrid default. The Owner edits any value in the Power Panel at any time;
 * screens read through usePolicies() and react instantly (events bus + BroadcastChannel across windows).
 */
export const ChannelFeeRuleSchema = z.object({ key: z.string(), label: z.string(), enabled: z.boolean().default(true), markupPct: z.number().default(0), commissionPct: z.number().default(0), paymentFeePct: z.number().default(0), fixedFee: z.number().default(0), shippingDeduction: z.number().default(0), codSharePct: z.number().default(70), paymentFeeOnCod: z.boolean().default(true), codFeeFixed: z.number().default(0), returnsPct: z.number().default(0), packaging: z.number().default(0), handling: z.number().default(0), source: z.object({ url: z.string().default(''), retrievedAt: z.number().optional(), verified: z.boolean().default(false), verifiedAt: z.number().optional(), note: z.string().default('') }).optional(), effectiveFrom: z.number().optional(), note: z.string().optional() })
export type ChannelFeeRule = z.infer<typeof ChannelFeeRuleSchema>

/** Research defaults (RAW-16 §7) · retrieved from public fee pages on 1 Dec 2026, flagged UNVERIFIED until the Owner confirms them against the seller account. Never universal facts. */
const RETRIEVED = Date.UTC(2026, 11, 1)
const defaultChannels = {
  vip: { key: 'vip', label: 'VIP / Dealer Price', markupPct: -5, codSharePct: 0 },
  storefront: { key: 'storefront', label: 'Own Storefront Price', paymentFeePct: 1.5, paymentFeeOnCod: false, codSharePct: 60, source: { url: 'https://getsafepay.com/pricing', retrievedAt: RETRIEVED, verified: false, note: 'Your own gateway MDR (Safepay / PayFast / XPay quote merchants individually; wallets 1–2 %). Applies to the card share only.' } },
  darazFbm: { key: 'darazFbm', label: 'Daraz FBM Price', markupPct: 18, commissionPct: 9.55, paymentFeePct: 1.25, fixedFee: 25, codSharePct: 75, source: { url: 'https://pakhisaab.com/guides/selling-on-daraz-fees-and-profit/', retrievedAt: RETRIEVED, verified: false, note: 'Third-party summary (Oct 2026) lists Motors › Automotive and Motorcycle at 9.55 %; older guides list 8.6 % automotive / 4.3 % oils. Confirm in Daraz Seller Center → Finance → Commission structure, then mark verified.' }, note: 'Automotive category commission; oils & fluids and motorcycle parts differ' },
  darazFbd: { key: 'darazFbd', label: 'Daraz FBD Price', markupPct: 22, commissionPct: 9.55, paymentFeePct: 1.25, fixedFee: 25, shippingDeduction: 45, codSharePct: 75, source: { url: 'https://pakhisaab.com/guides/selling-on-daraz-fees-and-profit/', retrievedAt: RETRIEVED, verified: false, note: 'Same commission as FBM plus Daraz fulfilment / shipping deduction — enter your FBD rate card.' } },
  olx: { key: 'olx', label: 'OLX Price', codSharePct: 90, source: { url: 'https://www.olx.com.pk/', retrievedAt: RETRIEVED, verified: false, note: 'Free classifieds; paid boosts are optional and per listing, not per sale.' } },
  woo: { key: 'woo', label: 'WooCommerce Price', paymentFeePct: 2.9, paymentFeeOnCod: false, codSharePct: 60, source: { url: 'https://getsafepay.com/pricing', retrievedAt: RETRIEVED, verified: false, note: 'WooCommerce itself charges no platform fee; the gateway MDR (≈2.5–3.5 % card, 1–2 % wallets) applies to prepaid orders. Put your courier’s COD collection charge in “COD fee Rs”.' } },
  shopify: { key: 'shopify', label: 'Shopify Price', commissionPct: 2, paymentFeePct: 2.9, fixedFee: 30, paymentFeeOnCod: false, codSharePct: 60, source: { url: 'https://www.shopify.com/pricing', retrievedAt: RETRIEVED, verified: false, note: 'Shopify Payments is not available in Pakistan: Shopify adds a third-party transaction fee (2 % Basic · 1 % Grow · 0.6 % Advanced) on gateway orders — modelled as commission; gateway card rate ≈2.9 % + Rs 30 (Safepay benchmark).' } },
  pakwheels: { key: 'pakwheels', label: 'PakWheels Price', markupPct: 5, codSharePct: 80, source: { url: 'https://aimgroup.com/2026/02/27/pakwheels-announces-free-listing-extends-ad-duration/', retrievedAt: RETRIEVED, verified: false, note: 'Classifieds: per-listing / featured-ad tariffs (PKR 500–3,950 reported) rather than a per-sale commission; spread featured-ad cost into “Fixed Rs” per expected sale if you use it. Confirm on PakWheels Business.' } },
  amazon: { key: 'amazon', label: 'Amazon (FBA/FBM) Price', enabled: false, markupPct: 40, commissionPct: 12, codSharePct: 0, source: { url: 'https://sellercentral.amazon.com/help/hub/reference/external/200336920', retrievedAt: RETRIEVED, verified: false, note: 'Automotive & Powersports referral fee 12 % (minimum $0.30 per item) per the 2026 fee schedule; FBA fulfilment fees are extra — add as shipping / fixed.' } },
  ebay: { key: 'ebay', label: 'eBay Price', enabled: false, markupPct: 40, commissionPct: 13.6, paymentFeePct: 0, codSharePct: 0, source: { url: 'https://www.ebay.com/help/selling/fees-credits-invoices/selling-fees?id=4822', retrievedAt: RETRIEVED, verified: false, note: 'Parts & Accessories final value fee ≈13.6 % of the total sale (incl. shipping) up to $7,500 without a store subscription (11.5 % with Basic store and above); payment processing is included. Per-order fee $0.30–0.40 — add to “Fixed Rs” at today’s rate.' } },
} as const

export const TerminalSchema = z.object({ id: z.string(), name: z.string(), branchId: z.string(), printer: z.enum(['browser', 'escpos_bt', 'escpos_usb', 'escpos_net']).default('browser'), printerAddress: z.string().default(''), paper: z.enum(['58mm', '80mm', 'A4', 'A5']).default('80mm'), drawerKick: z.boolean().default(false), customerDisplay: z.boolean().default(false), scannerMode: z.enum(['wedge', 'camera', 'both']).default('both'), enabled: z.boolean().default(true) })
export type Terminal = z.infer<typeof TerminalSchema>

export const PolicySchema = z.object({
  company: z.object({ name: z.string().default('Haseeb Autos'), nameUr: z.string().default('حسیب آٹوز'), tagline: z.string().default('Auto Parts · Car Care · Accessories'), phone: z.string().default(''), address: z.string().default(''), city: z.string().default(''), footer: z.string().default('Thank you! Returns within 7 days with receipt.'), footerUr: z.string().default('شکریہ! رسید کے ساتھ 7 دن میں واپسی۔'), currency: z.string().default('PKR'), logo: z.string().default('') }).prefault({}),

  /** Decision 1 · hybrid: status, province and identifiers are settings; fiscalization has an off / sandbox / live switch. */
  taxProfile: z.object({
    registrationStatus: z.enum(['unregistered', 'registered', 'tier1']).default('unregistered'),
    province: z.enum(['punjab', 'sindh', 'kp', 'balochistan', 'islamabad', 'ajk', 'gb']).default('punjab'),
    ntn: z.string().default(''), strn: z.string().default(''), fbrPosId: z.string().default(''), fbrStoreId: z.string().default(''),
    fiscalization: z.enum(['off', 'sandbox', 'live']).default('off'), fiscalIntegrator: z.enum(['pral', 'licensed']).default('pral'),
    chargeSalesTax: z.boolean().default(false), salesTaxGoodsPct: z.number().default(18), priceIncludesTax: z.boolean().default(true),
    furtherTaxPct: z.number().default(4), applyFurtherTaxToUnregistered: z.boolean().default(true), cnicRequiredAbove: z.number().default(100000),
    provincialServiceTaxPct: z.number().default(16), ecommerceDigitalPct: z.number().default(1), ecommerceCodPct: z.number().default(2),
    whtAtlPct: z.number().default(1), whtNonAtlPct: z.number().default(2), sellerIsAtl: z.boolean().default(true), thirdScheduleOnMrp: z.boolean().default(true),
    printFbrLogo: z.boolean().default(true), offlineTransmitWindowHours: z.number().default(24),
  }).prefault({}),

  /** Decisions 2 & 3 · interpretation of the legacy export is a switch, never a silent rewrite. */
  dataInterpretation: z.object({
    legacyWholesaleMeaning: z.enum(['wholesale', 'list_price', 'ignore']).default('wholesale'),
    anomalyBadgeVisible: z.boolean().default(true),
    zeroPriceHandling: z.enum(['inactive', 'draft', 'sellable_ask_price']).default('draft'),
    mspVariantHandling: z.enum(['draft', 'active', 'ignore']).default('draft'),
    incompleteNameHandling: z.enum(['draft', 'inactive']).default('draft'),
    categoryNormalisation: z.boolean().default(true),
  }).prefault({}),

  /** Decision 4 · costing & opening stock. Branches live in the branches table (Power Panel → Branches). */
  inventory: z.object({ lowStockThreshold: z.number().default(5), reorderDays: z.number().default(14), costingMethod: z.enum(['weighted_avg', 'fixed', 'fifo']).default('weighted_avg'), costingEffectiveFrom: z.number().optional(), requireReasonOnAdjust: z.boolean().default(true), allowNegativeStock: z.boolean().default(false), openingStockMode: z.enum(['stock_take', 'import', 'trust_export']).default('stock_take'), stockTakeFreezeSales: z.boolean().default(false), autoReserveOnVerify: z.boolean().default(true), defaultBranchId: z.string().default('main'), landedCostAllocation: z.enum(['qty', 'value']).default('qty'), replenishment: z.object({ coverDays: z.number().default(21), safetyDays: z.number().default(5), historyDays: z.number().default(90), recentWeight: z.number().default(0.6), defaultLeadDays: z.number().default(5), minVelocity: z.number().default(0.02) }).prefault({}) }).prefault({}),

  pricing: z.object({ marginFloorPct: z.number().default(8), marginTargetPct: z.number().default(18), maxDiscountWithoutPin: z.number().default(5), priceChangeApprovalPct: z.number().default(10), dealersUseWholesaleTier: z.boolean().default(true), vipMarkupPct: z.number().default(-5), channels: z.record(z.string(), ChannelFeeRuleSchema).default(Object.fromEntries(PRICE_CHANNELS.map((k) => [k, ChannelFeeRuleSchema.parse(defaultChannels[k])]))), roundTo: z.number().default(1), priceOverrideNeedsPin: z.boolean().default(true), allowBelowCost: z.boolean().default(false), lineDiscountMode: z.enum(['amount', 'percent', 'both']).default('both') }).prefault({}),

  pos: z.object({ holdHotkey: z.string().default('F6'), receiptPaper: z.enum(['58mm', '80mm', 'A4', 'A5']).default('80mm'), printLanguage: z.enum(['en', 'ur', 'bi', 'roman']).default('bi'), printCopies: z.number().default(1), autoPrintOnSave: z.boolean().default(false), hideSensitiveOnPrint: z.boolean().default(true), requireTxnIdForWallets: z.boolean().default(true), duplicateTxnGuard: z.boolean().default(true), allowKhataForWalkIn: z.boolean().default(false), returnWindowDays: z.number().default(7), restockingFeePct: z.number().default(0), quotationValidityDays: z.number().default(7), showLastSoldPill: z.boolean().default(true), showMarginToCashier: z.boolean().default(false), warrantyQr: z.boolean().default(true), raastQrAtCounter: z.boolean().default(true), raastMerchantId: z.string().default(''), raastQrStatic: z.string().default(''), layout: z.enum(['grid', 'list']).default('grid'), categoryTiles: z.boolean().default(true), showThumbnails: z.boolean().default(true), quickKeys: z.record(z.string(), z.array(z.string())).default({}), discountReasonRequired: z.boolean().default(false), discountReasonAbovePct: z.number().default(5), askSalesperson: z.boolean().default(false), showTaxBreakdown: z.boolean().default(true), drawerKickOnCash: z.boolean().default(false), exchangeEnabled: z.boolean().default(true), priceCheckHotkey: z.string().default('F5'),
    /* RAW-16 §6 · browsing & quick-key configuration (all consumed by POS.tsx) */
    tileDensity: z.enum(['comfortable', 'compact']).default('comfortable'), tileInfo: z.object({ price: z.boolean().default(true), stock: z.boolean().default(true), rack: z.boolean().default(true), lastSold: z.boolean().default(true), brand: z.boolean().default(false), sku: z.boolean().default(true) }).prefault({}), defaultSort: z.enum(['name', 'priceAsc', 'priceDesc', 'stock', 'recent', 'frequent']).default('name'), sortControl: z.boolean().default(true), recentChips: z.boolean().default(true), frequentChips: z.boolean().default(true), chipCount: z.number().default(8), searchSuggestions: z.boolean().default(true), stockIndicators: z.boolean().default(true), branchOnlyProducts: z.boolean().default(false), quickKeyLimit: z.number().default(24), quickKeyStyle: z.enum(['chips', 'tiles']).default('chips'), quickKeyImages: z.boolean().default(false), quickKeyShowStock: z.boolean().default(false) }).prefault({}),

  shift: z.object({ blindClose: z.boolean().default(true), varianceTolerance: z.number().default(200), requireDenominations: z.boolean().default(true), multiTill: z.boolean().default(false), blockedWhenClosed: z.array(z.string()).default(['pos.sell', 'pos.return', 'cash.payout', 'khata.collect', 'orders.dispatch', 'stock.adjust', 'stock.transfer', 'grn.post']), zReportAutoPrint: z.boolean().default(false) }).prefault({}),

  khata: z.object({ limitAlertPct: z.number().default(85), reminderDays: z.array(z.number()).default([7, 15, 30]), pdcAutoReopenOnBounce: z.boolean().default(true), statementIncludesRaastQr: z.boolean().default(true), overLimitNeedsApproval: z.boolean().default(true), overLimitMode: z.enum(['block', 'approval', 'allow']).default('approval') }).prefault({}),

  loyalty: z.object({ enabled: z.boolean().default(true), pointsPerRs: z.number().default(0.01), rsPerPoint: z.number().default(1), referralEnabled: z.boolean().default(true), referralCommissionPct: z.number().default(3), referralHoldDays: z.number().default(7), giftCardsEnabled: z.boolean().default(true), membershipTiers: z.array(z.object({ name: z.string(), minPoints: z.number(), discountPct: z.number() })).default([{ name: 'Silver', minPoints: 0, discountPct: 0 }, { name: 'Gold', minPoints: 1000, discountPct: 2 }, { name: 'Platinum', minPoints: 5000, discountPct: 4 }]) }).prefault({}),

  /** Decision 5 · channels, providers and hardware are all toggles with modes. */
  channels: z.record(z.string(), z.object({ enabled: z.boolean(), mode: z.enum(['manual', 'api']).default('manual'), credentialsSet: z.boolean().default(false), syncIntervalMin: z.number().default(15), label: z.string().optional() })).default(Object.fromEntries(ORDER_CHANNELS.map((c) => [c, { enabled: ['POS', 'Wholesale', 'Field', 'Storefront', 'Daraz', 'WooCommerce', 'OLX', 'PakWheels'].includes(c), mode: 'manual' as const, credentialsSet: false, syncIntervalMin: 15 }]))),
  messaging: z.object({ whatsapp: z.enum(['off', 'wa_me_link', 'business_api']).default('wa_me_link'), sms: z.enum(['off', 'gateway']).default('off'), email: z.enum(['off', 'smtp']).default('off'), inApp: z.boolean().default(true), templates: z.record(z.string(), z.string()).default({ arrival: 'Assalam o Alaikum {name}, aap ka demand {ref} ka saman aa gaya hai. {company}', reminder: 'Assalam o Alaikum {name}, aap ka khata balance Rs {balance} hai. Statement: {link}', receipt: '{company} · Invoice {ref} · Rs {total}. Shukriya!' }), arrivalAlert: z.boolean().default(true) }).prefault({}),
  hardware: z.object({ terminals: z.array(TerminalSchema).default([{ id: 'T1', name: 'Counter 1', branchId: 'main', printer: 'browser', printerAddress: '', paper: '80mm', drawerKick: false, customerDisplay: false, scannerMode: 'both', enabled: true }]), defaultTerminalId: z.string().default('T1'), escposBridge: z.enum(['auto', 'capacitor', 'tauri', 'none']).default('auto'), urduAsRaster: z.boolean().default(true) }).prefault({}),

  security: z.object({ managerPin: z.string().default('1234'), managerPinHash: z.string().default(''), managerPinSalt: z.string().default(''), pinWindowMinutes: z.number().default(5), pinMaxAttempts: z.number().default(5), pinLockoutMinutes: z.number().default(15), deviceApprovalRequired: z.boolean().default(false), deviceTrustDays: z.number().default(90), ipGeoRules: z.boolean().default(false), ipRules: z.object({ mode: z.enum(['allow', 'deny']).default('allow'), ranges: z.array(z.string()).default([]) }).prefault({}), auditHashChain: z.boolean().default(true), auditRetentionDays: z.number().default(365), sessionIdleLockMinutes: z.number().default(0), sessionMaxHours: z.number().default(0) }).prefault({}),
  approvals: z.object({ rules: z.array(ApprovalRuleSchema).default([
    { id: 'r-discount', type: 'discount_override', label: 'Discount above policy', minAmount: 0, approverRoles: ['owner', 'manager'], enabled: true },
    { id: 'r-variance', type: 'shift_variance', label: 'Shift cash variance', minAmount: 0, approverRoles: ['owner', 'manager', 'accountant'], enabled: true },
    { id: 'r-khata', type: 'khata_limit', label: 'Khata over credit limit', minAmount: 0, approverRoles: ['owner', 'manager'], enabled: true },
    { id: 'r-price', type: 'price_change', label: 'Price change above policy %', minAmount: 0, approverRoles: ['owner'], enabled: true },
    { id: 'r-po', type: 'po_draft', label: 'Purchase order above amount', minAmount: 100000, approverRoles: ['owner', 'manager'], enabled: true },
    { id: 'r-return', type: 'return', label: 'Return & Inspection refund', minAmount: 5000, approverRoles: ['owner', 'manager'], enabled: true },
    { id: 'r-short', type: 'short_pick', label: 'Short pick', minAmount: 0, approverRoles: ['manager'], enabled: true },
  ]) }).prefault({}),
  ai: z.object({ assistantEnabled: z.boolean().default(true), agents: z.record(z.string(), z.object({ enabled: z.boolean(), intervalMin: z.number().default(60), threshold: z.number().optional(), paused: z.boolean().optional(), branchIds: z.array(z.string()).optional(), notify: z.boolean().optional(), maxRetries: z.number().optional(), timeoutSec: z.number().optional() })).default({ reorder: { enabled: true, intervalMin: 60 }, priceAnomaly: { enabled: true, intervalMin: 120 }, khataRisk: { enabled: true, intervalMin: 120 }, stockoutWatch: { enabled: true, intervalMin: 30 }, slaBreach: { enabled: false, intervalMin: 15 }, competitorWatch: { enabled: true, intervalMin: 240 }, duplicateSku: { enabled: true, intervalMin: 1440 }, deadStock: { enabled: true, intervalMin: 1440 }, cashVariance: { enabled: true, intervalMin: 60 }, fraudPattern: { enabled: false, intervalMin: 60 }, kbGroomer: { enabled: true, intervalMin: 1440 } }), cloudProvider: z.enum(['none', 'openai', 'claude', 'cohere', 'openrouter', 'ollama']).default('none'), cloudEscalation: z.boolean().default(false), localLlm: z.boolean().default(false), kbSelfGrooming: z.boolean().default(true), ocrEngine: z.enum(['manual-review', 'self-hosted', 'cloud']).default('manual-review'),
    /* RAW-16 §9 · provider routing (local engines → Ollama → cloud via API server), limits, usage; §11 · OCR thresholds */
    provider: z.enum(['auto', 'local', 'ollama', 'cloud']).default('auto'), ollamaUrl: z.string().default('http://localhost:11434'), ollamaModel: z.string().default('llama3.2'), cloudModel: z.string().default(''), maxCallsPerDay: z.number().default(200), timeoutSec: z.number().default(30), ocr: z.object({ minConfidence: z.number().default(70), autoAcceptAbove: z.number().default(0) }).prefault({}) }).prefault({}),
  reporting: z.object({ daily: z.boolean().default(true), weekly: z.boolean().default(true), time: z.string().default('21:30'), channels: z.record(z.string(), z.boolean()).default({ whatsapp: true, sms: false, email: false, inapp: true, sheets: false }), sheetsConnected: z.boolean().default(false), recipients: z.array(z.string()).default([]) }).prefault({}),
  shell: z.object({ rightDockDefault: z.boolean().default(false), trayDefault: z.boolean().default(true), mobileNav: z.array(z.string()).default(['dashboard', 'pos', 'products', 'orders', 'customers']), defaultShellByRole: z.record(z.string(), z.string()).default({ warehouse: 'touch-flow', driver: 'touch-flow', field_salesman: 'touch-flow', accountant: 'classic-desk', owner: 'core-os' }), allowUserLayoutChanges: z.boolean().default(true), lockSkin: z.boolean().default(false), currencies: z.array(z.object({ code: z.string(), rate: z.number(), name: z.string() })).default([{ code: 'PKR', rate: 1, name: 'Pakistani Rupee' }, { code: 'USD', rate: 278.5, name: 'US Dollar' }, { code: 'AED', rate: 75.8, name: 'UAE Dirham' }, { code: 'SAR', rate: 74.2, name: 'Saudi Riyal' }, { code: 'GBP', rate: 352.1, name: 'British Pound' }, { code: 'EUR', rate: 301.4, name: 'Euro' }, { code: 'CNY', rate: 38.3, name: 'Chinese Yuan' }]) }).prefault({}),
  hiddenFields: z.record(z.string(), z.array(z.string())).default({ owner: [], manager: [], accountant: [], cashier: ['cost', 'margin', 'stockValue', 'profit', 'supplierPayable'], field_salesman: ['cost', 'margin', 'stockValue', 'profit', 'supplierPayable'], warehouse: ['cost', 'margin', 'stockValue', 'profit', 'supplierPayable'], driver: ['cost', 'margin', 'stockValue', 'profit', 'supplierPayable', 'retail', 'wholesale'], support: ['cost', 'margin', 'stockValue', 'profit', 'supplierPayable'], supplier: ['cost', 'margin', 'stockValue', 'profit', 'retail', 'wholesale'], dealer: ['cost', 'margin', 'stockValue', 'profit', 'supplierPayable'], referral: ['cost', 'margin', 'stockValue', 'profit', 'supplierPayable', 'wholesale'] }),
  features: z.record(z.string(), z.boolean()).default({ storefront: true, customerPortal: true, supplierPortal: true, fieldApp: true, driverApp: true, loyalty: true, referral: true, giftcards: true, pdc: true, quotations: true, stockTake: true, serials: false, kits: false, messenger: true, aiBot: true, agents: true, ocr: true, sheetsSync: false, backups: true, multiCurrency: false, promotions: true, priceApprovals: true }),
  customFields: z.array(CustomFieldDefSchema).default([{ id: 'cf-oem', entity: 'product', label: 'OEM Part No.', type: 'text', showInTable: true, required: false }, { id: 'cf-warranty', entity: 'product', label: 'Warranty (months)', type: 'number', showInTable: false, required: false }]),
  backup: z.object({ targets: z.record(z.string(), z.boolean()).default({ local: true, gdrive: false, dropbox: false, onedrive: false, s3: false }), schedule: z.enum(['off', 'daily', 'weekly']).default('daily'), time: z.string().default('23:30'), retentionDays: z.number().default(30), encrypt: z.boolean().default(true) }).prefault({}),
  /** Owner-level theme governance: custom skins built from palettes, locked tokens, device defaults. */
  theme: z.object({ customSkins: z.array(z.object({ id: z.string(), name: z.string(), swatch: z.string(), light: z.record(z.string(), z.string()), dark: z.record(z.string(), z.string()), source: z.object({ neutral: z.array(z.string()), accent: z.array(z.string()) }).optional() })).default([]), locks: z.array(z.string()).default([]), defaults: z.record(z.string(), z.unknown()).optional() }).prefault({}),
  /** UX behaviour policies (not visual tokens): smart hiding, guidance, sounds, confirmations. */
  ux: z.object({ breadcrumbs: z.boolean().default(true), hideEmptyFields: z.boolean().default(true), sectionsCollapsible: z.boolean().default(true),
    /** Semantic status colours (hex) — empty = palette defaults. Keys: critical, warning, success, info, new, changed, notice, important. */
    statusColors: z.record(z.string(), z.string()).default({}),
    /** Per-status text / background / border / icon colours (hex) and opacities — undefined parts inherit the base colour. */
    statusStyles: z.record(z.string(), z.object({ fg: z.string().optional(), bg: z.string().optional(), border: z.string().optional(), icon: z.string().optional(), bgAlpha: z.number().min(0).max(100).optional(), borderAlpha: z.number().min(0).max(100).optional() })).default({}),
    newRecordMinutes: z.number().default(60), changedMinutes: z.number().default(15),
    /** Number input behaviour. */
    numberInput: z.object({ spinners: z.enum(['hover', 'always', 'never']).default('hover'), steppers: z.enum(['touch', 'always', 'never']).default('touch'), keypad: z.enum(['touch', 'always', 'never']).default('touch'), longPressRepeat: z.boolean().default(true), shiftMultiplier: z.number().default(10),
      /* hybrid matrix (RAW-16 §5): desktop keeps `spinners`; these refine touch spinners and add steppers / keypad on desktop */
      spinnersTouch: z.enum(['hover', 'always', 'never']).default('never'), steppersDesktop: z.boolean().default(false), keypadDesktop: z.boolean().default(false),
      wheelChanges: z.boolean().default(false), thousands: z.boolean().default(true), allowNegative: z.boolean().default(false),
      precision: z.object({ qty: z.number().min(0).max(4).default(0), price: z.number().min(0).max(4).default(2), amount: z.number().min(0).max(4).default(0), percent: z.number().min(0).max(4).default(2) }).prefault({}) }).prefault({}),
    guides: z.boolean().default(true), fieldHints: z.boolean().default(true), tooltipDelayMs: z.number().default(350), hideEmptyTabs: z.boolean().default(true), collapseEmptyBlocks: z.boolean().default(true), quickPeek: z.boolean().default(true), tours: z.boolean().default(true), hoverExpandRail: z.boolean().default(true), railEdgeIndicator: z.boolean().default(true), confirmDestructive: z.boolean().default(true), typeToConfirmWipe: z.boolean().default(true), soundsDefault: z.enum(['off', 'subtle']).default('off'), showSkuNames: z.boolean().default(true), contextMenus: z.boolean().default(true), mobileFab: z.enum(['right', 'center', 'left']).default('right'), touchSheets: z.boolean().default(true), recentSelections: z.number().default(6) }).prefault({}),
  /** Toast / popup behaviour (Power Panel → Interaction & feedback). */
  notifications: z.object({ position: z.enum(['bottom-end', 'bottom-start', 'bottom-center', 'top-end', 'top-start', 'top-center']).default('bottom-end'), durations: z.object({ success: z.number().default(4000), info: z.number().default(5000), warning: z.number().default(7000), error: z.number().default(9000) }).prefault({}), pauseOnHover: z.boolean().default(true), showProgress: z.boolean().default(true), maxVisible: z.number().default(4), style: z.enum(['card', 'solid', 'minimal']).default('card'), sounds: z.object({ success: z.boolean().default(false), info: z.boolean().default(false), warning: z.boolean().default(true), error: z.boolean().default(true) }).prefault({}), volume: z.number().default(40), newestOnTop: z.boolean().default(false), dedupeMs: z.number().default(1500), width: z.number().default(360), dialogTone: z.enum(['soft', 'strong']).default('soft') }).prefault({}),
  /** Audio & sound management (Theme Studio → Audio / Power Panel → Interaction): effects, libraries, per-event volumes, custom files, background music. */
  audio: z.object({
    sfxEnabled: z.boolean().default(true), sfxVolume: z.number().min(0).max(100).default(60), library: z.enum(['classic', 'soft', 'retro']).default('classic'),
    events: z.record(z.string(), z.object({ enabled: z.boolean().default(true), volume: z.number().min(0).max(100).default(100), sound: z.string().optional() })).default({}),
    customSounds: z.array(z.object({ id: z.string(), name: z.string(), dataUrl: z.string(), bytes: z.number().default(0) })).default([]),
    muted: z.boolean().default(false),
    music: z.object({ enabled: z.boolean().default(false), volume: z.number().min(0).max(100).default(30), source: z.enum(['calm', 'builtin', 'custom']).default('calm'), track: z.string().default('calm'), customId: z.string().optional(), loop: z.boolean().default(true), shuffle: z.boolean().default(false), playlist: z.array(z.string()).default([]) }).prefault({}),
  }).prefault({}),
  /** Scanning workflow. */
  scan: z.object({ autoIncrement: z.boolean().default(true), qtyPrefix: z.boolean().default(true), unknownAction: z.enum(['ask', 'log', 'create']).default('ask'), beep: z.boolean().default(true), logUnknown: z.boolean().default(true), matchSuggestions: z.boolean().default(true) }).prefault({}),
  rolesEditable: z.array(RoleSchema).default(['manager', 'cashier', 'accountant', 'field_salesman', 'warehouse', 'driver', 'support']),
  version: z.number().default(1),
})
export type Policies = z.infer<typeof PolicySchema>
export const DEFAULT_POLICIES: Policies = PolicySchema.parse({})

/** Deep-merge stored partial policies over defaults, validating the result; unknown keys are dropped, invalid values fall back. */
export function mergePolicies(stored: unknown): Policies {
  const merged = deepMerge(structuredClone(DEFAULT_POLICIES) as Record<string, unknown>, (stored ?? {}) as Record<string, unknown>)
  const r = PolicySchema.safeParse(merged)
  return r.success ? r.data : DEFAULT_POLICIES
}
function deepMerge(base: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  for (const [k, v] of Object.entries(patch)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) base[k] = deepMerge(base[k] as Record<string, unknown>, v as Record<string, unknown>)
    else base[k] = v
  }
  return base
}
/** Immutable path update helper for Power Panel editors: setPath(p, 'taxProfile.fiscalization', 'sandbox'). */
export function setPath<T>(obj: T, path: string, value: unknown): T {
  const keys = path.split('.')
  const clone = structuredClone(obj) as unknown as Record<string, unknown>
  let cur: Record<string, unknown> = clone
  for (let i = 0; i < keys.length - 1; i++) { const k = keys[i]!; if (typeof cur[k] !== 'object' || cur[k] === null) cur[k] = {}; cur = cur[k] as Record<string, unknown> }
  cur[keys[keys.length - 1]!] = value
  return clone as unknown as T
}
export const PROVINCE_LABELS: Record<Policies['taxProfile']['province'], string> = { punjab: 'Punjab (PRA 16 %)', sindh: 'Sindh (SRB 15 %)', kp: 'Khyber Pakhtunkhwa (KPRA 15 %)', balochistan: 'Balochistan (BRA 15 %)', islamabad: 'Islamabad (FBR 15 %)', ajk: 'Azad Kashmir', gb: 'Gilgit-Baltistan' }
export const PROVINCE_SERVICE_TAX: Record<Policies['taxProfile']['province'], number> = { punjab: 16, sindh: 15, kp: 15, balochistan: 15, islamabad: 15, ajk: 15, gb: 15 }
