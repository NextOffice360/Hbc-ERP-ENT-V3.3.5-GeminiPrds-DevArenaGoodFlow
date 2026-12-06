# Product Vision · Haseeb Autos ERP v3.3.5-SOT

Revision 2026-11-30

## 1. One-paragraph vision

Haseeb Autos ERP is a Pakistan-first, offline-first operating system for an auto-parts business that sells across the
counter, to dealers, from a warehouse and on every marketplace at once. Staff land on one connected workspace, see the
business state as badges, pills and gauges rather than paragraphs, and complete every task in place — scan, decide,
act — in English, Urdu or Roman Urdu. The Owner configures everything (thresholds, fees, labels, skins, animations,
permissions) from a Power Panel and never waits for a developer. It must feel like a modern desktop application
(Chrome tabs, Google Workspace docks, WhatsApp ergonomics) while running from a 360 px phone to a 1920 px desk,
as a PWA, a Capacitor app and a Tauri desktop app.

## 2. The business this serves (from the data, not assumptions)

- Catalogue of 422 SKUs across 11 lines: Car Care (229), Ignition / spark plugs (51), Perfumes & fresheners (46),
  DC wiring (37), LED lighting (25), spray paint (24), gadgets and general accessories.
- 34 brands (Flamingo, Prato, NGK, Musavir, Formula1, ASP, Unicorn, Denso …), 7 suppliers (Ahsan Traders supplies 247 SKUs),
  origin mix China / Pakistan / Japan / USA / UAE / UK / Korea.
- Price architecture already in use: Cost, Wholesale, Retail; pack sizes of 6/12/24; racks A1–A12.
- Channels named in the vision: counter retail, wholesale dealers (Khata credit), field salesmen, own storefront,
  Daraz FBM/FBD, WooCommerce, Shopify, Amazon, PakWheels, OLX.

## 3. Pain points → product principles

| Pain point (brief §1) | Principle | How it shows up |
|---|---|---|
| Related data scattered across 5–10 pages | **Connected workspace** | Item 360°, Order 360°, Customer 360° drawers; PO and GRN in one module; split view; context docks |
| Navigation for every step | **In-place actions** | Drawers, modals with live math, expandable rows, popovers, bulk bars |
| Instruction walls | **Show, don't tell** | KPI pills, status badges, gauges, counts, one-click actions; guides live behind `?` and ⋮ |
| One record at a time | **Bulk-first** | Multi-select everywhere, continuous scanning into staging grids, bulk edit/print/approve |
| Developer dependency | **Zero hardcoding** | Every threshold, label, fee, column, animation and permission is a policy in the Power Panel |
| Unreliable connectivity & power | **Offline-first** | Dexie as local system of record, outbox sync, TMP numbering, auto-draft of every form |
| Cryptic systems | **Pakistan-first plain language** | Owner, Cashier / Salesman, Khata, GRN, Return & Inspection, Bayana; Urdu Nastaliq with LTR numerals |

## 4. Personas (the 11 roles) and what "done" looks like for each

| Role | Primary goals | Home surfaces | Sensitive fields |
|---|---|---|---|
| Owner | Exception-first control, margins, cash, approvals, configuration | Owner Dashboard, Approvals, Power Panel, Reports | sees all |
| Manager | Run the day: shift variance, overrides, stock moves, staff | Shift & Shop Gate, Inventory, Approvals | sees all |
| Cashier / Salesman | Sell fast and correctly; hold bills; split payments | Counter POS, Customers | cost, margin, stock value hidden |
| Accountant | Khata aging, PDC, petty cash, supplier payables, tax reports | Customers & Khata, Suppliers, Reports, Finance | sees all |
| Field Salesman | Route, van stock, quick wholesale orders, collections | Field app | cost hidden |
| Warehouse / Storekeeper | Receive, bin, pick, pack, dispatch without errors | Warehouse app, GRN | cost hidden |
| Delivery Driver | Load tally, deliver with proof, collect COD, hand over | Driver app | all prices except COD amount hidden |
| Support Agent | Answer customers with the record attached; returns | Messenger, Orders, Customers | cost hidden |
| Supplier / Marketplace Vendor | Accept POs, propose rates, send ASN, upload invoices, see payment status | Supplier portal | only own POs |
| Wholesale Customer / Dealer | Order, see Khata, pay, track | Customer portal / Storefront | own data |
| Referral Agent / Mechanic | Earn commission on referred sales; see payouts | Referral card, Customer portal | own data |

## 5. Product pillars (brief §6 A–L) in priority order for delivery

1. Gate & Shift control (nothing moves without an open shift)
2. Inventory & product master (the data everything else trusts)
3. Counter POS with Khata and split payments (daily revenue)
4. Customers & Khata (the credit book that funds wholesale)
5. Demand → Purchasing → GRN (keeping shelves full)
6. Order hub + Warehouse app (multi-channel fulfilment)
7. Print, labels, cards, QR (every document shareable)
8. Dashboards, reports, finance controls (PDC, petty cash, approvals)
9. Portals and storefront (dealers, suppliers, drivers, field, customers)
10. AI, OCR, messenger (assistive layer on top of solid data)
11. Security, backup, import/export (trust and continuity)

## 6. Success metrics (to be instrumented, baseline from v1 prototype telemetry is zero)

| Metric | Target |
|---|---|
| Counter sale, scan to receipt | ≤ 20 s median; zero blocked sales when offline |
| Stock accuracy after stock take | ≥ 98 % by value; every move has a reason and a user |
| Khata days-sales-outstanding | visible per dealer; 90+ bucket trending down month on month |
| Order cycle (Daraz/online) | New → Dispatched ≤ 24 h; short-pick rate < 1 % |
| Owner configuration | 100 % of thresholds, labels, fees, columns and skins editable without code |
| Reliability | Cold start ≤ 3 s on 3G after first install; all forms recover drafts after reload |
| Adoption | Each role completes its core flow on first day with no written manual (hints only) |

## 7. Non-goals for v3.3.5 (explicitly out, candidates for later)

Full double-entry general ledger and statutory financial statements (export to the accountant's system instead) ·
payroll and attendance (HR touchpoint limited to staff advances and permissions) · manufacturing/assembly ·
multi-company consolidation · native marketplace listing creation (sync orders and stock first, listings later) ·
customer-facing mobile app beyond the PWA storefront and portal.

## 8. Risks that shape the architecture

| Risk | Mitigation |
|---|---|
| Tax compliance (FBR POS integration, e-commerce withholding) changes yearly | Tax rules are data with effective dates; fiscalization isolated behind an adapter with a sandbox mode |
| Connectivity and load-shedding | Offline-first by default; UPS-friendly auto-draft; TMP numbering; conflict policy defined |
| Data quality of the legacy export | Import wizard with dry-run, anomaly badges, rollback; stock take before go-live |
| Scope breadth | Milestone gates with functional acceptance; v1 reference prevents re-discovery |
| Hardware diversity (printers, scanners) | Printing and scanning behind bridges (browser print → ESC/POS via Capacitor/Tauri) |
