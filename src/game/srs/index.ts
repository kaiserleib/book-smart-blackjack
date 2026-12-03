// The spaced-repetition scheduler (docs/design.md → "Spaced repetition"). Pure functions
// over `Memory`: applying a grade, building a lesson's pool, drawing the next cell, and
// turning a cell into the ranks to deal. Nothing here touches the world; the director
// (game/lesson) passes in what it owns.
import {
  CELL_COUNT,
  cellsOfRows,
  colOfCell,
  INSURANCE_ITEM,
  ITEM_COUNT,
  ROW_COUNT,
  ROW_PAIR_FIRST,
  ROW_SOFT_FIRST,
  rowOfCell,
} from '../../content/book';
import { LESSON_TARGETS, LESSONS, REVIEW_ID, UNITS } from '../../content/course';
import { SRS } from '../../content/srs';
import type { Rng } from '../../engine/rng';
import type { LessonSpec, Memory } from '../../sim/types';

// --- Grading ---

/**
 * Applies one graded decision to `m`. `credit` (closed book, no peek) only matters when
 * `right`. Returns the strength before and after, for toasts and stats.
 */
export function applyGrade(
  m: Memory,
  item: number,
  right: boolean,
  credit: boolean,
  today: number,
): { from: number; to: number } {
  const from = m.strength[item] ?? 0;
  let to = from;
  m.seen[item] = (m.seen[item] ?? 0) + 1;
  if (!right) {
    m.wrong[item] = (m.wrong[item] ?? 0) + 1;
    to = 1;
    m.due[item] = today;
  } else if (from === 0) {
    to = 1;
    m.due[item] = today;
  } else if (credit && (from === 1 || today >= (m.due[item] ?? 0))) {
    // At the top the strength holds and the long interval starts again.
    to = Math.min(SRS.maxStrength, from + 1);
    m.due[item] = today + (SRS.intervalDays[to] as number);
  }
  m.strength[item] = to;
  return { from, to };
}

/** Answered at least once and due today or earlier. */
export function isDue(m: Memory, item: number, today: number): boolean {
  return (m.strength[item] ?? 0) >= 1 && (m.due[item] ?? 0) <= today;
}

export function countDue(m: Memory, items: readonly number[], today: number): number {
  let n = 0;
  for (let i = 0; i < items.length; i++) if (isDue(m, items[i] as number, today)) n++;
  return n;
}

// --- Pools ---

/** Every item a lesson draws from: the cells of its rows, plus insurance where it is taught. */
export function lessonPool(spec: LessonSpec): number[] {
  const pool = cellsOfRows(spec.rows);
  const taught =
    spec.id === REVIEW_ID ? spec.insurance : (UNITS[spec.unit - 1]?.insurance ?? false);
  if (taught) pool.push(INSURANCE_ITEM);
  return pool;
}

/** Ascending, de-duplicated rows of the units that `include` accepts (unit numbers 1..12). */
function rowsOfUnits(include: (unit: number) => boolean): number[] {
  const has = new Uint8Array(ROW_COUNT);
  for (const u of UNITS) {
    if (!include(u.n)) continue;
    for (const r of u.rows) has[r] = 1;
  }
  const rows: number[] = [];
  for (let r = 0; r < ROW_COUNT; r++) if (has[r]) rows.push(r);
  return rows;
}

/** The due cells of the units before `unit`: what a unit lesson mixes in from unit 2 on. */
export function reviewPool(unit: number, m: Memory, today: number): number[] {
  const cells = cellsOfRows(rowsOfUnits((n) => n < unit));
  return cells.filter((c) => isDue(m, c, today));
}

/** Daily Review as it should run now, for this memory and this progress. */
export function reviewSpec(
  m: Memory,
  finishedLessons: readonly string[],
  today: number,
): LessonSpec {
  const base = LESSONS[REVIEW_ID] as LessonSpec;
  const spec: LessonSpec = {
    ...base,
    rows: rowsOfUnits((n) => finishedLessons.includes(`u${n}-open`)),
    insurance: finishedLessons.includes('u4-open'),
  };
  const due = countDue(m, lessonPool(spec), today);
  spec.target = Math.min(LESSON_TARGETS.reviewMax, Math.max(LESSON_TARGETS.reviewMin, due));
  return spec;
}

// --- Drawing ---

function weightOf(m: Memory, item: number, today: number, repeat: boolean, help: boolean): number {
  const s = m.strength[item] ?? 0;
  let w: number;
  if (s === 0) w = SRS.weightNew;
  else if (s === 1) w = SRS.weightSeen;
  else w = (m.due[item] ?? 0) <= today ? SRS.weightDue : SRS.weightNotDue;
  if (repeat) w *= SRS.repeatFactor;
  if (help && s >= SRS.helpMinStrength) w *= SRS.helpFactor;
  return w;
}

/**
 * One weighted draw from `pool`. `dealt[item] > 0`: already dealt this lesson. `help`:
 * silent help is active. −1 for an empty pool. Uses exactly one rng value.
 */
export function drawItem(
  pool: readonly number[],
  m: Memory,
  today: number,
  rng: Rng,
  dealt: Uint8Array,
  help: boolean,
): number {
  const n = pool.length;
  if (n === 0) return -1;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const item = pool[i] as number;
    total += weightOf(m, item, today, (dealt[item] as number) > 0, help);
  }
  let r = rng.next() * total;
  // Weights are recomputed on the second pass rather than stored: nothing to allocate.
  for (let i = 0; i < n; i++) {
    const item = pool[i] as number;
    r -= weightOf(m, item, today, (dealt[item] as number) > 0, help);
    if (r < 0) return item;
  }
  // Float drift left a sliver past the end.
  return pool[n - 1] as number;
}

/** Wrong cells waiting to come back later in the same lesson. */
export class Requeue {
  private readonly items: number[] = [];
  private readonly at: number[] = [];

  get size(): number {
    return this.items.length;
  }

  has(item: number): boolean {
    return this.items.includes(item);
  }

  /** Schedules `item` 3 to 6 hands after `handIndex`. A queued item keeps its first slot. */
  add(item: number, handIndex: number, rng: Rng): void {
    if (this.has(item)) return;
    this.items.push(item);
    this.at.push(handIndex + rng.int(SRS.requeueMin, SRS.requeueMax));
  }

  /** Removes and returns the longest-queued item whose turn has come, or −1. */
  take(handIndex: number): number {
    for (let i = 0; i < this.items.length; i++) {
      if ((this.at[i] as number) <= handIndex) {
        const item = this.items[i] as number;
        this.items.splice(i, 1);
        this.at.splice(i, 1);
        return item;
      }
    }
    return -1;
  }

  clear(): void {
    this.items.length = 0;
    this.at.length = 0;
  }
}

// --- Cells to cards ---

const ACE = 1;
const TEN = 10;
const KING = 13;
const HARD_MIN_TOTAL = 5;
const HARD_MAX_TOTAL = 19;
const H8_TOTAL = 8;
const H17_TOTAL = 17;

/** Cards left by blackjack value (1..10; index 10 is every ten-value rank). */
const byValue = new Int32Array(11);
const tensLeft = new Int32Array(4);
const totals = new Int32Array(4);
const lows = new Int32Array(4);

function loadCounts(left: readonly number[]): void {
  byValue.fill(0);
  for (let r = ACE; r <= KING; r++) {
    const n = Math.max(0, left[r] ?? 0);
    if (r >= TEN) {
      tensLeft[r - TEN] = n;
      byValue[TEN] = (byValue[TEN] as number) + n;
    } else {
      byValue[r] = n;
    }
  }
}

/** A concrete rank for a value, taken out of the scratch counts. Tens pick 10/J/Q/K evenly. */
function takeRank(value: number, rng: Rng): number {
  byValue[value] = (byValue[value] as number) - 1;
  if (value !== TEN) return value;
  let kinds = 0;
  for (let i = 0; i < 4; i++) if ((tensLeft[i] as number) > 0) kinds++;
  let k = rng.int(0, kinds - 1);
  for (let i = 0; i < 4; i++) {
    if ((tensLeft[i] as number) <= 0) continue;
    if (k-- === 0) {
      tensLeft[i] = (tensLeft[i] as number) - 1;
      return TEN + i;
    }
  }
  return TEN;
}

/** Can the two player values and the upcard value all be dealt from what is left? */
function fits(a: number, b: number, up: number): boolean {
  for (let v = ACE; v <= TEN; v++) {
    const need = (a === v ? 1 : 0) + (b === v ? 1 : 0) + (up === v ? 1 : 0);
    if (need > (byValue[v] as number)) return false;
  }
  return true;
}

/** How many no-ace, no-pair splits of `total` fit; fills `lows` with the smaller card of each. */
function hardSplits(total: number, up: number): number {
  let n = 0;
  for (let a = Math.max(2, total - TEN); a * 2 < total; a++) {
    if (fits(a, total - a, up)) lows[n++] = a;
  }
  return n;
}

/**
 * Ranks (1 ace .. 13 king) for the player's two cards and the dealer's upcard that make
 * `item` the first decision. `left[1..13]` is how many of each rank remain; only ranks
 * that are there are used. Null if the shoe can't make the cell. Insurance: an ace up
 * and `p1 = p2 = 0`, meaning any player cards.
 */
export function ranksForItem(
  item: number,
  left: readonly number[],
  rng: Rng,
): { p1: number; p2: number; up: number } | null {
  if (item < 0 || item >= ITEM_COUNT) return null;
  loadCounts(left);
  if (item === INSURANCE_ITEM) {
    return (byValue[ACE] as number) > 0 ? { p1: 0, p2: 0, up: ACE } : null;
  }
  const row = rowOfCell(item);
  const col = colOfCell(item);
  // Columns run 2..9, tens, ace.
  const up = col === 9 ? ACE : col + 2;

  let a: number;
  let b: number;
  if (row >= ROW_PAIR_FIRST) {
    const pr = row - ROW_PAIR_FIRST;
    a = b = pr === 9 ? ACE : pr + 2;
    if (!fits(a, b, up)) return null;
  } else if (row >= ROW_SOFT_FIRST) {
    a = ACE;
    b = row - ROW_SOFT_FIRST + 2;
    if (!fits(a, b, up)) return null;
  } else {
    const exact = row + H8_TOTAL;
    const lo = exact === H8_TOTAL ? HARD_MIN_TOTAL : exact;
    const hi = exact === H17_TOTAL ? HARD_MAX_TOTAL : exact;
    let n = 0;
    for (let t = lo; t <= hi; t++) if (hardSplits(t, up) > 0) totals[n++] = t;
    if (n === 0) return null;
    const total = totals[n === 1 ? 0 : rng.int(0, n - 1)] as number;
    const splits = hardSplits(total, up);
    a = lows[splits === 1 ? 0 : rng.int(0, splits - 1)] as number;
    b = total - a;
  }
  // Which card lands first is only looks, but always low-then-high would read as rigged.
  if (a !== b && rng.chance(0.5)) {
    const t = a;
    a = b;
    b = t;
  }
  const p1 = takeRank(a, rng);
  const p2 = takeRank(b, rng);
  return { p1, p2, up: takeRank(up, rng) };
}

// --- Counts for the menus ---

/** Chart cells at full strength (out of 280; insurance is not a cell). */
export function masteredCount(m: Memory): number {
  let n = 0;
  for (let c = 0; c < CELL_COUNT; c++) if ((m.strength[c] ?? 0) >= SRS.maxStrength) n++;
  return n;
}

/** How many chart cells sit at each strength, 0..5. */
export function strengthHistogram(m: Memory): number[] {
  const out = new Array<number>(SRS.maxStrength + 1).fill(0);
  for (let c = 0; c < CELL_COUNT; c++) {
    const s = Math.min(SRS.maxStrength, Math.max(0, m.strength[c] ?? 0));
    out[s] = (out[s] as number) + 1;
  }
  return out;
}
