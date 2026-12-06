/**
 * Local translation assistant (RAW-16 §8) · zero-cost, offline: a shop-vocabulary glossary (English → Urdu / Roman Urdu) plus
 * translation memory (approved Owner overrides). Returns drafts with a confidence so the Owner reviews what the glossary could not
 * cover. Cloud / local-LLM providers (services/ai/provider) can refine low-confidence drafts when the Owner enables them.
 */
export interface Suggestion { ur: string; roman: string; confidence: 'high' | 'medium' | 'low'; source: 'memory' | 'glossary' | 'partial' | 'none'; unknown: string[] }
/** Shop vocabulary · English token or phrase → [Urdu, Roman Urdu]. Longest phrase wins. */
export const GLOSSARY: Record<string, [string, string]> = {
  'credit limit': ['کریڈٹ کی حد', 'credit limit'], 'price list': ['قیمتوں کی فہرست', 'price list'], 'purchase order': ['خریداری آرڈر', 'purchase order'], 'cash drawer': ['کیش دراز', 'cash drawer'],
  'stock take': ['اسٹاک گنتی', 'stock ginti'], 'sales tax': ['سیلز ٹیکس', 'sales tax'], 'further tax': ['مزید ٹیکس', 'further tax'], 'gift card': ['گفٹ کارڈ', 'gift card'], 'post-dated cheque': ['پوسٹ ڈیٹڈ چیک', 'post-dated cheque'],
  'walk-in customer': ['عام گاہک', 'aam customer'], 'last sold': ['آخری فروخت', 'aakhri sale'], 'due date': ['ادائیگی کی تاریخ', 'due date'], 'profit %': ['منافع %', 'munafa %'],
  'good morning': ['صبح بخیر', 'subah bakhair'], 'good afternoon': ['دوپہر بخیر', 'dopahar bakhair'], 'good evening': ['شام بخیر', 'shaam bakhair'], 'field salesman': ['فیلڈ سیلز مین', 'field salesman'], 'referral agent': ['ریفرل ایجنٹ', 'referral agent'],
  'power panel': ['پاور پینل', 'power panel'], 'shop floor': ['دکان کا فلور', 'shop floor'], 'unsaved changes': ['غیر محفوظ تبدیلیاں', 'unsaved tabdeelian'], 'hidden sensitive fields': ['پوشیدہ حساس خانے', 'hidden sensitive fields'], 'ai hub': ['اے آئی ہب', 'AI hub'],
  'top sellers': ['سب سے زیادہ بکنے والے', 'sab se zyada bikne wale'], 'recent activity': ['حالیہ سرگرمی', 'haaliya sargarmi'], 'gross profit': ['مجموعی منافع', 'majmui munafa'], 'audit log': ['آڈٹ لاگ', 'audit log'], 'order hub': ['آرڈر ہب', 'order hub'], 'counter pos': ['کاؤنٹر POS', 'counter POS'], 'supply chain': ['سپلائی چین', 'supply chain'],
  khata: ['کھاتہ', 'khata'], udhaar: ['ادھار', 'udhaar'], receivable: ['وصولی', 'wasooli'], payable: ['واجب الادا', 'wajib-ul-ada'], invoice: ['انوائس', 'invoice'], bill: ['بل', 'bill'], receipt: ['رسید', 'raseed'],
  customer: ['گاہک', 'customer'], customers: ['گاہک', 'customers'], supplier: ['سپلائر', 'supplier'], suppliers: ['سپلائرز', 'suppliers'], vendor: ['وینڈر', 'vendor'], dealer: ['ڈیلر', 'dealer'], mechanic: ['مکینک', 'mechanic'], salesman: ['سیلز مین', 'salesman'], storekeeper: ['اسٹور کیپر', 'storekeeper'], agent: ['ایجنٹ', 'agent'], agents: ['ایجنٹس', 'agents'],
  product: ['پروڈکٹ', 'product'], products: ['پروڈکٹس', 'products'], item: ['آئٹم', 'item'], items: ['آئٹمز', 'items'], stock: ['اسٹاک', 'stock'], inventory: ['انوینٹری', 'inventory'], warehouse: ['گودام', 'godaam'], rack: ['ریک', 'rack'], shelf: ['شیلف', 'shelf'], bin: ['بن', 'bin'],
  price: ['قیمت', 'qeemat'], cost: ['لاگت', 'lagat'], retail: ['پرچون', 'parchoon'], wholesale: ['تھوک', 'thok'], discount: ['رعایت', 'riayat'], total: ['کل', 'kul'], subtotal: ['ذیلی کل', 'subtotal'], tax: ['ٹیکس', 'tax'], margin: ['منافع', 'munafa'], profit: ['منافع', 'munafa'], loss: ['نقصان', 'nuqsaan'], gross: ['مجموعی', 'majmui'], value: ['مالیت', 'maaliyat'], amount: ['رقم', 'raqam'], money: ['رقم', 'paisa'], credit: ['کریڈٹ', 'credit'],
  sale: ['فروخت', 'sale'], sales: ['فروخت', 'sales'], sellers: ['بکنے والے', 'bikne wale'], selling: ['فروخت', 'selling'], return: ['واپسی', 'wapsi'], returns: ['واپسیاں', 'wapsian'], exchange: ['تبادلہ', 'exchange'], refund: ['رقم واپسی', 'refund'], payment: ['ادائیگی', 'adaigi'], payments: ['ادائیگیاں', 'adaigian'], cash: ['نقد', 'naqad'], card: ['کارڈ', 'card'], cheque: ['چیک', 'cheque'], balance: ['بقایا', 'baqaya'], advance: ['ایڈوانس', 'advance'],
  order: ['آرڈر', 'order'], orders: ['آرڈرز', 'orders'], delivery: ['ڈیلیوری', 'delivery'], delivered: ['پہنچا دیا', 'deliver ho gaya'], dispatch: ['روانگی', 'rawangi'], driver: ['ڈرائیور', 'driver'], courier: ['کوریئر', 'courier'], tracking: ['ٹریکنگ', 'tracking'], pick: ['چُنیں', 'pick'], pack: ['پیک', 'pack'], receive: ['وصول', 'receive'], putaway: ['رکھائی', 'putaway'], inspection: ['معائنہ', 'muaina'], pipeline: ['پائپ لائن', 'pipeline'], stage: ['مرحلہ', 'marhala'], channel: ['چینل', 'channel'], pod: ['ڈیلیوری ثبوت', 'POD'],
  shift: ['شفٹ', 'shift'], open: ['کھولیں', 'kholain'], close: ['بند', 'band'], closed: ['بند', 'band'], opened: ['کھلا', 'khula'], float: ['ابتدائی رقم', 'opening cash'], variance: ['فرق', 'farq'], counted: ['گنتی', 'ginti'], expected: ['متوقع', 'mutawaqqa'], counter: ['کاؤنٹر', 'counter'], shop: ['دکان', 'dukaan'], floor: ['فلور', 'floor'],
  name: ['نام', 'naam'], phone: ['فون', 'phone'], address: ['پتہ', 'pata'], city: ['شہر', 'shehar'], branch: ['برانچ', 'branch'], branches: ['برانچز', 'branches'], date: ['تاریخ', 'tareekh'], time: ['وقت', 'waqt'], status: ['حالت', 'status'], type: ['قسم', 'qism'], note: ['نوٹ', 'note'], notes: ['نوٹس', 'notes'], reason: ['وجہ', 'wajah'], days: ['دن', 'din'], history: ['تاریخچہ', 'history'], activity: ['سرگرمی', 'sargarmi'], recent: ['حالیہ', 'haaliya'], top: ['سرِفہرست', 'top'],
  quantity: ['مقدار', 'miqdaar'], qty: ['مقدار', 'miqdaar'], unit: ['یونٹ', 'unit'], size: ['سائز', 'size'], brand: ['برانڈ', 'brand'], category: ['کیٹیگری', 'category'], sub: ['ذیلی', 'sub'], group: ['گروپ', 'group'], model: ['ماڈل', 'model'], vehicle: ['گاڑی', 'gaari'], fitment: ['فٹمنٹ', 'fitment'], variant: ['ویرینٹ', 'variant'], barcode: ['بارکوڈ', 'barcode'], code: ['کوڈ', 'code'], sku: ['کوڈ', 'code'], primary: ['بنیادی', 'bunyadi'], alternate: ['متبادل', 'mutabadil'], made: ['ساختہ', 'made'], vip: ['VIP', 'VIP'],
  available: ['دستیاب', 'dastiyab'], reserved: ['محفوظ', 'mehfooz'], incoming: ['آنے والا', 'aane wala'], low: ['کم', 'kam'], out: ['ختم', 'khatam'], in: ['موجود', 'maujood'], new: ['نیا', 'naya'], changed: ['تبدیل', 'tabdeel'], changes: ['تبدیلیاں', 'tabdeelian'], pending: ['زیر التوا', 'pending'], approved: ['منظور', 'manzoor'], rejected: ['مسترد', 'mustarad'], paid: ['ادا شدہ', 'ada shuda'], unpaid: ['غیر ادا', 'ghair ada'], overdue: ['تاخیر', 'takheer'], draft: ['مسودہ', 'draft'], selected: ['منتخب', 'muntakhib'], hidden: ['پوشیدہ', 'posheeda'], sensitive: ['حساس', 'hassas'], waiting: ['انتظار', 'intezaar'], queued: ['قطار میں', 'queue mein'], saved: ['محفوظ', 'saved'], unsaved: ['غیر محفوظ', 'unsaved'], saving: ['محفوظ ہو رہا', 'save ho raha'], synced: ['سنک ہو گیا', 'sync ho gaya'], online: ['آن لائن', 'online'], offline: ['آف لائن', 'offline'], standard: ['معیاری', 'standard'], compact: ['مختصر', 'compact'],
  save: ['محفوظ کریں', 'save karein'], cancel: ['منسوخ', 'mansookh'], delete: ['حذف', 'delete'], edit: ['ترمیم', 'tarmeem'], editing: ['ترمیم', 'tarmeem'], add: ['شامل کریں', 'shamil karein'], remove: ['ہٹائیں', 'hataein'], search: ['تلاش', 'talash'], filter: ['فلٹر', 'filter'], print: ['پرنٹ', 'print'], export: ['ایکسپورٹ', 'export'], import: ['امپورٹ', 'import'], send: ['بھیجیں', 'bhejain'], hold: ['روکیں', 'rokain'], recall: ['واپس لائیں', 'wapas laein'], charge: ['وصول کریں', 'wasool karein'], pay: ['ادا کریں', 'ada karein'], approve: ['منظور کریں', 'manzoor karein'], reject: ['مسترد کریں', 'mustarad karein'], verify: ['تصدیق', 'tasdeeq'], copy: ['کاپی', 'copy'], copied: ['کاپی ہو گیا', 'copy ho gaya'], call: ['کال', 'call'], show: ['دکھائیں', 'dikhaein'], hide: ['چھپائیں', 'chhupaein'], expand: ['پھیلائیں', 'expand'], discard: ['رد کریں', 'discard'], keep: ['رکھیں', 'rakhein'], watch: ['نگرانی', 'nigrani'], anyway: ['بہرحال', 'phir bhi'], help: ['مدد', 'madad'], actions: ['کارروائیاں', 'actions'],
  settings: ['ترتیبات', 'settings'], policy: ['پالیسی', 'policy'], policies: ['پالیسیاں', 'policies'], report: ['رپورٹ', 'report'], reports: ['رپورٹس', 'reports'], dashboard: ['ڈیش بورڈ', 'dashboard'], user: ['صارف', 'user'], users: ['صارفین', 'users'], role: ['کردار', 'role'], staff: ['عملہ', 'amla'], owner: ['مالک', 'malik'], manager: ['منیجر', 'manager'], cashier: ['کیشیئر', 'cashier'], accountant: ['اکاؤنٹنٹ', 'accountant'], device: ['ڈیوائس', 'device'], devices: ['ڈیوائسز', 'devices'], support: ['سپورٹ', 'support'], referral: ['ریفرل', 'referral'], system: ['سسٹم', 'system'], panel: ['پینل', 'panel'], power: ['پاور', 'power'], hub: ['ہب', 'hub'], apps: ['ایپس', 'apps'], portals: ['پورٹلز', 'portals'], studios: ['اسٹوڈیوز', 'studios'], docs: ['دستاویزات', 'docs'], design: ['ڈیزائن', 'design'], component: ['جزو', 'component'], bench: ['بینچ', 'bench'], finance: ['مالیات', 'finance'], purchasing: ['خریداری', 'khareedari'], audit: ['آڈٹ', 'audit'], log: ['لاگ', 'log'], assistant: ['معاون', 'assistant'], ai: ['اے آئی', 'AI'], pos: ['POS', 'POS'], grn: ['GRN', 'GRN'], csv: ['CSV', 'CSV'], messenger: ['میسنجر', 'messenger'], whatsapp: ['واٹس ایپ', 'WhatsApp'], sms: ['SMS', 'SMS'], email: ['ای میل', 'email'], views: ['ویوز', 'views'], columns: ['کالم', 'columns'], context: ['سیاق', 'context'], results: ['نتائج', 'nataij'], findings: ['نتائج', 'findings'], insight: ['بصیرت', 'insight'], supply: ['سپلائی', 'supply'],
  today: ['آج', 'aaj'], yesterday: ['کل', 'kal'], week: ['ہفتہ', 'hafta'], month: ['مہینہ', 'mahina'], year: ['سال', 'saal'], daily: ['روزانہ', 'rozana'], weekly: ['ہفتہ وار', 'haftawar'], monthly: ['ماہانہ', 'mahana'], morning: ['صبح', 'subah'], afternoon: ['دوپہر', 'dopahar'], evening: ['شام', 'shaam'],
  and: ['اور', 'aur'], or: ['یا', 'ya'], of: ['کا', 'ka'], per: ['فی', 'fi'], all: ['تمام', 'tamam'], none: ['کوئی نہیں', 'koi nahi'], yes: ['ہاں', 'haan'], no: ['نہیں', 'nahi'], on: ['آن', 'on'], off: ['آف', 'off'], the: ['', ''], at: ['پر', 'par'], for: ['کے لیے', 'ke liye'], you: ['آپ', 'aap'], have: ['ہیں', 'hain'], good: ['اچھا', 'acha'],
  alert: ['الرٹ', 'alert'], warning: ['انتباہ', 'warning'], error: ['خرابی', 'kharabi'], success: ['کامیاب', 'kamyab'], information: ['معلومات', 'maloomat'], info: ['معلومات', 'maloomat'], notice: ['نوٹس', 'notice'], important: ['اہم', 'ahem'], critical: ['نازک', 'nazuk'],
  scan: ['اسکین', 'scan'], scanner: ['اسکینر', 'scanner'], keypad: ['کی پیڈ', 'keypad'], keyboard: ['کی بورڈ', 'keyboard'], label: ['لیبل', 'label'], labels: ['لیبلز', 'labels'], language: ['زبان', 'zubaan'], urdu: ['اردو', 'urdu'], english: ['انگریزی', 'angrezi'],
  quotation: ['کوٹیشن', 'quotation'], demand: ['ڈیمانڈ', 'demand'], approval: ['منظوری', 'manzoori'], approvals: ['منظوریاں', 'manzoorian'], commission: ['کمیشن', 'commission'], fee: ['فیس', 'fee'], fees: ['فیس', 'fees'], shipping: ['شپنگ', 'shipping'], packaging: ['پیکنگ', 'packing'],
}
const PHRASES = Object.keys(GLOSSARY).filter((k) => k.includes(' ')).map((k) => ({ key: k, words: k.split(' ') })).sort((a, b) => b.words.length - a.words.length || b.key.length - a.key.length)
const clean = (w: string) => w.toLowerCase().replace(/[^a-z0-9%/\-]/g, '')
const isSeparator = (t: string) => /^[·•\-–—/|&+()%:]+$/.test(t)
const isCode = (t: string) => /\d/.test(t) || (/^[A-Z][A-Z0-9-]{1,}$/.test(t) && t.length <= 6)
const lookup = (c: string) => GLOSSARY[c] ?? GLOSSARY[c.replace(/s$/, '')] ?? GLOSSARY[c.replace(/ies$/, 'y')] ?? GLOSSARY[c.replace(/es$/, '')]

/** Suggest Urdu + Roman Urdu for an English label. Memory (approved overrides for the same English text) wins; then glossary phrases, then words. Codes, numbers and separators pass through unchanged. */
export function suggestTranslation(en: string, memory: Record<string, { en?: string; ur?: string; roman?: string }> = {}): Suggestion {
  const text = en.trim()
  if (!text) return { ur: '', roman: '', confidence: 'low', source: 'none', unknown: [] }
  const mem = Object.values(memory).find((m) => m.en && m.en.trim().toLowerCase() === text.toLowerCase() && m.ur && m.roman)
  if (mem) return { ur: mem.ur!, roman: mem.roman!, confidence: 'high', source: 'memory', unknown: [] }
  const toks = text.split(/\s+/).filter(Boolean)
  const out: ({ ur: string; roman: string; kind: 'hit' | 'pass' | 'unknown' } | null)[] = toks.map(() => null)
  for (const ph of PHRASES) {
    for (let i = 0; i + ph.words.length <= toks.length; i++) {
      if (out.slice(i, i + ph.words.length).some(Boolean)) continue
      if (ph.words.every((w, j) => clean(toks[i + j]!) === w)) { const g = GLOSSARY[ph.key]!; out[i] = { ur: g[0], roman: g[1], kind: 'hit' }; for (let j = 1; j < ph.words.length; j++) out[i + j] = { ur: '', roman: '', kind: 'hit' } }
    }
  }
  const unknown: string[] = []; let hits = 0, words = 0
  toks.forEach((t, i) => {
    if (out[i]) { if (out[i]!.ur || out[i]!.roman) { hits++; words++ } return }
    if (isSeparator(t)) { out[i] = { ur: t, roman: t, kind: 'pass' }; return }
    const c = clean(t)
    if (!c) { out[i] = { ur: t, roman: t, kind: 'pass' }; return }
    if (isCode(t)) { out[i] = { ur: t, roman: t, kind: 'pass' }; return }
    words++
    const g = lookup(c)
    if (g) { hits++; out[i] = { ur: g[0], roman: g[1], kind: 'hit' } } else { unknown.push(t); out[i] = { ur: t, roman: t, kind: 'unknown' } }
  })
  const ratio = words ? hits / words : 1
  const confidence: Suggestion['confidence'] = unknown.length === 0 ? 'high' : ratio >= 0.5 ? 'medium' : 'low'
  const parts = out.filter((o): o is NonNullable<typeof o> => !!o && (o.ur !== '' || o.roman !== ''))
  // Urdu reads right-to-left: reverse the English word order for multi-word labels
  const ur = [...parts].reverse().map((o) => o.ur).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
  const roman = parts.map((o) => o.roman).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
  return { ur, roman, confidence, source: unknown.length === 0 ? 'glossary' : hits ? 'partial' : 'none', unknown }
}
/** Terminology consistency: the same English word translated differently across keys. */
export function findInconsistencies(entries: { key: string; en: string; ur?: string; roman?: string }[]): { en: string; variants: { key: string; ur?: string; roman?: string }[] }[] {
  const by = new Map<string, { key: string; ur?: string; roman?: string }[]>()
  for (const e of entries) { const k = e.en.trim().toLowerCase(); if (!k) continue; by.set(k, [...(by.get(k) ?? []), { key: e.key, ur: e.ur, roman: e.roman }]) }
  const out: { en: string; variants: { key: string; ur?: string; roman?: string }[] }[] = []
  for (const [en, vs] of by) { const urs = new Set(vs.map((v) => v.ur).filter(Boolean)); const rs = new Set(vs.map((v) => v.roman).filter(Boolean)); if (urs.size > 1 || rs.size > 1) out.push({ en, variants: vs }) }
  return out
}
