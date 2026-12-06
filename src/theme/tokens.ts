import { contrast, darken, ensureContrast, hexToTriplet, isLight, lighten, mix, type Triplet } from '@/lib/color'

/**
 * -HBC- Token Engine v2 · single source of truth for skins, shells, language modes, motion policy and UI tokens.
 * Palettes are RGB triplets ("r g b") so Tailwind utilities can apply opacity modifiers at runtime.
 */
export type BuiltInSkin = 'core-slate' | 'auto-carbon' | 'bazaar-gold' | 'aurora-ai' | 'emerald-ledger' | 'industrial-steel' | 'midnight-pro' | 'minimal-paper' | 'cloud-light' | 'graphite' | 'ocean' | 'lagoon' | 'forest' | 'orchid' | 'rose' | 'fluent-mica' | 'sunrise-amber'
export type Skin = BuiltInSkin | (string & {})
export type Shell = 'core-os' | 'classic-desk' | 'touch-flow' | 'focus-zen'
export type Mode = 'light' | 'dark' | 'system'
export type Lang = 'en' | 'ur' | 'bi' | 'roman'
export type MotionEvent = 'newOrder' | 'stockout' | 'priceAnomaly' | 'aiDraft' | 'approval' | 'syncing' | 'selection'

export interface Palette { bg: string; surface: string; surface2: string; border: string; text: string; muted: string; primary: string; onPrimary: string; accent: string; success: string; warning: string; danger: string; info: string }
export interface SkinDef { id: Skin; name: string; label: string; swatch: string; group: 'classic' | 'palette' | 'custom'; light: Palette; dark: Palette }
export interface ShellDef { id: Shell; name: string; label: string; description: string; radius: number; rowH: number; tap: number; railW: number; fontScale: number; shadow: string; shadowLg: string }
/** Transition timing keys (ms at 100 % speed). The Speed slider multiplies all of them; reduced motion zeroes them. */
export type TimingKey = 'drawer' | 'modal' | 'menu' | 'panel' | 'collapse' | 'offcanvas' | 'scale' | 'toast'
export const MOTION_TIMINGS: { id: TimingKey; label: string; hint: string; def: number }[] = [
  { id: 'drawer', label: 'Drawers', hint: 'Record drawers / side sheets sliding in', def: 220 }, { id: 'modal', label: 'Modals & windows', hint: 'Dialogs, windowed modals, confirmations', def: 200 },
  { id: 'menu', label: 'Dropdowns & menus', hint: 'Selects, popovers, context menus, tooltips', def: 140 }, { id: 'panel', label: 'Panels & cards', hint: 'Dock panels, block moves, generic transitions', def: 180 },
  { id: 'collapse', label: 'Expand / collapse', hint: 'Blocks and sections folding', def: 180 }, { id: 'offcanvas', label: 'Off-canvas & sheets', hint: 'Phone navigation drawer, bottom sheets, keypad', def: 240 },
  { id: 'scale', label: 'Scale & fade', hint: 'Backdrops, pop-ins, small scale effects', def: 160 }, { id: 'toast', label: 'Toasts', hint: 'Notifications entering and leaving', def: 160 },
]
export const DEFAULT_TIMINGS: Record<TimingKey, number> = Object.fromEntries(MOTION_TIMINGS.map((t) => [t.id, t.def])) as Record<TimingKey, number>
export interface MotionPolicy { intensity: number; speed: number; respectReducedMotion: boolean; events: Record<MotionEvent, boolean>; timings?: Partial<Record<TimingKey, number>> }
/** Effective milliseconds for every timing key after the Speed multiplier (100 % = configured value; 200 % = half the time). */
export const MAX_TIMING_MS = 2000
export function effectiveTimings(m: MotionPolicy): Record<TimingKey, number> { const speed = Number.isFinite(m.speed) && m.speed > 0 ? m.speed : 100; const mult = 100 / Math.max(20, Math.min(300, speed)); const t = { ...DEFAULT_TIMINGS, ...(m.timings ?? {}) }; return Object.fromEntries(MOTION_TIMINGS.map((k) => { const raw = Number(t[k.id]); const base = Number.isFinite(raw) ? Math.max(0, raw) : k.def; return [k.id, Math.min(MAX_TIMING_MS, Math.round(base * mult))] })) as Record<TimingKey, number> }

/** Device-level visual tokens (Owner can set defaults and lock any of them in Power Panel → Shells & skins). */
export interface UiTokens {
  font: 'inter' | 'system' | 'urdu-first'
  fontSize: number
  /** Smallest text the app may render (px). Labels, chips, hints and table headers never go below it. */
  minText: number
  /** Body weight: regular 400 or a slightly heavier 450 for low-contrast screens. */
  textWeight: 'regular' | 'medium'
  typeScale: 'compact' | 'default' | 'relaxed'
  density: 'compact' | 'cozy' | 'comfortable'
  radius: 'sharp' | 'soft' | 'round' | 'pill'
  borderWidth: 1 | 1.5 | 2
  elevation: 'flat' | 'soft' | 'elevated'
  scrollbar: 'thin' | 'overlay' | 'classic'
  focusRing: 'subtle' | 'strong'
  buttonShape: 'rounded' | 'square' | 'pill'
  cardStyle: 'outlined' | 'elevated' | 'flat'
  tableGrid: 'lines' | 'zebra' | 'excel' | 'minimal'
  iconSize: 'sm' | 'md' | 'lg'
  labelStyle: 'top' | 'floating'
  acrylic: boolean
  sounds: 'off' | 'subtle'
  /* ── v3 (RAW-15): every visual property below used to be hardcoded in CSS ── */
  /** Border colour strength: subtle (60 %), normal, strong (mixed towards text). */
  borderTone: 'subtle' | 'normal' | 'strong'
  /** Shadow opacity multiplier 0–100 for cards, flyouts, windows (0 = no shadows at all). */
  shadowStrength: number
  /** Keyboard focus indicator colour. */
  focusColor: 'primary' | 'accent' | 'text' | 'warning'
  /** Focus indicator style: soft ring (border + halo) or solid outline. */
  focusStyle: 'ring' | 'outline'
  /** Hover tint strength 0–100 for buttons, rows and menu items. */
  hoverStrength: number
  /** Colour used for selected rows, tabs, segmented controls and chips. */
  selectedTone: 'primary' | 'accent'
  /** Opacity of disabled controls (30–70 %). */
  disabledOpacity: number
  /** Button visual weight: flat (no border, no shadow), soft (border, no shadow), raised (shadow). */
  buttonWeight: 'flat' | 'soft' | 'raised'
  /** Input treatment: outlined, filled (tinted background) or underlined. */
  inputStyle: 'outlined' | 'filled' | 'underlined'
  /** How far secondary surfaces (panels, table heads, hover) sit from the page background. */
  surfaceTint: 'none' | 'subtle' | 'strong'
  /** Page background treatment. */
  bgGradient: 'none' | 'soft' | 'vivid'
  /** Spacing multiplier for page padding and section gaps. */
  spaceScale: 'tight' | 'normal' | 'roomy'
  /** Table header treatment. */
  tableHead: 'muted' | 'bold' | 'filled'
  /** Block headers and table heads stay visible while their container scrolls. */
  stickyHeaders: boolean
  /** Width (px) below which the phone layout is used (bottom navigation, sheets, one card per row). */
  mobileBreakpoint: number
}
export interface ThemePrefs { skin: Skin; shell: Shell; mode: Mode; lang: Lang; motion: MotionPolicy; ui: UiTokens }

const p = (bg: string, surface: string, surface2: string, border: string, text: string, muted: string, primary: string, onPrimary: string, accent: string, success: string, warning: string, danger: string, info: string): Palette =>
  ({ bg, surface, surface2, border, text, muted, primary, onPrimary, accent, success, warning, danger, info })

export const SKINS: Record<BuiltInSkin, SkinDef> = {
  'core-slate': { id: 'core-slate', name: '-HBC-Core-Slate', label: 'Core Slate', swatch: '#2563eb', group: 'classic',
    light: p('241 245 249', '255 255 255', '248 250 252', '203 213 225', '15 23 42', '71 85 105', '37 99 235', '255 255 255', '2 132 199', '22 163 74', '217 119 6', '220 38 38', '37 99 235'),
    dark: p('11 17 32', '17 24 39', '30 41 59', '51 65 85', '226 232 240', '148 163 184', '96 165 250', '7 12 24', '56 189 248', '74 222 128', '251 191 36', '248 113 113', '96 165 250') },
  'auto-carbon': { id: 'auto-carbon', name: '-HBC-Auto-Carbon', label: 'Auto Carbon', swatch: '#ea580c', group: 'classic',
    light: p('244 244 245', '255 255 255', '250 250 250', '212 212 216', '24 24 27', '82 82 91', '194 65 12', '255 255 255', '220 38 38', '22 163 74', '161 98 7', '185 28 28', '37 99 235'),
    dark: p('9 9 11', '24 24 27', '39 39 42', '63 63 70', '244 244 245', '161 161 170', '249 115 22', '24 24 27', '248 113 113', '74 222 128', '250 204 21', '248 113 113', '96 165 250') },
  'bazaar-gold': { id: 'bazaar-gold', name: '-HBC-Bazaar-Gold', label: 'Bazaar Gold', swatch: '#a16207', group: 'classic',
    light: p('250 245 235', '255 253 248', '247 240 226', '220 205 176', '53 39 20', '104 84 56', '161 98 7', '255 251 235', '180 83 9', '21 128 61', '180 83 9', '185 28 28', '29 78 216'),
    dark: p('28 21 12', '41 31 18', '58 45 27', '92 72 44', '250 240 220', '196 174 138', '250 204 21', '41 31 18', '251 146 60', '134 239 172', '253 186 116', '252 165 165', '147 197 253') },
  'aurora-ai': { id: 'aurora-ai', name: '-HBC-Aurora-AI', label: 'Aurora AI', swatch: '#7c3aed', group: 'classic',
    light: p('245 243 255', '255 255 255', '250 248 255', '214 204 240', '30 27 50', '98 88 128', '124 58 237', '255 255 255', '219 39 119', '5 150 105', '180 83 9', '225 29 72', '79 70 229'),
    dark: p('14 10 30', '24 18 46', '38 30 66', '64 52 104', '237 233 254', '167 153 205', '167 139 250', '20 14 40', '244 114 182', '52 211 153', '251 191 36', '251 113 133', '129 140 248') },
  'emerald-ledger': { id: 'emerald-ledger', name: '-HBC-Emerald-Ledger', label: 'Emerald Ledger', swatch: '#059669', group: 'classic',
    light: p('244 247 245', '255 255 255', '247 250 248', '214 226 219', '20 36 28', '90 110 100', '4 120 87', '255 255 255', '13 148 136', '22 163 74', '217 119 6', '220 38 38', '2 132 199'),
    dark: p('7 20 14', '14 32 24', '22 48 36', '40 78 60', '220 240 228', '140 175 155', '52 211 153', '7 20 14', '45 212 191', '74 222 128', '251 191 36', '248 113 113', '56 189 248') },
  'industrial-steel': { id: 'industrial-steel', name: '-HBC-Industrial-Steel', label: 'Industrial Steel', swatch: '#334155', group: 'classic',
    light: p('236 239 242', '255 255 255', '243 245 247', '207 214 222', '28 35 44', '94 106 120', '51 65 85', '255 255 255', '2 132 199', '21 128 61', '180 83 9', '185 28 28', '3 105 161'),
    dark: p('20 24 29', '30 36 43', '42 50 60', '66 78 92', '226 232 240', '148 163 184', '148 163 184', '20 24 29', '56 189 248', '74 222 128', '251 191 36', '248 113 113', '56 189 248') },
  'midnight-pro': { id: 'midnight-pro', name: '-HBC-Midnight-Pro', label: 'Midnight Pro', swatch: '#0e7490', group: 'classic',
    light: p('238 242 250', '255 255 255', '245 247 252', '214 222 238', '16 24 48', '96 108 140', '14 116 144', '255 255 255', '8 145 178', '21 128 61', '180 83 9', '190 24 93', '29 78 216'),
    dark: p('6 9 20', '11 16 33', '20 27 50', '36 46 80', '224 231 255', '132 146 190', '56 189 248', '6 9 20', '34 211 238', '74 222 128', '251 191 36', '251 113 133', '96 165 250') },
  'minimal-paper': { id: 'minimal-paper', name: '-HBC-Minimal-Paper', label: 'Minimal Paper', swatch: '#1c1917', group: 'classic',
    light: p('250 250 249', '255 255 255', '245 245 244', '214 211 209', '28 25 23', '87 83 78', '28 25 23', '255 255 255', '68 64 60', '21 128 61', '161 98 7', '185 28 28', '29 78 216'),
    dark: p('28 25 23', '41 37 36', '56 51 49', '87 83 78', '245 245 244', '168 162 158', '245 245 244', '28 25 23', '214 211 209', '134 239 172', '253 224 71', '252 165 165', '147 197 253') },
  /* ── Palette-derived premium skins (Owner's ramps, docs/references/palettes.md) ── */
  'cloud-light': { id: 'cloud-light', name: '-HBC-Cloud', label: 'Cloud (neutral + light blue)', swatch: '#0288d1', group: 'palette',
    light: p('240 240 240', '255 255 255', '247 247 247', '208 208 208', '31 31 31', '90 90 90', '1 97 155', '255 255 255', '2 119 189', '46 125 92', '161 98 7', '216 27 96', '2 136 209'),
    dark: p('17 17 17', '28 28 28', '38 38 38', '64 64 64', '240 240 240', '158 158 158', '79 195 247', '10 20 30', '41 182 246', '107 191 138', '255 238 88', '240 98 146', '129 212 250') },
  'graphite': { id: 'graphite', name: '-HBC-Graphite', label: 'Graphite (greys + blue-grey)', swatch: '#455a64', group: 'palette',
    light: p('245 245 245', '255 255 255', '238 238 238', '208 208 208', '33 33 33', '92 92 92', '69 90 100', '255 255 255', '120 144 156', '46 125 92', '180 83 9', '198 40 40', '2 136 209'),
    dark: p('18 18 18', '30 30 30', '42 42 42', '58 58 58', '238 238 238', '158 158 158', '144 164 174', '17 17 17', '176 190 197', '107 191 138', '255 238 88', '240 98 146', '129 212 250') },
  'ocean': { id: 'ocean', name: '-HBC-Ocean', label: 'Ocean (blue)', swatch: '#0288d1', group: 'palette',
    light: p('241 248 253', '255 255 255', '227 243 253', '190 218 236', '13 40 60', '66 95 116', '1 102 165', '255 255 255', '2 119 189', '46 125 92', '180 83 9', '216 27 96', '2 136 209'),
    dark: p('7 22 36', '12 33 52', '19 46 70', '35 70 100', '226 240 250', '140 170 195', '79 195 247', '5 25 40', '129 212 250', '107 191 138', '255 238 88', '244 143 177', '129 212 250') },
  'lagoon': { id: 'lagoon', name: '-HBC-Lagoon', label: 'Lagoon (cyan)', swatch: '#00838f', group: 'palette',
    light: p('236 249 251', '255 255 255', '224 247 250', '166 214 222', '10 45 50', '64 98 103', '0 105 115', '255 255 255', '0 131 143', '46 125 92', '180 83 9', '216 27 96', '2 136 209'),
    dark: p('6 28 32', '10 40 46', '16 56 64', '30 85 95', '224 247 250', '128 190 200', '77 208 225', '5 30 35', '128 222 234', '107 191 138', '255 238 88', '244 143 177', '129 212 250') },
  'forest': { id: 'forest', name: '-HBC-Forest', label: 'Forest (green)', swatch: '#1b5e3a', group: 'palette',
    light: p('240 247 243', '255 255 255', '232 243 237', '200 224 210', '18 40 30', '75 110 90', '27 94 58', '255 255 255', '46 125 92', '46 125 92', '180 83 9', '198 40 40', '2 136 209'),
    dark: p('10 24 18', '16 36 27', '24 52 40', '42 84 64', '226 242 232', '140 180 158', '107 191 138', '8 30 20', '168 213 186', '107 191 138', '255 238 88', '244 143 177', '129 212 250') },
  'orchid': { id: 'orchid', name: '-HBC-Orchid', label: 'Orchid (purple)', swatch: '#7b1fa2', group: 'palette',
    light: p('247 242 249', '255 255 255', '241 232 245', '225 190 231', '40 20 50', '110 85 120', '123 31 162', '255 255 255', '171 71 188', '46 125 92', '180 83 9', '216 27 96', '2 136 209'),
    dark: p('22 12 30', '34 20 46', '48 30 64', '78 50 100', '240 230 246', '180 150 200', '206 147 216', '30 10 40', '171 71 188', '107 191 138', '255 238 88', '244 143 177', '129 212 250') },
  'rose': { id: 'rose', name: '-HBC-Rose', label: 'Rose (pink)', swatch: '#d81b60', group: 'palette',
    light: p('253 243 246', '255 255 255', '252 228 236', '240 190 205', '60 20 35', '130 80 100', '216 27 96', '255 255 255', '236 64 122', '46 125 92', '180 83 9', '183 28 28', '2 136 209'),
    dark: p('30 12 20', '44 18 30', '62 26 42', '96 44 66', '252 232 240', '210 150 175', '244 143 177', '40 10 25', '240 98 146', '107 191 138', '255 238 88', '244 143 177', '129 212 250') },
  'fluent-mica': { id: 'fluent-mica', name: '-HBC-Fluent-Mica', label: 'Fluent Mica (Windows 11)', swatch: '#0067c0', group: 'palette',
    light: p('243 243 243', '255 255 255', '249 249 249', '212 212 212', '27 27 27', '92 92 92', '0 103 192', '255 255 255', '0 120 212', '15 123 15', '157 93 0', '196 43 28', '0 103 192'),
    dark: p('32 32 32', '43 43 43', '51 51 51', '66 66 66', '255 255 255', '160 160 160', '96 205 255', '0 0 0', '76 194 255', '108 203 94', '252 225 0', '255 153 164', '96 205 255') },
  'sunrise-amber': { id: 'sunrise-amber', name: '-HBC-Sunrise-Amber', label: 'Sunrise Amber (warm neutral + yellow)', swatch: '#a16207', group: 'palette',
    light: p('253 251 240', '255 255 255', '252 247 225', '232 220 176', '45 35 10', '110 95 52', '161 98 7', '255 255 255', '161 98 7', '46 125 92', '180 83 9', '198 40 40', '2 136 209'),
    dark: p('26 22 10', '38 32 14', '54 46 20', '90 76 34', '255 249 196', '200 184 120', '255 238 88', '40 32 0', '253 216 53', '107 191 138', '255 238 88', '244 143 177', '129 212 250') },
}
export const SKIN_IDS = Object.keys(SKINS) as BuiltInSkin[]

export const SHELLS: Record<Shell, ShellDef> = {
  'core-os': { id: 'core-os', name: '-HBC-Core-OS', label: 'Core OS', description: 'Desktop / Electron feel · multi-tab · dockable panels', radius: 8, rowH: 40, tap: 36, railW: 232, fontScale: 1, shadow: '0 1px 2px rgb(0 0 0 / 0.08), 0 1px 1px rgb(0 0 0 / 0.04)', shadowLg: '0 18px 48px rgb(0 0 0 / 0.28)' },
  'classic-desk': { id: 'classic-desk', name: '-HBC-Classic-Desk', label: 'Classic Desk', description: 'High-density keyboard-first wholesale / accounting counter', radius: 3, rowH: 30, tap: 28, railW: 200, fontScale: 0.94, shadow: 'none', shadowLg: '0 8px 24px rgb(0 0 0 / 0.3)' },
  'touch-flow': { id: 'touch-flow', name: '-HBC-Touch-Flow', label: 'Touch Flow', description: '44px thumb-friendly guided POS / warehouse floor', radius: 14, rowH: 54, tap: 44, railW: 248, fontScale: 1.04, shadow: '0 1px 2px rgb(0 0 0 / 0.08)', shadowLg: '0 18px 48px rgb(0 0 0 / 0.28)' },
  'focus-zen': { id: 'focus-zen', name: '-HBC-Focus-Zen', label: 'Focus Zen', description: 'Minimal-chrome executive analytics & summaries', radius: 16, rowH: 46, tap: 40, railW: 220, fontScale: 1, shadow: 'none', shadowLg: '0 12px 32px rgb(0 0 0 / 0.18)' },
}
export const SHELL_IDS = Object.keys(SHELLS) as Shell[]

export const LANGS: { id: Lang; label: string; native: string; dir: 'ltr' | 'rtl' }[] = [
  { id: 'en', label: 'English', native: 'English', dir: 'ltr' },
  { id: 'ur', label: 'Urdu (Nastaliq, RTL)', native: 'اردو', dir: 'rtl' },
  { id: 'bi', label: 'English + Urdu', native: 'English · اردو', dir: 'ltr' },
  { id: 'roman', label: 'Roman Urdu', native: 'Roman Urdu', dir: 'ltr' },
]
export const MOTION_EVENTS: { id: MotionEvent; label: string }[] = [
  { id: 'newOrder', label: 'New order / sale' }, { id: 'stockout', label: 'Stock-out' }, { id: 'priceAnomaly', label: 'Price anomaly' }, { id: 'aiDraft', label: 'AI draft ready' },
  { id: 'approval', label: 'Approval waiting' }, { id: 'syncing', label: 'Syncing / offline queue' }, { id: 'selection', label: 'Bulk selection bar' },
]
export const DEFAULT_MOTION: MotionPolicy = { intensity: 60, speed: 100, respectReducedMotion: true, events: { newOrder: true, stockout: true, priceAnomaly: true, aiDraft: true, approval: true, syncing: true, selection: true }, timings: { ...DEFAULT_TIMINGS } }
export const DEFAULT_UI: UiTokens = { font: 'inter', fontSize: 13.5, minText: 11.5, textWeight: 'regular', typeScale: 'default', density: 'cozy', radius: 'soft', borderWidth: 1, elevation: 'soft', scrollbar: 'thin', focusRing: 'subtle', buttonShape: 'rounded', cardStyle: 'outlined', tableGrid: 'lines', iconSize: 'md', labelStyle: 'top', acrylic: false, sounds: 'off', borderTone: 'normal', shadowStrength: 60, focusColor: 'primary', focusStyle: 'ring', hoverStrength: 50, selectedTone: 'primary', disabledOpacity: 50, buttonWeight: 'soft', inputStyle: 'outlined', surfaceTint: 'subtle', bgGradient: 'none', spaceScale: 'normal', tableHead: 'muted', stickyHeaders: true, mobileBreakpoint: 767 }
export const DEFAULT_THEME: ThemePrefs = { skin: 'core-slate', shell: 'core-os', mode: 'dark', lang: 'en', motion: DEFAULT_MOTION, ui: DEFAULT_UI }

/** Human labels + descriptions for every UI token (Theme Studio, Design System, Power Panel). */
export const UI_TOKEN_META: Record<keyof UiTokens, { label: string; hint: string; options?: { value: string; label: string }[] }> = {
  font: { label: 'Font family', hint: 'Inter (bundled, variable) · System UI (Segoe/Roboto/SF) · Urdu-first (Nastaliq for every label)', options: [{ value: 'inter', label: 'Inter' }, { value: 'system', label: 'System UI' }, { value: 'urdu-first', label: 'Urdu-first' }] },
  fontSize: { label: 'Base font size', hint: 'Pixel size of body text before the shell scale (12–16)' },
  minText: { label: 'Smallest text', hint: 'Floor for labels, chips, hints and table headers (10–14 px). Nothing in the app renders smaller.' },
  textWeight: { label: 'Text weight', hint: 'Regular (400) or slightly heavier (450) body text for low-contrast counters and bright shops', options: [{ value: 'regular', label: 'Regular' }, { value: 'medium', label: 'Slightly bolder' }] },
  typeScale: { label: 'Type scale', hint: 'Ratio between heading levels', options: [{ value: 'compact', label: 'Compact 1.125' }, { value: 'default', label: 'Default 1.2' }, { value: 'relaxed', label: 'Relaxed 1.25' }] },
  density: { label: 'Density', hint: 'Control heights, row heights and spacing unit', options: [{ value: 'compact', label: 'Compact' }, { value: 'cozy', label: 'Cozy' }, { value: 'comfortable', label: 'Comfortable' }] },
  radius: { label: 'Corner radius', hint: 'Scales the shell radius for cards, inputs and menus', options: [{ value: 'sharp', label: 'Sharp' }, { value: 'soft', label: 'Soft' }, { value: 'round', label: 'Round' }, { value: 'pill', label: 'Pill' }] },
  borderWidth: { label: 'Border width', hint: 'Hairline thickness for cards, inputs and separators', options: [{ value: '1', label: '1 px' }, { value: '1.5', label: '1.5 px' }, { value: '2', label: '2 px' }] },
  elevation: { label: 'Elevation', hint: 'Shadow depth for cards and flyouts', options: [{ value: 'flat', label: 'Flat' }, { value: 'soft', label: 'Soft' }, { value: 'elevated', label: 'Elevated' }] },
  scrollbar: { label: 'Scrollbars', hint: 'Thin low-contrast (expands on hover) · Overlay (only on hover) · Classic', options: [{ value: 'thin', label: 'Thin' }, { value: 'overlay', label: 'Overlay' }, { value: 'classic', label: 'Classic' }] },
  focusRing: { label: 'Focus ring', hint: 'Keyboard focus indicator thickness', options: [{ value: 'subtle', label: 'Subtle 2 px' }, { value: 'strong', label: 'Strong 3 px' }] },
  buttonShape: { label: 'Button shape', hint: '', options: [{ value: 'rounded', label: 'Rounded' }, { value: 'square', label: 'Square' }, { value: 'pill', label: 'Pill' }] },
  cardStyle: { label: 'Card style', hint: '', options: [{ value: 'outlined', label: 'Outlined' }, { value: 'elevated', label: 'Elevated' }, { value: 'flat', label: 'Flat' }] },
  tableGrid: { label: 'Table grid', hint: 'Row separators only · zebra rows · Excel-style cell grid · minimal', options: [{ value: 'lines', label: 'Lines' }, { value: 'zebra', label: 'Zebra' }, { value: 'excel', label: 'Excel grid' }, { value: 'minimal', label: 'Minimal' }] },
  iconSize: { label: 'Icon size', hint: '', options: [{ value: 'sm', label: 'Small 14' }, { value: 'md', label: 'Medium 16' }, { value: 'lg', label: 'Large 18' }] },
  labelStyle: { label: 'Field labels', hint: 'Label above the field or floating inside it', options: [{ value: 'top', label: 'Above' }, { value: 'floating', label: 'Floating' }] },
  acrylic: { label: 'Translucent flyouts (acrylic)', hint: 'Blurred, semi-transparent menus and popovers (Windows 11 style)' },
  sounds: { label: 'Feedback sounds', hint: 'Quiet synthesised tones on success, error and scan', options: [{ value: 'off', label: 'Off' }, { value: 'subtle', label: 'Subtle' }] },
  borderTone: { label: 'Border strength', hint: 'How visible hairlines, card and input borders are', options: [{ value: 'subtle', label: 'Subtle' }, { value: 'normal', label: 'Normal' }, { value: 'strong', label: 'Strong' }] },
  shadowStrength: { label: 'Shadow strength', hint: '0 % removes every shadow; 100 % is the deepest' },
  focusColor: { label: 'Focus colour', hint: 'Keyboard focus indicator', options: [{ value: 'primary', label: 'Primary' }, { value: 'accent', label: 'Accent' }, { value: 'text', label: 'Text' }, { value: 'warning', label: 'Warning' }] },
  focusStyle: { label: 'Focus style', hint: 'Soft ring (border + halo) or solid outline', options: [{ value: 'ring', label: 'Ring' }, { value: 'outline', label: 'Outline' }] },
  hoverStrength: { label: 'Hover tint', hint: 'Strength of the hover background on buttons, rows and menu items' },
  selectedTone: { label: 'Selection colour', hint: 'Selected rows, tabs, segmented controls', options: [{ value: 'primary', label: 'Primary' }, { value: 'accent', label: 'Accent' }] },
  disabledOpacity: { label: 'Disabled opacity', hint: 'How faded disabled buttons and fields look (30–70 %)' },
  buttonWeight: { label: 'Button weight', hint: 'Flat · Soft (border, no shadow) · Raised (shadow)', options: [{ value: 'flat', label: 'Flat' }, { value: 'soft', label: 'Soft' }, { value: 'raised', label: 'Raised' }] },
  inputStyle: { label: 'Input style', hint: 'Outlined · Filled · Underlined', options: [{ value: 'outlined', label: 'Outlined' }, { value: 'filled', label: 'Filled' }, { value: 'underlined', label: 'Underlined' }] },
  surfaceTint: { label: 'Surface contrast', hint: 'Distance between panels / table heads and the page background', options: [{ value: 'none', label: 'Flat' }, { value: 'subtle', label: 'Subtle' }, { value: 'strong', label: 'Strong' }] },
  bgGradient: { label: 'Background', hint: 'Plain, soft brand tint or vivid gradient behind the workspace', options: [{ value: 'none', label: 'Plain' }, { value: 'soft', label: 'Soft tint' }, { value: 'vivid', label: 'Vivid' }] },
  spaceScale: { label: 'Spacing', hint: 'Page padding and gaps between sections', options: [{ value: 'tight', label: 'Tight' }, { value: 'normal', label: 'Normal' }, { value: 'roomy', label: 'Roomy' }] },
  tableHead: { label: 'Table header', hint: 'Muted caps · Bold · Filled band', options: [{ value: 'muted', label: 'Muted' }, { value: 'bold', label: 'Bold' }, { value: 'filled', label: 'Filled' }] },
  stickyHeaders: { label: 'Sticky headers', hint: 'Block titles and table heads stay visible while the content scrolls' },
  mobileBreakpoint: { label: 'Phone layout below', hint: 'Width in px under which the phone navigation, sheets and one-column cards are used (default 767)' },
}

const TYPE_RATIO = { compact: 1.125, default: 1.2, relaxed: 1.25 } as const
const DENSITY = { compact: { space: 3, tap: -6, row: -8 }, cozy: { space: 4, tap: 0, row: 0 }, comfortable: { space: 5, tap: 6, row: 8 } } as const
const RADIUS = { sharp: 0.35, soft: 1, round: 1.5, pill: 2.2 } as const
const FONT = { inter: '"Inter Variable", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif', system: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif', 'urdu-first': '"Noto Nastaliq Urdu", "Inter Variable", ui-sans-serif, serif' } as const

/**
 * Type scale with a floor: every step is `body × ratio` but never below `minText` (the Owner's "smallest text").
 * Tailwind's text-2xs … text-2xl utilities resolve to these variables (src/index.css @theme), so one setting moves every label.
 */
export function typeVars(body: number, minText: number, ratio: number): Record<string, string> {
  const px = (v: number) => `${(Math.round(v * 100) / 100)}px`
  const floor = (v: number, extra = 0) => Math.max(minText + extra, v)
  return {
    '--hbc-type-2xs': px(floor(body * 0.85)), '--hbc-type-xs': px(floor(body * 0.92, 0.75)), '--hbc-type-sm': px(floor(body * 0.96, 1.25)),
    '--hbc-type-md': px(floor(body, 1.5)), '--hbc-type-base': px(floor(body * 1.04, 2)), '--hbc-type-lg': px(body * 1.15), '--hbc-type-h3': px(body * 1.3),
    '--hbc-type-xl': px(body * ratio * ratio), '--hbc-type-2xl': px(body * ratio ** 3), '--hbc-type-3xl': px(body * ratio ** 4),
  }
}
/** Flatten palette + shell + motion + ui tokens into the --hbc-* variable map applied on <html>. */
export function toCssVars(palette: Palette, shell: ShellDef, motion: MotionPolicy, ui: UiTokens = DEFAULT_UI): Record<string, string> {
  const d = DENSITY[ui.density]; const r = TYPE_RATIO[ui.typeScale]; const base = ui.fontSize
  const radius = Math.max(2, Math.round(shell.radius * RADIUS[ui.radius] * 10) / 10)
  const k = Math.max(0, Math.min(1.7, (ui.shadowStrength ?? 60) / 60)) // 60 % = the classic shell depth, 0 % = none, 100 % ≈ 1.7×
  const scale = (css: string) => (k === 0 ? 'none' : css.replace(/\/ (0?\.\d+)\)/g, (_m, a: string) => `/ ${Math.min(0.6, Math.round(Number(a) * k * 100) / 100)})`))
  const shadow = ui.elevation === 'flat' ? 'none' : scale(ui.elevation === 'elevated' ? '0 2px 6px rgb(0 0 0 / 0.14), 0 1px 2px rgb(0 0 0 / 0.08)' : shell.shadow)
  const shadowLg = scale(ui.elevation === 'flat' ? '0 8px 24px rgb(0 0 0 / 0.14)' : ui.elevation === 'elevated' ? '0 24px 64px rgb(0 0 0 / 0.36)' : shell.shadowLg)
  return {
    '--hbc-bg': palette.bg, '--hbc-surface': palette.surface, '--hbc-surface-2': tintSurface2(palette, ui), '--hbc-border': palette.border, '--hbc-text': palette.text, '--hbc-muted': palette.muted,
    '--hbc-primary': palette.primary, '--hbc-on-primary': palette.onPrimary, '--hbc-accent': palette.accent, '--hbc-success': palette.success, '--hbc-warning': palette.warning, '--hbc-danger': palette.danger, '--hbc-info': palette.info,
    '--hbc-radius': `${radius}px`, '--hbc-row-h': `${shell.rowH + d.row}px`, '--hbc-tap': `${shell.tap + d.tap}px`, '--hbc-rail-w': `${shell.railW}px`, '--hbc-font-scale': String(shell.fontScale),
    '--hbc-shadow': shadow, '--hbc-shadow-lg': shadowLg,
    '--hbc-anim-intensity': String(Math.max(0, Math.min(1, motion.intensity / 100))), '--hbc-anim-speed': String(Math.max(0.2, Math.min(3, motion.speed / 100))),
    ...Object.fromEntries(Object.entries(effectiveTimings(motion)).map(([k, ms]) => [`--hbc-dur-${k}`, `${ms}ms`])),
    '--hbc-font-sans': FONT[ui.font], '--hbc-font-size': `${base}px`, '--hbc-space': `${d.space}px`,
    ...typeVars(base * shell.fontScale, ui.minText ?? DEFAULT_UI.minText, r),
    '--hbc-font-weight': ui.textWeight === 'medium' ? '450' : '400',
    '--hbc-border-w': `${ui.borderWidth}px`, '--hbc-scrollbar-w': ui.scrollbar === 'classic' ? '12px' : '6px', '--hbc-scrollbar-hover-w': ui.scrollbar === 'classic' ? '12px' : '10px',
    '--hbc-focus-w': ui.focusRing === 'strong' ? '3px' : '2px', '--hbc-icon': ui.iconSize === 'sm' ? '14px' : ui.iconSize === 'lg' ? '18px' : '16px',
    '--hbc-btn-radius': ui.buttonShape === 'pill' ? '9999px' : ui.buttonShape === 'square' ? '3px' : `calc(${radius}px * 0.6)`,
    '--hbc-acrylic': ui.acrylic ? '0.92' : '1',
    ...stateVars(palette, ui),
  }
}
/** v3 state / surface variables (borders, shadows, focus, hover, selection, disabled, spacing, breakpoints). */
export function stateVars(palette: Palette, ui: UiTokens): Record<string, string> {
  const u = { ...DEFAULT_UI, ...ui }
  const sh = Math.max(0, Math.min(1, (u.shadowStrength ?? 60) / 100))
  const focus = u.focusColor === 'accent' ? palette.accent : u.focusColor === 'text' ? palette.text : u.focusColor === 'warning' ? palette.warning : palette.primary
  const tint = u.surfaceTint === 'none' ? 0 : u.surfaceTint === 'strong' ? 1.6 : 1
  const space = u.spaceScale === 'tight' ? 0.75 : u.spaceScale === 'roomy' ? 1.35 : 1
  return {
    '--hbc-border-alpha': u.borderTone === 'subtle' ? '0.6' : '1', '--hbc-border-mix': u.borderTone === 'strong' ? '18%' : '0%',
    '--hbc-shadow-a': String(Math.round(sh * 100) / 100), '--hbc-shadow-on': sh > 0 ? '1' : '0',
    '--hbc-focus-color': focus, '--hbc-focus-halo': u.focusStyle === 'ring' ? '0.22' : '0',
    '--hbc-hover-alpha': String(Math.round(Math.max(0.1, Math.min(1, (u.hoverStrength ?? 50) / 100 * 1.4)) * 100) / 100),
    '--hbc-selected': u.selectedTone === 'accent' ? palette.accent : palette.primary,
    '--hbc-disabled': String(Math.max(0.3, Math.min(0.7, (u.disabledOpacity ?? 50) / 100))),
    '--hbc-surface-tint': String(tint),
    '--hbc-space-scale': String(space), '--hbc-page-pad': `${Math.round(16 * space)}px`, '--hbc-gap': `${Math.round(12 * space)}px`,
    '--hbc-bp-mobile': `${u.mobileBreakpoint ?? 767}px`,
  }
}
export const rgbCss = (triplet: string, alpha = 1) => `rgb(${triplet} / ${alpha})`
/** surface-2 relative to the surface tint token: flat = same as surface, subtle = palette value, strong = pushed further from the surface. */
function tintSurface2(p: Palette, ui: UiTokens): string {
  const mode = ui.surfaceTint ?? 'subtle'
  if (mode === 'subtle') return p.surface2
  if (mode === 'none') return mix(p.surface2, p.surface, 0.7)
  return mix(p.surface2, p.bg, 0.6)
}

/* ───────── Custom skins from five-step ramps (Owner palettes) ───────── */
export interface CustomSkin { id: string; name: string; swatch: string; light: Palette; dark: Palette; source?: { neutral: string[]; accent: string[] } }
const SEM_LIGHT = { success: '46 125 92', warning: '180 83 9', danger: '198 40 40', info: '2 136 209' }
const SEM_DARK = { success: '107 191 138', warning: '255 238 88', danger: '244 143 177', info: '129 212 250' }
/** Generate light + dark palettes from a neutral ramp and an accent ramp (5 hex each, light → dark). Contrast is enforced for text and primary. */
export function buildSkinFromRamps(neutralHex: string[], accentHex: string[]): { light: Palette; dark: Palette } {
  const n = neutralHex.map(hexToTriplet) as [Triplet, Triplet, Triplet, Triplet, Triplet]
  const a = accentHex.map(hexToTriplet) as [Triplet, Triplet, Triplet, Triplet, Triplet]
  const lightSurface = isLight(n[0]) && luminanceGt(n[0], 0.9) ? n[0] : '255 255 255'
  const light: Palette = {
    bg: n[1], surface: lightSurface, surface2: mix(n[1], lightSurface, 0.5), border: n[2],
    text: ensureContrast(darken(n[4], 0.75), lightSurface, 12, 'darker'), muted: ensureContrast(darken(n[4], 0.35), lightSurface, 4.5, 'darker'),
    primary: ensureContrast(a[4], lightSurface, 4.5, 'darker'), onPrimary: '255 255 255', accent: a[3], ...SEM_LIGHT,
  }
  if (contrast(light.onPrimary, light.primary) < 4.5) light.onPrimary = '17 17 17'
  const darkBg = darken(n[4], 0.86)
  const dark: Palette = {
    bg: darkBg, surface: darken(n[4], 0.78), surface2: darken(n[4], 0.68), border: darken(n[4], 0.5),
    text: lighten(n[0], 0.2), muted: ensureContrast(n[2], darken(n[4], 0.78), 4.5, 'lighter'),
    primary: ensureContrast(a[1], darken(n[4], 0.78), 4.5, 'lighter'), onPrimary: '17 17 17', accent: a[2], ...SEM_DARK,
  }
  if (contrast(dark.onPrimary, dark.primary) < 4.5) dark.onPrimary = '255 255 255'
  return { light, dark }
}
function luminanceGt(t: Triplet, v: number) { const [r, g, b] = t.split(' ').map(Number); return (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255 > v }
/** Contrast report for a palette (used by the Design System contrast matrix). */
export function paletteReport(pal: Palette) {
  const pairs: [string, string, string, number][] = [
    ['Text on surface', pal.text, pal.surface, 4.5], ['Muted on surface', pal.muted, pal.surface, 4.5], ['Text on background', pal.text, pal.bg, 4.5], ['Primary on surface (links)', pal.primary, pal.surface, 4.5],
    ['On-primary on primary (buttons)', pal.onPrimary, pal.primary, 4.5], ['Border vs surface (UI 3:1)', pal.border, pal.surface, 1.2], ['Success on surface', pal.success, pal.surface, 3], ['Warning on surface', pal.warning, pal.surface, 3], ['Danger on surface', pal.danger, pal.surface, 3],
  ]
  return pairs.map(([label, fg, bg, min]) => ({ label, ratio: Math.round(contrast(fg, bg) * 100) / 100, min, pass: contrast(fg, bg) >= min }))
}
