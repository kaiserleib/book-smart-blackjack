// The blackjack rules engine. Pure functions over `Card[]` and `Hand`: no world, no events,
// no drawing. The arithmetic every module shares (totals, Hi-Lo, true count) is in
// `src/content/rules.ts`.
export { buildShoe, countOf, pullNot, pullRank, pullValue, ranksLeft, shuffle } from './shoe';
export {
  canDouble,
  canSplit,
  dealerHasBlackjack,
  dealerShouldDraw,
  isBlackjack,
  isFinished,
  legalActions,
  newHand,
  totalText,
} from './hand';
export { bestResult, settleHand } from './settle';
