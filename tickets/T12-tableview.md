# T12 — Table view: felt, cards, totals
Status: done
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
- [x] The gallery section shows every state and the live replay, and you have looked at it in a browser (port 5112); nothing overlaps another zone
- [x] `npm run dev` on port 5112, `/?mute&lesson=u1-open`: the felt, shoe and tray are drawn (no cards yet: the director is still a stub)
- [x] build, test, lint pass; committed

## Out of scope
The buttons: T13. The book panel: T15. Stamps, ticks, chips sliding on a win: T17. Vig: T14. The top row: T16.

## Contracts touched
Reads `sim/types.ts`, `engine/events.ts`, `gfx/renderer.ts`. No changes planned.

## Ports
Dev server `5112` (`npm run dev -- --port 5112`), always with `?mute` on the URL. E2E: `E2E_PORT=5162 npm run e2e`.

## Contract changes
None. Nothing outside **Owns** was edited.

## Notes

### What later tickets can use
- `tableviewModule` (`src/game/tableview/index.ts`): `init` subscribes to `handStarted`, `cardDealt`, `holeRevealed`, `handSplit`; layers `table` (z 0), `trays` (z 10), `cards` (z 40).
- Layout, exported from the folder's `index.ts`: `dealerCardX(i, n)`, `handCentre(handIndex, handCount)` (the hand's centre **x**; the y is always 172), `cardSlotX(handIndex, handCount, i, n)`, `cardSlotY(i, n)`, `cardSlot(handIndex, handCount, i, n, out?)` (writes `{x, y}` into `out`), `fanGap(n, handCount)`, and the times `FLIP_TIME` 0.2 and `SPLIT_TIME` 0.15. T17 (tick, stamp, XP popup, chip slide) should place things by a hand with `handCentre` and these. The other positions are constants in `layout.ts` (`TOTAL_Y` 200, `CHIP_Y` 216, `DEALER_TOTAL_Y` 120, `READOUT_Y` 136, `TAG_Y` 168, `SHOE_MOUTH_X/Y` 206, 104): they are not re-exported from `index.ts`; add them to its export list if a ticket needs one.
- Animation clock is `world.time`, so slides and the flip stop under a pause and replay identically.
- What the table module (T10) has to do for the animations to play: emit `handStarted` at the start of a round (it clears the remembered arrivals), `cardDealt` with the card's `index` in its hand as each card goes out, `holeRevealed` when `holeHidden` goes false, and `handSplit` when one hand becomes two with one card each. The order of mutation and emit within a tick does not matter: the view only reads the table at draw time. If an event is missing, the card is simply drawn in place.

### Decisions where the brief was open
- **The fan is centred on y 172 as a whole**, not its first card: card `i` of `n` sits at `172 − floor(3(n−1)/2) + 3i`. Read literally ("centred on (120, 172), each 3 px lower") a seven-card hand would run down over its own total at y 200. Centred like this, seven cards span y 146–198, clear of the readout above (y 136–144) and the total below.
- **Long hands tighten** rather than leave their room: from 8 cards the drop is 2 px a card; a split hand's cards close up from 16 px when the fan would pass 104 px (7 cards: 13 px apart), so two seven-card hands still do not touch. The corner rank stays whole.
- **The row re-centres smoothly**: when a card is dealt, the cards already in that hand slide from the n−1 layout to the n layout over the same 0.15 s, instead of jumping 8 px.
- **Dealer total at y 120** (right under the cards), so it clears the insurance line at y 128. It appears at the middle of the hole card's flip. A dealer natural reads `BLACKJACK`.
- **A one-card hand shows no total** (the first card of a deal, a split hand waiting for its second): it would only flicker.
- **A lost or bust hand's chip is not drawn** once the hand has a result; a won, pushed or blackjack hand's stays for T17's payout. A doubled bet is two chips 2 px apart vertically (y 215 and 217), which is as much stack as fits between the total and the book zone.
- **The split underline** is under the total (y 208), as wide as the text plus 4 px, and shows only while the round is live (`deal`, `player`, `feedback`).
- **The readout is one line**, `COUNT +3` or `COUNT -7  DECKS 2.5`, in `BRASS.light` (the brief gave no colour; brass sets it apart from totals). Decks always show one decimal.
- **Tag card**: composed at 1× and blitted at 2×. It drops in 6 px over `TIMING.cardSlide`, timed from `prompt.t`, so two cards of the same rank in a row read as two cards. This assumes `prompt.t` restarts for each card (T11). The timer bar is 48×3 at y 206 and shows the time left; once the card is answered the bar is hidden, and after a timeout (`chosen === -2`) the empty track stays.
- **The felt**: painted once per tint into an offscreen canvas (648 px tall, so it also covers the HUD bands and the shake) and blitted with one `drawImage`. Above the rail (y < 70, Vig's side) it is a darker flat wall colour with no speckle, to set the counter apart; the brief only said `FELT.dark` filled. The rail itself is never tinted. The insurance line is a shallow arc, lowest at (120, 128) and 8 px higher at its ends (x 40 and 200). 220 speckles from `createRng('felt')`.
- **Discard stack**: 16 px wide, up to 23 px tall, `CREAM` with a darker right edge and a line at each whole deck.

### Not verified
- **Looked at with Playwright screenshots** (the way `WAVE2-NOTES.md` describes), not an interactive browser: every fixture state in the gallery at 2×, ten frames of the live replay 0.7 s apart, and the game at `/?mute&lesson=u1-open` and `u1-test` at 390×650 and 390×844. No console errors.
- The slide, the bounce, the flip's face change and the split slide are proven by unit tests on positions over time and seen as single frames of the replay (a card caught in mid-slide from the shoe). **I did not watch them as motion**, so whether 0.15 s reads well is unjudged.
- **Against the real table module**: T10 runs in parallel, so the animations have only been driven by the gallery's script and by tests emitting events by hand. T21 should watch a real round.
- No allocation per frame was checked by reading the code (strings are cached and rebuilt only when the cards or the count change), not with a profiler.
- On a tall phone the HUD stub paints its own bands over the felt this module draws there; what the bands finally show is T16's.

### Follow-ups
- T10: see "What the table module has to do" above.
- T17: the win payout chip should land on (`handCentre`, 216). The stamp over a hand has y 146–198 to itself for up to seven cards.
- T21: the hole card of a round the dealer never plays (every hand bust) stays face down here because `holeHidden` stays true; decide whether the table reveals it.
