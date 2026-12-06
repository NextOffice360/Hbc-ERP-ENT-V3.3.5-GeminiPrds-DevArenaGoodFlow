/**
 * Application-wide guidance · field explanations (`HELP`) and screen guides (`GUIDES`).
 * Plain Pakistani-shop English; Owner can override wording through Labels & terminology later (keys are stable).
 */
export interface HelpEntry { title: string; body: string }
export const HELP: Record<string, HelpEntry> = {
  'product.sku': { title: 'SKU', body: 'Your own stock code (e.g. FL00000). It never changes after saving — barcodes, OEM numbers and alternates can be added any time.' },
  'product.barcode': { title: 'Barcode(s)', body: 'One or more codes the scanner will read. EAN-13 check digits are validated. If an item has no barcode, print a CODE128 label of the SKU from Studios.' },
  'product.retail': { title: 'Retail price', body: 'Counter price for walk-in customers. Tiers (wholesale, VIP) and channel prices are derived from it unless overridden.' },
  'product.wholesale': { title: 'Wholesale price', body: 'Price for dealers. How the legacy export column is read (list price / wholesale / ignore) is a Power Panel → Data interpretation setting.' },
  'product.cost': { title: 'Cost', body: 'Last purchase cost. With weighted-average costing each goods receipt updates the average that margins and stock value use.' },
  'product.reorder': { title: 'Reorder level', body: 'When available stock (on hand − reserved) falls to this level the item shows as low and the Reorder Agent proposes a purchase.' },
  'product.minOrder': { title: 'Minimum order qty', body: 'Supplier pack / minimum — proposals are rounded up to this quantity.' },
  'product.tax': { title: 'Tax treatment', body: 'Standard, reduced, Third Schedule (tax on MRP), exempt or zero-rated. Only applied when the tax profile is registered.' },
  'product.fitment': { title: 'Fits vehicles', body: 'Vehicle models this part fits. Used for alternatives, customer garage suggestions and search.' },
  'product.alternates': { title: 'Alternates', body: 'Interchangeable SKUs. The counter offers them automatically when this item is out of stock.' },
  'product.tags': { title: 'Tags', body: 'Free labels for grouping and filtering (e.g. fast-mover, winter, promo-2026). Manage the list in Power Panel → Master data.' },
  'product.images': { title: 'Images', body: 'Paste an image URL or upload a photo (resized automatically). Click any image to zoom.' },
  'customer.phone': { title: 'Phone', body: 'The duplicate key for customers and the WhatsApp number for reminders and receipts.' },
  'customer.creditLimit': { title: 'Credit limit', body: 'Maximum khata balance. Rs 0 = cash only. What happens above the limit (block / ask approval / allow) is a Power Panel → Policies setting.' },
  'customer.type': { title: 'Customer type', body: 'Retail, Wholesale Customer / Dealer (wholesale tier), VIP (VIP markup) or Referral Agent / Mechanic (earns commission on referred sales).' },
  'customer.cnic': { title: 'CNIC', body: 'Required on invoices above the policy threshold when the shop is sales-tax registered.' },
  'pos.tier': { title: 'Price tier', body: 'Retail, Wholesale, VIP or Custom. The tier is chosen from the customer type; you can change it per line.' },
  'pos.discount': { title: 'Line discount', body: 'Type an amount (150) or a percentage (10%). Discounts above the policy limit need a Manager PIN; a reason may be required.' },
  'pos.billDiscount': { title: 'Bill discount', body: 'Applied to the whole bill after line discounts; also accepts a percentage.' },
  'pos.promo': { title: 'Promo code', body: 'Code-bound promotions from Marketing apply only when the code is entered.' },
  'pos.referral': { title: 'Mechanic reference', body: 'Referral code of the mechanic who sent the customer — commission is held for the policy days and released from Finance.' },
  'pos.salesperson': { title: 'Salesperson', body: 'Who made the sale; appears on the receipt and in the Z report breakdown.' },
  'pos.priceCheck': { title: 'Price check', body: 'Scan or search without adding to the cart — shows price, stock by branch and alternatives.' },
  'pay.tendered': { title: 'Cash tendered', body: 'What the customer handed over; change is calculated and printed on the receipt.' },
  'pay.khata': { title: 'Khata (credit)', body: 'Puts the amount on the customer\'s account. Needs a named customer and respects the credit limit policy.' },
  'pay.advance': { title: 'Customer advance', body: 'Uses money the customer already deposited (demand advances, credit notes to wallet).' },
  'pay.txn': { title: 'Transaction ID', body: 'Wallet / bank reference. Duplicate IDs are refused when the duplicate guard is on.' },
  'shift.float': { title: 'Opening float', body: 'Cash placed in the drawer at opening, counted by denomination. Expected cash at close = float + cash sales − payouts − drops + float added + recoveries + COD hand-overs.' },
  'shift.blind': { title: 'Blind count', body: 'The cashier counts without seeing the expected amount. A variance beyond the tolerance creates an Owner approval.' },
  'stock.reason': { title: 'Adjustment reason', body: 'Required by policy; reasons are a master list. Every adjustment is a ledger movement with before / after quantities.' },
  'grn.landed': { title: 'Landed cost', body: 'Freight, duty and handling for this receipt, spread over the received units by quantity or by value (policy).' },
  'order.stage': { title: 'Order stage', body: 'New → Verified (reserves stock) → Allocated → In warehouse (pick list) → Packed → Dispatched (needs an open shift) → Delivered. RMA opens a return.' },
  'demand.line': { title: 'Demand line', body: 'An item a customer asked for that is not in stock. Demand notes feed reorder proposals and send arrival alerts.' },
  'table.filters': { title: 'Advanced filters', body: 'Filter any column; filters show as chips and can be saved as a view.' },
  'table.group': { title: 'Grouping', body: 'Right-click a header → Group by. Group rows show counts and Σ totals.' },
  'notif.mute': { title: 'Mute', body: 'Hides this notification type on this device until tomorrow; nothing is deleted.' },
  'theme.lock': { title: 'Owner lock', body: 'Locked tokens cannot be changed by staff on their devices.' },
  'scan.unknown': { title: 'Unknown code', body: 'Not in the catalogue. Create the product with the barcode pre-filled, log it as demand, or match it to an existing item.' },
  'replenish.suggested': { title: 'Suggested quantity', body: 'Cover-days target × daily demand (30/90-day weighted) + safety stock − available − incoming, rounded up to the minimum order quantity.' },
}
export const help = (key: string) => HELP[key]

export interface Guide { id: string; title: string; intro: string; steps: { title: string; body: string }[]; tips?: string[] }
export const GUIDES: Record<string, Guide> = {
  pos: { id: 'pos', title: 'How the counter works', intro: 'Scan or search → cart → payment → receipt. Everything is priced by the engine (tiers, promotions, tax, loyalty) so totals are never stale.', steps: [
    { title: 'Add items', body: 'Scan a barcode, type a SKU or name, or tap a tile / quick key. “3*CODE” adds three. Out-of-stock items are blocked and alternatives are offered.' },
    { title: 'Attach a customer', body: 'F4 or the customer box. The price tier switches to the customer type; khata, advance and points become available.' },
    { title: 'Discounts', body: 'Per line (amount or %) or on the bill. Above the policy limit a Manager PIN is required; a reason can be made mandatory.' },
    { title: 'Charge (F8)', body: 'Split across cash, cards, wallets, Raast, khata, advance or gift card. Change is calculated from the tendered cash.' },
    { title: 'Hold, recall, returns, exchange', body: 'F6 holds the cart, F7 recalls it. Return & Inspection issues a credit note; Exchange turns the credit into payment for the next bill.' },
  ], tips: ['F5 price check · F9 note · F10 quick keys · Del removes the focused line', 'Offline sales get a TMP number and sync later'] },
  shift: { id: 'shift', title: 'Opening and closing the shop', intro: 'The shop gate protects cash: nothing sells, returns, collects or dispatches without an open shift.', steps: [
    { title: 'Open', body: 'Count the float by denomination and open. The gate pill turns green in every tab and window.' },
    { title: 'During the day', body: 'Record petty cash, staff advances, drops to the safe and COD hand-overs — each one changes the expected cash.' },
    { title: 'Close', body: 'Blind count by denomination. The Z report shows sales by method, discounts, returns and the variance; beyond tolerance an Owner approval is created.' },
  ] },
  returns: { id: 'returns', title: 'Return & Inspection', intro: 'A return always produces a credit note; stock and khata update in the same transaction.', steps: [
    { title: 'Find the invoice', body: 'Invoice number, TMP reference or customer. Returns without an invoice are allowed when the policy permits.' },
    { title: 'Choose lines and condition', body: 'Resaleable goes back to the shelf; damaged is written off with the reason.' },
    { title: 'Refund route', body: 'Cash from the drawer, khata credit, customer wallet or gift card. Outside the return window a Manager PIN is needed.' },
  ] },
  products: { id: 'products', title: 'Products & stock', intro: 'One catalogue for counter, wholesale, warehouse and online. Prices, stock per branch, barcodes, images, tags and alternates live on the product.', steps: [
    { title: 'Find', body: 'Search words, filters (chips) and advanced column filters. Right-click headers to sort, group, pin or hide.' },
    { title: 'Act', body: 'Hover a row for quick actions; select rows for bulk edit, labels, transfers. Item 360° has the ledger, channel prices, alternatives and replenishment.' },
    { title: 'Count', body: 'Stock take sessions freeze nothing by default; posting the count writes adjustments with reasons.' },
  ] },
  orders: { id: 'orders', title: 'Order pipeline', intro: 'Every channel lands in one pipeline. Stages enforce stock reservation, picking and the dispatch gate.', steps: [
    { title: 'Verify', body: 'Reserves stock (policy) and moves to Allocated; blocked if stock is short.' },
    { title: 'Warehouse', body: 'Pick lists by rack, scan to pick, mark short, pack & verify.' },
    { title: 'Dispatch & deliver', body: 'Courier, tracking, driver; COD is handed over to the drawer on delivery.' },
  ] },
  purchasing: { id: 'purchasing', title: 'Demand → PO → GRN', intro: 'Demand notes and the Reorder Agent create supplier-grouped drafts; receipts update stock and weighted-average cost.', steps: [
    { title: 'Proposals', body: 'Suggested quantities come from weighted daily demand, lead time, safety stock and cover days (all policies).' },
    { title: 'Send & receive', body: 'Send the PO, record supplier responses, receive good / short / damaged; the supplier bill is created automatically.' },
  ] },
  customers: { id: 'customers', title: 'Customers & khata', intro: 'Credit sales, collections, cheques, statements and reminders — with aging buckets maintained automatically.', steps: [
    { title: 'Collect', body: 'Any method; post-dated cheques go to the PDC register and reduce khata when cleared.' },
    { title: 'Limits', body: 'Credit limits are checked at the counter; the over-limit behaviour is a policy.' },
  ] },
  power: { id: 'power', title: 'Power Panel', intro: 'Every rule is a setting: taxes, thresholds, roles, labels, lists, themes, notifications and input behaviour. Changes apply instantly to every open tab and device.', steps: [
    { title: 'Search', body: 'Type in the search box to find any setting across sections.' },
    { title: 'Master data', body: 'The pick-lists behind every form.' },
    { title: 'Interaction & feedback', body: 'Notifications, number inputs, status colours and help behaviour.' },
  ] },
}
