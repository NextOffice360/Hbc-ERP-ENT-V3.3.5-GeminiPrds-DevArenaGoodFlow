#!/usr/bin/env python3
"""
Build src/data/seed.json from the owner's exported desktop POS CSVs.

Sources (copied into data-sources/):
  - HaseebAutos Real-Product list.csv                        -> product master (legacy "product list2.csv")
  - Products-Barcodes and Vendors alternative Sku Codes.csv  -> multi-barcode child list (legacy "barcodes.csv")
  - items-2026-09-18.csv                                     -> real stock + rack for the first 100 items

Rules:
  * Barcodes are ALWAYS kept as text (never parsed as numbers) to prevent scientific-notation corruption.
  * Source prices are never "fixed"; anomalies are flagged so the Owner sees them in Data Health.
  * Demo entities (customers, orders, sales, POs, shifts) are generated deterministically (seeded RNG)
    and tagged demo=True so they can be wiped from the Power Panel with one click.
  * All timestamps are stored as negative millisecond offsets from "now" (tsOffset) and resolved at load.
"""
import csv, json, os, random, re, hashlib, math

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'data-sources')
OUT = os.path.join(ROOT, 'public', 'seed.json')
R = random.Random(3355)
DAY = 86400000

def load(name):
    with open(os.path.join(SRC, name), encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))

def num(x):
    try:
        return float(str(x).replace(',', '').strip() or 0)
    except ValueError:
        return 0.0

def clean(s):
    return re.sub(r'\s+', ' ', (s or '')).strip()

def h(s, mod):
    return int(hashlib.md5(s.encode()).hexdigest(), 16) % mod

P = load('HaseebAutos Real-Product list.csv')
B = load('Products-Barcodes and Vendors alternative Sku Codes.csv')
I = load('items-2026-09-18.csv')

BC_COLS = ['Customer SKU Code 1', 'Customer SKU Code 2', 'Customer SKU Code 3', 'Customer SKU Code 4', 'Customer SKU Code 5']
bmap = {r['Product Code'].strip(): r for r in B}
imap = {r['Code'].strip(): r for r in I}

report = {
    'sourceFiles': ['HaseebAutos Real-Product list.csv', 'Products-Barcodes and Vendors alternative Sku Codes.csv', 'items-2026-09-18.csv'],
    'productRows': len(P), 'barcodeRows': len(B), 'stockRows': len(I),
    'skippedBlankRows': 0, 'imported': 0,
    'wholesaleAboveRetail': 0, 'costAboveWholesale': 0, 'zeroPrice': 0, 'incompleteName': 0,
    'missingBarcode': 0, 'withBarcode': 0, 'multiBarcode': 0,
    'orphanBarcodeCodes': [], 'realStockRows': 0, 'demoStockRows': 0,
    'suppliersFound': [], 'brandsFound': 0, 'categoriesFound': 0,
}

FIT_TOKENS = [
    ('CD70', ['CD70', 'CD 70']), ('CG125', ['CG125', 'CG 125']), ('CD125', ['CD125']), ('YBR125', ['YBR']),
    ('Suzuki', ['SUZUKI']), ('Toyota', ['TOYOTA']), ('Honda', ['HONDA']), ('FAW', ['FAW']), ('Mehran', ['MEHRAN']),
    ('Cultus', ['CULTUS']), ('Alto', ['ALTO']), ('Civic', ['CIVIC']), ('City', [' CITY']), ('Corolla', ['COROLLA']),
    ('Wagon R', ['WAGON']), ('KZ30', ['KZ30']), ('Hilux', ['HILUX']), ('Vitz', ['VITZ']), ('Prius', ['PRIUS']),
]

def fitment(r):
    name = (r['Product Name'] + ' ' + r['Model']).upper()
    out = []
    for label, toks in FIT_TOKENS:
        if any(t in name for t in toks):
            out.append(label)
    if r['Category'] == 'Motor Cycle' and not out:
        out.append('Motorcycle')
    if r['Category'] == 'Cars' and not out:
        out.append('Car (General)')
    if not out:
        out.append('Universal')
    return out

LINE_RACK = {'Car Care': 'A', 'IGNITION': 'B', 'Perfumes / Fragrances': 'C', 'Electric Wire DC': 'D',
             'LED Lights': 'E', 'SPRAY PAINT': 'F', 'CAR GADGETS': 'G', 'General': 'G', 'General Electrical': 'G', 'PAINT': 'F'}

products = []
seen = set()
for r in P:
    code = clean(r['Product Code'])
    if not code:
        report['skippedBlankRows'] += 1
        continue
    if code in seen:
        continue
    seen.add(code)
    cost, ws, rt = num(r['Cost Price']), num(r['Wholesale Price']), num(r['Retail Price'])
    name = clean(r['Product Name'])
    flags = []
    if rt > 0 and ws > rt:
        flags.append('wholesale_gt_retail'); report['wholesaleAboveRetail'] += 1
    if ws > 0 and cost > ws:
        flags.append('cost_gt_wholesale'); report['costAboveWholesale'] += 1
    if rt == 0 or cost == 0:
        flags.append('zero_price'); report['zeroPrice'] += 1
    if len(name) < 4:
        flags.append('incomplete'); report['incompleteName'] += 1
    brow = bmap.get(code)
    barcodes = []
    if brow:
        for k in BC_COLS:
            v = clean(brow.get(k, ''))
            if v and v not in barcodes:
                barcodes.append(v)
    legacy = clean(r.get('Barcode Customer SKU Code 1', ''))
    if legacy and legacy not in barcodes:
        barcodes.insert(0, legacy)
    if not barcodes:
        flags.append('no_barcode'); report['missingBarcode'] += 1
    else:
        report['withBarcode'] += 1
        if len(barcodes) > 1:
            report['multiBarcode'] += 1
    pack = int(num(r['Conversion Factor'])) or 1
    irow = imap.get(code)
    line = clean(r['Line Item'])
    rack_prefix = LINE_RACK.get(line, 'H')
    if irow:
        rack = clean(irow['Rack']); stock_main = int(num(irow['Stock'])); stock_src = 'csv'
        report['realStockRows'] += 1
    else:
        rack = f"{rack_prefix}{1 + h(code + 'rack', 12)}"
        roll = h(code + 'stock', 100)
        stock_main = 0 if roll < 12 else (1 + h(code + 's2', 4) if roll < 27 else 5 + h(code + 's3', 56))
        stock_src = 'demo'
        report['demoStockRows'] += 1
    stock_wh = 0 if h(code + 'wh', 100) < 20 else 6 + h(code + 'wh2', 54)
    stock_b2 = 0 if h(code + 'b2', 100) < 35 else 1 + h(code + 'b22', 18)
    competitor = None
    if h(code + 'comp', 100) < 40 and rt > 0:
        competitor = round(rt * (0.9 + h(code + 'comp2', 22) / 100))
    products.append({
        'sku': code, 'name': name or code, 'lineItem': line, 'category': clean(r['Category']), 'subCategory': clean(r['Sub Category']),
        'group': clean(r['Product Group']), 'brand': clean(r['Brand']), 'model': clean(r['Model']), 'madeIn': clean(r['Made in']),
        'supplier': clean(r['Supplier']), 'size': clean(r['Size']), 'color': clean(r['Color']), 'costType': clean(r['Cost Type']) or 'Fixed',
        'unit': 'Piece', 'packSize': pack, 'cost': cost, 'wholesale': ws, 'retail': rt,
        'legacyProfitPct': num(r['Profit(%)']), 'legacyDifference': num(r['Difference']),
        'barcodes': barcodes, 'rack': rack, 'status': 'DRAFT' if 'incomplete' in flags else 'ACTIVE',
        'stockSource': stock_src, 'fitment': fitment(r), 'competitorPrice': competitor, 'flags': flags,
        'stock': {'main': stock_main, 'wh': stock_wh, 'b2': stock_b2},
        'reorderLevel': 5 if rt < 1000 else 3, 'minOrderQty': pack if pack > 1 else 6,
    })
report['imported'] = len(products)
report['orphanBarcodeCodes'] = sorted(set(bmap) - seen)
report['suppliersFound'] = sorted({p['supplier'] for p in products if p['supplier']})
report['brandsFound'] = len({p['brand'] for p in products if p['brand']})
report['categoriesFound'] = len({p['category'] for p in products if p['category']})

# Interchangeable / alternate parts: same category+subCategory, nearest retail price, max 4
by_group = {}
for p in products:
    by_group.setdefault((p['category'], p['subCategory']), []).append(p)
for p in products:
    grp = [q for q in by_group[(p['category'], p['subCategory'])] if q['sku'] != p['sku'] and q['retail'] > 0]
    grp.sort(key=lambda q: abs(q['retail'] - p['retail']))
    p['alternates'] = [q['sku'] for q in grp[:4]]

# ---------- Branches ----------
branches = [
    {'id': 'main', 'name': 'Main Shop', 'nameUr': 'مین شاپ', 'type': 'shop', 'short': 'MAIN'},
    {'id': 'wh', 'name': 'Central Warehouse', 'nameUr': 'سینٹرل گودام', 'type': 'warehouse', 'short': 'WH'},
    {'id': 'b2', 'name': 'Wholesale Counter', 'nameUr': 'ہول سیل کاؤنٹر', 'type': 'shop', 'short': 'WSC'},
]

# ---------- Suppliers ----------
sup_meta = {
    'Ahsan Traders': ('Lahore', 3), 'Lasani Decoration': ('Lahore', 2), 'MZ AUTO TRADERS': ('Gujranwala', 4),
    'Ahsan Sattar Auto Traders (OLD)': ('Lahore', 7), 'Anas Autos': ('Karachi', 6), 'Honda Atlas': ('Lahore', 10), 'CASTA AUTO (KHI)': ('Karachi', 8),
}
suppliers = []
for i, s in enumerate(report['suppliersFound']):
    city, lead = sup_meta.get(s, ('Lahore', 5))
    cnt = sum(1 for p in products if p['supplier'] == s)
    suppliers.append({'id': f'SUP-{i + 1:03d}', 'name': s, 'city': city, 'leadDays': lead, 'skuCount': cnt,
                      'phone': f"03{R.randint(0, 4)}{R.randint(0, 9)}-{R.randint(1000000, 9999999)}", 'payable': R.choice([0, 0, 18500, 42300, 125000, 76400]),
                      'terms': R.choice(['Cash', 'Net 15', 'Net 30']), 'demo': True, 'status': 'inactive' if '(OLD)' in s else 'active'})
sup_by_name = {s['name']: s for s in suppliers}

# ---------- Customers ----------
FIRST = ['Ahmed', 'Bilal', 'Usman', 'Hamza', 'Faisal', 'Imran', 'Kashif', 'Nadeem', 'Rizwan', 'Saad', 'Tariq', 'Waqas', 'Zubair', 'Adeel', 'Farhan', 'Junaid', 'Noman', 'Shahid', 'Yasir', 'Asad', 'Ayesha', 'Fatima', 'Sana', 'Hira', 'Maryam']
LAST = ['Khan', 'Malik', 'Butt', 'Sheikh', 'Chaudhry', 'Raza', 'Qureshi', 'Siddiqui', 'Awan', 'Mirza', 'Baig', 'Gill', 'Dar', 'Hashmi']
CITIES = ['Lahore', 'Lahore', 'Lahore', 'Karachi', 'Faisalabad', 'Gujranwala', 'Sialkot', 'Multan', 'Rawalpindi', 'Sheikhupura', 'Kasur', 'Okara']
VEH = ['Suzuki Mehran 2012', 'Toyota Corolla 2018', 'Honda City 2016', 'Suzuki Cultus 2020', 'Honda Civic 2019', 'Suzuki Alto 2022', 'Toyota Vitz 2015', 'Honda CD70', 'Honda CG125', 'Suzuki Wagon R 2021', 'Toyota Hilux 2017', 'KIA Sportage 2021']
customers = []
def phone():
    return f"03{R.choice([0, 1, 2, 3, 4])}{R.randint(0, 9)}-{R.randint(1000000, 9999999)}"
cid = 1
def add_customer(ctype, name=None, company=None):
    global cid
    nm = name or f"{R.choice(FIRST)} {R.choice(LAST)}"
    c = {'id': f'CUS-{cid:04d}', 'name': nm, 'company': company, 'phone': phone(), 'type': ctype, 'city': R.choice(CITIES),
         'vehicle': R.choice(VEH) if ctype in ('retail', 'vip') else None, 'khataBalance': 0, 'creditLimit': 0,
         'aging': {'b0': 0, 'b31': 0, 'b61': 0, 'b90': 0}, 'loyaltyPoints': R.randint(0, 1800) if ctype != 'wholesale' else 0,
         'lastSold': {}, 'demo': True, 'createdOffset': -R.randint(30, 700) * DAY, 'atl': R.random() < 0.6}
    if ctype == 'wholesale':
        c['creditLimit'] = R.choice([100000, 150000, 250000, 500000])
        buckets = [R.randint(0, 60000), R.randint(0, 40000), R.randint(0, 25000), R.choice([0, 0, R.randint(5000, 45000)])]
        c['aging'] = dict(zip(['b0', 'b31', 'b61', 'b90'], buckets))
        c['khataBalance'] = sum(buckets)
    if ctype == 'mechanic':
        c['referralCode'] = f"MECH-{cid:03d}"; c['commissionPct'] = R.choice([2, 3, 5]); c['pendingCommission'] = R.randint(0, 6500)
    cid += 1
    customers.append(c)
    return c
walkin = {'id': 'CUS-0000', 'name': 'Walk-in Customer', 'company': None, 'phone': '', 'type': 'retail', 'city': '', 'vehicle': None, 'khataBalance': 0, 'creditLimit': 0,
          'aging': {'b0': 0, 'b31': 0, 'b61': 0, 'b90': 0}, 'loyaltyPoints': 0, 'lastSold': {}, 'demo': False, 'createdOffset': -900 * DAY, 'atl': False}
customers.append(walkin)
DEALERS = ['Al-Madina Autos', 'Bismillah Auto Store', 'Pak Auto Parts', 'Rehman Traders', 'City Motors Spare', 'Friends Auto Decor', 'Noor Auto Accessories', 'Al-Karam Auto Parts', 'Punjab Auto Centre', 'Superior Autos', 'Data Auto Store', 'Mian Brothers Autos']
for d in DEALERS:
    add_customer('wholesale', company=d)
for _ in range(16):
    add_customer('retail')
for _ in range(5):
    add_customer('vip')
MECH = ['Ustad Rafiq (Garage)', 'Shahbaz Motor Works', 'Ali Denting & Painting', 'Nasir Auto Electrician', 'Bhatti Car Service']
for m in MECH:
    add_customer('mechanic', name=m)

# ---------- Sales history (last 30 days) ----------
sellable = [p for p in products if p['retail'] > 0 and p['status'] == 'ACTIVE']
weights = [3 if p['lineItem'] == 'Car Care' else 2 if p['lineItem'] in ('IGNITION', 'Perfumes / Fragrances') else 1 for p in sellable]
METHODS = ['cash'] * 55 + ['jazzcash'] * 12 + ['easypaisa'] * 10 + ['card'] * 8 + ['raast'] * 5 + ['khata'] * 10
users = ['Ali Raza (Cashier / Salesman)', 'Bilal Ahmed (Cashier / Salesman)', 'Hassan Owner']
sales, movements, shifts = [], [], []
seq = 0
wholesale_customers = [c for c in customers if c['type'] == 'wholesale']
retail_customers = [c for c in customers if c['type'] in ('retail', 'vip')]
for day in range(30, -1, -1):
    n_sales = R.randint(4, 10) if day > 0 else R.randint(2, 4)
    day_base = -day * DAY
    opening = 5000
    for _ in range(n_sales):
        seq += 1
        minute = R.randint(10 * 60, 21 * 60) if day > 0 else R.randint(10 * 60, 13 * 60)
        ts = day_base + minute * 60000 - 22 * 3600000  # anchor roughly to a 10:00-21:00 working day
        is_ws = R.random() < 0.22
        cust = R.choice(wholesale_customers) if is_ws else (walkin if R.random() < 0.6 else R.choice(retail_customers))
        n_lines = R.randint(1, 6) if is_ws else R.randint(1, 3)
        lines = []
        for p in R.choices(sellable, weights=weights, k=n_lines):
            qty = R.randint(2, 12) if is_ws else R.randint(1, 2)
            tier = 'wholesale' if is_ws else ('vip' if cust['type'] == 'vip' else 'retail')
            base = p['wholesale'] if tier == 'wholesale' and 0 < p['wholesale'] < p['retail'] else p['retail']
            price = round(base * (0.95 if tier == 'vip' else 1))
            lines.append({'sku': p['sku'], 'name': p['name'], 'qty': qty, 'price': price, 'cost': p['cost'], 'priceTier': tier, 'discount': 0})
            cust['lastSold'][p['sku']] = price
        subtotal = sum(l['qty'] * l['price'] for l in lines)
        discount = R.choice([0, 0, 0, round(subtotal * 0.03)])
        total = subtotal - discount
        if is_ws and R.random() < 0.5:
            payments = [{'method': 'khata', 'amount': total}]
        elif total > 6000 and R.random() < 0.3:
            a = round(total * R.choice([0.4, 0.5, 0.6]))
            payments = [{'method': 'cash', 'amount': a}, {'method': R.choice(['jazzcash', 'easypaisa', 'card']), 'amount': total - a}]
        else:
            m = R.choice([x for x in METHODS if x != 'khata'])
            payments = [{'method': m, 'amount': total}]
        sid = f"INV-{seq:05d}"
        sales.append({'id': sid, 'tsOffset': ts, 'branchId': 'main', 'shiftId': f"SH-{30 - day:03d}", 'customerId': cust['id'], 'customerName': cust['company'] or cust['name'],
                      'lines': lines, 'subtotal': subtotal, 'discount': discount, 'tax': 0, 'total': total, 'payments': payments,
                      'user': R.choice(users[:2]), 'offline': False, 'demo': True, 'status': 'completed'})
        for l in lines:
            movements.append({'id': f"MV-{len(movements) + 1:05d}", 'tsOffset': ts, 'sku': l['sku'], 'branchId': 'main', 'type': 'sale', 'qty': -l['qty'], 'ref': sid, 'user': 'POS', 'reason': 'Counter sale'})
    if day > 0:
        day_sales = [s for s in sales if s['shiftId'] == f"SH-{30 - day:03d}"]
        by_m = {}
        for s in day_sales:
            for pm in s['payments']:
                by_m[pm['method']] = by_m.get(pm['method'], 0) + pm['amount']
        expenses = R.choice([0, 500, 1200, 2500])
        expected_cash = opening + by_m.get('cash', 0) - expenses
        variance = R.choice([0, 0, 0, -100, 50, -250])
        shifts.append({'id': f"SH-{30 - day:03d}", 'branchId': 'main', 'openedOffset': day_base - 22 * 3600000 + 9.5 * 3600000, 'closedOffset': day_base - 22 * 3600000 + 21.5 * 3600000,
                       'openedBy': users[2], 'closedBy': users[2], 'openingFloat': opening, 'status': 'closed', 'totalsByMethod': by_m, 'expenses': expenses,
                       'expectedCash': expected_cash, 'countedCash': expected_cash + variance, 'variance': variance, 'salesCount': len(day_sales), 'demo': True,
                       'approvedBy': users[2] if variance else None})

# ---------- Orders across channels ----------
CHANNELS = ['POS', 'Storefront', 'Wholesale', 'Field', 'Daraz', 'WooCommerce', 'Shopify', 'Amazon', 'PakWheels', 'OLX']
CH_W = [4, 6, 6, 4, 10, 4, 3, 1, 2, 2]
STAGES = ['new', 'verified', 'allocated', 'warehouse', 'packed', 'dispatched', 'delivered', 'rma']
ST_W = [8, 5, 4, 5, 4, 4, 9, 2]
orders = []
for i in range(42):
    ch = R.choices(CHANNELS, weights=CH_W)[0]
    stage = R.choices(STAGES, weights=ST_W)[0]
    created = -R.randint(0, 12) * DAY - R.randint(0, 20) * 3600000
    is_ws = ch in ('Wholesale', 'Field')
    cust = R.choice(wholesale_customers) if is_ws else R.choice(retail_customers)
    lines = []
    for p in R.choices(sellable, weights=weights, k=R.randint(1, 7 if is_ws else 3)):
        qty = R.randint(3, 24) if is_ws else R.randint(1, 3)
        price = p['wholesale'] if is_ws and 0 < p['wholesale'] < p['retail'] else p['retail']
        lines.append({'sku': p['sku'], 'name': p['name'], 'qty': qty, 'price': price, 'picked': qty if STAGES.index(stage) >= 4 else 0, 'packed': STAGES.index(stage) >= 4, 'rack': p['rack']})
    total = sum(l['qty'] * l['price'] for l in lines)
    hist = []
    for s in STAGES[:STAGES.index(stage) + 1]:
        if s == 'rma' and stage != 'rma':
            continue
        hist.append({'stage': s, 'tsOffset': created + len(hist) * R.randint(1, 9) * 3600000, 'user': R.choice(['Ali Raza', 'Hamid (Warehouse / Storekeeper)', 'Saleem (Delivery Driver)', 'System'])})
    pay = 'credit' if is_ws else R.choice(['paid', 'paid', 'cod', 'pending'])
    orders.append({'id': f"ORD-{2600 + i}", 'channel': ch, 'customerId': cust['id'], 'customerName': cust['company'] or cust['name'], 'phone': cust['phone'], 'city': cust['city'],
                   'stage': stage, 'lines': lines, 'total': total, 'createdOffset': created, 'branchId': 'wh' if ch not in ('POS',) else 'main',
                   'paymentStatus': pay, 'history': hist, 'demo': True, 'externalRef': f"{ch[:3].upper()}-{R.randint(100000, 999999)}" if ch not in ('POS', 'Wholesale', 'Field') else None,
                   'courier': R.choice(['TCS', 'Leopards', 'M&P', 'Daraz DEX', 'Self']) if STAGES.index(stage) >= 5 else None, 'priority': R.random() < 0.15})

# ---------- Customer demands ----------
demands = []
CUSTOM_PARTS = [('Suzuki Mehran tail light assembly (right)', 'Suzuki Mehran 2012', 1800), ('Corolla 2018 side mirror cover (chrome)', 'Toyota Corolla 2018', 3500),
                ('Honda City 2016 cabin air filter', 'Honda City 2016', 1200), ('Alto 2022 floor mats set (7D)', 'Suzuki Alto 2022', 6500), ('Civic 2019 wiper blades pair', 'Honda Civic 2019', 2200)]
for i in range(9):
    cust = R.choice(retail_customers + wholesale_customers)
    lines = []
    for p in R.sample(sellable, R.randint(1, 4)):
        lines.append({'sku': p['sku'], 'name': p['name'], 'qty': R.randint(1, 12), 'custom': False, 'targetPrice': None, 'vehicle': None})
    if R.random() < 0.6:
        nm, veh, tp = R.choice(CUSTOM_PARTS)
        lines.append({'sku': None, 'name': nm, 'qty': R.randint(1, 2), 'custom': True, 'targetPrice': tp, 'vehicle': veh})
    status = R.choice(['open', 'open', 'open', 'ordered', 'arrived', 'fulfilled'])
    demands.append({'id': f"DMD-{120 + i}", 'customerId': cust['id'], 'customerName': cust['company'] or cust['name'], 'phone': cust['phone'], 'createdOffset': -R.randint(0, 9) * DAY,
                    'status': status, 'lines': lines, 'advance': R.choice([0, 0, 500, 1000, 2000]), 'demo': True, 'notifyWhatsApp': True})

# ---------- Purchase orders + GRNs ----------
pos, grns = [], []
po_status = ['draft', 'sent', 'accepted', 'partial', 'received', 'sent']
for i, st in enumerate(po_status):
    sup = R.choice([s for s in suppliers if s['status'] == 'active'])
    cands = [p for p in products if p['supplier'] == sup['name'] and p['cost'] > 0] or sellable
    lines = []
    for p in R.sample(cands, min(len(cands), R.randint(3, 9))):
        qty = R.choice([6, 12, 12, 24, 36])
        rec = qty if st == 'received' else (R.randint(0, qty) if st == 'partial' else 0)
        short = (qty - rec) if st == 'partial' and R.random() < 0.5 else 0
        dmg = R.choice([0, 0, 0, 1]) if st in ('partial', 'received') else 0
        lines.append({'sku': p['sku'], 'name': p['name'], 'qty': qty, 'cost': p['cost'], 'received': rec, 'short': short, 'damaged': dmg})
    po = {'id': f"PO-{3040 + i}", 'supplierId': sup['id'], 'supplierName': sup['name'], 'status': st, 'lines': lines, 'createdOffset': -R.randint(0, 10) * DAY,
          'etaOffset': R.randint(1, 7) * DAY, 'demandIds': [d['id'] for d in demands if d['status'] == 'ordered'][:1] if i == 1 else [], 'branchId': 'wh', 'demo': True,
          'total': sum(l['qty'] * l['cost'] for l in lines)}
    pos.append(po)
    if st in ('partial', 'received'):
        grn = {'id': f"GRN-{510 + len(grns)}", 'poId': po['id'], 'supplierName': sup['name'], 'tsOffset': po['createdOffset'] + 2 * DAY, 'branchId': 'wh',
               'lines': [{'sku': l['sku'], 'name': l['name'], 'ordered': l['qty'], 'good': l['received'], 'short': l['short'], 'damaged': l['damaged']} for l in lines],
               'user': 'Hamid (Warehouse / Storekeeper)', 'demo': True, 'billNo': f"SB-{R.randint(1000, 9999)}", 'ocrConfidence': R.choice([0.91, 0.96, 0.88])}
        grns.append(grn)
        for l in lines:
            if l['received']:
                movements.append({'id': f"MV-{len(movements) + 1:05d}", 'tsOffset': grn['tsOffset'], 'sku': l['sku'], 'branchId': 'wh', 'type': 'grn', 'qty': l['received'], 'ref': grn['id'], 'user': grn['user'], 'reason': 'Goods Receipt'})

# incoming qty = open PO qty per sku
for p in products:
    inc = 0
    for po in pos:
        if po['status'] in ('sent', 'accepted', 'partial'):
            for l in po['lines']:
                if l['sku'] == p['sku']:
                    inc += l['qty'] - l['received']
    p['incoming'] = inc
    res = 0
    for o in orders:
        if o['stage'] in ('verified', 'allocated', 'warehouse', 'packed'):
            for l in o['lines']:
                if l['sku'] == p['sku']:
                    res += l['qty']
    p['reserved'] = res

# a few adjustment/transfer movements for richness
for p in R.sample(sellable, 25):
    t = R.choice(['adjust', 'transfer_in', 'transfer_out', 'return'])
    movements.append({'id': f"MV-{len(movements) + 1:05d}", 'tsOffset': -R.randint(1, 20) * DAY, 'sku': p['sku'], 'branchId': R.choice(['main', 'wh']), 'type': t,
                      'qty': R.randint(1, 6) * (1 if t in ('adjust', 'transfer_in', 'return') else -1), 'ref': f"{'ADJ' if t == 'adjust' else 'TRF' if 'transfer' in t else 'RMA'}-{R.randint(100, 999)}",
                      'user': 'Hassan Owner', 'reason': R.choice(['Stock count correction', 'Branch transfer', 'Customer return — resaleable', 'Damaged in storage'])})

# Approvals inbox, notifications
approvals = [
    {'id': 'APR-01', 'type': 'discount_override', 'title': 'Discount 12% on INV draft (Bismillah Auto Store)', 'by': 'Ali Raza (Cashier / Salesman)', 'amount': 4800, 'tsOffset': -2 * 3600000, 'status': 'pending'},
    {'id': 'APR-02', 'type': 'shift_variance', 'title': 'Shift SH-029 cash variance −250', 'by': 'Bilal Ahmed (Cashier / Salesman)', 'amount': -250, 'tsOffset': -1 * DAY, 'status': 'pending'},
    {'id': 'APR-03', 'type': 'khata_limit', 'title': 'Khata over limit: Rehman Traders', 'by': 'Field Salesman App', 'amount': 27500, 'tsOffset': -5 * 3600000, 'status': 'pending'},
    {'id': 'APR-04', 'type': 'po_draft', 'title': 'AI Bulk PO draft ready (3 vendors, 27 lines)', 'by': 'AI Agent: Reorder', 'amount': 184200, 'tsOffset': -40 * 60000, 'status': 'pending'},
    {'id': 'APR-05', 'type': 'return', 'title': 'Return & Inspection RMA ORD-2614 (2 items)', 'by': 'Support Agent', 'amount': 2650, 'tsOffset': -3 * DAY, 'status': 'pending'},
]

seed = {
    'version': '3.3.5-SOT',
    'builtFrom': report['sourceFiles'],
    'importReport': report,
    'branches': branches, 'suppliers': suppliers, 'products': products, 'customers': customers,
    'sales': sales, 'movements': movements, 'shifts': shifts, 'orders': orders, 'demands': demands, 'purchaseOrders': pos, 'grns': grns, 'approvals': approvals,
}
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(seed, f, ensure_ascii=False, separators=(',', ':'))
print(f"seed.json written: {os.path.getsize(OUT) / 1024:.0f} KB")
print(json.dumps({k: v for k, v in report.items() if k != 'orphanBarcodeCodes'}, indent=1))
print('orphan barcode codes:', len(report['orphanBarcodeCodes']))
print('products', len(products), 'customers', len(customers), 'sales', len(sales), 'orders', len(orders), 'movements', len(movements), 'POs', len(pos), 'GRNs', len(grns))
