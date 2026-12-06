/** Keyboard shortcut registry · single source for the overlay (Ctrl+/ · Shift+?), tooltips and docs. */
export interface Shortcut { keys: string; label: string; context?: string }
export interface ShortcutGroup { id: string; title: string; items: Shortcut[] }
export const SHORTCUTS: ShortcutGroup[] = [
  { id: 'global', title: 'Everywhere', items: [
    { keys: 'Ctrl K · /', label: 'Search anything (command palette)' }, { keys: 'Ctrl /  ·  Shift ?', label: 'This shortcut overlay' }, { keys: 'Ctrl B', label: 'Navigation: expanded → icons → hidden' }, { keys: 'Ctrl .', label: 'Right dock' }, { keys: 'Ctrl \\', label: 'Split view with another tab' }, { keys: 'Esc', label: 'Close the top-most window, menu or selection' }, { keys: 'F11', label: 'Full screen' },
  ] },
  { id: 'tabs', title: 'Tabs', items: [
    { keys: 'Ctrl click · middle click', label: 'Open in a new tab' }, { keys: 'Ctrl Tab · Ctrl PgDn / PgUp', label: 'Next / previous tab' }, { keys: 'Ctrl 1 … 8 · Ctrl 9', label: 'Tab n · last tab (also Alt 1 … 9)' }, { keys: 'Ctrl W', label: 'Close tab' }, { keys: 'Ctrl Shift T', label: 'Reopen closed tab' }, { keys: 'Ctrl Shift F', label: 'Tab search' }, { keys: 'Right-click tab', label: 'Groups, colours, split, pop out, close options' }, { keys: '← →  Home End', label: 'Move focus between tabs (when the strip is focused)' },
  ] },
  { id: 'tables', title: 'Tables', items: [
    { keys: '↑ ↓  PgUp PgDn  Home End', label: 'Move the active row' }, { keys: 'Enter', label: 'Open the active row' }, { keys: 'Space', label: 'Select / unselect the active row' }, { keys: 'Shift click', label: 'Select a range' }, { keys: 'Ctrl A', label: 'Select all visible rows' }, { keys: '← →', label: 'Collapse / expand groups and details' }, { keys: 'Right-click', label: 'Row or header menu' }, { keys: '/', label: 'Focus the table search' },
  ] },
  { id: 'pos', title: 'Counter POS', items: [
    { keys: 'F2', label: 'Quantity of the focused line' }, { keys: 'F3', label: 'Discount of the focused line' }, { keys: 'F4', label: 'Customer' }, { keys: 'F5', label: 'Price check mode' }, { keys: 'F6', label: 'Hold bill' }, { keys: 'F7', label: 'Recall held bills' }, { keys: 'F8', label: 'Charge / pay' }, { keys: 'F9', label: 'Invoice note' }, { keys: 'F10', label: 'Quick keys' }, { keys: 'Del', label: 'Remove the focused line' }, { keys: '3*CODE ⏎', label: 'Scan / type with a quantity prefix' }, { keys: 'Enter', label: 'Add the single match or look up the code' },
  ] },
  { id: 'windows', title: 'Windows & drawers', items: [
    { keys: 'Drag title', label: 'Move' }, { keys: 'Drag edges', label: 'Resize' }, { keys: 'Double-click title', label: 'Maximize / restore' }, { keys: 'Drag drawer edge · ← →', label: 'Resize drawer (double-click resets)' }, { keys: 'Ctrl Enter', label: 'Open as a workspace tab' },
  ] },
  { id: 'nav', title: 'Navigation rail', items: [
    { keys: '↑ ↓  Home End', label: 'Move between modules (when the rail is focused)' }, { keys: 'Enter · Space', label: 'Open' }, { keys: 'Right-click', label: 'New tab, pop out, hide' },
  ] },
]
