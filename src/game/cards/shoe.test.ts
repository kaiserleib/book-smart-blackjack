import { describe, expect, it } from 'vitest';
import { hiLo } from '../../content/rules';
import { createRng } from '../../engine/rng';
import type { Card } from '../../sim/types';
import { buildShoe, countOf, pullNot, pullRank, pullValue, ranksLeft, shuffle } from './index';
import { cards } from './testkit';

const key = (c: Card) => `${c.rank}${c.suit}`;
const multiset = (cs: readonly Card[]) => cs.map(key).sort().join(' ');

function shuffled(seed: string): Card[] {
  const shoe = buildShoe();
  shuffle(shoe, createRng(seed));
  return shoe;
}

describe('buildShoe and shuffle', () => {
  it('builds 312 cards in a fixed order, 24 of each rank, 6 of each card', () => {
    const shoe = buildShoe();
    expect(shoe).toHaveLength(312);
    expect(shoe.map(key)).toEqual(buildShoe().map(key));
    const left: number[] = [];
    ranksLeft(shoe, 0, left);
    for (let r = 1; r <= 13; r++) expect(left[r]).toBe(24);
    const byCard = new Map<string, number>();
    for (const c of shoe) byCard.set(key(c), (byCard.get(key(c)) ?? 0) + 1);
    expect(byCard.size).toBe(52);
    for (const n of byCard.values()) expect(n).toBe(6);
  });

  it('builds other sizes', () => {
    expect(buildShoe(1)).toHaveLength(52);
    expect(buildShoe(2)).toHaveLength(104);
  });

  it('a shuffled shoe keeps its cards, and the same seed gives the same order', () => {
    const a = shuffled('SEED');
    expect(a).toHaveLength(312);
    expect(multiset(a)).toBe(multiset(buildShoe()));
    const left: number[] = [];
    ranksLeft(a, 0, left);
    for (let r = 1; r <= 13; r++) expect(left[r]).toBe(24);
    expect(a.map(key)).toEqual(shuffled('SEED').map(key));
    expect(a.map(key)).not.toEqual(shuffled('OTHER').map(key));
    expect(a.map(key)).not.toEqual(buildShoe().map(key));
  });

  it('shuffle draws only from the rng it is given', () => {
    const rng = createRng('X');
    const ref = createRng('X');
    shuffle(buildShoe(1), rng);
    for (let i = 0; i < 51; i++) ref.next();
    expect(rng.next()).toBe(ref.next());
  });
});

describe('pulling cards forward', () => {
  it('pullRank swaps the first exact rank into pos, keeping the multiset and the cards before pos', () => {
    for (let pos = 0; pos < 300; pos += 37) {
      for (let rank = 1; rank <= 13; rank++) {
        const shoe = shuffled(`P${pos}`);
        const before = shoe.slice();
        const first = before.findIndex((c, i) => i >= pos && c.rank === rank);
        expect(pullRank(shoe, pos, rank)).toBe(first >= 0);
        expect(multiset(shoe)).toBe(multiset(before));
        expect(shoe.slice(0, pos)).toEqual(before.slice(0, pos));
        if (first >= 0) {
          expect(shoe[pos]).toBe(before[first]);
          expect(shoe[first]).toBe(before[pos]);
          // Nothing else moved.
          const moved = shoe.filter((c, i) => c !== before[i]).length;
          expect(moved).toBeLessThanOrEqual(2);
        }
      }
    }
  });

  it('pullRank returns false and leaves the shoe alone when the rank is gone', () => {
    const shoe = cards('2', '3', 'K', '4');
    const before = shoe.slice();
    expect(pullRank(shoe, 3, 13)).toBe(false);
    expect(pullRank(shoe, 0, 9)).toBe(false);
    expect(pullRank(shoe, 4, 2)).toBe(false);
    expect(shoe).toEqual(before);
    expect(pullRank(shoe, 0, 13)).toBe(true);
    expect(shoe.map((c) => c.rank)).toEqual([13, 3, 2, 4]);
  });

  it('pullValue takes the nearest card of that value, any ten for a ten', () => {
    const shoe = cards('2', '5', 'Q', 'T', 'K');
    expect(pullValue(shoe, 1, 10)).toBe(true);
    expect(shoe.map((c) => c.rank)).toEqual([2, 12, 5, 10, 13]);
    expect(pullValue(shoe, 2, 2)).toBe(false);
    expect(shoe.map((c) => c.rank)).toEqual([2, 12, 5, 10, 13]);
    expect(pullValue(shoe, 0, 1)).toBe(false);
    const aces = cards('9', 'A');
    expect(pullValue(aces, 0, 1)).toBe(true);
    expect(aces.map((c) => c.rank)).toEqual([1, 9]);
  });

  it('pullNot swaps in the first card the predicate rejects', () => {
    const isTen = (c: Card) => c.rank >= 10;
    const shoe = cards('A', 'K', 'Q', '7', 'J');
    expect(pullNot(shoe, 1, isTen)).toBe(true);
    expect(shoe.map((c) => c.rank)).toEqual([1, 7, 12, 13, 11]);
    // Already fine: nothing moves.
    expect(pullNot(shoe, 1, isTen)).toBe(true);
    expect(shoe.map((c) => c.rank)).toEqual([1, 7, 12, 13, 11]);
    expect(pullNot(shoe, 2, isTen)).toBe(false);
    expect(shoe.map((c) => c.rank)).toEqual([1, 7, 12, 13, 11]);
  });
});

describe('counting', () => {
  it('ranksLeft counts from pos and clears what was in out', () => {
    const out = [9, 9, 9];
    ranksLeft(cards('A', 'A', 'K', '5', '5', '5'), 1, out);
    expect(out).toHaveLength(14);
    expect(out[0]).toBe(0);
    expect(out[1]).toBe(1);
    expect(out[5]).toBe(3);
    expect(out[13]).toBe(1);
    expect(out.reduce((a, b) => a + b, 0)).toBe(5);
  });

  it('countOf sums Hi-Lo tags over a range', () => {
    const cs = cards('2', '6', '7', '9', 'T', 'A', 'K');
    expect(countOf(cs)).toBe(cs.reduce((n, c) => n + hiLo(c.rank), 0));
    expect(countOf(cs)).toBe(-1);
    expect(countOf(cs, 0, 2)).toBe(2);
    expect(countOf(cs, 4)).toBe(-3);
    expect(countOf(cs, 2, 4)).toBe(0);
    expect(countOf(cs, 3, 99)).toBe(-3);
    expect(countOf([])).toBe(0);
    expect(countOf(buildShoe())).toBe(0);
  });
});
