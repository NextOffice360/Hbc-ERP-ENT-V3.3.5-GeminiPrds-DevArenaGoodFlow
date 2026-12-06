# Document Audit · what was supplied, what it requires, how it connects

Revision 2026-11-30 · Milestone 1 deliverable (Product discovery & document intelligence)

## 1. Complete inventory of supplied files

| # | File | Kind | Size | Content | Role in the product |
|---|---|---|---|---|---|
| F1 | `haseeb_autos_erp_final_english_requirements_user_flow_brief_v3_3_5.md` | Requirements brief (raw vision) | 19.4 KB · 136 lines · 6 sections (1–5 + 6A–6L) | Pain points, shell structure, micro-UX standards, terminology, product-master columns, 12 module/portal areas with connected flows | **Master mandate.** Every requirement traces to a section here |
| F2 | `HaseebAutos Real-Product list.csv` | Legacy desktop-POS export (the brief's "product list2.csv") | 66.4 KB · 424 lines (1 header + 423 rows) | 21 columns: Product Code, Line Item, Category, Sub Category, Conversion Factor, Supplier, Cost Type, Purchase Type, Made in, Product Group, Model, Brand, Product Name, Size, Color, Cost Price, Wholesale Price, Retail Price, Profit(%), Difference, Barcode Customer SKU Code 1 | **Product master seed** (422 usable rows) |
| F3 | `Products-Barcodes and Vendors alternative Sku Codes.csv` | Legacy export (the brief's "barcodes.csv") | 30.9 KB · 446 lines (445 rows) | Product Code, Product Name, Size, Combination, Customer SKU Code 1–5 | **Multi-barcode child list** (87 rows carry a barcode; none carries more than one) |
| F4 | `items-2026-09-18.csv` | Stock snapshot export | 9.8 KB · 101 lines (100 rows) | Code, Item, Line item, Category, Stock, Retail, Wholesale, Cost, Rack, Status | **Only real stock + rack data** (first 100 codes, all ACTIVE, racks A1–A12) |
| F5 | `2nd prompt-confirm.md` | Engineering mandate | 2.8 KB | Locked stack, production compatibility (Laravel 13 / MariaDB / Capacitor 8.6 / Tauri 2.12), open-source only, structural UX rules, Milestone 1 scope | **Stack & process constraints** |
| F6 | `Additional instructions-strongly recommend.md` | Process mandate | 2.4 KB | Audit before code; 11 living documents; functional ≠ visual completeness; status per feature; 7 structured milestones | **Governance for this blueprint** |
| — | v1 reference prototype `HaseebAutos-ERP-ENT-V3.3.5-Gemini` | Working prototype built from F1–F4 before the stack was locked | 50+ source files | Dashboard, shift gate, inventory, POS, purchasing, orders, warehouse, customers, suppliers, studios, reports, messenger, approvals, audit, Power Panel, import, four portal previews | **Behavioural reference** for Milestone 4 (not production code) |

F5 names the brief `haseeb_autos_erp_v3_3_5_requirements_and_user_flow_brief.md`; the supplied file is F1 with a different filename and the same version. Treated as identical.

## 2. Requirements extracted from each file

### F1 — the brief (by section → requirement families, detailed IDs in REQUIREMENTS.md)

| Section | Families extracted | Count |
|---|---|---|
| 1 Pain points & goals | Connected workspace, in-place actions, show-don't-tell, bulk-first, zero hardcoding | UX-01…UX-05 |
| 2 Shell & layout | Core-OS shell (movable/resizable panels, 3-state rail, right dock, bottom tray, Chrome tabs + split), 4 shells, 8 skins × light/dark, top command bar (9 items), PWA 360→1920, offline Dexie, 4 language modes | SH-01…SH-18, TH-01…TH-06, I18-01…I18-05, PWA-01…PWA-04 |
| 3 Micro-UX standards | Hover-reveal ⋮ with 12 standard items, collapse defaults, density modes, `/` search, Esc/outside-click + unsaved guard, auto-draft, ActionButton states, copy & click-to-select, contact popover, 50k virtualized selects, bulk scanner with staging grid, motion policy | UX-06…UX-22 |
| 4 Terminology | 11 plain-English roles, operation terms, 4 warehouse steps, Owner-editable labels | I18-06…I18-09 |
| 5 Product master | Seed from F2+F3, 22 legacy columns, 14 price/marketplace columns, RBAC-hidden cost/margin, text barcodes | DM-01…DM-12 |
| 6A Gate & shift | Hard activity gate (UI+API), shift dashboard with 10 payment buckets, blind close, variance approval, immutable log | GA-01…GA-08 |
| 6B Inventory | Health pills, sticky table, expand rows, Item 360° drawer (8 tabs), Adjust/Transfer modals with live math, margin calculator (forward/reverse, Daraz fees, GST, WHT, competitor) | INV-01…INV-14 |
| 6C POS | Gate → scan → last-sold pill → alternates → hold F6 → promos/loyalty/gift/referral → split payment (7 methods) → PIN step-up → 80mm receipt + warranty QR → offline TMP queue | POS-01…POS-16 |
| 6D Demand → PO → GRN | Unlimited-item demand incl. unlisted parts, AI multi-vendor PO draft, scan PO builder, GRN auto-load, Good/Short/Damaged, OCR bill, WhatsApp arrival alert | DEM-01…DEM-06, PUR-01…PUR-10 |
| 6E Order hub | 10 channels, 8-stage pipeline, partials, backorders, bulk approvals, AI route-grouped challans | ORD-01…ORD-09 |
| 6F Warehouse app | 4 steps with scan tally, bins, totes, short-pick alerts, labels, immutable fulfilment history | WH-01…WH-12 |
| 6G Portals | Supplier portal (6 functions), Field app (5), Driver app (4), Storefront + Customer portal (8) | SUP-01…SUP-06, FLD-01…FLD-05, DRV-01…DRV-04, STO-01…STO-08 |
| 6H Studios | 12 output types, 10 tools, referral commission hold & clawback | LOY-01…LOY-08, STU-01…STU-10 |
| 6I Print & share | Output bar, custom print, auto-print opt-in, print audit + reprint watermark, QR/link strip, copy styled text | PRN-01…PRN-08 |
| 6J Dashboards & finance | KPI cards, gauges, segmented bars, aging buckets, exception cards, scheduled reports via 5 channels, Sheets sync, PDC, petty cash, serial/warranty, approvals + PIN | DSH-01…DSH-08, FIN-01…FIN-06 |
| 6K AI, OCR, Messenger | ✨ at 17 touchpoints, offline bot with KB review queue, cloud escalation (5 providers), 10 agents, hybrid OCR, 3-mode messenger with amber/blue separation and `#` mentions | AI-01…AI-08, MSG-01…MSG-06 |
| 6L Security, backup, import | Device fingerprinting per platform, device approval, IP/geo rules, force lock/wipe, threat log; AES-256 backups to 5 targets; 5-step import wizard with rollback | SEC-01…SEC-08, BKP-01…BKP-04, IMP-01…IMP-09 |

### F2 / F3 / F4 — data requirements implied by the exports

| ID | Requirement implied by the data | Evidence |
|---|---|---|
| DM-13 | Product Code is the natural key; codes are prefixed by brand/line (FL, F1, PRA, IGC, EWDC, LED, MUS…) with three irregular families (`GEN0001-999-999`, `GEN0004-000-000`, `MSP0001-023-999`) | 48 distinct prefixes in F2 |
| DM-14 | "Conversion Factor" is a pack size (12 for 20 rows, 6, 24) → support pack-based purchasing and selling units | F2 |
| DM-15 | Cost Type is always `Fixed`; Purchase Type is always empty → avg-cost vs fixed-cost policy must be a setting | F2 |
| DM-16 | Categories are free text with casing/spelling drift (94 distinct, e.g. `ADDITIVES` vs `Additives`-style, `COLOR WAX & POLISHE`, `ADHESIVE ` with trailing space) → category normalisation tool | F2 |
| DM-17 | Vehicle fitment is almost absent (Model filled on 9 rows) → fitment must be derivable/editable, not required | F2 |
| DM-18 | Barcodes are 11–13 digit numerics (EAN-13 and UPC-A style) and must never be parsed as numbers | F3 |
| DM-19 | Stock and rack exist for only 100 of 422 codes → opening-stock capture (stock take) is a day-one need | F4 vs F2 |
| DM-20 | Suppliers (7), brands (34) and "Made in" (9) are embedded attributes, not master tables → masters must be created from distinct values on import | F2 |

### F5 — stack and process constraints

Locked versions (installed: React 19.3.1, TypeScript 5.9.3, Vite 8.4.0, Tailwind 4.3.5, TanStack Table 8.21.3, Query 5.108.4, Zod 4.6.7, motion 14.14.0, Dexie 4.4.7, html5-qrcode 2.3.8, lucide-react 1.84.0); Laravel 13 / MariaDB 10.11 backend via OpenAPI 3.1; Capacitor 8.6 and Tauri 2.12 wrappers; data access only through `services/apiClient.ts` + Dexie + ErpContext with a swappable preview adapter; open-source only; Milestone 1 scope and the "confirm, list structure, then build" protocol.

### F6 — governance

Audit before code; maintain 11 documents; functional acceptance for shell behaviours; four-state status per feature; seven milestones; the Owner supplies vision, the engineering side supplies research, architecture and product expertise.

## 3. Cross-document relationships

| Relationship | Detail |
|---|---|
| F1 §5 ↔ F2 columns | Every legacy column named in §5 exists in F2 except "Customer SKU / Alternate Barcodes 2–5" (in F3) and "Available / Reserved / Incoming", "Rack / Bin", "Status" (only Available/Rack/Status, and only in F4). Avg Cost is not in any file (only fixed Cost Price) |
| F1 §5 ↔ F3 | F3 is the "multi-barcode child list". 23 codes in F3 (`MSP0001-000-999` … `-023-999`, a colour-variant family named "mus") have no parent in F2 |
| F1 §6B/§6C ↔ F4 | Rack (A1–A12) and Stock drive the Item 360° drawer and POS stock badges; F4 covers the first 100 codes only |
| F1 §2/§3 ↔ F5 structural rules | F5 restates the §2/§3 rules verbatim and binds them to the locked stack; no conflict |
| F1 §6K "Dexie 4", "motion" ↔ F5 | The brief already names Dexie 4 and `motion`; F5 adds the rest of the stack |
| F5 Milestone 1 ↔ F1 §3 | All 11 Milestone-1 primitives map one-to-one to §3 micro-UX standards (built and tested, see QA_AUDIT) |
| F6 milestones ↔ F5 execution order | Compatible: F5's Milestone 1 = F6's milestone 3 (shell & design system) first half. This blueprint satisfies F6 milestones 1–2 |
| v1 prototype ↔ F1 | Implements most of §6A–§6L behaviourally; it is the visual/functional reference for Milestone 4 but is **not** on the locked stack |

## 4. Conflicts, ambiguities and how they are resolved

| # | Item | Resolution adopted (Owner may override) |
|---|---|---|
| C1 | Brief refers to `product list2.csv` and `barcodes.csv`; supplied files are F2/F3 with other names | Treat F2=product list, F3=barcodes; import wizard accepts either header set |
| C2 | "FBR Section 6A WHT (ATL/Non-ATL)" — under the Finance Act 2025 section 6A regime the deduction is 1% on digital payments via payment intermediaries and 2% on cash-on-delivery via couriers, as a final tax, not filer-dependent; ATL/Non-ATL differentiation applies to other withholding sections (e.g. 236H on distributor sales) | Model tax rules as a configurable table (rate per collection channel × filer status). Defaults: 1% digital / 2% COD; ATL toggle retained for other sections. Accountant to confirm applicability per channel (GAP G-TAX-2) |
| C3 | "Provincial GST (15%/16%)" in the margin calculator — provincial sales tax applies to **services** (marketplace fees: Punjab 16%, Sindh/KP/Balochistan 15%); sales tax on **goods** is federal 18% (+4% further tax to unregistered buyers) | Calculator applies provincial rate to marketplace fees and federal rate to goods; both configurable |
| C4 | "Daraz commissions & handling (~25–38%)" | Daraz automotive commission is category-based (≈8.6%; oils & fluids 4.3%; motorcycles 2.5–3%), plus payment fee (1.25–2.25%), 16% tax on fees, shipping/packaging/FBD handling and campaign co-funding; total deductions can reach the quoted band. Rates are a Power-Panel table with effective dates |
| C5 | "7-currency indicator" — currencies not named | Default PKR base + USD, AED, SAR, GBP, EUR, CNY; Owner-editable list and manual/API rates |
| C6 | "17 touchpoints" for AI lists 10 areas; "10 agents" unnamed | Touchpoint and agent catalogue defined in REQUIREMENTS (AI-01, AI-06) |
| C7 | "Offline O1" for Field/Driver apps undefined | Interpreted as offline-first tier 1: full read + queued writes, TMP numbering, auto-sync |
| C8 | FIFO / LIFO named in terminology while F2 uses fixed cost | Costing method is a policy (Fixed / Weighted average / FIFO); FIFO/LIFO terms appear only when that policy is on |
| C9 | 12 output types and 10 studio tools listed without specs | Each enumerated with fields and print sizes in REQUIREMENTS LOY/STU |
| C10 | Shift gate "blocks … in both UI and API" | Client blocks and the Laravel API must reject with 423-style error when no open shift (contract in TECHNICAL_ARCHITECTURE) |
| C11 | "TMP-" numbering for offline documents | Local provisional numbers `TMP-<branch>-<base36>`; final sequential numbers assigned by the server on sync; both printed on the reprint |
| C12 | F6 asks for drag-to-move and resize that "actually" work | Shell acceptance criteria written as testable behaviours (APPLICATION_SHELL § Functional acceptance) |

## 5. Missing requirements (summary — full detail in GAP_ANALYSIS.md)

Tax regime definition (registration status, Tier-1 status, STRN/NTN, HS codes, rate per item, further tax, Third-Schedule MRP items, FBR fiscalization) · accounting depth (credit notes, supplier payments & aging, cash/bank book, expense categories, GL export) · purchase returns & supplier claims flow · pricing engine (price lists per customer group, effective dates, promotions rules) · units of measure and pack conversions · stock take / cycle count · serial & batch/expiry · multi-till and cashier handover · hardware (printers, drawer, scanner, customer display) · user onboarding & permissions administration · notification centre · quotation → order → invoice chain · delivery challan vs invoice · installment/partial payment schedules · returns policy and restocking fee · data retention and legal archive · accessibility baseline · sync conflict policy · WhatsApp Business API / SMS gateway providers · Daraz/WooCommerce/Shopify API scopes · OCR and local-LLM engine choices · Google Sheets authorisation.

## 6. Functional gap analysis (summary)

Of 280 requirement rows in REQUIREMENTS.md: 49 are `tested` (token engine, language modes, primitives, data layer), 20 `implemented`, 207 `planned`, 4 `blocked` (FBR registration/sandbox, marketplace seller APIs, messaging providers, Google OAuth). The v1 reference covers ≈140 of the planned rows behaviourally (marked "v1-ref").

## 7. Recommended features (summary — detail in GAP_ANALYSIS § F)

FBR fiscalization module with offline queue · Raast dynamic QR at the counter with webhook confirmation · wallet transaction-ID capture with duplicate-reference guard · 4% further-tax handling and CNIC/NTN capture rules · day-close Z-report and cash-drawer kick · price lists with effective dates and approval · promotions rule engine · stock-take sessions with variance posting · OEM cross-reference catalogue and vehicle make/model/year fitment · kits/bundles · quotation → order conversion · credit notes & supplier debit notes · notification centre with deep links · hardware profile per terminal · onboarding tours · keyboard-first POS mode.

## 8. Screen and module inventory (summary)

27 modules / 5 portals · 162 screens, drawers, modals and portal pages enumerated in SCREEN_INVENTORY.md (12 shell surfaces, 114 ERP surfaces, 36 portal/storefront surfaces). Status today: 7 tested (component-level: theme studio sections, bulk edit, QR/barcode generators, export engine, block settings), 154 planned, 1 blocked (channel sync status, credentials).

## 9. Data audit of the exports (decisions needed are marked ►)

| Finding | Count | Effect | ► Decision / action |
|---|---|---|---|
| Product rows usable | 422 of 423 | 1 blank totals row skipped (Difference 79,111.38 = column sum) | none |
| Wholesale price higher than retail | 133 | Margin and tier logic inverted for these SKUs | ► Owner to confirm whether "Wholesale" in the legacy POS was a list/MRP column or a data-entry error; app flags `WS>RT` and never auto-fixes |
| Cost higher than wholesale | 1 (`EWDC003`: cost 3,300 > wholesale 2,630, retail 4,125) | Negative wholesale margin | ► likely typo (3,630) |
| Zero cost or zero retail | 12 (incl. `BULL001–005`, `UNIC007/011/013/014`, `MFIBR02/05`, `IGC00040`) | Cannot sell; excluded from POS | ► prices needed |
| Incomplete record | 1 (`MSP0001-023-999`, name "mus") | Draft status | ► complete or delete; its 23 colour variants exist only in F3 |
| Orphan variant codes in F3 | 23 | Barcodes file references products missing from F2 | ► decide whether the MSP colour range is live stock |
| Items without any barcode | 335 of 422 | Camera scanning impossible for them; label printing uses CODE128 of SKU | Label Studio prints SKU barcodes; capture barcodes during GRN |
| Multi-barcode rows | 0 | Child-list capability unused today | none |
| Real stock & rack rows | 100 | Remaining 322 have no opening stock | ► stock take before go-live (IMP/INV requirement) |
| Suppliers embedded | 7 (one marked "(OLD)") | Masters created on import | ► confirm active suppliers and terms |
| Category drift | 94 categories, 80 sub-categories, casing/spelling variants | Filters fragment | Normalisation tool with merge suggestions (IMP-10) |
| Vehicle fitment | 9 rows | Fitment finder empty | Owner/AI-assisted fitment enrichment (INV-15) |
| Pack size | 22 rows with factor 6/12/24 | Needed for carton purchasing | Supported (packSize) |
| No customers, suppliers' contacts, sales history, opening balances, branches, tax registration | — | Demo data used in previews | ► supply exports or capture during onboarding (GAP B) |

## 10. Decision outcome (2026-11-30)

The Owner answered the ► items with one rule: *do not hardcode anything; make them configurable, customizable; the Owner can change, enable, disable or toggle any time.* Every ► above therefore became an entry in the policy registry (`src/services/policies.ts`, 17 groups, hybrid defaults) with a Power Panel editor and, where data is affected, an explicit "Apply now" action that re-reads the untouched legacy values. The import report and the raw export columns are preserved so any interpretation can be reversed.
