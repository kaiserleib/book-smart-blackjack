// The in-run book panel: the strip between the cards and the buttons. The chart with the
// pending cell ringed, the shut book, the book slamming open on a mistake, and the legends
// for the counting lessons. Presentation only: it reads the world and never writes it.
import { CELL_COUNT, INSURANCE_ITEM, rowOfCell } from '../../content/book';
import { hiLo } from '../../content/rules';
import { ACTION_VERB } from '../../content/vig';
import { chartSize, drawChart, windowRows, type ChartOpts } from '../../gfx/chart';
import { measure } from '../../gfx/font';
import {
  ACTION_RAMPS,
  BRASS,
  BURGUNDY,
  CREAM,
  INK,
  OKAY,
  UI,
  type ColorRamp,
} from '../../gfx/palette';
import type { Renderer, TextOpts } from '../../gfx/renderer';
import { ACTIONS, WORLD_W, type Action } from '../../sim/types';
import type { World } from '../../sim/world';
import type { GameModule } from '../module';

/** The Book row of the table (design.md → "What is on the table"). */
export const BOOK_ZONE_Y = 226;
export const BOOK_ZONE_H = 80;
export const BOOK_SLIDE_TIME = 0.15;

/** What the panel is showing. A change of view slides the new one in. */
export type BookView = 'none' | 'chart' | 'insurance' | 'shut' | 'legend';

const ZONE_END = BOOK_ZONE_Y + BOOK_ZONE_H;
const MID_X = WORLD_W >> 1;
const MID_Y = BOOK_ZONE_Y + (BOOK_ZONE_H >> 1);

const OPEN_MAX_ROWS = 6;
// Six rows fill the zone to the pixel, so the caption costs the mistake chart a row.
const MISTAKE_MAX_ROWS = 5;
const CAPTION_H = 10;
const BACK_X = 4;
const BACK_W = WORLD_W - BACK_X * 2;
const BACK_PAD = 2;

/** Cap height of the `ui` font. */
const UI_GLYPH_H = 7;

const INSURANCE_TEXT = 'INSURANCE: NEVER TAKE IT';
const INS_W = 196;
const INS_H = 30;

const BOOK_W = 44;
const SHUT_GAP = 8;
const PEEK_TEXT = 'TAP TO PEEK';
const SHUT_TEXT = "BOOK'S SHUT";
const PEEK_W = measure(PEEK_TEXT, 'ui');
const SHUT_W = measure(SHUT_TEXT, 'ui');
const BLINK_HZ = 1.5;

const CAPTION_PREFIX = 'THE BOOK SAYS';
const CAPTION_W = {} as Record<Action, number>;
for (const a of ACTIONS) CAPTION_W[a] = measure(`${CAPTION_PREFIX} ${ACTION_VERB[a]}`, 'ui');
/** The caption's verb, in the action's light colour. Stand goes one step up: burgundy on the burgundy panel is unreadable. */
export const CAPTION_COLOR: Readonly<Record<Action, string>> = {
  hit: ACTION_RAMPS.hit.light,
  stand: ACTION_RAMPS.stand.hot,
  double: ACTION_RAMPS.double.light,
  split: ACTION_RAMPS.split.light,
};

interface LegendGroup {
  range: string;
  value: string;
  line: string;
  ramp: ColorRamp;
}

// The Hi-Lo legend. The tag values are looked up, so the legend can't drift from the rules.
function legendGroup(range: string, rank: number, ramp: ColorRamp): LegendGroup {
  const v = hiLo(rank);
  const value = v > 0 ? `+${v}` : String(v);
  return { range, value, line: `${range} ${value}`, ramp };
}
const LEGEND: readonly LegendGroup[] = [
  legendGroup('2-6', 2, OKAY),
  legendGroup('7-9', 7, CREAM),
  legendGroup('T-A', 10, BURGUNDY),
];
const TRUE_TEXT = 'TRUE = COUNT / DECKS LEFT';
const BOX_W = 68;
const BOX_GAP = 6;
const BOX_X = (WORLD_W - (BOX_W * 3 + BOX_GAP * 2)) >> 1;
const BIG_BOX_H = 40;
const SMALL_BOX_H = 15;

interface ViewState {
  view: BookView;
  /** `world.time` when the current slide began; negative when there is none. */
  slideStart: number;
  opts: ChartOpts;
  // What `opts.rows` was built from: windowRows allocates, so it runs only when these change.
  rowsSpec: readonly number[] | null;
  rowsRow: number;
  rowsMax: number;
  /** The last row a ring was on, so the window stays put between hands. */
  lastRow: number;
}

const states = new WeakMap<World, ViewState>();

function stateOf(w: World): ViewState {
  let st = states.get(w);
  if (!st) {
    st = {
      view: 'none',
      slideStart: -1,
      opts: { rows: [], mode: 'answers', ring: -1, t: 0 },
      rowsSpec: null,
      rowsRow: -2,
      rowsMax: 0,
      lastRow: -1,
    };
    states.set(w, st);
  }
  return st;
}

const textOpts: TextOpts = { font: 'ui', color: CREAM.light, align: 'left', shadow: true };

function text(
  r: Renderer,
  str: string,
  x: number,
  y: number,
  color: string,
  align: 'left' | 'center' | 'right',
  shadow = true,
): void {
  textOpts.color = color;
  textOpts.align = align;
  textOpts.shadow = shadow;
  r.text(str, x, y, textOpts);
}

/** Pixels the panel sits below its resting place, `elapsed` seconds into a slide. */
export function slideOffset(elapsed: number): number {
  if (elapsed >= BOOK_SLIDE_TIME) return 0;
  const left = elapsed <= 0 ? 1 : 1 - elapsed / BOOK_SLIDE_TIME;
  return Math.round(left * left * BOOK_ZONE_H);
}

function isMistake(w: World): boolean {
  const t = w.table;
  return t.phase === 'feedback' && !t.last.right && t.last.item >= 0;
}

/** Which of the panel's cases applies; the first match wins. */
export function bookViewOf(w: World): BookView {
  const t = w.table;
  const l = w.lesson;
  if (isMistake(w)) return t.last.item === INSURANCE_ITEM ? 'insurance' : 'chart';
  if (!l.bookOpen) return 'shut';
  if (l.spec.mode !== 'hands') return 'legend';
  return t.item === INSURANCE_ITEM ? 'insurance' : 'chart';
}

function setRows(st: ViewState, specRows: readonly number[], row: number, max: number): void {
  if (row >= 0) st.lastRow = row;
  const anchor = row >= 0 ? row : st.lastRow;
  if (st.rowsSpec === specRows && st.rowsRow === anchor && st.rowsMax === max) return;
  st.rowsSpec = specRows;
  st.rowsRow = anchor;
  st.rowsMax = max;
  let rows = windowRows(specRows, anchor);
  if (rows.length > max) {
    const at = Math.max(0, rows.indexOf(anchor));
    const start = Math.min(Math.max(0, at - (max >> 1)), rows.length - max);
    rows = rows.slice(start, start + max);
  }
  st.opts.rows = rows;
}

function drawBacking(r: Renderer, top: number, h: number, dy: number): void {
  const y0 = Math.max(BOOK_ZONE_Y, top - BACK_PAD);
  const y1 = Math.min(ZONE_END, top + h + BACK_PAD);
  r.rect(BACK_X, y0 + dy, BACK_W, y1 - y0, UI.windowTop);
}

function drawChartView(w: World, r: Renderer, st: ViewState, dy: number): void {
  const t = w.table;
  const o = st.opts;
  const mistake = isMistake(w);
  const pending = !mistake && t.phase === 'player' && t.item >= 0 && t.item < CELL_COUNT;
  const ring = mistake ? t.last.item : pending ? t.item : -1;
  setRows(
    st,
    w.lesson.spec.rows,
    ring >= 0 ? rowOfCell(ring) : -1,
    mistake ? MISTAKE_MAX_ROWS : OPEN_MAX_ROWS,
  );
  o.ring = ring;
  o.t = w.time;

  const size = chartSize(o);
  const total = size.h + (mistake ? CAPTION_H : 0);
  const top = BOOK_ZONE_Y + ((BOOK_ZONE_H - total) >> 1);
  drawBacking(r, top, total, dy);
  const correct = t.last.correct;
  if (mistake && correct !== 'insure' && correct !== 'noInsure') {
    const cw = CAPTION_W[correct];
    const cx = (WORLD_W - cw) >> 1;
    text(r, CAPTION_PREFIX, cx, top + 1 + dy, CREAM.light, 'left');
    text(r, ACTION_VERB[correct], cx + cw, top + 1 + dy, CAPTION_COLOR[correct], 'right');
  }
  drawChart(r, (WORLD_W - size.w) >> 1, top + total - size.h + dy, o);
}

function drawInsurance(r: Renderer, dy: number): void {
  const x = (WORLD_W - INS_W) >> 1;
  const y = MID_Y - (INS_H >> 1) + dy;
  r.rect(x, y, INS_W, INS_H, UI.borderOuter);
  r.rect(x + 1, y + 1, INS_W - 2, INS_H - 2, UI.border);
  r.rect(x + 2, y + 2, INS_W - 4, INS_H - 4, UI.windowTop);
  text(r, INSURANCE_TEXT, MID_X, y + ((INS_H - UI_GLYPH_H) >> 1), CREAM.light, 'center');
}

function drawShut(w: World, r: Renderer, dy: number): void {
  const peek = w.lesson.spec.kind === 'peek';
  const x = (WORLD_W - (BOOK_W + SHUT_GAP + (peek ? PEEK_W : SHUT_W))) >> 1;
  r.sprite('book_closed', x + (BOOK_W >> 1), MID_Y + dy);
  const tx = x + BOOK_W + SHUT_GAP;
  const ty = MID_Y - (UI_GLYPH_H >> 1) + dy;
  if (peek) {
    const beat = w.time * BLINK_HZ;
    const lit = beat - Math.floor(beat) < 0.5;
    text(r, PEEK_TEXT, tx, ty, lit ? BRASS.hot : BRASS.base, 'left');
  } else {
    text(r, SHUT_TEXT, tx, ty, UI.textDim, 'left');
  }
}

function drawBox(r: Renderer, x: number, y: number, h: number, ramp: ColorRamp): void {
  r.rect(x, y, BOX_W, h, ramp.base);
  r.rect(x, y, BOX_W, 1, ramp.light);
  r.rect(x, y + h - 1, BOX_W, 1, ramp.dark);
}

function drawLegend(w: World, r: Renderer, dy: number): void {
  const mode = w.lesson.spec.mode;
  const big = mode === 'tags';
  const withLine = mode === 'true';
  const h = big ? BIG_BOX_H : SMALL_BOX_H;
  const y = (withLine ? MID_Y - 16 : MID_Y - (h >> 1)) + dy;
  for (let i = 0; i < LEGEND.length; i++) {
    const g = LEGEND[i] as LegendGroup;
    const x = BOX_X + i * (BOX_W + BOX_GAP);
    const mid = x + (BOX_W >> 1);
    const ink = g.ramp === BURGUNDY ? CREAM.hot : INK;
    drawBox(r, x, y, h, g.ramp);
    if (big) {
      text(r, g.range, mid, y + 8, ink, 'center', false);
      text(r, g.value, mid, y + 23, ink, 'center', false);
    } else {
      text(r, g.line, mid, y + ((h - UI_GLYPH_H) >> 1), ink, 'center', false);
    }
  }
  if (withLine) text(r, TRUE_TEXT, MID_X, y + h + 9, CREAM.light, 'center');
}

function draw(w: World, r: Renderer): void {
  const st = stateOf(w);
  const view = bookViewOf(w);
  if (view !== st.view) {
    // The first frame of a lesson shows the panel in place; after that every change slides.
    if (st.view !== 'none') st.slideStart = w.time;
    st.view = view;
  }
  // The slide needs a clip to stay inside the zone; a renderer with no canvas gets none.
  const ctx = r.ctx as CanvasRenderingContext2D | null;
  const dy = ctx && st.slideStart >= 0 ? slideOffset(w.time - st.slideStart) : 0;
  if (ctx && dy > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, Math.round(BOOK_ZONE_Y + r.offsetY + r.shakeY), r.width, BOOK_ZONE_H);
    ctx.clip();
  }
  if (view === 'chart') drawChartView(w, r, st, dy);
  else if (view === 'insurance') drawInsurance(r, dy);
  else if (view === 'legend') drawLegend(w, r, dy);
  else drawShut(w, r, dy);
  if (ctx && dy > 0) ctx.restore();
}

export const bookviewModule: GameModule = {
  name: 'bookview',
  init(w) {
    const st = stateOf(w);
    w.events.on('bookToggled', (e) => {
      st.slideStart = w.time;
      if (e.open && e.peek) w.events.emit('sfx', { id: 'book_open' });
    });
  },
  layers: [{ name: 'book', z: 60, draw }],
};
