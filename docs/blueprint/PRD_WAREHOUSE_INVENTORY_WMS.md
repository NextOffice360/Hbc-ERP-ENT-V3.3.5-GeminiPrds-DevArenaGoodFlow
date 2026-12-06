# PRD · Warehouse & Inventory Management (WMS) Specification
**Haseeb Autos ERP (v3.3.5-SOT) — Milestone Specification**  
**Domain:** Multi-Location Inventory, Warehouse Floor, Rack Bins, Wave Picking, QC Packing & Shipping

---

## 1. Executive Summary & Inventory Topology

### 1.1 Multi-Tiered Stock Location Structure
To eliminate inventory confusion across retail shops, distribution vans, and the central depot, Haseeb Autos ERP enforces a hierarchical, multi-location inventory topology:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              INVENTORY TOPOLOGY MATRIX                                 │
├────────────────────┬──────────────────┬─────────────────┬──────────────┬───────────────┤
│ LOCATION           │ TYPE             │ ROLE            │ CUSTODY      │ STATUS        │
├────────────────────┼──────────────────┼─────────────────┼──────────────┼───────────────┤
│ Central Warehouse  │ Main Hub (`wh`)  │ Bulk & Sourcing │ Storekeeper  │ Salable       │
│ Main Shop Counter  │ Retail (`main`)  │ Counter Stock   │ Cashier      │ Salable       │
│ Van Fleet (1..N)   │ Mobile (`van-*`) │ Route Supply    │ Salesman     │ Custody Trans │
│ Packing Staging    │ Dock (`staging`) │ Outgoing Orders │ Packer       │ Allocated     │
│ Quarantine Bay     │ Defect (`defect`)│ Transit Damage  │ QC Inspector │ Unsalable     │
└────────────────────┴──────────────────┴─────────────────┴──────────────┴───────────────┘
```

### 1.2 Physical Sub-Locations (Aisles, Racks, Shelves, Bins)
Inside physical facilities (`Central Warehouse` and `Main Shop`), goods are stored in a coordinate-indexed bin grid:
$$\text{Location Code} = \text{Aisle } [\text{A-Z}] - \text{Rack } [01-99] - \text{Shelf } [A-D] - \text{Bin } [01-20]$$
*Example:* `A-04-B-12` = Aisle A, Rack 04, Shelf B, Bin 12.

### 1.3 Inventory Mathematical State Model
For every product $P$ at location $L$:
$$\text{Free Stock to Sell/Allocate} = \text{Physical On-Hand} - \text{Reserved Quantities}$$

- **Physical On-Hand:** Actual counted units physically resting in the bins or van.
- **Reserved Stock:** Units committed to confirmed customer orders, active marketplace sales, or pending van transfer notes.
- **Incoming Stock:** Units currently on open Purchase Orders that have not yet cleared dock GRN.

---

## 2. Centralized Immutable Inventory Ledger

Every stock change in the ERP must write an immutable record to `db.movements`. Zero silent adjustments are permitted.

| Movement Type | Quantity Sign | Triggering Event | Mandatory References Required |
|---|---|---|---|
| `opening` | $(+)$ | System initialization or initial branch setup | Branch ID, Stock Take Session ID |
| `grn` | $(+)$ | Goods Receipt Note posted at receiving dock | GRN #, PO #, Supplier ID, Unit Cost |
| `adjust` | $(+)$ or $(-)$ | Physical cycle count correction or audit | Reason code, Note, Manager Approval ID |
| `transfer_out`| $(-)$ | Stock departing source warehouse/shop | Transfer Ref, Source Branch, Destination |
| `transfer_in` | $(+)$ | Stock arriving and acknowledged at destination | Transfer Ref, Origin Branch, Received By |
| `van_issue` | $(-)$ | Stock issued to salesman route van | Issue Voucher #, Salesman ID, Van # |
| `dispatch` | $(-)$ | Order leaves dock with courier/driver | Order ID, Carrier, Tracking/CN Number |
| `return` | $(+)$ | Customer RMA inspected as resaleable | RMA ID, Order ID, Condition: Resaleable |
| `scrap` | $(-)$ | Damaged/crushed items written off | Inspection Report #, Photo Proof, Reason |

---

## 3. Warehouse Floor Fulfillment Flow (Tier-1 WMS Standard)

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                              WAREHOUSE FULFILLMENT FLOOR WORKFLOW                                      │
├─────────────────────────┬───────────────────────────┬────────────────────────────┬─────────────────────┤
│ 1. WAVE PICK ALLOCATION │ 2. TWO-COLUMN QC PICKING  │ 3. PACK & SCALE BENCH      │ 4. DISPATCH DOCK    │
│ • Allocated Queue       │ • Expected (Read-Only)    │ • Order-by-Order QC        │ • Carrier Manifest  │
│ • "Load All" or Row Load│ • Picker Verif (EMPTY!)   │ • Box S / M / L / XL       │ • CN Barcode Scan   │
│ • Container Assigned    │ • Top Scanner + Search    │ • Scale Weight Capture     │ • Gated Shift Check │
│ • Rack Walk Sequencing  │ • Strict SKU Match Gate   │ • Packing Slip & Challan   │ • Stock Dispatched  │
└─────────────────────────┴───────────────────────────┴────────────────────────────┴─────────────────────┘
```

### 3.1 Stage 1: Wave Allocation & The Two-Column Split Verification Grid
- **The Core Rule:** The interactive Picker Verification column must start **completely empty** (`verifiedItems = []`).
- **Independent Verification Protocol:**
  1. The picker arrives at the physical rack specified on the Expected Order (e.g., `A-01-02`).
  2. The picker scans the product barcode or uses the top search dropdown list.
  3. **Strict SKU Matching:** The system matches the scanned code against expected order lines.
     - If the code belongs to another order or is wrong: immediate red alert banner (`Scan Rejected: Unallocated item`), error audio (`sfx.error()`), and addition is blocked.
     - If the code matches: system checks current picked vs required.
     - **Over-Picking Protection:** If required quantity is already satisfied, addition is blocked with a warning alert.
     - Otherwise: verified quantity increments, scan audio sounds (`sfx.scan(true)`), and status updates.
  4. **Row-Level Progress:** The expected order row transitions:
     $$\text{Pending } (0/X) \longrightarrow \text{Partial } (Y/X) \longrightarrow \text{Verified } (X/X \text{ with green checkmark})$$
  5. **Completion Gate:** The "Complete Packing & Seal Container" button is strictly locked until 100% of expected items have been physically verified.

### 3.2 Stage 2: Pack & Quality Inspection Bench
1. Order items arrive at the packing bench inside the picking container.
2. Packer inspects condition, folds protective bubble wrap, and places items into shipping box.
3. Box size selected (`Box S`, `Box M`, `Box L`, `Box XL`, `Flyer`).
4. Physical scale reading captured in kilograms (`weightKg`).
5. Packing slip & Delivery Challan printed.
6. Container sealed; order marked `packed`.

### 3.3 Stage 3: Shipping Dock & Carrier Dispatch
1. Packed boxes staged by courier: TCS, Leopards, Trax, PostEx COD, Daraz DEX, or Company Van.
2. Airway Bill (CN#) tracking barcode scanned.
3. System validates that the branch session/shift is open.
4. "Dispatch to Carrier" executed:
   - Atomic inventory movement posted (`type: 'dispatch', qty: -qty`).
   - Stock reservation released (`p.reserved -= qty`).
   - Customer notified with live tracking link.

### 3.4 Stage 4: Delivery Handover & COD Reconciliation
1. Driver or courier delivers parcel to workshop/customer.
2. For COD shipments, collected cash is entered into the system.
3. System automatically creates a `cod_handover` cash movement into the active cashier shift drawer.
4. Digital signature or photo proof of delivery (POD) attached.
5. Order marked `delivered`.
