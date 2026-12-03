// Hands: what a player may do with one, when it is finished, and the dealer's draw rule.
import { RULES, handTotal, isNatural, rankValue } from '../../content/rules';
import type { Action, Card, Hand } from '../../sim/types';

export function newHand(cards: Card[] = [], fromSplit = false): Hand {
  return { cards, doubled: false, fromSplit, done: false, result: null, graded: 0, wrong: 0 };
}

// `handTotal` returns an object; the per-decision checks below need the number only,
// without allocating. hand.test.ts holds the two to the same answer.
function bestTotal(cards: readonly Card[]): number {
  let total = 0;
  let ace = false;
  for (let i = 0; i < cards.length; i++) {
    const v = rankValue((cards[i] as Card).rank);
    total += v;
    if (v === 1) ace = true;
  }
  return ace && total + 10 <= 21 ? total + 10 : total;
}

function isSplitAce(hand: Hand): boolean {
  return hand.fromSplit && hand.cards.length > 0 && (hand.cards[0] as Card).rank === 1;
}

/**
 * Double: a live hand of exactly two cards that is not a split ace. `_handCount`
 * (`table.hands.length`) doesn't matter under these rules; it keeps the shape of `canSplit`.
 */
export function canDouble(hand: Hand, _handCount: number): boolean {
  if (hand.done || hand.cards.length !== 2) return false;
  if (hand.fromSplit && !RULES.doubleAfterSplit) return false;
  return !isSplitAce(hand);
}

/** Split: a live hand of two equal-value cards (any two tens), and no split yet this round. */
export function canSplit(hand: Hand, handCount: number): boolean {
  if (hand.done || hand.cards.length !== 2) return false;
  if (handCount - 1 >= RULES.maxSplits) return false;
  return rankValue((hand.cards[0] as Card).rank) === rankValue((hand.cards[1] as Card).rank);
}

/** Writes all four flags for `hand`. */
export function legalActions(hand: Hand, handCount: number, out: Record<Action, boolean>): void {
  const live = !hand.done;
  out.hit = live;
  out.stand = live;
  out.double = canDouble(hand, handCount);
  out.split = canSplit(hand, handCount);
}

/**
 * True once the rules leave no decision on the hand: bust, 21 (a blackjack included),
 * doubled with its one card, or a split ace with its one card. The table sets `hand.done`.
 */
export function isFinished(hand: Hand): boolean {
  const n = hand.cards.length;
  if (bestTotal(hand.cards) >= 21) return true;
  if (hand.doubled && n >= 3) return true;
  return isSplitAce(hand) && n >= 2;
}

/** The dealer draws under 17 and stands on every 17, soft 17 included. */
export function dealerShouldDraw(cards: readonly Card[]): boolean {
  const total = bestTotal(cards);
  if (total < RULES.dealerStand) return true;
  if (RULES.dealerStandsSoft17 || total > RULES.dealerStand) return false;
  // Hit-soft-17 tables: a 17 that still counts an ace as 11 draws.
  return handTotal(cards).soft;
}

/** A natural that did not come from a split. */
export function isBlackjack(hand: Hand): boolean {
  return !hand.fromSplit && isNatural(hand.cards);
}

export function dealerHasBlackjack(cards: readonly Card[]): boolean {
  return isNatural(cards);
}

/** `"16"`, `"SOFT 18"`, `"21"`, `"BUST"`; `"BLACKJACK"` when the caller says it is one (`isBlackjack`). */
export function totalText(cards: readonly Card[], blackjack = false): string {
  if (blackjack) return 'BLACKJACK';
  const { total, soft } = handTotal(cards);
  if (total > 21) return 'BUST';
  return soft && total < 21 ? `SOFT ${total}` : `${total}`;
}
