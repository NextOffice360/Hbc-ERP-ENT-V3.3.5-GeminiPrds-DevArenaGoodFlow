# Gap Analysis · Round 5 (RAW-15 · 2026-12-01) — UI/UX & Design System Modernization

Scope: the 17 sections of RAW-15 against the running build (after R4), read from code, measured with new audits (`contrast.test.ts` over 17 skins × 2 modes, `scripts/qa/overflow-audit.mjs` over 23 routes × 3 widths + 4 overlays, light- and dark-mode screenshot sweeps) and closed with named evidence (`scripts/qa/e2e-ui-v5.mjs` S1–S11 / M1–M2, earlier suites re-run). Preservation rule (§13): nothing removed — every v2 Theme Studio capability, table feature and shell behaviour is still present; new behaviour is additive and policy / token controlled.

## 1. Theme Studio — structure & live preview
| ID | Finding | Fix | Status |
|---|---|---|---|
| G5-101 | One long form (shell cards, 17 skin tiles, 20 token rows in a 2-column grid, motion, builder) with a single generic preview strip; no way to see what a token changes | **Theme Studio v3**: 11 sections as tabs — Appearance · Colours · Typography · Shape & borders · Surfaces & shadows · Controls & states · Density & layout · Tables · Motion · Audio & sounds · Defaults & locks — controls left, a dedicated live preview right (sticky on desktop, stacked on phones); every row shows label · hint · lock · control | done (verified: S1 — 11 tabs, 11 previews; M2 phone layout) |
| G5-102 | Controls were only segmented buttons / 3 sliders; no custom values | Sliders paired with numeric inputs for every numeric token, segmented for enums, toggles for booleans, number field for the breakpoint; previews react on every change | done (verified: S2, S3, S9, S10) |
| G5-103 | Studio overflowed horizontally at tablet width (74 px) | responsive grids with `minmax(0,1fr)` + `min-w-0`; builder reflows to 2 columns | done (verified: overflow audit — no `horizontal` at 1024; M2 at 390) |

## 2. Advanced styling customisation
| ID | Finding | Fix | Status |
|---|---|---|---|
| G5-201 | Borders: width only; colour / strength hardcoded as `rgb(var(--hbc-border))` in 9 classes and 100+ `border-line` utilities | `borderTone` → composed `--hbc-line`; Tailwind `line` colour mapped to it, so every border follows one token | done (verified: S3 — border mix 18 % at Strong) |
| G5-202 | Shadows: 3 elevation presets, no intensity | `shadowStrength` 0–100 scales `--hbc-shadow` / `--hbc-shadow-lg`; 0 removes all shadows | done (verified: S2 — 0 % → none, 100 % deeper) |
| G5-203 | Focus: width only, colour fixed to primary, ring style fixed | `focusColor` (primary / accent / text / warning) + `focusStyle` (ring / outline) used by `:focus-visible`, inputs, steppers | done (verified: S3 — focus = accent) |
| G5-204 | Hover / selected / disabled states hardcoded (`hover:bg-surface-2`, `bg-primary/5`, opacity .5) | `hoverStrength` → `--hbc-hover-bg` (buttons, steppers, grid rows); `selectedTone` → `selected` colour (tabs, pills, rows, outlines); `disabledOpacity` → buttons & fields | done (verified: S3; ControlsPreview state matrix) |
| G5-205 | Button / input treatments fixed (primary carried the card shadow) | `buttonWeight` flat / soft / raised, `inputStyle` outlined / filled / underlined | done (verified: S3 — raised shadow, soft none, filled border transparent) |
| G5-206 | Surfaces, background, spacing not configurable | `surfaceTint`, `bgGradient` (`.app-bg`), `spaceScale` (`--hbc-page-pad`, `--hbc-gap` used by Page / BlockGrid) | done (verified: build + previews; tokens in `toCssVars`) |

## 3. Light & dark consistency (WCAG)
| ID | Finding | Fix | Status |
|---|---|---|---|
| G5-301 | 20 contrast failures across 11 light palettes: muted text 4.2–4.46:1, borders 1.13–1.19 vs background, accents 1.4–2.8:1 as UI colour, primaries 4.2–4.48 on background | palettes corrected (muted, borders, primary, accent) | done (verified: `contrast.test.ts` 17 skins × 2 modes all pass; S4 — dashboard muted text min 6.92:1, 0 skin warnings) |
| G5-302 | No regression guard | unit test fails the build if any skin drops below WCAG | done |

## 4. Audio & sound management
| ID | Finding | Fix | Status |
|---|---|---|---|
| G5-401 | One on/off token + per-severity toast switches; no volumes, libraries, custom sounds or music | `policies.audio` + engine v2: master switch/volume, 3 synthesised libraries, 10 events × enable / volume / sound, custom uploads (≤ 300 KB, ≤ 12), background music (calm pad or custom, own volume), per-device mute; previews on every row; wired into toasts, scanner, POS sale, keypad, confirms; `ui.sounds` kept as the device feedback switch | done (verified: S5 — 10 rows, library switch, preview, device mute) |

## 5. Tables & data grids
| ID | Finding | Fix | Status |
|---|---|---|---|
| G5-501 | Numeric columns aligned start unless each module set `align` | data-aware defaults: number kinds align end with tabular figures, booleans centre | done (verified: S6 — Retail header end-aligned) |
| G5-502 | Single-column sort only | Shift+click multi-sort (3 keys) with priority badges; header tooltip explains it | done (verified: S6 — badges 1 and 2) |
| G5-503 | Header height fixed 34 px regardless of density; hover / selection colours hardcoded | header 30 / 36 px by density; hover + selection via tokens; sticky head follows `stickyHeaders` | done (verified: build; TablePreview) |
| G5-504 | Plain tables inside `card overflow-hidden` were clipped on narrow screens (16 files) | cards scroll horizontally instead of cutting columns | done (verified: overflow audit; finance ledger scrolls inside its own box at 390) |
| — | Retained: resize, reorder, show/hide, pin, filters, grouping, aggregates, saved views, cards, virtualisation, export, keyboard, context menus, expanded details, first-paint auto-fit | unchanged | verified: smoke 32/32 · v2 48/48 · v3 25/25 · v4 13/13 |

## 6. Resizable · movable · scalable
| ID | Finding | Fix | Status |
|---|---|---|---|
| G5-601 | Blocks could be reordered / hidden / docked but not resized | ⋮ → Width · 1 / 2 / 3 columns per block, persisted in the layout | done (verified: S8) |
| — | Retained: drawer resize + maximize, windowed modals (drag / resize / fullscreen / minimize), split panes, rail width, dock width, block drag-reorder | unchanged | verified by v2/v3 |

## 7. Overflow, scrolling & viewport
| ID | Finding (audit before) | Root cause → fix | Status |
|---|---|---|---|
| G5-701 | 25 "tiny" vertical scrollers — every `Tabs` strip | the strip was a shrinkable flex child in page columns (squeezed to 32 px under 38 px tabs) and overlapped its border with `-mb-px` → `shrink-0` + inset-shadow divider | done (verified: audit after — 0 tiny-y) |
| G5-702 | POS content overflowed horizontally by 748 px on phones; Messenger by 98 / 38 px | grid tracks `auto` → `minmax(0,1fr)` + `min-w-0` columns | done (verified: M1 — 0 px) |
| G5-703 | Nested scrolling in Finance (page + 55 vh list) | the book fills the remaining height; one scroller | done (verified: audit — no nested-y) |
| G5-704 | Theme Studio horizontal overflow at 1024 | see G5-103 | done |
| — | Remaining by design | finance ledger (wide table) scrolls inside its own container on phones; demand tab strip scrolls horizontally by 6 px | documented |

## 8. Buttons, inputs & controls
| ID | Finding | Fix | Status |
|---|---|---|---|
| G5-801 | Primary buttons carried the card shadow; outline hover used a hardcoded surface tint | `buttonWeight` soft by default (no shadow), raised opt-in; hover via `--hbc-hover-bg` | done (verified: S3) |
| G5-802 | Focus indicators fixed colour / style | see G5-203 | done |
| G5-803 | State matrix never visible to the Owner | Controls & states preview shows normal / hover / focus / disabled / working for primary, outline, ghost + inputs normal / focus / invalid / disabled + selection controls | done (verified: S1, S3) |

## 9. Panels, blocks & expand/collapse
| ID | Finding | Fix | Status |
|---|---|---|---|
| G5-901 | Sections collapsible only when a caller opted in; no memory; no drawer-level control | `Section` collapsible by default with a stable key (policy `ux.sectionsCollapsible`), state remembered per section, drawer header collapse-all / expand-all with 2+ sections | done (verified: S7 — 5 sections folded and restored) |
| G5-902 | Block headers scrolled away | `.block-head` sticky inside the scroller (token `stickyHeaders`, default on) | done (verified: S9) |
| — | Retained: whole-block collapse with Always expanded / collapsed / remember, hide, pin, dock, pop-out, density per block | unchanged | verified by v2 |

## 10. Centralised design system & administration
| ID | Finding | Fix | Status |
|---|---|---|---|
| G5-1001 | Many visual properties hardcoded in CSS (borders, shadows, focus, hover, selection, disabled, page padding, header height) | 16 tokens in `UiTokens` → `toCssVars` → consumed by the component layer; Tailwind `line` / `selected` colours bound to tokens | done (verified: S2, S3, S9; DESIGN_SYSTEM §15) |
| G5-1002 | Responsive breakpoint fixed at 767 in code | `mobileBreakpoint` token published to `useIsMobile()` | done (verified: S10 — 1024 px window switches to the phone shell at 1100) |
| G5-1003 | Power Panel exposed audio only as four toast switches | Power Panel → Audio & sounds (full studio section); Shells & skins now opens the studio sections (all but Motion / Audio, which keep their own entries); Interaction → Sections, blocks & panels row | done |

## 11–12. Audit & QA
Visual sweeps in both modes at 1366 / 1024 / 390 before and after (`/tmp/hbc-shots`); overflow audit before: tiny-y 25 · nested-y 7 · horizontal 6 → after: horizontal 1 (ledger, by design) · tiny-x 1 (6 px tab strip). Suites: see QA_AUDIT §14.

## 13–17. Preservation, PWA, tables, directive
* No feature removed. Legacy Theme Studio entry points keep working (`section="appearance"` / `"motion"`), old test ids retained (`token-*`, `skin-*`, `shell-*`, `skin-builder`, `save-owner-default`).
* PWA / mobile: phone sheets use `h-dvh`, one card per row, bottom navigation follows the configurable breakpoint, static demo rebuilt and re-verified from disk (6/6).
* Open for the Owner (not defects): per-column alignment overrides remain in each module's column meta; the demand tab strip could use a "more" menu instead of a 6 px scroll; background music is intentionally quiet and starts after the first gesture (browser policy).
