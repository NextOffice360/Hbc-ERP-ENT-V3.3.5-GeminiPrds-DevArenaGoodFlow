You are a Principal Frontend Architect and Senior Enterprise UI/UX Engineer building the interactive frontend for Haseeb Autos ERP (v3.3.5-SOT).

1. Read the attached specification (haseeb_autos_erp_v3_3_5_requirements_and_user_flow_brief.md) thoroughly before writing any code.

2. Locked Tech Stack & Zero-Rewrite Rules:

Frontend: React 19, TypeScript 5.9 (strict), Vite 8, Tailwind CSS 4.3 (runtime CSS variables), TanStack Table v8, TanStack Query v5, Zod 4, motion (Framer Motion LazyMotion + domAnimation), Dexie 4 (IndexedDB offline + auto-draft), lucide-react, html5-qrcode.

Production Compatibility: Production backend is PHP 8.4 + Laravel 13.x + MariaDB 10.11.19 (OpenAPI 3.1.0), wrapped in Capacitor 8.6 (Mobile) and Tauri 2.12 (Desktop). Isolate all data access behind services/apiClient.ts + Dexie 4 + ErpContext with a swappable preview adapter. Never couple UI components to hardcoded mock arrays.

Open-Source Only: Zero paid UI kits or subscription libraries.

3. Core UX & Design Freedom:

You have full creative freedom on visual styling, spacing, and layout polish—make it feel like a modern desktop/Electron app (Google Workspace, Chrome, Amazon, WhatsApp ergonomics) with zero text clutter ("show, don't tell" via badges, KPI pills, and quick actions).

Required Structural Rules: Movable panels, docks, Chrome-style multi-tabs, WhatsApp-style hover-reveal (⌄ / ⋮) context menus on rows/blocks/cards, Collapse/Expand defaults + Compact View / Expand Context controls, -HBC- Structural Themes × 8 Brandable Skins (Light/Dark), subtle Google/Gemini-style activity-aware edge animations (policy/slider controlled), stateful <ActionButton/> with inline progress, 4-mode trilingual support (<bdi dir="ltr"> + tabular-nums), and plain-English Pakistani terminology only (zero cryptic codes like OW/MG/CA/AC).

4. Execution Order (Start with Milestone 1 Only):
Do not build the entire ERP in one shot. Start with Milestone 1 and wait for my review:

Build the -HBC- Theme/Skin Token Engine (8 skins × Light/Dark + 4 Language Modes + Motion Policy sliders).

Build the Core UI Primitives: DataAwareTable (sticky columns, show/hide columns, saved views, expandable rows, bulk bar, CSV BOM export), SearchableMultiSelect, DedicatedBulkScanner (show/hide toggle + staging grid), QuickViewDrawer (200ms slide-over), ActionGuardModal (Esc + click-outside with unsaved guard), ActionButton (inline progress/preloader), CopyableValue, ContactActionPopover, HoverActionTrigger + BlockContextMenu (⋮), QrBarcodeActionBar, and DirtyStatusBar (Dexie auto-draft).

First, confirm you understand the locked tech stack and rules, list the exact folder/file structure for Milestone 1, and then begin implementation.