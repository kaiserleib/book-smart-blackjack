# T01 — Cards: the rules engine
Status: done
Wave: 1 · Depends on: T00 · Blocks: T10, T21

## Goal
A pure blackjack rules library in `src/game/cards/`: the shoe, legal actions, the dealer's draw rule and settling. The table module (T10) is a state machine wrapped around these functions, so every rule in `docs/design.md` → "The table rules" is decided and tested here.

## Owns
`src/game/cards/**`

Everything else is read-only. This ticket's file (`tickets/T01-cards.md`) is yours to update.

## Read first
`CLAUDE.md`, then `tickets/README.md` → "Rules for every ticket". Then: `docs/design.md` → "The table rules", "The book" (classification only, to see how `canSplit` and `canDouble` are used). `src/content/rules.ts` (already has `RULES`, `rankValue`, `hiLo`, `handTotal`, `isNatural`, `decksLeft`, `trueCount`: use them, don't duplicate). `src/sim/types.ts` (`Card`, `Hand`, `HandResult`, `Action`). `src/engine/rng.ts` (`Rng`).

## Requirements
1. Export from `src/game/cards/index.ts` (pure functions, no world, no events, no module export needed):
   - `buildShoe(decks = RULES.decks): Card[]`: `decks × 52` cards in a fixed order. Card objects are immutable and may be shared.
   - `shuffle(cards: Card[], rng: Rng): void`: Fisher–Yates in place, using only `rng`.
   - `newHand(cards?: Card[], fromSplit = false): Hand`.
   - `legalActions(hand: Hand, handCount: number, out: Record<Action, boolean>): void`: writes all four flags. Hit and stand: the hand is not done. Double: exactly two cards, and not a split ace. Split: exactly two cards of equal `rankValue`, and `handCount === 1` (one split per round).
   - `canDouble(hand, handCount)` and `canSplit(hand, handCount)` as booleans (the same rules).
   - `dealerShouldDraw(cards: readonly Card[]): boolean`: total under 17; stands on soft 17.
   - `isBlackjack(hand: Hand): boolean`: a natural that did not come from a split. `dealerHasBlackjack(cards)`.
   - `settleHand(hand: Hand, dealer: readonly Card[]): { result: HandResult; net: number }`: bust → `bust`, −1 (−2 doubled); player blackjack vs dealer blackjack → `push`, 0; player blackjack → `blackjack`, +1.5; dealer blackjack → `lose`; dealer bust → `win`; otherwise compare totals. Doubled hands win or lose 2.
   - `bestResult(results: readonly HandResult[]): HandResult`: the best of a round, ordered blackjack > win > push > lose > bust (for the one settle sound).
   - `pullRank(shoe: Card[], pos: number, rank: number): boolean`: finds the first card with that exact rank at index ≥ `pos` and swaps it into `pos`; false (shoe unchanged) if there is none. `pullValue(shoe, pos, value)` does the same by `rankValue` (so "a ten" can be any ten-value card), preferring the nearest.
   - `pullNot(shoe, pos, pred: (c: Card) => boolean): boolean`: swaps the first card at index ≥ `pos` for which `pred` is false into `pos` (used to swap out a hole card that would make a dealer blackjack).
   - `ranksLeft(shoe: readonly Card[], pos: number, out: number[]): void`: fills `out[1..13]` with how many of each rank remain from `pos`.
   - `countOf(cards: readonly Card[], from = 0, to = cards.length): number`: Hi-Lo sum.
   - `totalText(cards: readonly Card[]): string`: `"16"`, `"SOFT 18"`, `"BUST"`, `"21"`; and `"BLACKJACK"` only through `isBlackjack` callers (give it an optional flag).
2. No allocation is needed in `legalActions`, `dealerShouldDraw`, `pullRank`, `countOf`.
3. Keep the file split sensible (`shoe.ts`, `hand.ts`, `settle.ts`, re-exported from `index.ts`).

## Tests
Vitest beside the source. A shuffled shoe has 312 cards, 24 of each rank, and the same seed gives the same order. Every row of the rules table has a test: soft 17 stands; split aces can't double or hit beyond one card is the table's job but `legalActions` must refuse double on a split ace; K+Q can split; a second split is refused; a two-card 21 after a split is a `win`, not a `blackjack`; doubled win is +2; blackjack vs dealer blackjack pushes; `pullRank` keeps the multiset of the shoe unchanged and never touches cards before `pos`.

## Acceptance criteria
- [x] `npm run test` covers every exported function
- [x] A property-style test: 2,000 random rounds played with the functions never produce a negative shoe position, a hand over 21 that is not `bust`, or a net outside {−2, −1, 0, 1, 1.5, 2}
- [x] build, test, lint pass; committed

## Out of scope
World state, phases, timing, events: T10. Choosing which cards to stack: T02.

## Contracts touched
Reads `sim/types.ts`. No changes planned.

## Ports
Dev server `5101` (`npm run dev -- --port 5101`), always with `?mute` on the URL. E2E: `E2E_PORT=5151 npm run e2e`.

## Contract changes
None. Nothing outside `src/game/cards/**` and this file was touched.

## Notes
**API** (all from `src/game/cards/index.ts`; pure, no module export, so `src/game/modules.ts` is unaffected):
`buildShoe`, `shuffle`, `pullRank`, `pullValue`, `pullNot`, `ranksLeft`, `countOf` (`shoe.ts`); `newHand`, `legalActions`, `canDouble`, `canSplit`, `isFinished`, `dealerShouldDraw`, `isBlackjack`, `dealerHasBlackjack`, `totalText` (`hand.ts`); `settleHand`, `bestResult` (`settle.ts`). `testkit.ts` is a test helper (`cards('A', 'K', '7h')`), not exported from the index.

**Decisions where the brief was open**
- **`isFinished(hand)` is an extra export**, not in the brief: true when the rules leave no decision (total ≥ 21 including a blackjack, doubled with its third card, split ace with its second card). T10 should set `hand.done = isFinished(hand)` after every card rather than restating those rules. Nothing here ever writes `hand.done`.
- **`newHand` always returns `done: false`**, even for a two-card 21. The table decides when a hand is done (see `isFinished`).
- **`canDouble` and `canSplit` are false on a done hand**, so `legalActions` on a done hand writes four falses.
- **A "split ace" is a `fromSplit` hand whose first card is an ace.** T10 must keep the original card at index 0 when it splits (the natural way). An ace drawn onto a split 5 can still double.
- **A one-card hand** (a split hand waiting for its second card) reports hit and stand legal, double and split not. T10 should deal the second card before asking for a decision.
- **`settleHand` does not mutate the hand**: the table writes `hand.result`. It returns a fresh object per call (once per hand per round, not a hot path).
- **Settle order**: bust first (a bust is `bust` even against a dealer blackjack or a dealer bust), then player blackjack (push against a dealer blackjack), then dealer blackjack beats everything else, including a drawn 21 and a split A+K, at −1 (−2 if doubled; the peek makes that unreachable at the table).
- **`bestResult([])` is `lose`.**
- **`pullValue`** takes blackjack values 1..10 (1 = ace) and picks the first match at index ≥ `pos`, which is the nearest. All three pull functions swap, so the displaced card goes to where the pulled one was; with the wanted card already at `pos` they return true and move nothing. **`pullNot`** returns false if every remaining card matches the predicate.
- **`ranksLeft`** also zeroes `out[0]`, so a reused array needs no clearing by the caller.
- **`buildShoe` order**: deck by deck, suits in `SUITS` order, ace to king. All shoes share 52 frozen `Card` objects.
- **`shuffle`** makes exactly `n − 1` calls to `rng.int`.
- **`totalText`**: `totalText(cards, blackjack = false)`. A soft 21 reads `"21"`, not `"SOFT 21"`; an empty hand reads `"0"`.
- `RULES.maxSplits`, `doubleAfterSplit`, `dealerStandsSoft17`, `dealerStand` and `blackjackPays` are read rather than hardcoded.
- `hand.ts` has a private allocation-free `bestTotal` because `handTotal` in `content/rules.ts` returns an object and requirement 2 asks for no allocation in `legalActions` and `dealerShouldDraw`. It is a second copy of the ace arithmetic; a test checks it against `handTotal` for every hand of up to three cards. If `content/rules.ts` gains a number-only total, drop it.

**Not verified**
- Nothing here is visual, so no browser was opened and the dev server and e2e were not run (nothing imports this folder yet).
- "No allocation" in the listed functions is by reading the code, not measured.
- Insurance is not handled here (no function was asked for); its payout is T10's, from `RULES.insurancePays`.

**Follow-ups**
- T10: use `isFinished`, `settleHand`, `bestResult`; pass `table.hands.length` as `handCount`.
- T02/T18 (stacking): the pull functions never look before `pos`, so stack from `shoePos` forward in deal order (player, dealer up, player, hole).
