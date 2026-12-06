# Reference palettes supplied by the Owner (RAW-07, 2026-11-30)

Twelve 5-step ramps, each read from the attached image (light → dark). Files are archived unchanged in `palettes/`.
Intended use (per RAW-07 §2): new premium enterprise skins and admin-editable theme tokens; ramps map to `surface / surface-2 / border / muted / primary` steps and to accent scales.

| # | File | Name (working) | Steps |
|---|---|---|---|
| 1 | 01-neutral-light-greys.jpeg | Neutral light greys | #FFFFFF · #F0F0F0 · #E0E0E0 · #D0D0D0 · #C0C0C0 |
| 2 | 02-yellow.jpeg | Yellow | #FFF9C4 · #FFF59D · #FFF176 · #FFEE58 · #FDD835 |
| 3 | 03-pink.jpeg | Pink (light) | #FCE4EC · #F8BBD0 · #F48FB1 · #F06292 · #EC407A |
| 4 | 04-blue-grey.jpeg | Blue grey | #CFD8DC · #B0BEC5 · #90A4AE · #78909C · #607D8B |
| 5 | 05-cyan.jpeg | Cyan (light) | #E0F7FA · #B2EBF2 · #80DEEA · #4DD0E1 · #26C6DA |
| 6 | 06-light-blue.jpeg | Light blue | #E1F5FE · #B3E5FC · #81D4FA · #4FC3F7 · #29B6F6 |
| 7 | 07-green.jpeg | Green | #A8D5BA · #6BBF8A · #4B9B6E · #2E7D5C · #1B5E3A |
| 8 | 08-blue-deep.jpeg | Blue (deep) | #B3E5FC · #81D4FA · #4FC3F7 · #29B6F6 · #0288D1 |
| 9 | 09-cyan-deep.jpeg | Cyan (deep) | #B2EBF2 · #80DEEA · #4DD0E1 · #26C6DA · #00BCD4 |
| 10 | 10-grey.jpeg | Grey | #F5F5F5 · #E0E0E0 · #BDBDBD · #9E9E9E · #757575 |
| 11 | 11-purple.jpeg | Purple | #E1BEE7 · #CE93D8 · #AB47BC · #9C27B0 · #7B1FA2 |
| 12 | 12-pink-deep.jpeg | Pink (deep) | #F8BBD0 · #F48FB1 · #F06292 · #EC407A · #D81B60 |

Notes for the skin work (to be done after the remaining references arrive)
- Ramps 1 and 10 are neutral scales (surfaces, borders, muted text); 4 is a cool neutral suited to a "Slate / Steel" enterprise skin.
- Ramps 2, 3, 5, 6, 7, 8, 9, 11, 12 are accent scales; the darkest step of each is a candidate `primary` for light mode, the middle step for dark mode (contrast must be verified ≥ 4.5:1 against the chosen surfaces before adoption).
- Pure saturated yellow (ramp 2) cannot carry white text at AA contrast; it will be used as a highlight / warning scale, not as a primary.
