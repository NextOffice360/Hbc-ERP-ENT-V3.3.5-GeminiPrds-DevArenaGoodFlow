# Screen Inventory · every surface the product needs

Revision 2026-11-30 · 162 surfaces: 12 shell · 114 ERP · 36 portal/storefront. Type: P page · T tab/section · D drawer · M modal · S sheet/popover · W print view.
Roles use plain names; "all" = every signed-in staff role. Status per INDEX.md ("v1-ref" = behavioural reference exists in the v1 prototype).

## Shell (12)

| # | Surface | Route / trigger | Type | Roles | Key primitives | Status |
|---|---|---|---|---|---|---|
| S1 | Top command bar | always | P | all | Branch switcher, gate pill, Quick-Create, palette trigger, currency, sync pill, 9-dot, bell, role menu | tested |
| S2 | Left navigation rail (expanded / icons / hidden) | always | P | all | badges per module | tested |
| S3 | Tabs bar + split view | always | P | all | tab ⋮ (pin, split, move, pop out, close others) | tested |
| S4 | Right dock (AI · Chat · Audit · Approvals · Help) | toggle / ⋮ Dock | P | all | BlockFrame docked content | tested |
| S5 | Bottom status tray | always (desktop) | P | all | sync, outbox, last audit, FBR, device, shortcuts | implemented |
| S6 | Command palette | `Ctrl+K` | M | all | actions + records search via adapter | tested |
| S7 | 9-dot app switcher | top bar | M | all | app tiles by role | planned (Portals module covers apps) |
| S8 | Quick-Create menu | `+` | S | all | role-filtered creates | implemented (palette) |
| S9 | Notification & approvals panel | bell | S | all | deep links, quick approve | tested |
| S10 | Branch / warehouse switcher | top bar | S | all | | implemented |
| S11 | User / role menu | top bar | S | all | profile, device, sign out | tested |
| S12 | Mobile shell: bottom nav + hamburger drawer | < 768 px / Touch-Flow | P | all | | tested |

## Gate & Shift (6)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| G1 | Shift & Shop Gate | /m/gate | P | Owner, Manager, Cashier / Salesman | tested |
| G2 | Open Shift (denominations) | modal | M | Owner, Manager, Cashier / Salesman | tested |
| G3 | Close Shift (blind count, variance) | modal | M | same | tested |
| G4 | Petty cash / staff advance voucher | modal | M | Owner, Manager, Cashier / Salesman, Accountant | implemented |
| G5 | Shift history (expandable rows) | /m/gate#history | T | Owner, Manager, Accountant | implemented |
| G6 | Z-report print view | print | W | Owner, Manager, Accountant | implemented |

## Owner Dashboard (3)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| D1 | Owner Dashboard (KPI cards, exception pills, charts, gauges, aging, top items, approvals, data health) | /m/dashboard | P | Owner, Manager, Accountant | tested |
| D2 | Block layout settings (order, hide, collapse defaults) | ⋮ | S | all (own) / Owner (defaults) | tested |
| D3 | Dashboard print / export view | Output bar | W | Owner, Manager | planned |

## Inventory & Products (12)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| I1 | Inventory workspace (pills, filters, table, scanner) | /m/inventory | P | all except Driver, Supplier, Dealer, Mechanic | tested |
| I2 | Item 360° drawer (Overview · Branches · Movements · Alternates · Prices · Labels/QR · Chat & Audit) | drawer | D | same | tested |
| I3 | Adjust stock (live math) | modal | M | Owner, Manager, Warehouse / Storekeeper | implemented |
| I4 | Transfer stock (non-defaulted destination) | modal | M | same | implemented |
| I5 | Bulk edit | modal | M | Owner, Manager | tested |
| I6 | Product form (create/edit, barcodes, custom fields) | drawer | D | Owner, Manager | implemented |
| I7 | Stock ledger | /m/inventory#ledger | T | Owner, Manager, Accountant, Warehouse / Storekeeper | implemented |
| I8 | Fee, Tax & Margin calculator | /m/inventory#margin | T | Owner, Manager, Accountant | implemented |
| I9 | Stock take session (scan count, variance) | /m/inventory/stocktake | P | Owner, Manager, Warehouse / Storekeeper | implemented |
| I10 | Stock take count entry | sheet | S | same | implemented |
| I11 | Labels / QR tab + print | drawer tab | T | all staff | implemented |
| I12 | Alternates & OEM cross-reference editor | drawer tab | T | Owner, Manager | implemented (form) |

## Counter POS (12)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| P1 | POS terminal (search/scan grid + cart) | /m/pos | P | Owner, Manager, Cashier / Salesman | tested |
| P2 | Split payment | modal | M | same | tested |
| P3 | Manager PIN / QR step-up | modal | M | same | implemented |
| P4 | Receipt preview (58/80 mm, bilingual, FBR fields) | modal | M/W | same | tested |
| P5 | Held bills | sheet | S | same | implemented |
| P6 | Quick customer create | drawer | D | same | planned |
| P7 | Promotions & coupons picker | sheet | S | same | implemented (code) / planned (picker) |
| P8 | Loyalty / gift card redeem | modal | M | same | implemented |
| P9 | Referral code / QR scan | sheet | S | same | implemented |
| P10 | Returns & credit note | /m/pos/return | P | Owner, Manager, Support Agent, Cashier (PIN) | implemented |
| P11 | Quotation mode | /m/pos?mode=quote | P | Cashier / Salesman, Manager | implemented |
| P12 | Day-close (Z) summary | /m/pos/close | P | Manager, Owner | implemented |

## Customers & Khata (8)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| C1 | Customers list (pills, table) | /m/customers | P | all staff | tested |
| C2 | Customer 360° drawer (Khata & aging · Purchases · Last-sold prices · Cards & referral · Garage) | drawer | D | all staff | implemented |
| C3 | Customer form | drawer | D | Owner, Manager, Cashier / Salesman, Support Agent | implemented |
| C4 | Collect Khata payment (cash/wallet/bank/PDC) | modal | M | Owner, Manager, Accountant, Cashier, Field Salesman | tested |
| C5 | PDC register | /m/khata/pdc | P | Owner, Manager, Accountant | implemented |
| C6 | Statement print / styled text | print | W | all staff | implemented |
| C7 | Reminder schedule | modal | M | Owner, Manager, Accountant | planned |
| C8 | Merge duplicate customers | modal | M | Owner, Manager | implemented (core) / planned (UI) |

## Demand (3)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| E1 | Demand list | /m/demand | P | all staff | implemented |
| E2 | Demand form (unlimited lines, unlisted parts, Bayana) | drawer | D | Cashier / Salesman, Manager, Field Salesman | implemented |
| E3 | Demand detail / convert to PO or POS | drawer | D | same | implemented |

## Purchasing (9)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| U1 | Purchase Orders (builder + list, AI draft) | /m/purchasing#po | P | Owner, Manager, Warehouse / Storekeeper | implemented |
| U2 | PO drawer | drawer | D | same, Accountant | implemented |
| U3 | Receive Stock (GRN) | /m/purchasing#grn | P | Owner, Manager, Warehouse / Storekeeper | implemented |
| U4 | GRN history | /m/purchasing#history | T | same, Accountant | implemented |
| U5 | Supplier bill 3-way match | /m/purchasing/bills | P | Owner, Manager, Accountant | implemented |
| U6 | Purchase return / debit note | modal | M | Owner, Manager, Accountant | implemented |
| U7 | Supplier payment | modal | M | Owner, Accountant | implemented |
| U8 | Landed cost allocation | modal | M | Owner, Accountant | implemented |
| U9 | Reorder suggestions | /m/purchasing/reorder | T | Owner, Manager | implemented |

## Order Hub (6)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| O1 | Order hub table (stage pills, channels) | /m/orders | P | Owner, Manager, Support Agent, Warehouse / Storekeeper, Field Salesman | implemented |
| O2 | Kanban by stage | /m/orders?view=kanban | T | same | tested |
| O3 | Order 360° drawer (stepper, lines, fulfilment history) | drawer | D | same, Delivery Driver (own) | tested |
| O4 | Return & Inspection (RMA) | modal | M | Owner, Manager, Support Agent, Warehouse / Storekeeper | implemented |
| O5 | Bulk delivery challan preview (AI route groups) | modal/W | M | Manager, Warehouse / Storekeeper | planned |
| O6 | Channel sync status (Daraz / Woo / Shopify) | /m/orders/channels | T | Owner, Manager | blocked (credentials) |

## Warehouse app (7)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| W1 | Warehouse overview (4 step cards with queues) | /wh | P | Warehouse / Storekeeper, Manager | tested |
| W2 | Receive & Store | /wh/receive | P | same | implemented |
| W3 | Pick & Collect (rack-sorted pick list, tote QR) | /wh/pick | P | same | tested |
| W4 | Verify, Pack & Label | /wh/pack | P | same | tested |
| W5 | Dispatch & Ship (handover) | /wh/dispatch | P | same, Delivery Driver | tested |
| W6 | Bin / rack master with QR labels | /wh/bins | P | Manager | implemented (seed + QR) / planned (editor) |
| W7 | Cycle count by zone | /wh/count | P | Warehouse / Storekeeper, Manager | implemented |

## Suppliers (3)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| V1 | Suppliers list | /m/suppliers | P | Owner, Manager, Accountant, Warehouse / Storekeeper | implemented |
| V2 | Supplier drawer (POs, catalogue, payable) | drawer | D | same | implemented |
| V3 | Supplier form | drawer | D | Owner, Manager | implemented |

## Studios & Print (8)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| T1 | Studios home (12 output types, 10 tools) | /m/studios | P | Owner, Manager, Cashier / Salesman | implemented |
| T2 | Card Studio (membership/referral/loyalty/gift/wallet/QR cards) | /m/studios/cards | P | same | implemented |
| T3 | Label Studio & print modal (shelf, barcode, QR, A4 sheet) | modal | M | same | implemented |
| T4 | Receipt Studio | /m/studios/receipt | P | Owner, Manager | implemented |
| T5 | QR generator | /m/studios/qr | T | all staff | tested (component) |
| T6 | Barcode generator | /m/studios/barcode | T | all staff | tested (component) |
| T7 | Template library (+ ✨ AI generator) | /m/studios/templates | P | Owner, Manager | planned |
| T8 | Central bulk print queue & print audit | /m/studios/queue | P | all staff | implemented |

## Reports (5)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| R1 | Reports home (tabs, range, export) | /m/reports | P | Owner, Manager, Accountant | implemented |
| R2 | Daily sales & profit (RBAC) | tab | T | same | implemented |
| R3 | Stock valuation by category | tab | T | same | implemented |
| R4 | Khata aging & payment methods & channel mix | tab | T | same | implemented |
| R5 | Tax reports + auto-reporting schedule (WhatsApp/SMS/Email/In-App/Sheets) | tab | T | Owner, Accountant | implemented |

## Finance & Approvals (5)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| F1 | Approvals inbox (pending/approved/rejected, bulk) | /m/approvals | P | Owner, Manager, Accountant | tested |
| F2 | Petty cash & staff advances ledger | /m/finance/petty | P | Owner, Manager, Accountant | implemented |
| F3 | Cash & bank book | /m/finance/book | P | Owner, Accountant | implemented |
| F4 | Credit / debit notes | /m/finance/notes | P | Owner, Manager, Accountant | implemented |
| F5 | Approval matrix settings | Power Panel | T | Owner | implemented |

## Messenger & Notifications (3)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| M1 | Messenger (threads · conversation · attached record) | /m/messenger | P | all | implemented |
| M2 | Compose with internal/external toggle and `#` mentions | inline | S | all | implemented |
| M3 | Helpdesk queues & SLA board; notification centre | /m/messenger/queues | P | Support Agent, Manager, Owner | implemented |

## AI (3)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| A1 | AI dock panel (insights, ask) | dock | T | all | implemented |
| A2 | Knowledge-base review queue | /m/ai/kb | P | Owner, Manager | implemented |
| A3 | Agents console (10 agents, runs, alerts) | /m/ai/agents | P | Owner, Manager | tested |

## Power Panel (14 sections)

| # | Section | Route | Roles | Status |
|---|---|---|---|---|
| K1 | Shells & Skins (Theme Studio) | /m/power/theme | Owner | tested |
| K2 | Animations (motion policy) | /m/power/motion | Owner | tested |
| K3 | Policies & thresholds (sliders + inputs) | /m/power/policies | Owner | implemented |
| K4 | Marketplace fees & tax rules (effective dates) | /m/power/fees | Owner, Accountant | tested |
| K5 | Labels & terminology (EN/UR/Roman) | /m/power/labels | Owner | implemented |
| K6 | Roles, permissions & Hidden Sensitive Fields | /m/power/roles | Owner | implemented |
| K7 | Custom fields | /m/power/fields | Owner | implemented |
| K8 | Columns, saved views & blocks defaults | /m/power/views | Owner | implemented |
| K9 | Modules & channels | /m/power/features | Owner | implemented |
| K10 | Company, branches, terminals & print | /m/power/company | Owner | implemented |
| K11 | AI, bot & agents | /m/power/ai | Owner | implemented |
| K12 | Security & devices | /m/power/security | Owner | implemented |
| K13 | Backup & restore | /m/power/backup | Owner | implemented |
| K14 | Data & seed (wipe demo, re-seed, normalisation) | /m/power/data | Owner | tested |

## Import / Export (3) · Audit (2) · Staff (2)

| # | Surface | Route | Type | Roles | Status |
|---|---|---|---|---|---|
| X1 | Import wizard (5 steps) | /m/import | P | Owner, Manager, Accountant | implemented |
| X2 | Export panel (entity, columns, BOM CSV, presets) | /m/import#export | T | same | implemented |
| X3 | Import batch history & rollback | /m/import#history | T | same | implemented |
| L1 | Audit log (search, entity filter, export) | /m/audit | P | Owner, Manager, Accountant | implemented |
| L2 | Activity drawer for a record | drawer | D | all staff | implemented (dock activity) / planned (per-record drawer) |
| Y1 | Staff users list | /m/users | P | Owner, Manager | implemented |
| Y2 | Staff user form (role, branch, PIN, devices) | drawer | D | Owner | implemented |

## Supplier portal (7) · Field app (6) · Driver app (6)

| # | Surface | Route | Roles | Status |
|---|---|---|---|---|
| SP1 | Supplier dashboard | /vendor | Supplier / Vendor | implemented (preview) |
| SP2 | Pending POs | /vendor/pos | Supplier | implemented (preview) |
| SP3 | PO detail · accept / propose rate or ETA | /vendor/pos/:id | Supplier | implemented |
| SP4 | Dispatch notice (ASN / Bilti) | /vendor/asn | Supplier | implemented |
| SP5 | Invoice upload (OCR) & 3-way match status | /vendor/invoices | Supplier | planned |
| SP6 | Payment status | /vendor/payments | Supplier | planned |
| SP7 | Isolated chat | /vendor/chat | Supplier | implemented |
| FA1 | Route plan | /field | Field Salesman | implemented (preview) |
| FA2 | Van stock + scanner | /field/van | Field Salesman | implemented (preview) |
| FA3 | Quick wholesale order / demand | /field/order | Field Salesman | implemented (preview) |
| FA4 | Khata collection (cash/cheque) | /field/collect | Field Salesman | implemented (preview) |
| FA5 | Bluetooth receipt | /field/receipt | Field Salesman | planned |
| FA6 | Day summary & sync queue | /field/day | Field Salesman | planned |
| DR1 | Route stops | /driver | Delivery Driver | implemented (preview) |
| DR2 | Load scan tally | /driver/load | Delivery Driver | planned |
| DR3 | Stop detail · POD photo + signature | /driver/stop/:id | Delivery Driver | implemented |
| DR4 | COD collection | /driver/cod | Delivery Driver | implemented |
| DR5 | Closing handover | /driver/handover | Delivery Driver | implemented |
| DR6 | Offline queue | /driver/sync | Delivery Driver | planned |

## Storefront SURF-STORE (10) · Customer portal SURF-CUSTOMER (5) · Shared auth (2)

| # | Surface | Route | Status |
|---|---|---|---|
| ST1 | Home | /store | implemented (preview) |
| ST2 | Category listing | /store/c/:cat | planned |
| ST3 | Search results | /store/search | implemented |
| ST4 | Product detail (3-state stock, fitment, alternates) | /store/p/:sku | planned |
| ST5 | My Garage (fitment finder) | /store/garage | planned |
| ST6 | Cart (guest, survives login) | /store/cart | implemented |
| ST7 | Checkout (referral QR, COD/online) | /store/checkout | implemented (COD) |
| ST8 | Order tracking | /store/track/:id | planned |
| ST9 | Return request | /store/return/:id | planned |
| ST10 | Account / login | /store/account | planned |
| CP1 | Customer dashboard | /me | implemented (preview) |
| CP2 | Khata statement | /me/khata | implemented |
| CP3 | Invoices & receipts | /me/invoices | planned |
| CP4 | Digital cards (loyalty, membership, gift) | /me/cards | planned |
| CP5 | Referral & commissions (mechanics) | /me/referral | planned |
| AU1 | Staff login (token, branch, device) | /login | implemented (PIN login) |
| AU2 | Device approval pending | /device-pending | implemented |


## Additions · enterprise-polish cycle (RAW-07/08 · 2026-11-30)
| Screen / surface | Route · access | Status | Evidence |
|---|---|---|---|
| Design System playground (12 sections) | `#/design` · `power.view` | tested | U1, U13, U17 |
| Power Panel → Master data (18 lists) | `#/power` → Master data · Owner (read-only for `power.view`) | tested | U24 |
| Power Panel settings search | `#/power` header | tested | U46 |
| Breadcrumb bar | under the tab strip (desktop) | tested | U37 |
| App switcher (9-dot) | top bar | tested | U38 |
| Rail flyout / hidden-edge reveal | shell | tested | U34 |
| Notification centre v2 (grouped) | bell | tested | U39 |
| KPI quick-view window (Dashboard → Sales) | dashboard | tested | U42 |
| Guided tours (5 scripts) | user menu · Help & Docs → Guided tours | tested | U44 |
| Windowed modal / resizable drawer chrome | every modal & drawer | tested | U10, U11, U18 |
| Confirm dialogs (17 destructive paths) | everywhere | tested | U8, U25, smoke C1 |
| Mobile bottom-sheet menus, anchored FAB | phones | tested | U40 |


## Additions · functional upgrade cycle (RAW-10 · 2026-11-30)
| Screen / surface | Route · access | Status | Evidence |
|---|---|---|---|
| Power Panel → Interaction & feedback | `#/power` | tested | V2, V3, V4 |
| Power Panel → Counter POS | `#/power` | tested | V24 |
| Demand → Unidentified scans | `#/demand?tab=scans` | tested | V21 |
| Item 360° → Alternatives / Replenish tabs, gallery | drawer | tested | V14 |
| POS price-check window, alternatives window, exchange flow | `#/pos` | tested | V16, V20 |
| Image lightbox | everywhere a thumbnail shows | tested | V12 |
| Keyboard shortcuts overlay, How-it-works guides | global | tested | V5 |
