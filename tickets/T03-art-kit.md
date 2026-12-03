# T03 — Art kit: cards, chips, table pieces, icons
Status: todo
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
- [ ] The gallery section shows all 52 cards and every other sprite, and you have looked at it in a browser (`npm run dev -- --port 5103`, open `/tools/gallery.html?mute`) and the ranks are legible at 1×
- [ ] Every listed sprite id exists with the listed size and frames (test)
- [ ] build, test, lint pass; committed

## Out of scope
Vig: T04. Card slide and flip timing: T12. The app icon: T22.

## Contracts touched
Reads `gfx/renderer.ts`. No changes planned.

## Ports
Dev server `5103` (`npm run dev -- --port 5103`), always with `?mute` on the URL. E2E: `E2E_PORT=5153 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
