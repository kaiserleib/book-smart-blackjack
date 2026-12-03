# T12 — Table view: felt, cards, totals
Status: todo
Wave: 2 · Depends on: T01, T03 · Blocks: T21

## Goal
Everything on the felt: the table itself, the shoe and the discard tray, the dealer's and the player's cards sliding and flipping into place, totals, result labels, the bet chip, the count readout and the tag drill's card.

## Owns
`src/game/tableview/**`, `tools/sections/tableview.ts`

Everything else is read-only. This ticket's file (`tickets/T12-tableview.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "What is on the table" (the zone table is the layout spec), "Counting" (what the readout shows and when; the tag drill), "Timings" (card slide). `docs/art-direction.md` → Backgrounds, Motion and juice (card rows), Sprite sizes, Readability. `docs/tech-stack.md` → Contracts, Rules of the road. `src/sim/types.ts` (`Table`, `Hand`, `Prompt`, `Lesson`), `src/engine/events.ts` (`cardDealt`, `holeRevealed`, `handStarted`, `handSplit`, `handSettled`, `shuffled`), `src/gfx/cards.ts` (T03: `drawCard`), `src/game/cards` (T01: `totalText`, `isBlackjack`), `src/sim/fixtures.ts` (`setTable`: use it for the gallery and tests), `src/game/tableview/index.ts` (the stub). `tickets/WAVE2-NOTES.md`.

## Requirements
1. `tableviewModule` layers: `table` (z 0): the felt per "Backgrounds", tinted for tests (`lesson.spec.kind === 'test'`); `trays` (z 10): `table_shoe` at (216, 102) and `table_tray` at (22, 102) with the discard stack drawn as rects whose height is `shoePos / shoe.length` of the tray's inner height, with a mark at each whole deck; `cards` (z 40): everything else below.
2. Cards are laid out from `world.table` every frame (the sim is the truth): dealer cards centred on (120, 102), 26 px apart, 14 px apart from the fifth card on; the player's hand centred on (120, 172), or (66, 172) and (174, 172) after a split, 16 px apart, each 3 px lower. The hole card is face down while `holeHidden`.
3. Animation is presentation state in a `WeakMap<World, …>`: on `cardDealt`, remember the arrival time for that slot; a card slides from the shoe to its slot over `TIMING.cardSlide` with an ease-out and a 1 px bounce; on `holeRevealed` the hole card flips (squash to 2 px and back over 0.2 s, changing face at the middle); on `handSplit` the two cards slide apart to their new centres over 0.15 s. A card with no remembered arrival (a fixture, a `?t=` start) is simply drawn in place.
4. Under each player hand at y 200: its total (`totalText`), in `CREAM.light`; after settle, the result instead: `WIN` (`OKAY.light`), `BLACKJACK` (`BRASS.light`), `PUSH` (`CREAM.base`), `LOSE` and `BUST` (`CREAM.dark`: losing is not a mistake, so not red). The dealer's total under their cards once the hole card is shown. After a split, a 1 px `BRASS.light` underline marks the active hand. `chip_bet` at y 216 under each hand (two stacked when doubled).
5. Count readout at (120, 136) when `lesson.spec.mode` is `running` or `true` and `lesson.bookOpen`: `COUNT +3`; in `true` mode also `DECKS 4.5` (from `decksLeft`). Signed, in the `ui` font.
6. Tag drill: when `prompt.open && prompt.kind === 'tag'`, draw `prompt.card` at 2× scale centred on (120, 168) with a timer bar under it (`prompt.t / prompt.limit`, `BRASS.base` turning `ALERT.base` in the last second) when there is a limit.
7. No allocation per frame; integer pixel positions; never write the world; all randomness (felt speckle) from `createRng('felt')`.
8. `tools/sections/tableview.ts`: at least eight fixture states side by side (fresh deal with hole hidden; hard 16 v 10 mid-decision; a six-card dealer hand; a split with the second hand active; doubled; settled win, lose, push, blackjack; the count readout; the tag card with its timer; a test's tinted felt), and one live canvas that replays a scripted round by emitting the table's events so the slides and the flip can be seen.

## Tests
Unit tests for the pure layout functions (export them: `dealerCardX(i, n)`, `handCentre(handIndex, handCount)`, `cardSlot(...)`): symmetric, on-zone, no overlap with Vig's zone (y < 76) or the book zone (y > 224) for up to 7 player cards and 8 dealer cards. A recording fake renderer: a fixture draws the right number of cards, the hole card face down, and the total text; drawing never throws for an empty table.

## Acceptance criteria
- [ ] The gallery section shows every state and the live replay, and you have looked at it in a browser (port 5112); nothing overlaps another zone
- [ ] `npm run dev` on port 5112, `/?mute&lesson=u1-open`: the felt, shoe and tray are drawn (no cards yet: the director is still a stub)
- [ ] build, test, lint pass; committed

## Out of scope
The buttons: T13. The book panel: T15. Stamps, ticks, chips sliding on a win: T17. Vig: T14. The top row: T16.

## Contracts touched
Reads `sim/types.ts`, `engine/events.ts`, `gfx/renderer.ts`. No changes planned.

## Ports
Dev server `5112` (`npm run dev -- --port 5112`), always with `?mute` on the URL. E2E: `E2E_PORT=5162 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
