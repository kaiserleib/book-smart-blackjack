import { describe, expect, it } from 'vitest';
import { itemName } from '../content/book';
import { setTable } from './fixtures';
import { createWorld } from './world';

describe('table fixtures', () => {
  it('sets up a decision with its legal actions, item and count', () => {
    const w = createWorld();
    expect(setTable(w, { dealer: [10, 7], hands: [[10, 6]] })).toBe('hit');
    expect(w.table.legal).toEqual({ hit: true, stand: true, double: true, split: false });
    expect(itemName(w.table.item)).toBe('HARD 16 VS 10');
    expect(w.table.holeHidden).toBe(true);
    expect(w.table.runningCount).toBe(-1);
  });

  it('knows pairs, and that a settled table has nothing pending', () => {
    const w = createWorld();
    expect(setTable(w, { dealer: [6, 10], hands: [[8, 8]] })).toBe('split');
    expect(w.table.legal.split).toBe(true);
    setTable(w, { dealer: [6, 10, 9], hands: [[8, 8]], phase: 'settle' });
    expect(w.table.item).toBe(-1);
    expect(w.table.legal.hit).toBe(false);
    expect(w.table.holeHidden).toBe(false);
  });
});
