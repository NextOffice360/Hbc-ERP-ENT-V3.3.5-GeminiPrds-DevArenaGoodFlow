import type { TourScript } from '@/components/shared/Tour'

/** Per-screen guided tours (RAW-07 §5). Targets are stable test ids; add `data-tour` attributes for anything new. */
export const TOURS: Record<string, TourScript> = {
  shell: { id: 'shell', title: 'Workspace basics', steps: [
    { target: '[data-testid="rail"], [data-testid="rail-edge"]', title: 'Navigation rail', body: 'Every module lives here, grouped by Daily · Sales · Supply · Money. Collapse to icons or hide it completely (Ctrl+B); drag to reorder, right-click for more.' },
    { target: '[data-testid="tabstrip"]', title: 'Tabs like a code editor', body: 'Ctrl+click or middle-click opens a second tab. Right-click a tab for colours, split view, pop-out and Close all / left / right / saved. Ctrl+Shift+T brings a closed tab back.' },
    { target: '[data-testid="palette-trigger"]', title: 'Search everything', body: 'Type a SKU, phone number, invoice, customer or a setting — Ctrl+K from anywhere. Actions such as “Open the shop” are here too.' },
    { target: '[data-testid="gate-pill"]', title: 'Shop Open / Close gate', body: 'Sales, returns, collections and dispatch stay locked until a shift is opened with a counted float. The pill is live in every tab and window.' },
    { target: '[data-testid="bell"]', title: 'Notifications', body: 'Grouped by type. Each one opens the exact record; approvals can be resolved inline. Snooze or mute a type for the day from its ⋯ menu.' },
    { target: '[data-testid="user-menu"]', title: 'You, your role, your device', body: 'Preview other roles (Owner only), install the app, lock the screen. Permissions and Hidden Sensitive Fields re-evaluate instantly.' },
  ] },
  dashboard: { id: 'dashboard', title: 'Dashboard', steps: [
    { target: '[data-testid="blockgrid-dashboard"] [data-block-id="today"]', title: 'Today at the counter', body: 'Live sales, profit, cash and khata for the open shift. Click a card to drill into the matching list; the ⤢ icon opens a quick view without leaving the dashboard.' },
    { target: '[data-testid="blockgrid-dashboard"] [data-block-id="gate"]', title: 'Shop status', body: 'Open the shop here or from the top bar; expected cash in the drawer updates with every sale and payout.' },
    { target: '[data-testid="blockgrid-dashboard"] [data-block-id="stock"]', title: 'Stock alerts', body: 'Out-of-stock and low items from the live ledger. When there is nothing to show, blocks collapse to a single “all clear” line.' },
    { target: '[data-testid="blockgrid-dashboard"]', title: 'Your layout', body: 'Drag blocks to reorder, dock them into the side panel, hide the ones you never use — it is saved per shell and per device.' },
  ] },
  products: { id: 'products', title: 'Products & Stock', steps: [
    { target: '[data-testid="dat-products"] input.input', title: 'Search the catalogue', body: 'Type any words: name, SKU, barcode, brand or rack — press / from anywhere in the table.' },
    { target: '[data-testid="table-filters"]', title: 'Advanced filters', body: 'Filter by any column (text, pick-list, number range, date range). Filters show as removable chips and can be saved as a view.' },
    { target: '[data-testid="dat-products"] th[data-col="name"]', title: 'Columns you control', body: 'Drag headers to reorder, drag the edge to resize (double-click to auto-fit), right-click a header to sort, group, pin, hide or filter.' },
    { target: '[data-testid="dat-products"] button[aria-label="Table options"]', title: 'Table options', body: 'Wrap text, totals row, Excel-style grid, card layout, CSV export and reset — per table, remembered on this device.' },
    { target: '[data-testid="new-product"]', title: 'New product', body: 'Catalogue fields are pick-lists (lines, categories, brands, units, countries, vehicles) with inline “Add” — no free-text duplicates.' },
  ] },
  pos: { id: 'pos', title: 'Counter POS', steps: [
    { target: '[data-testid="pos-search"]', title: 'Find items fast', body: 'Scan a barcode or type a SKU / name. F6 jumps here, F8 charges.' },
    { target: '[data-testid="cart-total"]', title: 'Live totals', body: 'Tiers, promotions and tax are priced by the engine on every change — never a stale total.' },
    { target: '[data-testid="charge-btn"]', title: 'Take payment', body: 'Split cash, card, wallets, Raast QR, khata or advance. Khata limits and approvals are checked before the receipt prints.' },
  ] },
  power: { id: 'power', title: 'Power Panel', steps: [
    { target: '[data-testid="pp-theme"]', title: 'Shells & skins', body: 'Four structural shells × 19 skins × light/dark, plus every typography, density, radius, border, scrollbar and sound token. Lock any of them for staff.' },
    { target: '[data-testid="pp-masters"]', title: 'Master data', body: 'The pick-lists behind every form: cities, units with conversions, brands, couriers, banks, reasons… add, rename, merge, disable.' },
    { target: '[data-testid="pp-data"]', title: 'Data interpretation', body: 'Hybrid decisions for the legacy export: what “Wholesale” means, zero-price SKUs, MSP variants — switch any time, applied everywhere.' },
  ] },
}
export const tourForRoute = (route: string): TourScript | undefined => TOURS[route]
