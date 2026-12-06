# Haseeb Autos ERP — Final English Requirements & User Flow Brief (v3.3.5)

> **Purpose of This Document:** This brief defines the **business pain points, basic application shell structure, required modules, exact data fields/columns, and connected end-to-end user flows** for **Haseeb Autos ERP**.
> **Design Freedom Note (For Google Stitch / Figma Make / Lovable / Vercel):** Visual design choices (colors, typography, spacing, visual styling of panels/cards) are intentionally left open so you can propose a fresh, modern enterprise design concept. Only the **structural shell capabilities, interaction ergonomics, and connected workflows** are fixed below.

---

## 1. Core Pain Points & Product Goals

* **Eliminate Scattered Screens:** Previously, users opened one screen and found related data scattered across 5–10 disconnected pages. Every module must operate as a **connected workspace** where users land, inspect, decide, and complete tasks in one place.
* **Window-in-Window & In-Place Actions:** Instead of navigating away for every step, use **slide-over drawers, popups, modals, expandable rows, split views, and contextual side panels** so users stay in context and finish work fast.
* **"Show, Don't Tell" (Zero Text Walls):** Never fill operational screens with long instructional paragraphs ("Wikipedia boxes"). Communicate the business story through **status badges, live counts, clickable KPI pills, progress gauges, and 1-click actions**. Place guides, hints, and deep details inside collapsible accordions, `?` hints, or `⋮` menus.
* **Zero Single-Record Lock-In:** Never force users to add or process one item at a time. Support **multi-select, bulk scanning, bulk add, bulk edit, and bulk print** across POS, Demand Forms, Purchase Orders, GRN, Inventory, Transfers, Warehouse, and Catalogues.
* **Zero Hardcoding:** Every feature toggle, threshold, margin rule, column visibility, animation intensity, print behavior, and label must be **rule-based, policy-based, and role-based** — customizable by the Owner (including sliders and custom input overrides) and personalized by users within allowed policy limits.

---

## 2. Basic Application Shell & Layout Structure (Structure Only — Style Freely)

* **Modern Desktop / Electron OS Feel (`-HBC-Core-OS` Default Shell):**
  * Movable and resizable panels, collapsible left navigation rail (3 states), right AI/context dock, bottom Sync/Audit/FBR status tray, and **Google Chrome-style multi-tabs + split view** so users can work across multiple records simultaneously.
  * Switchable **4 Structural Themes (Shells)** using the `-HBC-` core prefix:
    1. `-HBC-Core-OS` (Default modern desktop/Electron multi-tab & dockable shell)
    2. `-HBC-Classic-Desk` (High-density keyboard-first wholesale/accounting counter shell)
    3. `-HBC-Touch-Flow` (44px thumb-friendly guided mobile/POS/warehouse floor shell)
    4. `-HBC-Focus-Zen` (Minimal-chrome executive analytics & summary shell)
  * **8 Brandable Skins × Light/Dark Mode (16 Visual Modes — Styling Only, Zero Logic Change):** `-HBC-Core-Slate` (Default), `-HBC-Auto-Carbon`, `-HBC-Bazaar-Gold`, `-HBC-Aurora-AI`, `-HBC-Emerald-Ledger`, `-HBC-Industrial-Steel`, `-HBC-Midnight-Pro`, `-HBC-Minimal-Paper`.
* **Top Command Bar:** Active Branch/Warehouse switcher, **Shop Open/Closed status pill**, `+` Global Quick-Create, `Ctrl+K` actionable Command Palette, 7-currency indicator, Offline/Sync status pill, 9-dot App Switcher, Notifications/Approvals bell, and User/Role Switcher.
* **PWA, Mobile-First & Offline-First:** Must work smoothly from **360px mobile phones** up to **1920px+ desktops**, installable as a PWA/Capacitor mobile app and Tauri desktop app, optimized for low-bandwidth 3G and full offline operation (IndexedDB / Dexie 4).
* **4-Mode Trilingual Support:** Instant switching between **English**, **Urdu Nastaliq (RTL)**, **English + Urdu (Bilingual)**, and **Roman Urdu**, with `<bdi dir="ltr">` and `tabular-nums` on every SKU, phone number, date, and PKR amount.

---

## 3. Universal Interaction & Micro-UX Standards (Apply Across Every Screen)

* **WhatsApp-Style Hover-Reveal (`⌄` / `⋮`) & Contextual Three-Dot Menus:**
  * Resting rows, cards, blocks, and sections stay clean. Hovering reveals a subtle `⌄` / `⋮` trigger (and 1–2 primary quick icons).
  * Every screen, block, card, panel, and widget header has a `⋮` menu offering: **Move Up / Move Down / Reorder, Pin, Dock, Pop Out, Show/Hide Fields or Columns, Hide Block, Refresh, Export/Print/Copy Styled Text, ✨ AI Suggestions, 💬 Discuss, and Activity Log**.
* **State, Collapse/Expand, Compact View & Expand Context Controls:**
  * Every block/section supports **Always Expanded / Always Collapsed / Remember Last State** defaults (persisted per user and configurable by Owner).
  * Every list/screen offers **Compact View**, **Standard View**, and **Expand Context** (expands inline metadata and related record chips without opening a new page).
* **Instant Search, Esc & Outside-Click Close, and Auto-Draft Protection:**
  * Pressing `/` or scanning a barcode immediately focuses search and live-filters as the user types (multi-way search: **Name, SKU, OEM, Vehicle Fitment, Contact Number, Barcode, QR Code, or any DB field**).
  * Pressing `Esc` **or clicking empty space outside** closes modals/popups/drawers (prompting a warning if unsaved changes exist).
  * **Auto-Save & Auto-Draft Everywhere:** Power loss, closed windows, or switching tabs/screens preserves in-progress work automatically in local storage so users resume exactly where they left off.
* **Stateful Action Buttons (`<ActionButton/>`):** Every submit/sync/print/import/backup button shows inline progress (`spinner + % fill bar + live status label`), prevents double-clicks, displays a 1.5s green `✓` success state or `⏳ Queued Offline` badge, and preserves form data on error.
* **One-Click Copy & Click-to-Select Editing:** Hover/click copy on all IDs, SKUs, phones, IBANs, and API keys (`Copied!` feedback). Clicking any numeric/text input selects the entire value immediately for fast replacement.
* **Actionable Contact Menus:** Clicking any phone/contact opens a popover with **Call, WhatsApp (auto-prefilled with active record details), SMS, Email, In-App Messenger, and Copy**, logging every action to audit.
* **Virtualized Multi-Select Dropdowns:** Every dropdown supports instant fuzzy search and multi-select (50,000+ SKUs), transforming into a mobile bottom sheet below 768px.
* **Dedicated Continuous Bulk Mobile Camera QR/Barcode Scanner:**
  * Embedded on every relevant block (**POS, Demand, PO, GRN, Inventory, Warehouse, Catalogues**) with a user **Show/Hide toggle**.
  * Supports uninterrupted continuous scanning into a **Bulk Staging Grid** (with duplicate detection, editable custom quantity per item, manual search/multi-select fallback, **1-click Add All**, torch/camera switch, and **Take Photo / Choose Image fallback**).
* **Subtle Activity-Aware Edge/Border Animations (`motion` + CSS GPU):**
  * Google/Gemini-inspired subtle edge/border shimmer or pulse **only** on important activity-aware blocks, rows, cards, or badges (e.g., new order, stockout, price anomaly, AI draft ready). Never overused; governed by Owner/User sliders (`0%–100%` intensity, speed, per-event toggles, `prefers-reduced-motion`).

---

## 4. Plain-English Pakistan-First Terminology (Zero Cryptic Codes)

Never show internal codes (`OW, MG, CA, AC, WH, SP, DRV, SUP, CUS`) in the UI. Use clear, Owner-editable labels:
* **Roles:** Owner · Manager · Cashier / Salesman · Accountant · Field Salesman · Warehouse / Storekeeper · Delivery Driver · Support Agent · Supplier / Marketplace Vendor · Wholesale Customer / Dealer · Referral Agent / Mechanic.
* **Operations:** Split Payment · Selling Units · **GRN (Goods Receipt Note)** · **Return & Inspection** · FIFO / LIFO · **Hidden Sensitive Fields** · Staff Permissions (RBAC) · SLA (Response Time) · FBA / FBM / FBD (Fulfilled by Daraz).
* **Simple Warehouse Steps:** **Receive & Store** *(Stock Receive & Store)* → **Pick & Collect** *(Order Pick & Collect)* → **Verify, Pack & Label** *(Check, Pack & Ship)* → **Dispatch & Ship**.

---

## 5. Product Master Seed, Real POS Columns & Marketplace Pricing Columns

The system must seed from the owner's real exported desktop POS files (**`product list2.csv`** and **`barcodes.csv`**) and retain **all existing desktop POS columns** plus **all multi-channel pricing columns** across product lists, inventory tables, grids, and modals (all toggleable via Show/Hide & Saved Views, with Cost/Margin auto-hidden by RBAC):

* **Core & Legacy POS Columns (All Required, Show/Hide Toggleable):**
  * `SKU / Product Code` (sticky, copyable) · `Primary Barcode` (stored as text to prevent scientific-notation corruption) · `Customer SKU / Alternate Barcodes 1–5` (multi-barcode child list) · `Product Name` · `Size / Variant` · `Brand` · `Model / Vehicle Fitment` · `Category` · `Sub Category` · `Product Group` · `Made In (Origin)` · `Supplier` · `Rack / Bin Location` · `Selling Unit (Piece/Set/Box)` · `Available / Reserved / Incoming Qty` · `Status Badge (In Stock / Low / Out)` · `Cost Price / Avg Cost` *(RBAC Hidden)* · `Difference` · `Profit (%)` *(RBAC Hidden)* · `Stock Value` *(RBAC Hidden)*.
* **Multi-Tier & Marketplace Price Columns (All Required in Tables/Grids/Modals, Show/Hide Toggleable):**
  * `Retail Price` · `Wholesale Price` · `VIP / Dealer Price` · `Own Storefront Price` · `Daraz FBM Price` · `Daraz FBD Price` · `OLX Price` · `WooCommerce Price` · `Shopify Price` · `PakWheels Price` · `Amazon (FBA/FBM) Price` · `eBay Price` · `Live Competitor Lowest Price` · `Net Margin After Channel Fees (%)`.

---

## 6. Core Modules, Dedicated Apps, Portals & Connected User Flows

### A. Strict Zero-Activity Shop / Branch / Shift Gate & Shift Summary Dashboard
* **Hard Activity Gate:** Until the Branch/Shop & Shift is officially **OPEN**, all operational and financial write actions (POS sales, returns, cash payouts, Khata cash collections, dispatch/invoicing, stock movements) are blocked in both UI and API.
* **Shift Command Dashboard:** Opening float (denominations) · Live & Closing totals split by **Cash, Banks/Raast, JazzCash, EasyPaisa, Card, Cheques (PDC), Credit/Khata Sales, Old Khata Recoveries, Petty Cash/Expenses, Refunds/Voids** · Blind closing count with Manager/Owner variance approval · Full immutable shift & activity log.

### B. Unified Inventory & Stock Workspace
* **Landing & Triage:** Active branch selector + clickable bottom health pills (**Total Items, Out of Stock, Low Stock, Total Value**) that filter the table on 1 click.
* **Connected Flow:** Press `/` or scan barcode → Sticky `SKU` + `Item` table → Click `▸` to expand branch stock inline or click row to open non-blocking **Item 360° Drawer** (Specs, All Branches Stock, Rack, Last 10 Movements, **1-Click Interchangeable/Alternate Parts**, Marketplace Prices, Labels/QR, Chat & Audit).
* **In-Place Safe Modals:** Trigger **Adjust** or **Transfer** (single or bulk) with live math preview (`Current → Change → New Qty & Valuation`), non-defaulted transfer destination, mandatory Reason Code, 1.5s green row flash, updated KPIs, and `"View in Ledger"` toast.
* **Live Marketplace Fee, Tax & Margin Calculator Tab:** Forward & Reverse Target-Margin calculator factoring in **Daraz FBM/FBD commissions & handling (~25–38%), Provincial GST (15%/16%), FBR Section 6A WHT (ATL/Non-ATL), and live Competitor Prices** from the browser extension.

### C. Counter POS Terminal (Fast Retail & Wholesale Counter)
* **Flow:** Shop Open Gate → Barcode/QR gun or continuous camera bulk scan → Inline **"Last Sold Price to This Customer"** pill + **1-Click Alternate Parts** → **Hold/Park Bill (`F6`)** → Apply Promotions, Loyalty Points, Gift Card, or **Mechanic Referral QR** → **Split Payment** (Cash + Card + JazzCash + EasyPaisa + Raast + Khata + Advance Token) → Manager PIN/QR Step-Up for overrides → **80mm Thermal Receipt + Warranty QR** (works offline with `TMP-` queue).

### D. Unlimited Multi-Item Customer Demand → Unified Purchasing (PO to GRN)
* **Flexible Demand Form:** Single customer can request **unlimited items** (multi-select from catalog + unlisted/custom parts with vehicle model, photo, target price, and advance token *Bayana*).
* **Unified PO-to-GRN Workspace (Zero Fragmentation):** Select open demands/low stock → **✨ AI Bulk Multi-Vendor PO Draft** (grouped by best supplier) → Continuous barcode scan PO builder → In the **same module**, switch to **Receive Stock (GRN)**, select PO (or OCR-scan supplier bill) → **100% of ordered items auto-load** → enter Good/Short/Damaged inline → Post GRN → auto-triggers WhatsApp arrival alert for waiting customer demands.

### E. Unified Order Processing Hub (All Channels in One Pipeline)
* **Channels:** POS, Own Storefront, Wholesale/Dealer, Field Salesman, Daraz, WooCommerce, Shopify, Amazon, PakWheels, OLX.
* **Pipeline:** `New` → `Payment/Credit Verified` → `Stock Allocated` → `Sent to Warehouse` → `Packed & Labeled` → `Dispatched` → `Delivered` / `Return & Inspection (RMA)`. Supports partial deliveries, backorders, bulk approvals, and AI route-grouped Bulk Delivery Challans.

### F. Dedicated Warehouse Management App (`/wh/*` — Simple 4-Step Flow)
1. **Receive & Store** *(Stock Receive & Store)*: Select/scan PO or OCR bill → continuous camera count → Good/Short/Damaged + photo proof → scan suggested Rack/Bin QR to store.
2. **Pick & Collect** *(Order Pick & Collect)*: Open single/multi-order pick list sorted by rack → scan Bin QR → scan Item Barcode → place in Cart/Tote QR (short-pick auto-alerts Manager).
3. **Verify, Pack & Label** *(Check, Pack & Ship)*: Scan Cart/Order QR → re-scan every item for 100% tally (error alert on mismatch) → select box/weight → 1-click print Shipping/Courier/Daraz label & Packing Slip.
4. **Dispatch & Ship:** Scan handover to Driver/Courier → complete immutable step-by-step **Order Fulfillment History** auto-logged (who received, binned, picked, packed, labeled, and dispatched with timestamps).

### G. Dedicated Supplier Portal, Field Sales, Delivery Driver & E-Commerce Storefront
* **Supplier Portal (`/vendor/*`):** Pending POs (Accept/Propose Rate or ETA), Create Dispatch Notice (ASN/Bilti #), Upload Invoices (OCR auto-read), 3-Way Match & Payment Status, Catalog/Price Proposals, Isolated Chat.
* **Field Salesman App (`/field/*` — Offline O1):** Route plan, Van stock + bulk camera scanner, Quick Wholesale Order/Demand, Khata cash/cheque collection, `TMP-` Bluetooth receipts.
* **Delivery Driver App (`/driver/*` — Offline O1):** Route stops, Parcel load scan tally, Delivery Proof (Photo/Signature POD), COD cash collection & closing handover.
* **Standalone E-Commerce Storefront (`SURF-STORE`) & Customer Portal (`SURF-CUSTOMER`):** Anonymous browsing, **Vehicle Fitment Finder ("My Garage")**, Honest 3-State Stock, Guest Cart surviving login, Mechanic Referral QR checkout, Live Order Tracking, Self-Service Return & Inspection, Digital Cards & Khata.

### H. Membership, Referral, Loyalty, Gift Cards & AI Visual Designer Studios
* **12 Editable/Printable/Shareable Output Types:** Membership Cards · Referral Cards (automatic mechanic commission with return-window hold & RMA clawback) · Loyalty Cards · Gift Cards · Digital Wallet/PWA Cards · JazzCash-Style QR Cards · Barcode Labels · Shelf Labels · Receipts · Quotations · Warranty/Partner Certificates · Coupon Templates.
* **10 Shared Studio Tools:** Template Library · **✨ AI Template Generator** · Card Studio · Label Studio · Receipt Studio · Standalone QR Generator · Standalone Barcode Generator · True-Scale Print Preview · Central Bulk Print Queue · Shareable Digital Links.

### I. Universal Print, Shareable QR/Barcode Links & 1-Click Copy Styled Text
* **Output Bar on Every Document & Report:** Single Print · Bulk Print · Custom Print (copies, paper size `58mm/80mm/A4/A5/label`, language, hide sensitive fields) · Opt-In Auto-Print on Save/Edit/Modify (with full Print Audit Log & `"REPRINT #"` watermark).
* **QR & Barcode Quick Action Strip:** Auto-generated **Shareable Link**, **Copy Link / Copy Code / Copy Image**, and **Quick Share** (WhatsApp, SMS, Email, Messenger, PNG/PDF).
* **1-Click Copy as Structured Styled Text:** Formats any invoice, quote, challan, Khata statement, or dashboard report into clean, ready-to-paste WhatsApp/SMS/Email text.

### J. Data-Rich Dashboards, Auto-Reporting, Google Sheets Sync & Finance Gaps
* **Visual Dashboards:** KPI stat cards, clickable count pills, bar charts, **round/radial gauges**, progress bars, segmented payment bars (Cash / Bank / JazzCash / EasyPaisa / Card / Cheques / Credit), Khata aging (`0–30 / 31–60 / 61–90 / 90+`), and exception-first Owner Command cards.
* **Automated Owner Reporting & Google Sheets Sync:** Policy/schedule-driven auto-delivery of summaries and AI anomaly briefs via **WhatsApp, SMS Gateway, Email, In-App Messenger, and live Google Sheets auto-sync/upload**.
* **Finance & Control Essentials:** Post-Dated Cheques (PDC) with auto Khata reopen on bounce · Shift-linked Petty Cash & Staff Advances · Serial/Warranty tracking & Supplier Claims · Unified Approval Inbox + Manager PIN/QR Step-Up.

### K. Embedded ERP-Wide AI, Zero-Cost Offline Bot, Self-Owned OCR & 3-Mode Messenger
* **Embedded AI (`✨`) Everywhere:** Inline field popovers, row popups, drawers, side panels, and chat across all 17 touchpoints (Inventory, Products, Procurement, Sales, CRM, Support, Accounting, HR, Reports, Studios).
* **Zero-Cost Offline Self-Learning Bot:** Local DB + Knowledge Base RAG + in-browser/local LLM (PKR 0 offline) with Owner-governed KB self-grooming review queue + optional Cloud AI escalation (OpenAI, Claude, Cohere, OpenRouter, Ollama) + **10 policy-controlled monitoring agents**.
* **Self-Owned Hybrid OCR:** Offline/self-hosted OCR scanning supplier bills, receipts, and handwritten chits into side-by-side confidence-highlighted drafts.
* **3-Mode Dedicated Messenger & Contextual Helpdesk (`💬`):** Works as ERP Module, Standalone App, and Browser Extension. Auto-attaches active record, supports `#` searchable record mentions, and strictly separates **Amber Internal Team Notes** from **Blue Customer/Supplier Replies**.

### L. Security Telemetry, Multi-Cloud Backup & Data Import/Export Studio
* **Device Fingerprinting & Anti-Hijack Center:** Silently captures platform-permitted hardware IDs (Desktop Tauri UUID/Serial/MAC; Mobile Capacitor Device UUID + Hardware Attestation; Web WebAuthn/IP/Geo/Fingerprint), enforcing Device Approval, Branch IP/Geo rules, Remote Force Lock/Wipe, and immutable Threat/Audit logs.
* **Multi-Cloud Backup Hub:** Manual & scheduled AES-256 encrypted backups to **Local/NAS, Google Drive, Dropbox, OneDrive, and optional S3** with guided restore.
* **Comprehensive Import/Export Studio:** 5-step guided wizard for Products, Multi-Barcodes, Stock, Customers, Suppliers, Invoices, POs, Ledgers, and Reports — with auto/custom column mapping, saved presets, scientific-notation barcode protection, field masking, dry-run error fixing, and 1-click batch rollback.