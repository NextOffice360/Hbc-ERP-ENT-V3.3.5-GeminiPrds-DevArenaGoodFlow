# Haseeb Autos ERP v3.3.5-SOT · Living Product Blueprint

Build: **Hbc-ERP-ENT-V3.3.5-Gemini** (locked stack) · Reference prototype: **HaseebAutos-ERP-ENT-V3.3.5-Gemini** (v1, earlier stack)
Last full revision: 2026-11-30 (Milestones 3–6 delivered on the locked stack; Milestone 7 QA pass recorded; **enterprise-polish cycle RAW-07/08 delivered — see GAP_ANALYSIS_R2.md; **functional upgrade cycle RAW-10 delivered — see GAP_ANALYSIS_R3.md, QA_AUDIT §10**, DESIGN_SYSTEM §12, APPLICATION_SHELL §8, QA_AUDIT §9**)
Round 4 (RAW-13 · 2026-12-01: storage quota, typography v2 with Owner floor/weight tokens, content-driven sizing of tables · modals · drawers · cards, touch keypad, drawer sections) delivered — see GAP_ANALYSIS_R4.md, QA_AUDIT §12, DESIGN_SYSTEM §14.
Round 6 (RAW-16 · 2026-12-01: functional audit — motion timings & glow, audio v3, status parts, number inputs v3, pricing & profitability engine with fee sources, labels assistant, context-aware AI assistant with local-first provider routing, POS browsing config, agents management, security core with hashed PIN / lockout / idle lock / devices / audit tools, data-aware forms) delivered — see GAP_ANALYSIS_R6.md, **FEATURE_AUDIT.md (three-state audit per screen, standing rule)**, QA_AUDIT §15, DESIGN_SYSTEM §16, APPLICATION_SHELL §12.

These documents are the single source of truth for scope and status. They are updated at the end of every milestone
and whenever a requirement, screen or decision changes. The raw vision remains
`data-sources/haseeb_autos_erp_final_english_requirements_user_flow_brief_v3_3_5.md`; nothing in these files overrides it —
they extract, complete and operationalise it.

| Document | Purpose | Owner of truth for |
|---|---|---|
| [MASTER_PRD_V3_3_5.md](MASTER_PRD_V3_3_5.md) | **Master Product Requirements Document:** Reconciled enterprise PRD, 4 order categories, physical GRN, van distribution, zero-code owner control | Master Product Contract |
| [BUSINESS_PROCESS_ARCHITECTURE.md](BUSINESS_PROCESS_ARCHITECTURE.md) | **Master Business Architecture:** 4 Order Categories, End-to-End Document Lineage Chain, Multi-Location Topology, 5 Mandatory Rules | Enterprise Workflow Foundation |
| [PRD_ORDER_MANAGEMENT_CUSTOMER_DEMAND.md](PRD_ORDER_MANAGEMENT_CUSTOMER_DEMAND.md) | **Order Hub & Sourcing PRD:** Customer Demand, PR, PO linkage, Dual Fulfillment (Counter vs Home), Marketplace order isolation | Order & Demand Lifecycle |
| [PRD_PROCUREMENT_GRN.md](PRD_PROCUREMENT_GRN.md) | **Purchasing & GRN PRD:** Physical Dock Receiving, 8-step receiving flow, Short/Damaged/Accepted accounting reconciliation, 3-way match | Receiving & Costing |
| [PRD_WAREHOUSE_INVENTORY_WMS.md](PRD_WAREHOUSE_INVENTORY_WMS.md) | **WMS & Inventory PRD:** Coordinate rack bins (`A-01-B-12`), immutable ledger, two-column split verification, QC packing scale bench | Warehouse & Fulfillment |
| [PRD_FIELD_DISTRIBUTION_VAN_SALES.md](PRD_FIELD_DISTRIBUTION_VAN_SALES.md) | **Van Logistics & Sales PRD:** Van as mobile stock location, custody transfer != stock sold, route sales, end-of-day daily settlement | Field Distribution & Fleet |
| [GAP_ANALYSIS_MASTER_DIRECTIVE.md](GAP_ANALYSIS_MASTER_DIRECTIVE.md) | **Reconciliation & Gap Analysis:** Full audit of omissions, contradictions, and solutions | Audit & Gap Register |
| [ARCHITECTURE_CHANGE_REPORT.md](ARCHITECTURE_CHANGE_REPORT.md) | **Architecture Change Report:** Baseline preservation, incremental enhancements, zero-regression evidence | Architecture Delta |
| [TRACEABILITY_MATRIX.md](TRACEABILITY_MATRIX.md) | **Requirements Traceability Matrix:** End-to-end mapping of business rules to code & test evidence | Traceability |
| [DOCUMENT_AUDIT.md](DOCUMENT_AUDIT.md) | Inventory of every supplied file, requirements extracted per file, cross-document relationships, conflicts, data audit, **Owner decisions → policies** | What we were given |
| [PRODUCT_VISION.md](PRODUCT_VISION.md) | The product vision, principles, personas, success metrics, non-goals | Why |
| [REQUIREMENTS.md](REQUIREMENTS.md) | Complete functional requirements register with IDs, priority and status | What |
| [GAP_ANALYSIS.md](GAP_ANALYSIS.md) | Missing requirements, ambiguities, data gaps, recommended features, decisions (now resolved as settings) | What is missing |
| [MODULE_ARCHITECTURE.md](MODULE_ARCHITECTURE.md) | Module tree, entities, events, permissions, dependencies, implementation map | Structure |
| [SCREEN_INVENTORY.md](SCREEN_INVENTORY.md) | Every screen, drawer, modal and portal page with route, roles and status | Surfaces |
| [USER_FLOWS.md](USER_FLOWS.md) | End-to-end journeys with preconditions, steps, exceptions and acceptance | Behaviour |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Tokens, shells, skins, motion, components, patterns, accessibility, terminology, print | Look & feel rules |
| [APPLICATION_SHELL.md](APPLICATION_SHELL.md) | Shell anatomy and the functional acceptance criteria A1–A15 with evidence | Workspace behaviour |
| [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md) | Stack, policy registry, domain core, offline sync, API contract, security, printing, packaging, testing | How |
| [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) | Milestones 1–7, what shipped, what remains, decision log | When |
| [FEATURE_AUDIT.md](FEATURE_AUDIT.md) | Three-state audit (Working · Needs enhancement · Missing/Broken) per screen with evidence ids — updated every round | Proof |
| [QA_AUDIT.md](QA_AUDIT.md) | Feature status matrix, unit + browser evidence, defects, how to reproduce | Proof |

## Status vocabulary (used in every document)

| Status | Meaning |
|---|---|
| `planned` | Specified here, not yet built in the locked-stack codebase |
| `implemented` | Built in `Hbc-ERP-ENT-V3.3.5-Gemini`, compiles, exercised manually in the browser |
| `tested` | Implemented **and** covered by the Playwright walkthrough (`scripts/qa/e2e-smoke.mjs`) or Vitest suites with recorded evidence in QA_AUDIT |
| `blocked` | Cannot proceed without an external input (credentials, backend endpoint, hardware) — the surrounding UI and policy switches exist |
| `v1-ref` | Exists only in the v1 reference prototype (different stack). Counts as **planned** for the product |

A feature is never marked `implemented` on the strength of a static mock-up. Visual completeness ≠ functional completeness
(see APPLICATION_SHELL.md § 2 — every criterion now carries evidence).

## Current totals (2026-11-30, after Milestones 3–6)

| Register | tested | implemented | planned | blocked |
|---|---|---|---|---|
| Requirements (268 scored rows) | 102 | 128 | 35 | 3 |
| Surfaces (162) | 35 | 105 | 21 | 1 |
| User flows (22) | 7 | 13 | 1 | 1 (provider) |
| Shell acceptance A1–A15 | 15 | — | — | — |

Blocked items need things only the Owner or third parties can supply: FBR live credentials, marketplace seller APIs, WhatsApp Business / SMS providers, Google OAuth. Each has its policy switch and sandbox/manual path already built.

## Milestone map

1. Product discovery & document intelligence — **done**
2. Complete ERP architecture & missing-feature analysis — **done**
3. Application shell & design system — **done** (A1–A15 pass in the browser; 4 shell variants; mobile shell)
4. Core modules & workflows — **done** (24 modules, 10 drawers, 14 Power Panel sections; all five Owner decisions are live settings)
5. AI agents & automation — **done** (10 explainable agents with actions, assistant, KB grooming, OCR review queue, scheduler)
6. PWA & adaptive mobile experience — **done for the web layer** (service worker, manifest, install/update prompts, offline reload verified; Capacitor/Tauri configs and native bridge contract present, native binaries not built in this environment)
7. Full functional & visual QA — **continuous**; current pass: 32/32 browser checks, 22/22 unit tests, 0 console errors (QA_AUDIT)
Round 5 (RAW-15 · 2026-12-01: design tokens v3, Theme Studio v3 with live previews, WCAG light palettes, audio & music management, data-aware tables with multi-sort, collapsible sections / sticky block headers / block widths, overflow root-cause audit) delivered — see GAP_ANALYSIS_R5.md, QA_AUDIT §14, DESIGN_SYSTEM §15, APPLICATION_SHELL §11.
