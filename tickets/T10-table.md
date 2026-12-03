# T10 — Table: the round
Status: todo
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
- [ ] A scripted 200-round headless run ends with the table `idle`, 200 `roundOver` events and a consistent running count
- [ ] Every event in the table's section of `engine/events.ts` is emitted by this module
- [ ] build, test, lint pass; committed

## Out of scope
Choosing the hands, memory, XP, strikes, Vig: T18. Drawing: T12. Count checks: T11.

## Contracts touched
Reads `sim/types.ts`, `engine/events.ts`. No changes planned. If `Table` needs another public field (for example an `insured` flag the view should show), add it additively and say so.

## Ports
Dev server `5110` (`npm run dev -- --port 5110`), always with `?mute` on the URL. E2E: `E2E_PORT=5160 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
