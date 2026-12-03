import { describe, expect, it } from 'vitest';
import {
  CELL_COUNT,
  COL_COUNT,
  ITEM_COUNT,
  ROW_COUNT,
  ROW_PAIR_FIRST,
  ROW_SOFT_FIRST,
  cellId,
  codeOf,
  rowIndex,
} from '../content/book';
import type { Memory } from '../sim/types';
import { cellRect, chartSize, drawChart, windowRows, type ChartOpts } from './chart';
import { ACTION_RAMPS, BRASS, BURGUNDY, CREAM, INK, STRENGTH_TINTS } from './palette';
import type { Renderer, TextOpts } from './renderer';

const ALL = Array.from({ length: ROW_COUNT }, (_, i) => i);

interface RectCall {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}
interface TextCall {
  str: string;
  x: number;
  y: number;
  color: string | undefined;
  shadow: boolean | undefined;
}

function fake(): { r: Renderer; rects: RectCall[]; texts: TextCall[] } {
  const rects: RectCall[] = [];
  const texts: TextCall[] = [];
  const r = {
    ctx: null as unknown as CanvasRenderingContext2D,
    width: 240,
    height: 400,
    offsetY: 0,
    shakeX: 0,
    shakeY: 0,
    sprite() {},
    circle() {},
    rect(x: number, y: number, w: number, h: number, color: string) {
      rects.push({ x, y, w, h, color });
    },
    // The chart reuses one options object, so copy what matters at call time.
    text(str: string, x: number, y: number, o?: TextOpts) {
      texts.push({ str, x, y, color: o?.color, shadow: o?.shadow });
    },
  } satisfies Renderer;
  return { r, rects, texts };
}

function memoryOf(strength: (cell: number) => number): Memory {
  const zeros = () => new Array<number>(ITEM_COUNT).fill(0);
  const m: Memory = { strength: zeros(), due: zeros(), seen: zeros(), wrong: zeros() };
  for (let i = 0; i < CELL_COUNT; i++) m.strength[i] = strength(i);
  return m;
}

function rampFor(cell: number) {
  const code = codeOf(cell);
  return code === 'H'
    ? ACTION_RAMPS.hit
    : code === 'S'
      ? ACTION_RAMPS.stand
      : code === 'P'
        ? ACTION_RAMPS.split
        : ACTION_RAMPS.double;
}

const cellFills = (rects: RectCall[], o: ChartOpts) =>
  rects.filter((c) => c.w === (o.cellW ?? 18) && c.h === (o.cellH ?? 11));

describe('chartSize and cellRect', () => {
  it('agree for all 280 cells', () => {
    for (const o of [
      { rows: ALL, mode: 'answers' },
      { rows: ALL, mode: 'strength', cellW: 16, cellH: 10, labelW: 30 },
    ] satisfies ChartOpts[]) {
      const { w, h } = chartSize(o);
      const seen = new Set<string>();
      let right = 0;
      let bottom = 0;
      for (let cell = 0; cell < CELL_COUNT; cell++) {
        const rc = cellRect(o, 7, 3, cell);
        expect(rc).not.toBeNull();
        if (!rc) continue;
        expect(rc.x).toBeGreaterThanOrEqual(7 + (o.labelW ?? 34));
        expect(rc.y).toBeGreaterThan(3);
        expect(rc.x + rc.w).toBeLessThanOrEqual(7 + w);
        expect(rc.y + rc.h).toBeLessThanOrEqual(3 + h);
        seen.add(`${rc.x},${rc.y}`);
        right = Math.max(right, rc.x + rc.w);
        bottom = Math.max(bottom, rc.y + rc.h);
      }
      expect(seen.size).toBe(CELL_COUNT);
      expect(right).toBe(7 + w);
      expect(bottom).toBe(3 + h);
    }
  });

  it('leaves a 1 px gap between neighbours', () => {
    const o: ChartOpts = { rows: ALL, mode: 'answers' };
    const a = cellRect(o, 0, 0, cellId(0, 0))!;
    const b = cellRect(o, 0, 0, cellId(0, 1))!;
    const c = cellRect(o, 0, 0, cellId(1, 0))!;
    expect(b.x).toBe(a.x + a.w + 1);
    expect(c.y).toBe(a.y + a.h + 1);
  });

  it('returns null for a cell whose row is not shown', () => {
    const o: ChartOpts = { rows: [3, 4], mode: 'answers' };
    expect(cellRect(o, 0, 0, cellId(5, 0))).toBeNull();
    expect(cellRect(o, 0, 0, -1)).toBeNull();
    expect(cellRect(o, 0, 0, cellId(4, 9))).not.toBeNull();
  });

  it('default size fits the 240 px screen', () => {
    expect(chartSize({ rows: ALL, mode: 'answers' }).w).toBeLessThanOrEqual(240);
  });
});

describe('windowRows', () => {
  const group = (row: number) => (row >= ROW_PAIR_FIRST ? 2 : row >= ROW_SOFT_FIRST ? 1 : 0);

  it('returns a unit of six rows unchanged', () => {
    const unit = ['H12', 'H13', 'H14', 'H15', 'H16', 'H17'].map(rowIndex);
    expect(windowRows(unit, unit[2] as number)).toEqual(unit);
    expect(windowRows(unit, -1)).toEqual(unit);
  });

  it('windows the whole book around the current row, clamped to its group', () => {
    expect(windowRows(ALL, 0)).toEqual([0, 1, 2, 3, 4]);
    expect(windowRows(ALL, 5)).toEqual([3, 4, 5, 6, 7]);
    expect(windowRows(ALL, 9)).toEqual([5, 6, 7, 8, 9]);
    expect(windowRows(ALL, 10)).toEqual([10, 11, 12, 13, 14]);
    expect(windowRows(ALL, 17)).toEqual([13, 14, 15, 16, 17]);
    expect(windowRows(ALL, 18)).toEqual([18, 19, 20, 21, 22]);
    expect(windowRows(ALL, 27)).toEqual([23, 24, 25, 26, 27]);
    expect(windowRows(ALL, -1)).toEqual([0, 1, 2, 3, 4]);
  });

  it('always gives five rows of one group that include the current row', () => {
    for (let row = 0; row < ROW_COUNT; row++) {
      const win = windowRows(ALL, row);
      expect(win).toHaveLength(5);
      expect(win).toContain(row);
      expect(new Set(win.map(group)).size).toBe(1);
    }
  });

  it('with no current row, starts at the first group present', () => {
    const softAndPairs = ALL.filter((row) => row >= ROW_SOFT_FIRST);
    expect(windowRows(softAndPairs, -1)).toEqual([10, 11, 12, 13, 14]);
  });

  it('still shows a current row from outside the unit', () => {
    const softAndPairs = ALL.filter((row) => row >= ROW_SOFT_FIRST);
    expect(windowRows(softAndPairs, 4)).toEqual([2, 3, 4, 5, 6]);
  });
});

describe('drawChart', () => {
  it('answers mode: one fill per cell in its action colour, with the code letter', () => {
    const o: ChartOpts = { rows: ALL, mode: 'answers' };
    const { r, rects, texts } = fake();
    drawChart(r, 4, 6, o);
    expect(cellFills(rects, o)).toHaveLength(CELL_COUNT);

    const sample = [
      cellId(rowIndex('H8'), 0),
      cellId(rowIndex('H11'), 3),
      cellId(rowIndex('H16'), 8),
      cellId(rowIndex('H17'), 9),
      cellId(rowIndex('S18'), 2),
      cellId(rowIndex('P8'), 5),
    ];
    // The sample covers every code in the book.
    expect(new Set(sample.map(codeOf)).size).toBe(5);
    for (const cell of sample) {
      const rc = cellRect(o, 4, 6, cell)!;
      const ramp = rampFor(cell);
      const fills = rects.filter((c) => c.x === rc.x && c.y === rc.y && c.h === rc.h);
      expect(fills).toHaveLength(1);
      expect(fills[0]!.color).toBe(ramp.base);
      const edge = rects.filter((c) => c.x === rc.x && c.y === rc.y && c.h === 1);
      expect(edge.map((c) => c.color)).toEqual([ramp.light]);

      const letter = texts.filter(
        (c) => c.x > rc.x && c.x < rc.x + rc.w && c.y > rc.y && c.y < rc.y + rc.h,
      );
      expect(letter).toHaveLength(1);
      expect(letter[0]!.str).toBe(codeOf(cell).toUpperCase());
      expect(letter[0]!.shadow).toBe(false);
      const light = ramp === ACTION_RAMPS.hit || ramp === ACTION_RAMPS.split;
      expect(letter[0]!.color).toBe(light ? INK : CREAM.hot);

      const underline = rects.filter(
        (c) =>
          c.color === BURGUNDY.light &&
          c.h === 2 &&
          c.x > rc.x &&
          c.x < rc.x + rc.w &&
          c.y > rc.y &&
          c.y < rc.y + rc.h,
      );
      expect(underline).toHaveLength(codeOf(cell) === 'd' ? 1 : 0);
    }
  });

  it('strength mode: one fill per cell tinted by strength, no letters', () => {
    const o: ChartOpts = { rows: ALL, mode: 'strength', memory: memoryOf((c) => c % 6) };
    const { r, rects, texts } = fake();
    drawChart(r, 0, 0, o);
    expect(cellFills(rects, o)).toHaveLength(CELL_COUNT);
    // Headers and row labels only.
    expect(texts).toHaveLength(COL_COUNT + ROW_COUNT);
    for (const cell of [0, 1, 2, 3, 4, 5, 100, 279]) {
      const rc = cellRect(o, 0, 0, cell)!;
      const at = rects.filter((c) => c.x === rc.x && c.y === rc.y);
      expect(at[0]!.color).toBe(STRENGTH_TINTS[cell % 6]);
      expect(at[0]!.h).toBe(rc.h);
      if (cell % 6 === 5) expect(at.slice(1).map((c) => c.color)).toEqual([BRASS.hot]);
      else expect(at).toHaveLength(1);
    }
  });

  it('strength mode without memory: every cell is strength 0', () => {
    const o: ChartOpts = { rows: [0, 12, 20], mode: 'strength' };
    const { r, rects } = fake();
    drawChart(r, 0, 0, o);
    expect(rects).toHaveLength(30);
    expect(new Set(rects.map((c) => c.color))).toEqual(new Set([STRENGTH_TINTS[0]]));
  });

  it('draws hidden rows as ? in answers mode only', () => {
    const o: ChartOpts = { rows: [0, 1], mode: 'answers', hidden: [1] };
    const a = fake();
    drawChart(a.r, 0, 0, o);
    expect(a.texts.filter((c) => c.str === '?')).toHaveLength(COL_COUNT);
    const rc = cellRect(o, 0, 0, cellId(1, 1))!;
    const fill = a.rects.find((c) => c.x === rc.x && c.y === rc.y && c.h === rc.h)!;
    for (const ramp of Object.values(ACTION_RAMPS)) expect(fill.color).not.toBe(ramp.base);

    const b = fake();
    drawChart(b.r, 0, 0, { ...o, mode: 'strength' });
    expect(b.texts.filter((c) => c.str === '?')).toHaveLength(0);
  });

  it('draws the ring last, only when its row is shown, and lights its headers', () => {
    const rows = [4, 5, 6];
    const cell = cellId(5, 8);
    const base: ChartOpts = { rows, mode: 'answers' };

    const plain = fake();
    drawChart(plain.r, 10, 20, base);
    const off = fake();
    drawChart(off.r, 10, 20, { ...base, ring: cellId(9, 8) });
    expect(off.rects).toEqual(plain.rects);
    expect(off.texts).toEqual(plain.texts);

    const on = fake();
    drawChart(on.r, 10, 20, { ...base, ring: cell, t: 0 });
    expect(on.rects).toHaveLength(plain.rects.length + 4);
    const ring = on.rects.slice(-4);
    const rc = cellRect(base, 10, 20, cell)!;
    expect(ring.every((c) => c.color === CREAM.hot)).toBe(true);
    expect(Math.min(...ring.map((c) => c.x))).toBe(rc.x - 1);
    expect(Math.min(...ring.map((c) => c.y))).toBe(rc.y - 1);
    expect(Math.max(...ring.map((c) => c.x + c.w))).toBe(rc.x + rc.w + 1);
    expect(Math.max(...ring.map((c) => c.y + c.h))).toBe(rc.y + rc.h + 1);

    const lit = on.texts.filter((c) => c.color === BRASS.light).map((c) => c.str);
    expect(lit.sort()).toEqual(['13', 'T']);
    expect(plain.texts.some((c) => c.color === BRASS.light)).toBe(false);

    // Two pulses a second: the other colour a quarter of a second later.
    const later = fake();
    drawChart(later.r, 10, 20, { ...base, ring: cell, t: 0.25 });
    expect(later.rects.slice(-4).every((c) => c.color === BRASS.light)).toBe(true);
    const again = fake();
    drawChart(again.r, 10, 20, { ...base, ring: cell, t: 0.5 });
    expect(again.rects.slice(-4).every((c) => c.color === CREAM.hot)).toBe(true);
  });
});
