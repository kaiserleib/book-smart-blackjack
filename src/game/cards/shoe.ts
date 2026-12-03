// The shoe: building, shuffling, stacking (pulling a wanted card forward) and counting.
import { RULES, hiLo, rankValue } from '../../content/rules';
import type { Rng } from '../../engine/rng';
import { SUITS, type Card } from '../../sim/types';

// One frozen deck shared by every shoe: cards are immutable, so 312 slots point at 52 objects.
const DECK: readonly Card[] = (() => {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) deck.push(Object.freeze({ rank, suit }));
  }
  return deck;
})();

/** `decks × 52` cards in a fixed order: deck by deck, suit by suit, ace to king. */
export function buildShoe(decks: number = RULES.decks): Card[] {
  const shoe: Card[] = [];
  for (let d = 0; d < decks; d++) {
    for (let i = 0; i < DECK.length; i++) shoe.push(DECK[i] as Card);
  }
  return shoe;
}

/** Fisher–Yates in place. */
export function shuffle(cards: Card[], rng: Rng): void {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const t = cards[i] as Card;
    cards[i] = cards[j] as Card;
    cards[j] = t;
  }
}

function swapInto(shoe: Card[], pos: number, from: number): void {
  if (from === pos) return;
  const t = shoe[pos] as Card;
  shoe[pos] = shoe[from] as Card;
  shoe[from] = t;
}

/**
 * Swaps the first card of exactly `rank` at index ≥ `pos` into `pos`.
 * False, with the shoe unchanged, if there is none.
 */
export function pullRank(shoe: Card[], pos: number, rank: number): boolean {
  for (let i = Math.max(0, pos); i < shoe.length; i++) {
    if ((shoe[i] as Card).rank === rank) {
      swapInto(shoe, pos, i);
      return true;
    }
  }
  return false;
}

/** As `pullRank`, but by blackjack value (1..10), so "a ten" is the nearest ten-value card. */
export function pullValue(shoe: Card[], pos: number, value: number): boolean {
  for (let i = Math.max(0, pos); i < shoe.length; i++) {
    if (rankValue((shoe[i] as Card).rank) === value) {
      swapInto(shoe, pos, i);
      return true;
    }
  }
  return false;
}

/**
 * Swaps the first card at index ≥ `pos` for which `pred` is false into `pos`.
 * False, with the shoe unchanged, if every remaining card matches `pred`.
 */
export function pullNot(shoe: Card[], pos: number, pred: (c: Card) => boolean): boolean {
  for (let i = Math.max(0, pos); i < shoe.length; i++) {
    if (!pred(shoe[i] as Card)) {
      swapInto(shoe, pos, i);
      return true;
    }
  }
  return false;
}

/** Fills `out[1..13]` with how many of each rank remain from `pos` (`out[0]` is zeroed). */
export function ranksLeft(shoe: readonly Card[], pos: number, out: number[]): void {
  for (let r = 0; r <= 13; r++) out[r] = 0;
  for (let i = Math.max(0, pos); i < shoe.length; i++) {
    const rank = (shoe[i] as Card).rank;
    out[rank] = (out[rank] as number) + 1;
  }
}

/** Hi-Lo sum of `cards[from..to)`. */
export function countOf(cards: readonly Card[], from = 0, to: number = cards.length): number {
  let sum = 0;
  const end = Math.min(to, cards.length);
  for (let i = Math.max(0, from); i < end; i++) sum += hiLo((cards[i] as Card).rank);
  return sum;
}
