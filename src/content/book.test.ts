import { describe, expect, it } from 'vitest';
import type { Card } from '../sim/types';
import {
  BOOK_ROWS,
  bookAction,
  CELL_COUNT,
  cellId,
  cellOf,
  cellsOfRows,
  codeOf,
  colOf,
  INSURANCE_ITEM,
  ITEM_COUNT,
  itemName,
  rowIndex,
  rowOf,
} from './book';
import { decksLeft, handTotal, hiLo, isNatural, trueCount } from './rules';

const c = (...ranks: number[]): Card[] => ranks.map((rank) => ({ rank, suit: 's' }));
/** The book's play for a first two-card hand against an upcard. */
const play = (hand: number[], up: number, canSplit = true, canDouble = true): string =>
  bookAction(cellOf(c(...hand), up, canSplit), canDouble);

describe('rules arithmetic', () => {
  it('totals hands, soft and hard', () => {
    expect(handTotal(c(1, 6))).toEqual({ total: 17, soft: true });
    expect(handTotal(c(1, 6, 10))).toEqual({ total: 17, soft: false });
    expect(handTotal(c(1, 1))).toEqual({ total: 12, soft: true });
    expect(handTotal(c(13, 12))).toEqual({ total: 20, soft: false });
    expect(handTotal(c(1, 13))).toEqual({ total: 21, soft: true });
    expect(isNatural(c(1, 11))).toBe(true);
    expect(isNatural(c(7, 7, 7))).toBe(false);
  });

  it('tags cards Hi-Lo and converts to a true count', () => {
    expect([1, 2, 6, 7, 9, 10, 13].map(hiLo)).toEqual([-1, 1, 1, 0, 0, -1, -1]);
    expect(decksLeft(312)).toBe(6);
    expect(decksLeft(140)).toBe(2.5);
    expect(decksLeft(5)).toBe(0.5);
    expect(trueCount(7, 104)).toBe(3);
    expect(trueCount(-7, 104)).toBe(-3);
    expect(trueCount(5, 312)).toBe(0);
  });
});

describe('the book', () => {
  it('has 28 rows of 10 codes and 281 items', () => {
    expect(BOOK_ROWS).toHaveLength(28);
    for (const row of BOOK_ROWS) expect(row.codes).toMatch(/^[HSDdP]{10}$/);
    expect(CELL_COUNT).toBe(280);
    expect(INSURANCE_ITEM).toBe(280);
    expect(ITEM_COUNT).toBe(281);
    expect(new Set(BOOK_ROWS.map((r) => r.id)).size).toBe(28);
  });

  it('classifies hands into rows', () => {
    expect(BOOK_ROWS[rowOf(c(10, 6), true)]!.id).toBe('H16');
    expect(BOOK_ROWS[rowOf(c(2, 3), true)]!.id).toBe('H8');
    expect(BOOK_ROWS[rowOf(c(10, 9), true)]!.id).toBe('H17');
    expect(BOOK_ROWS[rowOf(c(1, 7), true)]!.id).toBe('S18');
    expect(BOOK_ROWS[rowOf(c(1, 2, 4), true)]!.id).toBe('S17');
    expect(BOOK_ROWS[rowOf(c(1, 6, 9), true)]!.id).toBe('H16');
    expect(BOOK_ROWS[rowOf(c(8, 8), true)]!.id).toBe('P8');
    expect(BOOK_ROWS[rowOf(c(8, 8), false)]!.id).toBe('H16');
    expect(BOOK_ROWS[rowOf(c(13, 10), true)]!.id).toBe('P10');
    expect(BOOK_ROWS[rowOf(c(1, 1), true)]!.id).toBe('PA');
    expect(BOOK_ROWS[rowOf(c(5, 5), true)]!.id).toBe('P5');
    expect(colOf(2)).toBe(0);
    expect(colOf(12)).toBe(8);
    expect(colOf(1)).toBe(9);
  });

  it('plays the well-known hands by the book', () => {
    expect(play([10, 6], 10)).toBe('hit');
    expect(play([10, 6], 6)).toBe('stand');
    expect(play([10, 2], 2)).toBe('hit');
    expect(play([10, 2], 3)).toBe('hit');
    expect(play([10, 2], 4)).toBe('stand');
    expect(play([10, 3], 2)).toBe('stand');
    expect(play([6, 5], 10)).toBe('double');
    expect(play([6, 5], 1)).toBe('hit');
    expect(play([6, 4], 10)).toBe('hit');
    expect(play([6, 4], 9)).toBe('double');
    expect(play([5, 4], 2)).toBe('hit');
    expect(play([5, 4], 3)).toBe('double');
    expect(play([5, 4], 7)).toBe('hit');
    expect(play([1, 7], 2)).toBe('stand');
    expect(play([1, 7], 3)).toBe('double');
    expect(play([1, 7], 7)).toBe('stand');
    expect(play([1, 7], 9)).toBe('hit');
    expect(play([1, 7], 1)).toBe('hit');
    expect(play([1, 6], 2)).toBe('hit');
    expect(play([1, 6], 3)).toBe('double');
    expect(play([1, 2], 4)).toBe('hit');
    expect(play([1, 2], 5)).toBe('double');
    expect(play([1, 4], 4)).toBe('double');
    expect(play([1, 8], 6)).toBe('stand');
    expect(play([8, 8], 10)).toBe('split');
    expect(play([1, 1], 1)).toBe('split');
    expect(play([10, 10], 6)).toBe('stand');
    expect(play([5, 5], 9)).toBe('double');
    expect(play([5, 5], 10)).toBe('hit');
    expect(play([4, 4], 4)).toBe('hit');
    expect(play([4, 4], 5)).toBe('split');
    expect(play([9, 9], 7)).toBe('stand');
    expect(play([9, 9], 8)).toBe('split');
    expect(play([9, 9], 10)).toBe('stand');
    expect(play([6, 6], 6)).toBe('split');
    expect(play([6, 6], 7)).toBe('hit');
    expect(play([7, 7], 7)).toBe('split');
    expect(play([7, 7], 8)).toBe('hit');
    expect(play([2, 2], 7)).toBe('split');
    expect(play([3, 3], 8)).toBe('hit');
  });

  it('falls back when doubling is not legal', () => {
    expect(bookAction(cellOf(c(4, 3, 4), 6, false), false)).toBe('hit');
    expect(bookAction(cellOf(c(1, 3, 4), 5, false), false)).toBe('stand');
    expect(bookAction(cellOf(c(1, 2, 3), 5, false), false)).toBe('hit');
  });

  it('counts every code: the chart has not drifted', () => {
    const n: Record<string, number> = {};
    for (let cell = 0; cell < CELL_COUNT; cell++) n[codeOf(cell)] = (n[codeOf(cell)] ?? 0) + 1;
    expect(n).toEqual({ H: 112, S: 69, D: 43, d: 4, P: 52 });
  });

  it('names items and lists cells', () => {
    expect(itemName(cellId(rowIndex('H16'), 8))).toBe('HARD 16 VS 10');
    expect(itemName(cellId(rowIndex('P8'), 9))).toBe('PAIR OF 8S VS A');
    expect(itemName(INSURANCE_ITEM)).toBe('INSURANCE');
    expect(cellsOfRows([0, 27])).toHaveLength(20);
    expect(rowIndex('nope')).toBe(-1);
  });
});
