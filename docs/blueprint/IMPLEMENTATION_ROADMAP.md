# Implementation Roadmap · milestones, order of work, decision log

Revision 2026-11-30 (end of the Milestone 3–6 build cycle). Each milestone ends with a review gate; nothing is marked done without the acceptance evidence in QA_AUDIT.md.

## Milestone 1 · Product discovery & document intelligence — DONE
Deliverable: DOCUMENT_AUDIT.md (file inventory, requirements per file, cross-document map, conflicts, data audit).

## Milestone 2 · Complete ERP architecture & missing-feature analysis — DONE
Deliverables: PRODUCT_VISION, REQUIREMENTS, GAP_ANALYSIS, MODULE_ARCHITECTURE, SCREEN_INVENTORY, USER_FLOWS, DESIGN_SYSTEM, APPLICATION_SHELL, TECHNICAL_ARCHITECTURE, this roadmap, QA_AUDIT; token engine + 11 primitives + data layer.

## Milestone 3 · Application shell & design system — DONE
Shipped in `src/shell/`: synchronous layout store persisted per device × shell (`prefs['layout:<shell>']`) and mirrored across windows; `ResizeHandle` (pointer + keyboard + double-click reset) on rail, dock and split; Chrome-style tabs (open/focus existing, pin, drag-reorder, middle-click close, close others/right, duplicate, split, pop-out via `window.open` + BroadcastChannel, Alt+1…9, Ctrl+W); rail with 3 states, drag-reorder, hide, live badges; right dock with 9 reorderable/hideable panels plus docked blocks; bottom tray; top command bar (branch switcher, palette trigger, live gate pill, truthful sync pill, bell, language, mode, dock toggle, role preview); command palette over the adapter (products, customers, orders, invoices, modules, actions, settings); notification centre with deep links and inline approve/reject; mobile shell (bottom nav, FAB, module drawer, sheets); Classic-Desk / Touch-Flow / Focus-Zen variants; per-tab error boundary; PIN login screen.
Acceptance: A1–A15 all pass (`docs/qa/smoke-m3-m6.json`).

## Milestone 4 · Core modules & workflows — DONE
Order delivered: Gate & Shift → Products & Stock (catalogue, Item 360°, adjust/transfer, stock take, price lists, ledger, margin calculator) → Counter POS (cart, tiers, last-sold, hold/recall, promotions/loyalty/gift/referral, split payment, PIN, receipts, offline TMP → final, returns & credit notes, quotations) → Customers & Khata (360°, collections, PDC register, statements, reminders, merge) → Demand → Purchasing (reorder proposals, PO lifecycle, supplier response, GRN with weighted-average costing, bills 3-way match, payments, debit notes) → Order Hub + Warehouse Floor (pipeline, pick lists by rack, scan-verify pack, dispatch, POD/COD, RMA) → Suppliers, Finance (cash & bank book, receivables, payables, notes, PDC, FBR queue, sync outbox) & Approvals (matrix-driven) → Studios & Print (receipt template, label studio, cards/QR, print queue) → Dashboard & Reports → Import/Export (wizard + rollback), Audit, Staff & Devices, Power Panel (14 sections), Portals & Apps previews, Help.
Every write goes through `services/core/*` inside Dexie transactions with audit (hash chain) + outbox + events; see TECHNICAL_ARCHITECTURE § 4.
Owner decisions 1–5 are policies in `services/policies.ts` and editable in the Power Panel (Tax profile & FBR · Data interpretation & seed · Policies & thresholds → Inventory · Company, branches & terminals · Marketplace fees / Modules & channels).

## Milestone 5 · AI agents & automation — DONE
10 rule-based agents (reorder, price anomaly, khata risk, stock-out watch, duplicate SKU, dead stock, cash variance, SLA breach, competitor watch, fraud pattern) with explanations and executable actions; de-duplicated findings; scheduler tick (intervals per agent, policy-controlled); local assistant (Roman Urdu + English intents over Dexie); KB self-grooming queue; OCR review queue with confidence fields; cloud provider switch (adapter calls remain planned until keys exist).

## Milestone 6 · PWA & adaptive mobile experience — DONE (web layer)
Hand-written service worker (precache shell, cache-first assets, network-first navigation, SWR for seed/samples), web manifest with shortcuts, install prompt and update banner in the user menu, offline reload verified in Chromium; `capacitor.config.ts`, `src-tauri/tauri.conf.json`, `services/native.ts` bridge contract (ESC/POS, drawer, scanner, share, haptics) with web fallbacks. Native binaries are not built here (no Android SDK / Rust toolchain in the sandbox) — build instructions in `src-tauri/README.md` and TECHNICAL_ARCHITECTURE § 11.

## Milestone 7 · Full functional & visual QA — CONTINUOUS
Current pass: `npm run check` (tsc strict · 22 Vitest tests · Vite build) and `npm run e2e` (32 Playwright checks, desktop 1440 px + mobile 390 px, 0 console errors, 36 new screenshots). Remaining QA backlog: 50k-row fixtures, contrast audit across 16 skin modes, snapshot matrix per shell × language, security review once the API exists.

## Enterprise-polish cycle (RAW-07/08) — DONE · 2026-11-30
Token engine v2 + 9 palette skins + Design System playground · Tooltip / Confirm / ContextMenu / WindowChrome primitives · master data (18 lists, Power Panel section, MasterSelect in 11 forms) · custom `Select` everywhere · DataAwareTable v2 · rail modes, tab groups, breadcrumbs, app switcher, grouped notifications · smart UI (all-clear blocks, hide-empty, quick views, tours, validation summaries, bulk stage moves, settings search). Evidence: `scripts/qa/e2e-ui-v2.mjs` 48/48, smoke 32/32, Vitest 33/33. Open follow-ups: progressive adoption of `Section` in the remaining drawers; blank-vs-dash preference for table cells.

## Functional upgrade cycle (RAW-10) — DONE · 2026-11-30
Opaque surfaces + status colours + structured expanded rows · number inputs v2 + guidance system · configurable notifications · images, tags, alternatives, replenishment · scanner v2 + scan log + one-click demand/PO · POS v2 (tiles, quick keys, % discounts, overrides, salesperson, note, exchange, price check, F-keys, tendered/change) · tabs v3 · keyboard/touch/responsive · ten business-logic defects fixed with tests. Evidence in GAP_ANALYSIS_R3 §K and QA_AUDIT §10.

## What remains (planned, in priority order)
1. Backend: Laravel 13 endpoints per TECHNICAL_ARCHITECTURE § 7 (`/sync/push`, `/sync/pull`, masters, auth); switch `VITE_ERP_ADAPTER=http`.
2. Native builds: Capacitor Android (ESC/POS Bluetooth plugin), Tauri desktop (USB/network printing); device tests on the Owner's hardware list.
3. Marketplace APIs (Daraz Seller Center, WooCommerce/Shopify webhooks) behind the existing channel toggles; courier label APIs.
4. Messaging providers (WhatsApp Business via BSP, SMS gateway, SMTP) behind the existing provider switches; scheduled summaries delivery.
5. FBR live fiscalization (PRAL / licensed integrator) once registration happens — sandbox queue already flows.
6. Storefront as a separate public entry (SEO, My Garage, tracking, self-service returns); customer portal pages beyond the preview.
7. Nice-to-have: 9-dot app switcher, bulk stage moves, AI route-grouped challans, serial/batch tracking, kits, template library + AI generator, GL export, contrast audit.

## Blocked items (need Owner / external input)
FBR credentials (POS-16 live) · marketplace seller API credentials (ORD-08) · WhatsApp Business / SMS providers (MSG-05) · Google OAuth client (DSH-05) · hardware list for native print tests (PRN-05/06).

## Decision log

| Date | Decision | Rationale |
|---|---|---|
| 2026-11-29 | v1 prototype built on an earlier stack as a behavioural reference | Fast validation of the brief's flows with the owner's real data |
| 2026-11-29 | Locked stack adopted; new project `Hbc-ERP-ENT-V3.3.5-Gemini`; v1 kept as reference | Zero-rewrite rule; production compatibility |
| 2026-11-29 | Additions: TanStack Virtual, qrcode, Fontsource fonts; in-house 1-D barcode encoder | Required capabilities, all MIT, minimal surface |
| 2026-11-30 | Blueprint created before further coding; statuses per feature | Governance mandate (F6) |
| 2026-11-30 | Tax model corrected: 6A 1 %/2 % by channel; provincial tax on fees; federal 18 % on goods; fiscalization as adapter | Research against 2025–2026 rules |
| 2026-11-30 | Shell acceptance written as functional tests | "Visual ≠ functional" mandate |
| 2026-11-30 | **Owner answer to the five open decisions: hybrid — nothing hardcoded, every option a setting the Owner can change/enable/disable any time.** Implemented as the policy registry with hybrid defaults: tax `unregistered`/`off` fiscalization; legacy Wholesale read as wholesale with anomaly badges; zero-price SKUs and MSP variants as drafts; branches editable, weighted-average costing, stock-take opening plan; channels/providers/hardware as toggles with manual paths | Owner instruction (turn 6) |
| 2026-11-30 | Layout state moved to a synchronous external store (not TanStack Query) | Two layout writes in one tick (open tab + navigate) raced in the async cache |
| 2026-11-30 | Service worker hand-written instead of adding a PWA build plugin | Keep the locked dependency list; 60 lines cover precache, SWR and update flow |
| 2026-11-30 | Vitest + fake-indexeddb added as dev-only test tooling | Transactional domain core needs IndexedDB-level tests, not just UI walkthroughs |
