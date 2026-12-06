# Design System · -HBC- tokens, shells, skins, components, patterns

Revision 2026-11-30. Implemented in `src/index.css`, `src/theme/*`, `src/components/primitives/*` (status: tested unless noted).

## 1. Token model (runtime CSS variables)

| Token | Purpose | Set by |
|---|---|---|
| `--hbc-bg` `--hbc-surface` `--hbc-surface-2` `--hbc-border` `--hbc-text` `--hbc-muted` | Neutral roles | skin × mode |
| `--hbc-primary` `--hbc-on-primary` `--hbc-accent` | Brand roles | skin × mode |
| `--hbc-success` `--hbc-warning` `--hbc-danger` `--hbc-info` | Semantic roles (stock states, payments, alerts) | skin × mode |
| `--hbc-radius` `--hbc-row-h` `--hbc-tap` `--hbc-rail-w` `--hbc-font-scale` `--hbc-shadow` `--hbc-shadow-lg` | Ergonomics | shell |
| `--hbc-anim-intensity` `--hbc-anim-speed` + `data-anim` | Motion policy | sliders |

Tailwind 4 utilities (`bg-surface`, `text-ink`, `border-line`, `rounded-hbc`, `min-h-tap` …) map to these through `@theme inline`; switching never regenerates CSS. Palettes are RGB triplets so opacity modifiers (`bg-primary/15`) work.

## 2. Shells (structure) × Skins (styling)

| Shell | Radius | Row | Tap | Rail | Font | Intended use |
|---|---|---|---|---|---|---|
| -HBC-Core-OS (default) | 10 px | 40 px | 36 px | 232 px | 1.00 | Desktop / Electron feel, multi-tab, docks |
| -HBC-Classic-Desk | 3 px | 30 px | 28 px | 200 px | 0.94 | Keyboard-first wholesale/accounting counter |
| -HBC-Touch-Flow | 14 px | 54 px | 44 px | 248 px | 1.04 | POS / warehouse floor; hover-reveal always visible; bottom nav |
| -HBC-Focus-Zen | 16 px | 46 px | 40 px | 220 px | 1.00 | Executive analytics, minimal chrome, centred max-width |

Skins (each with light and dark palettes): Core-Slate · Auto-Carbon · Bazaar-Gold · Aurora-AI · Emerald-Ledger · Industrial-Steel · Midnight-Pro · Minimal-Paper. Rule: a skin may change colour, shadow and brand assets only — never layout, copy or logic.

## 3. Typography and numerals

Inter Variable (Latin), Noto Nastaliq Urdu (Urdu; line-height 1.9), ui-monospace for codes. Base 13.5 px × shell font scale. Every SKU, phone, date, amount uses `<Num/>` = `<bdi dir="ltr" class="num">` (tabular digits, LTR isolate) in all four language modes. Western digits by default (I18-09 optional Urdu numerals).

## 4. Spacing, elevation, density

4 px grid; cards `card` (surface, border, shadow), panels `panel` (surface-2). Three list densities: Compact (30 px rows, 12 px text), Standard (42 px), Expand Context (standard + inline chip strip). Collapse defaults per block: Always Expanded / Always Collapsed / Remember.

## 5. Motion policy

`motion` LazyMotion + domAnimation; durations scale with the Speed slider (200 ms at 100 %); `MotionConfig reducedMotion="user"` when the policy honours the device. Edge shimmer (`.edge-live`, `.edge-warn`, `.edge-success`) is CSS-only, opacity = Intensity, and appears only for events enabled in the policy: new order/sale, stock-out, price anomaly, AI draft ready, approval waiting, syncing, bulk selection. Never on static decoration.

## 6. Component catalogue (Milestone 1 primitives)

| Component | Purpose | Key props | Status |
|---|---|---|---|
| `DataAwareTable` | TanStack Table v8 + Virtual grid: pinned columns, show/hide, saved views, expandable rows, density, shift-click range, bulk bar, hover ⋮, RBAC column removal, BOM CSV, client/server modes | `tableId, data, columns(meta: sticky/group/sensitive/csv), getRowId, manual, renderExpanded, renderContext, rowActions, bulkActions, isColumnHidden` | tested |
| `SearchableMultiSelect` | Virtualized fuzzy select, async loader, chips, select-all-filtered, bottom sheet | `options \| loadOptions, values, onChange, single, selectedLabels` | tested |
| `DedicatedBulkScanner` + `BulkScannerToggle` | html5-qrcode continuous scan → staging grid | `area, resolve, onAdd, loadOptions` | tested (manual/image); camera needs device test |
| `QuickViewDrawer` | 200 ms slide-over, stacking, RTL side, unsaved guard | `open, onClose, dirty, width, side, index` | tested |
| `ActionGuardModal` | Modal with Esc/outside guard, sizes, bottom sheet | `open, onClose, dirty, size` | tested |
| `ActionButton` | Progress + % fill + live label, lock, ✓, Queued Offline, error keeps data, confirm, disabled reason | `onClick, confirm, disabledReason, hotkey, onResult` | tested |
| `CopyableValue` | Copy with feedback; masked secrets | `value, kind, masked` | tested |
| `ContactActionPopover` | Call · WhatsApp · SMS · Email · Messenger · Copy, audited | `phone, name, context, recordRef` | tested |
| `HoverZone` / `HoverActionTrigger` / `RevealChevron` | WhatsApp-style reveal | — | tested |
| `BlockContextMenu` / `buildBlockMenu` | Standard ⋮ item set | handlers | tested |
| `BlockFrame` + `ViewDensityControl` | Block shell with collapse defaults, density, edge, prefs | `id, title, menu, densityControl, live` | tested |
| `QrBarcodeActionBar` + `QrImage` + `BarcodeImage` | Link, QR, EAN-13/CODE128, copy/share/print | `code, link, barcode, shareText` | tested |
| `DirtyStatusBar` + `useAutoDraft` | Auto-draft states, offline/outbox | `formId, value, isDirty` | tested |
| Atoms: `Badge Pill PKR Segmented Toggle Slider Field Input NumberInput Select Checkbox Tabs Hint EmptyState Bar Spinner Kbd` | | | tested |
| `Popover` `MenuList` `Kebab` `ToastProvider` | Overlay stack (Esc closes top-most), menus, toasts | | tested |

Planned additions (Milestone 3–4): `KpiStatCard`, `Gauge`, `SegmentedBar`, `MiniBars`, `Stepper/Pipeline`, `PrintBar` (full output bar), `ReceiptTemplate`, `LabelTemplate`, `Kanban`, `CommandPalette`, `TabStrip`, `SplitPane`, `ResizeHandle`, `DockPanel`.

## 7. Patterns

- **Status, not prose**: tone badges — success In Stock / paid, warning Low / pending, danger Out / over-limit, info new, accent reserved, primary selected.
- **KPI pills filter the list** they sit above; active pill gets a ring.
- **Bulk bar** appears on selection with count, "Select all N matching", actions, Clear (Esc).
- **Hover reveal**: resting rows are clean; ⋮ and 1–2 quick icons on hover/focus; always visible on Touch-Flow.
- **Unsaved guard** is inline (Discard / Keep editing), never `window.confirm`.
- **Loading**: skeleton rows; **empty**: one line + action; **error**: ActionButton error label keeps data; toasts carry an action link.
- **Row flash** 1.5 s after a write; toast with "View in Ledger".
- **Hidden Sensitive Fields** are removed from DOM, picker and exports, shown as `•••` only in fixed KPI slots.
- **Print**: `.print-area` + `@page 6 mm`; receipts 58/80 mm monospace; `REPRINT #n` watermark.

## 8. Accessibility & RTL

Focus-visible rings in every skin; overlays trap/restore focus; menus keyboard navigable; `aria-pressed/expanded/haspopup/live` set; 44 px targets on Touch-Flow; reduced motion honoured; Urdu mode flips `dir=rtl`, logical CSS properties (`start/end`, `ps/pe`) used throughout, drawers slide from the correct side, numerals stay LTR. Contrast audit per skin is a Milestone-7 task (A11Y-02).

## 9. Terminology (always plain, Owner-editable)

Owner · Manager · Cashier / Salesman · Accountant · Field Salesman · Warehouse / Storekeeper · Delivery Driver · Support Agent · Supplier / Marketplace Vendor · Wholesale Customer / Dealer · Referral Agent / Mechanic · Split Payment · Selling Units · GRN (Goods Receipt Note) · Return & Inspection · Hidden Sensitive Fields · Khata · Bayana (advance token) · Receive & Store → Pick & Collect → Verify, Pack & Label → Dispatch & Ship. Never OW/MG/CA/AC/WH/SP/DRV/SUP/CUS.

## 10. Do / Don't

Do: one primary action per block · numbers right-aligned tabular · copyable identifiers · explain disabled states · keep guides behind `?` and the Help dock.
Don't: instructional paragraphs on operational screens · colour as the only signal · animations on idle UI · hardcode a threshold, label or fee · mask a sensitive field instead of removing it.

## 11. Component additions (Milestones 3–6)

| Component | File | Purpose |
|---|---|---|
| `ResizeHandle`, `SplitPane` | shell/ResizeHandle | ARIA separator with pointer/keyboard/double-click reset; two live panes |
| `TabStrip`, `Rail`, `RightDock`, `BottomTray`, `TopBar`, `MobileNav`, `MobileDrawer` | shell/* | Workspace chrome, all persisted through the layout store |
| `CommandPalette` | shell/CommandPalette | Ctrl+K search over adapter + ledgers + modules + actions + settings |
| `NotificationCenter` | shell/NotificationCenter | Deep links + inline approvals |
| `GateGuard` | shell/GateGuard | Strict Shop Open/Close blocker with the Open action |
| `KpiStatCard`, `Gauge`, `SegmentedBar`, `Stepper`, `PrintBar`, `PinPrompt`, `BlockGrid`, `Page`, `Dl`, `SectionTitle` | components/shared | Dashboards, guided flows, output bar on every document, manager step-up, draggable/dockable block areas |
| `ProductPicker`, `CustomerPicker` | components/shared/pickers | Adapter-bound searchable selects |
| `receiptText/receiptHtml`, `zReportText`, `labelHtml` | shared/receipt, shift/zreport, studios/LabelPrintModal | Printable documents (58/80 mm, A4), bilingual |

Patterns added: every module page is `Page` → pills (KpiStatCard/Pill) → DataAwareTable or BlockGrid → drawers via `useWorkspace().openDrawer(kind, props)`; every mutation is an `ActionButton` calling `erp.commands.*`; errors surface as toasts with the domain message; blocked actions explain why (gate, permission, policy).


## 12. Token engine v2, skins and the live Design System (RAW-07/08 · 2026-11-30)

**Source of truth:** `src/theme/tokens.ts` (`ThemePrefs = { skin, shell, mode, lang, motion, ui }`) → `toCssVars()` → `--hbc-*` variables on `<html>` → Tailwind 4 `@theme inline` utilities. Nothing visual is hardcoded in components.

| Token group | Values | Where it is set | Verified |
|---|---|---|---|
| `skin` (19) | 8 classic + 9 palette-derived (Cloud, Graphite, Ocean, Lagoon, Forest, Orchid, Rose, Fluent Mica, Sunrise Amber) + Owner custom skins | Design System / Power Panel → Shells & skins / palette (`skin …`) | U1, U2, U12, U13, `tokens.test.ts` (every skin × mode passes text 4.5:1, buttons 4.5:1, semantic 3:1) |
| `ui.font`, `ui.fontSize`, `ui.typeScale` | Inter / System / Urdu-first · 12–16 px · 1.125 / 1.2 / 1.25 → `--hbc-type-xs…3xl`, `.h1/.h2/.h3`, `.t-*` | Theme Studio → UI tokens | U3, U19 |
| `ui.density`, `ui.radius`, `ui.borderWidth`, `ui.elevation` | compact / cozy / comfortable · sharp / soft / round / pill · 1 / 1.5 / 2 px · flat / soft / elevated | Theme Studio | U3 |
| `ui.scrollbar` | thin (6 px → 10 px on hover, low contrast) / overlay / classic | Theme Studio | U4 |
| `ui.focusRing` | subtle 2 px / strong 3 px — one focus system: controls get an outline on `:focus-visible`, inputs get border + soft ring (no double outline) | Theme Studio | U6 |
| `ui.buttonShape`, `ui.cardStyle`, `ui.tableGrid`, `ui.iconSize`, `ui.labelStyle`, `ui.acrylic`, `ui.sounds` | rounded / square / pill · outlined / elevated / flat · lines / zebra / excel / minimal · 14 / 16 / 18 · above / floating · on / off · off / subtle | Theme Studio | U3, U33 |
| `motion` | intensity, speed, 7 per-event toggles, reduced-motion | Theme Studio → Motion | U5 (edge is a single-hue glow — the gradient “rainbow” border is gone) |
| `theme.locks`, `theme.defaults`, `theme.customSkins` (policies) | Owner locks any token for staff; saves current theme as the device default; custom skins built from two 5-step ramps with WCAG enforcement | Theme Studio (Owner) | U12, U15 |

**Live playground:** module `#/design` (permission `power.view`) — Theme studio, token explorer (reads the computed `--hbc-*` values), skins & contrast matrix, typography, spacing/radius/elevation, buttons, inputs, badges/KPIs, cards/tables, overlays (window chrome, confirm dialogs, context menus), feedback states, motion & sound.

**Palette decisions (recorded for the Owner):** pure yellow (#FDD835) and the lightest cyan/blue ramps cannot carry white text at 4.5:1, so they are used as accents and the next darker step becomes the primary (e.g. Cloud/Ocean primary #0277BD instead of #0288D1; Auto Carbon light primary #C2410C; Emerald light primary #047857). Every change is visible in the contrast matrix.

**New primitives (all in `src/components/primitives`):** `Tooltip` + `InfoHint`, `ConfirmProvider/useConfirm` (type-to-confirm, acknowledgements, consequences), `ContextMenu` host (`openContextMenu`), `WindowChrome` (drag / 8-edge resize / maximize / fullscreen / minimize tray / open-as-tab / pop-out) used by `ActionGuardModal` and `QuickViewDrawer`, `PopSelect` (the `Select` atom now renders it; `native` opt-in), `MasterSelect`, `SearchableMultiSelect` v2 (inline add, prefix-ranked type-ahead, portal-safe outside click), `DataAwareTable` v2 (see MODULE_ARCHITECTURE §8), shared `Section`, `KeyValue`, `AsyncState`, `SkuRef` (code · title + hovercard), `ValidationSummary`, `Tour`.


## 13. Opacity, layering, status colours, inputs & notifications (RAW-10 · 2026-11-30)

**Opaque by default.** `ui.acrylic` is now off; every floating surface (`.flyout`, popovers, select lists, context menus, tooltips, tray, sticky table headers) paints `rgb(var(--hbc-surface))`. Acrylic is opt-in (92 % + blur).

**Z-index ladder** (fixed, documented, tested by V1): rail flyout 40 · drawers 50 + index · modals 70 · popovers 80 · select lists 90 · minimized tray 95 · toasts 100 · confirm dialogs 110 · context menu 115 · tooltips 120 · lightbox 125 · tours 130.

**Semantic status colours.** `ux.statusColors` (critical, warning, success, info, new, changed, notice, important) → `--hbc-status-*`; utilities `.st-*`, `.st-bg`, `.st-text`, `.st-border`, `.st-solid`, row marks `.row-mark-*`; components `StatusBadge`, `RecencyMark` (`ux.newRecordMinutes`, `ux.changedMinutes`). Toasts, notification centre, badges and dialogs all use the same map.

**Number inputs.** Spinners hidden until hover/focus (`data-spin`), stepper buttons (`.num-stepper`) on touch by default, long-press repeat, ↑↓ with a Shift multiplier — policy `ux.numberInput`.

**Notifications.** Policy `notifications` (position, durations, pause-on-hover, progress bar, max visible, style card / solid / minimal, sounds + volume, de-dup, width, dialog tone). Power Panel → Interaction & feedback has live test buttons.

**Guidance.** `i18n/help.ts` (field help + screen guides), `Field helpKey`, `HelpButton` / `GuideModal`, `ShortcutsOverlay` (Ctrl+/ · Shift+?), `shell/shortcuts.ts` registry.

**Images.** `lib/productImage.ts` placeholder SVG (brand initials + category hue), `resizeImageFile`, `ZoomableImage` → `ImageLightbox` (wheel / pinch / buttons zoom, drag pan, ← →, Esc).

## 14. Typography v2 and content-driven sizing (RAW-13 · 2026-11-30)
**Why.** RAW-07…10 added ~200 labels at 9–11 px (`text-[9px]`, `text-[10px]`, `text-[11px]`) on top of the original 13.5 px / Inter base; the earlier build never went below 11 px. The Owner asked for the earlier, more readable typography back — and for every surface to size itself to its data instead of cutting it.

| Token | Default | Rule |
|---|---|---|
| `ui.fontSize` | 13.5 px | body size (× shell scale: Classic Desk 0.94 · Touch Flow 1.04) |
| `ui.minText` **new** | 11.5 px | floor — `--hbc-type-2xs` / `xs` / `sm` / `md` / `base` are `max(floor + step, body × ratio)`; nothing renders smaller (keyboard hints `kbd` sit at 0.92 × 2xs) |
| `ui.textWeight` **new** | regular (400) | `medium` = 450 for low-contrast counters |
| `ui.typeScale` | 1.2 | headings `xl / 2xl / 3xl` |

Tailwind utilities resolve to the tokens (`src/index.css @theme`): `text-2xs → --hbc-type-2xs`, `text-xs → xs`, `text-sm → base (≈14)`, `text-base → lg (≈15.5)`, `text-lg → h3 (≈17.5)`, `text-xl → xl`, `text-2xl → 2xl`. Arbitrary pixel sizes are banned in `src/` (codemod replaced 208 of them); `.label`, `.table-head`, `.chip`, `.kbd`, `.btn-sm` read the tokens too. Theme Studio → UI tokens exposes **Smallest text** and **Text weight**, lockable per Owner.

**Content-driven sizing rules (primitive level, app-wide):**
* `DataAwareTable` — first paint with no stored sizes: every column is fitted to its data + header (canvas measure, cap 400 px), capped columns get spare width back first, the rest is spread so the grid fills its box; dragged / saved sizes always win; "Reset view" returns to auto-fit. Cells carry a `title` tooltip when truncated; cards wrap values (`[data-card-cols] dd`), phones show **one card per row** by default (user's "Cards per row" wins).
* `ActionGuardModal` — presets sm 460 · md 640 · lg 880 · xl 1200, all capped at 96 vw; `size="auto"` = `fit-content` between 640 px and 96 vw; windowed modals open at **content height** (resize once → fixed); titles and subtitles wrap (2 lines) instead of truncating; body scrolls both ways.
* `QuickViewDrawer` — presets sm 440 · md 600 · lg 800 · xl 1080; the drawer **grows to its body's scroll width** (ResizeObserver + MutationObserver) unless the user resized it (double-click the handle to return to automatic); title/subtitle wrap.
* `PopSelect` lists are `max-content` (min = trigger width, max 520 px / viewport edge). `Dl` values wrap; KPI labels clamp to 2 lines; page subtitles clamp to 2 lines on phones.
* `Section` rhythm now also structures the Order, PO, Supplier, Shift, Approval, Thread, Item 360°, Customer 360° and Demand drawers (label+list blocks → collapsible sections).
* `NumberInput` — touch keypad (`ux.numberInput.keypad`: touch · always · never): tap opens a bottom sheet with 56 px keys; physical keyboards and programmatic input keep working.

## 15. Design system v3 · Theme Studio v3 · audio (RAW-15 · 2026-12-01)
**Tokens added (all in `UiTokens`, Owner-lockable, live):** `borderTone` (subtle / normal / strong → `--hbc-line`, which also feeds every Tailwind `border-line`), `shadowStrength` 0–100 (scales `--hbc-shadow` / `--hbc-shadow-lg`; 0 = no shadows), `focusColor` + `focusStyle` (`--hbc-focus-color`, halo or outline; `:focus-visible`, `.input:focus`, steppers), `hoverStrength` (`--hbc-hover-bg` used by ghost / outline buttons, steppers and data-grid rows), `selectedTone` (`--hbc-selected` → Tailwind `selected` colour: tabs, pills, selected rows, active row outline), `disabledOpacity`, `buttonWeight` (flat / soft / raised → `--hbc-btn-shadow`, flat outline), `inputStyle` (outlined / filled / underlined), `surfaceTint` (how far `surface-2` sits from the surface), `bgGradient` (`.app-bg` radial tint), `spaceScale` (`--hbc-page-pad`, `--hbc-gap` used by `Page` and `BlockGrid`), `tableHead` (muted / bold / filled), `stickyHeaders` (`.block-head` + `.table-head` sticky), `mobileBreakpoint` (publishes to `useIsMobile`).
**Removed hardcoding:** `.btn-primary` no longer carries the card shadow (weight token), every border reads `--hbc-line`, hover tints and selection colours come from tokens, page padding and grid gaps from `spaceScale`, table header height from density.
**Light palettes:** 11 light palettes corrected so muted text ≥ 4.5:1 on background and surface-2, borders ≥ 1.2 against the background, primary ≥ 4.5 on the background and accents ≥ 3:1 as UI colour. Enforced by `src/__tests__/contrast.test.ts` for all 17 skins × 2 modes.
**Theme Studio v3 (`src/theme/ThemeStudio.tsx`, previews in `StudioPreviews.tsx`):** one section at a time — Appearance · Colours · Typography · Shape & borders · Surfaces & shadows · Controls & states · Density & layout · Tables · Motion · Audio & sounds · Defaults & locks — controls on the left, a live preview of exactly what the section changes on the right (sticky on desktop, stacked on phones). Every v2 capability is preserved (4 shells, 17 skins + custom skin builder with contrast report, mode, language, locks, Owner default, export / import, reset). Power Panel → Shells & skins shows Appearance + Colours; Power Panel → Animations shows Motion; Power Panel → Audio & sounds shows Audio; Design System → Theme studio shows everything.
**Audio (`src/lib/sound.ts`, `src/theme/AudioStudio.tsx`, policy `audio`):** master switch + volume, three synthesised libraries (classic, soft, retro), ten events with enable / volume / sound, uploaded custom sounds (≤ 300 KB, ≤ 12, stored with the policies), background music (calm pad or custom file, own volume, starts on the first gesture), per-device mute. Call sites: toasts (per severity), scanner (scan / unknown), POS sale, keypad keys, destructive confirms. The device token `ui.sounds` still gates the pure UI feedback tones.
**Tables:** data-aware defaults — number columns align end with tabular figures, booleans centre (unless the column overrides); Shift+click multi-sort (3 keys) with priority badges; header height follows density; row hover / selection follow the tokens.
**Sections & blocks:** `Section` is collapsible by default when it has a stable key (policy `ux.sectionsCollapsible`), remembers its state, and drawers show a collapse-all / expand-all toggle when they hold 2+ sections; `BlockFrame` headers are sticky inside their scroller; `BlockGrid` blocks have a Width (1 / 2 / 3 columns) choice in the ⋮ menu persisted with the layout.
**Overflow rules:** flex children that must not shrink carry `shrink-0` (tab strips), grid columns that hold scrollers are `minmax(0,1fr)` + `min-w-0` (POS, Messenger), plain tables in cards scroll horizontally instead of being clipped, long lists fill the remaining height instead of nesting a 55 vh scroller (Finance book).

## 16. Motion timings, status parts, number inputs v3, audio v3 (RAW-16 · 2026-12-01)

- **Motion**: `MotionPolicy { intensity, speed, respectReducedMotion, events, timings }` · `TimingKey = drawer | modal | menu | panel | collapse | offcanvas | scale | toast` (defaults 220 / 200 / 140 / 180 / 180 / 240 / 160 / 160 ms). `effectiveTimings()` applies the speed multiplier; `toCssVars` emits `--hbc-anim-intensity` (0–1, `data-anim=off` at 0), `--hbc-anim-speed`, `--hbc-dur-<key>`. Components read `useMotionPolicy().durations.<key>` (seconds, 0.001 under reduced motion); CSS reads `var(--hbc-dur-menu)` etc. Glow: `.edge-live::before` ring/halo alpha and radius scale with the intensity (`calc(4px + 16px × I)`). Reduced motion: the media block sets every `--hbc-dur-*` to 1 ms `!important` so inline vars cannot win. **Rule**: never call `useMotionPolicy()` inside conditional JSX — hoist it (the mobile drawer crashed on open until fixed).
- **Status colours**: base `ux.statusColors[k]` plus `ux.statusStyles[k] = { fg, bg, border, icon, bgAlpha, borderAlpha }` → `--hbc-status-<k>`, `-fg`, `-bg`, `-border`, `-icon`, `-bg-a`, `-border-a`. Consumers: `.st-text`, `.st-bg` (tint + inset border + icon colour + hover/active when interactive), `.st-solid`, `.row-mark-*`. Power Panel → Interaction → Status colours shows a live strip, hex / `rgb()` entry, contrast badge against the composited surface, and reset-to-skin.
- **Number inputs v3**: policy matrix `ux.numberInput` (spinners desktop/touch, steppers desktop/touch, keypad desktop/touch, longPressRepeat, shiftMultiplier, wheelChanges, thousands, allowNegative, precision per kind). `NumberInput` props: `kind` (`qty | price | amount | percent | plain`), `precision`, `allowNegative`, `forceDevice`, `unit`, `stepper`. Behaviour: formatted overlay (`.num-fmt`, en-PK grouping) when not focused; clamp + round on blur / Enter; wheel does not change the value unless the policy allows; stepper buttons never steal focus; keypad on touch with decimals when precision > 0.
- **Audio v3**: `lib/sound.ts` — master GainNode → DynamicsCompressor (peak ≈ −3 dBFS at 100 %), `eventGain = mute → sfxEnabled → event switch → master × event volume`; 20-sound catalogue with tags, custom uploads (≤300 KB, ≤12), per-event library/catalogue/custom assignment, Effects / Notifications / Music categories, global policy mute + per-device mute, generated background tracks with transport, loop/shuffle and independent volume. Studio layout: category cards use `repeat(auto-fit, minmax(240px, 1fr))` so the 430 px studio pane gets one column (the 3-column grid overlapped there).
- **AI assist in the design system**: `AiAssistButton`/`AiAssistModal` (`components/shared/AiAssist.tsx`) — a standard outline button with the sparkle icon; the modal uses `ActionGuardModal size="lg"`, a two-column task / result layout that stacks on phones, and a wrapping footer.

## 17. Close contract for every overlay (RAW-17 · 2026-12-02)

Every overlay — modal, windowed modal, drawer, bottom sheet, confirm, popover, menu, select, palette, lightbox, notification centre — closes with **Escape** (top-most overlay only, `useEscape` + overlay stack), with its **X** button (`WindowControls`, `aria-label="Close (Esc)"`) and with a **click or tap on the empty area** (`data-testid="modal-backdrop" | "drawer-backdrop" | "sheet-backdrop"`, or outside the popover). Rules: outside-click detection runs in the **capture phase** and ignores only the overlay itself and its trigger (`useOutsideClick(ref, fn, enabled, [triggerRef])`), so content can never swallow it; windowed modals keep drag / maximise / minimise but their backdrop closes like any other; a dirty form shows the Discard / Keep guard instead of closing; closing transitions use `durations.exit.<key>` (≤ 0.45 s) so Esc / X / backdrop always feel instant whatever the speed slider says; effective timings are capped at 2000 ms and never NaN. Verified by `scripts/qa/e2e-close.mjs` on desktop, phone and the static demo.

**Dismiss layer (RAW-18).** Outside-click closing is centralised in `src/lib/dismiss.ts`: `registerDismiss({ inside, close, alive?, transient? })` for imperative overlays and `useDismiss(refs, close, enabled, { guardMs?, transient? })` for components (`useOutsideClick` is a thin wrapper). Do not add per-component `mousedown` listeners for outside clicks any more — register with the layer so the behaviour, pruning, blur handling and the `data-dismiss` counter stay consistent.

**Drawers and modals in the dismiss layer (RAW-19).** `QuickViewDrawer` and `ActionGuardModal` register with `registerDismiss` while open (not while minimised): an outside `pointerdown` closes the top-most one (`useOverlayStack().isTop()`), `isFloatingTarget()` keeps menus, selects, tooltips, toasts, the keypad, the tour and the idle lock from counting as "outside", and `holds` reports a visible discard guard so the watchdog does not log it. On the phone shell a drawer is `calc(100vw - 32px)` wide (the strip closes on tap) and its header swipes it shut toward its edge (`data-swipe-close`). Incidents where an outside click did not close an overlay are kept in `window.__hbcCloseIncidents` / `localStorage['hbc.closeIncidents']`.

## 18. Tables v3, Intelligent Selection Discipline & Brand Icons (RAW-20 · 2026-12-02)

- **Configurable Sticky Elements**: `DataAwareTable` supports `stickyHeader?: boolean` (defaults to true), `stickyColumns?: number | boolean`, `stickyFooter?: boolean`, and `stickyRows?: 'header' | 'footer' | 'both' | 'none'`. Pinning uses dynamic `pinStyle(col, header, sticky)`: pinned header cells have `position: sticky; top: 0; zIndex: 35;`, body pinned cells have `position: sticky; zIndex: 10;`, and totals row has `position: sticky; bottom: 0; zIndex: 20;`. Configurable in Table Menu: "Freeze header row", "Freeze first column", "Freeze 2 columns", "Unfreeze all columns", and "Sticky totals row".
- **Selection & Range Selection**: Checkbox column supports whole-cell clicking (`td[data-col="__select"]`), keyboard Space selection, Shift+click range selection, and Ctrl/Cmd+click toggling. Select-all checkbox in header cleanly reflects `getIsAllPageRowsSelected()` / `getIsAllRowsSelected()` with indeterminate state for partial selection. `clearSelection` synchronously resets both table selection and controlled parent state (`onSelectionChange([], [])`).
- **Row Expansion**: "Expand all rows" and "Collapse all rows" actions in Table Menu, smooth accordion expander, and keyboard `ArrowRight` / `ArrowLeft` expansion.
- **Selection Discipline Across Dropdowns**: Single-select is strictly enforced on transactional entities where business logic requires a single relation (Customer on Invoice, Supplier on Purchase Order, Payment method, Tax treatment, City/Province, Branch, User Role). Multi-select is disciplined and restricted to genuine multi-value collections (Vehicle fitments, product tags, customer segments, branch scopes for agents).
- **Authentic Colorful Real Icons (`BrandIcons.tsx`)**: Official brand icons replace monochrome placeholders across communication and sharing touchpoints: `WhatsAppIcon` (#25D366), `FacebookIcon` (#1877F2), `PhoneCallIcon` (#10B981), `SmsIcon` (#0EA5E9), `EmailIcon` (#EA4335), `SocialShareIcon` (#8B5CF6), `PdfIcon` (#DC2626), `PrinterIcon` (#6366F1).
- **Buttery Smooth Dragging & Resizing**: CSS `transition` is strictly disabled (`duration: 0`, `transition: none !important`) while dragging window headers (`WindowChrome`) or resizing drawers (`QuickViewDrawer`), eliminating pointer lag and stutter. Touch button hit areas (`index.css`) are scoped to avoid overlap collisions in tight toolbars.

## 19. Executive Login UI, Reports Analytics Grids & Hover Zoom Icons (RAW-21 · 2026-12-03)

- **Executive Login Terminal (`LoginScreen.tsx`)**: Replaced generic card with high-end automotive luxury branded terminal. Features department-grouped staff profiles (Management, Counter & Sales, Warehouse & Logistics, Partners), department filter pills, role-colored avatars, active status indicator, and full physical keyboard navigation (numbers 0-9 & Numpad type PIN, Backspace deletes, Enter submits, Arrow keys navigate staff).
- **Interactive Reports Data Tables (`Reports.tsx`)**: Converted static report tables into `DataAwareTable` grids supporting column visibility pickers, multi-sorting, filtering, summary aggregate footers, Excel layout, and CSV/PDF export across Sales, Profitability, Top Items, and Khata Aging views.
- **Prominent Brand Icons with Hover Zoom (`BrandIcons.tsx`)**: Enlarged brand SVGs to 20px, added authentic colored pill badges, and integrated `hover:scale-115 active:scale-95 transition-all duration-200` hover zoom animations across `PrintBar`, `QrBarcodeActionBar`, `Customer360Drawer`, `Customers`, and `Demand`.
- **GPU-Accelerated Window Gestures**: Window dragging (`WindowChrome.tsx`) directly modifies `transform: translate3d(dx, dy, 0)` during pointer movement, eliminating React re-rendering stutter and providing buttery smooth 120fps motion. Drawer resizing (`QuickViewDrawer.tsx`) updates DOM width directly during drag and commits on release.
- **Admin Panel Layout Robustness**: Fixed motion timings grid in `ThemeStudio.tsx` with dedicated grid columns (`grid-cols-1 md:grid-cols-2`) and non-wrapping headers to prevent vertical text breaking.

## 20. Dedicated Mobile Scanner, Data-Aware Payments & Multi-Unit Math (RAW-22 · 2026-12-03)

- **Dedicated Standalone Mobile Scanner (`StandaloneMobileScannerModal.tsx`)**: Full-screen camera viewfinder with targeting reticle and animated laser scan line, torch/flashlight toggle, camera switcher, haptic vibration (`navigator.vibrate`), audio beep, and live staged queue with quantity steppers.
- **Intelligent Data-Aware Payment Fields (`PaymentModal.tsx`)**: Conditional dynamic field groups render based on the active payment method:
  - Bank/Raast: Target bank selector (Meezan, HBL, Alfalah, etc.), Account #/IBAN, Transaction ID, dynamic Raast QR.
  - Mobile Wallet: Provider select, customer mobile # (03xx), TID.
  - Card: POS terminal select, card last 4 digits (`card-last4`), auth code.
  - Cheque: Cheque due date picker (`cheque-date`), bank name, cheque #.
  - Cash: Quick denomination notes chips (Rs 100, 500, 1000, 5000), tendered amount, exact change return calculation.
- **Multi-Unit Selection with Conversion Math**: Cart line items support unit selection across Pieces (`pc`), Box (`box`), and Carton (`carton`), with auto-calculated unit price discounts and base piece inventory deductions.
- **Sleek Off-Canvas Edge Indicator (`MobileShell.tsx`)**: Replaced the intrusive 48px floating circle FAB with an off-canvas edge indicator (`end-0 top-1/2 -translate-y-1/2 w-3.5 h-12 rounded-l-full`) flush against the screen's right edge, eliminating screen space obstruction.
