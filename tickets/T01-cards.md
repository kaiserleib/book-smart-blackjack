# T01 — Cards: the rules engine
Status: todo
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
- [ ] `npm run test` covers every exported function
- [ ] A property-style test: 2,000 random rounds played with the functions never produce a negative shoe position, a hand over 21 that is not `bust`, or a net outside {−2, −1, 0, 1, 1.5, 2}
- [ ] build, test, lint pass; committed

## Out of scope
World state, phases, timing, events: T10. Choosing which cards to stack: T02.

## Contracts touched
Reads `sim/types.ts`. No changes planned.

## Ports
Dev server `5101` (`npm run dev -- --port 5101`), always with `?mute` on the URL. E2E: `E2E_PORT=5151 npm run e2e`.

## Contract changes
*(Filled in by the implementer.)* Every change made to a contract file or outside **Owns**, or "None".

## Notes
*(Filled in by the implementer.)* The API later tickets will use (exports, layers, events), decisions made where the brief was open, what was not verified, and follow-ups.
