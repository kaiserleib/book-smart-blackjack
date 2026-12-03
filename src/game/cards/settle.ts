// Settling: how each hand came out against the dealer, in bet units.
import { RULES, handTotal } from '../../content/rules';
import type { Card, Hand, HandResult } from '../../sim/types';
import { dealerHasBlackjack, isBlackjack } from './hand';

/**
 * Result and net units for one hand (bet 1, or 2 doubled). Does not write `hand.result`:
 * that is the table's.
 */
export function settleHand(
  hand: Hand,
  dealer: readonly Card[],
): { result: HandResult; net: number } {
  const stake = hand.doubled ? 2 : 1;
  const player = handTotal(hand.cards).total;
  if (player > 21) return { result: 'bust', net: -stake };

  const dealerBj = dealerHasBlackjack(dealer);
  if (isBlackjack(hand)) {
    return dealerBj
      ? { result: 'push', net: 0 }
      : { result: 'blackjack', net: RULES.blackjackPays };
  }
  // A dealer blackjack beats every other hand, a drawn or split 21 included.
  if (dealerBj) return { result: 'lose', net: -stake };

  const house = handTotal(dealer).total;
  if (house > 21 || player > house) return { result: 'win', net: stake };
  if (player < house) return { result: 'lose', net: -stake };
  return { result: 'push', net: 0 };
}

const ORDER: readonly HandResult[] = ['bust', 'lose', 'push', 'win', 'blackjack'];

/** The best result of a round (blackjack > win > push > lose > bust). An empty round is `lose`. */
export function bestResult(results: readonly HandResult[]): HandResult {
  let best = -1;
  for (let i = 0; i < results.length; i++) {
    const rank = ORDER.indexOf(results[i] as HandResult);
    if (rank > best) best = rank;
  }
  return best < 0 ? 'lose' : (ORDER[best] as HandResult);
}
