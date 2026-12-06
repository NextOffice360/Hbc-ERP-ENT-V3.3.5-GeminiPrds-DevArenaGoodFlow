# Module Architecture · Haseeb Autos ERP v3.3.5-SOT

Revision 2026-11-30. Module codes are used in routes (`/m/<code>`), permission keys (`<code>.<action>`), query keys and audit entities.

## 1. Module tree

```
PLATFORM
├─ shell        Application shell: top bar, rail, tabs, split, docks, tray, palette, app switcher   (SH-*)
├─ theme        -HBC- token engine, skins, shells, language modes, motion policy                   (TH-*, I18-*)
├─ data         ErpAdapter · apiClient · Dexie · TanStack Query · outbox/sync · drafts              (DATA-*)
├─ security     Auth, RBAC, hidden fields, devices, PIN step-up, audit chain                         (SEC-*)
└─ power        Power Panel: every policy, label, fee, column and feature toggle                     (UX-05)

MASTER DATA
├─ products     Product master, barcodes, alternates, fitment, OEM refs, custom fields, images       (DM-*)
├─ branches     Branches/warehouses, bins/racks, terminals (hardware profiles)                       (WH-06, PRN-06)
├─ parties      Customers (retail/dealer/VIP/mechanic), suppliers, staff users                       (CUS-*, SUP-*, SEC-01)
└─ pricing      Price tiers, channel rules, price lists with effective dates, promotions             (DM-04/05, PRC-*)

OPERATIONS
├─ gate         Shop/branch/shift gate, tills, floats, blind close, Z-report, petty cash             (GA-*, FIN-02)
├─ inventory    Stock levels, movements, adjust/transfer, stock take, margin calculator, ledger      (INV-*)
├─ pos          Counter POS, held bills, split payments, receipts, returns, quotations, fiscalization (POS-*)
├─ khata        Customer credit ledger, collections, PDC, aging, statements, reminders               (CUS-02..06, FIN-01)
├─ demand       Customer demand (unlimited items, unlisted parts, Bayana)                            (DEM-*)
├─ purchasing   PO (AI drafts), GRN, supplier bills, 3-way match, returns/debit notes, payables       (PUR-*)
├─ orders       Unified order hub across 10 channels, pipeline, RMA, challans, marketplace sync      (ORD-*)
├─ warehouse    4-step floor app: receive & store, pick & collect, verify/pack/label, dispatch       (WH-*)
└─ finance      Approvals inbox & matrix, credit/debit notes, cash & bank book, GL export            (FIN-*)

ENGAGEMENT
├─ loyalty      Loyalty, gift cards, memberships, referral commissions (hold & clawback)             (LOY-*, CUS-07/08)
├─ studios      Card/Label/Receipt studios, QR & barcode generators, templates, bulk print queue     (STU-*)
├─ print        Output bar, custom print, auto-print, ESC/POS bridge, styled-text copy               (PRN-*)
├─ messenger    3-mode messenger, helpdesk queues, SLA, notification centre                          (MSG-*)
└─ reports      Dashboards, reports, scheduled delivery, Sheets sync                                 (DSH-*)

INTELLIGENCE
├─ ai           ✨ touchpoints, offline assistant, KB queue, cloud escalation, 10 agents             (AI-01..06, 08)
└─ ocr          Hybrid OCR for bills/receipts/chits                                                   (AI-07)

CONTINUITY
├─ importexport 5-step import wizard, exports, normalisation, rollback                               (IMP-*)
└─ backup       Multi-cloud encrypted backups and restore                                            (BKP-*)

PORTALS (separate entry points, same data layer)
├─ portal.supplier   /vendor/*   (SUP-*)
├─ app.field         /field/*    (FLD-*)
├─ app.driver        /driver/*   (DRV-*)
├─ store             SURF-STORE  (STO-01..07)
└─ portal.customer   SURF-CUSTOMER (STO-08)
```

## 2. Module cards

Each card: purpose · sub-modules · key entities · key actions (permission key) · events emitted · depends on · status.

### shell (planned; v1-ref)
Purpose: one workspace, many records. Sub-modules: top bar, rail, tabs, split, docks, tray, palette, app switcher, quick create, notifications, mobile nav. Entities: `WorkspaceLayout`, `Tab`, `DockState`. Actions: `shell.layout.edit` (all). Events: `tab.opened`, `layout.changed`. Depends on: theme, data, security. See APPLICATION_SHELL.md.

### theme (tested)
Purpose: 8 skins × light/dark, 4 shells, 4 language modes, motion policy. Entities: `ThemePrefs`, `LabelOverrides`. Actions: `theme.personalise` (all within policy), `theme.policy.edit` (Owner). Depends on: data (prefs).

### data (tested / sync engine planned)
Purpose: single door to data. Sub-modules: adapter contract, http adapter, preview adapter, query keys, prefs, saved views, drafts, outbox, audit sink. Entities: `OutboxItem`, `Draft`, `SavedView`, `Pref`, `AuditEvent`. Events: `sync.queued`, `sync.flushed`, `sync.conflict`. See TECHNICAL_ARCHITECTURE.md.

### security (client model implemented; server planned)
Purpose: who may do what, on which device. Sub-modules: auth (Sanctum tokens), roles & permissions, Hidden Sensitive Fields, device approval, PIN/QR step-up, audit chain, force lock/wipe. Entities: `User`, `Role`, `Permission`, `Device`, `PinSession`, `AuditEvent`, `ThreatEvent`. Actions: `security.users.manage`, `security.devices.approve`, `security.pin.stepup`. Events: `auth.login`, `device.approved`, `pin.stepup`, `security.lock`.

### power (planned; v1-ref)
Purpose: zero hardcoding. 14 sections (see SCREEN_INVENTORY). Entities: `Policy` (key, value, scope, effectiveFrom), `FeeRule`, `TaxRule`, `Label`, `CustomFieldDef`, `FeatureFlag`, `Company`. Actions: `power.edit` (Owner), `power.view` (Manager). Events: `policy.changed` (fan-out to all open tabs).

### products (schema tested; module planned)
Purpose: the master everything trusts. Sub-modules: product list, Item 360°, product form, barcodes, alternates, fitment, OEM refs, images, custom fields, status lifecycle, normalisation. Entities: `Product`, `Barcode`, `Alternate`, `FitmentRef`, `OemRef`, `ProductImage`, `CustomFieldValue`. Actions: `products.view`, `products.edit`, `products.price.edit`, `products.cost.view`. Events: `product.created|updated|statusChanged`, `price.changed`. Depends on: pricing, branches.

### branches (planned)
Entities: `Branch` (shop/warehouse), `Bin` (rack/bin with QR), `Terminal` (hardware profile: printer, paper, drawer, scanner). Actions: `branches.manage`. Events: `terminal.registered`.

### parties (planned; v1-ref)
Entities: `Customer` (type, phone, CNIC/NTN, credit limit, loyalty, referral code, vehicles), `Supplier` (terms, lead days, payable), `StaffUser`. Actions: `customers.edit`, `suppliers.edit`, `users.manage`. Events: `customer.created`, `customer.limitChanged`.

### pricing (rules implemented; price lists planned)
Entities: `PriceTier` (retail/wholesale/vip), `ChannelRule` (markup, commission, fees, enabled), `PriceList` (effective dates, approval), `Promotion` (rule JSON: scope, condition, benefit, window, channel). Actions: `pricing.edit`, `pricing.approve`. Events: `pricelist.published`, `promotion.activated`.

### gate (planned; v1-ref)
Entities: `Shift`, `Till`, `CashCount` (denominations), `CashMovement` (float, expense, advance, drop), `ZReport`. Actions: `shift.open`, `shift.close`, `shift.approveVariance`, `till.handover`. Events: `shift.opened`, `shift.closed`, `shift.varianceFlagged`. API rule: all write endpoints in pos/khata/inventory/orders check `openShift(branch)` → 423 Locked otherwise.

### inventory (table/scanner primitives tested; module planned)
Entities: `StockLevel` (sku, branch, available, reserved, incoming), `StockMovement` (type: sale, adjust, transfer_in/out, grn, return, pick, void, stocktake; before/after; reason; ref; user), `StockTakeSession`, `StockTakeCount`. Actions: `stock.view`, `stock.adjust`, `stock.transfer`, `stock.take`, `stock.ledger.view`. Events: `stock.moved`, `stock.low`, `stock.out`, `stocktake.posted`.

### pos (planned; v1-ref)
Entities: `Sale` (TMP/final number, branch, shift, till, customer, lines, discounts, tax, payments, status, fiscal ref), `SaleLine`, `Payment` (method, amount, ref, txnId), `HeldBill`, `Return` (credit note link), `Quotation`, `FiscalInvoice` (FBR number, QR payload, status queued/sent/failed). Actions: `pos.sell`, `pos.discount`, `pos.override`, `pos.void`, `pos.return`, `pos.quote`. Events: `sale.completed`, `sale.voided`, `sale.returned`, `fiscal.sent|failed`.

### khata (planned; v1-ref)
Entities: `KhataEntry` (debit/credit, source doc), `Collection`, `PDC` (cheque no, bank, due date, status presented/cleared/bounced), `Statement`, `ReminderSchedule`. Actions: `khata.view`, `khata.collect`, `khata.limit.override`, `pdc.manage`. Events: `khata.posted`, `khata.overLimit`, `pdc.bounced` (→ reopen entry).

### demand (planned; v1-ref)
Entities: `Demand`, `DemandLine` (sku or unlisted part + vehicle + photo + target price), `AdvanceToken`. Actions: `demand.create`, `demand.fulfil`. Events: `demand.created`, `demand.arrived` (→ WhatsApp).

### purchasing (planned; v1-ref)
Entities: `PurchaseOrder`, `POLine`, `GRN`, `GRNLine` (good/short/damaged/photo), `SupplierBill`, `BillMatch`, `PurchaseReturn` (debit note), `SupplierPayment`, `LandedCost`. Actions: `po.create`, `po.approve`, `po.send`, `grn.post`, `bill.match`, `supplier.pay`. Events: `po.sent`, `grn.posted` (→ stock, demand.arrived, avg cost), `bill.matched`, `supplier.paid`.

### orders (planned; v1-ref)
Entities: `Order` (channel, external ref, stage, payment status, courier), `OrderLine`, `Shipment`, `Challan`, `RMA` (lines, condition, resolution). Actions: `orders.manage`, `orders.approve`, `orders.dispatch`, `orders.return`. Events: `order.created`, `order.stageChanged`, `order.dispatched` (→ stock), `order.returned`. Integrations: Daraz Seller API, WooCommerce, Shopify, couriers.

### warehouse (planned; v1-ref)
Entities: `PickList`, `PickLine`, `Tote`, `PackJob`, `Label`, `Handover`, `FulfilmentEvent` (immutable). Actions: `wh.receive`, `wh.pick`, `wh.pack`, `wh.dispatch`, `wh.count`. Events: `wh.binned`, `wh.picked`, `wh.shortPick` (→ approval), `wh.packed`, `wh.handedOver`.

### finance (planned)
Entities: `Approval` (type, amount, requester, rule), `ApprovalRule`, `CreditNote`, `DebitNote`, `CashBookEntry`, `BankBookEntry`, `ExpenseCategory`, `StaffAdvance`. Actions: `approvals.resolve`, `notes.issue`, `cashbook.view`. Events: `approval.requested|resolved`, `note.issued`.

### loyalty (planned; v1-ref partial)
Entities: `LoyaltyAccount`, `PointsTxn`, `GiftCard`, `Membership`, `ReferralCode`, `Commission` (held/released/clawed back). Actions: `loyalty.redeem`, `giftcard.issue`, `referral.payout`. Events: `points.earned|redeemed`, `commission.held|released|clawedBack`.

### studios / print (QR/barcode tested; studios planned)
Entities: `Template` (12 types), `PrintJob` (doc, copies, paper, language, reprint#), `PrintQueue`, `ShareLink`. Actions: `print.single`, `print.bulk`, `print.custom`, `studio.edit`. Events: `print.sent`, `print.reprint`.

### messenger (planned; v1-ref)
Entities: `Thread` (record ref, participants), `Message` (internal|external, attachments, mentions), `Queue`, `SlaTimer`, `Notification` (type, deep link, read). Actions: `messenger.use`, `messenger.external.reply`, `notifications.manage`. Events: `message.posted`, `sla.breached`, `notification.created`.

### reports (export tested; module planned)
Entities: `ReportDef`, `ReportRun`, `Schedule` (channels: WhatsApp/SMS/Email/In-App/Sheets), `SheetsLink`. Actions: `reports.view`, `reports.schedule`. Events: `report.sent`.

### ai / ocr (planned; v1-ref rule-based assistant)
Entities: `AgentPolicy` (10), `AgentRun`, `Suggestion` (explainable, must be accepted by a human), `KbArticle`, `KbReview`, `OcrJob` (fields with confidence). Actions: `ai.ask`, `ai.agents.configure`, `kb.review`, `ocr.run`. Events: `agent.alert`, `suggestion.accepted|rejected`, `ocr.completed`.

### importexport / backup (planned; v1-ref)
Entities: `ImportBatch` (entity, mapping preset, dry-run report, rollback snapshot), `ExportJob`, `Backup` (target, cipher, size, verified). Actions: `import.run`, `import.rollback`, `backup.run`, `backup.restore`. Events: `import.committed|rolledBack`, `backup.completed|verified`.

### portals (planned; v1-ref previews)
`portal.supplier` (POs, ASN, invoices, payments, chat) · `app.field` (route, van stock, orders, collections, receipts) · `app.driver` (stops, load tally, POD, COD, handover) · `store` (catalogue, garage, cart, checkout, tracking, returns) · `portal.customer` (cards, Khata, invoices). Same adapter; role-scoped endpoints.

## 3. Entity relationship overview

```
Branch 1─* Terminal          Branch 1─* Bin            Branch 1─* StockLevel *─1 Product
Product 1─* Barcode          Product *─* Product (alternates)    Product 1─* OemRef / FitmentRef
Customer 1─* Sale 1─* SaleLine *─1 Product     Sale 1─* Payment     Sale 1─0..1 FiscalInvoice
Customer 1─* KhataEntry      Customer 1─* PDC            Customer 1─0..1 LoyaltyAccount / ReferralCode
Shift 1─* Sale               Shift 1─* CashMovement      Shift 1─* Till
Demand 1─* DemandLine        Demand *─1 PurchaseOrder (optional)
Supplier 1─* PurchaseOrder 1─* POLine     PurchaseOrder 1─* GRN 1─* GRNLine → StockMovement
GRN *─1 SupplierBill (3-way) ─* SupplierPayment          GRN 1─* PurchaseReturn (DebitNote)
Order 1─* OrderLine          Order 1─* FulfilmentEvent   Order 1─0..1 RMA → CreditNote → StockMovement
PriceList 1─* PriceListLine  Promotion *─* Product/Category/CustomerType
Thread 1─* Message           Notification *─1 Record (polymorphic deep link)
Approval *─1 Record          AuditEvent *─1 Record (hash-chained)
ImportBatch 1─* ImportRow    Backup                       OutboxItem → any write
```

## 4. Domain events (drive notifications, agents, audit and activity-aware edges)

`sale.completed` · `sale.voided` · `sale.returned` · `shift.opened` · `shift.closed` · `shift.varianceFlagged` · `stock.moved` · `stock.low` · `stock.out` · `stocktake.posted` · `price.changed` · `pricelist.published` · `demand.created` · `demand.arrived` · `po.sent` · `grn.posted` · `bill.matched` · `order.created` · `order.stageChanged` · `order.dispatched` · `order.returned` · `wh.shortPick` · `khata.overLimit` · `pdc.bounced` · `approval.requested` · `approval.resolved` · `agent.alert` · `message.posted` · `sla.breached` · `fiscal.failed` · `sync.conflict` · `device.pendingApproval` · `backup.completed`.

Motion-policy mapping: `order.created`→newOrder · `stock.out`→stockout · `price.changed` anomaly→priceAnomaly · `suggestion.created`→aiDraft · `approval.requested`→approval · `sync.*`→syncing.

## 5. Permission matrix (summary; the full key list lives in `services/permissions.ts` at Milestone 3)

| Module action | Owner | Manager | Accountant | Cashier / Salesman | Field Salesman | Warehouse / Storekeeper | Delivery Driver | Support Agent | Supplier | Dealer | Mechanic |
|---|---|---|---|---|---|---|---|---|---|---|---|
| shift.open / close | ✓ | ✓ | – | ✓ | – | – | – | – | – | – | – |
| shift.approveVariance | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – |
| pos.sell | ✓ | ✓ | – | ✓ | ✓ | – | – | – | – | – | – |
| pos.discount > policy | ✓ | ✓ (PIN) | – | – | – | – | – | – | – | – | – |
| pos.void / return | ✓ | ✓ | – | PIN | – | – | – | ✓ (return) | – | – | – |
| stock.adjust / transfer | ✓ | ✓ | – | – | – | ✓ | – | – | – | – | – |
| stock.take | ✓ | ✓ | ✓ | – | – | ✓ | – | – | – | – | – |
| products.cost.view (Hidden Sensitive Fields) | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – |
| po.create / send | ✓ | ✓ | – | – | – | ✓ (draft) | – | – | – | – | – |
| grn.post | ✓ | ✓ | – | – | – | ✓ | – | – | – | – | – |
| supplier.pay | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – |
| khata.collect | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✓ (COD) | – | – | – | – |
| orders.manage / dispatch | ✓ | ✓ | – | – | ✓ (own) | ✓ | ✓ (deliver) | ✓ | – | – | – |
| approvals.resolve | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – |
| power.edit | ✓ | – | – | – | – | – | – | – | – | – | – |
| reports.view (profit) | ✓ | ✓ | ✓ | – | – | – | – | – | – | – | – |
| messenger.external.reply | ✓ | ✓ | – | – | ✓ | – | – | ✓ | ✓ (own) | ✓ (own) | ✓ (own) |
| portal self-service | – | – | – | – | – | – | – | – | ✓ | ✓ | ✓ |

## 6. Dependencies between milestones

shell ← theme, data, security · every operations module ← gate, products, branches, parties, pricing · orders ← inventory, khata · warehouse ← orders, purchasing · finance ← pos, khata, purchasing · loyalty ← pos, parties · studios/print ← products, pos, orders · messenger ← parties, orders · reports ← all ledgers · ai ← all read models · portals ← orders, purchasing, khata, loyalty.

## 7. Implementation map (2026-11-30)

| Module | Route | Files | Commands used |
|---|---|---|---|
| Dashboard | `#/dashboard` | modules/dashboard/Dashboard | approvals.resolve, ai.runAll |
| Shop Open / Close | `#/shift` | modules/shift/{ShiftModule,ShiftDrawer,zreport} | shifts.open/close/cash |
| Counter POS + Sales History | `#/pos`, `#/sales` | modules/pos/{POS,PaymentModal,ReturnModal,SaleDrawer,SalesHistory} | sales.priceCart/complete/hold/recall/void/processReturn/convertQuotation/markReprint |
| Products & Stock | `#/products` | modules/products/{Products,ProductForm,Item360Drawer,StockModals,StockTake,PriceLists,MovementsLedger,QuickCalc} | stock.* |
| Customers & Khata | `#/customers` | modules/customers/{Customers,CustomerForm,Customer360Drawer,CollectModal,PdcRegister} | khata.*, marketing.* |
| Demand Notes | `#/demand` | modules/demand/{Demand,DemandDrawer} | purchasing.createDemand/setDemandStatus |
| Purchasing & GRN | `#/purchasing` | modules/purchasing/{Purchasing,NewPODrawer,PODrawer} | purchasing.* |
| Order Hub / Warehouse Floor | `#/orders`, `#/warehouse` | modules/orders/{Orders,NewOrderDrawer,OrderDrawer}, modules/warehouse/Warehouse | orders.* |
| Suppliers | `#/suppliers` | modules/suppliers/{Suppliers,SupplierDrawer} | purchasing.recordBill/paySupplier/saveSupplier |
| Finance | `#/finance` | modules/finance/Finance | purchasing.debitNote, sync |
| Approvals | `#/approvals` | modules/approvals/{Approvals,ApprovalDrawer} | approvals.resolve |
| Reports | `#/reports` | modules/reports/Reports | policies.set (schedules) |
| AI Agents & Assistant | `#/ai` | modules/ai/{AiHub,assistant} | ai.* |
| Messenger | `#/messenger` | modules/messenger/{Messenger,ThreadDrawer} | messenger.* |
| Studios & Print | `#/studios` | modules/studios/{Studios,LabelPrintModal} | print.log |
| Import / Export | `#/import` | modules/import/ImportExport | admin.recordImport/rollbackImport |
| Audit Log | `#/audit` | modules/audit/AuditLog | — |
| Staff & Devices | `#/users` | modules/users/UsersDevices | admin.saveUser/removeUser/approveDevice |
| Power Panel | `#/power?section=` | modules/power/PowerPanel (14 sections) | policies.set, adapter.branches, admin.exportBackup/restoreBackup/wipeDemo, adapter.reseed |
| Portals & Apps | `#/portals` | modules/portals/Portals | orders.create (storefront/dealer), purchasing.supplierRespond |
| Help & Docs (+ component bench) | `#/docs` | modules/docs/Docs, bench/* | — |


## 8. Master data & table v2 (RAW-07/08 · 2026-11-30)
* **`masters` store** (Dexie v3): `{ id: list:code, list, code, label, labelUr?, parent?, meta, active, sortOrder, usage, system, updatedAt }`. 18 lists (`src/services/masters/catalog.ts`, ≈ 600 seeded values, `CATALOG_VERSION` top-ups on upgrade, product facets imported on seed). Commands `masters.save / addInline / setActive / remove / merge / importText / ensure` (audited; merge rewrites products / customers / suppliers / orders). UI: `MasterSelect` (recents + favourites per device, usage counts, inline add gated by any edit permission and `features.inlineMasterAdd`), Power Panel → Master data (add / rename / Urdu / parent / disable / merge / paste-import / CSV / sync from products).
* **DataAwareTable v2** (`src/components/primitives/DataAwareTable`): view state `TableViewState` now also persists `columnSizing`, `grouping`, `columnFilters`, `wrap`, `gridStyle`, `cardMode`, `showFooter`; saved views carry all of it. Column meta: `icon`, `agg` (sum/avg/min/max/count/uniqueCount) + `format`, `filter` (text/select/number/date/boolean, auto-detected), `wrap`, `noGroup`. Helpers in `tableUtils.ts` are unit-tested.


## 9. Scan log, alternatives, replenishment, POS v2 (RAW-10 · 2026-11-30)
* **Dexie v4:** `products` gains `*tags`, `customers` `*tags`, new `scanLog` store (`id, code, status, ts, branchId`). `Product.tags[]`, `Customer.tags[]`, `HeldBill.billDiscount/promoCode/mode/referral/salesperson`, `Sale.rounding/tendered/change/salesperson/discountReason`.
* **Commands:** `scan.resolve / logUnknown / resolveLog / attach`, `purchasing.quickDemand / draftPOFor` (plus `reorderProposal` now built on `engines/replenishment.ts`), `sales.hold(extra)`, `sales.complete({ tendered, salesperson, discountReason })`.
* **Engines:** `engines/alternatives.ts` (`suggestAlternatives`, `matchUnknownCode`, `parseQtyPrefix`), `engines/replenishment.ts` (`replenishmentAdvice`). Both pure and unit-tested.
* **Policies added:** `ux.statusColors/newRecordMinutes/changedMinutes/numberInput/guides/fieldHints/tooltipDelayMs`, `notifications.*`, `scan.*`, `pos.layout/categoryTiles/showThumbnails/quickKeys/discountReasonRequired/discountReasonAbovePct/askSalesperson/showTaxBreakdown/drawerKickOnCash/exchangeEnabled/priceCheckHotkey`, `pricing.priceOverrideNeedsPin/allowBelowCost/lineDiscountMode`, `khata.overLimitMode`, `inventory.landedCostAllocation/replenishment.*`.
* **Power Panel:** new sections **Interaction & feedback** and **Counter POS**; Demand module gains **Unidentified scans**.
