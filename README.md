# Hbc-ERP-ENT-V3.3.5-Gemini · Haseeb Autos ERP (locked stack)

Pakistan-first, offline-first auto-parts Retail / Wholesale / Warehouse / E-commerce ERP + POS. This is the production
front-end on the locked stack (React 19 · TypeScript 5.9 strict · Vite 8 · Tailwind 4 · TanStack Table/Query/Virtual · Zod 4 ·
motion · Dexie 4 · html5-qrcode · lucide). Backend target: Laravel 13 / MariaDB (OpenAPI 3.1). Wrappers: Capacitor 8.6, Tauri 2.12.

```
npm ci
npm run check      # typecheck + 22 unit tests + build
npm run preview    # http://localhost:4174  → sign in as Owner, PIN 1234
npm run e2e        # 32 Playwright checks (Playwright + Chromium must be resolvable by node)
```

## What is inside
- **-HBC- workspace shell**: 4 structural shells × 8 skins × light/dark × 4 language modes; tabs, split, pop-out, resizable rail/dock, dockable blocks, palette (Ctrl+K), notification centre, mobile shell — all persisted and tested (APPLICATION_SHELL A1–A15).
- **Policy registry** (`src/services/policies.ts`): nothing is hardcoded. Tax profile & FBR, data interpretation of the legacy export, costing & opening stock, branches/terminals, channels, messaging providers, loyalty, approvals matrix, hidden fields per role, custom fields, AI agents, security, backup — every value is edited in the Power Panel and applies instantly to every tab and device.
- **Domain core** (`src/services/core/*`): gate, sales/returns/quotations, shifts & cash, stock/transfers/stock take/price changes, khata & PDC, demand → PO → GRN (weighted-average costing, 3-way match, debit notes, payments), orders → warehouse (pick/pack/dispatch/POD/RMA), approvals, messenger, print log, loyalty/gift/referral, KB/OCR, users/devices, import rollback, backups. Each write is one Dexie transaction with a hash-chained audit event and an idempotent outbox item; offline documents get TMP numbers that sync finalises.
- **24 modules + 10 drawers** behind a single adapter (`preview` = Dexie seeded from the Owner's POS exports and demo ledgers; `http` = Laravel REST with the same local-first core).
- **AI**: 10 explainable agents with executable actions, local assistant, KB grooming, OCR review queue, scheduler.
- **PWA**: service worker, manifest, install/update prompts, offline reload verified; native bridge contract + Capacitor/Tauri configs.

## Enterprise polish (RAW-07/08)
* Design System playground: `#/design` · theme tokens, 19 skins, contrast matrix, component gallery.
* Verification: `node scripts/qa/e2e-ui-v2.mjs` (48 checks) and `node scripts/qa/e2e-smoke.mjs` (32 checks) against `vite preview --port 4174`; Playwright is linked from `/tmp/pw` in the sandbox (`npm i playwright@1.48.2` elsewhere).
* Gap registers with evidence: `docs/blueprint/GAP_ANALYSIS_R2.md`, `docs/blueprint/GAP_ANALYSIS_R3.md`.
* Functional upgrade suite: `node scripts/qa/e2e-ui-v3.mjs` (24 checks) · responsive sweep `node scripts/qa/responsive.mjs`.

## Documentation
`docs/blueprint/` is the living blueprint (12 documents: vision, requirements register with statuses, gap analysis and decisions, module architecture, screen inventory, user flows, design system, shell acceptance, technical architecture, roadmap, QA audit). Start at `docs/blueprint/INDEX.md`. Evidence: `docs/qa/*.json`, `docs/screenshots/`.

## Environment variables
`VITE_ERP_ADAPTER=preview|http` · `VITE_API_BASE_URL=/api/v1` · `VITE_PREVIEW_LATENCY=90` (ms, simulated adapter latency).

The v1 reference prototype (earlier stack) lives in `../HaseebAutos-ERP-ENT-V3.3.5-Gemini` (preview on :4173).

## Build, preview and publish (zero-downtime)
```
npm run build        # vite build → dist-next, stamp sw.js (build id + asset list), publish into dist with atomic renames
npm run preview      # serves dist on 0.0.0.0:4174 (allowedHosts: true for the Arena/e2b preview proxy)
node scripts/qa/e2e-deploy.mjs   # proves: precache, flash-free idle, deploy while open, stale-chunk recovery, 200s during publish
node scripts/qa/two-tab.mjs      # two windows of the same profile: no update loops, no mirrored navigation
node scripts/qa/e2e-ui-v4.mjs    # RAW-13: typography floor, table auto-fit, phone cards, touch keypad, drawer/modal auto-size
node scripts/qa/shots.mjs        # visual sweep of every module (desktop + phone) → /tmp/hbc-shots (outside the workspace quota)
```
QA screenshots default to `/tmp/hbc-shots`; pass `OUT=…` to keep a set. Only `docs/screenshots/ui3-*` is kept in the repo as cited evidence.
`scripts/deploy-dist.mjs <from> <to>` is the publish step for any static web root (Laravel `public/app`): new hashed assets are copied in first, `index.html` and `sw.js` are swapped atomically, one previous generation of assets is kept so open tabs keep working, older ones are pruned.

## Static demo (no server, runs from disk)
```
npm run build:demo   # → demo/index.html (one self-contained file: JS, CSS, fonts, icons, 445-SKU seed) + ../HaseebAutos-ERP-v3.3.5-static-demo.zip
```
Unzip anywhere and double-click `index.html` in Chrome, Edge or Firefox. No server, install or internet is needed; data lives in the browser's IndexedDB like the real app.
Why a single file: browsers refuse module scripts, `fetch` and `history.replaceState` on `file://`, so the demo build (`vite.demo.config.ts` + `scripts/vite-single-file.ts`) inlines everything, imports the seed into the bundle (`__HBC_DEMO__`), skips the service worker and falls back to `location.replace` for routing. Proof: `node scripts/qa/e2e-static-demo.mjs` (Chromium against the `file://` URL).

## Theme Studio v3, design tokens and audio (RAW-15)
Design System → **Theme studio** (and Power Panel → Shells & skins / Animations / Audio & sounds) now shows one section at a time with a live preview of exactly what that section changes: Appearance · Colours · Typography · Shape & borders · Surfaces & shadows · Controls & states · Density & layout · Tables · Motion · Audio & sounds · Defaults & locks. Sixteen new tokens (border tone, shadow strength, focus colour/style, hover tint, selection colour, disabled opacity, button weight, input style, surface contrast, background, spacing, table header, sticky headers, phone breakpoint) drive the component CSS; light palettes pass WCAG in every skin (`contrast.test.ts`). Sounds and music are managed in Audio & sounds (policy `audio`). Verification: `node scripts/qa/e2e-ui-v5.mjs`, `node scripts/qa/overflow-audit.mjs`.

## Functional audit round (RAW-16)

- **AI assistant**: every draft is produced locally (free, offline). To refine with a language model, either run [Ollama](https://ollama.com) on the shop PC and enable it in Power Panel → AI (URL + model, "Test" shows the installed models), or point the app at the Laravel API and enable cloud escalation — the server holds the provider keys and serves `POST /ai/generate`; the browser only sends the whitelisted fields shown in the modal. Usage is counted per day / provider / task with a daily cap.
- **Pricing engine**: `src/services/engines/pricing.ts` — one transparent formula per channel (commission, payment fee on the card share, provincial tax on fees, e-commerce final tax, returns, discount, fixed, shipping, COD fee × COD share, packaging, handling, landed cost). Commission defaults are research values retrieved from public pages on 2026-12-01 and flagged **unverified** until you confirm them in your seller account (Power Panel → Marketplace fees → Show fee sources → Mark verified).
- **Security**: rotate the Manager PIN in Power Panel → Security (stored as a salted hash), set attempts / lockout, idle lock minutes, device approval and trust period, IP / CIDR rules (enforced by the API server), audit retention / export / verify. Production login remains Laravel Sanctum with the device id header.
- **Tests**: `npm test` (70 unit tests) · `node scripts/qa/e2e-ui-v6.mjs` (34 browser checks, needs the preview on :4174) · see `docs/blueprint/QA_AUDIT.md` §15 and `docs/blueprint/FEATURE_AUDIT.md` (three-state audit per screen).
- **Close affordances**: every overlay closes with Esc, its X and a click on the empty area (`node scripts/qa/e2e-close.mjs`, also `PHONE=1` and `BASE=file:///…/demo/index.html`); see `docs/qa/CLOSE_AUDIT.md`.
- **Soak**: `node scripts/qa/soak-close.mjs` (`CYCLES`, `IDLE_S`) keeps opening and dismissing overlays for minutes and asserts the dismiss registry is empty at the end.
- **Overlay incident log**: if an outside click ever fails to close an overlay, `window.__hbcCloseIncidents` (also `localStorage['hbc.closeIncidents']`) lists the last ten with the element that received the click.

## Data Tables, Multi-Cart POS & Workflow Logic (RAW-20)

- **Tables v3**: Configurable sticky headers, sticky columns, and sticky totals row (Table options menu). Multi-row range selection (Shift+click), whole-cell checkbox toggling, and select-all with indeterminate state. Full synchronization with controlled parent selection and BulkBar.
- **POS Multi-Cart**: Up to 8 simultaneous active carts operating side by side with zero state bleeding. Switch carts with 1 click or `Alt+1..8`; open new carts with `Alt+N`.
- **Multi-Customer Batch Invoicing**: Issue identical items across multiple customers while strictly preserving independent invoices, unique sequential invoice numbers, individual payment records (Cash, Khata, Card, Raast), and separate customer ledgers.
- **Brand Icons**: Authentic SVG brand icons for WhatsApp, Facebook, Phone, SMS, Email, Social Share, PDF, and Print.
- **Buttery Smooth Dragging**: Zero-duration CSS transitions during active window dragging and drawer resizing.

## Executive Login, Interactive Reports & Brand Enhancements (RAW-21)

- **Executive Login Screen**: Branded luxury automotive design with department categorization (Management, Counter & Sales, Warehouse & Logistics, Partners), role-colored avatars, and full physical keyboard accessibility (0-9/numpad PIN entry, Enter to submit, Arrow keys to switch staff).
- **Interactive Reports Analytics**: All report views (Detailed Invoices, Category Profitability, Top Moving Items, Khata Aging) elevated to `DataAwareTable` grids with column pickers, multi-sorting, filtering, and CSV export.
- **Brand Icons with Hover Zoom**: Authentic official SVG brand icons (WhatsApp, Facebook, Phone, SMS, Email, Social Share, PDF, Print) sized at 20px with smooth `hover:scale-115` hover zoom animation.
- **Hardware-Accelerated Window Motion**: Window dragging uses direct GPU compositor `translate3d` transforms, eliminating 60Hz React re-render thrashing.
- **Layout Integrity**: Fixed vertical text wrapping and label truncation in Power Panel / Theme Studio animation timings.

## Dedicated Mobile Scanner & Intelligent Workflows (RAW-22)

- **Standalone Mobile Camera Scanner**: Full-screen barcode scanner modal with torch toggle, front/back camera switcher, haptic vibration, audio beep, and live staged queue.
- **Intelligent Data-Aware Payments**: Dynamic conditional field population based on payment method (Bank name & IBAN, Mobile wallet provider & phone, Card terminal & last 4 digits, Cheque due date, Cash quick denomination notes).
- **Multi-Unit Math & Pricing**: Support for selling in Pieces (`pc`), Boxes (`box`), and Cartons (`carton`) with automated price multipliers and base inventory deductions.
- **POS Ergonomics**: Dedicated Clear Cart button, multi-cart tabs, and sleek off-canvas mobile edge indicator.
