# PRD · Order Management & Customer Demand Specification
**Haseeb Autos ERP (v3.3.5-SOT) — Milestone Specification**  
**Domain:** Multi-Channel Order Management, Customer Sourcing, Demand-to-Procurement & Fulfillment

---

## 1. Executive Summary & Problem Statement

### 1.1 The Core Business Problem
Previously, all incoming transactions (counter requests, vendor orders, e-commerce sales, and customer sourcing demands) were treated as generic, indistinguishable "Orders". This created critical operational ambiguity:
- A customer asking for an unstocked headlight was mixed with a Daraz e-commerce order needing immediate dispatch.
- Customer demand was confused with Purchase Orders, creating ghost stock or unintentional supplier procurement.
- Order fulfillment had no lineage tracing who requested the part, which PO purchased it, when GRN received it, and how it was delivered.

### 1.2 Core Principle: Not All Orders Are the Same
This PRD formally establishes **4 primary, independent order categories**, each with its own document lifecycle, state transitions, validation rules, and accounting/inventory impact:

| Order Category | Primary Origin | Document Type | Core Business Purpose | Inventory Impact |
|---|---|---|---|---|
| **1. Customer Demand** | Sales Counter / Customer Portal / WhatsApp | `Demand` / Sourcing Request | Record unstocked or special customer part requirements | Zero immediate stock movement; records customer commitment & token advance (*Bayana*) |
| **2. Purchase Order (PO)** | Procurement Department | `PurchaseOrder` | Legally order stock/parts from registered suppliers | Increments `incoming` quantity; zero physical stock until GRN |
| **3. Sales Order** | Counter / Wholesale / Field Sales | `SalesOrder` / Invoice | Sell physically available stock to retail or wholesale customer | Deducts physical inventory; creates receivable or cash receipt |
| **4. Marketplace Order** | Shopify / Daraz / Amazon / WooCommerce | `MarketplaceOrder` | Fulfill existing unreserved warehouse stock to e-commerce buyers | Reserves warehouse stock; deducts on dispatch; zero auto-procurement by default |

---

## 2. Customer Demand-to-Procurement-to-Fulfillment Lifecycle

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                   CUSTOMER DEMAND → PROCUREMENT → FULFILLMENT LIFECYCLE                │
├─────────────────────┬───────────────────┬───────────────────────┬──────────────────────┤
│ 1. DEMAND CAPTURE   │ 2. VERIFICATION   │ 3. SOURCING/PO        │ 4. GRN TO ALLOCATION │
│ • Part / Sourcing   │ • Stock Avail     │ • PR Generated        │ • Dock Receiving     │
│   Request           │ • Customer Phone  │ • Best Supplier Group │ • Accepted Qty In    │
│ • Token Advance     │ • Available /     │ • PO Issued           │ • Auto-Link Demand   │
│   (Bayana) Booked   │   Partial / Short │ • Supplier Dispatch   │ • Customer Notified  │
└─────────────────────┴───────────────────┴───────────────────────┴──────────────────────┘
                                  │
                                  ▼
                     ┌─────────────────────────┐
                     │ 5. FULFILLMENT CHOICE   │
                     ├────────────┬────────────┤
                     │ Option A:  │ Option B:  │
                     │ Counter    │ Home       │
                     │ Collection │ Delivery   │
                     └────────────┴────────────┘
```

### 2.1 Step 1: Customer Demand Ingestion
- **Channels:** Counter walk-in customer, WhatsApp inquiry, Phone call, Customer Portal.
- **Data Captured:**
  - Customer profile (Name, 11-digit Pakistani phone, City, Vehicle Make/Model/Year).
  - Requested part details: Catalogue SKU (if known) OR Custom/Unlisted part (Part Name, OEM reference, Vehicle engine/chassis, photo attachment, target price).
  - Advance Deposit (*Bayana*): Cash/Raast payment booked as customer liability in Khata ledger.
- **Document Created:** `Customer Demand #CD-XXXXX`.
- **Status:** `open`.

### 2.2 Step 2: Demand Verification & Availability Screening
- **Screening Rules:**
  - Automated check across all branch warehouses (`Central Warehouse (wh)`, `Main Shop`, `Van`).
  - **Status Evaluation:**
    - `Available`: Sufficient unreserved stock exists in a company warehouse → Route directly to Stock Transfer / Counter Handover.
    - `Partially Available`: Portion in stock, balance requires procurement.
    - `Not Available / Market Short`: Zero stock across company → Requires Purchase Requisition.

### 2.3 Step 3: Purchase Requisition & Purchase Order Linkage
- **Requisition Consolidation:** Open demand lines automatically feed the Procurement Reorder Engine.
- **Supplier Sourcing Engine:** Groups demand items by primary supplier, factoring in lead times, minimum order quantities (MOQ), and pack multipliers.
- **Document Generated:** `Purchase Order #PO-XXXXX` explicitly carrying `demandIds: [CD-1001, ...]`.
- **Traceability Guarantee:** The PO lines explicitly reference which customer demand triggered the procurement.

### 2.4 Step 4: Goods Receipt (GRN) & Customer Allocation
- When vendor supplies goods, warehouse dock conducts receiving inspection.
- **Document Generated:** `GRN #GRN-XXXXX` matching against `#PO-XXXXX`.
- **Automated Demand Arrival Hook:**
  - Upon posting GRN, the system detects linked customer demands.
  - Linked demand status updates to `arrived`.
  - Automatic bilingual WhatsApp notification queued to customer:
    *"Assalam o Alaikum [Customer Name], aap ka demand [Part Name] aa gaya hai. Haseeb Autos."*
  - Received stock is **strictly allocated / reserved** for that customer demand, preventing counter walk-in customers from purchasing the item out from under them.

### 2.5 Step 5: Dual Fulfillment Pathways
Once the demand item is received and allocated, the customer chooses one of two fulfillment routes:

#### Pathway 1: Counter Collection (Shop Pickup)
1. Customer visits the physical shop counter.
2. Staff looks up Demand ID `#CD-XXXXX` or customer phone.
3. System verifies advance token (*Bayana*) previously paid.
4. Final Sales Invoice generated with remaining balance deduction.
5. Goods physically handed over; Demand marked `fulfilled`.

#### Pathway 2: Home / Workshop Delivery (Courier / Fleet Dispatch)
1. Customer requests delivery to workshop or residential address.
2. System generates fulfillment request routed to Warehouse Floor.
3. Warehouse generates Pick List `#PL-XXXXX` → Verification → Packing Bench → Shipping Label.
4. Courier assigned (TCS, Leopards, Trax, PostEx COD, or Own Van Driver).
5. Delivery Challan `#DC-XXXXX` printed.
6. Upon delivery confirmation (POD) and COD collection, Demand marked `fulfilled`.

---

## 3. Marketplace Order Architecture (Shopify, Daraz, Amazon)

Marketplace orders represent a fundamentally different operational pattern from customer sourcing:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                     MARKETPLACE E-COMMERCE FULFILLMENT LIFECYCLE                       │
├─────────────────────┬───────────────────┬───────────────────────┬──────────────────────┤
│ 1. API IMPORT/SYNC  │ 2. VALIDATION     │ 3. WMS FULFILLMENT    │ 4. DISPATCH & RECON  │
│ • Shopify Webhook   │ • Address Check   │ • Warehouse Pick Wave │ • Carrier Handover   │
│ • Daraz Open API    │ • Stock Check     │ • QC Packing Bench    │ • Tracking Upload    │
│ • External Ref Tag  │ • Strict Reserve  │ • Shipping Box Weight │ • Financial Payout   │
│   (e.g. #DARAZ-881) │ • No Auto-PO!     │ • Carrier Label Print │   Reconciliation     │
└─────────────────────┴───────────────────┴───────────────────────┴──────────────────────┘
```

### 3.1 Non-Negotiable Marketplace Rules
1. **Existing Inventory Only (No Automatic POs):**
   - E-commerce channels promise delivery windows (e.g. Daraz 24-48h SLA).
   - If stock is insufficient, the system flags a **Stockout Exception / Cancellation Alert**; it must NEVER silently create a Purchase Order to wait 7 days for vendor delivery.
2. **Immediate Stock Reservation:**
   - The moment an order imports from Shopify/Daraz, stock in `wh` is immediately reserved (`p.reserved += qty`) to prevent POS cashiers from selling the last piece.
3. **Dedicated Packaging Bench:**
   - Marketplace compliance requires platform packaging (e.g. Daraz flyer, poly mailer, shipping barcode label).

---

## 4. Centralized Order Hub Screen Architecture

The Order Hub (`src/modules/orders/Orders.tsx`) must provide a consolidated single-pane-of-glass with distinct sub-views for each document type:

### 4.1 Sub-View Navigation
1. **All Orders**: Global pipeline view with channel origin badges (`[Daraz Online]`, `[Shopify Web]`, `[Counter POS]`, `[WhatsApp]`, `[B2B Wholesale]`).
2. **Customer Demands**: Sourcing requests awaiting verification, procurement, or arrival.
3. **Wholesale Sales Orders**: B2B credit orders requiring credit limit approval and challan generation.
4. **Marketplace Fulfillment**: E-commerce orders with courier SLA timers (Daraz / Shopify).
5. **Backorders & Exceptions**: Orders with stock deficits awaiting transfer or customer cancellation.

### 4.2 Document Lineage & Traceability Matrix
Every completed order must render its complete cryptographic and document audit lineage:
$$\text{Customer Demand } (\text{\#CD-1001}) \longrightarrow \text{PO } (\text{\#PO-2004}) \longrightarrow \text{GRN } (\text{\#GRN-3012}) \longrightarrow \text{Allocation } (\text{\#AL-4001}) \longrightarrow \text{Invoice } (\text{\#INV-5001}) \longrightarrow \text{Challan } (\text{\#DC-6001})$$
