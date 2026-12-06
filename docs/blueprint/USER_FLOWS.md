# User Flows · complete journeys with acceptance criteria

Revision 2026-11-30 (updated after Milestones 3–6). Each flow: actor, preconditions, steps (UI → system), exceptions, screens (SCREEN_INVENTORY ids), acceptance, status.

## UF-01 Open the day (shift gate)
Actor: Cashier / Salesman or Manager. Pre: signed in on an approved device; branch selected; no open shift.
1. Top-bar pill shows **Shop Closed**; POS Charge, Adjust, Transfer, Khata collect, Dispatch, GRN post are disabled with the reason "open the shift first".
2. Shift & Shop Gate (G1) → Open Shift (G2) → count denominations → float total → Open.
3. System creates `Shift` (branch, till, opened by), writes audit, flips the pill to **Shop Open**, unblocks actions in all open tabs, API accepts writes for that branch.
Exceptions: previous shift not closed → prompt to close first (Manager); offline → shift opens locally with TMP id, synced later.
Acceptance: before opening, the API rejects a sale with 423; after opening, a sale posts. Status: tested (E2E G1/A11, unit).

## UF-02 Counter sale, retail, cash + wallet split, offline-safe
Actor: Cashier / Salesman. Pre: UF-01.
1. `/` or scan → item appears; camera bulk scan optional (DedicatedBulkScanner) → Add All.
2. Cart line shows **Last sold to this customer** pill when a named customer is selected; alternates via ⋮.
3. Apply promotion / loyalty / gift card / referral code; discount above policy → PIN step-up (P3).
4. Charge → Split payment (P2): Cash 1,000 + EasyPaisa 576 with transaction ID (duplicate-reference guard).
5. Complete → stock deducted, shift totals updated, loyalty earned, receipt (P4) with QR; FBR fiscal number if fiscalization on (queued if offline).
6. Offline: sale saved with `TMP-MAIN-…`, outbox entry, receipt marked provisional; on reconnect the final number is assigned and reprint shows both.
Exceptions: stock insufficient → warning badge with Manager override; customer over credit limit → Khata disabled with reason.
Acceptance: receipt totals equal cart; stock ledger shows one `sale` movement per line; replaying the outbox never duplicates (idempotency key). Status: tested (E2E P1/P2/A12, unit).

## UF-03 Wholesale sale on Khata with PDC
Actor: Cashier / Salesman + Accountant. Pre: dealer with credit limit.
1. Select dealer → tier switches to Wholesale (policy) → lines priced from price list.
2. Payment: Khata (within limit) + Cheque (PDC: number, bank, date).
3. System posts KhataEntry debit, PDC record (status pending), invoice; statement available as styled text.
4. On due date Accountant presents the cheque → Cleared (Khata credit) or Bounced (entry reopened, notification + reminder).
Acceptance: aging buckets move correctly; bounced cheque reopens exactly the original amount. Status: tested (unit).

## UF-04 Hold / park and resume
Actor: Cashier. 1. `F6` parks the cart (HeldBill) → chip list. 2. Serve another customer. 3. Click chip → cart restored; confirm if current cart non-empty. Acceptance: held bills survive reload. Status: implemented.

## UF-05 Return & Inspection (RMA) with credit note and referral clawback
Actor: Support Agent / Manager. Pre: delivered order or completed sale inside the return window.
1. Open Order 360° (O3) or sale → Return & Inspection (O4): per line qty, condition (resaleable / damaged), reason.
2. Post → credit note issued (refund method or Khata credit), resaleable lines restocked (`return` movement), damaged lines to supplier claim queue, referral commission held/clawed back, fiscal credit note if applicable.
Acceptance: no deletion of the original sale; stock and Khata reconcile. Status: tested (unit).

## UF-06 Customer demand → AI PO draft → GRN → WhatsApp arrival
Actors: Cashier (demand), Manager (PO), Warehouse / Storekeeper (GRN).
1. Demand form (E2): catalog lines + unlisted part with vehicle & target price; Bayana advance recorded as liability.
2. Purchasing (U1): select open demands + low stock → ✨ AI bulk draft groups by best supplier (lead time, last cost) → review → Send.
3. GRN (U3): select PO or OCR-scan bill → all lines auto-load → Good / Short / Damaged + photo → Post.
4. System: stock in, incoming down, average cost updated, PO partial/received, linked demands → Arrived, WhatsApp template queued to each waiting customer, supplier bill created for 3-way match.
Acceptance: GRN qty = PO received increment; demand status changes only for lines actually received. Status: implemented (unit covers PO → GRN costing).

## UF-07 Stock adjust / transfer with live math
Actor: Manager / Warehouse. 1. Select rows (bulk bar) → Adjust (I3): Current → Change → New qty & valuation; reason mandatory. 2. Post → row flash, pills refresh, toast "View in Ledger" opens I7 filtered to the ref. Transfer (I4): destination never pre-selected; both-side preview; source cannot go negative. Acceptance: two movements per transfer line; valuation deltas match cost policy. Status: implemented (unit adjust).

## UF-08 Stock take before go-live
Actor: Manager + Storekeeper. 1. Start session (I9) for a branch/zone; freeze? (policy). 2. Scan or type counts (I10), continuous scanner. 3. Variance review: expected vs counted, value impact (Hidden Sensitive Field aware). 4. Post → adjustments with reason "Stock take", session locked, Z-style report. Acceptance: 322 SKUs without opening stock get counts; audit lists session id on every movement. Status: implemented.

## UF-09 Online order through the warehouse (4 steps)
Actors: Manager (hub), Storekeeper, Driver/courier.
1. Order arrives (Daraz sync / storefront) → New → Payment/Credit Verified (COD ok) → Stock Allocated (reserve) → Sent to Warehouse.
2. Pick & Collect (W3): multi-order pick list sorted by rack; scan bin → scan item → tote; short pick alerts Manager (approval).
3. Verify, Pack & Label (W4): re-scan to 100 % (mismatch alert), box & weight, label + packing slip printed.
4. Dispatch & Ship (W5): handover scan to driver/courier → Dispatched (stock deducted, reserved released).
5. Driver app: load tally, POD photo/signature, COD collected → Delivered; handover to cashier.
Acceptance: FulfilmentEvent for every step with user & time; channel status written back. Status: tested (E2E W1, unit).

## UF-10 Field salesman route day (offline)
Actor: Field Salesman. 1. Route plan by city; van stock loaded (transfer to van branch). 2. At dealer: quick order (wholesale prices), collection (cash/cheque) with Bluetooth receipt. 3. Offline all day: TMP numbers, outbox. 4. Evening: sync, cash handover, variance. Acceptance: no data loss across connectivity gaps; duplicates prevented. Status: implemented (preview) / planned (van stock, Bluetooth receipt).

## UF-11 Supplier accepts PO and ships (portal)
Actor: Supplier / Vendor. 1. Portal lists pending POs; accept or propose rate/ETA (creates approval for buyer). 2. Dispatch notice with Bilti number → warehouse Receive queue shows ETA. 3. Upload invoice → OCR → 3-way match → payment status visible. Status: implemented (simulation + portal preview).

## UF-12 Price change with approval and effective date
Actor: Manager proposes, Owner approves. 1. Item 360° → Prices → new retail/wholesale or channel override, effective date. 2. If change > policy % → approval request. 3. On approval, price list version published; history visible; POS uses new price from effective date. Status: implemented.

## UF-13 Marketplace settlement reconciliation
Actor: Accountant. 1. Import Daraz statement CSV (X1 preset). 2. System matches orders, computes expected payout (price − commission − payment fee − tax on fees − withholding − shipping) and flags differences. 3. Post adjustments / disputes. Status: planned.

## UF-14 Khata collection reminder → payment
Actor: Accountant. 1. Reminder schedule (C7) by aging bucket. 2. WhatsApp/SMS template with statement link and Raast QR. 3. Customer pays → collection recorded (C4) with txn id. Status: implemented (manual WhatsApp) / blocked (provider).

## UF-15 Approval with Manager PIN step-up at the counter
Actor: Cashier + Manager. 1. Discount above policy → PIN modal; Manager enters PIN or scans QR badge. 2. Unlock valid 5 minutes; audited. 3. Failed PIN logged as security event. Status: implemented.

## UF-16 Owner morning review
Actor: Owner. 1. Dashboard exception pills (out of stock, anomalies, over-limit Khata, approvals). 2. Click → filtered workspace in a new tab; split view with Khata aging. 3. Resolve approvals from the bell. 4. Receive scheduled WhatsApp brief at 21:30 (policy). Status: tested (E2E dashboard, bell, split).

## UF-17 Import legacy exports
Actor: Owner / Accountant. 1. Choose entity + file (or bundled samples). 2. Map columns (auto) → save preset. 3. Options: update/skip/create, barcode protection, masking. 4. Dry run: row-level issues (blank rows, duplicates, sci-notation, non-numeric). 5. Commit → snapshot → rollback available. Acceptance: F2+F3+F4 import reproduces the seed exactly. Status: implemented.

## UF-18 Device approval and remote lock
Actor: Manager. 1. New device signs in → pending (AU2) → Manager approves in Security. 2. Lost device → Force lock / wipe → next sync clears local data. Status: implemented (approval) / planned (remote wipe).

## UF-19 Backup and restore
Actor: Owner. 1. Schedule nightly encrypted backup to Google Drive. 2. Verify checksum. 3. Guided restore into a fresh install. Status: implemented (local).

## UF-20 Storefront purchase with My Garage and referral
Actor: Customer (anonymous → account). 1. Choose vehicle → catalogue filtered by fitment with honest 3-state stock. 2. Cart survives login. 3. Checkout with mechanic referral QR → order New → tracking page. 4. Self-service return request → RMA. Status: implemented (preview).

## UF-21 Messenger with attached record
Actor: Support Agent. 1. From Order 360° ⋮ → 💬 Discuss → thread with record attached. 2. Amber internal note to warehouse, blue reply to customer. 3. `#ORD-2607` mention opens the order. 4. SLA timer visible in queue. Status: implemented.

## UF-22 Shell workspace personalisation
Actor: any staff. 1. Drag the right dock wider (resize handle) → width persists. 2. Move a dashboard block up → order persists. 3. Open 3 tabs, split two, reload → same tabs and split restored. 4. Pop out a tab → second window follows the record; closing returns it. Acceptance: see APPLICATION_SHELL § Functional acceptance. Status: tested (A1–A6, A10).
