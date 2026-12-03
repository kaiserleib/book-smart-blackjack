import { describe, expect, it } from 'vitest';
import {
  CELL_COUNT,
  cellId,
  cellOf,
  cellsOfRows,
  INSURANCE_ITEM,
  ITEM_COUNT,
  ROW_PAIR_FIRST,
  rowIndex,
  rowOfCell,
} from '../../content/book';
import { LESSON_TARGETS, LESSONS, UNITS } from '../../content/course';
import { rankValue } from '../../content/rules';
import { SRS } from '../../content/srs';
import { createRng } from '../../engine/rng';
import type { Card, LessonSpec, Memory } from '../../sim/types';
import { createMemory } from '../../sim/world';
import {
  applyGrade,
  countDue,
  drawItem,
  isDue,
  lessonPool,
  masteredCount,
  ranksForItem,
  Requeue,
  reviewPool,
  reviewSpec,
  strengthHistogram,
} from './index';

const TODAY = 100;
const ITEM = 42;

function memoryWith(strength: number, due: number, item = ITEM): Memory {
  const m = createMemory();
  m.strength[item] = strength;
  m.due[item] = due;
  return m;
}

const card = (rank: number): Card => ({ rank, suit: 0 }) as unknown as Card;
const fullShoe = (): number[] => [0, ...new Array<number>(13).fill(24)];

describe('applyGrade: right with credit', () => {
  it('new → seen, due today', () => {
    const m = memoryWith(0, 0);
    expect(applyGrade(m, ITEM, true, true, TODAY)).toEqual({ from: 0, to: 1 });
    expect(m.strength[ITEM]).toBe(1);
    expect(m.due[ITEM]).toBe(TODAY);
  });

  it('seen → learning, due tomorrow', () => {
    const m = memoryWith(1, TODAY);
    expect(applyGrade(m, ITEM, true, true, TODAY)).toEqual({ from: 1, to: 2 });
    expect(m.due[ITEM]).toBe(TODAY + 1);
  });

  it('learning → familiar when due, due in 3 days', () => {
    const m = memoryWith(2, TODAY);
    expect(applyGrade(m, ITEM, true, true, TODAY)).toEqual({ from: 2, to: 3 });
    expect(m.due[ITEM]).toBe(TODAY + 3);
  });

  it('familiar → known when due, due in 7 days', () => {
    const m = memoryWith(3, TODAY - 2);
    expect(applyGrade(m, ITEM, true, true, TODAY)).toEqual({ from: 3, to: 4 });
    expect(m.due[ITEM]).toBe(TODAY + 7);
  });

  it('known → mastered when due, due in 21 days', () => {
    const m = memoryWith(4, TODAY);
    expect(applyGrade(m, ITEM, true, true, TODAY)).toEqual({ from: 4, to: 5 });
    expect(m.due[ITEM]).toBe(TODAY + 21);
  });

  it('the intervals come from content/srs.ts', () => {
    for (let s = 1; s < SRS.maxStrength; s++) {
      const m = memoryWith(s, TODAY);
      applyGrade(m, ITEM, true, true, TODAY);
      expect(m.due[ITEM]).toBe(TODAY + SRS.intervalDays[s + 1]!);
    }
  });

  it('right but not due: no change', () => {
    for (let s = 2; s <= 5; s++) {
      const m = memoryWith(s, TODAY + 1);
      expect(applyGrade(m, ITEM, true, true, TODAY)).toEqual({ from: s, to: s });
      expect(m.strength[ITEM]).toBe(s);
      expect(m.due[ITEM]).toBe(TODAY + 1);
    }
  });

  it('mastered and due: stays mastered, the interval starts again', () => {
    const m = memoryWith(5, TODAY);
    expect(applyGrade(m, ITEM, true, true, TODAY)).toEqual({ from: 5, to: 5 });
    expect(m.due[ITEM]).toBe(TODAY + 21);
  });
});

describe('applyGrade: right without credit', () => {
  it('peeked right at 0 → 1, due today', () => {
    const m = memoryWith(0, 0);
    expect(applyGrade(m, ITEM, true, false, TODAY)).toEqual({ from: 0, to: 1 });
    expect(m.due[ITEM]).toBe(TODAY);
  });

  it('peeked right at 1 or more: no change, even when due', () => {
    for (let s = 1; s <= 5; s++) {
      const m = memoryWith(s, TODAY - 3);
      expect(applyGrade(m, ITEM, true, false, TODAY)).toEqual({ from: s, to: s });
      expect(m.due[ITEM]).toBe(TODAY - 3);
    }
  });
});

describe('applyGrade: wrong', () => {
  it('wrong at any strength → 1, due today, with or without credit', () => {
    for (let s = 0; s <= 5; s++) {
      for (const credit of [true, false]) {
        const m = memoryWith(s, TODAY + 9);
        expect(applyGrade(m, ITEM, false, credit, TODAY)).toEqual({ from: s, to: 1 });
        expect(m.strength[ITEM]).toBe(1);
        expect(m.due[ITEM]).toBe(TODAY);
      }
    }
  });

  it('wrong at 5 → 1', () => {
    const m = memoryWith(5, TODAY + 20);
    expect(applyGrade(m, ITEM, false, false, TODAY)).toEqual({ from: 5, to: 1 });
  });
});

describe('applyGrade: counters', () => {
  it('counts seen on every answer and wrong on wrong ones, and touches no other item', () => {
    const m = createMemory();
    applyGrade(m, ITEM, true, true, TODAY);
    applyGrade(m, ITEM, false, true, TODAY);
    applyGrade(m, ITEM, true, false, TODAY);
    expect(m.seen[ITEM]).toBe(3);
    expect(m.wrong[ITEM]).toBe(1);
    expect(m.seen.reduce((a, b) => a + b, 0)).toBe(3);
    expect(m.strength.reduce((a, b) => a + b, 0)).toBe(1);
  });

  it('grades the insurance item like any other', () => {
    const m = createMemory();
    expect(applyGrade(m, INSURANCE_ITEM, true, true, TODAY)).toEqual({ from: 0, to: 1 });
    expect(applyGrade(m, INSURANCE_ITEM, true, true, TODAY)).toEqual({ from: 1, to: 2 });
  });
});

describe('isDue and countDue', () => {
  it('a new item is never due', () => {
    expect(isDue(memoryWith(0, 0), ITEM, TODAY)).toBe(false);
  });

  it('an answered item is due on its day and after, not before', () => {
    expect(isDue(memoryWith(3, TODAY), ITEM, TODAY)).toBe(true);
    expect(isDue(memoryWith(3, TODAY - 5), ITEM, TODAY)).toBe(true);
    expect(isDue(memoryWith(3, TODAY + 1), ITEM, TODAY)).toBe(false);
  });

  it('countDue counts only the items given', () => {
    const m = createMemory();
    for (const i of [1, 2, 3, 4]) m.strength[i] = 2;
    m.due[4] = TODAY + 1;
    expect(countDue(m, [1, 2, 4, 5], TODAY)).toBe(2);
    expect(countDue(m, [], TODAY)).toBe(0);
  });
});

describe('pools', () => {
  it('a lesson pool is the cells of its rows', () => {
    const spec = LESSONS['u1-open']!;
    expect(lessonPool(spec)).toEqual(cellsOfRows(spec.rows));
    expect(lessonPool(spec)).toHaveLength(60);
  });

  it('adds insurance only where the unit teaches it', () => {
    for (const u of UNITS) {
      const pool = lessonPool(LESSONS[u.lessons[0]!]!);
      expect(pool.includes(INSURANCE_ITEM)).toBe(u.insurance);
      expect(pool).toHaveLength(u.rows.length * 10 + (u.insurance ? 1 : 0));
    }
  });

  it('the review gets insurance from its own flag', () => {
    const base = LESSONS.review!;
    expect(lessonPool({ ...base, insurance: false }).includes(INSURANCE_ITEM)).toBe(false);
    expect(lessonPool({ ...base, insurance: true }).includes(INSURANCE_ITEM)).toBe(true);
  });

  it('the review pool is the due cells of earlier units', () => {
    const m = createMemory();
    const h12 = cellId(rowIndex('H12'), 0); // unit 1
    const h9 = cellId(rowIndex('H9'), 3); // unit 2
    const s13 = cellId(rowIndex('S13'), 5); // unit 3
    const h16 = cellId(rowIndex('H16'), 8); // unit 1, not due
    const h13 = cellId(rowIndex('H13'), 1); // unit 1, never answered
    for (const c of [h12, h9, s13, h16]) m.strength[c] = 2;
    for (const c of [h12, h9, s13]) m.due[c] = TODAY;
    m.due[h16] = TODAY + 1;
    m.due[h13] = 0;
    expect(reviewPool(1, m, TODAY)).toEqual([]);
    expect(reviewPool(2, m, TODAY)).toEqual([h12]);
    expect(reviewPool(3, m, TODAY)).toEqual([h9, h12]);
    expect(reviewPool(4, m, TODAY)).toEqual([h9, h12, s13]);
  });

  it('the review pool lists a cell once, even after the whole-book unit', () => {
    const m = createMemory();
    for (let c = 0; c < CELL_COUNT; c++) m.strength[c] = 1;
    m.strength[INSURANCE_ITEM] = 1;
    const pool = reviewPool(12, m, TODAY);
    expect(pool).toHaveLength(CELL_COUNT);
    expect(new Set(pool).size).toBe(CELL_COUNT);
  });
});

describe('reviewSpec', () => {
  it('takes the rows of every unit whose open lesson is finished', () => {
    const spec = reviewSpec(createMemory(), ['u1-open', 'u1-peek', 'u1-test', 'u2-open'], TODAY);
    const want = [...UNITS[0]!.rows, ...UNITS[1]!.rows].sort((a, b) => a - b);
    expect(spec.rows).toEqual(want);
    expect(spec).toMatchObject({ id: 'review', unit: 0, kind: 'review', stacked: true });
    expect(spec.insurance).toBe(false);
  });

  it('a peek or test without the open lesson opens nothing', () => {
    expect(reviewSpec(createMemory(), ['u3-test', 'floor'], TODAY).rows).toEqual([]);
  });

  it('turns insurance on once u4-open is finished', () => {
    expect(reviewSpec(createMemory(), ['u1-open', 'u4-open'], TODAY).insurance).toBe(true);
  });

  it('clamps the target to the review bounds', () => {
    const done = ['u1-open'];
    const cells = cellsOfRows(UNITS[0]!.rows);
    const m = createMemory();
    expect(reviewSpec(m, done, TODAY).target).toBe(LESSON_TARGETS.reviewMin);
    for (let i = 0; i < 17; i++) m.strength[cells[i]!] = 2;
    expect(reviewSpec(m, done, TODAY).target).toBe(17);
    for (const c of cells) m.strength[c] = 2;
    expect(cells.length).toBeGreaterThan(LESSON_TARGETS.reviewMax);
    expect(reviewSpec(m, done, TODAY).target).toBe(LESSON_TARGETS.reviewMax);
  });

  it('counts only due cells toward the target, and leaves the shipped spec alone', () => {
    const done = ['u1-open'];
    const cells = cellsOfRows(UNITS[0]!.rows);
    const m = createMemory();
    for (let i = 0; i < 25; i++) {
      m.strength[cells[i]!] = 3;
      m.due[cells[i]!] = i < 12 ? TODAY : TODAY + 2;
    }
    expect(reviewSpec(m, done, TODAY).target).toBe(12);
    expect(LESSONS.review!.target).toBe(LESSON_TARGETS.reviewMin);
    expect(LESSONS.review!.rows).toHaveLength(28);
  });
});

describe('drawItem', () => {
  function tally(
    pool: number[],
    m: Memory,
    dealt: Uint8Array,
    help: boolean,
    seed: string,
  ): Map<number, number> {
    const rng = createRng(seed);
    const counts = new Map<number, number>();
    for (let i = 0; i < 20000; i++) {
      const item = drawItem(pool, m, TODAY, rng, dealt, help);
      counts.set(item, (counts.get(item) ?? 0) + 1);
    }
    return counts;
  }

  function expectShares(counts: Map<number, number>, weights: Record<number, number>): void {
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    for (const [item, w] of Object.entries(weights)) {
      const want = (w / total) * 20000;
      const got = counts.get(Number(item)) ?? 0;
      expect(Math.abs(got - want) / want, `item ${item}: ${got} vs ${want}`).toBeLessThan(0.1);
    }
  }

  it('returns −1 for an empty pool', () => {
    const dealt = new Uint8Array(ITEM_COUNT);
    expect(drawItem([], createMemory(), TODAY, createRng(1), dealt, false)).toBe(-1);
  });

  it('weights by state: new, seen, due, not due, and already dealt', () => {
    const m = createMemory();
    const dealt = new Uint8Array(ITEM_COUNT);
    // 10 new · 11 seen · 12 due · 13 not due · 14 new, dealt · 15 seen, dealt
    m.strength[11] = 1;
    m.strength[12] = 3;
    m.due[12] = TODAY;
    m.strength[13] = 3;
    m.due[13] = TODAY + 1;
    m.strength[15] = 1;
    dealt[14] = 1;
    dealt[15] = 1;
    const counts = tally([10, 11, 12, 13, 14, 15], m, dealt, false, 'weights');
    expectShares(counts, {
      10: SRS.weightNew,
      11: SRS.weightSeen,
      12: SRS.weightDue,
      13: SRS.weightNotDue,
      14: SRS.weightNew * SRS.repeatFactor,
      15: SRS.weightSeen * SRS.repeatFactor,
    });
  });

  it('silent help multiplies cells at strength 3 and up, and no others', () => {
    const m = createMemory();
    const dealt = new Uint8Array(ITEM_COUNT);
    // 20 new · 21 learning, due · 22 familiar, due · 23 known, not due · 24 mastered, due, dealt
    m.strength[21] = 2;
    m.due[21] = TODAY;
    m.strength[22] = 3;
    m.due[22] = TODAY;
    m.strength[23] = 4;
    m.due[23] = TODAY + 5;
    m.strength[24] = 5;
    m.due[24] = TODAY;
    dealt[24] = 1;
    const counts = tally([20, 21, 22, 23, 24], m, dealt, true, 'help');
    expectShares(counts, {
      20: SRS.weightNew,
      21: SRS.weightDue,
      22: SRS.weightDue * SRS.helpFactor,
      23: SRS.weightNotDue * SRS.helpFactor,
      24: SRS.weightDue * SRS.repeatFactor * SRS.helpFactor,
    });
  });

  it('is deterministic for a seed and spends one rng value per draw', () => {
    const m = createMemory();
    const dealt = new Uint8Array(ITEM_COUNT);
    const pool = lessonPool(LESSONS['u4-open']!);
    const a = createRng('same');
    const b = createRng('same');
    for (let i = 0; i < 200; i++) {
      expect(drawItem(pool, m, TODAY, a, dealt, false)).toBe(
        drawItem(pool, m, TODAY, b, dealt, false),
      );
      b.next();
      a.next();
    }
  });

  it('only ever returns items from the pool', () => {
    const m = createMemory();
    const dealt = new Uint8Array(ITEM_COUNT);
    const pool = lessonPool(LESSONS['u4-open']!);
    const rng = createRng('pool');
    for (let i = 0; i < 2000; i++) {
      const item = drawItem(pool, m, TODAY, rng, dealt, false);
      expect(pool.includes(item)).toBe(true);
      dealt[item] = 1;
    }
  });
});

describe('Requeue', () => {
  it('returns an item 3 to 6 hands later and not before', () => {
    const rng = createRng('requeue');
    const gaps = new Set<number>();
    for (let trial = 0; trial < 200; trial++) {
      const q = new Requeue();
      const start = trial * 3;
      q.add(ITEM, start, rng);
      let hand = start;
      while (q.take(hand) === -1) {
        hand++;
        expect(hand - start).toBeLessThanOrEqual(SRS.requeueMax);
      }
      expect(hand - start).toBeGreaterThanOrEqual(SRS.requeueMin);
      gaps.add(hand - start);
      expect(q.take(hand + 10)).toBe(-1);
      expect(q.size).toBe(0);
    }
    expect([...gaps].sort()).toEqual([3, 4, 5, 6]);
  });

  it('does not queue an item twice', () => {
    const q = new Requeue();
    const rng = createRng(7);
    q.add(ITEM, 0, rng);
    q.add(ITEM, 2, rng);
    expect(q.size).toBe(1);
    expect(q.has(ITEM)).toBe(true);
    expect(q.take(100)).toBe(ITEM);
    expect(q.take(100)).toBe(-1);
    q.add(ITEM, 100, rng);
    expect(q.size).toBe(1);
  });

  it('hands back the oldest first when several are ready, one per take', () => {
    const q = new Requeue();
    const rng = createRng(9);
    q.add(5, 0, rng);
    q.add(6, 1, rng);
    q.add(7, 2, rng);
    expect(q.take(50)).toBe(5);
    expect(q.take(50)).toBe(6);
    expect(q.take(50)).toBe(7);
    expect(q.take(50)).toBe(-1);
  });

  it('clear empties it', () => {
    const q = new Requeue();
    q.add(5, 0, createRng(1));
    q.clear();
    expect(q.size).toBe(0);
    expect(q.take(99)).toBe(-1);
  });
});

describe('ranksForItem', () => {
  /** Every (p1, p2, up) the shoe could deal that the book files under `item`. */
  function possible(item: number, left: readonly number[]): boolean {
    for (let p1 = 1; p1 <= 13; p1++) {
      for (let p2 = 1; p2 <= 13; p2++) {
        for (let up = 1; up <= 13; up++) {
          const need = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
          need[p1]!++;
          need[p2]!++;
          need[up]!++;
          if (need.some((n, r) => n > (left[r] ?? 0))) continue;
          // A blackjack is never a decision; the classifier only clamps it into a row.
          if (rankValue(p1) + rankValue(p2) === 11 && (p1 === 1 || p2 === 1)) continue;
          if (cellOf([card(p1), card(p2)], up, true) === item) return true;
        }
      }
    }
    return false;
  }

  it('round-trips through cellOf for all 280 cells, 50 times each', () => {
    const rng = createRng('ranks');
    const left = fullShoe();
    for (let item = 0; item < CELL_COUNT; item++) {
      for (let i = 0; i < 50; i++) {
        const r = ranksForItem(item, left, rng);
        expect(r, `item ${item}`).not.toBeNull();
        expect(cellOf([card(r!.p1), card(r!.p2)], r!.up, true)).toBe(item);
      }
    }
  });

  it('hard hands never hold an ace or a pair, and pairs are pairs', () => {
    const rng = createRng('shape');
    const left = fullShoe();
    for (let item = 0; item < CELL_COUNT; item++) {
      const pair = rowOfCell(item) >= ROW_PAIR_FIRST;
      for (let i = 0; i < 50; i++) {
        const r = ranksForItem(item, left, rng)!;
        expect(rankValue(r.p1) === rankValue(r.p2)).toBe(pair);
      }
    }
    for (const item of cellsOfRows([rowIndex('H12'), rowIndex('H8'), rowIndex('H17')])) {
      for (let i = 0; i < 50; i++) {
        const r = ranksForItem(item, left, rng)!;
        expect(r.p1).not.toBe(1);
        expect(r.p2).not.toBe(1);
      }
    }
  });

  it('H8 deals totals 5 to 8 and H17 deals 17 to 19, all of them', () => {
    const rng = createRng('totals');
    const left = fullShoe();
    const seen = (row: string): number[] => {
      const totals = new Set<number>();
      for (let i = 0; i < 400; i++) {
        const r = ranksForItem(cellId(rowIndex(row), i % 10), left, rng)!;
        totals.add(rankValue(r.p1) + rankValue(r.p2));
      }
      return [...totals].sort((a, b) => a - b);
    };
    expect(seen('H8')).toEqual([5, 6, 7, 8]);
    expect(seen('H17')).toEqual([17, 18, 19]);
    expect(seen('H12')).toEqual([12]);
  });

  it('uses every ten-value rank, and mixed tens for a pair of tens', () => {
    const rng = createRng('tens');
    const left = fullShoe();
    const p10 = cellId(rowIndex('P10'), 8);
    const ranks = new Set<number>();
    let mixed = 0;
    for (let i = 0; i < 400; i++) {
      const r = ranksForItem(p10, left, rng)!;
      ranks.add(r.p1).add(r.p2).add(r.up);
      if (r.p1 !== r.p2) mixed++;
    }
    expect([...ranks].sort((a, b) => a - b)).toEqual([10, 11, 12, 13]);
    expect(mixed).toBeGreaterThan(100);
  });

  it('never asks for a rank with none left, and is null only when nothing fits', () => {
    const rng = createRng('depleted');
    let nulls = 0;
    for (let item = 0; item < CELL_COUNT; item++) {
      for (let i = 0; i < 50; i++) {
        const left = [0];
        for (let r = 1; r <= 13; r++) left.push(rng.chance(0.45) ? 0 : rng.int(1, 3));
        const got = ranksForItem(item, left, rng);
        if (got === null) {
          nulls++;
          expect(possible(item, left), `item ${item} left ${left.join()}`).toBe(false);
          continue;
        }
        const need = new Array<number>(14).fill(0);
        need[got.p1]!++;
        need[got.p2]!++;
        need[got.up]!++;
        for (let r = 1; r <= 13; r++) expect(need[r]!).toBeLessThanOrEqual(left[r]!);
        expect(cellOf([card(got.p1), card(got.p2)], got.up, true)).toBe(item);
      }
    }
    expect(nulls).toBeGreaterThan(100);
  });

  it('a pair needs two of the rank, and a third when the upcard matches', () => {
    const rng = createRng(3);
    const p8v8 = cellId(rowIndex('P8'), 6);
    const p8v2 = cellId(rowIndex('P8'), 0);
    const left = fullShoe();
    left[8] = 2;
    expect(ranksForItem(p8v8, left, rng)).toBeNull();
    expect(ranksForItem(p8v2, left, rng)).toEqual({ p1: 8, p2: 8, up: 2 });
    left[8] = 3;
    expect(ranksForItem(p8v8, left, rng)).toEqual({ p1: 8, p2: 8, up: 8 });
    left[8] = 1;
    expect(ranksForItem(p8v2, left, rng)).toBeNull();
  });

  it('insurance is an ace up with any player hand', () => {
    const rng = createRng(4);
    const left = fullShoe();
    for (let i = 0; i < 50; i++) {
      expect(ranksForItem(INSURANCE_ITEM, left, rng)).toEqual({ p1: 0, p2: 0, up: 1 });
    }
    left[1] = 0;
    expect(ranksForItem(INSURANCE_ITEM, left, rng)).toBeNull();
  });

  it('is deterministic for a seed', () => {
    const a = createRng('det');
    const b = createRng('det');
    const left = fullShoe();
    for (let item = 0; item < ITEM_COUNT; item++) {
      expect(ranksForItem(item, left, a)).toEqual(ranksForItem(item, left, b));
    }
  });
});

describe('menu counts', () => {
  it('masteredCount and strengthHistogram count cells only', () => {
    const m = createMemory();
    m.strength[0] = 5;
    m.strength[1] = 5;
    m.strength[2] = 3;
    m.strength[3] = 1;
    m.strength[INSURANCE_ITEM] = 5;
    expect(masteredCount(m)).toBe(2);
    const h = strengthHistogram(m);
    expect(h).toEqual([CELL_COUNT - 4, 1, 0, 1, 0, 2]);
    expect(h.reduce((a, b) => a + b, 0)).toBe(CELL_COUNT);
  });

  it('a spec built by hand still pools', () => {
    const spec: LessonSpec = { ...LESSONS['u9-open']! };
    expect(lessonPool(spec)).toEqual([]);
  });
});
