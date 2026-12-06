# Technical Architecture · Hbc-ERP-ENT-V3.3.5-Gemini

Revision 2026-11-30 (after Milestones 3–6).

## 1. Locked stack (installed)

React 19.3.1 · TypeScript 5.9.3 (strict, `verbatimModuleSyntax`) · Vite 8.4.0 (Rolldown) · Tailwind CSS 4.3.5 (`@tailwindcss/vite`, `@theme inline`) · TanStack Table 8.21.3 · TanStack Query 5.108.4 · TanStack Virtual 3.14 (addition) · Zod 4.6.7 · motion 14.14 · Dexie 4.4.7 · html5-qrcode 2.3.8 (lazy chunk) · lucide-react 1.84 · qrcode 1.5.4 (addition) · Fontsource Inter + Noto Nastaliq Urdu (addition).
Dev-only: Vitest 5 + fake-indexeddb (unit tests), Playwright 1.48 (kept outside the repo).
Backend target: PHP 8.4 + Laravel 13 + MariaDB 10.11.19, OpenAPI 3.1. Wrappers: Capacitor 8.6 (Android/iOS), Tauri 2.12 (desktop). Open-source only.

## 2. Runtime composition

```
<PoliciesProvider>              Owner policies (Dexie table `policies`, hybrid defaults, cross-window mirror)
 <ErpProvider adapter>          QueryClient (offlineFirst) · session · online/forced-offline · live gate · bound command bus · sync engine
  <ThemeProvider>               data-skin/shell/mode/lang + --hbc-* vars · Dexie prefs · localStorage mirror
   <MotionPolicyProvider>       LazyMotion(domAnimation) · MotionConfig
    <ToastProvider>
     <WorkspaceShell/>          LoginScreen | Frame (TopBar · Rail · TabStrip · TabView(lazy module) · RightDock · BottomTray · MobileNav) | PopoutFrame
      <DrawerHost/> <CommandPalette/> <AgentScheduler/>
```

## 3. Repository layout (as built)

```
src/
  theme/            tokens · ThemeProvider · motion · ThemeStudio
  i18n/             strings (EN/UR/Roman, 150 keys) · index (useT, overrides, <Num/>)
  lib/              format · search · csv · barcode · hooks
  services/
    schemas.ts      Zod 4 models for every entity (products … fiscal queue)
    policies.ts     policy registry (17 groups) · mergePolicies · setPath
    policiesContext.tsx  usePolicies / useHiddenFields / useFeature
    db.ts           Dexie v1→v2 (44 stores) · ENTITY_TABLES
    events.ts       in-app + BroadcastChannel bus (changed, policies, layout, gate, sync, notification)
    ids.ts          uid · TMP/final numbering · FNV-1a
    permissions.ts  roles → permissions · demo users
    core/           ops (ctx, gate, audit chain, outbox, numbering, costing, movements) · sales · shifts · stock · khata · purchasing · orders · approvals · misc · agents
    commands.ts     command bus bound to the live caller context
    sync.ts         outbox flush, TMP → final numbers, status events
    live.ts         Dexie liveQuery hooks (ledgers, badges, 360° panels)
    engines/        tax (goods/further/channel fees/reverse) · promotions · khata aging
    adapter.ts · apiClient.ts · adapters/{preview,http} · ErpContext.tsx · drafts.ts · pwa.ts · native.ts · demo/seedOps.ts
  components/primitives/   Milestone-1 primitives (table, select, scanner, overlays, codes, status)
  components/shared/       KpiStatCard · Gauge · SegmentedBar · Stepper · PrintBar · PinPrompt · BlockGrid · pickers · receipt
  shell/            router · layoutStore · ResizeHandle · registry · WorkspaceContext · WorkspaceShell · TopBar · TabStrip · Rail · RightDock · dockedBlocks · BottomTray · CommandPalette · NotificationCenter · MobileShell · GateGuard · Drawers · LoginScreen · AgentScheduler · DockScanner
  modules/          dashboard · shift · pos · products · customers · demand · purchasing · orders · warehouse · suppliers · finance · approvals · reports · ai · messenger · studios · import · audit · users · power · portals · docs
  __tests__/        engines.test.ts · core.test.ts
public/             manifest.webmanifest · sw.js · icons · seed.json · samples
scripts/            build-seed.py · qa/e2e-smoke.mjs
capacitor.config.ts · src-tauri/tauri.conf.json
```

## 4. Data layer — local-first in both adapters

- **Reads**: paged/searchable lists go through `ErpAdapter` + TanStack Query (`useProductsPage`, `useProductSearch`, …); ledgers, counters, badges and 360° panels use Dexie `liveQuery` hooks in `services/live.ts` so every write re-renders instantly, in every tab and window.
- **Writes**: `erp.commands.<area>.<verb>(input)` → `services/core/*` runs one Dexie transaction: validation (Zod + domain rules + policy) → ledger rows → audit event (hash-chained) → outbox item (idempotency key `kind:recordId`) → `changed` event (local + BroadcastChannel). Preview and HTTP adapters share the same core; the HTTP adapter additionally pushes the outbox to `/sync/push` and pulls masters from `/sync/pull`.
- **Policies**: `usePolicies()` provides the merged registry; `set(path, value)` persists and broadcasts; every engine takes the policy object as an argument (pure, unit-testable).
- **Numbering**: online → final sequence (`INV-00001`, per prefix in `meta`); offline → `TMP-INV-MAIN-xxxxx`; the sync engine assigns the final number, rewrites movement/khata refs and re-queues the fiscal entry.
- **Gate**: `assertGate(ctx, action)` consults `policies.shift.blockedWhenClosed` and the open shift of the caller's branch; the UI mirrors it with `useGate` / `GateGuard` and the live gate pill.

## 5. Dexie schema v2 (44 stores)

Masters: products (`sku, name, category, brand, supplier, status, *barcodes, variantOf`), customers, suppliers, branches, bins, users, devices. Ledgers: movements, sales, heldBills, shifts, cashMovements, khata, pdc, demands, purchaseOrders, grns, supplierBills, supplierPayments, debitNotes, orders, rmas, fulfilment, pickLists, approvals, creditNotes, notifications, threads, printJobs, loyaltyTxns, giftCards, commissions, stockTakes, priceChanges, promotions, suggestions, agentRuns, kb, ocrJobs, importBatches, backups, fiscalQueue, paymentIntents. Device state: prefs, policies, savedViews, drafts, outbox, audit, meta. Migrations are additive (v1 → v2 verified on existing preview databases).

## 6. Offline & sync

- Service worker (`public/sw.js`): precache of the shell, cache-first for hashed assets, network-first navigation with cached `index.html` fallback, stale-while-revalidate for seed/samples/icons; `/api/*` is never cached.
- Outbox: every command appends an item; `createSyncEngine` flushes on start, every 15–20 s, on `online`, and 400 ms after a queued write; failures retry up to 5 times then surface as `failed` with a retry button (Finance → Sync outbox).
- Conflict policy: ledgers are append-only (no conflicts); masters are server-wins on pull; TMP documents are reconciled by number assignment. Drafts/reviews queue remains planned.
- Cross-window: BroadcastChannel `hbc-erp` carries `changed`, `policies.changed`, `layout`, `gate`, `sync`, `notification` — the pop-out window and other tabs stay live.

## 7. API contract (OpenAPI 3.1 — to agree with the Laravel team)

`GET /health` · `GET /products` (q, page, per_page, sort, filter[...]) · `GET /products/{sku}` · `GET /products/lookup?code=` · `PUT /products/{sku}` · `PATCH /products/bulk` · `GET /products/facets` · `GET /customers`, `/customers/{id}` · `GET /suppliers` · `GET|PUT|DELETE /branches/{id}` · `PUT|DELETE /me/saved-views/{id}` · `POST /audit-events` · **`POST /sync/push`** `{kind, payload, record_id, entity}` with `Idempotency-Key` → `{no?}` · **`GET /sync/pull?since=`** → `{products?, customers?, suppliers?, branches?, server_time}`. Auth: Bearer token (Sanctum), `X-Device-Id`, `Accept-Language`. Envelope `{data, meta}`; 422 validation errors; 423 for gated writes.

## 8. Security

Local PIN login per user (hash on the server in production); roles → permissions in `services/permissions.ts`; Hidden Sensitive Fields per role as policy (removed from columns, pickers, CSV, drawers); Manager PIN step-up (audited); device registry with approval flag; append-only audit with FNV-1a chain locally (server SHA-256); CSP in the Tauri config; no secrets in the bundle.

## 9. Printing & hardware

`PrintBar` on every document (print, PDF via browser, copy styled text, WhatsApp, email, download, share). Receipts 58/80 mm and A4/A5 as plain text/HTML (bilingual, FBR fields when fiscalized). Labels: in-house EAN-13/CODE128 SVG, 38×25 / 50×30 / 70×40 mm. `services/native.ts` is the bridge contract (ESC/POS BT/USB/network, drawer kick, scanner, share, haptics) implemented by the Capacitor/Tauri plugins; browser fallback everywhere. Terminals (printer, paper, drawer, scanner mode) are Power Panel settings.

## 10. Payments & tax engines

`engines/tax.ts`: goods sales tax (inclusive/exclusive, Third Schedule on MRP, exempt/zero/reduced), further tax for unregistered buyers, CNIC threshold; channel fee model (commission, payment fee, provincial tax on fees by province, e-commerce final tax blended by COD share, fixed/shipping deductions), forward net and reverse price. `engines/promotions.ts`: line/basket/buy-x-get-y with scopes and stacking. `engines/khata.ts`: FIFO aging. Raast: static merchant QR + dynamic per-bill payload (webhook confirmation planned). FBR: queue with off/sandbox/live modes; sandbox transmission simulated (18-digit number on the receipt), live needs credentials.

## 11. PWA, Capacitor, Tauri

Installable PWA (manifest with shortcuts, SW, install prompt in the user menu, update banner). Capacitor: `capacitor.config.ts`; build `npm run build && npx cap sync && npx cap open android`; plugin surface = `window.HbcNative`. Tauri: `src-tauri/tauri.conf.json` (CSP, bundles msi/nsis/deb/appimage/dmg); `cargo tauri build`. Native binaries were not produced in this environment.

## 12. Performance budgets

Initial route ≤ 350 KB gz (now 307 KB main + 4–13 KB per lazy module); tables virtualized; seed of 445 products parses in < 1 s; agent tick every 60 s runs only due agents; layout writes debounced 120 ms.

## 13. Testing & CI

`npm run check` = `tsc --noEmit` + `vitest run` + `vite build`. `npm run e2e` = Playwright walkthrough (32 checks) writing `docs/qa/smoke-m3-m6.json` and screenshots. Suggested CI: run `check` on every push, `e2e` nightly against the preview build.
