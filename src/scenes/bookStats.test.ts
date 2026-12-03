import { describe, expect, it } from 'vitest';
import { BOOK_ROWS, INSURANCE_ITEM, ITEM_COUNT, ROW_COUNT } from '../content/book';
import { UNITS } from '../content/course';
import { RANKS } from '../content/xp';
import type { Memory } from '../sim/types';
import { debugSave } from '../ui/debugSaves';
import { BOOK_TABS, hiddenRows, TAB_ROWS, WAVE_TIME, waveReached } from './BookScene';
import { percent, rankProgress, weakest } from './StatsScene';

const ALL_ROWS = Array.from({ length: ROW_COUNT }, (_, i) => i);

function memory(): Memory {
  const zeros = (): number[] => new Array<number>(ITEM_COUNT).fill(0);
  return { strength: zeros(), due: zeros(), seen: zeros(), wrong: zeros() };
}

describe('the Book screen', () => {
  it('splits all 28 rows over the tabs, each once, in chart order', () => {
    const rows = BOOK_TABS.flatMap((t) => TAB_ROWS[t]);
    expect(rows).toEqual(ALL_ROWS);
    expect(BOOK_TABS.map((t) => TAB_ROWS[t].length)).toEqual([10, 8, 10]);
    expect(TAB_ROWS.hard.every((r) => BOOK_ROWS[r]?.group === 'hard')).toBe(true);
    expect(TAB_ROWS.soft.every((r) => BOOK_ROWS[r]?.group === 'soft')).toBe(true);
    expect(TAB_ROWS.pairs.every((r) => BOOK_ROWS[r]?.group === 'pair')).toBe(true);
  });

  it('hides every row from a new player', () => {
    expect(hiddenRows(debugSave('fresh'))).toEqual(ALL_ROWS);
  });

  it("shows the rows of units 1 to 4 to a player who has opened unit 4's lesson", () => {
    const taught = new Set(UNITS.slice(0, 4).flatMap((u) => u.rows));
    expect(taught.size).toBe(18);
    expect(hiddenRows(debugSave('mid'))).toEqual(ALL_ROWS.filter((r) => !taught.has(r)));
  });

  it('opens a unit only once its first lesson is finished', () => {
    const save = debugSave('fresh');
    save.progress.lessons = ['u2-open'];
    const u2 = UNITS[1]?.rows ?? [];
    expect(hiddenRows(save)).toEqual(ALL_ROWS.filter((r) => !u2.includes(r)));
  });

  it('hides nothing from a player who has finished the course', () => {
    expect(hiddenRows(debugSave('all'))).toEqual([]);
  });

  it('sweeps the wave from the top left to the bottom right', () => {
    expect(WAVE_TIME).toBe(0.6);
    for (const lines of [8, 10]) {
      expect(waveReached(0, 0, lines, 0)).toBe(false);
      expect(waveReached(lines - 1, 9, lines, 1)).toBe(true);
      // The far corner is the last to turn.
      expect(waveReached(lines - 1, 9, lines, 0.9)).toBe(false);
      expect(waveReached(0, 0, lines, 0.1)).toBe(true);
      // A diagonal turns together.
      expect(waveReached(2, 3, lines, 0.4)).toBe(waveReached(4, 1, lines, 0.4));
    }
  });
});

describe('the Stats screen', () => {
  it('measures progress to the next rank', () => {
    expect(rankProgress(0)).toEqual({
      index: 0,
      name: RANKS[0]?.name,
      next: RANKS[1]?.name,
      into: 0,
      span: 500,
      frac: 0,
    });
    const almost = rankProgress(499);
    expect(almost.index).toBe(0);
    expect(almost.frac).toBeCloseTo(499 / 500);
    const regular = rankProgress(500);
    expect(regular).toMatchObject({ index: 1, name: 'REGULAR', next: 'GRINDER', into: 0, frac: 0 });
    expect(regular.span).toBe(1500);
  });

  it('shows a full bar at the top rank', () => {
    const last = RANKS.length - 1;
    const top = RANKS[last]?.xp ?? 0;
    expect(rankProgress(top)).toMatchObject({ index: last, name: 'LEGEND', next: null, frac: 1 });
    expect(rankProgress(top + 123456)).toMatchObject({ index: last, next: null, frac: 1 });
  });

  it('lists nothing for a player who has missed nothing', () => {
    expect(weakest(memory(), 5)).toEqual([]);
    expect(weakest(debugSave('fresh').memory, 5)).toEqual([]);
  });

  it('orders the weakest by wrong count, then lower strength, then id', () => {
    const m = memory();
    m.wrong[10] = 3;
    m.wrong[84] = 7;
    m.wrong[200] = 3;
    m.strength[10] = 4;
    m.strength[200] = 1;
    m.wrong[5] = 3;
    m.strength[5] = 4;
    m.wrong[INSURANCE_ITEM] = 2;
    m.wrong[30] = 1;
    m.wrong[31] = 1;
    expect(weakest(m, 5)).toEqual([84, 200, 5, 10, INSURANCE_ITEM]);
    expect(weakest(m, 2)).toEqual([84, 200]);
    expect(weakest(m, 99)).toEqual([84, 200, 5, 10, INSURANCE_ITEM, 30, 31]);
    expect(weakest(m, 0)).toEqual([]);
  });

  it('finds weak cells in the mid save', () => {
    const save = debugSave('mid');
    const got = weakest(save.memory, 5);
    expect(got).toHaveLength(5);
    for (let i = 1; i < got.length; i++) {
      const a = got[i - 1] as number;
      const b = got[i] as number;
      expect(save.memory.wrong[a]).toBeGreaterThanOrEqual(save.memory.wrong[b] as number);
    }
  });

  it('formats a share as a whole percentage', () => {
    expect(percent(0)).toBe('0%');
    expect(percent(231 / 286)).toBe('81%');
    expect(percent(1)).toBe('100%');
  });
});
