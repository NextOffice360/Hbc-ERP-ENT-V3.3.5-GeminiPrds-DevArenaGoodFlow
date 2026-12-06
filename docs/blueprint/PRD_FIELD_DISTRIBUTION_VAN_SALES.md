# PRD · Field Distribution & Van Sales Network Specification
**Haseeb Autos ERP (v3.3.5-SOT) — Milestone Specification**  
**Domain:** Mobile Van Inventory, Field Sales, Route Planning, Custody Transfer & Daily Settlement

---

## 1. Executive Summary & Core Business Model

### 1.1 The Van as a Mobile Warehouse Location
In the Pakistani automotive aftermarket, distribution to auto-mechanics, local spare-part retailers, and workshops is conducted via route delivery vans. In Haseeb Autos ERP, **each van is modeled as an independent, mobile stock location** (`branchId: 'van-01'`, `van-02`):

$$\mathbf{Van} \equiv \mathbf{Mobile\ Warehouse\ Stock\ Location}$$

### 1.2 The Golden Rule of Custody Transfer
$$\mathbf{Stock\ Issued\ to\ Van} \neq \mathbf{Stock\ Sold}$$

- Issuing 300 spark plugs to a van does **not** recognize revenue or deduct company assets.
- It is a **custody transfer** from `Central Warehouse` to `Van Stock Location`.
- Inventory remains an active asset on the company balance sheet until the salesman issues a confirmed `Sales Invoice` to a retail shop or workshop.

---

## 2. Van Stock Issue Workflow (Warehouse → Salesman → Van)

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                          VAN STOCK LOADING & ISSUE WORKFLOW                            │
├─────────────────────┬───────────────────┬───────────────────────┬──────────────────────┤
│ 1. ROUTE PLANNING   │ 2. REQUISITION    │ 3. WAREHOUSE PICKING  │ 4. ISSUE & GATE PASS │
│ • Salesman Assigned │ • Stock Demand by │ • Central Warehouse   │ • Stock Issue Note   │
│ • Territory & Shops │   Fast-Moving     │   Stock Reserved      │ • Delivery Challan   │
│ • Daily Sales Target│   Lines           │ • Barcode QC Check    │ • Van Gate Pass      │
└─────────────────────┴───────────────────┴───────────────────────┴──────────────────────┘
                                  │
                                  ▼
                     ┌─────────────────────────┐
                     │ 5. CUSTODY HANDOVER     │
                     │ • Salesman Count Signoff│
                     │ • Van Inventory Active  │
                     └─────────────────────────┘
```

### 2.1 Step 1: Territory & Route Planning
- Salesman assigned to delivery vehicle (e.g. Suzuki Ravi, Toyota HiAce, Shehzore).
- Route scheduled: e.g., *Lahore Montgomery Road → Badami Bagh Auto Market → Mughal Pura*.
- List of registered workshops and retailers in that route sequence.

### 2.2 Step 2: Salesman Stock Requisition
- Salesman submits morning requisition based on route demand (brake pads, oil filters, spark plugs, lubricants).
- **Document:** `Stock Requisition Voucher #SR-XXXXX`.

### 2.3 Step 3: Warehouse Reservation & Picking
- Central Warehouse validates physical availability.
- Stock is reserved (`reserved += qty`), preventing counter sales from depleting van allocations.
- Warehouse pickers pull items from bins, verify codes, and stage them at the loading dock.

### 2.4 Step 4: Stock Issue Voucher, Challan & Gate Pass
- Warehouse supervisor issues the legal movement documents:
  - **Stock Issue Voucher #SIV-XXXXX:** Records custody transfer from `wh` to `van-01`.
  - **Delivery Challan #DC-XXXXX:** Legal transit documentation for police/traffic checkpoints.
  - **Warehouse Gate Pass #GP-XXXXX:** Authorizes security staff to permit the vehicle to exit.

### 2.5 Step 5: Loading & Custody Acknowledgment
- Salesman physically inspects cartons, counts items, and digitally signs acknowledgment.
- System updates stock:
  $$\text{Stock at WH } \downarrow \quad \text{and} \quad \text{Stock at Van Location } \uparrow$$

---

## 3. Daily Field Sales & Transaction Operations

While on the route, the salesman operates the ERP mobile application (offline-first PWA / Capacitor):

### 3.1 Field Sales Transactions
- **Cash Sales:** Immediate counter invoice generated, printed via 58mm Bluetooth thermal mobile printer.
- **Credit Sales (*Udhaar*):** Posted to customer's Khata account with signed digital receipt (validates customer credit limit).
- **Field Collections:** Collecting overdue Khata balances or post-dated cheques (PDC) from previous visits.
- **Customer Returns:** Taking back defective or wrongly ordered parts from retailers (enters van custody).

---

## 4. End-of-Day Reconciliation & Settlement (Daily Settlement)

The Daily Settlement is the **most critical financial and inventory control** in field distribution. It reconciles physical stock, cash collected, credit invoices, and returns:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        END-OF-DAY RECONCILIATION FORMULA                               │
│                                                                                        │
│   Expected Physical Remaining = Stock Issued − Units Sold + Returns − Damaged Items    │
│                                                                                        │
│   Inventory Discrepancy = Physical Counted − Expected Physical Remaining               │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### 4.1 Daily Reconciliation Audit Model (Real-World Case)
Salesman: **Tariq Mehmood** · Vehicle: **Van-01 (Suzuki Ravi - LEB-8812)**

| Metric | Quantity / Amount | Operational Evidence |
|---|---|---|
| **Morning Stock Issued** | 320 units | Confirmed on `#SIV-4012` |
| **Units Sold on Route** | 120 units | Recorded across 18 Field Invoices |
| **Customer Returns Received** | 10 units | 10 resaleable brake pads returned by workshops |
| **Damaged / Leaking Items** | 5 units | 5 coolant bottles damaged in transit |
| **Expected Remaining Stock** | **205 units** | $320 - 120 + 10 - 5 = 205$ |
| **Physical Stock Counted at Dock** | **185 units** | Unloaded and counted by Storekeeper |
| **Stock Discrepancy / Shortage** | **-20 units** | **Unexplained shortage requiring supervisor sign-off** |

### 4.2 Financial Cash & Dues Reconciliation
- **Total Invoiced Value:** Rs 110,000
- **Cash Collected in Hand:** Rs 85,000 (Submitted to cashier, verified against denomination breakdown)
- **Credit Sales Added to Khata:** Rs 25,000 (Detailed by customer ledger accounts)
- **Customer Recovery Collected:** Rs 15,000 (Collected against previous invoices)
- **Total Cash Submitted at Desk:** $\text{Rs } 85,000 + \text{Rs } 15,000 = \text{Rs } 100,000$

### 4.3 Mandatory Settlement Controls
1. **Zero Silent Adjustments:** If physical stock is 185 and expected is 205, the system must **explicitly highlight the 20-unit shortage**. It must NEVER adjust stock silently without an audit log.
2. **Supervisor Investigation:** The shortage requires supervisor sign-off and is charged either to the salesman's security deposit or a discrepancy investigation ledger.
3. **Daily Settlement Sheet:** An immutable `Daily Settlement Sheet #DS-XXXXX` is locked and archived. Even after closure, historical audit logs and correction entries remain permanently viewable.

---

## 5. Comprehensive Module Feature Register

| Submodule | Functional Scope |
|---|---|
| **Salesman Directory** | Staff profiles, route assignments, commission rules, daily sales targets |
| **Van Fleet Registry** | Vehicle registration, driver assignments, capacity limits (kg / volume) |
| **Route Sequencer** | Geo-mapped customer sequence, visit frequency (Daily, Bi-Weekly, Weekly) |
| **Stock Requisition** | Field salesman stock demand generator based on route consumption velocity |
| **Van Stock Ledger** | Real-time product inventory physically resting inside each van |
| **Field Invoicing** | Quick cash/credit sales, bluetooth receipt printing, tax calculations |
| **Khata Collection** | On-the-spot recovery of customer dues, PDC receipt capture |
| **Returns & Claims** | Segregated handling: customer returns vs damaged transit claims |
| **Daily Settlement Desk** | Unified end-of-day stock count, cash handover, and shortage audit |
