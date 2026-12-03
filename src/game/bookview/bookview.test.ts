import { describe, expect, it } from 'vitest';
import { INSURANCE_ITEM, rowOfCell } from '../../content/book';
import { ACTION_VERB } from '../../content/vig';
import { CHART_CELL_H, CHART_CELL_W, cellRect, chartSize, windowRows } from '../../gfx/chart';
import type { Renderer, TextOpts } from '../../gfx/renderer';
import { setTable, type TableFixture } from '../../sim/fixtures';
import { ACTIONS, type Action } from '../../sim/types';
import { createWorld, type World } from '../../sim/world';
import {
  BOOK_SLIDE_TIME,
  BOOK_ZONE_H,
  BOOK_ZONE_Y,
  CAPTION_COLOR,
  bookViewOf,
  bookviewModule,
  slideOffset,
} from './index';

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
}
interface SpriteCall {
  id: string;
  x: number;
  y: number;
}

const ZONE_END = BOOK_ZONE_Y + BOOK_ZONE_H;
/** Tallest glyph cell of either font, and half the shut book's height. */
const TEXT_H = 9;
const BOOK_HALF_H = 16;

function fake() {
  const rects: RectCall[] = [];
  const texts: TextCall[] = [];
  const sprites: SpriteCall[] = [];
  const r = {
    ctx: null as unknown as CanvasRenderingContext2D,
    width: 240,
    height: 400,
    offsetY: 0,
    shakeX: 0,
    shakeY: 0,
    circle() {},
    sprite(id: string, x: number, y: number) {
      sprites.push({ id, x, y });
    },
    rect(x: number, y: number, w: number, h: number, color: string) {
      rects.push({ x, y, w, h, color });
    },
    text(str: string, x: number, y: number, o?: TextOpts) {
      texts.push({ str, x, y, color: o?.color });
    },
  } satisfies Renderer;
  return { r, rects, texts, sprites };
}

type Shot = ReturnType<typeof fake>;

const layer = bookviewModule.layers![0]!;

function world(lessonId: string, f?: TableFixture): World {
  const w = createWorld({ lessonId });
  bookviewModule.init?.(w);
  if (f) setTable(w, f);
  return w;
}

function shoot(w: World): Shot {
  const s = fake();
  layer.draw(w, s.r, 1);
  return s;
}

/** Puts the table in the feedback after a wrong play of the fixture's hand; returns the cell and the book's play. */
function wrongPlay(w: World, f: TableFixture): { item: number; correct: Action } {
  const correct = setTable(w, { ...f, phase: 'player' });
  const item = w.table.item;
  setTable(w, { ...f, phase: 'feedback' });
  const chosen = ACTIONS.find((a) => a !== correct) as Action;
  w.table.last = { item, chosen, correct, right: false, hand: 0 };
  return { item, correct };
}

function expectInsideZone(s: Shot): void {
  for (const c of s.rects) {
    expect(c.y).toBeGreaterThanOrEqual(BOOK_ZONE_Y);
    expect(c.y + c.h).toBeLessThanOrEqual(ZONE_END);
    expect(c.x).toBeGreaterThanOrEqual(0);
    expect(c.x + c.w).toBeLessThanOrEqual(240);
  }
  for (const t of s.texts) {
    expect(t.y).toBeGreaterThanOrEqual(BOOK_ZONE_Y);
    expect(t.y + TEXT_H).toBeLessThanOrEqual(ZONE_END);
  }
  for (const p of s.sprites) {
    expect(p.y - BOOK_HALF_H).toBeGreaterThanOrEqual(BOOK_ZONE_Y);
    expect(p.y + BOOK_HALF_H).toBeLessThanOrEqual(ZONE_END);
  }
}

const cellFills = (s: Shot) => s.rects.filter((c) => c.w === CHART_CELL_W && c.h === CHART_CELL_H);
/** The ring's top edge: the upper of its two 1 px lines, each two wider than a cell. */
function ringTops(s: Shot): RectCall[] {
  const lines = s.rects.filter((c) => c.w === CHART_CELL_W + 2 && c.h === 1);
  expect(lines.length === 0 || lines.length === 2).toBe(true);
  return lines.slice(0, 1);
}
const has = (s: Shot, str: string) => s.texts.some((t) => t.str === str);

const H16_V_10: TableFixture = { dealer: [10, 7], hands: [[10, 6]] };

describe('the module', () => {
  it('has one layer, book, at z 60', () => {
    expect(bookviewModule.layers).toHaveLength(1);
    expect(layer.name).toBe('book');
    expect(layer.z).toBe(60);
  });

  it('plays book_open for a peek, and for nothing else', () => {
    const w = world('u1-peek');
    const heard: string[] = [];
    w.events.on('sfx', (e) => heard.push(e.id));
    w.events.emit('bookToggled', { open: true, peek: false });
    w.events.emit('bookToggled', { open: false, peek: true });
    expect(heard).toEqual([]);
    w.events.emit('bookToggled', { open: true, peek: true });
    expect(heard).toEqual(['book_open']);
  });

  it('never writes the world', () => {
    const w = world('u1-open', H16_V_10);
    const before = JSON.stringify({ t: w.table, l: w.lesson, run: w.run, p: w.prompt });
    shoot(w);
    w.events.emit('bookToggled', { open: true, peek: true });
    shoot(w);
    expect(JSON.stringify({ t: w.table, l: w.lesson, run: w.run, p: w.prompt })).toBe(before);
  });
});

describe('hands lessons, book open', () => {
  it('draws the unit chart with the pending cell ringed', () => {
    const w = world('u1-open', H16_V_10);
    const s = shoot(w);
    expect(bookViewOf(w)).toBe('chart');
    const rows = w.lesson.spec.rows;
    expect(cellFills(s)).toHaveLength(rows.length * 10);
    expectInsideZone(s);

    const size = chartSize({ rows, mode: 'answers' });
    const x = (240 - size.w) >> 1;
    const y = BOOK_ZONE_Y + ((BOOK_ZONE_H - size.h) >> 1);
    const at = cellRect({ rows, mode: 'answers' }, x, y, w.table.item)!;
    expect(ringTops(s)).toEqual([expect.objectContaining({ x: at.x - 1, y: at.y - 1 })]);
  });

  it('moves the ring with table.item', () => {
    const w = world('u1-open', H16_V_10);
    const a = ringTops(shoot(w))[0]!;
    const first = w.table.item;
    setTable(w, { dealer: [6, 7], hands: [[10, 3]] });
    expect(w.table.item).not.toBe(first);
    const b = ringTops(shoot(w))[0]!;
    expect(b.x).not.toBe(a.x);
    expect(b.y).not.toBe(a.y);
  });

  it('draws the chart without a ring while the table is idle', () => {
    const w = world('u1-open');
    const s = shoot(w);
    expect(cellFills(s)).toHaveLength(w.lesson.spec.rows.length * 10);
    expect(ringTops(s)).toHaveLength(0);
    expectInsideZone(s);
  });

  it('hides the ring once the decision is no longer pending', () => {
    const w = world('u1-open', { ...H16_V_10, phase: 'dealer' });
    expect(ringTops(shoot(w))).toHaveLength(0);
  });

  it('windows the whole book around the pending row', () => {
    const w = world('u8-open', { dealer: [9, 7], hands: [[1, 7]] });
    const s = shoot(w);
    const rows = windowRows(w.lesson.spec.rows, rowOfCell(w.table.item));
    expect(rows.length).toBeLessThanOrEqual(6);
    expect(cellFills(s)).toHaveLength(rows.length * 10);
    expect(ringTops(s)).toHaveLength(1);
    expectInsideZone(s);
    // The window stays where it was once the hand is over.
    const ys = (shot: Shot) => cellFills(shot).map((c) => c.y);
    setTable(w, { dealer: [9, 7], hands: [[1, 7]], phase: 'settle' });
    const after = shoot(w);
    expect(ys(after)).toEqual(ys(s));
    expect(after.texts.map((t) => t.str)).toEqual(s.texts.map((t) => t.str));
  });

  it('shows the insurance panel for a pending insurance offer', () => {
    const w = world('u4-open', { dealer: [1, 9], hands: [[10, 7]], phase: 'insurance' });
    expect(w.table.item).toBe(INSURANCE_ITEM);
    const s = shoot(w);
    expect(bookViewOf(w)).toBe('insurance');
    expect(has(s, 'INSURANCE: NEVER TAKE IT')).toBe(true);
    expect(cellFills(s)).toHaveLength(0);
    expectInsideZone(s);
  });
});

describe('hands lessons, book shut', () => {
  it('peek: the shut book and TAP TO PEEK', () => {
    const w = world('u1-peek', H16_V_10);
    const s = shoot(w);
    expect(bookViewOf(w)).toBe('shut');
    expect(s.sprites.map((p) => p.id)).toEqual(['book_closed']);
    expect(has(s, 'TAP TO PEEK')).toBe(true);
    expect(cellFills(s)).toHaveLength(0);
    expectInsideZone(s);
  });

  it('peek: the chart once the book is open', () => {
    const w = world('u1-peek', H16_V_10);
    w.lesson.bookOpen = true;
    const s = shoot(w);
    expect(s.sprites).toHaveLength(0);
    expect(ringTops(s)).toHaveLength(1);
  });

  it("test: the shut book and BOOK'S SHUT", () => {
    const w = world('u1-test', H16_V_10);
    const s = shoot(w);
    expect(s.sprites.map((p) => p.id)).toEqual(['book_closed']);
    expect(has(s, "BOOK'S SHUT")).toBe(true);
    expect(has(s, 'TAP TO PEEK')).toBe(false);
    expectInsideZone(s);
  });
});

describe('a mistake', () => {
  it('wins over a shut book in a test: the chart, the ring and what the book says', () => {
    const w = world('u1-test');
    const { correct } = wrongPlay(w, H16_V_10);
    const s = shoot(w);
    expect(bookViewOf(w)).toBe('chart');
    expect(s.sprites).toHaveLength(0);
    expect(ringTops(s)).toHaveLength(1);
    expectInsideZone(s);

    const verb = s.texts.find((t) => t.str === ACTION_VERB[correct]);
    expect(verb?.color).toBe(CAPTION_COLOR[correct]);
    expect(has(s, 'THE BOOK SAYS')).toBe(true);

    // The caption takes a row's room: five rows at most, the mistake's row among them.
    const fills = cellFills(s);
    expect(fills.length).toBeLessThanOrEqual(50);
    const ring = ringTops(s)[0]!;
    expect(fills.some((c) => c.y === ring.y + 1 && c.x === ring.x + 1)).toBe(true);
    const caption = s.texts.find((t) => t.str === 'THE BOOK SAYS')!;
    expect(caption.y + 7).toBeLessThanOrEqual(Math.min(...fills.map((c) => c.y)) - 8);
  });

  it('keeps the mistake row in view wherever it sits in a six-row unit', () => {
    const w = world('u1-test');
    for (const total of [12, 13, 14, 15, 16, 17]) {
      wrongPlay(w, { dealer: [10, 7], hands: [[10, total - 10]] });
      const s = shoot(w);
      expect(ringTops(s)).toHaveLength(1);
      expect(cellFills(s)).toHaveLength(50);
      expectInsideZone(s);
    }
  });

  it('shows in an open lesson and in a counting lesson', () => {
    for (const id of ['u1-open', 'u10-test', 'floor']) {
      const w = world(id);
      const { correct } = wrongPlay(w, H16_V_10);
      const s = shoot(w);
      expect(has(s, ACTION_VERB[correct])).toBe(true);
      expect(ringTops(s)).toHaveLength(1);
      expectInsideZone(s);
    }
  });

  it('goes away when the feedback ends, and a right play never shows it', () => {
    const w = world('u1-test');
    wrongPlay(w, H16_V_10);
    setTable(w, { ...H16_V_10, phase: 'dealer' });
    expect(bookViewOf(w)).toBe('shut');
    setTable(w, { ...H16_V_10, phase: 'feedback' });
    w.table.last.right = true;
    expect(bookViewOf(w)).toBe('shut');
  });

  it('on insurance shows the insurance panel', () => {
    const w = world('u4-test', { dealer: [1, 9], hands: [[10, 7]], phase: 'feedback' });
    w.table.last = {
      item: INSURANCE_ITEM,
      chosen: 'insure',
      correct: 'noInsure',
      right: false,
      hand: 0,
    };
    const s = shoot(w);
    expect(has(s, 'INSURANCE: NEVER TAKE IT')).toBe(true);
    expect(s.sprites).toHaveLength(0);
    expectInsideZone(s);
  });
});

describe('counting lessons', () => {
  it('tags, open: the legend in three boxes', () => {
    const w = world('u9-open');
    const s = shoot(w);
    expect(bookViewOf(w)).toBe('legend');
    for (const str of ['2-6', '+1', '7-9', '0', 'T-A', '-1']) expect(has(s, str)).toBe(true);
    expect(s.sprites).toHaveLength(0);
    expectInsideZone(s);
  });

  it('tags, shut: the book', () => {
    const peek = shoot(world('u9-peek'));
    expect(peek.sprites.map((p) => p.id)).toEqual(['book_closed']);
    expect(has(peek, 'TAP TO PEEK')).toBe(true);
    expect(has(shoot(world('u9-test')), "BOOK'S SHUT")).toBe(true);
  });

  it('running count, open: the small legend, no true-count line', () => {
    const w = world('u10-open');
    const s = shoot(w);
    for (const str of ['2-6 +1', '7-9 0', 'T-A -1']) expect(has(s, str)).toBe(true);
    expect(has(s, 'TRUE = COUNT / DECKS LEFT')).toBe(false);
    expectInsideZone(s);
  });

  it('true count, open: the legend and the formula; shut: the book', () => {
    const w = world('u11-open');
    const s = shoot(w);
    for (const str of ['2-6 +1', '7-9 0', 'T-A -1', 'TRUE = COUNT / DECKS LEFT']) {
      expect(has(s, str)).toBe(true);
    }
    expectInsideZone(s);
    expect(shoot(world('u11-test')).sprites.map((p) => p.id)).toEqual(['book_closed']);
    expect(shoot(world('floor')).sprites.map((p) => p.id)).toEqual(['book_closed']);
  });
});

describe('the slide', () => {
  it('starts a zone below and is home after the slide time', () => {
    expect(slideOffset(0)).toBe(BOOK_ZONE_H);
    expect(slideOffset(BOOK_SLIDE_TIME)).toBe(0);
    expect(slideOffset(10)).toBe(0);
    let last = BOOK_ZONE_H;
    for (let t = 0; t <= BOOK_SLIDE_TIME; t += 1 / 120) {
      const off = slideOffset(t);
      expect(off).toBeLessThanOrEqual(last);
      last = off;
    }
  });

  it('stays in the zone on a renderer that cannot clip', () => {
    const w = world('u1-peek', H16_V_10);
    shoot(w);
    w.lesson.bookOpen = true;
    w.events.emit('bookToggled', { open: true, peek: true });
    expectInsideZone(shoot(w));
  });
});
