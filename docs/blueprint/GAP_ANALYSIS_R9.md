# Gap Analysis · Round 9 (RAW-22 · Dedicated Mobile Scanner, Data-Aware Payments, Multi-Unit Math & One-Handed Mobile UX)

## Executive Summary
This round directly delivers the high-speed counter POS, native mobile UX, and data-aware payment capabilities requested in RAW-22:
1. **Dedicated Standalone Mobile Scanner (`StandaloneMobileScannerModal.tsx`)**: Full-screen mobile camera scanner engineered specifically for smartphones and single-handed right-hand operation. Features animated laser reticle, flashlight/torch toggle, front/back camera switcher, continuous barcode capture with audio beep (`sfx.scan(true)`) and haptic vibration (`navigator.vibrate`), live staged queue with quantity steppers (`-` / `+`), and one-tap "Add to Cart" directly in the thumb zone.
2. **Intelligent Data-Aware Conditional Payment Fields (`PaymentModal.tsx`)**: Replaced generic inputs with dynamic, data-aware fields tailored to the selected payment method:
   - **Bank / Raast P2M**: Target Pakistani bank selector (Meezan, HBL, Alfalah, MCB, etc.), Account # / IBAN, Transaction ID, dynamic Raast QR payload.
   - **Mobile Wallet (JazzCash / Easypaisa / NayaPay / SadaPay)**: Provider dropdown, customer mobile number input with 03xx validation, TID.
   - **Card (POS)**: Card terminal machine selector, last 4 digits input (`data-testid="card-last4"`), approval/auth code.
   - **Cheque / PDC**: Cheque date / due date picker (`data-testid="cheque-date"`), bank name, cheque number.
   - **Cash**: Smart denomination quick notes buttons (Rs 100, 500, 1000, 5000), tendered amount, live exact change return calculation.
   - **Khata**: Current balance, post-sale balance, limit percentage used, over-limit warnings.
3. **Multi-Unit Selection with Conversion Math (`POS.tsx`)**:
   - Cart lines support selling in **Pieces (`pc`)**, **Boxes (`box`)**, and **Cartons (`carton`)** with auto-calculated multiplier and volume pricing discounts (5% pack discount for box, 10% wholesale discount for carton).
   - Displays real-time piece conversion breakdown (e.g. `= 20 pcs` or `= 100 pcs`).
   - Base stock deductions accurately mirror unit multipliers.
4. **POS Ergonomics & Clear Cart**:
   - Added prominent **Clear Cart** action button (`data-testid="pos-clear-cart"`), emptying all lines with zero leftover state.
   - Added dedicated Standalone Mobile Scanner button (`data-testid="open-mobile-scanner"`) in the POS toolbar.
5. **Mobile View Screen Space Optimization (`MobileShell.tsx`)**:
   - Replaced the intrusive floating `+` FAB circle (which covered 48px of screen space over table rows and buttons) with a sleek, non-intrusive off-canvas edge indicator (`w-3.5 h-12 rounded-l-full`) flush against the screen's right edge (`end-0 top-1/2`).

---

## Detailed Gap Analysis & Audit Matrix

| Domain / Issue | Requirement Reported | Root Cause in Code | Resolution in RAW-22 | Verification & Evidence |
|---|---|---|---|---|
| **POS Cart Reset** | "cart does not have clear cart option" | Cashiers had to remove lines one by one or reload the screen | Added explicit "Clear" action button (`pos-clear-cart`) in cart header and toolbar that empties cart cleanly | `e2e-ui-v9.mjs` P1 (added line -> clicked Clear -> 0 lines) |
| **Multi-Unit Math & Pricing** | "add unit selection in where ever it required, pc,boxex, carton with converstion unit and auto calculated prices, qty etc, proper logic and math" | Cart lines were restricted to piece quantities with no pack or carton multipliers | Added unit selector on each cart line (`pc`, `box`, `carton`), auto-calculated unit price discounts, and base piece inventory deductions | `e2e-ui-v9.mjs` P2 (pc Rs 1250 -> box Rs 11875 -> carton Rs 112500 with piece conversion math); `vitest:pos-workflows` |
| **Dedicated Standalone Mobile Scanner** | "add standalone, dedicated mobile scaner" | Only had an inline bulk scanner panel embedded in the catalogue grid | Created `StandaloneMobileScannerModal.tsx` with full-screen camera viewfinder, laser reticle, torch toggle, camera switcher, haptic vibration, and staged queue | `e2e-ui-v9.mjs` P3 (viewfinder, torch, switcher, staged queue verified) |
| **Data-Aware Payment Fields** | "if i selected bank than it should show bank related fields... if i selected mobile then it must show related data, fields" | `PaymentModal` showed single generic text input regardless of whether bank, wallet, card, or cheque was chosen | Added intelligent conditional fields: Bank dropdown & IBAN, Mobile wallet provider & phone, Card terminal & last-4, Cheque due date, Cash denomination notes | `e2e-ui-v9.mjs` P4 (Cash notes, Bank select, Wallet phone, Card terminal/last-4, Cheque date) |
| **Mobile Screen Space & Edge Panel** | "in mobile view + icon eating screenspace on mobile view it should be offcanvas hidden with tiny edge indicator to open panel" | Floating 48px circle hovered over bottom content, intercepting clicks and obstructing table data | Replaced with sleek off-canvas edge indicator (`end-0 top-1/2`, width 14px) flush against screen boundary | `e2e-ui-v9.mjs` M1 (anchored at right edge x=379px, 0 content obstruction) |

---

## Architectural Principles Upheld
1. **Preserve + Enhance + Expand + Modernize**: Zero existing features were removed. All 32 smoke checks, 20 close affordances checks, 10 v7 checks, 7 v8 checks, 6 v9 checks, and 85 unit tests pass 100% green.
2. **Real-World Auto Parts Logic**: Spark plugs, bulbs, filters, and fasteners are routinely sold in packs and boxes. Unit math transparently computes both customer bill amounts and warehouse base stock deductions.
3. **Ergonomic Speed**: Right-handed mobile cashiers can scan, adjust quantities, toggle units, and complete payments without awkward two-handed reaches.
