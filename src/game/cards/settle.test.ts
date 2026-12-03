import { describe, expect, it } from 'vitest';
import { RULES, handTotal } from '../../content/rules';
import { createRng } from '../../engine/rng';
import { ACTIONS, type Action, type Card, type Hand, type HandResult } from '../../sim/types';
import {
  bestResult,
  buildShoe,
  dealerHasBlackjack,
  dealerShouldDraw,
  isBlackjack,
  isFinished,
  legalActions,
  newHand,
  settleHand,
  shuffle,
} from './index';
import { cards } from './testkit';

function settle(player: string[], dealer: string[], opts: Partial<Hand> = {}) {
  return settleHand({ ...newHand(cards(...player)), ...opts }, cards(...dealer));
}

describe('settleHand', () => {
  it('a bust loses the stake whatever the dealer has', () => {
    expect(settle(['T', '6', '9'], ['T', '7'])).toEqual({ result: 'bust', net: -1 });
    expect(settle(['T', '6', '9'], ['T', '6', '8'])).toEqual({ result: 'bust', net: -1 });
    expect(settle(['6', '5', 'T', 'T'], ['T', '7'], { doubled: true })).toEqual({
      result: 'bust',
      net: -2,
    });
  });

  it('a blackjack pays 3:2', () => {
    expect(settle(['A', 'K'], ['T', '9'])).toEqual({ result: 'blackjack', net: 1.5 });
    expect(settle(['A', 'K'], ['7', '4', 'T'])).toEqual({ result: 'blackjack', net: 1.5 });
    expect(RULES.blackjackPays).toBe(1.5);
  });

  it('blackjack against dealer blackjack pushes', () => {
    expect(settle(['A', 'K'], ['Q', 'A'])).toEqual({ result: 'push', net: 0 });
  });

  it('a dealer blackjack beats everything else, a 21 included', () => {
    expect(settle(['T', '9'], ['A', 'K'])).toEqual({ result: 'lose', net: -1 });
    expect(settle(['7', '7', '7'], ['A', 'K'])).toEqual({ result: 'lose', net: -1 });
    expect(settle(['A', 'K'], ['A', 'K'], { fromSplit: true })).toEqual({
      result: 'lose',
      net: -1,
    });
  });

  it('a two-card 21 after a split is a win, not a blackjack', () => {
    expect(settle(['A', 'K'], ['T', '9'], { fromSplit: true })).toEqual({ result: 'win', net: 1 });
    expect(settle(['A', 'K'], ['7', '4', 'T'], { fromSplit: true })).toEqual({
      result: 'push',
      net: 0,
    });
  });

  it('a dealer bust pays every standing hand', () => {
    expect(settle(['T', '2'], ['T', '6', '9'])).toEqual({ result: 'win', net: 1 });
  });

  it('otherwise the totals are compared', () => {
    expect(settle(['T', '9'], ['T', '8'])).toEqual({ result: 'win', net: 1 });
    expect(settle(['T', '7'], ['T', '8'])).toEqual({ result: 'lose', net: -1 });
    expect(settle(['T', '8'], ['9', '9'])).toEqual({ result: 'push', net: 0 });
    expect(settle(['A', '7'], ['T', '7'])).toEqual({ result: 'win', net: 1 });
  });

  it('doubled hands win or lose 2', () => {
    expect(settle(['6', '5', 'T'], ['T', '8'], { doubled: true })).toEqual({
      result: 'win',
      net: 2,
    });
    expect(settle(['6', '5', '2'], ['T', '8'], { doubled: true })).toEqual({
      result: 'lose',
      net: -2,
    });
    expect(settle(['6', '5', '7'], ['T', '8'], { doubled: true })).toEqual({
      result: 'push',
      net: 0,
    });
    expect(settle(['6', '5', '2'], ['T', '6', 'T'], { doubled: true })).toEqual({
      result: 'win',
      net: 2,
    });
  });

  it('leaves the hand untouched', () => {
    const h = newHand(cards('T', '9'));
    settleHand(h, cards('T', '8'));
    expect(h.result).toBeNull();
    expect(h.done).toBe(false);
  });
});

describe('bestResult', () => {
  it('orders blackjack > win > push > lose > bust', () => {
    const order: HandResult[] = ['bust', 'lose', 'push', 'win', 'blackjack'];
    for (let i = 0; i < order.length; i++) {
      for (let j = 0; j < order.length; j++) {
        const a = order[i] as HandResult;
        const b = order[j] as HandResult;
        expect(bestResult([a, b])).toBe(order[Math.max(i, j)]);
      }
    }
    expect(bestResult(['bust'])).toBe('bust');
    expect(bestResult(['lose', 'bust', 'win'])).toBe('win');
    expect(bestResult([])).toBe('lose');
  });
});

describe('2,000 random rounds', () => {
  it('stay inside the rules', () => {
    const rng = createRng('ROUNDS');
    const shoe = buildShoe();
    shuffle(shoe, rng);
    let pos = 0;
    const draw = (): Card => {
      expect(pos).toBeGreaterThanOrEqual(0);
      expect(pos).toBeLessThan(shoe.length);
      return shoe[pos++] as Card;
    };
    const legal: Record<Action, boolean> = {
      hit: false,
      stand: false,
      double: false,
      split: false,
    };
    const nets = new Set<number>();
    const seen = new Set<HandResult>();
    let splits = 0;
    let doubles = 0;

    for (let round = 0; round < 2000; round++) {
      if (pos >= RULES.cutCard) {
        shuffle(shoe, rng);
        pos = 0;
      }
      const start = pos;
      const hands: Hand[] = [newHand([draw()])];
      const dealer: Card[] = [draw()];
      (hands[0] as Hand).cards.push(draw());
      dealer.push(draw());

      if (!dealerHasBlackjack(dealer)) {
        for (let h = 0; h < hands.length; h++) {
          const hand = hands[h] as Hand;
          if (hand.cards.length === 1) hand.cards.push(draw());
          hand.done = isFinished(hand);
          while (!hand.done) {
            legalActions(hand, hands.length, legal);
            const options = ACTIONS.filter((a) => legal[a]);
            expect(options).toContain('hit');
            expect(options).toContain('stand');
            const action = rng.pick(options);
            if (action === 'stand') {
              hand.done = true;
            } else if (action === 'hit') {
              hand.cards.push(draw());
              hand.done = isFinished(hand);
            } else if (action === 'double') {
              doubles++;
              hand.doubled = true;
              hand.cards.push(draw());
              expect(isFinished(hand)).toBe(true);
              hand.done = true;
            } else {
              splits++;
              expect(hands).toHaveLength(1);
              const moved = hand.cards.pop() as Card;
              hand.fromSplit = true;
              hand.cards.push(draw());
              hands.push(newHand([moved], true));
              hand.done = isFinished(hand);
            }
          }
          legalActions(hand, hands.length, legal);
          expect(ACTIONS.some((a) => legal[a])).toBe(false);
        }
        const live = hands.some((h) => handTotal(h.cards).total <= 21 && !isBlackjack(h));
        while (live && dealerShouldDraw(dealer)) dealer.push(draw());
        if (live) expect(handTotal(dealer).total).toBeGreaterThanOrEqual(17);
      }

      expect(hands.length).toBeLessThanOrEqual(2);
      const results: HandResult[] = [];
      for (const hand of hands) {
        const { result, net } = settleHand(hand, dealer);
        results.push(result);
        seen.add(result);
        nets.add(net);
        const total = handTotal(hand.cards).total;
        expect(result === 'bust').toBe(total > 21);
        expect([-2, -1, 0, 1, 1.5, 2]).toContain(net);
        if (Math.abs(net) === 2) expect(hand.doubled).toBe(true);
        if (result === 'blackjack') {
          expect(net).toBe(1.5);
          expect(hand.fromSplit).toBe(false);
          expect(hand.cards).toHaveLength(2);
        }
        if (result === 'push') expect(net).toBe(0);
        if (result === 'win') expect(net).toBeGreaterThan(0);
        if (result === 'lose' || result === 'bust') expect(net).toBeLessThan(0);
        // A split ace takes exactly one card.
        if (hand.fromSplit && (hand.cards[0] as Card).rank === 1)
          expect(hand.cards).toHaveLength(2);
      }
      expect(results).toContain(bestResult(results));
      expect(pos).toBeGreaterThan(start);
      expect(pos).toBeLessThanOrEqual(shoe.length);
    }

    // The run actually reached every outcome, or the checks above prove little.
    expect([...nets].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 1.5, 2]);
    expect(seen.size).toBe(5);
    expect(splits).toBeGreaterThan(20);
    expect(doubles).toBeGreaterThan(100);
  });
});
