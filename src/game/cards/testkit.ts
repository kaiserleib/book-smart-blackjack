// Test helpers only.
import type { Card, Suit } from '../../sim/types';

const RANKS: Record<string, number> = { A: 1, T: 10, J: 11, Q: 12, K: 13 };

/** `cards('A', 'K', '7')` → spades unless a suit letter follows (`'7h'`). */
export function cards(...names: string[]): Card[] {
  return names.map((n) => {
    const rank = RANKS[n[0] as string] ?? Number(n[0]);
    return { rank, suit: (n[1] ?? 's') as Suit };
  });
}
