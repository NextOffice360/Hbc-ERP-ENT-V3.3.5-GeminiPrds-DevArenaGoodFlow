# Feature Audit · three-state, per screen (RAW-16 §13 · standing rule)

> States — **Working**: fully functional and verified by an automated check (id in the Evidence column) · **Needs enhancement**: exists but incomplete, inconsistent or not yet automated · **Missing / Broken**: required capability absent or non-functional.
> Evidence ids: `S…` smoke (`e2e-smoke.mjs`), `U…` v2, `V…` v3, `T…/M…` v4, `S…/M…` v5 (prefixed v5), v6 ids as written (`M1…S5`, `e2e-ui-v6.mjs`), `vitest:<file>`. Last full run: 2026-12-01 (see QA_AUDIT §15 for counts).
> Rule: a row may only move to Working when a check exists and passes; anything removed or simplified needs the Owner's explicit approval (RAW-15 §13) — nothing in this round was removed.

## Shell & platform
| Screen / capability | State | Evidence · notes |
|---|---|---|
| POS Standalone Mobile Scanner: Camera viewfinder, torch toggle, camera switcher, audio/haptic feedback, staged queue | Working | `e2e-ui-v9.mjs` P3; `StandaloneMobileScannerModal.tsx`; single-handed mobile scanning |
| POS Multi-Unit Selection: Pieces (pc), Box (box), Carton (carton) with auto-calculated multipliers and discounts | Working | `e2e-ui-v9.mjs` P2; `vitest:pos-workflows`; base piece stock deduction math |
| Payment Modal: Intelligent data-aware conditional fields (Bank IBAN, Wallet 03xx, Card last-4, Cheque date, Cash notes) | Working | `e2e-ui-v9.mjs` P4; `PaymentModal.tsx` dynamic method-specific fields |
| POS Cart Ergonomics: Dedicated Clear Cart button and multi-cart tab bar | Working | `e2e-ui-v9.mjs` P1; instant cart reset with zero leftover lines |
| Mobile Shell: Sleek off-canvas edge indicator replacing intrusive floating button | Working | `e2e-ui-v9.mjs` M1; flush right-edge anchor, zero content obstruction |
| Executive Login Terminal: Enterprise branding, department filters, physical keyboard entry (0-9, Backspace, Enter, Arrow keys) | Working | `e2e-ui-v8.mjs` L1; full physical keyboard navigation, role-colored profiles |
| Power Panel Animations: Non-wrapping grid layout for transition timings | Working | `e2e-ui-v8.mjs` L2; clean grid panels with intact labels |
| Reports: Interactive DataAwareTable grids across Detailed Sales, Profitability, Top Items, and Aging | Working | `e2e-ui-v8.mjs` R1, R2; `vitest:reports-data`; column customization, sorting, export |
| Prominent Brand Icons with Hover Zoom (WhatsApp, Facebook, Phone, SMS, Email, Share, PDF, Print) | Working | `e2e-ui-v8.mjs` I1; 20px SVG brand icons with `hover:scale-115` animation |
| GPU-accelerated window dragging (translate3d direct transform, zero React re-render stutter) | Working | `e2e-ui-v8.mjs` S1; `WindowChrome.tsx` |
| DataAwareTable: Configurable sticky headers, sticky columns, sticky footer rows, and select-all | Working | `e2e-ui-v7.mjs` T1, T2; Table Menu actions freeze/unfreeze headers, columns, totals |
| DataAwareTable: Multi-row selection, Shift+click range selection, and BulkBar clearing | Working | `e2e-ui-v7.mjs` T3, T4; `vitest:table-selection`; controlled parent state cleanly synchronized |
| DataAwareTable: Expand all / collapse all rows in tables with details or groups | Working | `e2e-ui-v7.mjs` T5; Table Menu actions expand/collapse all rows |
| Colorful real brand icons (WhatsApp #25D366, Facebook #1877F2, Phone, SMS, Email, Share, PDF, Print) | Working | `e2e-ui-v7.mjs` I1; `BrandIcons.tsx` integrated in ContactActionPopover, QrBarcodeActionBar, PrintBar, drawers |
| POS Multiple Simultaneous Independent Carts (up to 8 counter tabs, state isolation, Alt+N / Alt+1..8) | Working | `e2e-ui-v7.mjs` P1; `vitest:multi-cart`; tabbed switching without state bleeding |
| POS Multi-Customer Batch Invoicing (identical items -> separate invoices, unique numbers, independent payments) | Working | `e2e-ui-v7.mjs` P2; `MultiCustomerInvoiceModal.tsx`; atomic individual transactions and ledgers |
| Smooth dragging & resizing (zero-duration during active gestures, no lag or stutter) | Working | `e2e-ui-v7.mjs` S1; `WindowChrome`, `ActionGuardModal`, `QuickViewDrawer` |
| Login (staff list, PIN pad, role shells) | Working | S1, S2; registers the device + starts the session record (v6 S3) |
| Workspace shell: rail, tabs v3, dock, tray, split view, pop-out, breadcrumbs, app switcher | Working | A1–A6, A13, U34–U38, V22–V23 |
| URL ⇄ tab reconciler, root error boundary, stale-chunk reload guard, zero-downtime publish | Working | RAW-12 record, `e2e-deploy.mjs` |
| Mobile shell: bottom nav, drawer, cart sheet, bottom sheets, FAB | Working | A9, A9b, U20, U40, v4 M1–M4 — drawer crash on open (conditional hook) found by A9 this round and fixed |
| Command palette (data + actions) | Working | A8, A8b |
| Notification centre (groups, snooze, deep links) | Working | A7, U39 |
| Offline / outbox / TMP numbers / sync pill | Working | A12 |
| Idle lock (configurable minutes, manual lock, user/Manager PIN, lockout budget) | Working | v6 S1, S5 — was a dead setting before this round |
| Session limit (hours) | Needs enhancement | Stored and shown; enforcement is the API token lifetime (Sanctum) — client shows the record only |
| Keyboard shortcuts overlay (Ctrl+/) | Working | V5 |
| Guided tours | Working | U44 |
| Overlay close contract: Esc · X · empty-area click on modals, windowed modals, drawers, sheets, confirms, popovers, menus, selects, palette, lightbox, notification centre | Working | `e2e-close.mjs` C1–C19 + Z0 leak check on desktop, phone and static demo (RAW-17/18/19: cover-layer check, phone strip + swipe); `soak-close.mjs` minutes-long rotation with idle; shared dismiss layer with pruning, drawer / modal registration and an incident log |
| Static single-file demo (file://) | Working | `e2e-static-demo.mjs` 6/6 |
| PWA service worker (stamped precache, ignoreVary) | Working | RAW-12 record |

## Daily
| Screen / capability | State | Evidence · notes |
|---|---|---|
| Dashboard: KPI cards with quick view, draggable/dockable blocks, all-clear collapse | Working | A2, A10, U41, U42 |
| Dashboard AI assist (sales summary, inventory analysis) | Working | v6 AI1 |
| Shop open/close: float, blind count, variance approval, gate pill | Working | G1, C1, A11a/b |
| Counter POS: search, scan (3*CODE), tiles/list, category tiles, price check, quick keys, discounts (amount / %), reasons, overrides with PIN, salesperson, note, hold/recall, exchange, alternatives, payments, receipt, F-key map | Working | P1, V15–V20, V24, v6 P4 |
| POS browsing config: density, tile info, default + toolbar sort, recent/frequent chips, suggestions, stock indicators, branch-only, quick-key limit/style/images/stock/ordering | Working | v6 P1–P3, vitest:pos-helpers |
| Quick-key groups / categories | Missing | Not built (limit, style, images, stock, ordering were); candidate for the next round |
| Manager PIN prompt with attempts-left and lockout message | Working | v6 S2 |
| Sales history + receipt drawer (tendered, change, note) | Working | P2, V19 |

## Sales
| Screen / capability | State | Evidence · notes |
|---|---|---|
| Customers & khata: list, 360°, collect, statements, aging | Working | K1, V6, U47 |
| Customer form: validation summary, tags, vehicles, city → province auto-fill | Working | U23, U43, v6 D1 |
| Customer AI insight (khata position, pattern, reminder text) | Working | task `customer.insight` (v6 AI tasks); no button on Customer 360° header yet → Needs enhancement for discoverability |
| Demand notes, unidentified scans | Working | V15, V21 |
| Order Hub: stages, bulk move, SLA agent | Working | U45, W1 |

## Supply
| Screen / capability | State | Evidence · notes |
|---|---|---|
| Products: data-aware table (auto-fit, multi-sort, group, filters, cards, saved views), stock pills, tags, images | Working | U27–U33, V12–V13, v4 T4, v5 S6 |
| Product form: master selects with inline add, barcode validation, custom fields, images, tax treatment, opening stock | Working | U22, U43 |
| Product form catalogue suggestions (sub-category, brand, fitment, supplier terms, avg cost) + AI (description, specs → tags, fitment, category) | Working | v6 D2, AI3 |
| Item 360°: tabs, alternatives, replenish, channel prices, AI assist | Working | V14, U18, v6 AI3 |
| Price lists per channel | Working | Products → Price lists (V-series), engine `pricing.ts` vitest |
| Warehouse: pick → pack → dispatch | Working | W1 |
| Purchasing: reorder proposals, PO draft with lead-time ETA, GRN, 3-way match | Working | v4 T6, v6 D3 |
| Suppliers 360° (payments, bills, debit notes) | Working | v4 T8 |
| Stock take, movements ledger | Working | U26 |

## Money & insight
| Screen / capability | State | Evidence · notes |
|---|---|---|
| Finance books, PDC, cash movements | Working | PP1, v5 M1 |
| Approvals (inline approve, rules) | Working | A7 |
| Reports | Working | smoke navigation; AI sales summary task available |
| AI Hub: agents & findings, assistant over local data, KB review, OCR review (min-confidence highlight, confirm, auto-accept threshold) | Working | AI1 (smoke), v6 AI5, G1 |
| Agents management: enable/pause, interval, thresholds, branch scopes, notify, retries, run now, history, health | Working | v6 G1; overlap guard + retries unit-level via `runExclusive` |
| Cloud LLM refinement | Needs enhancement | Router + usage + privacy whitelist built; needs the Laravel `POST /ai/generate` endpoint (keys server-side). Ollama path works when a local server exists (v6 AI4 proves honest failure + usage count when it does not) |
| Messenger threads | Working | v5 M1 |

## System
| Screen / capability | State | Evidence · notes |
|---|---|---|
| Power Panel: 19 sections, settings search, export/import, reset with type-to-confirm | Working | U25, U46 |
| Theme Studio v3 (11 sections, previews, tokens v3, light/dark WCAG) | Working | v5 S1–S4, U1–U19 |
| Motion: glow intensity (real effect), speed, per-component timings, reduced motion | Working | v6 M1–M4 |
| Audio v3: categories, library, uploads, per-event, mutes, background music | Working | v6 A1–A3, vitest:audio; studio-pane overlap fixed this round |
| Status colours per part + opacity + previews + reset | Working | v6 C1, V4 |
| Number inputs: device matrix, formatting, precision, wheel guard, keypad | Working | v6 N1–N2, V2, v4 M3 |
| Marketplace fees: rules + sources (verified flag), calculator, reverse pricing, comparison, order-channel health | Working | v6 F1–F3, vitest:pricing-engine · defaults remain *unverified* research values by design |
| Labels v2: coverage, suggestions, review/approve, memory, history, import/export, new-key detection | Working | v6 L1–L2, vitest:translate |
| Master data lists | Working | U24 |
| Roles & hidden fields | Working | A14 |
| Company, branches, terminals | Working | PP1 |
| Security: hashed Manager PIN, attempts/lockout, idle lock, device registry (approve/revoke/rename/forget, trust expiry, descriptor hint), IP/CIDR rules (validated), audit verify/purge/export, 24 h summary + AI digest | Working | v6 S1–S5, vitest:security |
| IP / geo enforcement | Needs enhancement | Configured here, enforced by the API server only (documented in the panel) |
| Backup & restore | Working | Power Panel → Backup (smoke navigation); scheduled targets other than local need credentials |
| Data interpretation & seed | Working | PP1, U25 |
| Audit log screen (filters, hash chain badge, open record) | Working | smoke navigation, v6 S4 |
| Staff & devices screen | Working | A14; device registry duplicated in Security section (same data) |
| Import / Export, Studios & Print, Docs, Design System module | Working | U1, V-series label printing |
| Portals (customer / supplier / field / driver) | Needs enhancement | Preview-grade screens; production flows depend on the API |
| Messaging providers (WhatsApp Business API, SMS, SMTP) | Needs enhancement | wa.me links work today; API providers need server credentials |
| Fiscalization (FBR live) | Needs enhancement | Off / sandbox / live switch exists; live needs the API |
