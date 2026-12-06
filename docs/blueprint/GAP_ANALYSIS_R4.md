# Gap Analysis · Round 4 (RAW-13 · 2026-11-30/12-01)

Scope: the Owner's RAW-13 report — storage quota, "half the requirements skipped", typography regression, and data being cut in columns, fields, blocks, panels, modals and off-canvas drawers — checked against the running build with a **visual sweep of every module at 1366 px and 390 px (touch)** plus every modal / drawer (`scripts/qa/shots.mjs`, `shots-modals.mjs`), then fixed at the primitive level so the fix applies app-wide. Status vocabulary as in R3.

## A. Storage (quota 128 MB)

| ID | Finding | Action | Status |
|---|---|---|---|
| G4-A01 | `docs/references/recordings` held 222 extracted GIF frames (40 MB) + 4 contact sheets | frames deleted (regenerable from the GIFs), sheets kept | done |
| G4-A02 | The 4 recordings (21 MB) and 11 reference screens (3 MB) existed twice (`uploads/` + project) | project copies hard-linked to `uploads/` — one copy on disk, both paths valid | done |
| G4-A03 | 129 QA screenshots (26 MB) across six generations | only `ui3-*` kept (cited evidence); QA scripts now write to `/tmp/hbc-shots` unless `OUT=` is set | done |
| G4-A04 | Pre-rename project copy `HaseebAutos-ERP-ENT-V3.3.5-Gemini` (6 MB, Tailwind 3 / React 18 stack); data-sources identical | removed after extracting its typography facts (13.5 px Inter base, 11 px labels — nothing smaller) | done |
| G4-A05 | `dist/` carried two asset generations | pruned to the served build (`deploy-dist.mjs` keeps one generation only while tabs are open) | done |
| — | Result | project outside `node_modules` **137 MB → 41 MB**, 945 → 426 files | verified (`du`, `find`) |

## B. Typography (the earlier professional scale back, Owner-configurable)

| ID | Finding (evidence) | Fix | Status |
|---|---|---|---|
| G4-B01 | 42 × `text-[9px]`, 74 × `text-[10px]`, 83 × `text-[11px]`, 6 × `text-[13px]`, 1 × `text-[8px]` hardcoded in `src/` (grep); the earlier build never went below 11 px | codemod → token classes (`text-2xs`, `text-xs`, `text-t-md`, `text-base`); arbitrary pixel sizes gone | done (verified: grep 0 hits; e2e-ui-v4 T1 smallest rendered text 11.5 px on the dashboard) |
| G4-B02 | `.label`, `.table-head`, `.chip`, `.kbd`, `.btn-sm` pinned at 10–11 px / .78 rem | all read `--hbc-type-*` | done (verified: T1, T2) |
| G4-B03 | Tailwind `text-xs/sm/base/lg/xl/2xl` fixed at rem values, ignoring the token engine | `@theme` maps them to `--hbc-type-*`; one Owner setting moves every label | done (verified: T2 — text-xs = token xs 12.42 px, text-sm 14.04 px) |
| G4-B04 | No floor / weight control for the Owner | `ui.minText` (11.5 px default) + `ui.textWeight` (400 / 450) tokens, Theme Studio rows, lockable; type scale = `max(floor + step, body × ratio)`, shell scale folded in | done (verified: T3 — floor 13 px → tokens 13 px live) |
| G4-B05 | `text-muted` (599 uses) on 10 px looked "thin" | sizes raised; weight token available; muted contrast unchanged (≥ 4.9:1) | done |

## C. Content-driven sizing (columns · fields · blocks · panels · modals · off-canvas)

| ID | Finding (screenshot evidence) | Fix | Status |
|---|---|---|---|
| G4-C01 | Products / Customers tables: names and headers cut ("Three Guys WASH & WAX GREEN Shamp…", "SKU / Produc…", "Khata (Cre…") while an empty barcode column stayed 150 px | `DataAwareTable` first-paint auto-fit (header + data, cap 400 px, capped columns get spare width first, rest spread so the grid fills); stored sizes win; cell `title` on truncation | done (verified: T4 — 19 headers intact, name 400 px, grid fills; T5 — 8/8 customer names intact) |
| G4-C02 | Phone cards two-up at 390 px, every value cut ("Three …", "Car Sham…") | 1 card per row on phones by default (user's "Cards per row" wins); card values wrap (`[data-card-cols] dd`); `cardCols` no longer hardcoded to 2 in the schema | done (verified: M1 — 1 per row, 30 values none cut) |
| G4-C03 | PO drawer (560 px) clipped its lines table (Cost column invisible) | `QuickViewDrawer` grows to its body's scroll width (ResizeObserver + MutationObserver) unless the user resized it; presets 440 / 600 / 800 / 1080; body scrolls both ways | done (verified: T6 — no clipping) |
| G4-C04 | KPI quick view opened as a 78 %-tall window for four rows | windowed modals open at content height (`h = 0` = auto, max 92 vh); first resize makes it fixed; centred after measuring | done (verified: T7 — 242 px = 28 % of the viewport) |
| G4-C05 | Modal / drawer titles and subtitles `truncate` | wrap with a 2-line clamp; presets sm 460 · md 640 · lg 880 · xl 1200 capped at 96 vw; `size="auto"` fit-content | done (verified: T6, T7, M4) |
| G4-C06 | `Dl` values truncated, KPI labels truncated, page subtitle wrapped to 5 lines on phones | `Dl` wraps with a max-content label column; KPI label clamps to 2 lines; subtitle clamps to 2 lines on phones | done (verified: M2) |
| G4-C07 | `PopSelect` list width = trigger width → long options cut | list `max-content` between trigger width and 520 px / viewport edge | done (verified: T9) |
| G4-C08 | Bottom sheets anchored to `inset-0` sat below the visible viewport on phones | overlays use `h-dvh` (modal, keypad, select sheet) | done (verified: M4) |
| G4-C09 | Header drag-reorder stopped working from the label once headers were fitted tight (buttons are not drag sources) | label button is `draggable`; drop uses the `dataTransfer` payload; stale drag refs reset on window `dragend` / `drop` | done (verified: e2e-ui-v2 U29 re-anchored to on-screen headers) |

## D. Remaining RAW-10 items ("done in part" in R3)

| ID | Item | Fix | Status |
|---|---|---|---|
| G4-D01 | G3-A04 Section rhythm in the legacy drawers | 16 `Section`s across Order, PO, Supplier, Shift, Approval, Thread, Item 360°, Customer 360°, Demand drawers (label+list blocks → collapsible sections; Delivery details, Supplier bill & landed cost, Request, Conversation) | done (verified: T8 — 5 sections in the supplier bills tab) |
| G4-D02 | G3-G12 touch keypad | `NumberKeypad` bottom sheet (56 px keys, 00, ±, ⌫, physical keys), policy `ux.numberInput.keypad` touch · always · never; wired into every `NumberInput` | done (verified: M3 — tap → keypad → 7 → OK → value 7) |

## E. PWA · responsive · native mobile (re-checked)
* Shell: bottom navigation, FAB, safe-area paddings, bottom-sheet modals / selects / keypad, one-column cards, clamped headers — verified at 390 × 844 with touch emulation (M1–M4, responsive sweep: no horizontal overflow on 33 route/viewport combos).
* PWA: stamped service worker, full precache, zero-downtime publish, loop-proof updates (RAW-12, `e2e-deploy.mjs` 6/6).
* Still open for the Owner (not defects): native wrappers (Capacitor / Tauri) are configured but not built in this environment; push notifications need the Laravel backend.

## F. Verification summary (final build)
See QA_AUDIT §12 for the full table: `npm run typecheck` clean · Vitest 45/45 · `e2e-ui-v4.mjs` **13/13** · `e2e-ui-v3.mjs` 25/25 · `e2e-smoke.mjs` 32/32 · `responsive.mjs` clean · `e2e-ui-v2.mjs` see §12 · 0 console errors in every suite.
