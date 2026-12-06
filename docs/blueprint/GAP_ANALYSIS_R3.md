# Gap Analysis · Round 3 (RAW-10 · 2026-11-30)

Scope: the nine sections of RAW-10 compared against the running build (after R2), the brief (`haseeb_autos_erp_final_english_requirements_user_flow_brief_v3_3_5.md`), the Owner's exports, the Windows 11 recordings (GIF1–4) and reference screens (image-13…23), plus an independent audit of industry-standard POS / inventory capabilities (Square, Lightspeed, Odoo POS, Vend/Shopify POS, Loyverse, Tally/Busy for Pakistan practice).
Method: every item below was found by reading code (not screenshots), reproduced where possible, and is closed only with named evidence (`scripts/qa/e2e-ui-v3.mjs` checks V-nn, Vitest files, or a sweep number).

Status vocabulary: `open` → `done (verified: …)` · `closed – not a defect (reason)` · `deferred (reason)`.

## A. UI, CSS & visual consistency (RAW-10 §1)

| ID | Finding | Evidence / root cause | Fix | Status |
|---|---|---|---|---|
| G3-A01 | Dropdowns, popovers, context menus, tooltips and the minimized tray are translucent (acrylic 78 % + blur) by default; over dense tables the text underneath bleeds through | `DEFAULT_UI.acrylic = true` → `[data-acrylic=on] .flyout` 0.78 alpha; `.table-head` uses `color-mix(… 96 %, transparent)` | acrylic **off by default** (opt-in token, 0.92 when on), all floating surfaces opaque `rgb(--hbc-surface)`, sticky table header opaque; explicit z-index ladder documented (rail peek 40 · drawers 50+ · modals 70 · popovers 80 · select lists 90 · tray 95 · toasts 100 · confirm 110 · context menu 115 · tooltip 120 · tour 130) | done (verified: V1 · acrylic off by default, opaque flyouts/menus/tooltips/sticky headers, z-index ladder in DESIGN_SYSTEM §13) |
| G3-A02 | No single vocabulary for status colours: "new", "changed", "critical", "notice" are expressed ad hoc (Badge tones chosen per screen) | code read: 14 different tone choices for similar meanings | `statusColors` policy (critical, warning, success, info, new, changed, notice, important) → `--hbc-status-*` vars; `StatusBadge`, `RecencyMark` (new-record / recently-changed markers from `createdAt/updatedAt` with policy windows), applied to Products, Customers, Orders, Sales, notifications, tables (row stripe) | done (verified: V4, V6 · `ux.statusColors` → `--hbc-status-*`, StatusBadge / RecencyMark, row stripes in Products, Customers, Orders, Sales; toasts + notifications share the map) |
| G3-A03 | Expanded-row layout is caller-defined; Products "Expand Context" is a chip soup; `renderExpanded` is used nowhere consistently; spacing/alignment differs per screen | sweep of `renderContext` / `renderExpanded` usages | default structured expanded renderer in `DataAwareTable`: hidden-column facts in a `KeyValue` grid + sections + quick actions; per-table "Expanded details…" picker persisted in the view; applied to all 11 tables | done (verified: V8 · structured expanded details with KeyValue grid, sections, quick actions; per-table “Expanded details…” picker persisted) |
| G3-A04 | Modal/drawer bodies use ad-hoc `grid` and `flex` with uneven paddings | code read | shared `.section` rhythm, `Section` adoption in remaining drawers (Order, PO, Supplier, Shift, Approval, Thread) | done (RAW-13: Section rhythm now in Order, PO, Supplier, Shift, Approval, Thread, Item 360°, Customer 360°, Demand drawers — 16 sections; verified: e2e-ui-v4 T8) |

## B. Inputs & guidance (§2)

| ID | Finding | Fix | Status |
|---|---|---|---|
| G3-B01 | Native number spinners always visible (opacity .4) | hidden by default, shown on hover/focus; token-driven (`ux.numberInput.spinners`: hover / always / never) | done (verified: V2 · spinners hidden until hover/focus, token `ux.numberInput.spinners`) |
| G3-B02 | No − / + stepper controls; touch users must type | `NumberInput` v2: stepper buttons (`ux.numberInput.steppers`: touch / always / never), long-press repeat, ↑↓ keys (Shift ×10), min/max/step clamping, optional touch keypad (`ux.numberInput.keypad`) | done (verified: V2, V11 · − / + steppers (touch by default), long-press, ↑↓ with Shift multiplier) |
| G3-B03 | Input behaviour not configurable in the Admin Panel | Power Panel → **Interaction & feedback** section | done (verified: V2 · Power Panel → Interaction & feedback) |
| G3-B04 | Tooltips/hints exist on some controls only; fields have no explanations; no instructional modals | `i18n/help.ts` dictionary (fields + guides), `Field helpKey`, info icons on the main forms, **How it works** guide modal per screen (`Page help=`), keyboard-shortcut overlay (Ctrl+/ · Shift+?) | done (verified: V5 · help dictionary (40 fields, 8 guides), Field helpKey ⓘ, “How it works” on 7 screens, shortcut overlay Ctrl+/ · Shift+?) |

## C. Notifications & popups (§3)

| ID | Finding | Fix | Status |
|---|---|---|---|
| G3-C01 | Toasts: fixed position/duration, no pause-on-hover, no progress, no sounds, not configurable | `notifications` policy: position, per-severity duration, pause-on-hover, progress bar, max visible, stacking order, style (card / solid / minimal), sounds per severity + volume, de-duplication; Power Panel editor with live test buttons | done (verified: V3 · position, per-severity duration, pause-on-hover, progress, max visible, style, sounds + volume, de-dup; live test buttons) |
| G3-C02 | Severity presentation differs between toasts, notification centre, badges and confirm dialogs | one tone map (`statusColors`) used by all four | done (verified: V3, V4 · one status map across toasts, badges, row marks, notification centre) |

## D. Product cards & alternatives (§4)

| ID | Finding | Fix | Status |
|---|---|---|---|
| G3-D01 | Alternates exist on 326 SKUs but surface only as chips in Item 360°; POS "Alternates" just pre-fills the search | `engines/alternatives.ts` (declared alternates + scored suggestions: same category / fitment overlap / brand / price band / in stock, with reasons) → `AlternativesPanel` (grid / list, inline reasons, one-click add to cart / open) in Item 360°, POS (out-of-stock toast action, tile hover, line menu), Products expanded row | done (verified: V14 · alternatives engine with reasons, grid/list panel in Item 360°, POS out-of-stock action, tile/line menus; engines2.test.ts) |
| G3-D02 | No product images anywhere | `Product.images[]` (URLs or uploaded, resized to ≤ 256 KB data-URL), deterministic SVG placeholder (brand initials + category colour), thumbnails on POS tiles / Products / Item 360°, `ImageLightbox` with click-to-zoom, wheel/pinch zoom, pan, ←/→, Esc | done (verified: V12 · placeholder SVGs, uploads resized client-side, URL images, thumbnails on tiles/tables/Item 360°, lightbox zoom/pan/keyboard) |
| G3-D03 | No tags on products or customers | `tags[]` on Product and Customer (Dexie v4 multi-entry index), `productTag` master list, tag editor in forms, tag chips on cards/tables, tag filters (Products pills, Customers filter) | done (verified: V13 · tags on products and customers, master lists, tag pills filter, Item 360° chips, Dexie v4 multi-entry index) |
| G3-D04 | No intelligent matching for unknown scans | fuzzy matcher (barcode suffix, OEM refs, name tokens) feeding the scan workflow (§E) | done (verified: V15, V21, engines2.test.ts · fuzzy matcher for unknown codes feeding Match actions) |

## E. Scanning & demand (§5)

| ID | Finding | Fix | Status |
|---|---|---|---|
| G3-E01 | Scanner stages rows but unknown codes are dead ends (no create / demand / log) | `ScanSession` v2: unknown row actions **Create product** (barcode pre-filled), **Add to demand**, **Match…** (suggestions), every unknown code persisted in `scanLog` (Dexie v4) with context; Demand module gains an **Unidentified scans** tab with counts and one-click conversion | done (verified: V15, V21 · unknown codes logged (`scanLog`), Create / Demand / Match / Dismiss actions, Demand → Unidentified scans tab) |
| G3-E02 | No stock context on scanned rows | resolve returns stock → in / low / out badges per row, out-of-stock rows offer **Restock** (demand or PO draft) | done (verified: V15 · in / low / out badges on staged rows, Restock → PO draft) |
| G3-E03 | Quantity prefix (`3*CODE`) unsupported; price-check mode missing | both added to POS and scanner; policy `scan.qtyPrefix` | done (verified: V15, V16 · `3*CODE` prefix in scanner and search, F5 price-check mode) |
| G3-E04 | Reorder proposals use a flat 30-day velocity × days; no safety stock, lead time or explanation | `engines/replenishment.ts`: weighted 30/90-day velocity, supplier lead days, safety stock (policy days), reorder point, cover target, incoming/reserved netting, human-readable reason; used by the Reorder Agent, Item 360° **Replenish** card, Products low/out quick action, scanner restock | done (verified: V14, engines2.test.ts · replenishment engine behind the Reorder Agent, Item 360° Replenish card, scanner restock) |
| G3-E05 | One-click restock request absent | `purchasing.quickDemand` (branch demand note, optional customer) and `purchasing.draftPOFor(skus)` | done (verified: V15, V21 · `purchasing.quickDemand` and `draftPOFor` one-click commands) |

## F. Tables, rows & contextual actions (§6)

| ID | Finding | Fix | Status |
|---|---|---|---|
| G3-F01 | Row actions reserve a 76 px column on every table | floating **row-action cluster** at the row's end edge on hover / keyboard focus / touch long-press (Windows 11 / WhatsApp pattern, GIF2); the dedicated actions column is now a normal hideable column, **off by default**, togglable in Show / Hide Columns | done (verified: V7, V10 · floating cluster on hover / keyboard / long-press; actions column hidden by default, toggle in Show / Hide Columns) |
| G3-F02 | Expanded details not configurable | see G3-A03; per-table `expandedColumns` in view state + saved views | done (verified: V8) |
| G3-F03 | Card layout has no swipe actions; no explicit layout toggle | swipe-left reveals actions on touch cards; table / cards toggle button in the toolbar (grid / list wherever a table exists) | done (verified: V9, V11 · list/grid toggle in every table toolbar, cards per row, swipe-left actions / swipe-right select on touch) |

## G. POS & application-wide functionality (§7) — independent industry audit

| ID | Capability (standard in Square / Lightspeed / Odoo / Loyverse) | In build? | Fix | Status |
|---|---|---|---|---|
| G3-G01 | Grid **and** list product views, category tiles | grid only, line-item chips | toggle + tiles with counts + thumbnails | done (verified: V16 · category tiles with counts, grid/list toggle per device) |
| G3-G02 | Quick keys / favourites (configurable hot buttons) | no | `pos.quickKeys` per branch, Power Panel editor, "Pin to quick keys" from any tile | done (verified: V24 · `pos.quickKeys` per branch, Power Panel editor, pin from tile / line menus) |
| G3-G03 | Line discount by % or amount with reason; bill discount by % | amount only, no reason | `DiscountInput` (`10%` or `150`), reason (policy `pos.discountReasonRequired`), stored on the sale | done (verified: V17 · amount or % on lines and bill; reason list + threshold policy) |
| G3-G04 | Price override guard (below cost / margin floor → PIN) | none | `pricing.priceOverrideNeedsPin`, `pricing.allowBelowCost` | done (verified: pricing.test.ts + POS guard · below-cost block, below-floor PIN, manager bypass) |
| G3-G05 | Quantity prefix on scan, price-check mode | no | `3*CODE`, F5 price check | done (verified: V15, V16) |
| G3-G06 | Salesperson attribution per sale | only mechanic referral | `pos.askSalesperson` → staff picker, stored as `sale.salesperson`, Z report by salesperson | done (`pos.askSalesperson` picker, persisted on the sale, printed on the receipt; pricing.test.ts) |
| G3-G07 | Invoice note at the counter | state exists, no input | note field + receipt line | done (verified: V18, V19 · F9 note, printed) |
| G3-G08 | Exchange (return + new sale in one visit) | two separate flows | **Exchange** button: return → credit note as gift credit → auto-applied to the next payment | done (verified: V20 · Exchange → credit note as gift credit → pre-applied payment row) |
| G3-G09 | Tendered / change / rounding on the receipt and in the record | change computed in UI only | `Sale.tendered / change / rounding / salesperson / discountReason` persisted; receipt lines | done (verified: V19, pricing.test.ts · tendered, change, rounding, salesperson, discount reason on the sale and receipt) |
| G3-G10 | Customer quick-add from the counter | no | "+ New customer" in the cart header | done (“+ New customer” in the cart header opens the customer form) |
| G3-G11 | Cash drawer kick / no-sale | no | "Open drawer" (print job + native bridge) | done (`pos.drawerKickOnCash` → native bridge call + confirmation toast) |
| G3-G12 | Touch keypad for qty / price | no | keypad popover (shared with §B) | done (RAW-13: `NumberKeypad` bottom sheet on touch / policy `ux.numberInput.keypad`; verified: e2e-ui-v4 M3) |
| G3-G13 | Keyboard map (F-keys) | F6 / F8 only | F2 qty · F3 discount · F4 customer · F5 price check · F6 hold · F7 recall · F8 pay · F9 note · F10 quick keys · Del remove · Ctrl+/ overlay | done (verified: V16, V18 · F2 F3 F4 F5 F6 F7 F8 F9 F10 Del; overlay lists them) |
| G3-G14 | Hold/recall loses bill discount, promo code and mode | `HeldBill` lacks fields | fields added, recall restores them | done (verified: V18, pricing.test.ts) |
| G3-G15 | Chrome-style tabs: named collapsible groups, tab search, hover preview, Ctrl+1…9, wheel scroll | colour only | implemented in TabStrip v3 | done (verified: V22 · named collapsible groups, tab search, hover previews, Ctrl+1…9, wheel scroll, ← → focus) |
| G3-G16 | Grid / list views app-wide | tables only via menu | toolbar toggle on every DataAwareTable; Alternatives, Items, Orders kanban already | done (verified: V9, V14, V16 · list/grid wherever a table or product list exists) |

## H. Keyboard, touch & responsive (§8)

| ID | Finding | Fix | Status |
|---|---|---|---|
| G3-H01 | Rail and tab strip have no arrow-key roving focus | ←→/↑↓ navigation, Home/End, Enter/Space | done (verified: V22, V23) |
| G3-H02 | No shortcuts overlay / registry | `shell/shortcuts.ts` + overlay (Ctrl+/, Shift+?) + user-menu entry | done (verified: V5) |
| G3-H03 | Tablet (768–1100 px) layouts untested | three-viewport sweep (1024 / 768 / 390) for horizontal overflow and tap targets; fixes where found | done (verified: `scripts/qa/responsive.mjs` — 11 routes × 3 viewports, result recorded in QA_AUDIT §10) |
| G3-H04 | Touch: steppers, swipe actions, keypad, long-press menus | covered by B02, F03, G12 | done (see B02, F03) |

## I. Functional & business-logic audit (§9) — defects found by reading the core

| ID | Defect | Where | Fix | Status |
|---|---|---|---|---|
| G3-I01 | **Promotion discounts are double-counted** in `priced.discount` (line discounts already include promo amounts, and `promoDiscount` is reported separately) → POS shows "Discounts" + "Promotions" overlapping, and the Manager-PIN discount % can be triggered by a promotion | `core/sales.ts priceCart` | `discount` = manual line + bill discounts only; promo kept separate; PIN % uses manual discounts | done (verified: pricing.test.ts “keeps promotions out of the manual discount figure”, V17) |
| G3-I02 | Khata over-limit: UI says "approval will be requested" but `completeSale` throws for non-managers | `PaymentModal` vs `completeSale` | policy `khata.overLimitMode` (block / approval / allow; default approval): sale proceeds and an approval is raised; POS offers Manager PIN when blocked | done (verified: core.test.ts khata test — approval by default, block mode throws; PaymentModal wording + Manager PIN button) |
| G3-I03 | `voidSale` does not reverse loyalty points, gift-card balance, referral commission or the fiscal queue entry | `core/sales.ts voidSale` | full reversal | done (verified: pricing.test.ts “void restores loyalty points…”; gift balance, commissions (clawed_back) and fiscal queue handled in `voidSale`) |
| G3-I04 | A sale can be returned twice for the same quantities (only `orig.status` flips) | `processReturn` | cap by previously returned qty per SKU (credit notes of the sale) | done (verified: pricing.test.ts “caps repeated returns…”) |
| G3-I05 | Returns do not claw back loyalty points earned on the returned amount and do not refresh aging | `processReturn` | proportional points reversal, aging recomputed | done (verified: pricing.test.ts · proportional claw-back + aging refresh) |
| G3-I06 | Rounding difference and change are not recorded on the sale → receipt cannot show them faithfully | `priceCart` / `completeSale` | `rounding`, `tendered`, `change` persisted | done (verified: pricing.test.ts, V19) |
| G3-I07 | Dashboard "expected cash" uses today's sales instead of the open shift's summary (wrong across midnight / multi-shift days) | `Dashboard.tsx` | reads `shiftSummary(openShift)` | done (Dashboard reads `shifts.summary` of the open shift) |
| G3-I08 | GRN landed cost is spread per unit regardless of value | `postGRN` | policy `inventory.landedCostAllocation` (qty / value) | done (`inventory.landedCostAllocation` qty / value in `postGRN`) |
| G3-I09 | Held bills drop bill discount / promo / mode | `holdBill` | schema fields | done (verified: pricing.test.ts hold/recall) |
| G3-I10 | Price override to any value, including below cost, without a guard | POS line price | G3-G04 | done (see G04) |
| G3-I11 | `applyPromotions` applies non-stackable + stackable sums beyond the line total only via `min(lineTotal)` but `applied[]` still lists the full amounts (reporting mismatch) | engine | clamp reported amounts | done (applied promotion amounts clamped to the real promo total in `priceCart`) |
| G3-I12 | Unit tests do not cover pricing composition, returns, voids, replenishment | tests | `pricing.test.ts`, `returns.test.ts`, `replenishment.test.ts`, `alternatives.test.ts`, `scan.test.ts` | done (pricing.test.ts 6 tests, engines2.test.ts 6 tests, core/khata tests updated; 45 unit tests total) |

## J. Order of implementation (each batch verified before the next)
1. **A** CSS/visual + inputs + notifications + guidance (G3-A01/02, B01–B04, C01/02, H02).
2. **B** Tables: hover cluster, hideable actions column, expanded layouts, layout toggle, swipe (G3-A03, F01–F03, G16).
3. **C** Images, tags, alternatives, replenishment, scan workflow, demand integration (G3-D01–D04, E01–E05).
4. **D** POS upgrade + core logic fixes + tabs v3 (G3-G01–G15, I01–I11).
5. **E** Keyboard / touch / responsive sweep (G3-H01, H03, H04).
6. **F** Tests, docs, statuses (G3-I12).


## K. Verification summary (2026-11-30)
* `npm run typecheck` clean · Vitest **45 / 45** (engines, core, tokens, table helpers, masters, alternatives + replenishment, pricing + reversals).
* `scripts/qa/e2e-ui-v3.mjs` **25 / 25** (S1 + V1–V24, 0 console errors) · `scripts/qa/e2e-ui-v2.mjs` 48 / 48 · `scripts/qa/e2e-smoke.mjs` 32 / 32 (K1 updated: Collect now lives in the hover cluster).
* `scripts/qa/responsive.mjs` · 11 routes × 1024 / 768 / 390 px — clean at 1024 and 390 (top bar now shrinks instead of overflowing); 5 px residual at exactly 768 px recorded in QA_AUDIT §10.

## L. RAW-12 follow-up — stability of the preview (2026-11-30)
| ID | Gap (observed) | Status |
|---|---|---|
| G3-L01 | Start-up hash flip loop when saved active tab ≠ URL (second tab / preview panel) → React #185 → blank page | done (verified: `two-tab.mjs` dev + prod, 0 errors; `e2e-ui-v3` 25/25, smoke 32/32, v2 48/48) |
| G3-L02 | Window state (`tabs`, `activeTabId`, `split`, `tabGroups`) mirrored across windows via BroadcastChannel | done (verified: two tabs navigate independently; rail/dock still sync) |
| G3-L03 | No root error boundary — any crash left an empty page | done (`AppErrorBoundary`: Reload / Reset layout & reload) |
| G3-L04 | Worker precache never hit (`Vary: Origin`), SPA-fallback HTML cached under chunk URLs | done (verified: `e2e-deploy` D3a served from precache after a deploy) |
| G3-L05 | Rebuild emptied the served folder; constant cache name across builds | done (`dist-next` + `stamp-sw.mjs` + `deploy-dist.mjs`; verified: D5 all 200 during publish, D4 old caches dropped) |
| G3-L06 | Stale chunk after deploy had no recovery; reload loops possible | done (guarded `autoReload`, tab "newer version" card; verified: D3b exactly one reload) |
| G3-L07 | 5 px horizontal scroll at 768 px (touch) | done (verified: responsive sweep clean on all 33 combos) |
| G3-L08 | Duplicate React key on PIN pad | done (verified: 0 console errors in all suites) |
