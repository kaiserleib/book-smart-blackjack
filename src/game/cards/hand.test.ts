import { describe, expect, it } from 'vitest';
import { handTotal } from '../../content/rules';
import { ACTIONS, type Action } from '../../sim/types';
import {
  canDouble,
  canSplit,
  dealerHasBlackjack,
  dealerShouldDraw,
  isBlackjack,
  isFinished,
  legalActions,
  newHand,
  totalText,
} from './index';
import { cards } from './testkit';

function legal(hand: ReturnType<typeof newHand>, handCount: number): string {
  const out = { hit: false, stand: false, double: false, split: false };
  legalActions(hand, handCount, out);
  return ACTIONS.filter((a: Action) => out[a]).join(' ');
}

describe('newHand', () => {
  it('starts live and clean', () => {
    expect(newHand()).toEqual({
      cards: [],
      doubled: false,
      fromSplit: false,
      done: false,
      result: null,
      graded: 0,
      wrong: 0,
    });
    const cs = cards('8', '8');
    const h = newHand(cs, true);
    expect(h.cards).toBe(cs);
    expect(h.fromSplit).toBe(true);
    expect(newHand().cards).not.toBe(newHand().cards);
  });
});

describe('legal actions', () => {
  it('any first two cards can hit, stand and double', () => {
    expect(legal(newHand(cards('5', '9')), 1)).toBe('hit stand double');
    expect(legal(newHand(cards('A', '7')), 1)).toBe('hit stand double');
  });

  it('three cards can only hit or stand', () => {
    expect(legal(newHand(cards('5', '4', '3')), 1)).toBe('hit stand');
    expect(legal(newHand(cards('4', '4', '4')), 1)).toBe('hit stand');
  });

  it('a pair can split, and any two tens are a pair', () => {
    expect(legal(newHand(cards('8', '8')), 1)).toBe('hit stand double split');
    expect(legal(newHand(cards('K', 'Q')), 1)).toBe('hit stand double split');
    expect(legal(newHand(cards('T', 'J')), 1)).toBe('hit stand double split');
    expect(legal(newHand(cards('A', 'A')), 1)).toBe('hit stand double split');
    expect(canSplit(newHand(cards('9', 'T')), 1)).toBe(false);
  });

  it('a second split is refused', () => {
    expect(legal(newHand(cards('8', '8'), true), 2)).toBe('hit stand double');
    expect(canSplit(newHand(cards('8', '8'), true), 2)).toBe(false);
  });

  it('double after a split is allowed, except on a split ace', () => {
    expect(canDouble(newHand(cards('8', '3'), true), 2)).toBe(true);
    expect(canDouble(newHand(cards('A', '5'), true), 2)).toBe(false);
    expect(legal(newHand(cards('A', '5'), true), 2)).toBe('hit stand');
    // An ace drawn onto a split card is not a split ace.
    expect(canDouble(newHand(cards('5', 'A'), true), 2)).toBe(true);
  });

  it('a one-card hand waiting for its second card can neither double nor split', () => {
    expect(legal(newHand(cards('8'), true), 2)).toBe('hit stand');
  });

  it('a done hand has no actions, and every flag is overwritten', () => {
    const h = newHand(cards('8', '8'));
    h.done = true;
    const out = { hit: true, stand: true, double: true, split: true };
    legalActions(h, 1, out);
    expect(out).toEqual({ hit: false, stand: false, double: false, split: false });
    expect(canDouble(h, 1)).toBe(false);
    expect(canSplit(h, 1)).toBe(false);
  });
});

describe('isFinished', () => {
  it('is true at 21 or over, after a double card, and for a split ace with its card', () => {
    expect(isFinished(newHand(cards('T', '6')))).toBe(false);
    expect(isFinished(newHand(cards('A', 'K')))).toBe(true);
    expect(isFinished(newHand(cards('7', '7', '7')))).toBe(true);
    expect(isFinished(newHand(cards('T', '6', '9')))).toBe(true);
    expect(isFinished(newHand(cards('A', '6')))).toBe(false);

    const doubled = newHand(cards('6', '5'));
    doubled.doubled = true;
    expect(isFinished(doubled)).toBe(false);
    doubled.cards.push(...cards('2'));
    expect(isFinished(doubled)).toBe(true);

    expect(isFinished(newHand(cards('A'), true))).toBe(false);
    expect(isFinished(newHand(cards('A', '4'), true))).toBe(true);
    expect(isFinished(newHand(cards('8', '4'), true))).toBe(false);
  });
});

describe('the dealer', () => {
  it('draws under 17 and stands on every 17, soft 17 included', () => {
    expect(dealerShouldDraw(cards('T', '6'))).toBe(true);
    expect(dealerShouldDraw(cards('A', '5'))).toBe(true);
    expect(dealerShouldDraw(cards('A', '6'))).toBe(false);
    expect(dealerShouldDraw(cards('A', '2', '4'))).toBe(false);
    expect(dealerShouldDraw(cards('T', '7'))).toBe(false);
    expect(dealerShouldDraw(cards('A', '6', 'T'))).toBe(false);
    expect(dealerShouldDraw(cards('A', '5', 'T'))).toBe(true);
    expect(dealerShouldDraw(cards('T', '6', '9'))).toBe(false);
    expect(dealerShouldDraw(cards('5'))).toBe(true);
    expect(dealerShouldDraw([])).toBe(true);
  });

  it('agrees with handTotal for every three-card hand', () => {
    for (let a = 1; a <= 13; a++) {
      for (let b = 1; b <= 13; b++) {
        for (let c = 0; c <= 13; c++) {
          const cs = [a, b, c].filter((r) => r > 0).map((rank) => ({ rank, suit: 's' as const }));
          expect(dealerShouldDraw(cs)).toBe(handTotal(cs).total < 17);
        }
      }
    }
  });

  it('has a blackjack only with two cards', () => {
    expect(dealerHasBlackjack(cards('A', 'Q'))).toBe(true);
    expect(dealerHasBlackjack(cards('T', 'A'))).toBe(true);
    expect(dealerHasBlackjack(cards('T', '5', '6'))).toBe(false);
    expect(dealerHasBlackjack(cards('T', 'T'))).toBe(false);
    expect(dealerHasBlackjack(cards('A'))).toBe(false);
  });
});

describe('isBlackjack', () => {
  it('is a natural that did not come from a split', () => {
    expect(isBlackjack(newHand(cards('A', 'K')))).toBe(true);
    expect(isBlackjack(newHand(cards('A', 'K'), true))).toBe(false);
    expect(isBlackjack(newHand(cards('T', 'A'), true))).toBe(false);
    expect(isBlackjack(newHand(cards('7', '7', '7')))).toBe(false);
    expect(isBlackjack(newHand(cards('A', '9')))).toBe(false);
  });
});

describe('totalText', () => {
  it('names hard, soft, 21 and bust', () => {
    expect(totalText(cards('T', '6'))).toBe('16');
    expect(totalText(cards('A', '7'))).toBe('SOFT 18');
    expect(totalText(cards('A', '7', '9'))).toBe('17');
    expect(totalText(cards('T', '6', '9'))).toBe('BUST');
    expect(totalText(cards('A', 'K'))).toBe('21');
    expect(totalText(cards('7', '7', '7'))).toBe('21');
    expect(totalText(cards('A', 'A'))).toBe('SOFT 12');
    expect(totalText([])).toBe('0');
  });

  it('says BLACKJACK only when told', () => {
    const h = newHand(cards('A', 'K'));
    expect(totalText(h.cards, isBlackjack(h))).toBe('BLACKJACK');
    const split = newHand(cards('A', 'K'), true);
    expect(totalText(split.cards, isBlackjack(split))).toBe('21');
  });
});
