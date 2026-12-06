# Gap Analysis · what the vision needs that the documents do not yet say

Revision 2026-11-30. Each gap has an ID (G-…), an impact, a recommendation and the requirement it spawned.
Items marked ► need an Owner decision; items marked ◆ need external credentials or a backend endpoint.

## A. Missing business requirements

| ID | Gap | Why it matters | Recommendation | → Requirement |
|---|---|---|---|---|
| G-TAX-1 | The brief never states the business's **sales-tax position**: registered or not, Tier-1 retailer or not, STRN/NTN, province | Decides whether every receipt must carry an FBR fiscal invoice number + QR (Tier-1 POS integration under the Sales Tax Act s.3(9A) / Rules; digital invoicing under S.R.O. 69(I)/2025), whether 18 % sales tax and the 4 % further tax for unregistered buyers are charged, and whether CNIC/NTN is captured | ► Owner/accountant to state registration status and Tier-1 status. Build a **Fiscalization adapter** (sandbox/live/off) so the POS prints FBR number, QR and logo when on, and queues invoices offline for transmission within the prescribed window | POS-16, POS-17, DM-23 |
| G-TAX-2 | "Section 6A WHT (ATL/Non-ATL)" does not match the 2025 regime: section 6A is a final tax of 1 % on digital payments via payment intermediaries and 2 % on cash-on-delivery via couriers; it is not filer-dependent. Filer-dependent withholding applies under other sections (e.g. 236H) | Margin calculator and marketplace settlement reconciliation would be wrong | Tax rule table keyed by **collection channel** (gateway / courier COD / marketplace payout) × filer status × effective date; defaults 1 % / 2 %; ATL toggle kept for sections where it applies. Reconcile Daraz statements line by line (commission, payment fee, tax on fees, WHT, shipping) | INV-08, INV-09, ORD-08 |
| G-TAX-3 | Provincial "GST 15 %/16 %" is a tax on **services** (applies to marketplace commissions/fees: Punjab 16 %, Sindh/KP/Balochistan 15 %); tax on **goods** is federal 18 % | Wrong base in the calculator | Separate "tax on fees" (provincial) from "tax on goods" (federal) in the fee engine | INV-08 |
| G-TAX-4 | Third-Schedule goods (sold at printed retail price) and reduced-rate goods are not identified; HS codes absent | FBR invoices require HS code and correct rate per item | Add HS code + tax treatment to the product master; import mapping | DM-23 |
| G-FIN-1 | No credit note / debit note concept; returns described only operationally | Refunds, RMA, supplier claims and tax reporting need documents, not deletions | Credit notes (customer) and debit notes (supplier) with reasons, linked to original invoice/GRN | FIN-05, POS-13, PUR-07 |
| G-FIN-2 | Supplier side has no payables, payment allocation or aging | Owner cannot see what is owed to whom | Supplier ledger mirroring Khata (bills from 3-way match, payments, aging) | PUR-06, PUR-08 |
| G-FIN-3 | No cash & bank book, expense categories or GL export | Accountant cannot close a month | Cash/bank book fed by shifts, collections, payments, expenses; CSV/GL export | FIN-06 |
| G-FIN-4 | Advance token (Bayana) accounting undefined | Customer money held before supply must be tracked and refundable | Advance liability per customer; apply on invoice; refund flow | DEM-05 |
| G-FIN-5 | Approval matrix thresholds (who approves what above which amount) absent | Approvals inbox has no rules | Policy table: type × amount band → approver roles; PIN step-up for counter overrides | FIN-04 |
| G-INV-1 | Opening stock for 322 of 422 SKUs is unknown | Inventory truth is impossible without it | Stock-take sessions (scan, count, variance, post) before go-live and periodically | INV-16, DM-19 |
| G-INV-2 | Costing method not defined (export shows fixed cost; brief mentions FIFO/LIFO) | Margins, stock value and profit depend on it | Policy with default Weighted Average on GRN; FIFO optional later | DM-15 |
| G-INV-3 | Units of measure and pack conversions only implied (Conversion Factor) | Cartons in, pieces out | Pack size per SKU; purchase in packs, sell in units | DM-14 |
| G-INV-4 | Serial / batch / expiry absent (oils, coolants, batteries) | Warranty and recalls | Optional tracking per category | INV-17 |
| G-INV-5 | Kits/bundles (e.g. shampoo + cloth combo) absent | Promotions and upsell | Kit SKU with component deduction | INV-18 |
| G-INV-6 | Vehicle fitment data is almost empty in the export (9 rows) | "My Garage" finder and fitment search would be empty | Fitment catalogue + AI-assisted enrichment + capture on product form | DM-17, INV-15 |
| G-INV-7 | OEM part numbers named as a search key but no field | Mechanics search by OEM | OEM cross-reference field (multi) | DM-12 |
| G-PRC-1 | Pricing engine undefined: effective dates, price lists per customer group, approval of price changes | Price changes today are silent and immediate | Price list versions with effective dates; change approval above policy %; history on Item 360° | new PRC-01..03 (roadmap M4) |
| G-PRC-2 | Promotions mentioned as a POS step with no rule model | Cannot run Eid/dealer schemes | Rule engine: buy-X-get-%, basket threshold, customer group, date window, channel | POS-06 |
| G-SAL-1 | Quotation → order → invoice chain and delivery challan vs invoice not distinguished | Wholesale needs quotes and challans before invoices | Document types with conversion, numbering series per branch | POS-19, ORD-05 |
| G-SAL-2 | Installments / partial payment schedules for dealers | Khata reality | Payment plan on invoice with reminders | CUS-05, CUS-06 |
| G-SAL-3 | Returns policy (window, restocking fee, condition grades) | RMA decisions are ad hoc | Policy fields; applied in Return & Inspection | ORD-07 |
| G-OPS-1 | Multi-till / multiple cashiers per shift and handover | Busy counters | Till per cashier within a shift; handover count | GA-06 |
| G-OPS-2 | Day-close Z-report and reprint | Legal and management | Z-report document from shift | GA-05 |
| G-OPS-3 | Hardware: receipt printer, cash drawer, customer display, barcode gun config per terminal | Nothing prints without it | Hardware profile per device; ESC/POS bridge | PRN-05, PRN-06, POS-18 |
| G-OPS-4 | User onboarding, invitations, password/PIN policy, permission editing UI | Owner must manage staff alone | Staff management module (create user, assign role & branch, reset PIN) | SEC-01, SEC-02 |
| G-OPS-5 | Notification centre (read/unread, deep links) separate from approvals | Alerts disappear | Notification store with actions | MSG-06 |
| G-OPS-6 | Data retention / archive rules | Years of ledgers on phones | Archive policy; server retains; device keeps a rolling window | DATA-05 |
| G-UX-1 | Accessibility baseline unspecified | 16 skin modes can break contrast | Contrast audit per skin, focus order, screen-reader labels | A11Y-01..03 |
| G-UX-2 | Brand assets (logo, header) per skin | Receipts and cards need them | Power Panel → Brand | TH-06 |

## B. Missing data (nothing supplied yet)

| ID | Missing | Needed for | ► Action |
|---|---|---|---|
| G-DATA-1 | Customer master (dealers, retail, mechanics) with phones, limits, balances | Khata, POS, portals | export from the old system or capture in onboarding |
| G-DATA-2 | Supplier contacts, terms, opening payables | Purchasing, portal | supply or capture |
| G-DATA-3 | Sales history | Last-sold price, dead stock, forecasts | optional export |
| G-DATA-4 | Opening balances (Khata, payables, cash, bank) | Finance truth | accountant to provide a cut-off date |
| G-DATA-5 | Branch / warehouse list and addresses | Multi-branch stock | confirm (default: Main Shop, Central Warehouse, Wholesale Counter) |
| G-DATA-6 | Tax registration (NTN, STRN, province, Tier-1 status), bank/Raast merchant details | Receipts, fiscalization, QR payments | supply |
| G-DATA-7 | Product images and HS codes | Storefront, FBR | supply or enrich |
| G-DATA-8 | Marketplace accounts and fee statements | Fee table calibration | supply a recent Daraz statement |

## C. Data-quality findings in the exports (from DOCUMENT_AUDIT § 9)

133 wholesale > retail · 1 cost > wholesale · 12 zero prices · 1 incomplete record · 23 orphan variant codes · 335 SKUs without barcode · 322 without opening stock · category drift across 94 categories · fitment on 9 rows.
The import wizard surfaces each as a row-level issue; nothing is auto-corrected.

## D. Ambiguities resolved (defaults adopted; see DOCUMENT_AUDIT § 4 C1–C12)

Currencies list · agent catalogue · "O1 offline" · costing method · TMP numbering · API-side gate enforcement · Daraz fee band · tax bases.

## E. Technical gaps

| ID | Gap | Recommendation | Status |
|---|---|---|---|
| G-TECH-1 | Sync conflict policy | Append-only for ledgers (sales, movements, audit); last-writer-wins with version check for masters; drafts never auto-merge; review queue for rejected outbox items | planned (DATA-05) |
| G-TECH-2 | Authentication & device trust flow | Sanctum personal tokens per device; device approval by Manager; PIN step-up; token refresh | planned (SEC-01..04) |
| G-TECH-3 | Thermal printing from web | Browser cannot reach Bluetooth Classic printers; use Capacitor plugin (ESC/POS bytes) on Android/iOS, Tauri command (USB/serial/network) on desktop, `@media print` 58/80 mm fallback; Urdu rendered as raster | planned (PRN-05) |
| G-TECH-4 | Marketplace APIs | Daraz Seller Center API (orders, stock, prices), WooCommerce REST + webhooks, Shopify Admin API; Amazon/eBay later | ◆ blocked (credentials) |
| G-TECH-5 | Messaging providers | WhatsApp Business API (Meta or BSP), SMS gateway (local aggregator), email (SMTP) with template approval | ◆ blocked (accounts) |
| G-TECH-6 | OCR engine | Self-hosted (Tesseract/PaddleOCR server) with on-device fallback; confidence per field | planned (AI-07) |
| G-TECH-7 | Local LLM feasibility | WebGPU small models only on capable devices; default to retrieval + rules; cloud escalation optional | planned (AI-02, AI-05) |
| G-TECH-8 | Google Sheets sync | OAuth client + service account; append rows per report | ◆ blocked (OAuth client) |
| G-TECH-9 | Backup encryption & targets | AES-256-GCM in browser (WebCrypto) before upload; provider SDKs via backend | planned (BKP-01) |
| G-TECH-10 | FBR fiscalization | PRAL/licensed-integrator API; sandbox first; queue & retry; invoice number from FBR before print or marked offline | ◆ blocked (registration) |
| G-TECH-11 | Payment rails | Raast P2M dynamic QR through bank/EMI with webhook; JazzCash/EasyPaisa merchant APIs; transaction-ID capture now | planned (POS-14, POS-15) |
| G-TECH-12 | Testing & CI | Vitest unit (encoders, tax engine, list engine), Playwright e2e (flows), visual snapshots per skin | planned |

## F. Recommended features beyond the brief (with rationale)

| ID | Feature | Rationale | Priority |
|---|---|---|---|
| R-01 | FBR fiscalization module (Tier-1 POS + digital invoicing) with offline queue, sandbox toggle, verification QR | Legal requirement if Tier-1 or registered; penalties and input-tax cuts otherwise | M (conditional) |
| R-02 | Raast dynamic QR at the counter + static Raast/Till QR on receipts and statements | Zero-fee instant settlement; customers pay from any bank/wallet app | S |
| R-03 | Wallet transaction-ID capture with duplicate-reference guard | Prevents double-crediting screenshots of JazzCash/EasyPaisa payments | M |
| R-04 | Further-tax (4 %) and CNIC/NTN capture rules | Required for registered sellers on invoices to unregistered buyers | M (conditional) |
| R-05 | Day-close Z-report, cash-drawer kick, customer display | Standard counter controls | S |
| R-06 | Price lists with effective dates and change approval | Stops silent margin erosion; audit of price history | M |
| R-07 | Promotions rule engine (basket, group, window, channel) | Eid/dealer schemes without code | S |
| R-08 | Stock-take sessions with variance posting | Opening stock and periodic truth | M |
| R-09 | OEM cross-reference + vehicle make/model/year fitment catalogue | Core of auto-parts search and storefront finder | S |
| R-10 | Kits/bundles | Upsell combos | C |
| R-11 | Quotation → order → invoice; delivery challan | Wholesale document reality | S |
| R-12 | Credit/debit notes | Returns, claims, tax | M |
| R-13 | Notification centre with deep links | F6 rule: notifications must lead to action | M |
| R-14 | Hardware profile per terminal | Printing/scanning reliability | M |
| R-15 | Onboarding tours and role-based first-run checklists | "No manual" adoption target | S |
| R-16 | Keyboard-first POS mode (Classic-Desk shell) | Wholesale counter speed | S |
| R-17 | Marketplace settlement reconciliation (statement import → expected payout vs received) | Catches fee and WHT leakage | S |
| R-18 | Duplicate customer detection by phone | Khata integrity | M |
| R-19 | Audit hash-chain and export | Immutability claim becomes verifiable | S |
| R-20 | Contrast and RTL audit per skin in CI | 16 modes × RTL | S |

## G. Decisions requested from the Owner (blocking or shaping)

1. Sales-tax registration status, province, Tier-1 status, NTN/STRN (G-TAX-1).
2. Meaning of the legacy "Wholesale" column where it exceeds retail (C: data audit).
3. Live or dead: the MSP colour-variant range and the 12 zero-price SKUs.
4. Branch list and default racks; opening stock plan (stock take date).
5. Costing method (default Weighted Average).
6. Which channels are live on day one (Daraz FBM/FBD, WooCommerce, Shopify…) and their account access.
7. Messaging provider preference (WhatsApp Business API via a BSP, SMS gateway).
8. Hardware inventory: printers (model, interface), scanners, drawers, Android/Windows devices.
9. Referral commission % and return-window days; loyalty earn/redeem rates; discount-without-PIN threshold.
10. Backup targets and retention; who may approve variances and price changes.

### G.1 Resolution (Owner, 2026-11-30): hybrid — every decision is a setting

| # | Decision | Where it lives now | Hybrid default |
|---|---|---|---|
| 1 | Sales-tax status, province, Tier-1, NTN/STRN | Power Panel → Tax profile & FBR (`taxProfile.*`, fiscalization off/sandbox/live) | unregistered · Punjab · fiscalization off |
| 2 | Legacy "Wholesale" meaning | Power Panel → Data interpretation (`dataInterpretation.legacyWholesaleMeaning`, badges, mark-reviewed) | read as wholesale, badge visible, raw value kept as `legacyWholesale` |
| 3 | Zero-price SKUs and MSP variants | Power Panel → Data interpretation (`zeroPriceHandling`, `mspVariantHandling`, "Apply now") | draft (visible, not sellable) |
| 4 | Branches, opening stock, costing | Power Panel → Company (branch list editable) · Policies → Inventory (`costingMethod`, `openingStockMode`) · Products → Stock take | 3 branches · weighted average · count rack by rack |
| 5 | Channels, messaging, hardware | Power Panel → Modules & channels (per-channel enable + manual/API) · Messaging providers · Company → Terminals (printer, paper, drawer, scanner) | POS, Storefront, Wholesale, Field, Daraz, WooCommerce, OLX, PakWheels on (manual) · WhatsApp via wa.me · one browser-print terminal |
| 6–10 | Referral %, loyalty rates, PIN threshold, backup targets, approvers | Policies → Loyalty / Pricing / Approval matrix · Backup & restore | 3 % · 7-day hold · 5 % without PIN · local backups · Owner + Manager |
