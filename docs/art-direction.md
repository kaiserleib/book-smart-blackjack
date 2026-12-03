# Art Direction — Book Smart Blackjack

A quiet late-night card room seen from the player's seat: deep green felt, a brass rail, cream cards, a crow in a burgundy vest. Warm and a little worn, never glitzy: no neon, no slot-machine sparkle. The cards and the four buttons must be readable at a glance on a small phone; everything else is set dressing. Everything is drawn in code at 240×400 logical px: string-grid pixel maps compiled by `src/gfx/sprite.ts`. **No image files.**

## Rules
1. **15-bit color.** Every palette color is representable in SNES BGR555 (each channel a multiple of 8). `gfx/palette.ts` provides `snes()` to quantize, and a test asserts every palette entry is quantized.
2. **Ramps, not colors.** Each material is a ramp (`outline → dark → base → light → hot`), shaded with a consistent **light source from the top-left**. Re-skin a sprite by swapping its ramp (`rampPal()` in `src/art/grid.ts`).
3. **Outlines.** 1 px, the darkest step of the sprite's own ramp, never pure black.
4. **No anti-aliasing, no sub-pixel drawing.** Integer coordinates only.
5. **Readability hierarchy** (most to least contrasting): cards and their ranks > action buttons > feedback (stamp, tick) > Vig and his speech > the book panel > chips, shoe, tray > felt. The felt stays dark and desaturated (value ≤ 35%).
6. **Red means wrong.** The hot `ALERT` red is used only for mistakes (the stamp, strike pips, the wrong flash). Card suits use the darker `CARD_RED`.
7. **Action colours are fixed** and shared by the buttons and the chart: hit cream, stand burgundy, double blue, split gold.

## Palette

In `src/gfx/palette.ts` (wave 0 added these ramps beside the scaffold's kit; the menu theme ticket re-points the scaffold's `UI` ramp at them).

| Ramp | outline → dark → base → light → hot | Used for |
|---|---|---|
| `FELT` | `#082818` `#0c3c28` `#10583c` `#18784c` `#30a070` | table, backgrounds |
| `WOOD` | `#281008` `#50240c` `#884818` `#b87030` `#e0a860` | rail, shoe, book cover |
| `BRASS` | `#402800` `#906000` `#d8a020` `#f8d058` `#fff4b8` | rail trim, gold, split, mastered |
| `BURGUNDY` | `#30040c` `#600c1c` `#981830` `#c84058` `#f09098` | Vig's vest, stand, panels |
| `CREAM` | `#403828` `#a09070` `#e8dcc0` `#f8f0d8` `#fffff0` | cards, hit, text |
| `CROW` | `#080810` `#181828` `#303048` `#505878` `#8890b0` | Vig's feathers, card back pattern |
| `ALERT` | `#500000` `#a00808` `#e82020` `#ff6858` `#ffc0b0` | mistakes only |
| `OKAY` | `#084018` `#108830` `#30d058` `#88f098` `#d8ffd8` | right answers |
| `DENIM` | `#081840` `#183878` `#3870c8` `#78a8f0` `#d0e4ff` | double |

Single colours: `INK` `#101018` (black suits, text on cream), `CARD_RED` `#c81828` (red suits), `SHADE` `#041810` (shadows on felt). Background base and `themeColor`: `#082818`.

Strength tints for the heat map, 0 to 5: `FELT.base`, `#803028`, `#c06820`, `#d8b020`, `#f0d870`, `BRASS.light` with a 1 px `BRASS.hot` top edge.

## Sprite list (ids are a contract)

Prefixes are registered in `tests/ids.test.ts`: `card`, `rk`, `suit`, `chip`, `vig`, `table`, `book`, `stamp`, `icon`, `ui`, `fx`.

| Id | Size | Frames | Notes |
|---|---|---|---|
| `card_face` | 24×34 | 1 | blank cream card, rounded corners, 1 px outline, 1 px shade on right and bottom |
| `card_back` | 24×34 | 1 | burgundy with a crow-feather lattice |
| `rk_1` … `rk_13` | 7×9 | 2 | rank glyph (A, 2–10, J, Q, K); frame 0 ink, frame 1 red. `rk_10` is "10" squeezed into 7 px |
| `rk_big_11`, `rk_big_12`, `rk_big_13` | 14×18 | 2 | J, Q, K doubled, for the middle of a face card (generated from `rk_*`; added by T03) |
| `suit_s`, `suit_h`, `suit_d`, `suit_c` | 7×7 | 1 | corner pip, in its own colour |
| `suit_big_s`, `suit_big_h`, `suit_big_d`, `suit_big_c` | 11×11 | 1 | centre pip |
| `chip_bet` | 12×12 | 1 | the flat bet, burgundy and cream |
| `chip_u1` … `chip_u12` | 16×16 | 2 | unit chips; frame 0 earned (each its own colour and mark), frame 1 grey (not earned) |
| `vig_idle` | 40×48 | 3 | frame 0 rest, 1 blink, 2 glance |
| `vig_deal` | 40×48 | 2 | wing out with a card |
| `vig_scold` | 40×48 | 3 | wing raised, slam, glare |
| `vig_nod` | 40×48 | 2 | |
| `vig_point` | 40×48 | 1 | wing pointing right, for the walk-out |
| `vig_shrug` | 40×48 | 1 | |
| `table_shoe` | 28×24 | 1 | wooden shoe, a card peeking out |
| `table_tray` | 20×30 | 1 | clear discard tray, empty; the stack is drawn as rects |
| `book_closed` | 44×32 | 1 | the book, shut, brass corners |
| `book_open_icon` | 20×16 | 1 | small open book for the HUD and menus |
| `stamp_wrong` | 84×26 | 1 | "WRONG PLAY", red, rough stamp edges, drawn tilted in the grid |
| `stamp_out` | 84×26 | 1 | "WALKED OUT" |
| `icon_tick`, `icon_cross` | 9×9 | 1 | right / wrong marks |
| `icon_strike` | 9×9 | 2 | frame 0 empty pip, frame 1 filled red |
| `icon_flame` | 9×11 | 2 | streak flame, flickers |
| `icon_lock` | 7×9 | 1 | locked lesson |
| `icon_pause` | 7×7 | 1 | in the scaffold |
| `icon_life` | 7×7 | 1 | in the scaffold; unused by the HUD here but kept |
| `ui_cursor` | 7×7 | 1 | in the scaffold |

A whole card is composed at draw time by `drawCard()` in `src/gfx/cards.ts`: `card_face`, then the rank at the top-left (2, 2) with the corner suit under it, then the big suit in the centre. Face cards (J, Q, K) get the rank glyph large in the centre instead of a portrait.

## Sprite sizes
| Thing | Size (px) | Notes |
|---|---|---|
| Card | 24×34 | player cards fan 16 px apart, each 3 px lower |
| Vig | 40×48 | never overlaps the dealer's cards |
| Action button | 112×40 | drawn as rects and text, not a sprite; 2 px dark edge at the bottom, moves down 1 px when pressed |
| Chart cell | 18×11 | in-run panel; the Book screen uses 18×10 |

## Backgrounds
One static layer, `table` (z 0): `FELT.dark` filled, a soft `FELT.base` oval lit from the top-left under the player zone, a 6 px `WOOD` rail with a 1 px `BRASS` trim along the top (y 70–76 behind Vig's counter), an arc of `FELT.light` 1 px dashes marking the insurance line at y 128, and felt speckle (1 px `FELT.outline` dots, seeded from a presentation rng, never `world.rng`). Tests tint the felt 20% toward `BURGUNDY.outline`. Menus use the same felt with a slow diagonal shimmer.

## Motion and juice
Shake is capped at 3 px (`SHAKE_MAX`); hitstop at 0.12 s.

| Event | Reaction |
|---|---|
| card dealt | slides from the shoe to its slot in 0.15 s, ease-out; lands with a 1 px bounce |
| hole card revealed | flips: width squashes to 2 px and back over 0.2 s |
| right decision | `icon_tick` pops beside the hand for 0.5 s; XP popup rises from just above the hand (y 148), never over the cards |
| wrong decision | shake 3 px / 0.25 s; `stamp_wrong` scales in from 2× to 1× over 0.12 s onto the hand, holds 0.6 s, fades to 30% over 0.25 s and stays as a ghost through the settle (the insurance stamp on the dealer's cards goes when its feedback ends); the screen flashes `ALERT.dark` at 30% for 2 frames; heavy haptic |
| strike | the pip fills with a white flash |
| third strike | everything outside a 60 px circle on the player's cards dims to 20% over 0.6 s; `stamp_out` lands |
| hand won | `chip_bet` slides from the dealer to the bet spot |
| lesson passed | 12 brass sparks from the progress bar |
| perfect test | 40 chips fall the height of the screen over 1.5 s |
| cell mastered | toast (burgundy bar, brass trim, y 128: between the dealer's total and the player's cards), a brass ring from the book panel |

## Typography
An **8 px bitmap font** (`'ui'`) and a **small HUD font** (`'small'`), both glyph grids in code (`src/gfx/font.ts`): uppercase, digits, punctuation. Text gets a 1 px drop shadow by default; text on cream (cards, hit button) is `INK` with no shadow. The user likes this font as it is: do not change it.

## UI
Menu windows are `BURGUNDY.dark` panels with a 1 px `BRASS.base` border and a 1 px `BURGUNDY.outline` outer edge. The focused item has a `BRASS.light` border and a `ui_cursor`. Buttons are `WOOD.base` with `CREAM.light` text; pressed, they darken one step. Locked items are 50% dimmed with `icon_lock`. The logo is "BOOK SMART" in big banded brass letters over "BLACKJACK" in cream, with a small spade between.

HUD, top row: progress bar (`BRASS.base` fill on `FELT.outline`, 1 px `BRASS.dark` frame), three `icon_strike` pips in tests, `icon_pause` at the right. With no bands the row overlays the top of the playfield (y 0–15), which the table leaves clear.

## App icon
An ace of spades and a jack fanned on felt with Vig's head peering over them, brass rail along the top. It is composed in code from the game's sprites (`tools/pwa/icons.ts` → `renderScene()`), 64×64 art pixels, with a maskable variant inside the 80% safe zone.
