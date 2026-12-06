# Master PRD · Haseeb Autos ERP (v3.3.5-SOT)
**Comprehensive Enterprise Product Requirements Document**  
**Revision:** 2026-12-05 (Reconciled with Master Directive & Operational Blueprint)  
**Status:** Approved & Living Single Source of Truth

---

## 1. Product Vision & Core Architectural Philosophy

### 1.1 The Enterprise Vision
Haseeb Autos ERP (v3.3.5-SOT) is an enterprise-grade automotive aftermarket Retail, Wholesale, Warehouse, Sourcing, and E-Commerce Distribution ERP designed for multi-branch, multi-nature automotive businesses in Pakistan.

### 1.2 Five Mandatory Architectural Guardrails
1. **Single Source of Truth:** One canonical record for every product, order, balance, and inventory movement. Zero duplicate records or uncoordinated caches.
2. **Strict Document Lineage:** Every operational transaction produces an authentic, traceable business document. No silent status flips.
3. **Centralized Immutable Inventory Ledger:** Physical stock changes strictly through auditable `db.movements` records (`opening`, `grn`, `van_issue`, `transfer_out`, `transfer_in`, `dispatch`, `return`, `adjust`, `scrap`).
4. **Owner Freedom with Zero-Code Control:** The business owner configures workflows, modules, custom fields, document templates, and pricing rules through visual administrative interfaces without developer dependency.
5. **Operational Accountability & Session Gating:** No user may execute financial or inventory transactions without an authorized user context, assigned branch, and active operational shift.

---

## 2. Order Management Architecture (Four Primary Order Categories)

To prevent cross-functional ambiguity, the ERP maintains strict operational isolation between 4 distinct order categories:

| Dimension | 1. Customer Demand (`#CD`) | 2. Purchase Order (`#PO`) | 3. Sales Order (`#SO` / `#INV`) | 4. Marketplace Order (`#MKT`) |
|---|---|---|---|---|
| **Originating Party** | Walk-in Customer / WhatsApp / Portal | Procurement Department | Counter Cashier / Sales Rep | Daraz / Shopify / Amazon Buyer |
| **Business Objective** | Record unstocked sourcing part requirement | Legally purchase stock from vendor | Sell available company inventory | Fulfill online e-commerce sale |
| **Inventory Impact** | Zero immediate movement | Increments `incoming` units | Deducts physical inventory | Strictly reserves warehouse stock |
| **Financial Impact** | Advance token deposit (*Bayana*) | Accounts Payable liability | Revenue & Cash / Receivable | Escrow / Marketplace payout |
| **Fulfillment Mode** | Sourced then delivered/collected | Received at dock via GRN | Immediate counter or delivery | Packaged and dispatched via courier |

---

## 3. Five Mandatory Operational Workflows

### Workflow A: Customer Demand → Procurement → GRN → Inventory → Customer Fulfillment
1. **Demand Capture:** Customer requests part at counter, via WhatsApp, or through online portal. Advance token (*Bayana*) recorded. Document: `#CD-XXXXX`.
2. **Verification:** System screens all company warehouses (`wh`, `main`, `van-*`). Evaluated as `Available`, `Partially Available`, or `Market Short`.
3. **Purchase Requisition (PR):** Unstocked items consolidated into vendor sourcing engine.
4. **Purchase Order (PO):** Vendor selected, prices locked, and PO issued (`#PO-XXXXX`) carrying linked demand references.
5. **Dock Receiving (GRN):** Vendor delivers goods. Warehouse receiving staff physically counts items, isolates discrepancies, and posts `#GRN-XXXXX`.
6. **Stock Allocation:** Accepted units update physical inventory and are immediately locked/reserved for the customer demand.
7. **Customer Notification:** Automated WhatsApp alert queued to waiting customer.
8. **Fulfillment:** Customer collects at counter (Sales Invoice generated, advance credited) OR warehouse dispatches via courier (Pick List → Packing Slip → Delivery Challan).

### Workflow B: Marketplace Order → Stock Allocation → Picking → Packing → Dispatch
1. **Order Import:** Ingested via API/webhook from Daraz, Shopify, or WooCommerce with channel origin badge.
2. **Verification & Allocation:** Existing warehouse inventory verified and immediately reserved (`p.reserved += qty`). **Rule: Zero automatic PO creation for marketplace orders.**
3. **Wave Picking:** Order loaded into warehouse floor pick list sorted by rack sequence (`A-01` → `B-02`).
4. **QC Packing Bench:** Barcode scan verification into shipping box, scale weight capture (`weightKg`), and packing slip print.
5. **Shipping Dock:** Carrier assigned (TCS, Leopards, Trax, DEX), tracking barcode scanned, and dispatch movement executed.
6. **Marketplace Reconciliation:** Settlement payout reconciled against commission and shipping fees.

### Workflow C: Vendor Purchasing → Gate Entry → Receiving → GRN → Putaway
1. **Gate Entry:** Carrier vehicle arrives at facility; gatekeeper records truck plate, bilty number, and carton count (`#GE-XXXXX`).
2. **Receiving Bay:** Cargo unloaded at receiving bay; exterior packaging inspected.
3. **Physical Tally & Counting:** Receiving officer counts items and scans barcodes against PO.
4. **Discrepancy Classification:**
   - **Good (Accepted):** Added to physical inventory.
   - **Damaged in Transit:** Diverted to quarantine location for supplier debit note claim.
   - **Short (Missing):** Routed to Shortage Queue with reason classification (`market_short`, `vendor_stockout`, `transit_damage`, `backordered`).
5. **Landed Cost Allocation:** Freight and bilty charges dynamically spread across received lines.
6. **Approval & Posting:** Warehouse supervisor approves; weighted average cost recalculated; supplier bill created for 3-way match.
7. **Putaway:** Items scanned into physical rack, shelf, and bin coordinates (`A-04-B-12`).

### Workflow D: Warehouse → Stock Requisition → Van Loading → Field Sales → Daily Settlement
1. **Route Planning:** Salesman assigned to delivery vehicle (e.g. Suzuki Ravi - LEB-8812) with scheduled customer territory.
2. **Requisition:** Salesman submits morning stock demand.
3. **Warehouse Picking:** Central warehouse pickers pull and verify items.
4. **Issue & Gate Clearance:** Supervisor issues **Stock Issue Voucher (`#SIV`)**, **Delivery Challan (`#DC`)**, and **Warehouse Gate Pass (`#GP`)**.
5. **Custody Transfer:** Stock transfers from `wh` to `van-01` (`custody transfer != stock sold`).
6. **Field Route Sales:** Salesman invoices workshops on route (cash sales or credit *Udhaar* on Khata). Bluetooth receipts printed.
7. **Returns & Damaged:** Customer returns restocked into van; transit damage quarantined.
8. **Daily Settlement Desk:** End-of-day stock count, cash handover, and shortage audit.

### Workflow E: End-of-Day Salesman Reconciliation (Daily Settlement Formula)
The daily settlement is an immutable audit checkpoint governed by the exact formula:
$$\text{Expected Remaining Stock} = \text{Stock Issued} - \text{Units Sold} + \text{Customer Returns} - \text{Damaged Units}$$
$$\text{Discrepancy / Shortage} = \text{Physical Counted at Dock} - \text{Expected Remaining}$$
- **Zero Silent Adjustments:** If physical stock is less than expected remaining, the system explicitly reports the shortage and flags it for supervisor investigation.
- **Cash & Dues Handover:** Cash collected in hand + customer debt recovery submitted to cashier desk.
- **Archiving:** Locked into an immutable `Daily Settlement Sheet #DS-XXXXX`.

---

## 4. Complete Owner Freedom — Zero-Code Administration (Power Panel)

The administrative control center provides visual configuration interfaces across 9 core dimensions:

### 4.1 Module Lifecycle Management (`ModulesSection.tsx`)
- **Enable / Disable:** Temporarily enables or disables modules in navigation and routing; all underlying data remains 100% safe.
- **Uninstall / Reinstall:** Removes module package from active workspace. Enforces historical data protection: all past transactions, invoices, and ledgers remain permanently preserved in read-only mode.
- **Dependency Guard:** Validates that disabling a module does not break active dependent modules.

### 4.2 Plugin & Extension Ecosystem (`PluginsSection.tsx`)
- Install, configure, enable, and disable third-party plugins (TCS Courier API, Daraz DEX Bridge, FBR POS Invoicing, WhatsApp Cloud API).
- Encrypted credential and webhook management.

### 4.3 Visual Document & Print Designer (`DocumentDesignerSection.tsx`)
- Visual customizer for 8 business documents (Sales Invoices, POs, GRNs, Delivery Challans, Gate Passes, SIVs, Packing Slips, Receipts).
- Customizable company headers, logos, NTN/STRN, bank details, Raast QR, terms & conditions, paper sizing (A4, A5, 80mm, 58mm), and signature stamps.

### 4.4 Visual Screen & Layout Customizer
- Reorder and toggle dashboard KPI widgets.
- Customizable data grid columns (visibility, default order, pinned columns, and saved views).
- Expand/collapse defaults per section.

### 4.5 Workflow & Business Rules Engine
- Owner-managed approval thresholds (discounts above policy, credit limit overrides, short picks, price changes).
- Document numbering prefixes (`INV`, `PO`, `GRN`, `DC`, `GP`, `SIV`, `DS`).

---

## 5. Technology Stack & Deployment Architecture

- **Frontend Core:** React 19, TypeScript 5.9 (strict), Vite 8, Tailwind CSS 4.3 (runtime `@theme inline`).
- **Data & Storage:** Dexie 4 (IndexedDB local-first system of record), TanStack Table v8, TanStack Query v5.
- **Motion & Audio:** Motion (Framer Motion LazyMotion + domAnimation), Web Audio API sound synthesis (zero audio asset dependencies).
- **Packaging:** Progressive Web App (PWA) with service worker precaching, Capacitor 8.6 (Android/iOS), Tauri 2.12 (Desktop).
- **Backend API Integration:** Swappable preview adapter, HTTP REST adapter with idempotency keys and outbox sync engine.
