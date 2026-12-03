# T03 — Art kit: cards, chips, table pieces, icons
Status: done
Wave: 1 · Depends on: T00 · Blocks: T12, T13, T15, T16, T17, T19, T20, T22

## Goal
Every sprite except Vig, and the function that draws a whole playing card. After this, any module can draw by id.

## Owns
`src/art/cards.sprites.ts`, `src/art/chips.sprites.ts`, `src/art/table.sprites.ts`, `src/art/stamps.sprites.ts`, `src/art/icons.sprites.ts`, `src/gfx/cards.ts`, `src/gfx/cards.test.ts`, `tools/sections/cards.ts`

Everything else is read-only. This ticket's file (`tickets/T03-art-kit.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/art-direction.md` (all; the sprite table is the contract). `src/gfx/sprite.ts` (`defineSprite`, grid format), `src/art/grid.ts` (`rampPal`, `over`, `paint`), `src/art/icons.sprites.ts` (the pattern), `src/gfx/palette.ts` (the ramps are already there: `FELT`, `WOOD`, `BRASS`, `BURGUNDY`, `CREAM`, `CROW`, `ALERT`, `OKAY`, `DENIM`, `INK`, `CARD_RED`), `tools/sections/sprites.ts` and `tools/galleryRegistry.ts` (how a gallery section is written). `../captain-blastroid/src/art/` has larger examples of the same sprite format.

## Requirements
1. Define every sprite in the art direction's table except the `vig_*` rows, with exactly those ids, sizes and frame counts. The five `*.sprites.ts` files already exist as stubs and are already imported by `src/art/index.ts`: fill them, don't add files to the index.
2. Cards must read instantly at 1× on a phone: ranks are 7×9 glyphs with 2 px strokes where possible; `rk_10` is a narrow `1` and `0`; red and ink frames differ only in colour.
3. `src/gfx/cards.ts` exports:
   - `CARD_W = 24`, `CARD_H = 34`.
   - `drawCard(r: Renderer, card: Card, x: number, y: number, opts?: { faceUp?: boolean; squash?: number; alpha?: number })`: centre-anchored like every sprite. Face up: `card_face`, the rank glyph at the top-left with the small suit under it, the big suit in the centre (for J, Q, K the rank glyph drawn at 2× in the centre instead, with the big suit below it if it fits). Face down: `card_back`. `squash` 0..1 narrows the card horizontally toward 2 px (for the flip): implement it by drawing into the renderer's `ctx` with a clip or scaled draw, integer pixels only.
   - `drawCardBack(r, x, y)`.
   - `isRed(suit)`.
   The function must not allocate per call (module-level scratch option objects).
4. `chip_u1`…`chip_u12`: one 16×16 chip shape, twelve colourings and centre marks (use the unit's subject: e.g. `u1` an H/S mark, `u2` a D, `u3`/`u4` an A, `u5`–`u7` twin pips, `u8` a book, `u9`–`u11` +/− marks, `u12` a crown). Generate the variants in code from one grid by swapping ramps rather than typing twelve grids.
5. `stamp_wrong` and `stamp_out`: 84×26, the words in chunky pixel capitals inside a double border, with a few pixels knocked out so it looks stamped, and a 1-in-12 slant built into the grid.
6. Add `tools/sections/cards.ts`: all 52 cards face up in four rows, a face-down card, the flip at five squash steps, every chip in both frames, the table pieces, stamps and icons at 1× and 3×, on felt.
7. Keep `icon_life`, `icon_pause` and `ui_cursor` as they are (other code uses them).

## Tests
`src/gfx/cards.test.ts`: every id in the art direction's table (except `vig_*`) is defined (`hasSprite`), with the listed frame count and size (`getSpriteEntry`). `drawCard` on a recording fake renderer draws a face for each of the 52 cards without throwing and uses the red frame for hearts and diamonds.

## Acceptance criteria
- [x] The gallery section shows all 52 cards and every other sprite, and you have looked at it in a browser (`npm run dev -- --port 5103`, open `/tools/gallery.html?mute`) and the ranks are legible at 1×
- [x] Every listed sprite id exists with the listed size and frames (test)
- [x] build, test, lint pass; committed

## Out of scope
Vig: T04. Card slide and flip timing: T12. The app icon: T22.

## Contracts touched
Reads `gfx/renderer.ts`. No changes planned.

## Ports
Dev server `5103` (`npm run dev -- --port 5103`), always with `?mute` on the URL. E2E: `E2E_PORT=5153 npm run e2e`.

## Contract changes
- `docs/art-direction.md` → "Sprite list": one added row, `rk_big_11`, `rk_big_12`, `rk_big_13` (14×18, 2 frames: ink, red). They are the J, Q, K glyphs doubled in code from `rk_11`…`rk_13`, so `drawCard` can put the 2× rank on a face card with a plain `r.sprite()` call instead of a scaled `ctx.drawImage`. The `rk` prefix was already registered. Nothing else outside **Owns** changed.

## Notes
**API for later tickets** (`src/gfx/cards.ts`):
- `CARD_W = 24`, `CARD_H = 34`.
- `drawCard(r, card, x, y, opts?: CardOpts)`, centre-anchored. `CardOpts = { faceUp?: boolean (default true); squash?: number; alpha?: number }`.
- `drawCardBack(r, x, y)`, `isRed(suit)`.
- The flip (T12): run `squash` 0 → 1 with `faceUp: false`, swap to `faceUp: true` at 1, run it back to 0. Widths are even (24, 22 … 2), so the card stays centred on the same column. The gallery's animated card does exactly this over 0.2 s.
- A squashed or faded card is composed on a private 24×34 scratch canvas and blitted once into `r.ctx` (integer destination, nearest neighbour). It honours `r.shakeX/shakeY/offsetY`. A plain card (no squash, alpha 1) is three or four `r.sprite()` calls and never touches `ctx`. Nothing is allocated per call; the scratch canvas is made once, on first use.
- All sprites are centre-anchored (the default). Every sprite id in the art direction's table except `vig_*` now exists.

**Card layout** (px from the card's top-left): rank at (2, 2), corner suit at (2, 12), big suit at (10, 18), face-card 2× rank at (10, 8).
- The big suit sits right of the corner column and low rather than dead centre: an 11 px pip centred in a 24 px card overlaps the 7 px corner column. A card under another in a 16 px fan shows its rank and corner suit whole, plus a sliver of the big pip.
- On J, Q, K the big suit does not fit under the 2× rank (the brief allowed for that), so face cards show corner rank, corner suit and the big letter.
- J, Q, K glyphs are 6 px wide inside the 7×9 frame, so the doubled glyph (12 px) clears the corner suit by 1 px. It runs to the last cream column on the right.
- `rk_10` is a 1 px `1` and a 4 px `0` with 1 px strokes: two 2 px-stroke digits do not fit in 7 px. It is the only rank without 2 px strokes.

**Chips.** One painted disc (`disc()` in `chips.sprites.ts`), twelve palettes. Frame 1 is the same grid upper-cased, mapped to `STEEL`. Four ramps are blended locally with `mix()` because nine book ramps (less `ALERT`, which is for mistakes only) don't make twelve distinct chips: teal (OKAY×DENIM), plum (BURGUNDY×DENIM), rose (BURGUNDY×CREAM), sky (DENIM×CREAM). All quantized. Marks: u1 `HS`, u2 `D`, u3 `A`, u4 `A` with a bar under it, u5/u6/u7 two pips side by side / diagonal / stacked, u8 an open book, u9 `±`, u10 `+`, u11 `÷` (true count is running count divided by decks), u12 a crown. u8 and u11 are both `CROW`; they differ in inserts (cream / brass) and mark.

**Stamps.** Built in code from a 14-letter chunky alphabet (only the letters the two stamps need). The slant is a 7 px rise over 84 px. Each letter moves as a whole and the border above and below moves with it, so the steps fall between letters. The border is two 1 px lines: I tried a 2 px outer line and the words closed up at 1×. Wear is a fixed hash, so the sprite is identical on every load. Both stamps use `ALERT` (walking out is a failure).

**Other calls.** `icon_tick` and `icon_cross` are authored 7×7 with the sprite auto-outline, which makes them 9×9 as listed (`getSpriteEntry().w` reports 7; `getCompiled().w` and the drawn size are 9; the test checks the drawn size). `icon_flame` uses the scaffold's `ORANGE` ramp with a `BRASS` core: no book ramp is flame-coloured and `ALERT` is reserved. `table_tray` is transparent inside, so T12 can draw the discard stack before or after it. `table_shoe` faces left (mouth and card at the bottom-left). Table pieces are assembled from rects in code rather than typed as grids.

**Verified.** `npm run build`, `test` (357 pass), `lint`, and `E2E_PORT=5153 npm run e2e` (6 pass). I had no interactive browser tool, so "looked at it" means: the gallery served on port 5103, opened in headless Chromium through Playwright, each card of the section screenshotted at gallery zoom 1 and read. The page logged no errors or warnings. All 52 ranks read at 1× in those screenshots.

**Not verified.** Nothing was looked at on a real phone screen, and nobody has judged the art by eye other than me through screenshots. The animated flip in the gallery was only seen as a still frame; the eleven static squash steps beside it were checked. The stamps read at 1× but are the weakest piece at that size: worth a look when T17 lands them on a hand.

**Follow-ups.**
- T12: use `CARD_W`/`CARD_H` and the layout above for the fan; `table_tray`'s inside is x 2–17, y 3–25 of the sprite.
- T17: `stamp_*` are 84×26 centre-anchored; the 2×→1× scale-in needs a scaled `ctx.drawImage` (the renderer has no scale option).
- T19/T20: `chip_uN` frame 0 earned, frame 1 grey.
- T22: the app icon can call `drawCard` for the ace and the jack.
