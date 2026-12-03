# T10 — Table: the round
Status: done
Wave: 2 · Depends on: T01, T05 · Blocks: T18, T21

## Goal
The round as a state machine in `src/game/table/`: it deals what the director asks for, takes the player's actions, grades each one against the book, plays the dealer and settles. After this a headless test can play blackjack hand after hand.

## Owns
`src/game/table/**`

Everything else is read-only. This ticket's file (`tickets/T10-table.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "The table rules", "The book" (classifying and the correct action), "The run: one lesson" (steps 2–5), "Timings", "Spaced repetition" → "Turning a cell into cards" (what the table does with a plan). `docs/tech-stack.md` → Contracts (all). `src/sim/types.ts` (`Table`, `Hand`, `TablePhase`, `LastGrade`), `src/engine/events.ts` (the table's events: you emit all of them), `src/game/table/index.ts` (the stub: keep `DealPlan`, `FAIR_DEAL`, `newShoe`, `requestDeal`, `abandonRound`, `tableModule` with these signatures), `src/game/cards` (T01: use it for every rule), `src/content/book.ts` (`cellOf`, `bookAction`, `INSURANCE_ITEM`), `src/content/timing.ts`, `src/content/rules.ts`, `src/sim/fixtures.ts`. `tickets/WAVE2-NOTES.md`.

## Requirements
1. `newShoe(w, burn = 0)`: builds and shuffles with `w.rng`, sets `shoePos = burn`, `runningCount` = the Hi-Lo count of the burned cards, clears `shuffleDue`, emits `shuffled { burned, running }` and `sfx shuffle`.
2. `requestDeal(w, plan)`: false unless `phase === 'idle'` and `w.phase === 'play'`. If the shoe is empty or `shuffleDue`, calls `newShoe(w, 0)` first. Stacks the shoe: the deal order is player, dealer up, player, dealer hole, so pull `plan.p1` to `shoePos`, `plan.up` to `shoePos + 1`, `plan.p2` to `shoePos + 2` (a rank of 0 means leave it; if the exact rank is gone, fall back to any card of the same value, then leave it). With `noDealerBlackjack`, if the card at `shoePos + 3` would make a dealer natural, swap it for the nearest later card that does not. Clears the previous round's cards, emits `handStarted { item: plan.item }` and `sfx chip`, enters `deal`.
3. `deal`: one card every `TIMING.dealGap`, each with `cardDealt` and `sfx card`. Face-up cards add to `runningCount` as they are dealt; the hole card is counted when it is revealed.
4. After the fourth card: if `plan.insurance` and the upcard is an ace → `insurance` phase (`insuranceOffered`, `table.item = INSURANCE_ITEM`); `insure` / `noInsure` are graded (the book says `noInsure`) with `decisionGraded { item: 280, hand: 0, … }`, then a `feedback` phase like any decision. Insurance costs half a unit and pays 2:1 if the dealer has blackjack.
5. Dealer peek (upcard ace or ten-value): a dealer natural reveals the hole card (`holeRevealed`, `sfx flip`) and settles every hand at once. Otherwise a player natural settles at once as `blackjack` (reveal and count the hole card too). Neither case has a decision.
6. `player`: sets `legal` and `item` (the cell from `cellOf(cards, up, legal.split)`) for the active hand. On a legal action in `w.input.choice`: grade it (`correct = bookAction(item, legal.double)`), fill `table.last`, bump the hand's `graded` / `wrong`, emit `decisionGraded` and `sfx correct` or `sfx wrong`, apply the action at once (hit and double deal a card with `cardDealt`; split makes two hands, each given a second card, and emits `handSplit`), then enter `feedback`. An illegal or irrelevant choice is ignored. While not in `player`, `legal` is all false and `item` is −1 (except during `insurance`).
7. `feedback`: lasts `TIMING.feedbackRight` after a right decision. After a wrong one it lasts until `next` arrives, but never less than `feedbackWrongMin` and never more than `feedbackWrongMax`. Then: the same hand again if it can still act; else the next hand; else `dealer`.
8. A hand is done when it stands, doubles, busts or reaches 21. Split aces get one card each and are done. After a split, hands play left to right.
9. `dealer`: if every player hand is bust, reveal the hole card and draw nothing. Otherwise reveal after `holeReveal`, then draw one card every `dealerGap` while `dealerShouldDraw`. Then settle: `handSettled` per hand, one result sound for the best result (`win`, `lose`, `push`, `blackjack`), `settle` for `TIMING.settle`, then a `handGap`, then `idle`: `rounds++`, `shuffleDue = shoePos >= RULES.cutCard`, and `roundOver { net, graded, wrong, best }` (`net` includes insurance). `next` ends the dealer's waits, the settle and the gap early.
10. `abandonRound(w)`: clears the round and returns to `idle` without `roundOver`.
11. While `w.phase !== 'play'` the table does nothing: it freezes as it is (the walk-out is shown over the last position).
12. `tableModule`: one system, `table`. No layers. `phaseT` counts seconds in the current phase. Per-world private state (insured flag, deal progress, the plan) in a `WeakMap<World, …>`.

## Tests
Headless tests with `createWorld` + the table's system only (drive it by calling `requestDeal` and writing `w.input.choice`), using `noDealerBlackjack` and stacked plans to script hands: a full round of each kind (stand, hit to bust, double, split then play both, split aces, player blackjack, dealer blackjack with and without insurance, push); `decisionGraded` is right for the book's play and wrong otherwise, with the right `item`, for a first decision and for a third-card decision; double is illegal on three cards; a second split is refused; timings (cards 0.18 s apart; wrong feedback can't be skipped before 0.8 s and ends by 5 s); `next` skips the dealer; `runningCount` equals the Hi-Lo sum of every card that has been face up, over 200 random rounds, including across a reshuffle (reset to 0); the shoe's multiset is intact after stacking; determinism (same seed and choices → same event log).

## Acceptance criteria
- [x] A scripted 200-round headless run ends with the table `idle`, 200 `roundOver` events and a consistent running count
- [x] Every event in the table's section of `engine/events.ts` is emitted by this module
- [x] build, test, lint pass; committed

## Out of scope
Choosing the hands, memory, XP, strikes, Vig: T18. Drawing: T12. Count checks: T11.

## Contracts touched
Reads `sim/types.ts`, `engine/events.ts`. No changes planned. If `Table` needs another public field (for example an `insured` flag the view should show), add it additively and say so.

## Ports
Dev server `5110` (`npm run dev -- --port 5110`), always with `?mute` on the URL. E2E: `E2E_PORT=5160 npm run e2e`.

## Contract changes
None. No file outside `src/game/table/**` was touched except this ticket. `Table` gained no fields: the insured flag and the rest of the round's private state are in a `WeakMap<World, …>`.

## Notes
**API** (`src/game/table/index.ts`, signatures unchanged from the stub): `DealPlan`, `FAIR_DEAL`, `newShoe(w, burn = 0)`, `requestDeal(w, plan = FAIR_DEAL)`, `abandonRound(w)`, `tableModule` (one system, `table`; no layers, no `init`). Tests are in `src/game/table/table.test.ts` (39).

**Event order, as emitted**
- `requestDeal`: (`shuffled`, `sfx shuffle` if a shuffle was needed) → `handStarted` → `sfx chip`. The first card goes out on the table's next update, so on the same tick when the director (which runs first) asks.
- Each card: `cardDealt` then `sfx card`. `hand.done` and `runningCount` are already updated when `cardDealt` fires.
- A decision: `table.last` and the hand's `graded` / `wrong` are written, then `decisionGraded`, then `sfx correct` / `wrong`, **then** the action is applied (`cardDealt`…; a split is `handSplit`, then `cardDealt` for hand 0 index 1, then hand 1 index 1), then the phase becomes `feedback`. So during `decisionGraded` the phase is still `player` (or `insurance`) and the cards are as they were when the player chose.
- Settle: `holeRevealed` + `sfx flip` (if still hidden) → `handSettled` per hand, left to right → one result sound. A round whose best result is `bust` plays `lose`.
- `roundOver` is the last thing the table does in the round and the table is already `idle`, so a listener may call `requestDeal` or `newShoe` from inside it.

**Decisions where the brief was open**
- **One more `dealGap` after the hole card** before the insurance offer, the peek, or the first decision, so the fourth card has landed before a button lights up or a natural settles. The first decision comes 4 × 0.18 s after the first card.
- **The deal timer carries its remainder**, so cards are 0.18 s apart on average (11, 11, 10 ticks…) instead of drifting to 11 ticks each.
- **Dealer pacing:** reveal at `holeReveal`, then every `dealerGap` either a draw or, when the dealer is finished, the settle. So there is one `dealerGap` beat between the dealer's last card (or the reveal, if he stands pat) and the results.
- **All hands bust:** the hole card is turned and the round settles on the first tick of the `dealer` phase, with no wait. (The `dealer` phase is still entered, for one tick.)
- **`next` in `dealer`** plays the whole dealer hand out in that tick (reveal, every draw, settle). **`next` in `settle`** ends the result time; the gap then starts and a second `next` ends that. The gap is not a phase of its own: `phase` stays `settle` through it (`TablePhase` has no gap), and `phaseT` keeps counting.
- **`next` does not shorten right feedback** (0.25 s). Wrong feedback: nothing before 0.8 s; a `next` held or repeated ends it on the first tick at or after 0.8 s; it ends itself at 5 s.
- **Insurance** is offered whenever the plan says so and the upcard is an ace, including when the player holds a blackjack. The grade is counted on hand 0 (`graded`, and `wrong` if taken), so `roundOver.graded` includes it and a round that ends on a dealer blackjack after an insurance answer has `graded: 1`. The stake is half a unit: taken and lost −0.5, taken against a blackjack +1 (`RULES.insurancePays`). It appears only in `roundOver.net`; there is no event for the insurance bet's own result.
- **The insurance answer** (`noInsure`) is a constant in this file, as the ticket says: `content/book.ts` has no lookup for item 280. If the book gains one, use it here.
- **Naturals:** a dealer natural or a player natural goes straight from the deal (or from the insurance feedback) to `settle`; the `player` and `dealer` phases are skipped. A player natural reveals and counts the hole card whatever the upcard.
- **`abandonRound` leaves the cards where they lie** (hands, dealer, hole still hidden and not counted) and only sets the phase to `idle`, clears `legal` and `item`, and updates `shuffleDue`. The ticket says "clears the round"; the cards are kept so the walk-out spotlight (T17) has something to light, and the next `requestDeal` clears them. It does not bump `rounds`. Calling it while idle does nothing.
- **A deal also reshuffles when fewer than 30 cards are left** (`MIN_ROUND_CARDS`, a safety constant in this file), not only when the shoe is empty or `shuffleDue`. It can only matter after `newShoe` with a burn deeper than the design uses (max 156 of 312), and it stops a round from running the shoe dry.
- **`newShoe` builds a new array** each time (`table.shoe` is replaced, not shuffled in place) and clamps `burn` to 0..312. It does not check the phase: calling it mid-round would change the cards to come, so the director should call it only while idle.
- **`requestDeal` reuses the `hands` and `dealer` arrays** (emptied in place) and puts one empty hand in `hands` at once, so `hands[0]` exists through the whole round.
- **A split** inserts the new hand right after the active one; both are `fromSplit`, the original first card stays at index 0, the second hand starts with `graded: 0`. Both second cards are dealt in the same tick as the split.
- **`noDealerBlackjack`** only swaps the hole card. A player natural can still be dealt if the plan asks for one (A + ten).

**For T18 (the director)**
- The director runs before the table. To act "after the feedback" (the third strike), watch for `table.phase` leaving `feedback`: nothing else has happened on that tick (the next phase's first card or reveal comes on a later update), so `abandonRound` then is clean. `abandonRound` from inside a `decisionGraded` listener is also safe: the action is then not applied.
- A reshuffle inside `requestDeal` always burns 0. For unit 11, check `table.shuffleDue` at `roundOver` and call `newShoe(w, burn)` yourself before the next deal.
- A counted hand is `roundOver.graded > 0`. Rounds settled by a natural have `graded: 0` (or 1 if insurance was answered).
- While `w.phase !== 'play'` the table ignores updates entirely (`phaseT` stops too) and `requestDeal` returns false.

**For T12 / T13 / T17 (drawing)**
- During `insurance`, `legal` is all false and `item` is 280. During `feedback`, `item` is −1 and `table.last` says what was graded.
- After a hit that busts or a double, the hand is already `done` and holds its new card while the feedback shows.

**Verified**
- `npm run build`, `npm run test` (568 tests, 39 of them here), `npm run lint`, and `E2E_PORT=5160 npm run e2e` (6 passed) in this worktree.
- The 200-round random run checks the running count against the events on every tick, over several reshuffles, and that every table event and every table sound id was emitted.

**Not verified**
- Nothing was looked at in a browser: this module draws nothing and the director is still a stub, so no cards are dealt in the running game. The dev server was not started.
- "No allocation per tick" is by reading the code, not measured. Per round (not per tick) there are a few small allocations: one `Hand` (two on a split), the `settleHand` result per hand, and the event payload objects.
- The feel of the timings (the extra `dealGap`, the dealer's last beat) has only been checked as numbers.

**Follow-ups**
- T18: see above. T21: decide by eye whether the extra `dealGap` before the first decision and the instant settle on an all-bust round feel right.
