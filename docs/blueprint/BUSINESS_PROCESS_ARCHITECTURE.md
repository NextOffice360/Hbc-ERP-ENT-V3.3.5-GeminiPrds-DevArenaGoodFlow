# Master Blueprint · Business Process Architecture
**Haseeb Autos ERP (v3.3.5-SOT) — Foundational Architecture Specification**

---

## 1. Executive Summary & Core Business Foundation

### 1.1 The Operational Reality
In an enterprise automotive retail, wholesale, and distribution business like Haseeb Autos, business operations cannot be reduced to generic screens or superficial menus. An effective ERP is defined by its **Business Process Architecture** — the deterministic relationships between:
- **Customer Demand & Sourcing**
- **Vendor Procurement & Receiving (GRN)**
- **Multi-Location Inventory Management**
- **Warehouse Floor Fulfillment & Dispatch**
- **Field Distribution & Van Route Logistics**
- **Financial Settlement & Auditing**

### 1.2 Two Master Value Streams
The entire enterprise operates on two fundamental value chains:

```
Stream 1: Customer Demand → Procurement → Warehouse Receiving → Allocation → Fulfillment
Stream 2: Vendor Sourcing → Dock GRN → Central Storage → Route Van Loading → Field Sales & Settlement
```

---

## 2. Order Management Architecture (4 Distinct Document Categories)

To eliminate cross-functional confusion, the ERP maintains strict boundary isolation between 4 distinct order categories:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                               FOUR ORDER CATEGORIES                                    │
├───────────────────┬───────────────────┬─────────────────────────┬──────────────────────┤
│ 1. CUSTOMER DEMAND│ 2. PURCHASE ORDER │ 3. SALES ORDER          │ 4. MARKETPLACE ORDER │
│ • Sourcing Part   │ • Procurement     │ • Confirmed Stock Sale  │ • E-Commerce Sales   │
│   Request         │   Document        │ • Retail Counter or     │ • Shopify / Daraz /  │
│ • Advance Token   │ • Supplier Legally│   Wholesale Dealer      │   Amazon Webstores   │
│   (*Bayana*)      │   Contracted      │ • Immediate Stock       │ • Existing Inventory │
│ • Unstocked Items │ • Stock Incoming  │   Deduction             │   Only (No Auto-PO)  │
└───────────────────┴───────────────────┴─────────────────────────┴──────────────────────┘
```

| Dimension | Customer Demand (`CD`) | Purchase Order (`PO`) | Sales Order (`SO` / `INV`) | Marketplace Order (`MKT`) |
|---|---|---|---|---|
| **Originating Party** | Customer / Counter / Portal | Purchasing Department | Sales Staff / Wholesale Rep | External E-Commerce Buyer |
| **Purpose** | Record customer part need | Procure goods from supplier | Sell available company stock | Fulfill online store sale |
| **Stock Impact** | Zero immediate movement | Increments `incoming` units | Deducts physical inventory | Reserves warehouse stock |
| **Financial Impact** | Advance liability (*Bayana*) | Accounts Payable liability | Revenue & Receivable / Cash | Escrow payment / Commission |
| **Fulfillment Mode** | Sourced then delivered/collected | Received at dock via GRN | Immediate counter or delivery | Courier dispatch with SLA |

---

## 3. End-to-End Document Lineage & Traceability Chain

Every operational event in Haseeb Autos ERP must be supported by an authentic business document. Transitions never happen by silent status flips; each step produces a verifiable, auditable document in an unbroken lineage chain:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        END-TO-END DOCUMENT TRACEABILITY CHAIN                          │
│                                                                                        │
│  Customer Demand       Purchase Requisition       Purchase Order          Goods Receipt│
│     (#CD-1001)      ─►       (#PR-1001)       ─►     (#PO-1001)       ─►  Note (#GRN-1001)│
│                                                                                 │      │
│                                                                                 ▼      │
│  Delivery Challan          Sales Invoice           Stock Allocation      Warehouse     │
│     (#DC-1001)      ◄─      (#SI-1001)        ◄─      (#SA-1001)      ◄─ Putaway Bin   │
│         │                                                                              │
│         ▼                                                                              │
│  Gate Pass (#GP-1001) ──► Carrier Handover ──► POD Signature ──► Settlement Sheet     │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### Complete Document Ledger:
1. **Customer Demand (`#CD`):** Sourcing request + *Bayana* deposit recorded.
2. **Purchase Requisition (`#PR`):** Procurement requirement consolidated across demands and reorder levels.
3. **Purchase Order (`#PO`):** Vendor contract issued with pricing, lead time, and terms.
4. **Gate Entry (`#GE`):** Security check-in of freight cargo vehicle and consignment bills.
5. **Goods Receipt Note (`#GRN`):** Receiving dock physical count, discrepancy recording, and accepted stock posting.
6. **Stock Allocation Voucher (`#SA`):** Specific bin stock locked for customer demand or order.
7. **Pick List (`#PL`):** Warehouse floor rack-sequenced picking path.
8. **Packing Slip (`#PS`):** Verified contents and scale weight sealed into shipping container.
9. **Sales Invoice (`#SI` / `#INV`):** Fiscal sales invoice recognizing revenue and tax.
10. **Delivery Challan (`#DC`):** Legal goods transport authorization during transit.
11. **Gate Pass (`#GP`):** Authorized exit permit signed by security staff.
12. **Proof of Delivery (`#POD`):** Digital signature or camera photo confirming customer receipt.
13. **Daily Settlement Sheet (`#DS`):** Route van reconciliation of cash, stock, returns, and dues.

---

## 4. Multi-Location Inventory Topology

Inventory is distributed across logical custody locations to ensure the ERP always knows the exact physical custody of every unit:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                             ENTERPRISE LOCATION TOPOLOGY                               │
├───────────────────┬───────────────────┬─────────────────────────┬──────────────────────┤
│ 1. CENTRAL DEPOT  │ 2. RETAIL COUNTER │ 3. MOBILE VAN FLEET     │ 4. QUARANTINE DOCK   │
│    (`wh`)         │    (`main`)       │    (`van-01` .. `van-N`)│    (`defect`)        │
│ • Bulk Storage    │ • Fast Counter    │ • Route Distribution    │ • Transit Damage     │
│ • Receiving Bay   │   Selling Stock   │ • Custody with Salesman │ • Supplier Claim Bay │
│ • Rack Bin Grid   │ • Cash Drawer     │ • Daily Settlement      │ • Unsalable Stock    │
└───────────────────┴───────────────────┴─────────────────────────┴──────────────────────┘
```

---

## 5. Five Mandatory Architectural Rules

1. **Single Source of Truth:**
   - Every product, order, customer balance, and inventory movement has exactly one canonical record in the system. Duplicate records or conflicting state caches are prohibited.
2. **Separate Document Lifecycles:**
   - Customer Demand, Purchase Order, Sales Invoice, GRN, and Stock Transfer operate on independent, self-contained state machines. One document type never overwrites another.
3. **Centralized Immutable Inventory Ledger:**
   - Physical stock cannot change without an auditable entry in `db.movements`. Zero silent adjustments. Every change specifies movement type, quantity, user, and source reference.
4. **Modular Monolith Dependencies:**
   - Modules communicate through defined contracts, services, and event buses (`emit('order:created')`). No module directly alters the internal tables of another module without an exported domain service.
5. **Independent Presentation Layer:**
   - Structural Shells (Ergonomics) and Brandable Skins (Palettes) alter CSS variables and visual presentation only. Switching a skin or shell never alters database schema, state transitions, or business rules.

---

## 6. Enterprise ERP Navigation Structure

```
├── 1. Dashboard                 # Executive KPIs, active shifts, revenue, alerts
├── 2. Sales & Counter POS       # High-speed counter selling, cart, hold, split payments
├── 3. Order Management          # Customer demands, sales orders, marketplace fulfillment
├── 4. Procurement & Sourcing    # Requisitions, vendor purchasing, supplier bills, debit notes
├── 5. Inventory & Catalogues    # Products master, rack bin locations, ledger, price lists
├── 6. Warehouse Floor (WMS)     # Receiving, GRN dock, wave picking, QC packing, dispatch
├── 7. Field Distribution & Vans # Salesmen, mobile van inventory, route sales, daily settlements
├── 8. Customers & Khata CRM     # Customer ledger, credit ceilings, aging, WhatsApp, loyalty
├── 9. Finance & Accounts        # Payables, receivables, cash movements, P&L, balance sheet
├── 10. Integrations & Channels  # Shopify, Daraz, WooCommerce, courier API gateways
└── 11. Platform Extensions      # Plugins, modules manager, Theme Studio, Power Panel
```
