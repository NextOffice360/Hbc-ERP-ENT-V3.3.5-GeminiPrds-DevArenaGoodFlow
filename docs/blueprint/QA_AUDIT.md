# QA Audit · functional status and evidence

Revision 2026-11-30 (Milestones 3–6). Evidence: `docs/screenshots/` (65 captures: 28 from Milestone 1 + 37 from this cycle, prefixed `m3-`…`m6-`), `docs/qa/smoke-2026-11-30.json` (Milestone 1 bench, 24/24) and `docs/qa/smoke-m3-m6.json` (this cycle, 32/32). Statuses per INDEX.md.

## 1. Build health

| Check | Result | Evidence |
|---|---|---|
| `tsc -p tsconfig.json --noEmit` (TS 5.9 strict, verbatimModuleSyntax, 148 source files, ≈9,000 lines) | pass | `npm run typecheck` |
| `vite build` (Vite 8.4 / Rolldown) | pass, ≈1.0 s; main 995 KB (307 KB gz) + 70 lazy chunks (modules 4–13 KB gz each, html5-qrcode 108 KB gz) | build output |
| `vitest run` (engines + domain core on fake-indexeddb) | 22 / 22 pass | `npm run test` |
| Playwright walkthrough, desktop 1440×900 + mobile 390×844 | 32 / 32 pass, 0 console errors, 0 page errors | `npm run e2e` → `docs/qa/smoke-m3-m6.json` |
| Service worker | registered & activated on the preview origin; 2 caches; offline reload renders the app | m6-06-offline-reload.png |
| Seed integrity | 445 products (422 from the export + 23 MSP draft variants per policy), 39 customers, 7 suppliers, 3 branches, 206 sales, 525 movements, 30 shifts, 42 orders, 9 demands, 6 POs, 2 GRNs, 5 approvals, derived khata ledger, bins, users, devices, threads, KB, promotions, notifications | Power Panel → Data; m4-07-power-data.png |

## 2. Shell functional acceptance (APPLICATION_SHELL § 2) — all tested

| # | Behaviour | Evidence (check id → detail) |
|---|---|---|
| A1 | Resize handle resizes; persists after reload | A1 → dock 340 → 462 px by drag, 462 after reload (m3-12) |
| A2 | Drag/⋮ Move changes block order; persists | A2 → `today,gate → gate,today`, same after reload |
| A3 | Layout persists per device × shell | A1/A2/A4 reload assertions; `prefs['layout:core-os']` |
| A4 | Tabs open, switch, close, restore | A4 → 8 tabs restored, middle-click closed one, Alt+1 → dashboard |
| A5 | Split view with independent panes, divider drag | A5 → pane 370 → 500 px (m3-13) |
| A6 | Pop-out window shares data | A6 → child window title "Dashboard · Haseeb Autos ERP" (m3-16) |
| A7 | Notifications deep-link; inline approve mutates | A7 → 17 notifications, approval approved inline, navigated to `/approvals?id=APR-04` (m3-11) |
| A8 | Search over real data and actions | A8 → SKU FL00000 opens Item 360°; A8b → "shop" lists the gate action (m3-09, m3-10) |
| A9 | Mobile nav opens screens; drawer lists modules | A9 → 23 modules in drawer, routes change; A9b → POS cart sheet (m6-01…05) |
| A10 | Dock/undock block | A10 → block removed from flow, rendered in dock, undocked (m3-14) |
| A11 | Gate pill live across tabs | A11a closed → G1 opened from the POS blocker → A11b POS renders without reload (m3-03, m3-04) |
| A12 | Offline pill truthful | A12 → queued=1 while offline, TMP number, flushed to INV-00208 on reconnect (m3-08) |
| A13 | Keyboard map | A13 → Ctrl+. dock, Ctrl+B rail icons (60 px); Esc/Ctrl+K/Alt+n exercised elsewhere |
| A14 | Role switch re-evaluates Hidden Sensitive Fields | A14 → Cost column removed for Cashier (m3-15) |
| A15 | Shell variants | A15 × 4 → `data-shell` switches; snapshots m3-17…m3-20 |

## 3. Module & flow evidence (this cycle)

| Area | Browser check | Unit test | Screens |
|---|---|---|---|
| Login + session | S1, S2 | — | m3-01, m3-02 |
| Gate & shift (open, blind close, variance approval, Z-report) | G1, C1 | gate blocks sale; close variance → approval → approved stamps shift | m3-04, m4-05 |
| Counter POS (search, cart, tiers, charge, receipt) | P1, P2 | cash sale updates stock + shift totals; oversell refused; wallet txn id required; khata limit enforced; return restocks & credit note | m3-05, m3-06, m3-07 |
| Offline sale → TMP → sync | A12 | sync engine finalises TMP → INV | m3-08 |
| Products / Item 360° | A8, A14 | — | m3-10, m3-15 |
| Customers & khata (collect, PDC, aging) | K1 | cash collection + shift recovery; PDC pending → cleared | m4-04 |
| Purchasing (PO → send → GRN weighted avg, payable) | — | GRN avg cost (5×300+10×400)/15, incoming 0, payable 4,000, PO received | — |
| Orders & warehouse (verify-reserve, pick list, pick, pack, dispatch, POD + COD) | W1 | reserve 2 → dispatch releases, stock −2, COD hand-over cash movement | m4-01, m4-02, m4-03 |
| Approvals inbox / notification inline approve | A7 | — | m3-11 |
| Power Panel (tax, data interpretation, fees) | PP1 | policy merge/defaults/setPath | m4-06, m4-07, m4-08 |
| AI agents | AI1 → 51 findings with actions | — | m5-01 |
| Tax & fee engine | — | unregistered = no tax; 18 % extraction + 4 % further tax; exclusive pricing; reverse price hits target net; legacy wholesale interpretation | — |
| Promotions, aging, list engine | — | line/basket promos; FIFO aging buckets; filter/sort/page | — |
| Language / RTL | L1 | — | m3-21 |
| PWA | SW registration + offline reload probe | — | m6-06 |

## 4. Functional-vs-visual checklist (mandate F6)

| Behaviour | Status |
|---|---|
| Resize handle actually resizes a panel | tested (A1, A5) |
| Draggable block actually changes position | tested (A2 ⋮ Move; drag handlers in BlockGrid) |
| Workspace layout actually persists | tested (A1, A2, A4 after reload) |
| Tab actually opens and switches views | tested (A4) |
| Notification leads to a relevant action | tested (A7) |
| Search box searches meaningful data | tested (A8, POS search, table search) |
| Mobile navigation item opens its screen | tested (A9) |

## 5. Data quality audit (from the owner's exports)

133 wholesale > retail · 1 cost > wholesale · 12 zero-price · 1 incomplete · 23 orphan variant codes · 335 without barcode · 322 without opening stock. All surfaced as badges/pills; none auto-corrected. Per the Owner's hybrid instruction they are now **switches** in Power Panel → Data interpretation & seed (legacy wholesale meaning, anomaly badges, zero-price handling, MSP variant handling) with "Apply now" actions, plus "Mark reviewed" per item.

## 6. Defects

| # | Defect | Found | Fixed | Evidence |
|---|---|---|---|---|
| D1–D5 | Milestone 1 defects (v1 selectors, chunking, `??`/`\|\|`, SKU clipping, mobile header) | 2026-11-29/30 | yes | previous revision |
| D6 | `db.on('changes')` used without dexie-observable → white screen on boot | 2026-11-30 | yes — invalidate caches from the event bus | probe log |
| D7 | New-product blank record failed Zod `min(1)` and crashed the Products tab | 2026-11-30 | yes — blank built from a valid parse; per-tab error boundary added | m3-15 |
| D8 | Two layout writes in one tick (open tab + navigate) raced in the TanStack cache → duplicate / lost tabs | 2026-11-30 | yes — synchronous external layout store; `usePref` writes the cache synchronously | A4 |
| D9 | Resize handle inverted direction when `invert` was undefined; split pane measured before mount | 2026-11-30 | yes | A5 |
| D10 | `ActionButton` / `PKR` did not forward `data-testid` → untestable buttons | 2026-11-30 | yes | all E2E checks |
| D11 | Selling an item with zero stock at the branch failed only at charge time with a transient button error | 2026-11-30 | yes — add blocked with guidance toast (other-branch stock, Item 360°); payment failures toast the reason | P1 |
| D12 | Power Panel selects overflowed next to the dock | 2026-11-30 | yes — `max-w-md` | m4-06 |
| Open | none known | | | |

## 7. Test infrastructure

- `npm run test` — Vitest 5 on fake-indexeddb: `src/__tests__/engines.test.ts` (policy registry, tax/fee, promotions, aging, list engine) and `src/__tests__/core.test.ts` (gate, sales, offline sync, returns, shift close + approval, GRN costing, order pipeline, khata, adjustments, audit chain).
- `npm run e2e` — `scripts/qa/e2e-smoke.mjs` (Playwright 1.48, Chromium) against `http://localhost:4174`; writes `docs/qa/smoke-m3-m6.json` and screenshots. Playwright is installed outside the repo (`/tmp/pw`) to keep the locked dependency list clean; run `npx -p playwright@1.48.2 node scripts/qa/e2e-smoke.mjs` or point `NODE_PATH` at a Playwright install.
- Visual snapshot matrix per skin × shell × language and the 50k-row fixture remain on the Milestone 7 backlog.

## 8. How to reproduce

```bash
cd Hbc-ERP-ENT-V3.3.5-Gemini
npm ci && npm run check          # typecheck + unit tests + build
npm run preview                  # http://localhost:4174  (login as Owner, PIN 1234)
npm run e2e                      # needs Playwright + Chromium available to node
```


## 9. Enterprise-polish cycle (RAW-07/08) — evidence · 2026-11-30

| Suite | Result | Artefact |
|---|---|---|
| `npm run typecheck` | clean | — |
| `npx vitest run` | 33 / 33 (engines, core, tokens, table helpers, master catalogue) | — |
| `node scripts/qa/e2e-ui-v2.mjs` | **48 / 48** checks U1–U47 (+S1), 0 console errors | `docs/qa/ui-v2.json`, `docs/screenshots/ui2-01 … ui2-40` |
| `node scripts/qa/e2e-smoke.mjs` | **32 / 32** (regression of M3–M6), 0 console errors | `docs/qa/smoke-m3-m6.json` |
| `node scripts/qa/audit.mjs` (23 routes) | 0 page-level scroll · 0 nested scrollers · **0 native `<select>`** (was 14) · 0 horizontal overflow · console clean | printed table |

**What each U-check proves** is listed in `GAP_ANALYSIS_R2.md` next to its item (status column). Highlights: skins/tokens persist across reload (U19); Owner locks block staff (U15); destructive paths need typed confirmation (U8, U25, smoke C1); window chrome drag/resize/maximize/minimize (U10, U11); dropdown mouse-click defect root-caused and fixed (G2-C11, U22/U23); table resize/reorder/filters/grouping/keyboard (U27–U33); rail modes, tabs, breadcrumbs, app switcher, grouped notifications (U34–U39); all-clear blocks, KPI quick views, validation summaries, tours, bulk stage moves, settings search, SKU hovercards (U41–U47); mobile sheets and FAB (U20, U40).

**Residual items (honest list):**
* Table cells still show “—” for genuinely empty values in list views (products 13, customers 11, demand 10, suppliers 7 per the sweep) — intentional in tables (detail views hide empties); can be switched to blank cells if the Owner prefers.
* Icon-only buttons: the final sweep reports **0 buttons without an accessible name on all 23 routes** (was 14 / 10 / 8 / 5 / 4 on Shift / AI / Power / Portals / Studios).
* Remaining `planned` requirements are unchanged from §4 of IMPLEMENTATION_ROADMAP (template library + AI template generator, route-grouped challans, serial/batch tracking, kits, GL export) and the three `blocked` integrations (courier label APIs, FBR live, marketplace APIs).

**Go-live checklist additions:** remove demo users/PINs (`DEMO_USERS`, login screen preview block), set `theme.defaults` + locks, review `ux.*` policies, seed master lists from the real supplier/courier contracts, run `scripts/qa/*` against the Laravel adapter.


## 10. Functional upgrade cycle (RAW-10) — evidence · 2026-11-30

| Suite | Result | Artefact |
|---|---|---|
| `npm run typecheck` | clean | — |
| `npx vitest run` | 45 / 45 — new: `pricing.test.ts` (promo/manual discount separation, rounding, tendered/change, void reversal, return cap + loyalty claw-back, hold/recall), `engines2.test.ts` (alternatives, unknown-code matching, qty prefix, replenishment) | — |
| `node scripts/qa/e2e-ui-v3.mjs` | **25 / 25** (S1 + V1–V24), 0 console errors | `docs/qa/ui-v3.json`, `docs/screenshots/ui3-01 … ui3-23` |
| `node scripts/qa/e2e-ui-v2.mjs` | 48 / 48 (previous cycle, regression) | `docs/qa/ui-v2.json` |
| `node scripts/qa/e2e-smoke.mjs` | 32 / 32 (regression; K1 adapted to the hover action cluster) | `docs/qa/smoke-m3-m6.json` |
| `node scripts/qa/responsive.mjs` | 11 routes × 1024 / 768 / 390 px: no horizontal overflow at 1024 and 390 after the top-bar fix; at exactly 768 px the shell row reports a 5 px scrollable overflow with no element outside the viewport (residual, see below) | console table |

**Business-logic defects fixed in this cycle (all with tests):** promotion double-counting in `priced.discount` (also removed false Manager-PIN prompts), khata over-limit contradiction (now a policy: block / approval / allow), void not reversing points / gift / commission / fiscal queue, unlimited repeated returns, missing loyalty claw-back and aging refresh on returns, rounding/change/tendered not persisted, dashboard expected cash from the wrong basis, landed-cost allocation, held bills losing bill-level fields, below-cost price overrides.

**Residual / honest list:** a 5 px horizontal scroll remains at exactly 768 px (rail 232 + handle 6 + main 530 = 768, yet `scrollWidth` 773 — likely a transformed/absolute descendant; invisible, no element crosses the edge); dedicated touch keypad is covered by stepper buttons + numeric keyboards rather than a custom pad; `Section` rhythm is applied to new/updated drawers but not yet every legacy drawer; grouped cards in the table card layout show the group header only (no aggregates).

## 11. RAW-12 · "preview not responding / page flashes" (2026-11-30) — reproduced, fixed, verified
**Reproduction (new probes):** `scripts/qa/two-tab.mjs` opened a second tab of the same profile at `/` while the first tab sat on Products → tab 2 flipped `#/products ⇄ #/dashboard` every ~25 ms, React #185, blank page. Trace (dev server, instrumented): `URL→tab` effect activated the Dashboard tab while the `tab→URL` effect in the same flush still saw Products, and vice-versa, forever. `e2e-deploy.mjs` additionally showed the worker precache never matched (`Vary: Origin`) and that a rebuild could serve 404/HTML to an open tab.

| Suite (final build `hbc-v3.3.5-20261130225058`) | Result | Artefact |
|---|---|---|
| `npm run typecheck` | clean | — |
| `npx vitest run` | 45 / 45 | — |
| `node scripts/qa/e2e-deploy.mjs` | **6 / 6** — D1 stamped worker controls + 75 assets precached · D2 login idle 10 s: 0 navigations, 0 errors · D3a deploy while open: unvisited screen served from precache, no reload · D3b cache evicted → exactly one guarded reload, new build, old caches gone · D4 open after another deploy: 1 load + 1 refresh, caches clean · D5 publish during traffic: every request 200 | `docs/qa/deploy.json` |
| `node scripts/qa/two-tab.mjs` (dev 5174 and prod 4174) | both tabs: 1 load, 0 errors, 0 warnings; tab 2 settles on the saved screen | console |
| `node scripts/qa/e2e-smoke.mjs` | 32 / 32, 0 console errors | `docs/qa/smoke-m3-m6.json` |
| `node scripts/qa/e2e-ui-v2.mjs` | 48 / 48, 0 console errors | `docs/qa/ui-v2.json` |
| `node scripts/qa/e2e-ui-v3.mjs` | 25 / 25, 0 console errors | `docs/qa/ui-v3.json` |
| `node scripts/qa/responsive.mjs` | **no horizontal overflow on any of the 33 route/viewport combos** (the 768 px residual is closed: coarse-pointer hit-area pseudo-elements widened the page; `#root { overflow-x: clip }`) | console table |

**Fixed:** start-up URL⇄tab loop (single reconciler); per-window layout state no longer mirrored across windows; root `AppErrorBoundary`; guarded auto-reload (`autoReload`, 10 s / 3-per-2-min budget); service worker stamped per build with full-asset precache, `ignoreVary` lookups, no HTML cached under chunk URLs; zero-downtime publish (`deploy-dist.mjs`); Dexie `versionchange` handling; PIN-pad duplicate key.
**Residual / honest list:** none open from this report. The automatic refresh on a new build is deliberately limited to the first 30 s after page load; mid-session the "Update ready" toast is shown instead (Owner decision recorded in RAW-12).

## 12. RAW-13 · storage, typography v2, content-driven sizing (2026-12-01)
**Method.** Visual sweep of every module at 1366 px and 390 px (touch) plus every modal/drawer before and after (`scripts/qa/shots.mjs`, `shots-modals.mjs`, screenshots in `/tmp/hbc-shots`, outside the quota), then a new suite `scripts/qa/e2e-ui-v4.mjs` that measures the fixes in the DOM (font sizes, header truncation, drawer clipping, modal height, cards per row, keypad).

| Suite (final build `hbc-v3.3.5-20261201001006`) | Result | Artefact |
|---|---|---|
| `npm run typecheck` | clean | — |
| `npx vitest run` | 45 / 45 | — |
| `node scripts/qa/e2e-ui-v4.mjs` | **13 / 13** — T1 smallest rendered text 11.5 px (222 elements) · T2 text-xs/sm follow tokens · T3 Theme Studio floor 13 px → tokens 13 px live · T4 Products: 19 headers intact, name 400 px, grid fills · T5 Customers: 8/8 names intact · T6 PO drawer no clipping, wrapping title · T7 KPI quick view 242 px (28 % of viewport) · T8 Section rhythm (5 supplier sections) · T9 dropdown list max-content · M1 phone 1 card/row, 30 values none cut · M2 subtitle clamped · M3 keypad tap → 7 → OK · M4 bottom sheet anchored | `docs/qa/ui-v4.json` |
| `node scripts/qa/e2e-ui-v3.mjs` | 25 / 25, 0 console errors | `docs/qa/ui-v3.json` |
| `node scripts/qa/e2e-ui-v2.mjs` | 48 / 48, 0 console errors (U29 re-anchored to two on-screen headers; header labels are now draggable) | `docs/qa/ui-v2.json` |
| `node scripts/qa/e2e-smoke.mjs` | 32 / 32, 0 console errors | `docs/qa/smoke-m3-m6.json` |
| `node scripts/qa/responsive.mjs` | no horizontal overflow on any of 33 route/viewport combos | console |
| `node scripts/qa/e2e-deploy.mjs` | 6 / 6 (re-run on this build) | `docs/qa/deploy.json` |

**Storage:** project outside `node_modules` 137 MB → 44 MB (one previous asset generation kept for open tabs), 945 → 507 files; QA screenshots now default to `/tmp/hbc-shots`.
**Residual / honest list:** header drag-reorder of a column that is scrolled out of view needs the grid scrolled first (no auto-scroll during drag yet); the approval drawer is not routable by `?id=` (opened from notifications / the dashboard block instead), so T8 verifies the Section rhythm on the supplier drawer.

## 13. RAW-14 · single-file static demo (2026-12-01)
`npm run build:demo` → `demo/index.html` (3.5 MB, JS + CSS + Inter/Nastaliq fonts + icons + 445-SKU seed inlined) and `../HaseebAutos-ERP-v3.3.5-static-demo.zip` (1.3 MB). Opens from disk, no server.

| Check (`scripts/qa/e2e-static-demo.mjs`, Chromium on the `file://` URL) | Result |
|---|---|
| D1 login screen from disk, 11 staff cards, seed embedded (no fetch) | pass |
| D2 Owner PIN → dashboard with live figures | pass |
| D3 hash routing on file:// (`replaceState` → `location.replace` fallback), 445 of 445 items | pass |
| D4 open the shop (shift denominations) → POS cash sale completes | pass |
| D5 reload from disk → sale persisted in IndexedDB | pass |
| D6 zero network: every request on file:/data:/blob:, no console errors | pass |

Regular build unaffected: `npm run build` + smoke 32/32 after the change (flag `__HBC_DEMO__` is false there; the service worker and `/seed.json` fetch stay). Artefact: `docs/qa/static-demo.json`.
Known limits from disk (documented in `demo/README.txt`): no PWA install / service worker, camera scanning depends on the browser's file:// policy, no network printers / FBR / gateways / multi-device sync.

## 14. RAW-15 · UI/UX & Design System modernization (2026-12-01)
**Method.** Contrast test over every skin in both modes (`src/__tests__/contrast.test.ts`), overflow audit over 23 routes × 3 widths + 4 overlays (`scripts/qa/overflow-audit.mjs`), light + dark screenshot sweeps, then `scripts/qa/e2e-ui-v5.mjs` measuring the new tokens, studio, audio, tables, sections, blocks and breakpoint in the DOM; every earlier suite re-run (v2 re-anchored to the studio tabs: U3, U5, U12, U15, U16, U19; v4 T3 opens the Typography tab).

| Suite (final build `hbc-v3.3.5-20261201173842`) | Result | Artefact |
|---|---|---|
| `npm run typecheck` | clean | — |
| `npx vitest run` | 46 / 46 — new `contrast.test.ts`: 17 skins × light + dark, text 4.5:1 / UI 3:1 / borders visible | — |
| `node scripts/qa/e2e-ui-v5.mjs` | **13 / 13** — S1 11 studio sections each with a live preview · S2 shadow strength 0 → none, 100 → deeper · S3 border tone / button weight / input style / focus colour propagate · S4 light mode: 0 skin warnings, dashboard muted text min 6.92:1 · S5 audio studio 10 events, library switch, preview, device mute · S6 numeric columns end-aligned, Shift+click multi-sort badges · S7 drawer collapse-all folds 5 sections · S8 block width 1 → 2 → 1 columns · S9 sticky block headers on/off · S10 breakpoint 1100 → phone shell at 1024 px · S11 no console errors · M1 POS / Messenger / Finance 0 px horizontal overflow on phones · M2 studio fits a 390 px phone | `docs/qa/ui-v5.json` |
| `node scripts/qa/overflow-audit.mjs` | before: tiny-y 25 · nested-y 7 · horizontal 6 · tiny-x 1 → **after: horizontal 1 (finance ledger scrolls inside its own box on phones) · tiny-x 1 (demand tab strip, 6 px)** | `/tmp/hbc-shots/overflow-audit.json` |
| `node scripts/qa/e2e-ui-v4.mjs` | 13 / 13, 0 console errors | `docs/qa/ui-v4.json` |
| `node scripts/qa/e2e-ui-v3.mjs` | 25 / 25, 0 console errors | `docs/qa/ui-v3.json` |
| `node scripts/qa/e2e-ui-v2.mjs` | 48 / 48, 0 console errors | `docs/qa/ui-v2.json` |
| `node scripts/qa/e2e-smoke.mjs` | 32 / 32, 0 console errors | `docs/qa/smoke-m3-m6.json` |
| `node scripts/qa/responsive.mjs` | no horizontal overflow on any of 33 route/viewport combos | console |
| `node scripts/qa/e2e-deploy.mjs` | 6/6 passed | `docs/qa/deploy.json` |
| `node scripts/qa/e2e-static-demo.mjs` (rebuilt zip) | 6 / 6 from `file://` | `docs/qa/static-demo.json` |

**Residual / honest list:** the finance ledger is wider than a phone and scrolls horizontally inside its card (by design); the demand tab strip overflows horizontally by 6 px at 390 px (scrollable); hover states in the studio preview are simulated with the same CSS variables the real `:hover` rules use (a browser cannot force :hover).

## 15. RAW-16 · functional audit, fixes, completion, intelligent expansion (2026-12-01)

Method per section: read → classify (Working / Needs enhancement / Missing-Broken, now kept in `FEATURE_AUDIT.md`) → fix or build → prove. New proof assets this round: `scripts/qa/e2e-ui-v6.mjs` (34 browser checks → `docs/qa/ui-v6.json`), Vitest `pricing-engine`, `translate`, `security`, `pos-helpers`, `audio` (70 unit tests in total).

| Suite | Result on the final build | What it proves for RAW-16 |
|---|---|---|
| `e2e-ui-v6.mjs` | **34 / 34** | glow slider → real halo size; speed + per-component timings → CSS vars (440 ms / 600 ms / reset); persistence; reduced motion; audio layout, library search, per-event assignment persists, mutes, music transport; status parts → own CSS vars + reset; number formatting / precision / wheel guard / touch matrix; fee rules with sources + verify flag; recommended price fed back gives 18.0 % net; channel health; labels suggest → approve → history; AI drafts on dashboard / products / Item 360° / product form, approve & apply, honest Ollama failure counted in usage; KB grooming; agents run / threshold / pause / history; POS density / sort / price toggle / chips / suggestions / keyboard map; city → province; PO ETA from lead time; idle lock + PIN lockout + clear; hashed PIN + cashier prompt; device revoke / approve; audit verify / CIDR / CSV; 60 s idle timer |
| `e2e-smoke.mjs` | 32 / 32 | regression; found and fixed the mobile-drawer crash (hook inside conditional JSX from the motion-timings batch) |
| `e2e-ui-v2.mjs` / `v3` / `v4` / `v5` | 48 / 48 · 25 / 25 · 13 / 13 · 13 / 13 | regression (v5 S5 anchor updated to the per-event preview buttons; it also exposed the 430 px studio-pane overlap, fixed) |
| `e2e-static-demo.mjs` | 6 / 6 | single-file demo rebuilt from this round's source |
| `e2e-deploy.mjs` | 6 / 6 | zero-downtime publish still intact |
| `responsive.mjs` | no horizontal overflow on any route / viewport | — |
| `overflow-audit.mjs` | 2 by-design residuals (finance book scroller, demand tab strip) | phone payment-modal step made stock-aware (first search hit can be out of stock) |
| Vitest | 70 / 70 | pricing (forward = reverse, impossible targets → ∞, COD / card-share fees), glossary + memory + inconsistency, PIN hash / lockout / unlock / chain / CSV / CIDR, POS sort / chips / suggestions, audio gain chain |

Defects found by the round's own checks and fixed before sign-off: conditional `useMotionPolicy()` in the mobile drawer and toast (React hook-order crash); Audio Studio category cards overlapping in the 430 px studio pane; reduced-motion CSS losing to inline duration vars (`!important`); PIN rotation writing three policy paths from a stale snapshot (now one atomic write); spec extractor reporting the viscosity token as a part number; AI modal footer overflow; POS tiles overflowing their grid cell by 48 px at 1024 px (out-of-stock badge, now clipped + wrapping row); bottom tray clipping its chips by 3 px (`min-h-8`). Suites were re-run after the last code change (tray height): smoke 32/32, v6 34/34, overflow audit = the two by-design residuals, responsive clean.

Honest limits: cloud refinement needs the Laravel `POST /ai/generate` endpoint; commission defaults are dated research values flagged unverified; IP rules are enforced by the server; quick-key groups not built.

## 16. RAW-17 · close affordances: Esc · X · empty-area click (2026-12-02)

Report: "you removed esc / close X / click-outside from modals, drawers, windows". Audit, findings, fixes and evidence are in `docs/qa/CLOSE_AUDIT.md`; the matrix is permanent as `scripts/qa/e2e-close.mjs` (desktop 17/17 · phone 14/14 · static demo 17/17). Summary: the three mechanisms were present in every build; three real problems made them *feel* missing and are fixed — windowed modals ignored backdrop clicks (dead dimmed zone), outside-click detection could be swallowed by content that stops `mousedown` propagation (now capture-phase, trigger-aware), and slow-motion settings could stretch closing to 2.3 s (closing transitions capped at 0.45 s; timings capped at 2000 ms; NaN-safe). Also added: Escape for the phone POS cart sheet; dismissible Motion-studio preview overlays. Regression after the fixes: smoke 32/32, v2 48/48, v3 25/25, v4 13/13, v5 13/13, v6 34/34, Vitest 70/70.

Correction to §15: the Vitest count there was recorded as 70/70 while one audio case (device mute) failed in node for lack of `localStorage`; the engine was correct (browser check A2 passed). The test now ships an in-memory storage shim and the suite is 70/70.

## 17. RAW-18 · "panels / blocks stop closing on empty-area click after some time" (2026-12-02)

Not reproducible on the current build after ≈150 timed closes across seven overlay kinds plus idle, agent ticks, pop-out traffic, minimize/restore, idle-lock and block-drag scenarios (details in `docs/qa/CLOSE_AUDIT.md`, follow-up section). Hardened anyway: one shared capture-phase dismiss layer (`src/lib/dismiss.ts`) with stale-registration pruning, tab-hide / blur closing and a live registry counter replaces five per-component listeners; the hover rail flyout now also closes on an outside click; the custom select ignores its own opening scroll. New permanent proof: `e2e-close.mjs` leak check (Z0) and `soak-close.mjs`. Final-build results: close suite 18 / 15 / 18 (desktop / phone / demo), soak clean (registry 0), smoke 32, v2 48, v3 25, v4 13, v5 13, v6 34, Vitest 70.

## 18. RAW-19 · "after visiting Customers / Demand / Order Hub / Sales / Warehouse / Purchasing / Suppliers, empty-space click stops closing" (2026-12-02)

Walked every listed module by URL and by the rail, opened and backdrop-closed their row drawers on first visit and revisit, deep-link drawers across tab switches, drawers kept across rail switches, stacked drawers, and narrower desktop widths — all closed in 5–40 ms (details in `docs/qa/CLOSE_AUDIT.md`, follow-up 2). Hardened regardless: drawers and modals now also close through the shared dismiss layer on any outside `pointerdown` (top-most only, floating UI aware, guard-aware), proven by a cover-layer check; phone drawers leave a 32 px tappable strip and swipe shut; the dismiss layer logs any unclosed outside click to `window.__hbcCloseIncidents`. Final build: close suite 20 / 17 / 20 (desktop / phone / demo), soak 49 / 49, smoke 32, v2 48, v3 25, v4 13, v5 13, v6 34, Vitest 70.

## 19. RAW-20 · Data Tables, Intelligent Selection, Multi-Cart POS & Business Workflows (2026-12-02)

Requirements: configurable sticky headers, sticky columns, sticky footer rows, select-all, fix broken row selection and bulk actions, multi-row range selection, expand/collapse all rows, selection discipline across dropdowns, POS multi-cart simultaneous tabs (up to 8), multi-customer batch invoicing with independent transactions and payment collection, colorful real brand icons, and buttery smooth dragging/resizing without transition jerk.

Comprehensive audit, architecture and gap analysis: `docs/blueprint/GAP_ANALYSIS_R7.md`.
Permanent e2e suite: `scripts/qa/e2e-ui-v7.mjs` (10 / 10 passed -> `docs/qa/ui-v7.json`).
New Vitest suites: `src/__tests__/table-selection.test.ts` (6 tests) and `src/__tests__/multi-cart.test.ts` (2 tests). Total Vitest tests: 78 / 78 passed.

| Suite | Result on the final build | What it proves for RAW-20 |
|---|---|---|
| `e2e-ui-v7.mjs` | **10 / 10** | T1 sticky header (stays at top=0, zIndex 35, unfreeze, re-freeze); T2 freeze columns (pins leading columns with left offsets); T3 select-all checkbox selects all rows, displays BulkBar, Clear properly clears parent controlled state; T4 Shift+click multi-row range selection; T5 expand/collapse all rows; I1 authentic colorful SVGs (#25D366 WhatsApp, #EF4444 Email, #8B5CF6 Share); P1 POS tabbed simultaneous carts with full state isolation and keyboard switching; P2 POS multi-customer batch invoicing creating separate sequential invoices with independent payment collection and ledger updates; S1 buttery smooth dragging with zero transition latency |
| `e2e-smoke.mjs` | 32 / 32 | Regression: full smoke walkthrough clean |
| `e2e-close.mjs` | 20 / 20 | Regression: overlay close contract (Esc, X, backdrop) clean on desktop |
| `e2e-ui-v2.mjs` | 48 / 48 | Regression: design system v2 clean |
| `e2e-ui-v3.mjs` | 25 / 25 | Regression: POS, quick keys, discounts, notifications clean |
| `e2e-ui-v4.mjs` | 13 / 13 | Regression: typography floor, content-driven sizing clean |
| `e2e-ui-v5.mjs` | 13 / 13 | Regression: theme studio, audio studio, tables clean |
| `e2e-ui-v6.mjs` | 34 / 34 | Regression: motion timings, pricing engine, security, AI assist clean |
| `soak-close.mjs` | 49 / 49 | Regression: multi-cycle overlay dismiss soak clean |
| Vitest | 78 / 78 | All 15 test files passing cleanly |

Defects found and resolved:
1. `DataAwareTable` select-all header checkbox was nested inside a `<button disabled>` for system columns, suppressing mouse clicks in browsers -> fixed by direct header rendering.
2. Controlled table parent `selectedIds` state was not cleared on `clearSelection` -> fixed to explicitly dispatch `onSelectionChange([], [])`.
3. Modal and drawer dragging/resizing suffered 200ms animation interpolation latency -> eliminated by applying zero-duration transitions and `willChange` during active gestures.
4. Button hit areas collided in tight clusters on coarse pointers -> refined `.btn-icon-sm` expansion in `index.css`.

## 20. RAW-21 · Executive Login Redesign, Reports Interactive Data Tables, Layout Breaking Fixes & Brand Icons (2026-12-03)

Requirements: Redesign login screen with enterprise automotive branding, department filters, and physical keyboard entry; fix broken vertical label wrapping in Power Panel Animations; elevate Reports module from static tables to interactive DataAwareTable grids; make brand icons prominent (20px) with official colors and hover zoom animation; eliminate window dragging and drawer resizing stutter using GPU-accelerated direct DOM transforms.

Comprehensive audit, architecture and gap analysis: `docs/blueprint/GAP_ANALYSIS_R8.md`.
Permanent e2e suite: `scripts/qa/e2e-ui-v8.mjs` (7 / 7 passed -> `docs/qa/ui-v8.json`).
New Vitest suites: `src/__tests__/reports-data.test.ts` (4 tests). Total Vitest tests: 82 / 82 passed.

| Suite | Result on the final build | What it proves for RAW-21 |
|---|---|---|
| `e2e-ui-v8.mjs` | **7 / 7** | L1 executive login screen (branding, department filters, physical keyboard PIN entry & Enter login); L2 Power Panel animations layout fix (zero vertical text wrapping or truncation on timing labels); I1 prominent brand icons (20px, hover zoom scale-115, official colors); R1 Reports Detailed Sales DataAwareTable with column options, sorting, export; R2 Reports Profitability, Top Items, and Aging tabs all rendered with DataAwareTable grids with click-through navigation; S1 buttery smooth GPU translate3d window dragging |
| `e2e-smoke.mjs` | 32 / 32 | Regression: full smoke walkthrough clean |
| `e2e-close.mjs` | 20 / 20 | Regression: overlay close contract (Esc, X, backdrop) clean on desktop |
| `e2e-ui-v7.mjs` | 10 / 10 | Regression: sticky headers/columns/footer, multi-cart, batch invoicing clean |
| `e2e-static-demo.mjs` | 6 / 6 | Single-file demo rebuilt and verified |
| Vitest | 82 / 82 | All 16 test files passing cleanly |

Defects found and resolved:
1. `ThemeStudio.tsx` motion timing items wrapped letter-by-letter (`D`, `Modals & w`, `Dropdowns & m`) due to unconstrained flex shrinking -> replaced with structured grid panels with non-wrapping labels.
2. `LoginScreen.tsx` lacked physical keyboard handling and had closure stale state on auto-check -> resolved with direct keyboard listeners (0-9, Backspace, Enter, Arrow keys) and robust PIN submission.
3. Reports tables were static HTML without sorting, column customization, or filtering -> converted to full `DataAwareTable` grids.
4. Window dragging triggered React virtual DOM re-renders on every mouse pixel -> replaced with GPU compositor `translate3d` transforms during pointer movement.

## 21. RAW-22 · Dedicated Mobile Scanner, Data-Aware Payments, Multi-Unit Math & One-Handed Mobile UX (2026-12-03)

Requirements: POS Clear Cart option; Multi-unit selection (pc, box, carton) with auto-calculated prices and stock deduction math; dedicated standalone full-screen mobile camera scanner with torch, camera switcher, audio/haptic feedback, and staged queue; intelligent data-aware conditional payment fields (Bank dropdown & IBAN, Wallet 03xx phone & TID, Card terminal & last-4, Cheque due date, Cash denomination notes); replace intrusive floating mobile + button with sleek off-canvas edge indicator.

Comprehensive audit, architecture and gap analysis: `docs/blueprint/GAP_ANALYSIS_R9.md`.
Permanent e2e suite: `scripts/qa/e2e-ui-v9.mjs` (6 / 6 passed -> `docs/qa/ui-v9.json`).
New Vitest suites: `src/__tests__/pos-workflows.test.ts` (3 tests). Total Vitest tests: 85 / 85 passed.

| Suite | Result on the final build | What it proves for RAW-22 |
|---|---|---|
| `e2e-ui-v9.mjs` | **6 / 6** | P1 POS Clear cart action empties cart cleanly; P2 POS Multi-unit selection (pc, box, carton) with pack multipliers and price calculations; P3 Standalone mobile camera scanner modal with torch, camera switcher, viewfinder, staged queue; P4 Payment Modal intelligent data-aware conditional fields (Cash notes, Bank dropdown, Wallet mobile 03xx, Card terminal/last-4, Cheque date); M1 Mobile shell sleek off-canvas edge indicator anchored flush at right edge |
| `e2e-smoke.mjs` | 32 / 32 | Regression: full smoke walkthrough clean |
| `e2e-close.mjs` | 20 / 20 | Regression: overlay close contract clean |
| `e2e-ui-v7.mjs` | 10 / 10 | Regression: table sticky headers, multi-cart POS, batch invoicing clean |
| `e2e-ui-v8.mjs` | 7 / 7 | Regression: executive login, reports DataAwareTable grids clean |
| `e2e-static-demo.mjs` | 6 / 6 | Single-file demo rebuilt and verified |
| Vitest | 85 / 85 | All 17 test files passing cleanly |
