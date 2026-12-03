// The table rules (docs/design.md → "The table rules") and the card arithmetic every
// module shares. Pure: no world, no rng.
import type { Card } from '../sim/types';

export const RULES = {
  decks: 6,
  /** Reshuffle between rounds once this many cards have left the shoe (75% of 312). */
  cutCard: 234,
  dealerStandsSoft17: true,
  blackjackPays: 1.5,
  insurancePays: 2,
  doubleAfterSplit: true,
  /** Splits allowed per round. */
  maxSplits: 1,
  /** The dealer draws until reaching this. */
  dealerStand: 17,
} as const;

export const SHOE_SIZE = RULES.decks * 52;

/** Blackjack value of a rank: ace 1, faces 10. */
export function rankValue(rank: number): number {
  return rank > 10 ? 10 : rank;
}

/** Hi-Lo tag: 2-6 +1, 7-9 0, tens and aces -1. */
export function hiLo(rank: number): number {
  const v = rankValue(rank);
  return v === 1 || v === 10 ? -1 : v <= 6 ? 1 : 0;
}

/** Best total of a hand. `soft` is true while an ace still counts as 11. */
export function handTotal(cards: readonly Card[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (let i = 0; i < cards.length; i++) {
    const v = rankValue((cards[i] as Card).rank);
    total += v;
    if (v === 1) aces++;
  }
  const soft = aces > 0 && total + 10 <= 21;
  return { total: soft ? total + 10 : total, soft };
}

/** Two cards totalling 21. Whether it pays as a blackjack (not after a split) is the table's call. */
export function isNatural(cards: readonly Card[]): boolean {
  return cards.length === 2 && handTotal(cards).total === 21;
}

/** Decks left, to the nearest half deck, never under half a deck: what a counter reads off the tray. */
export function decksLeft(cardsLeft: number): number {
  return Math.max(0.5, Math.round(cardsLeft / 26) / 2);
}

/** Running count → true count, rounded toward zero. */
export function trueCount(running: number, cardsLeft: number): number {
  return Math.trunc(running / decksLeft(cardsLeft));
}
