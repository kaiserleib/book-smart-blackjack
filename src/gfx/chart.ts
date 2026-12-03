// The strategy chart, drawn from the book: answers coloured by action, or the heat map
// tinted by strength. Used by the in-run book panel and the Book screen.
import {
  BOOK_ROWS,
  COL_COUNT,
  COL_LABELS,
  ROW_COUNT,
  ROW_PAIR_FIRST,
  ROW_SOFT_FIRST,
  codeOf,
  colOfCell,
  rowOfCell,
  type BookRow,
} from '../content/book';
import type { Memory } from '../sim/types';
import {
  ACTION_RAMPS,
  BRASS,
  BURGUNDY,
  CREAM,
  CROW,
  INK,
  STRENGTH_TINTS,
  type ColorRamp,
} from './palette';
import type { Renderer, TextOpts } from './renderer';

export interface ChartOpts {
  /** Book row indices, top to bottom. */
  rows: readonly number[];
  mode: 'answers' | 'strength';
  /** Strength mode reads `memory.strength`; without it every cell is strength 0. */
  memory?: Memory;
  /** Cell id to ring; its row label and column header light up. Ignored if its row is not shown. */
  ring?: number;
  /** Rows drawn as `?` in answers mode. */
  hidden?: readonly number[];
  cellW?: number;
  cellH?: number;
  labelW?: number;
  /** Seconds, for the ring's pulse. */
  t?: number;
}

export interface ChartRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const CHART_CELL_W = 18;
export const CHART_CELL_H = 11;
export const CHART_LABEL_W = 34;
/** Height of the column-header line, including the 1 px gap under it. */
export const CHART_HEADER_H = 8;

const GAP = 1;
/** Cap height of the `small` font. */
const GLYPH_H = 5;
const LABEL_PAD = 3;
const RING_HZ = 2;
const UNDERLINE_W = 9;
const UNDERLINE_H = 2;
const WINDOW = 5;
const PANEL_MAX_ROWS = 6;

// Reused every call: drawChart runs each frame and must not allocate.
const textOpts: TextOpts = { font: 'small', color: CREAM.base, align: 'left', shadow: false };

const HIDDEN_FILL = CROW.base;
const HIDDEN_EDGE = CROW.light;
const HIDDEN_TEXT = CROW.hot;

function rampOf(code: string): ColorRamp {
  if (code === 'H') return ACTION_RAMPS.hit;
  if (code === 'S') return ACTION_RAMPS.stand;
  if (code === 'P') return ACTION_RAMPS.split;
  return ACTION_RAMPS.double;
}

function strengthOf(memory: Memory | undefined, cell: number): number {
  const s = memory ? (memory.strength[cell] ?? 0) : 0;
  return s < 0 ? 0 : s > 5 ? 5 : s | 0;
}

export function chartSize(o: ChartOpts): { w: number; h: number } {
  const cw = o.cellW ?? CHART_CELL_W;
  const ch = o.cellH ?? CHART_CELL_H;
  const n = o.rows.length;
  return {
    w: (o.labelW ?? CHART_LABEL_W) + COL_COUNT * (cw + GAP) - GAP,
    h: n > 0 ? CHART_HEADER_H + n * (ch + GAP) - GAP : CHART_HEADER_H - GAP,
  };
}

/** Where `cell` is drawn for a chart at (x, y); null if its row is not in `o.rows`. */
export function cellRect(o: ChartOpts, x: number, y: number, cell: number): ChartRect | null {
  const line = o.rows.indexOf(rowOfCell(cell));
  if (line < 0 || cell < 0) return null;
  const cw = o.cellW ?? CHART_CELL_W;
  const ch = o.cellH ?? CHART_CELL_H;
  return {
    x: x + (o.labelW ?? CHART_LABEL_W) + colOfCell(cell) * (cw + GAP),
    y: y + CHART_HEADER_H + line * (ch + GAP),
    w: cw,
    h: ch,
  };
}

/** Top-left anchored: a header line of the ten upcards, then one line per row. */
export function drawChart(r: Renderer, x: number, y: number, o: ChartOpts): void {
  x = Math.round(x);
  y = Math.round(y);
  const rows = o.rows;
  const cw = o.cellW ?? CHART_CELL_W;
  const ch = o.cellH ?? CHART_CELL_H;
  const lw = o.labelW ?? CHART_LABEL_W;
  const answers = o.mode === 'answers';
  const hidden = answers ? o.hidden : undefined;
  const ring = o.ring ?? -1;
  const ringRow = ring >= 0 ? rowOfCell(ring) : -1;
  const ringLine = ringRow >= 0 ? rows.indexOf(ringRow) : -1;
  const ringCol = ringLine >= 0 ? colOfCell(ring) : -1;
  const cx0 = x + lw;
  const textDy = 1 + ((ch - 1 - GLYPH_H) >> 1);

  textOpts.shadow = true;
  textOpts.align = 'center';
  for (let c = 0; c < COL_COUNT; c++) {
    textOpts.color = c === ringCol ? BRASS.light : CREAM.base;
    r.text(COL_LABELS[c] as string, cx0 + c * (cw + GAP) + (cw >> 1), y + 1, textOpts);
  }

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] as number;
    const def = BOOK_ROWS[row] as BookRow | undefined;
    if (!def) continue;
    const cy = y + CHART_HEADER_H + i * (ch + GAP);

    textOpts.shadow = true;
    textOpts.align = 'right';
    textOpts.color = i === ringLine ? BRASS.light : CREAM.base;
    r.text(def.label, x + lw - LABEL_PAD, cy + textDy, textOpts);

    textOpts.shadow = false;
    textOpts.align = 'center';
    const isHidden = hidden !== undefined && hidden.indexOf(row) >= 0;
    for (let c = 0; c < COL_COUNT; c++) {
      const cx = cx0 + c * (cw + GAP);
      const cell = row * COL_COUNT + c;
      if (!answers) {
        const s = strengthOf(o.memory, cell);
        r.rect(cx, cy, cw, ch, STRENGTH_TINTS[s] as string);
        if (s === 5) r.rect(cx, cy, cw, 1, BRASS.hot);
        continue;
      }
      if (isHidden) {
        r.rect(cx, cy, cw, ch, HIDDEN_FILL);
        r.rect(cx, cy, cw, 1, HIDDEN_EDGE);
        textOpts.color = HIDDEN_TEXT;
        r.text('?', cx + (cw >> 1), cy + textDy, textOpts);
        continue;
      }
      const code = codeOf(cell);
      const ramp = rampOf(code);
      r.rect(cx, cy, cw, ch, ramp.base);
      r.rect(cx, cy, cw, 1, ramp.light);
      textOpts.color = code === 'H' || code === 'P' ? INK : CREAM.hot;
      r.text(code === 'd' ? 'D' : code, cx + (cw >> 1), cy + textDy, textOpts);
      // "Double, else stand": the stand colour under the D, bright enough to read at 1×.
      if (code === 'd') {
        r.rect(
          cx + ((cw - UNDERLINE_W) >> 1),
          cy + textDy + GLYPH_H + 1,
          UNDERLINE_W,
          UNDERLINE_H,
          BURGUNDY.light,
        );
      }
    }
  }

  if (ringLine >= 0) {
    const t = o.t ?? 0;
    const phase = t * RING_HZ - Math.floor(t * RING_HZ);
    const color = phase < 0.5 ? CREAM.hot : BRASS.light;
    const rx = cx0 + ringCol * (cw + GAP) - 1;
    const ry = y + CHART_HEADER_H + ringLine * (ch + GAP) - 1;
    r.rect(rx, ry, cw + 2, 1, color);
    r.rect(rx, ry + ch + 1, cw + 2, 1, color);
    r.rect(rx, ry + 1, 1, ch, color);
    r.rect(rx + cw + 1, ry + 1, 1, ch, color);
  }
}

function groupFirst(row: number): number {
  return row >= ROW_PAIR_FIRST ? ROW_PAIR_FIRST : row >= ROW_SOFT_FIRST ? ROW_SOFT_FIRST : 0;
}

function groupEnd(row: number): number {
  return row >= ROW_PAIR_FIRST
    ? ROW_COUNT
    : row >= ROW_SOFT_FIRST
      ? ROW_PAIR_FIRST
      : ROW_SOFT_FIRST;
}

/**
 * The rows the in-run panel shows. Six rows or fewer: all of them (unless `currentRow` is
 * not one of them: then the window around it in its whole group). Otherwise the five-row
 * window centred on `currentRow`, clamped inside its group (hard, soft or pairs) and to
 * the unit's rows in that group. With `currentRow < 0`: the first five of the first group
 * present.
 */
export function windowRows(unitRows: readonly number[], currentRow: number): number[] {
  // A decision on a row the unit does not teach (the third card of a doubling lesson, a
  // split hand) must still be on the chart: the window moves to that row's neighbourhood.
  const outside = currentRow >= 0 && currentRow < ROW_COUNT && !unitRows.includes(currentRow);
  if (unitRows.length <= PANEL_MAX_ROWS && !outside) return unitRows.slice();
  let anchor = currentRow;
  if (anchor < 0 || anchor >= ROW_COUNT) {
    anchor = unitRows[0] as number;
    for (const row of unitRows) if (row < anchor) anchor = row;
  }
  const first = groupFirst(anchor);
  const end = groupEnd(anchor);
  let pool = unitRows.filter((row) => row >= first && row < end).sort((a, b) => a - b);
  let at = currentRow < 0 ? 0 : pool.indexOf(anchor);
  if (at < 0) {
    // A row from outside the unit (a review cell): show its whole group's neighbourhood.
    pool = [];
    for (let row = first; row < end; row++) pool.push(row);
    at = anchor - first;
  }
  if (pool.length <= WINDOW) return pool;
  const start = Math.min(Math.max(0, at - (WINDOW >> 1)), pool.length - WINDOW);
  return pool.slice(start, start + WINDOW);
}
