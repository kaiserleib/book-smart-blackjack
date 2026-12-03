// Hand-made table states, for tests and gallery sections that need "a hard 16 against
// a ten, waiting for a decision" without playing up to it. Not used by the game itself.
import { bookAction, cellOf, INSURANCE_ITEM } from '../content/book';
import { hiLo, rankValue } from '../content/rules';
import type { Action, Card, Hand, Suit, TablePhase } from './types';
import { SUITS } from './types';
import type { World } from './world';

/** A card of `rank` (1..13); suits cycle so a fixture looks dealt, not printed. */
export function card(rank: number, i = 0): Card {
  return { rank, suit: SUITS[i % SUITS.length] as Suit };
}

export function hand(ranks: readonly number[], patch: Partial<Hand> = {}): Hand {
  return {
    cards: ranks.map((r, i) => card(r, i)),
    doubled: false,
    fromSplit: false,
    done: false,
    result: null,
    graded: 0,
    wrong: 0,
    ...patch,
  };
}

export interface TableFixture {
  /** Dealer ranks: upcard first, then the hole card and any draws. */
  dealer: readonly number[];
  /** One list of ranks per player hand. */
  hands: readonly (readonly number[])[];
  phase?: TablePhase;
  /** Default: hidden unless the phase is `dealer` or `settle`. */
  holeHidden?: boolean;
  active?: number;
}

/**
 * Puts `w.table` into the given state, with `legal` and `item` worked out the way the
 * table module does for a `player` phase. Returns the book's play for the active hand.
 */
export function setTable(w: World, f: TableFixture): Action {
  const t = w.table;
  const phase = f.phase ?? 'player';
  t.phase = phase;
  t.phaseT = 0;
  t.dealer = f.dealer.map((r, i) => card(r, i + 1));
  t.holeHidden = f.holeHidden ?? (phase !== 'dealer' && phase !== 'settle');
  t.hands = f.hands.map((ranks) => hand(ranks, { fromSplit: f.hands.length > 1 }));
  t.active = f.active ?? 0;
  const h = t.hands[t.active] as Hand;
  const up = (t.dealer[0] as Card).rank;
  const two = h.cards.length === 2;
  const splitAces = h.fromSplit && rankValue((h.cards[0] as Card).rank) === 1;
  const deciding = phase === 'player';
  const canDouble = two && !splitAces;
  const canSplit =
    two &&
    t.hands.length === 1 &&
    rankValue((h.cards[0] as Card).rank) === rankValue((h.cards[1] as Card).rank);
  t.legal.hit = deciding;
  t.legal.stand = deciding;
  t.legal.double = deciding && canDouble;
  t.legal.split = deciding && canSplit;
  const cell = cellOf(h.cards, up, canSplit);
  t.item = deciding ? cell : phase === 'insurance' ? INSURANCE_ITEM : -1;
  let count = 0;
  for (const hd of t.hands) for (const c of hd.cards) count += hiLo(c.rank);
  t.dealer.forEach((c, i) => {
    if (i !== 1 || !t.holeHidden) count += hiLo(c.rank);
  });
  t.runningCount = count;
  return bookAction(cell, canDouble);
}
