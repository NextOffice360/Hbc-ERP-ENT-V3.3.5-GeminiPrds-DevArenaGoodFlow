# PRD · Vendor Procurement & Goods Receipt Note (GRN) Specification
**Haseeb Autos ERP (v3.3.5-SOT) — Milestone Specification**  
**Domain:** Sourcing, Vendor Purchasing, Physical Receiving, QC Inspection, Discrepancy Routing & Putaway

---

## 1. Executive Summary & Core Principle

### 1.1 The Fundamental Business Distinction
A common failure in legacy ERP systems is conflating purchasing with warehouse receiving. In Haseeb Autos ERP, the business boundaries are strictly enforced:

$$\mathbf{PO} \neq \mathbf{GRN} \neq \mathbf{Inventory} \neq \mathbf{Supplier\ Invoice}$$

- **Purchase Order (PO):** What our procurement department legally contracted with the supplier to buy.
- **Goods Receipt Note (GRN):** What physically arrived at the warehouse dock and was inspected by receiving staff.
- **Inventory Ledger:** Only accepted, undamaged goods that have passed quality inspection and are available for sale.
- **Supplier Invoice (Bill):** What the supplier claims we owe them financially, verified via 3-way matching.

### 1.2 Separation of Roles & Authority
GRN is **never** processed by the purchasing agent who drafted the PO. It is executed by designated warehouse receiving personnel with clear separation of duties:

| Operational Role | Primary Responsibility | Permissions Required |
|---|---|---|
| **Procurement Officer** | Sourcing, price negotiation, PO creation & supplier transmission | `purchasing.manage` |
| **Gate / Security Staff** | Recording vehicle arrival, delivery truck license plate, and gate pass | `gate.entry` |
| **Warehouse Receiving Officer** | Unloading, physical box counting, piece verification against packing list | `grn.receive` |
| **Quality Inspector** | Product condition verification, defect detection, transit damage reporting | `grn.inspect` |
| **Warehouse Supervisor** | Discrepancy sign-off (short/damaged/excess) and GRN approval | `grn.post` |
| **Inventory System Engine** | Posting accepted stock to specific bins, updating weighted average cost | Automated System |

---

## 2. The 8-Step Physical Warehouse Receiving Workflow

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                    GOODS RECEIVING WORKFLOW (GRN)                                      │
├─────────────────┬──────────────────┬─────────────────┬──────────────────┬──────────────────────────────┤
│ 1. GATE ENTRY   │ 2. RECEIVING BAY │ 3. PO MATCHING  │ 4. PHYSICAL      │ 5. DISCREPANCY CLASSIFICATION│
│ • Carrier Truck │ • Unload pallet  │ • Search PO #   │    COUNTING      │ • Good (Accepted)            │
│   Arrival       │   or cartons     │ • Bilti / ASN   │ • Piece count    │ • Damaged (Quarantine)       │
│ • Gate Pass     │ • Stage at Bay 1 │   Lookup        │ • Barcode scan   │ • Short (Shortage Queue)     │
│   Logged        │                  │                 │                  │ • Excess / Wrong Product     │
└─────────────────┴──────────────────┴─────────────────┴──────────────────┴──────────────────────────────┘
                                                                                         │
                                                                                         ▼
                                                      ┌──────────────────┬───────────────────────────────┐
                                                      │ 6. GRN DRAFT     │ 7. APPROVAL & POSTING         │
                                                      │ • Bill No & OCR  │ • Accepted Qty → Inventory    │
                                                      │ • Landed Costs   │ • Damaged Qty → Quarantine    │
                                                      │   Allocated      │ • Weighted Avg Cost Recalc    │
                                                      └──────────────────┴───────────────────────────────┘
                                                                                         │
                                                                                         ▼
                                                                         ┌───────────────────────────────┐
                                                                         │ 8. WAREHOUSE PUTAWAY          │
                                                                         │ • Scan Bin Location (QR)      │
                                                                         │ • Stock Active for Fulfill    │
                                                                         └───────────────────────────────┘
```

### 2.1 Step 1: Gate Entry & Shipment Arrival
- Delivery truck or freight cargo arrives at the facility gate.
- Gatekeeper records: Delivery Carrier (e.g. Daewoo Cargo, Asia Cargo, Faisal Movers, Vendor Van), Driver Contact, Bilti / Consignment Number, Cartons count.
- **Document:** `Gate Entry Record #GE-XXXXX`.

### 2.2 Step 2: Unloading at Receiving Bay
- Shipment is transferred to physical staging bays (`Bay 1`, `Bay 2`, `Bay 3`).
- Receiving Officer inspects exterior packaging for crushed cartons, moisture damage, or broken seals before unboxing.

### 2.3 Step 3: Purchase Order Lookup & 3-Way Preparation
- Receiving staff opens the PO on their mobile terminal or dock desktop.
- System displays ordered lines, expected pack sizes, and supplier lead agreements.

### 2.4 Step 4: Physical Counting & Barcode Scanning
- Cartons are unboxed. Every line item is counted.
- Continuous barcode scanner verifies EAN-13 / SKU codes against the catalogue.

### 2.5 Step 5: Discrepancy Recording & Classification
Every line item is partitioned into 4 distinct physical categories:
1. **Good (Accepted):** Undamaged, correct specifications, active for stocking.
2. **Damaged in Transit:** Broken glass, dented filters, leaking fluids, crushed packaging.
3. **Short (Missing):** Quantity ordered but absent from shipment.
4. **Excess / Wrong SKU:** Unordered parts or quantities exceeding contract.

#### Standardized Shortage Reason Codes:
- `market_short`: Supplier confirms part is completely unavailable in the national market.
- `vendor_stockout`: Supplier ran out of stock; expected in subsequent dispatch.
- `transit_damage`: Crushed/broken during freight haul.
- `backordered`: Supplier acknowledged and committed to backorder dispatch.

### 2.6 Step 6: Landed Cost Allocation & Supplier Bill
- Freight charges, cargo bilty fees, and local cartage are entered (`landedCost`).
- Freight cost is dynamically spread across received lines based on value or quantity ratio (`policies.inventory.landedCostAllocation`).
- Supplier bill is attached or scanned via OCR (`ocrConfidence` scored).

### 2.7 Step 7: Supervisor Approval & Atomic Ledger Posting
Upon supervisor sign-off, the GRN is posted atomically:
- **Accepted Stock:** Added to physical warehouse inventory (`db.products.stock[branchId] += good`).
- **Damaged Stock:** Diverted to Quarantine / Damaged Location (`wh:damaged`) for supplier return claim.
- **Short Stock:** Automatically routed to the **Short / Missing Items Queue** (`wh:shortages:queue`) for reordering.
- **Costing Engine:** Weighted Average Cost is recalculated:
  $$\text{New Avg Cost} = \frac{(\text{Current Stock} \times \text{Current Avg Cost}) + (\text{Accepted Qty} \times \text{Unit Cost with Landed})}{(\text{Current Stock} + \text{Accepted Qty})}$$
- **Linked Demands:** Automatically checks linked customer demands; updates arrived lines and queues customer WhatsApp notifications.
- **PO Status Update:**
  - If `received + short >= ordered` across all lines: `received`.
  - If unfulfilled items remain open: `partial`.

### 2.8 Step 8: Putaway to Rack & Bin Locations
- Receiving Officer scans the item barcode, then scans the destination Bin QR code (e.g., `Aisle 2 · Rack B · Shelf 04`).
- Physical location is recorded on the product record, making items immediately pickable by warehouse pickers.

---

## 3. Mathematical Reconciliation Model

### 3.1 Real-World PO vs. GRN Audit Example
Supplier: **Indus Auto Parts** · PO: `#PO-3042` · Target: `Central Warehouse (wh)`

| Product Line | PO Qty | Physical Recv | Accepted (Good) | Damaged (Quarantine) | Short Qty | Short Reason | Accounting & Stock Action |
|---|---|---|---|---|---|---|---|
| **MOKEY PRO LED Bulb** | 24 | 23 | 23 | 0 | 1 | `vendor_stockout` | +23 to WH inventory; 1 unit routed to Shortage Queue |
| **Formula1 Metallic Wax** | 12 | 12 | 12 | 0 | 0 | — | +12 to WH inventory; line fulfilled 100% |
| **Freeztone Coolant 3.79L** | 6 | 6 | 5 | 1 | 0 | `transit_damage` | +5 to WH inventory; 1 unit to Quarantine / Debit Claim |
| **Formula1 Dashboard Wax** | 6 | 4 | 4 | 0 | 2 | `market_short` | +4 to WH inventory; 2 units flagged Hot/Market Short |
| **Total Units** | **48** | **45** | **44** | **1** | **3** | — | **+44 Physical Stock · 1 Damaged · 3 Short** |

- **PO Status:** Remains `partial` because 3 units are outstanding.
- **Inventory Ledger:** Increments exactly 44 units into active salable stock.
- **Supplier Payable:** Accrues liability strictly for the 44 accepted units (damaged units require credit note or replacement).
