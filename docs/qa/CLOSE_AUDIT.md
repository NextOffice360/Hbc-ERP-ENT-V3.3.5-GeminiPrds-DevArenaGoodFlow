# Close-affordance audit (RAW-17 · 2026-12-02)

**Report**: "esc to close, close X button and click anywhere on the empty area were removed from modals, drawers, windows."

**Method**: every overlay type was opened three times and closed with Escape, with its X button and with a click/tap on the empty backdrop, measuring the time until the overlay left the DOM. Run on the desktop preview (1366 px), on a Pixel 5 touch profile and on the single-file static demo opened from disk, in the default motion settings and in the slowest configurable ones. The matrix is now a permanent suite: `node scripts/qa/e2e-close.mjs` (`PHONE=1`, `BASE=file:///…/demo/index.html`), results in `docs/qa/close-{desktop,phone,demo}.json`.

## What the audit found

| Overlay | Esc | X | Empty area | Finding |
|---|---|---|---|---|
| Drawers (Item 360°, Customer 360°, sale, PO, forms) | ✓ | ✓ | ✓ | working in all three builds |
| Dirty form (unsaved changes) | guard | guard | guard | by design: shows **Discard / Keep** instead of losing work; Discard closes |
| Modals (payment, return, stock, label print, AI assistant, confirm) | ✓ | ✓ | ✓ | working |
| **Windowed modals** (KPI quick view, "How it works", shortcuts, POS price check, POS alternatives, playground) | ✓ | ✓ | **✗ → fixed** | the dimmed backdrop ignored clicks when a modal was in window mode (`!windowedOn` guard). A dimmed area that neither closes nor lets you work behind it is a dead zone; it now closes like every other overlay (Esc, X, drag, maximise, minimise unchanged) |
| **Popovers / menus / notification centre / selects / context menu** | ✓ | – | **✓ but defeatable → hardened** | outside-click detection listened in the bubble phase, so any content that stops `mousedown` propagation (rows, drag handles, nested widgets) could swallow it and leave the menu open. Detection now runs in the capture phase and ignores only the overlay and its trigger |
| Command palette, lightbox, mobile navigation drawer, phone bottom sheets | ✓ | ✓ | ✓ | working |
| **Phone POS cart sheet** | **✗ → added** | – | ✓ | had backdrop-tap only; Escape added (tablets with keyboards) |
| **Slow-motion settings** (speed 20 %, 2000 ms timings) | ✓ | ✓ | ✓ | closing could take up to 2.3 s and *feel* broken. Closing transitions are now capped at 0.45 s regardless of the speed slider (entering can still be slow for review); effective timings are also capped at the 2000 ms maximum and invalid input falls back to the default instead of NaN |
| **Theme Studio → Motion preview overlays** | – | – | – | the mock drawer / modal / menu in the live preview could not be dismissed at all, which looks like a broken modal. They now close on click or Enter/Esc while focused and come back with "Replay transitions" |

Nothing was removed in RAW-16: the Escape handler (`useEscape`, top-most overlay only), the `WindowControls` close button and the backdrop `mousedown` handlers were present in every build. The user-visible regressions were the windowed-modal dead zone, the swallowable outside click and the slow-motion close latency; all three are fixed and covered by the suite.

## Evidence on the shipped build (2026-12-02)

| Suite | Result |
|---|---|
| `e2e-close.mjs` desktop · phone · demo | 17 / 17 · 14 / 14 · 17 / 17 |
| Regression: smoke · v2 · v3 · v4 · v5 · v6 | 32 · 48 · 25 · 13 · 13 · 34, all green |
| Vitest | 70 / 70 (the audio device-mute case needed a storage shim in node; the engine was correct — browser check A2 already passed) |

Close latencies measured: drawers 4–53 ms (route-hosted, instant unmount) or ≈300 ms (prop-driven exit), modals 3–320 ms, confirm ≈190 ms, menus/selects 3–11 ms, phone sheets ≈2–300 ms.

---

## Follow-up (RAW-18 · 2026-12-02): "after some time, panels / blocks stop closing on an empty-area click"

**Reproduction attempts (current build, Chromium desktop 1366 px, Pixel 5 touch, static demo):** 36-cycle rotation over block ⋮ menus, the notification centre, the user menu, the windowed KPI quick view, the products context menu, the AI modal and row menus (≈150 timed closes); a second rotation over master-select panels, table-option and column menus; a 150 s idle pause with agent ticks and live queries running; minimize → restore of a windowed modal; an idle-lock engage → unlock cycle; a pop-out window open (BroadcastChannel traffic); a block drag; block / section collapse through 70 s of live updates, navigation and reload. Every outside click still closed (3–320 ms) and every collapse persisted. The degradation could not be reproduced.

**What was changed anyway (defence in depth, so the behaviour cannot drift per component):**
- One shared dismiss layer (`src/lib/dismiss.ts`): a single capture-phase `pointerdown` listener (plus `touchstart` for old browsers) dispatches to every open popover, menu, select, context menu, pinned hint and the hover rail flyout. Registrations are pruned the moment their panel leaves the DOM and swept every 5 s, transient menus also close on tab-hide / window-blur, and `document.documentElement.dataset.dismiss` mirrors the live registration count. Five separate per-component listener implementations (`useOutsideClick`, `ContextMenu`, `PopSelect`, `SearchableMultiSelect`, `InfoHint`) now route through it; the hover rail flyout — previously closable only by moving the mouse away — joined it.
- The custom select no longer closes itself when its own list scrolls into view right after opening (a layout-dependent flake seen once in v6 P1).
- `scripts/qa/e2e-close.mjs` gained a leak check (registry must read 0 once everything is closed) and `scripts/qa/soak-close.mjs` cycles seven overlay kinds for minutes with drawers, navigation, live agent ticks and an idle pause, then asserts every outside click still closes and the registry is empty (`docs/qa/soak-close.json`).

**If it happens again, two things help pin it down:** the screen and the exact element clicked (a "empty" spot that is really a row or button opens that record instead — that is click-through, not a failed close), and a hard reload first — an open tab keeps running the previous build until it reloads, so a fix published while the tab was open is not in it yet.

Evidence on the final build: close suite desktop 18 / 18 · phone 15 / 15 · static demo 18 / 18 · soak clean with registry 0 · regression smoke 32, v2 48, v3 25, v4 13, v5 13, v6 34 · Vitest 70 / 70.

---

## Follow-up 2 (RAW-19 · 2026-12-02): "after visiting Customers, Demand, Order Hub, Sales, Warehouse, Purchasing, Suppliers the empty-space click stops closing panels / drawers"

**Reproduction attempts on the current build (Chromium):** each listed module visited by URL and by the rail, in the order given; after every visit a drawer (Item 360°), a popover (notification centre) and a modal (AI assistant) were closed by an empty-space click; row drawers on every listed page (Customer 360°, demand note, order card and table, sale, PO, supplier) closed by their backdrop on first visit and on revisit; a URL deep-link drawer (`#/orders?id=…`) closed and did not come back across tab switches; a drawer kept open across a rail switch closed on the next page; stacked drawers closed top-first; widths 1000 px and 820 px (desktop shell) still showed a backdrop strip that closed the drawer. All closes 5–40 ms. Not reproduced.

**What changed anyway, so that the symptom class cannot happen:**
- **Empty-area closing of drawers and modals no longer depends on the backdrop element receiving the click.** Both register with the shared dismiss layer: a `pointerdown` anywhere outside the top-most open drawer / modal panel closes it (top-most only, so stacked drawers and modals above drawers behave; floating UI such as menus, selects, tooltips, toasts, the keypad, the tour and the idle lock are recognised and never close the overlay beneath them; a dirty form still shows its Discard guard). Proven by a new check that injects a transparent layer over the backdrop and shows the drawer still closes (C18).
- **Phone layout:** drawers used to take the full width, leaving no empty space at all. They now leave a 32 px dimmed strip (tap closes) and close on a horizontal swipe toward their edge (C19).
- **Incident log for support:** if an outside click ever fails to close an overlay that is not intentionally holding (guard), the dismiss layer records it — `window.__hbcCloseIncidents` and `localStorage['hbc.closeIncidents']` keep the last ten with the clicked element path and the screen — and warns in the console. Nothing is shown to staff.

**Evidence on the shipped build:** close suite desktop 20 / 20 · phone 17 / 17 · static demo 20 / 20 · soak 49 / 49 with an empty registry · smoke 32, v2 48, v3 25, v4 13, v5 13, v6 34 · Vitest 70 / 70.

**If it recurs:** hard-reload once (an open tab keeps the previous build until reloaded), then send the browser name, the window width, and the output of `window.__hbcCloseIncidents` from the console — it names the exact element that swallowed the click.
