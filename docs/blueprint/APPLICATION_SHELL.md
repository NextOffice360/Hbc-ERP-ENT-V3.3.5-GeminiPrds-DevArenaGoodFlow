# Application Shell · -HBC-Core-OS workspace behaviour

Revision 2026-11-30. Status: token engine and primitives tested; shell itself **planned** for Milestone 3 (v1 reference exists on port 4173 with a fixed layout).
This document defines behaviour as testable acceptance criteria, because a shell that only looks movable is not movable.

## 1. Anatomy

```
┌ Top command bar (48px) ───────────────────────────────────────────────────────────────────────────┐
│ ☰ brand · Branch ▾ · ● Shop Open · [Ctrl+K command bar] · + Quick-Create · PKR ▾ · ☁ Synced · 文 · ◐ · ⋮⋮⋮ · 🔔 · User ▾ │
├ Left rail ──┬ Tabs bar (Chrome-style: pinned, scrollable, + new, split toggle) ─────────────┬ Right dock ─┤
│ 3 states    │ ┌ Workspace pane A ──────────────┐┊┌ Workspace pane B (split) ──────────────┐ │ AI · Chat  │
│ expanded    │ │ module / record view            │┊│ second tab                              │ │ Audit      │
│ icons       │ │ blocks (BlockFrame) movable     │┊│                                        │ │ Approvals  │
│ hidden      │ └────────────────────────────────┘┊└────────────────────────────────────────┘ │ Help       │
├─────────────┴ Bottom tray (28px): Sync live · 2 queued · last audit · FBR · device · shortcuts ──┴────────────┤
└ Mobile (<768 / Touch-Flow): top bar condensed · content · bottom nav (5 items) · hamburger drawer · sheets ──┘
```

## 2. Functional acceptance (what "works" means) — all `tested` (2026-11-30, `docs/qa/smoke-m3-m6.json`)

| # | Behaviour | Acceptance test (Playwright, Milestone 3) |
|---|---|---|
| A1 | **Resize handle resizes.** Dragging the handle between workspace and right dock (and between split panes, and the rail edge) changes the pane width live; min/max respected | Drag handle 120 px → dock `getBoundingClientRect().width` increases by ≈120; reload → same width |
| A2 | **Drag moves.** Blocks on a dashboard/workspace can be dragged (handle on header) to a new position; ⋮ Move Up/Down does the same | Drag block 3 above block 1 → DOM order changes → persisted order array updated |
| A3 | **Layout persists** per user + device + shell: rail state, dock open/width/panel, split, pane sizes, block order/hidden/collapsed | Change all, reload, assert equality with stored `WorkspaceLayout` |
| A4 | **Tabs open and switch views.** Opening a record from palette/table/bell opens a tab (or focuses the existing one); clicking a tab renders that view; close/pin/reorder; middle-click closes; Ctrl-click nav opens new tab | Open 3 tabs, switch, close middle, reload → tabs restored with active one |
| A5 | **Split view renders two live views** with independent scroll; drag divider resizes; exit split | Split, scroll pane B, pane A unchanged; divider drag changes ratio and persists |
| A6 | **Pop-out** opens the tab in a new window; state (route, params) shared through `BroadcastChannel`; closing returns focus | `window.open` child shows the same record; action in child reflected in parent query cache |
| A7 | **Notifications lead to action.** Every bell item deep-links (route + params + drawer); approvals have inline Approve/Reject that mutate real data | Click notification → correct tab + drawer open; approve → status changes in Approvals screen |
| A8 | **Search searches real data.** Palette and `/` search query the adapter (products, customers, orders, settings, actions) with debounce and keyboard navigation | Type SKU → product result → Enter opens Item 360°; type "open shift" → action |
| A9 | **Mobile nav opens screens.** Each bottom-nav item navigates; hamburger drawer lists all modules by role; drawers become sheets | 390×844 run: tap each item → route changes, content renders |
| A10 | **Dock/undock.** ⋮ Dock moves a block into the right dock (rendered there, removed from flow); Undock returns it | Dock → block present in dock panel; reload → still docked |
| A11 | **Gate pill is live.** Opening/closing a shift updates the pill and disabled states in every open tab without reload | Open shift in tab 1 → POS tab Charge enabled |
| A12 | **Offline pill is truthful.** `navigator.onLine` + simulate-offline; queued count equals outbox rows | Toggle → outbox write → count increments; reconnect → flush → 0 |
| A13 | **Keyboard**: `Ctrl+K`, `/`, `Esc` closes top-most overlay only, `F6` hold (POS), `Alt+1..9` tabs, `Ctrl+\` split | Each shortcut asserted |
| A14 | **Role switch** re-evaluates permissions and Hidden Sensitive Fields in open tabs | Switch to Cashier → cost column disappears from the inventory tab |
| A15 | **Shell variants**: Classic-Desk density, Touch-Flow bottom nav + always-visible actions + no tabs bar, Focus-Zen centred and tray hidden | Snapshot per shell |

## 3. Workspace layout model (persisted via `prefs['layout:<shell>']`)

```ts
interface WorkspaceLayout {
  version: 1
  rail: 'expanded' | 'icons' | 'hidden'
  dock: { open: boolean; width: number; panel: 'ai' | 'chat' | 'audit' | 'approvals' | 'help'; docked: string[] /* block ids */ }
  tray: boolean
  tabs: { id: string; route: string; params?: Record<string, string>; pinned?: boolean }[]
  activeTabId: string
  split: { tabId: string; ratio: number } | null
  blocks: Record<string /* area */, { order: string[]; hidden: string[] }>
  panes: Record<string, number>  // named resizable pane sizes in px
}
```
Owner defaults per role live in `policy['layout.defaults.<role>']`; user changes are allowed within `policy['layout.locks']`.

## 4. Implementation approach (Milestone 3)

- Panes: CSS grid with `grid-template-columns` tracks driven by state; `ResizeHandle` uses pointer events (`setPointerCapture`), 60 fps via `requestAnimationFrame`, writes size on pointer-up (debounced persist).
- Drag-to-move blocks: native HTML5 drag with keyboard fallback (⋮ Move Up/Down); drop indicator; `motion` layout animation.
- Tabs: router-less tab model (route id + params) with URL hash reflecting the active tab (`#/inventory?sku=FL00000`) for deep links and pop-outs; lazy-loaded module chunks.
- Pop-out: `window.open(sameOrigin#/route)`; `BroadcastChannel('hbc')` carries query invalidations and layout events; TanStack Query `broadcastQueryClient` pattern.
- Palette: composite source (static actions + adapter searches); recent items; role filtering.
- Notifications: `Notification` store (Dexie) with `deepLink: { route, params, drawer? }`; bell badge via liveQuery.
- Docks: `DockPanel` renders `BlockFrame` children by id from the layout; blocks register via a `BlockRegistry`.
- Mobile: `useIsMobile` + Touch-Flow shell flag; bottom nav items from the rail config (first five by role); drawers → sheets automatically (already in primitives).

## 5. Top command bar items → modules

Branch switcher → sets `session.branchId` (queries re-key) · Gate pill → `/m/gate` · `+` → role-filtered Quick-Create (Sale, Demand, PO, GRN, Adjust, Transfer, Product, Customer, Labels) · `Ctrl+K` palette · PKR indicator → currency list (policy) · Sync pill → outbox panel · Language → `theme.setLang` · Mode → `theme.setMode` · 9-dot → app tiles by role · Bell → notifications & approvals · User → profile, device, role preview, sign out.

## 6. Bottom tray content

Sync state + queued count · last audit action (click → Audit dock) · FBR fiscalization state (Off / Sandbox / Live, last send) · device id + approval · shortcuts hint. Hidden on Touch-Flow and Focus-Zen (policy).

## 7. Status

All A1–A15 criteria pass in the Playwright walkthrough on desktop (1440 px) and phone (390 px). Implementation files: `src/shell/{router,layoutStore,ResizeHandle,registry,WorkspaceContext,WorkspaceShell,TopBar,TabStrip,Rail,RightDock,dockedBlocks,BottomTray,CommandPalette,NotificationCenter,MobileShell,GateGuard,Drawers,LoginScreen,AgentScheduler}`.
Layout model: the `WorkspaceLayout` interface in § 3 is implemented verbatim with two additions (`railWidth`, `dock.panels/hidden/collapsed/docked`, `railOrder/railHidden`). Persistence key `prefs['layout:<shell>']`, write debounce 120 ms, cross-window mirror through the event bus.
Owner policies that shape the shell: `shell.rightDockDefault`, `shell.trayDefault`, `shell.allowUserLayoutChanges`, `shell.lockSkin`, `shell.defaultShellByRole` (Power Panel → Columns, views & blocks / Roles).


## 8. Shell v2 (RAW-07/08 · 2026-11-30) — all `tested` (`scripts/qa/e2e-ui-v2.mjs`, `docs/qa/ui-v2.json`)

### 8.1 Navigation rail — three modes
| Mode | Behaviour | Evidence |
|---|---|---|
| expanded | icon + text, collapsible groups with small chevrons (`railCollapsed`), drag-reorder (click guarded for 250 ms after a drop), hide/restore, right-click menu | U35, U34 |
| icons | 60 px, tooltips, hover 260 ms → flyout preview rail (policy `ux.hoverExpandRail`) | U34 |
| hidden | 3 px primary edge indicator (policy `ux.railEdgeIndicator`); hover / click / focus reveals the rail as an overlay; 📌 pins it back to expanded | U34 |
Cycle with the top-bar button or **Ctrl+B** (expanded → icons → hidden).

### 8.2 Tabs (VS Code / Chrome conventions)
Colour groups (6 tones, `tab.color`), pin, duplicate, split, pop out, Close / others / left / right / **saved** (keeps tabs with unsaved drafts) / **all**, reopen closed (**Ctrl+Shift+T**, 20-deep stack), **Ctrl+Tab / Ctrl+PgUp / Ctrl+PgDn** cycling, overflow arrows when the strip scrolls, unsaved-draft dot, right-click menu through the shared context-menu host. Evidence U36.

### 8.3 Breadcrumbs
`Home › group › module › params › open drawer` under the tab strip (policy `ux.breadcrumbs`; hidden on phones and in Focus Zen). Evidence U37.

### 8.4 Top bar additions
Rail cycle button · 9-dot **app switcher** grouped by area (role / feature filtered) · **Fullscreen** toggle (Fullscreen API, F11 hint) · bell count honours mutes/snoozes. Evidence U38, U39.

### 8.5 Notification centre v2
Grouped by type with collapsible headers, unread counts, “+n more” stacks, group ⋯ (mute type for today, mark group read), item ⋯ (open, read/unread, snooze 1 h / until tomorrow, mute type), confirm before “Clear all”. Device prefs `notif:muted`, `notif:snoozed`, `notif:collapsed`. Evidence U39.

### 8.6 Documented behaviours (previously undocumented, G2-D01…D07)
* **Dock scanner → POS:** the dock scanner panel dispatches `window` event `hbc:scan-add` with `[{ item, qty }]`; the active POS tab listens and adds lines (also used by “Sell at counter” in Products).
* **Tab error boundary:** each tab renders inside `TabErrorBoundary`; a crash shows the message with Retry and never affects other tabs.
* **Pop-out windows:** `?popout=1#/route` — single route, no chrome, same Dexie + BroadcastChannel; the first paint reads the `hbc.theme` localStorage mirror so there is no theme flash.
* **Agent scheduler:** runs only in the main window for Owner / Manager sessions (`AgentScheduler.tsx`).
* **Portals previews** create real orders in the local store (storefront COD, dealer) — they are demo-grade front ends over the same commands.
* **Demo PINs** are shown on the login screen only when the adapter is `preview`; the go-live checklist (QA_AUDIT §9) removes them.

### 8.7 Mobile
Bottom navigation is policy-driven (`shell.mobileNav`, max 5), the FAB is anchored bottom-right by default (`ux.mobileFab`: right / center / left), every Popover / Kebab opens as a bottom sheet on phones (`ux.touchSheets`), modals are bottom sheets with safe-area footers and `visualViewport`-bound height. Evidence U20, U40.


## 9. Tabs v3, tables and keyboard (RAW-10 · 2026-11-30)
* **Tabs:** named groups (`tabGroups`, chips that collapse their tabs), colours, Ctrl+1…8 / Ctrl+9 (last), Ctrl+Tab / PgUp / PgDn, Ctrl+Shift+F tab search, Ctrl+Shift+T reopen, hover preview cards, mouse-wheel horizontal scroll, ← → / Home / End focus movement, Delete closes the focused tab. Evidence V22, V23.
* **Tables:** floating row-action cluster (hover · keyboard focus · touch long-press) replaces the reserved actions column (toggle in Show / Hide Columns); structured expanded details with a per-table picker; list/grid toggle with cards per row; swipe gestures on cards. Evidence V7–V11.
* **Rail:** ↑ ↓ Home End move between modules, Enter / Space open. Evidence V23.
* **Scanner (dock + POS + stock take):** `DedicatedBulkScanner` v2 — every code captured, qty prefix, stock badges, unknown-code actions, scan log. Evidence V15, V21.

## 10. Start-up, deploys and crash recovery (RAW-12 · 2026-11-30)
| Concern | Rule (implemented, tested) |
|---|---|
| URL ⇄ tabs | One reconciler in `WorkspaceShell`. Nothing runs until the saved layout has loaded. First pass: an explicit deep link (`#/route`) wins, otherwise the saved active tab wins and the URL follows (`replace`). Afterwards: hash change / back button → tabs follow; tab click, close, Ctrl+Tab → URL follows. Two independent effects are forbidden here — they looped (React #185) whenever saved tab ≠ URL. |
| Per-window vs per-device | `tabs`, `activeTabId`, `split`, `tabGroups` are per window and never mirrored over BroadcastChannel; rail mode/order/width, dock, tray, pane sizes and block layouts sync live. The Dexie record is last-writer-wins, so a new window restores the most recent session. |
| Root crash | `AppErrorBoundary` above every provider: plain-English card, **Reload** and **Reset layout & reload** (deletes `prefs['layout:*']`, no business data). |
| Stale chunk after a deploy | `vite:preloadError` or a chunk-load error in a tab → one guarded reload (`autoReload`: never twice within 10 s, max 3 per 2 min, then falls back to the "Update ready" toast). The tab boundary shows "A newer version of the app is available → Refresh". |
| New service worker | Precaches every hashed asset of its build (`ASSETS` stamped at build time), `skipWaiting` + `clients.claim`, drops other versions on activate. If it takes control within 30 s of page load the page refreshes once; later it only shows the toast. All cache lookups use `ignoreVary` (servers answering `Vary: Origin` broke every precache hit). |
| Publishing a build | `npm run build` = `vite build --outDir dist-next` → `scripts/stamp-sw.mjs` → `scripts/deploy-dist.mjs` (copy new assets in, atomic renames for `index.html`/`sw.js`/statics, keep one previous asset generation, prune older). The served folder is never missing or half-written; verified by polling `/` during a build (all 200). Use the same script for the Laravel web root. |
| Schema upgrade in another tab | Dexie `versionchange` → close + reload the older tab; `blocked` logs a plain warning. |
| Proof | `scripts/qa/e2e-deploy.mjs` D1–D5 (`docs/qa/deploy.json`), `scripts/qa/two-tab.mjs`, `scripts/qa/simulate-deploy.mjs` (re-hashes a served build to fake a deploy). |

## 11. Panels, sections and blocks (RAW-15 · 2026-12-01)
| Concern | Rule |
|---|---|
| Section collapse | Every `Section` with a stable key (title / testId / id) is collapsible; the chevron and the title both toggle; state persists per key in localStorage; policy `ux.sectionsCollapsible` turns the behaviour off globally; `collapsible={false}` opts a section out. |
| Drawer-level control | `QuickViewDrawer` provides a `SectionsControl` context; with 2+ registered sections the header shows collapse-all / expand-all (`sections-toggle`). |
| Block headers | `.block-head` is sticky within the nearest scroller when `ui.stickyHeaders` is on (default); table heads follow the same token. |
| Block width | Dashboard-style `BlockGrid` blocks: ⋮ → Width · 1 / 2 / 3 columns, stored in the layout (`blocks[area].spans`) next to order / hidden; drag-reorder, hide, dock, pop-out unchanged. |
| Phone breakpoint | `useIsMobile()` reads the `ui.mobileBreakpoint` token (default 767) through a tiny external store, so the bottom navigation, sheets and one-column cards follow the Owner's setting. |

## 12. Idle lock, AI assist, device registration, agent runs (RAW-16 · 2026-12-01)

- `shell/IdleLock.tsx` is mounted with the scheduler. It tracks pointer / key / touch / wheel activity, locks after `security.sessionIdleLockMinutes`, and on `window` event `hbc:lock` (Power Panel → Security → Lock now). Unlock uses the staff PIN (auto-submits at the PIN's length) or the Manager PIN; attempts share the lockout budget (`core/security.ts`). "Sign out instead" always works. Audited: `Screen locked`, `Screen unlocked`, `Unlock failed`, `Unlock locked`.
- Login now calls `security.registerThisDevice` (device id from localStorage, descriptor hint + fingerprint hash — never an auth factor) and `startSession`; the Security section shows the record (started, last active, locks, user).
- `Page` accepts `ai?: AiContext`; when set, an **AI assist** button renders beside the help button (hidden when `ai.assistantEnabled` is off). Provider routing lives in `services/ai/provider.ts`: local engines → Ollama (`ai.localLlm`, URL/model) → cloud through the API server (`POST /ai/generate`, `X-Device-Id` header, keys server-side). Usage is counted per day in `meta['ai:usage']`.
- `AgentScheduler` still ticks every minute; `agentTick` now skips paused / out-of-scope / still-running agents (`runExclusive` overlap guard), and `runAgent` records `status`, `error`, `attempt`, `added` with timeout + retries + back-off.
- PIN prompt (`PinPrompt`) goes through `commands.security.verifyPin`, which hashes (salted SHA-256) or falls back to the legacy plain PIN until the Owner rotates it, counts attempts and locks out.

## 13. Multi-Cart Counter POS & Business Workflow Invoicing (RAW-20 · 2026-12-02)

- **Simultaneous Multi-Cart POS**: Counter salespersons can manage up to 8 simultaneous independent carts (`pos-cart-tabs`). Each cart maintains isolated lines, customer assignment, discounts, notes, salesperson, and exchange credit. Hotkeys: `Alt+N` opens a new cart tab, `Alt+W` closes the active cart (with confirmation if populated), and `Alt+1..8` switches between active cart tabs.
- **Multi-Customer Batch Invoicing (`MultiCustomerInvoiceModal`)**: When multiple customers purchase identical products with identical variants and quantities (e.g. fleet servicing, bulk mechanic packs, dealer allocations), the cashier builds the cart once and selects "Batch customers":
  - Each customer retains an individually managed transaction.
  - A separate invoice with a unique, sequential invoice number (`nextNo()`) is issued.
  - Independent payment collection and payment records (Cash, Khata, Card, Raast, Cheque).
  - Separate customer details, totals, and transaction history in their respective ledgers.
  - Success summary modal provides individual invoice links with "Open Receipt", "WhatsApp Receipt" (pre-filled message), and "Print All Invoices".

## 14. Executive Authentication Terminal & GPU-Accelerated Gestures (RAW-21 · 2026-12-03)

- **Authentication Terminal**: Fully keyboard-navigable login screen (`LoginScreen.tsx`). Physical number keys 0-9 and numpad keys enter PIN directly, Backspace deletes, Enter logs in, and Arrow keys cycle through staff members. Department categorization allows instant filtering between executive management, counter sales, warehouse, and external partners.
- **Hardware-Accelerated Window Dragging**: Window dragging uses direct GPU compositor transforms (`translate3d`), bypassing React virtual DOM diffing during pointer movement to ensure zero frame drops on high-refresh displays.

## 15. Mobile Ergonomics & Dedicated Camera Scanner (RAW-22 · 2026-12-03)

- **Mobile Viewport Optimization**: Eliminated floating action button obstruction by embedding an off-canvas edge indicator flush at the right viewport boundary.
- **Standalone Mobile Scanner**: Fast continuous barcode scanning modal designed for single-handed right-hand smartphone operation, allowing instant item staging and one-tap cart addition.
