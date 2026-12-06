# Requirements Register · Haseeb Autos ERP v3.3.5-SOT

Revision 2026-11-30 · 311 requirements. Priority: **M** must (go-live), **S** should (first quarter after), **C** could.
Status per INDEX.md vocabulary. "Source" cites the brief section (§), the data files (F2–F4), the mandates (F5/F6) or the gap analysis (G-…).

## SH · Application shell (brief §2) — see APPLICATION_SHELL.md for acceptance criteria

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| SH-01 | `-HBC-Core-OS` default shell with movable **and** resizable panels (drag reorders, resize handle changes size, layout persists per user/device) | §2 F6 | M | tested (A1–A3) |
| SH-02 | Left navigation rail with 3 states (expanded / icons / hidden), persisted | §2 | M | tested (A13, persisted) |
| SH-03 | Right dock with AI, Chat, Audit, Approvals, Help panels; dock/undock blocks into it | §2 §3 | M | tested (A10 dock/undock) |
| SH-04 | Bottom status tray: sync state, outbox count, last audit action, FBR status, device | §2 | M | implemented (sync, outbox, shift, drafts, device) |
| SH-05 | Chrome-style multi-tabs: open record/module in tab, switch, close, pin, reorder, restore after reload | §2 | M | tested (A4) |
| SH-06 | Split view of two tabs side by side (and pop-out to a second window with shared state) | §2 §3 | M | tested (A5 split, A6 pop-out) |
| SH-07 | Top bar: active Branch/Warehouse switcher | §2 | M | implemented |
| SH-08 | Top bar: Shop Open/Closed pill linked to the gate | §2 | M | tested (A11) |
| SH-09 | Top bar: `+` global Quick-Create | §2 | M | implemented (palette actions: new sale, demand, product, customer) |
| SH-10 | Top bar: `Ctrl+K` actionable command palette searching actions, products, customers, orders, settings | §2 | M | tested (A8) |
| SH-11 | Top bar: 7-currency indicator (PKR base; list and rates Owner-editable) | §2 C5 | S | implemented (rates in Power Panel) / planned (top-bar indicator) |
| SH-12 | Top bar: Offline/Sync pill with queued count and simulate-offline for training | §2 | M | tested (A12) |
| SH-13 | Top bar: 9-dot app switcher across ERP desk, POS, Warehouse, Field, Driver, Supplier, Storefront, Customer portal, Messenger, Studios | §2 | M | implemented (Portals & Apps module) / planned (9-dot menu) |
| SH-14 | Top bar: Notifications/Approvals bell; every notification deep-links to its record or action | §2 F6 | M | tested (A7) |
| SH-15 | Top bar: User / role switcher (preview permissions; real auth in SEC) | §2 | M | tested (A14) |
| SH-16 | 4 structural shells selectable: Core-OS, Classic-Desk, Touch-Flow, Focus-Zen | §2 | M | tested (A15) |
| SH-17 | Mobile shell 360 px: bottom navigation whose items open their screens; drawers become sheets | §2 F6 | M | tested (A9) |
| SH-18 | Workspace layout persistence schema (rail state, dock state, panel sizes, tabs, split) | §2 F6 | M | tested (A3) |

## TH · Theme / skin token engine (brief §2)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| TH-01 | 8 brandable skins × light/dark via runtime CSS variables, zero logic change | §2 | M | tested |
| TH-02 | Shell ergonomics tokens (radius, row height, tap target, rail width, font scale, shadows) per shell | §2 | M | tested |
| TH-03 | Motion policy: intensity 0–100, speed, per-event toggles, prefers-reduced-motion | §3 | M | tested |
| TH-04 | Theme preferences persisted (Dexie) with first-paint mirror; Owner default + user personalisation within policy | §1 §2 | M | tested (persist) / implemented (Owner lock flag) / planned (enforcement) |
| TH-05 | Theme Studio (Power Panel section) with live preview | §2 | M | tested |
| TH-06 | Owner-level brand assets: logo, receipt header, favicon per skin | G-UX | S | planned |

## I18 · Language modes & terminology (brief §2 §4)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| I18-01 | 4 modes: English, Urdu Nastaliq RTL, English + Urdu, Roman Urdu; instant switch | §2 | M | tested |
| I18-02 | `<bdi dir="ltr">` + `tabular-nums` on every SKU, phone, date, PKR amount | §2 | M | tested (`<Num/>`) |
| I18-03 | Owner-editable label overrides per language (Power Panel → Labels) | §4 | M | implemented (Power Panel → Labels editor, live overrides) |
| I18-04 | Plain-English role names everywhere; codes never rendered | §4 | M | tested (dictionary) |
| I18-05 | Urdu print on receipts/labels (Nastaliq webfont; raster for ESC/POS) | §2 §6I | M | implemented (bilingual browser receipt) / planned (ESC/POS raster) |
| I18-06 | Operation terms: Split Payment, Selling Units, GRN, Return & Inspection, Hidden Sensitive Fields, SLA, FBA/FBM/FBD | §4 | M | implemented |
| I18-07 | Warehouse step names (4) with Urdu | §4 | M | implemented |
| I18-08 | Glossary export (CSV) for signage and training | G-UX | C | planned |
| I18-09 | Optional Urdu numerals display policy (default Western digits) | G-UX | C | planned |

## UX · Universal micro-UX standards (brief §1 §3)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| UX-01 | Connected workspace per module (land, inspect, decide, complete in place) | §1 | M | tested (drawers from palette, bell, tables) |
| UX-02 | In-place actions: drawers, modals, popovers, expandable rows, split views, side panels | §1 | M | tested (primitives) |
| UX-03 | Show-don't-tell: no instructional paragraphs on operational screens; guides behind `?`/⋮ | §1 | M | implemented |
| UX-04 | Bulk-first: multi-select, bulk scan, bulk add/edit/print on POS, Demand, PO, GRN, Inventory, Transfers, Warehouse, Catalogues | §1 | M | tested (table, scanner) / implemented (POS, GRN, stock take, warehouse, labels) |
| UX-05 | Zero hardcoding: thresholds, rules, columns, animations, print behaviour, labels as policies | §1 | M | tested (policy registry + 14 Power Panel sections) |
| UX-06 | Hover-reveal `⌄`/`⋮` on rows, cards, blocks; 1–2 quick icons | §3 | M | tested |
| UX-07 | Standard ⋮ menu: Move Up/Down, Pin, Dock, Pop Out, Show/Hide Fields, Hide Block, Refresh, Export/Print/Copy Styled Text, ✨ AI, 💬 Discuss, Activity Log | §3 | M | tested (Move, Dock, Pop out, Hide) / implemented (✨ AI, 💬 Discuss on records) |
| UX-08 | Collapse defaults per block: Always Expanded / Always Collapsed / Remember; per user, Owner-configurable | §3 | M | tested (per user) / planned (Owner lock) |
| UX-09 | Compact / Standard / Expand Context density on every list | §3 | M | tested |
| UX-10 | `/` focuses search; barcode scan focuses & filters; multi-way search (name, SKU, OEM, fitment, phone, barcode, QR, any field) | §3 | M | tested (`/`, OEM refs searchable) |
| UX-11 | Esc and outside click close overlays with unsaved-changes guard | §3 | M | tested |
| UX-12 | Auto-save/auto-draft of every form; resume after power loss/tab switch | §3 | M | tested (useAutoDraft + DirtyStatusBar) |
| UX-13 | `<ActionButton/>`: progress, % fill, live label, double-click lock, 1.5 s ✓, Queued Offline, data kept on error | §3 | M | tested |
| UX-14 | One-click copy on IDs, SKUs, phones, IBANs, API keys with "Copied!" | §3 | M | tested |
| UX-15 | Click-to-select on numeric/text inputs | §3 | M | tested |
| UX-16 | Contact popover: Call, WhatsApp (prefilled), SMS, Email, In-App Messenger, Copy; audited | §3 | M | tested |
| UX-17 | Virtualized fuzzy multi-select (50k+), bottom sheet < 768 px | §3 | M | tested |
| UX-18 | Dedicated continuous bulk scanner with show/hide, staging grid, duplicate detection, qty, manual fallback, Add All, torch, camera switch, photo fallback | §3 | M | tested (manual/image paths) / implemented (camera, needs device test) |
| UX-19 | Activity-aware edge animations only on important events; slider governed | §3 | M | tested |
| UX-20 | 1.5 s green row flash after writes; "View in Ledger" toast | §6B | M | tested (flash) / implemented (toast links) |
| UX-21 | Toast host with action links | §3 | M | tested |
| UX-22 | Keyboard map: `/`, `Ctrl+K`, `F6`, `Esc`, Shift-click range, Ctrl-click new tab | §3 §6C | M | tested (/, Esc, Shift, Ctrl+K, Alt+n, Ctrl+\\) / implemented (F6, F8) |

## DM · Product master & pricing columns (brief §5, F2–F4)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| DM-01 | Seed from the owner's exports, keep every legacy column | §5 | M | tested (preview adapter) |
| DM-02 | Columns: SKU (sticky, copyable), Primary Barcode (text), Alternate Barcodes 1–5, Name, Size/Variant, Brand, Model/Fitment, Category, Sub Category, Group, Made In, Supplier, Rack/Bin, Selling Unit, Available/Reserved/Incoming, Status badge | §5 | M | tested (schema + table) |
| DM-03 | RBAC-hidden: Cost/Avg Cost, Difference, Profit %, Stock Value (removed, not masked) | §5 | M | tested |
| DM-04 | Price columns: Retail, Wholesale, VIP/Dealer, Own Storefront, Daraz FBM, Daraz FBD, OLX, WooCommerce, Shopify, PakWheels, Amazon, eBay, Competitor Lowest, Net Margin After Fees | §5 | M | tested (price lists + Item 360° channel prices; unit tests) |
| DM-05 | Channel prices derived by rule (markup per channel) with per-SKU override | §5 | M | tested (unit) |
| DM-06 | Barcodes stored as text; CSV export Excel-safe | §5 | M | tested |
| DM-07 | Show/Hide & saved views on all product tables | §5 | M | tested |
| DM-08 | Selling units Piece/Set/Box with pack size (conversion factor) | §5 F2 | M | implemented |
| DM-09 | Product flags from import (wholesale>retail, cost>wholesale, zero price, incomplete, no barcode) shown as badges | F2 | M | tested |
| DM-10 | Interchangeable / alternate parts link list | §6B | M | implemented (form editor + 1-click open) |
| DM-11 | Custom fields per entity (text, number, select, toggle) with show-in-table | §1 | M | implemented (Power Panel → Custom fields → forms, tables) |
| DM-12 | OEM part number field and cross-reference search | §3 | S | implemented (OEM refs field, searchable) |
| DM-13 | Product code natural key; code families preserved | F2 | M | tested |
| DM-14 | Pack-size purchasing (order in cartons, receive in pieces) | F2 | S | implemented (pack rounding in reorder) |
| DM-15 | Costing policy: Fixed / Weighted average / FIFO (default Weighted average on GRN) | F2 C8 | M | tested (weighted average unit test; policy switch) |
| DM-16 | Category normalisation and merge tool | F2 | S | implemented (import flag) / planned (merge tool) |
| DM-17 | Vehicle fitment catalogue (make/model/year) editable; derived defaults | F2 §6G | S | implemented (fitment field) / planned (catalogue) |
| DM-18 | Barcode validity checks (EAN-13 checksum) and duplicate guard | F3 | M | implemented (form checksum + duplicate guard) |
| DM-19 | Opening stock capture per branch (stock take session) | F4 | M | implemented (stock take sessions) |
| DM-20 | Masters created from distinct values on import (brands, suppliers, categories, origins) | F2 | M | implemented (facets-derived) |
| DM-21 | Status lifecycle: Draft / Active / Inactive, with reason | F2 | M | implemented |
| DM-22 | Images per product (upload, camera, marketplace sync) | G-DATA | S | planned |
| DM-23 | HS code and tax treatment per product (for FBR invoicing) | G-TAX | M | implemented (fields + tax engine) |

## GA · Shop / branch / shift gate (brief §6A)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| GA-01 | Hard gate: without an open shift, POS sales, returns, payouts, Khata collections, dispatch/invoicing and stock movements are blocked in UI and API | §6A | M | tested (unit + E2E gate) |
| GA-02 | Open shift with denomination count of opening float | §6A | M | tested |
| GA-03 | Live totals by Cash, Bank/Raast, JazzCash, EasyPaisa, Card, Cheques (PDC), Credit/Khata sales, Old Khata recoveries, Petty cash/expenses, Refunds/Voids | §6A | M | tested |
| GA-04 | Blind closing count; expected revealed after count; variance vs tolerance → Manager/Owner approval | §6A | M | tested (unit + E2E) |
| GA-05 | Immutable shift & activity log; Z-report print | §6A G | M | tested (Z-report, hash-chained audit) |
| GA-06 | Per-cashier tills within a shift and handover between cashiers | G | S | implemented (multi-till policy) / planned (handover UI) |
| GA-07 | Gate status pill in top bar; blocked actions explain why (disabled reason) | §6A | M | tested |
| GA-08 | Shift history with drill-down and reprint | §6A | M | tested |

## INV · Unified inventory & stock workspace (brief §6B)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| INV-01 | Branch selector + health pills (Total Items, Out of Stock, Low Stock, Total Value) filtering the table | §6B | M | tested |
| INV-02 | `/` or scan → sticky SKU + Item table; `▸` expands branch stock inline | §6B | M | tested |
| INV-03 | Item 360° drawer: Specs, All-branch stock, Rack, Last 10 movements, Alternates (1-click add), Marketplace prices, Labels/QR, Chat & Audit | §6B | M | tested |
| INV-04 | Adjust modal (single/bulk) with Current → Change → New qty & valuation, mandatory reason code | §6B | M | tested (unit adjust) |
| INV-05 | Transfer modal with non-defaulted destination and both-side preview | §6B | M | implemented |
| INV-06 | Row flash, KPI refresh, "View in Ledger" toast after posting | §6B | M | implemented |
| INV-07 | Stock ledger (movements) with filters and export | §6B | M | implemented |
| INV-08 | Margin calculator tab: forward and reverse target margin; Daraz FBM/FBD commission & handling; provincial tax on fees; federal tax on goods; e-commerce withholding; competitor price | §6B C2 C3 C4 | M | tested (unit + screen) |
| INV-09 | Marketplace fee table with effective dates; per-channel enable | §6B | M | implemented (effective-date field not yet enforced) |
| INV-10 | Competitor price capture (browser extension → API) | §6B | S | planned |
| INV-11 | Reserved and Incoming quantities from orders and POs | §5 | M | tested (unit) |
| INV-12 | Low-stock / reorder thresholds per SKU and global | §6B | M | implemented |
| INV-13 | Bulk edit (category, brand, supplier, rack, status, price %) | §1 | M | tested (bench) |
| INV-14 | Labels/QR tab and print from drawer | §6B | M | implemented |
| INV-15 | Fitment enrichment assistant (AI suggests make/model from name) | G | C | planned |
| INV-16 | Stock take sessions: count by scan, variance review, post adjustments with reason "Stock take" | G | M | implemented |
| INV-17 | Serial / batch / expiry tracking for selected categories (oils, coolants) | §6J G | S | planned |
| INV-18 | Kits / bundles (sell as one, deduct components) | G | C | planned |
| INV-19 | Dead-stock and slow-mover detection with age buckets | §6K | S | implemented (Dead Stock agent) |

## POS · Counter POS terminal (brief §6C)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| POS-01 | Gate check before any sale | §6C | M | tested |
| POS-02 | Barcode gun / camera bulk scan into cart | §6C | M | implemented |
| POS-03 | "Last sold price to this customer" pill with 1-click apply | §6C | M | implemented |
| POS-04 | 1-click alternate parts from cart line | §6C | M | implemented |
| POS-05 | Hold / park bill (`F6`), resume list | §6C | M | implemented |
| POS-06 | Promotions, loyalty points, gift cards, mechanic referral QR | §6C | M | implemented (promotions unit-tested) |
| POS-07 | Split payment: Cash, Card, JazzCash, EasyPaisa, Raast, Khata, Advance Token (+ Cheque, Gift card) with change calculation | §6C | M | tested |
| POS-08 | Manager PIN / QR step-up for discount and price overrides above policy | §6C | M | implemented |
| POS-09 | 80 mm thermal receipt + warranty/verification QR; 58 mm variant; bilingual | §6C | M | implemented (browser print) |
| POS-10 | Offline sale with TMP- number, queued sync, final number on reprint | §6C | M | tested (unit + E2E) |
| POS-11 | Price tiers auto by customer type (retail/wholesale/VIP) within policy | §5 | M | implemented |
| POS-12 | Khata sale blocked over credit limit unless approved | §6J | M | tested (unit) |
| POS-13 | Returns & refunds through the system (credit note), never deletion | G-TAX | M | tested (unit) |
| POS-14 | Wallet/bank payments capture transaction ID with duplicate-reference guard | G-PAY | M | tested (unit) |
| POS-15 | Raast dynamic QR per invoice with webhook confirmation; static QR fallback on receipt | G-PAY | S | implemented (dynamic QR payload) / blocked (webhook needs Raast merchant onboarding) |
| POS-16 | FBR fiscal invoice: send invoice, print FBR number + QR + logo; offline queue within prescribed window; sandbox mode | G-TAX | M (if Tier-1) | implemented (sandbox queue, simulated transmission) / blocked (live credentials) |
| POS-17 | Further tax 4 % for unregistered buyers and CNIC/NTN capture rules per policy | G-TAX | M (if registered) | tested (unit) |
| POS-18 | Cash drawer kick, customer-facing display, keyboard-first mode | G-HW | S | implemented (bridge contract) / planned (devices) |
| POS-19 | Quotation mode (no stock deduction) → convert to sale | G | S | implemented |

## CUS · Customers, Khata & CRM

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| CUS-01 | Customer types: retail, wholesale/dealer, VIP, mechanic (referral) with credit limit | §4 §6C | M | tested |
| CUS-02 | Khata ledger: sales on credit, collections (cash/wallet/bank/PDC), aging 0–30/31–60/61–90/90+ | §6J | M | tested (unit + E2E) |
| CUS-03 | Customer 360° drawer: Khata, purchases, last-sold prices, cards, referral, garage | §6B | M | implemented |
| CUS-04 | Statement copy as styled text / print / WhatsApp | §6I | M | implemented |
| CUS-05 | PDC register with due dates, bounce → Khata reopen | §6J | M | tested (unit) |
| CUS-06 | Collection reminders schedule (WhatsApp/SMS templates) | G | S | implemented (templates, manual send) / blocked (provider) |
| CUS-07 | Loyalty points earn/redeem per policy | §6H | M | implemented |
| CUS-08 | Mechanic referral codes, commission %, return-window hold, RMA clawback, payout | §6H | M | implemented |
| CUS-09 | Vehicle garage per customer (fitment finder) | §6G | S | implemented |
| CUS-10 | Duplicate customer detection by phone | G | M | implemented (guard + merge core) |

## DEM / PUR · Demand → PO → GRN (brief §6D)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| DEM-01 | Demand form: unlimited catalog items + unlisted/custom parts (vehicle, photo, target price) + advance token (Bayana) | §6D | M | implemented |
| DEM-02 | Demand statuses Open → Ordered → Arrived → Fulfilled / Cancelled with PO link | §6D | M | implemented |
| DEM-03 | WhatsApp arrival alert on GRN for linked demands | §6D | M | implemented (notification + wa.me) |
| DEM-04 | Fulfil demand at POS (lines to cart) | §6D | M | planned (v1-ref) |
| DEM-05 | Advance token accounting (liability until fulfilled/refunded) | §6D G | M | implemented |
| DEM-06 | Demand from storefront / field app | §6G | S | planned |
| PUR-01 | Select open demands / low stock → ✨ AI bulk multi-vendor PO draft grouped by best supplier | §6D | M | implemented |
| PUR-02 | Continuous-scan PO builder; multi-select add | §6D | M | planned (v1-ref) |
| PUR-03 | PO statuses Draft → Sent → Accepted → Partial → Received → Closed | §6D | M | tested (unit) |
| PUR-04 | GRN in the same module: select PO or OCR-scan bill; 100 % lines auto-load; Good/Short/Damaged; photo proof | §6D | M | implemented (OCR review stub) / planned (photo proof) |
| PUR-05 | Posting GRN updates stock, incoming, PO status, average cost | §6D DM-15 | M | tested (unit) |
| PUR-06 | Supplier bill matching (PO · GRN · invoice 3-way) and payable creation | §6G | M | implemented |
| PUR-07 | Purchase returns / supplier claims (debit note) for damaged or warranty | §6J G | M | implemented |
| PUR-08 | Supplier payments and aging; payment allocation | G | M | implemented |
| PUR-09 | Landed cost allocation (freight, duties) to item cost | G | S | implemented |
| PUR-10 | Reorder suggestions by reorder days & velocity | §6K | S | implemented |

## ORD · Unified order hub (brief §6E)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| ORD-01 | Channels: POS, Storefront, Wholesale, Field, Daraz, WooCommerce, Shopify, Amazon, PakWheels, OLX | §6E | M | implemented (channel toggles) |
| ORD-02 | Pipeline New → Payment/Credit Verified → Stock Allocated → Sent to Warehouse → Packed & Labeled → Dispatched → Delivered / Return & Inspection | §6E | M | tested (unit + E2E) |
| ORD-03 | Partial deliveries and backorders | §6E | M | implemented (short pick → backorder) |
| ORD-04 | Bulk approvals and bulk stage moves | §6E | M | planned (v1-ref) |
| ORD-05 | AI route-grouped bulk delivery challans | §6E | S | planned (v1-ref toast) |
| ORD-06 | Order 360° drawer with fulfilment history timeline | §6F | M | tested |
| ORD-07 | Return & Inspection (RMA): resaleable restock vs damaged; refund/credit note; referral clawback | §6E §6H | M | implemented |
| ORD-08 | Marketplace order import (Daraz Seller API, WooCommerce/Shopify webhooks) and status write-back | §6E | M | blocked (seller API credentials) |
| ORD-09 | Courier integration (TCS/Leopards/M&P/Daraz DEX labels & tracking) | §6F | S | planned |

## WH · Warehouse app (brief §6F)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| WH-01 | Step 1 Receive & Store: PO/OCR, camera count, Good/Short/Damaged, photo, suggested bin, bin QR scan | §6F | M | implemented |
| WH-02 | Step 2 Pick & Collect: multi-order pick list sorted by rack, bin scan → item scan → tote QR, short-pick alert | §6F | M | tested |
| WH-03 | Step 3 Verify, Pack & Label: re-scan 100 % tally with mismatch alert, box/weight, shipping/courier/Daraz label + packing slip | §6F | M | tested |
| WH-04 | Step 4 Dispatch & Ship: handover scan to driver/courier | §6F | M | tested |
| WH-05 | Immutable fulfilment history (who/what/when per step) | §6F | M | implemented |
| WH-06 | Bin/rack master with QR labels | §6F | M | implemented (seeded bins + QR print) / planned (editor) |
| WH-07 | Wave/batch picking and tote management | §6F | S | implemented |
| WH-08 | Touch-Flow shell default on warehouse devices | §2 | M | implemented (policy) / planned (auto-apply on login) |
| WH-09 | Cycle counts by zone | G | S | implemented (zone stock take) |
| WH-10 | Putaway rules (velocity, category) | G | C | planned |
| WH-11 | Carrier manifest and end-of-day handover report | G | S | planned |
| WH-12 | Offline operation with queued scans | §6G | M | implemented (outbox) |

## SUP / FLD / DRV / STO · Portals & storefront (brief §6G)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| SUP-01 | Supplier portal: pending POs accept / propose rate or ETA | §6G | M | implemented (simulation + portal preview) |
| SUP-02 | Dispatch notice (ASN / Bilti number) | §6G | M | implemented |
| SUP-03 | Invoice upload with OCR auto-read | §6G | S | implemented (review stub) |
| SUP-04 | 3-way match & payment status visibility | §6G | M | implemented |
| SUP-05 | Catalogue / price proposals | §6G | S | planned |
| SUP-06 | Isolated supplier chat | §6G | M | implemented |
| FLD-01 | Field app: route plan by city/area | §6G | M | implemented (preview) |
| FLD-02 | Van stock with bulk scanner | §6G | M | implemented (preview) |
| FLD-03 | Quick wholesale order / demand | §6G | M | implemented (preview) |
| FLD-04 | Khata cash/cheque collection with receipt | §6G | M | implemented (preview) |
| FLD-05 | TMP- Bluetooth receipts, offline tier 1 | §6G | M | planned |
| DRV-01 | Driver app: route stops | §6G | M | implemented (preview) |
| DRV-02 | Parcel load scan tally | §6G | M | planned (v1-ref) |
| DRV-03 | Delivery proof: photo + signature | §6G | M | implemented (POD stub) |
| DRV-04 | COD collection and closing handover to cashier | §6G | M | tested (unit COD hand-over) |
| STO-01 | Storefront anonymous browsing with search and categories | §6G | M | implemented (preview) |
| STO-02 | Vehicle fitment finder "My Garage" | §6G | M | planned (v1-ref) |
| STO-03 | Honest 3-state stock (In stock / Few left / Out — notify me) | §6G | M | implemented |
| STO-04 | Guest cart surviving login | §6G | M | planned (v1-ref) |
| STO-05 | Mechanic referral QR checkout | §6G | M | planned (v1-ref) |
| STO-06 | Live order tracking | §6G | M | planned |
| STO-07 | Self-service Return & Inspection request | §6G | S | planned |
| STO-08 | Customer portal: digital cards, Khata statement, invoices | §6G | S | implemented (preview) |

## LOY / STU · Membership, cards, studios (brief §6H)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| LOY-01…08 | Output types: Membership, Referral, Loyalty, Gift, Digital wallet/PWA, JazzCash-style QR card, Barcode label, Shelf label (+ Receipt, Quotation, Warranty/Partner certificate, Coupon templates = 12) | §6H | M | implemented (receipt, label, card, QR, barcode) / planned (membership, coupon, certificate templates) |
| STU-01 | Template library | §6H | M | planned |
| STU-02 | ✨ AI template generator | §6H | S | planned (v1-ref demo) |
| STU-03 | Card Studio with skins | §6H | M | implemented |
| STU-04 | Label Studio (50×25, 38×25, 25×25, A4 sheets) | §6H | M | implemented (38×25, 50×30, 70×40) |
| STU-05 | Receipt Studio (header/footer/Urdu/FBR fields) | §6H | M | implemented |
| STU-06 | Standalone QR generator | §6H | M | tested (QrImage) |
| STU-07 | Standalone barcode generator (EAN-13/CODE128) | §6H | M | tested (BarcodeImage) |
| STU-08 | True-scale print preview | §6H | M | implemented |
| STU-09 | Central bulk print queue with print audit | §6H §6I | M | implemented |
| STU-10 | Shareable digital links per output | §6H | M | tested (action bar) |

## PRN · Print, share, copy (brief §6I)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| PRN-01 | Output bar on every document & report: Single, Bulk, Custom (copies, paper 58/80/A4/A5/label, language, hide sensitive) | §6I | M | implemented (PrintBar on every document) |
| PRN-02 | Opt-in auto-print on save/edit with print audit log and "REPRINT #" watermark | §6I | M | implemented |
| PRN-03 | QR & barcode quick-action strip (link, copy link/code/image, quick share) | §6I | M | tested |
| PRN-04 | 1-click copy as structured styled text for invoices, quotes, challans, statements, reports | §6I | M | implemented |
| PRN-05 | ESC/POS bridge for Bluetooth/USB thermal printers via Capacitor/Tauri; browser print fallback | G-HW | M | implemented (bridge contract + browser fallback) / planned (native plugin) |
| PRN-06 | Hardware profile per terminal (printer, paper, drawer, scanner) | G-HW | M | implemented |
| PRN-07 | PDF generation for A4 documents (client-side) | §6I | S | implemented (browser PDF) |
| PRN-08 | Number-to-words (English/Urdu) on invoices | G | C | planned |

## DSH / FIN · Dashboards, reporting, finance (brief §6J)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| DSH-01 | Owner Dashboard: KPI cards, clickable pills, bar charts, radial gauges, progress bars, segmented payment bars, Khata aging, exception-first command cards | §6J | M | tested |
| DSH-02 | Blocks reorderable/hideable with ⋮; collapse defaults | §3 | M | tested (A2, A10) |
| DSH-03 | Reports: daily sales, profit (RBAC), stock valuation by category, Khata aging, payment methods, channel mix, shift Z-reports, tax reports | §6J | M | implemented |
| DSH-04 | Scheduled Owner reports & AI anomaly briefs via WhatsApp, SMS, Email, In-App, Google Sheets | §6J | S | implemented (toggles, generate now) / blocked (providers) |
| DSH-05 | Google Sheets live sync (OAuth, append tabs) | §6J | S | blocked (Google OAuth client) |
| DSH-06 | Saved report presets and CSV export with BOM | §6I | M | tested (export) |
| DSH-07 | Branch comparison views | §6J | S | planned |
| DSH-08 | Alerts thresholds configurable | §1 | M | implemented |
| FIN-01 | Post-dated cheques register; bounce reopens Khata | §6J | M | tested (unit) |
| FIN-02 | Shift-linked petty cash and staff advances with vouchers | §6J | M | implemented |
| FIN-03 | Serial / warranty tracking and supplier claims | §6J | S | planned |
| FIN-04 | Unified approval inbox with Manager PIN / QR step-up; approval matrix by amount/type | §6J | M | tested |
| FIN-05 | Credit notes, debit notes, refunds with reasons | G | M | implemented |
| FIN-06 | Cash & bank book, expense categories, GL export (CSV) for the accountant | G | S | implemented (book) / planned (GL export) |

## AI / MSG · AI, OCR, Messenger (brief §6K)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| AI-01 | ✨ touchpoints (17): Inventory list, Item 360°, Product form, Procurement/PO, GRN, POS cart, Customer 360°, Demand, Orders, Warehouse pick, Support thread, Accounting/Khata, HR/staff advances, Reports, Dashboard, Studios, Power Panel | §6K C6 | M | implemented (dock, block menu, agents) / planned (all 17 touchpoints) |
| AI-02 | Offline zero-cost assistant: local DB + KB retrieval; answers stock, sales, khata, margin, orders | §6K | M | implemented |
| AI-03 | KB self-grooming review queue governed by Owner | §6K | S | implemented |
| AI-04 | Cloud escalation: OpenAI, Claude, Cohere, OpenRouter, Ollama (keys on device/server) | §6K | S | implemented (switch) / planned (adapter calls) |
| AI-05 | In-browser local LLM option (WebGPU) with size/download policy | §6K | C | planned |
| AI-06 | 10 agents: Reorder, Price anomaly, Khata risk, Stock-out watch, SLA breach, Competitor watch, Duplicate SKU/barcode, Dead stock, Cash variance, Fraud pattern; each policy-controlled with explainable output | §6K | S | tested (10 agents, E2E run) |
| AI-07 | Hybrid OCR: offline engine for bills/receipts/chits with confidence highlighting, side-by-side review | §6K | S | implemented (review queue, manual engine) |
| AI-08 | AI guardrails: suggestions never post without a human action; audit of AI drafts | G | M | implemented |
| MSG-01 | 3-mode messenger: ERP module, standalone app, browser extension | §6K | M / S / C | implemented (module) / planned (standalone, extension) |
| MSG-02 | Auto-attach active record; `#` record mentions | §6K | M | implemented |
| MSG-03 | Amber internal notes vs blue customer/supplier replies, strictly separated | §6K | M | implemented |
| MSG-04 | SLA timers and helpdesk queues | §4 | S | implemented |
| MSG-05 | WhatsApp Business API / SMS gateway providers with templates | §6J | S | blocked (provider accounts) |
| MSG-06 | Notification centre with deep links and read state | SH-14 G | M | tested (A7) |

## SEC / BKP / IMP · Security, backup, import/export (brief §6L)

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| SEC-01 | Authentication (Laravel Sanctum tokens), sessions, logout everywhere | G | M | implemented (local PIN login) / planned (Sanctum) |
| SEC-02 | RBAC with plain-English roles; permissions per module action; field-level Hidden Sensitive Fields (server + client) | §4 §5 | M | tested (client) / planned (server) |
| SEC-03 | Device fingerprinting per platform (Tauri UUID/serial/MAC; Capacitor device UUID + attestation; Web WebAuthn/IP/geo) | §6L | S | implemented (device id) / planned (fingerprint) |
| SEC-04 | Device approval workflow; branch IP/geo rules | §6L | S | implemented (approval) / planned (geo) |
| SEC-05 | Remote force lock / wipe | §6L | S | planned (v1-ref wipe) |
| SEC-06 | Immutable audit & threat log (hash-chained) with export | §6A §6L | M | tested (hash chain unit) |
| SEC-07 | Manager PIN / QR step-up with expiry | §6C | M | implemented |
| SEC-08 | Content-security policy, encrypted local storage option, secret handling | G | M | planned |
| BKP-01 | Manual & scheduled AES-256 backups: Local/NAS, Google Drive, Dropbox, OneDrive, S3 | §6L | S | implemented (local JSON) / blocked (cloud OAuth) |
| BKP-02 | Guided restore with validation | §6L | S | implemented |
| BKP-03 | Backup verification & retention policy | G | S | implemented |
| BKP-04 | Server-side DB backups documented (MariaDB) | G | M | planned |
| IMP-01 | 5-step wizard: source → map → options → dry run → commit | §6L | M | implemented (4 steps) |
| IMP-02 | Entities: Products, Multi-barcodes, Stock, Customers, Suppliers, Invoices, POs, Ledgers, Reports | §6L | M | implemented (products, customers, suppliers) / planned (others) |
| IMP-03 | Auto/custom column mapping with saved presets | §6L | M | implemented (auto map) / planned (presets) |
| IMP-04 | Scientific-notation barcode protection | §6L | M | tested (export) / implemented (import) |
| IMP-05 | Field masking in previews by RBAC | §6L | M | planned (v1-ref) |
| IMP-06 | Dry-run error fixing with row-level issues | §6L | M | implemented |
| IMP-07 | 1-click batch rollback | §6L | M | implemented |
| IMP-08 | Export: CSV BOM text-safe; JSON; PDF reports | §6L | M | tested (CSV) |
| IMP-09 | Scheduled exports | G | C | planned |
| IMP-10 | Category / brand normalisation during import | F2 | S | implemented (flag) / planned (normaliser) |

## PWA / PERF / A11Y · Platform

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| PWA-01 | Installable PWA with precache of shell, fonts and seed; update prompt | §2 | M | tested (SW active, offline reload) |
| PWA-02 | Capacitor 8.6 Android/iOS wrapper: camera, Bluetooth printing, device ID, file export | F5 | M | implemented (config + bridge) / planned (native build) |
| PWA-03 | Tauri 2.12 desktop wrapper: printing, serial/USB, auto-update, OS keychain | F5 | M | implemented (config + bridge) / planned (native build) |
| PWA-04 | 3G-optimised: lazy modules, ≤ 350 KB gzip initial, image compression | §2 | M | implemented (307 KB gz main + lazy modules) |
| PERF-01 | 50k-row tables and selects remain smooth (virtualization) | §3 | M | tested (445 rows) / planned (50k fixture) |
| PERF-02 | Cold start ≤ 3 s on 3G after install | PV | M | planned |
| A11Y-01 | Keyboard operability of all overlays and menus; focus restore | G | M | implemented |
| A11Y-02 | Contrast ≥ 4.5:1 in all 16 skin modes | G | M | planned (audit) |
| A11Y-03 | 44 px targets on Touch-Flow; reduced-motion respected | §2 §3 | M | tested |

## DATA · Data layer & integration contract

| ID | Requirement | Source | Pri | Status |
|---|---|---|---|---|
| DATA-01 | All data access via `services/apiClient.ts` + ErpAdapter + Dexie + ErpContext; no mock arrays in components | F5 | M | tested |
| DATA-02 | Preview adapter seeded from exports; HTTP adapter for Laravel 13 (OpenAPI 3.1) | F5 | M | implemented |
| DATA-03 | Zod 4 validation of API responses | F5 | M | implemented |
| DATA-04 | Offline outbox with idempotency keys and retry; sync status surfaced | §2 | M | tested (unit + E2E) |
| DATA-05 | Conflict policy (append-only ledgers, server-wins masters, review queue for drafts) | G | M | implemented (append-only ledgers, server-wins pull) / planned (review queue) |
| DATA-06 | OpenAPI contract document maintained with backend team | F5 | M | planned (endpoint list in TECHNICAL_ARCHITECTURE) |
| DATA-07 | Saved views, prefs, drafts, blocks persisted per user/device | §3 | M | tested |
| DATA-08 | Audit events for every write and contact/share action | §3 | M | tested |


## Additions · enterprise-polish cycle (RAW-07/08 · 2026-11-30)
| ID | Requirement (from RAW-07 §) | Status | Evidence |
|---|---|---|---|
| R7-01 | Fully customizable design system through the admin GUI: layouts, components, colours, typography, spacing, borders, behaviours (§2) | tested | U1–U3, U12, U15, U19 |
| R7-02 | Premium enterprise skins from the 12 supplied palettes with verified contrast (§2) | tested | U2, U13, U14, tokens.test |
| R7-03 | Resizable / draggable / maximizable / fullscreen / minimizable windows and drawers (§3) | tested | U10, U11 |
| R7-04 | Confirmation / warning / info dialogs for destructive actions; never ambiguous or ghost interactions (§3) | tested | U8, U25, C1 |
| R7-05 | Feedback, loading, progress, success, error states everywhere (§3) | tested | U17, ActionButton states |
| R7-06 | Tab grouping, closing, closing all; VS Code / Cursor conventions; no unnecessary scrollbars (§4) | tested | U36, sweep (0 page scroll) |
| R7-07 | Meaningful icons (icon + text default, icon-only compact), tooltips, hints, guided popups (§5) | tested | U7, U44, sweep (0 unnamed buttons) |
| R7-08 | SKU titles alongside SKU codes wherever referenced (§5) | tested | U26, U47 |
| R7-09 | Searchable dropdowns, fixed borders / focus / overlapping outlines, thin hover-expanding scrollbars (§6) | tested | U4, U6, U21–U23 |
| R7-10 | Subtle professional animations, optional feedback sounds, no rainbow borders (§7) | tested | U5, Design System → Motion & sound |
| R7-11 | Genuinely PWA-ready native-like mobile UX (§8) | tested | U20, U40, smoke A9 |
| R7-12 | Smart & dynamic UI: auto-hide empty fields / sections / tabs / cards, context-aware population (§10) | tested | U18, U41 |
| R7-13 | Dropdowns: predefined master lists (City, Country, Categories, Brands, Units, conversions…), keyboard, type-ahead, recents, favourites (§10) | tested | U22–U24 |
| R7-14 | Tables: resize, auto-fit, show/hide, sorting & advanced filtering, presets, sticky, grouping & aggregation, bulk actions, export, reorder, quick row actions, responsive, Excel grid (§10) | tested | U27–U33 |
| R7-15 | Modals / off-canvas hierarchy, sections, hairlines, progressive disclosure, states (§10) | tested | Section / KeyValue / AsyncState (U17), drawers |
| R7-16 | Navigation 3 modes with edge indicator, hover-expand, chevrons, fullscreen toggle (§10) | tested | U34, U35, U38 |
| R7-17 | Mobile single-handed: thumb-reach FAB, bottom sheets (§10) | tested | U40 |
| R7-18 | Contextual actions & mini modals: hover quick actions, right-click menus, Windows-11 motion (§10) | tested | U9, U31, U36 |
| R7-19 | Alerts / confirmations / safety: unsaved alerts, validation summaries, permission notifications (§10) | tested | U43, GuardBar, needs() |
| R7-20 | Quick View on cards / sections / KPIs (§10) | tested | U42, U47 |
| R7-21 | Bulk stage moves in Order Hub (brief ORD-04) | tested | U45 |
| R7-22 | Settings search and section descriptions in the Power Panel | tested | U46 |


## Additions · functional upgrade cycle (RAW-10 · 2026-11-30)
| ID | Requirement (RAW-10 §) | Status | Evidence |
|---|---|---|---|
| R10-01 | Opaque floating surfaces, layering, z-index management (§1) | tested | V1 |
| R10-02 | Consistent context-aware status colour coding (§1) | tested | V4, V6 |
| R10-03 | Structured expanded-row layouts (§1, §6) | tested | V8 |
| R10-04 | Number spinners on hover/focus, configurable ± controls, touch-friendly (§2) | tested | V2, V11 |
| R10-05 | Application-wide hints, info icons, help popups, instructional modals (§2) | tested | V5 |
| R10-06 | Configurable notifications: style, colours, sounds, volume, position, duration, pause-on-hover (§3) | tested | V3 |
| R10-07 | One-click alternatives, multimodal views, AI-assisted recommendations (§4) | tested | V14 |
| R10-08 | Configurable tags for products and customers (§4) | tested | V13 |
| R10-09 | Product images with click-to-zoom (§4) | tested | V12 |
| R10-10 | Continuous scanning: capture all, auto-increment, unknown → create/demand/log, stock badges, one-click restock, AI replenishment (§5) | tested | V15, V21, engines2.test |
| R10-11 | Hover/touch row-action popups, actions column only when enabled, configurable expanded details (§6) | tested | V7–V11 |
| R10-12 | POS: grid/list, tiles, quick keys, % discounts with reasons, override guards, salesperson, note, exchange, price check, F-keys, tendered/change (§7) | tested | V16–V20, V24, pricing.test |
| R10-13 | Chrome-style tabs: groups, search, Ctrl+1…9, previews (§7) | tested | V22 |
| R10-14 | Keyboard, touch and responsive support (§8) | tested | V22, V23, V11, responsive.mjs |
| R10-15 | Business-logic audit corrections with tests (§9) | tested | pricing.test, core.test |
