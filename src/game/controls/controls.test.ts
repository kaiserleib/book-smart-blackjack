import { describe, expect, it } from 'vitest';
import { TIMING } from '../../content/timing';
import { ALERT, CREAM, OKAY, WOOD } from '../../gfx/palette';
import type { Renderer, TextOpts } from '../../gfx/renderer';
import { setTable } from '../../sim/fixtures';
import { ACTIONS, WORLD_H, WORLD_W, type Action, type PromptKind } from '../../sim/types';
import { createWorld, type World } from '../../sim/world';
import {
  ACTION_RECTS,
  BOOK_ZONE,
  INSURANCE_RECTS,
  PRESS_TIME,
  choiceAt,
  choiceForKey,
  controlsModule,
  optionRect,
  signed,
  type Rect,
} from './index';
import { pressedChoice } from './layout';

const mid = (r: Rect): [number, number] => [r.x + r.w / 2, r.y + r.h / 2];
const at = (w: World, r: Rect) => choiceAt(w, ...mid(r));
const overlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function openPrompt(w: World, kind: PromptKind, options: number[], answer: number): void {
  Object.assign(w.prompt, { open: true, kind, options, answer, chosen: -1, t: 0, answeredT: 0 });
}

const SETS: [string, Rect[]][] = [
  ['actions', ACTIONS.map((a) => ACTION_RECTS[a])],
  ['count options', [0, 1, 2, 3, 4].map((i) => optionRect(i, 5))],
  ['tag options', [0, 1, 2].map((i) => optionRect(i, 3))],
  ['insurance', [INSURANCE_RECTS.insure, INSURANCE_RECTS.noInsure]],
];

describe('control rects', () => {
  it.each(SETS)('%s: inside the playfield, thumb sized, not overlapping', (_name, rects) => {
    rects.forEach((r, i) => {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(WORLD_W);
      expect(r.y).toBeGreaterThanOrEqual(BOOK_ZONE.y + BOOK_ZONE.h);
      expect(r.y + r.h).toBeLessThanOrEqual(WORLD_H);
      expect(r.h).toBeGreaterThanOrEqual(40);
      expect(r.w).toBeGreaterThanOrEqual(40);
      for (let j = i + 1; j < rects.length; j++) expect(overlap(r, rects[j] as Rect)).toBe(false);
    });
  });

  it('matches the design', () => {
    expect(ACTION_RECTS.hit).toEqual({ x: 5, y: 313, w: 112, h: 40 });
    expect(ACTION_RECTS.split).toEqual({ x: 123, y: 357, w: 112, h: 40 });
    expect(optionRect(4, 5)).toEqual({ x: 192, y: 357, w: 44, h: 40 });
    expect(optionRect(2, 3)).toEqual({ x: 160, y: 357, w: 76, h: 40 });
    expect(INSURANCE_RECTS.noInsure).toEqual({ x: 122, y: 357, w: 114, h: 40 });
    expect(BOOK_ZONE).toEqual({ x: 0, y: 226, w: 240, h: 80 });
  });
});

describe('choiceAt', () => {
  it('leaves the top row to the HUD in every state', () => {
    const w = createWorld();
    expect(choiceAt(w, 120, 15)).toBeNull();
    setTable(w, { dealer: [10, 7], hands: [[8, 8]] });
    expect(choiceAt(w, 120, 0)).toBeNull();
    expect(choiceAt(w, 120, 16)).toBe('next');
  });

  it('gives each legal action in the player phase', () => {
    const w = createWorld();
    setTable(w, { dealer: [10, 7], hands: [[8, 8]] });
    for (const a of ACTIONS) expect(at(w, ACTION_RECTS[a])).toBe(a);
  });

  it('ignores an illegal button and the gaps between buttons', () => {
    const w = createWorld();
    setTable(w, { dealer: [10, 7], hands: [[10, 4, 2]] });
    expect(w.table.legal.double).toBe(false);
    expect(at(w, ACTION_RECTS.hit)).toBe('hit');
    expect(at(w, ACTION_RECTS.stand)).toBe('stand');
    expect(at(w, ACTION_RECTS.double)).toBeNull();
    expect(at(w, ACTION_RECTS.split)).toBeNull();
    expect(choiceAt(w, 120, 330)).toBeNull();
    expect(choiceAt(w, 60, 355)).toBeNull();
    expect(choiceAt(w, 2, 330)).toBeNull();
  });

  it('means book in the book zone and next on the felt', () => {
    const w = createWorld();
    setTable(w, { dealer: [10, 7], hands: [[10, 6]] });
    expect(choiceAt(w, 120, 226)).toBe('book');
    expect(choiceAt(w, 120, 305)).toBe('book');
    expect(choiceAt(w, 120, 306)).toBe('next');
    expect(choiceAt(w, 120, 172)).toBe('next');
  });

  it('means next on the dimmed buttons outside the player phase', () => {
    const w = createWorld();
    expect(at(w, ACTION_RECTS.hit)).toBe('next');
    setTable(w, { dealer: [10, 7], hands: [[10, 6]], phase: 'dealer' });
    for (const a of ACTIONS) expect(at(w, ACTION_RECTS[a])).toBe('next');
    expect(at(w, BOOK_ZONE)).toBe('book');
  });

  it('gives only the options while a prompt is waiting', () => {
    const w = createWorld();
    setTable(w, { dealer: [10, 7], hands: [[8, 8]] });
    openPrompt(w, 'running', [-2, -1, 0, 1, 2], 1);
    for (let i = 0; i < 5; i++) expect(at(w, optionRect(i, 5))).toBe(`opt${i}`);
    expect(at(w, ACTION_RECTS.hit)).toBeNull();
    expect(at(w, BOOK_ZONE)).toBeNull();
    expect(choiceAt(w, 120, 172)).toBeNull();
    expect(choiceAt(w, 49, 370)).toBeNull();
  });

  it('gives three wide options for a tag', () => {
    const w = createWorld();
    openPrompt(w, 'tag', [-1, 0, 1], 0);
    for (let i = 0; i < 3; i++) expect(at(w, optionRect(i, 3))).toBe(`opt${i}`);
    expect(choiceAt(w, 80, 370)).toBeNull();
  });

  it('falls through to book and next once the prompt is answered', () => {
    const w = createWorld();
    setTable(w, { dealer: [10, 7], hands: [[8, 8]] });
    openPrompt(w, 'running', [-2, -1, 0, 1, 2], 1);
    w.prompt.chosen = 3;
    expect(at(w, optionRect(0, 5))).toBe('next');
    // The action buttons are not on screen under a prompt.
    expect(at(w, ACTION_RECTS.hit)).toBe('next');
    expect(at(w, BOOK_ZONE)).toBe('book');
    w.prompt.chosen = -2;
    expect(at(w, optionRect(0, 5))).toBe('next');
  });

  it('gives only the two insurance answers during the offer', () => {
    const w = createWorld();
    setTable(w, { dealer: [1, 7], hands: [[10, 6]], phase: 'insurance' });
    expect(at(w, INSURANCE_RECTS.insure)).toBe('insure');
    expect(at(w, INSURANCE_RECTS.noInsure)).toBe('noInsure');
    expect(choiceAt(w, 120, 370)).toBeNull();
    expect(at(w, BOOK_ZONE)).toBeNull();
    expect(choiceAt(w, 120, 172)).toBeNull();
  });

  it('remembers a button press for PRESS_TIME and never writes the world', () => {
    const w = createWorld();
    setTable(w, { dealer: [10, 7], hands: [[10, 4, 2]] });
    const before = JSON.stringify([w.table, w.prompt, w.input, w.lesson, w.run]);
    expect(pressedChoice(w)).toBeNull();
    at(w, ACTION_RECTS.double);
    expect(pressedChoice(w)).toBeNull();
    choiceAt(w, 120, 172);
    expect(pressedChoice(w)).toBeNull();
    at(w, ACTION_RECTS.hit);
    expect(pressedChoice(w)).toBe('hit');
    expect(JSON.stringify([w.table, w.prompt, w.input, w.lesson, w.run])).toBe(before);
    w.time += PRESS_TIME / 2;
    expect(pressedChoice(w)).toBe('hit');
    w.time += PRESS_TIME;
    expect(pressedChoice(w)).toBeNull();
  });
});

describe('choiceForKey', () => {
  it('maps every key in the design', () => {
    const keys: [string, string][] = [
      ['KeyH', 'hit'],
      ['KeyS', 'stand'],
      ['KeyD', 'double'],
      ['KeyP', 'split'],
      ['KeyB', 'book'],
      ['Digit1', 'opt0'],
      ['Digit2', 'opt1'],
      ['Digit3', 'opt2'],
      ['Digit4', 'opt3'],
      ['Digit5', 'opt4'],
      ['KeyY', 'insure'],
      ['KeyN', 'noInsure'],
      ['Space', 'next'],
      ['Enter', 'next'],
    ];
    for (const [code, choice] of keys) expect(choiceForKey(code)).toBe(choice);
    expect(choiceForKey('Escape')).toBeNull();
    expect(choiceForKey('KeyQ')).toBeNull();
    expect(choiceForKey('toString')).toBeNull();
  });
});

interface RectCall extends Rect {
  color: string;
  alpha: number;
}
interface TextCall {
  str: string;
  x: number;
  y: number;
  color: string | undefined;
  font: TextOpts['font'];
  alpha: number;
}

function fake() {
  const rects: RectCall[] = [];
  const texts: TextCall[] = [];
  const sprites: { id: string; x: number; y: number }[] = [];
  const ctx = { globalAlpha: 1 };
  const r = {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    width: WORLD_W,
    height: WORLD_H,
    offsetY: 0,
    shakeX: 0,
    shakeY: 0,
    sprite(id: string, x: number, y: number) {
      sprites.push({ id, x, y });
    },
    circle() {},
    rect(x: number, y: number, w: number, h: number, color: string) {
      rects.push({ x, y, w, h, color, alpha: ctx.globalAlpha });
    },
    // The layer reuses one options object, so copy what matters at call time.
    text(str: string, x: number, y: number, o?: TextOpts) {
      texts.push({ str, x, y, color: o?.color, font: o?.font, alpha: ctx.globalAlpha });
    },
  } satisfies Renderer;
  return { r, ctx, rects, texts, sprites };
}

const layer = controlsModule.layers?.[0];
function draw(w: World) {
  const f = fake();
  layer?.draw(w, f.r, 0);
  return f;
}
const label = (f: ReturnType<typeof fake>, str: string) => f.texts.find((t) => t.str === str);
const inside = (b: Rect, c: { x: number; y: number }) =>
  c.x >= b.x && c.x < b.x + b.w && c.y >= b.y && c.y < b.y + b.h;

describe('controls layer', () => {
  it('is the controls layer at z 65', () => {
    expect(layer?.name).toBe('controls');
    expect(layer?.z).toBe(65);
  });

  it('draws all four labels at full strength when all four are legal', () => {
    const w = createWorld();
    setTable(w, { dealer: [10, 7], hands: [[8, 8]] });
    const f = draw(w);
    const names: Record<Action, string> = {
      hit: 'HIT',
      stand: 'STAND',
      double: 'DOUBLE',
      split: 'SPLIT',
    };
    for (const a of ACTIONS) {
      const t = label(f, names[a]);
      expect(t, a).toBeDefined();
      expect(t?.alpha).toBe(1);
      expect(inside(ACTION_RECTS[a], t as TextCall)).toBe(true);
    }
    expect(f.ctx.globalAlpha).toBe(1);
    for (const c of f.rects) expect(c.y + c.h).toBeLessThanOrEqual(WORLD_H);
  });

  it('dims what is not legal, and everything outside the player phase', () => {
    const w = createWorld();
    setTable(w, { dealer: [10, 7], hands: [[10, 4, 2]] });
    let f = draw(w);
    expect(label(f, 'HIT')?.alpha).toBe(1);
    expect(label(f, 'DOUBLE')?.alpha).toBeCloseTo(0.35);
    expect(label(f, 'SPLIT')?.alpha).toBeCloseTo(0.35);
    f = draw(createWorld());
    for (const s of ['HIT', 'STAND', 'DOUBLE', 'SPLIT'])
      expect(label(f, s)?.alpha).toBeCloseTo(0.35);
    expect(f.ctx.globalAlpha).toBe(1);
  });

  it('draws a pressed button 1 px down', () => {
    const w = createWorld();
    setTable(w, { dealer: [10, 7], hands: [[8, 8]] });
    const up = label(draw(w), 'STAND') as TextCall;
    at(w, ACTION_RECTS.stand);
    expect(label(draw(w), 'STAND')?.y).toBe(up.y + 1);
    w.time += PRESS_TIME;
    expect(label(draw(w), 'STAND')?.y).toBe(up.y);
  });

  it('after a wrong decision pulses the right button and crosses the chosen one', () => {
    const w = createWorld();
    const correct = setTable(w, { dealer: [10, 7], hands: [[8, 8]] });
    const chosen = ACTIONS.find((a) => a !== correct) as Action;
    w.table.phase = 'feedback';
    for (const a of ACTIONS) w.table.legal[a] = false;
    w.table.last = { item: w.table.item, chosen, correct, right: false, hand: 0 };

    w.table.phaseT = 0;
    let f = draw(w);
    const b = ACTION_RECTS[correct];
    expect(f.rects.some((c) => c.color === CREAM.hot && inside(b, c))).toBe(true);
    expect(f.rects.filter((c) => c.color === CREAM.hot).every((c) => inside(b, c))).toBe(true);
    expect(f.sprites).toHaveLength(1);
    expect(f.sprites[0]?.id).toBe('icon_cross');
    expect(inside(ACTION_RECTS[chosen], f.sprites[0] as { x: number; y: number })).toBe(true);
    expect(label(f, 'TAP TO CONTINUE')).toBeUndefined();

    // Four flashes a second: off an eighth of a second later.
    w.table.phaseT = 0.125 + 0.01;
    expect(draw(w).rects.some((c) => c.color === CREAM.hot)).toBe(false);

    w.table.phaseT = TIMING.feedbackWrongMin;
    w.time = 0;
    f = draw(w);
    expect(label(f, 'TAP TO CONTINUE')).toMatchObject({ y: 305, font: 'small' });
    w.time = 0.5;
    expect(label(draw(w), 'TAP TO CONTINUE')).toBeUndefined();
  });

  it('shows nothing extra after a right decision', () => {
    const w = createWorld();
    const correct = setTable(w, { dealer: [10, 7], hands: [[8, 8]], phase: 'feedback' });
    w.table.last = { item: 0, chosen: correct, correct, right: true, hand: 0 };
    w.table.phaseT = 2;
    const f = draw(w);
    expect(f.sprites).toHaveLength(0);
    expect(f.rects.some((c) => c.color === CREAM.hot)).toBe(false);
    expect(label(f, 'TAP TO CONTINUE')).toBeUndefined();
  });

  it('replaces the buttons with a count check, and colours it once answered', () => {
    const w = createWorld();
    setTable(w, { dealer: [10, 7], hands: [[8, 8]] });
    openPrompt(w, 'running', [-2, -1, 0, 1, 2], 1);
    let f = draw(w);
    expect(label(f, 'RUNNING COUNT?')).toMatchObject({ x: 120, y: 318 });
    expect(f.texts.map((t) => t.str)).toEqual(['RUNNING COUNT?', '-2', '-1', '0', '+1', '+2']);
    expect(label(f, 'HIT')).toBeUndefined();
    const faces = (g: ReturnType<typeof fake>, color: string) =>
      [0, 1, 2, 3, 4].filter((i) =>
        g.rects.some((c) => c.color === color && inside(optionRect(i, 5), c)),
      );
    expect(faces(f, WOOD.base)).toEqual([0, 1, 2, 3, 4]);

    w.prompt.chosen = 3;
    f = draw(w);
    expect(faces(f, OKAY.base)).toEqual([3]);
    expect(faces(f, ALERT.base)).toEqual([]);

    w.prompt.chosen = 0;
    f = draw(w);
    expect(faces(f, OKAY.base)).toEqual([3]);
    expect(faces(f, ALERT.base)).toEqual([0]);

    // Timed out: the answer shows, nothing was chosen.
    w.prompt.chosen = -2;
    f = draw(w);
    expect(faces(f, OKAY.base)).toEqual([3]);
    expect(faces(f, ALERT.base)).toEqual([]);

    w.prompt.kind = 'true';
    expect(label(draw(w), 'TRUE COUNT?')).toBeDefined();
  });

  it('draws three tag buttons', () => {
    const w = createWorld();
    openPrompt(w, 'tag', [-1, 0, 1], 1);
    const f = draw(w);
    expect(f.texts.map((t) => t.str)).toEqual(['TAG THIS CARD', '-1', '0', '+1']);
    expect(inside(optionRect(2, 3), label(f, '+1') as TextCall)).toBe(true);
  });

  it('replaces the buttons with the insurance offer, neither answer coloured', () => {
    const w = createWorld();
    setTable(w, { dealer: [1, 7], hands: [[10, 6]], phase: 'insurance' });
    const f = draw(w);
    expect(f.texts.map((t) => t.str)).toEqual(['INSURANCE?', 'INSURE', 'NO THANKS']);
    expect(f.rects.some((c) => c.color === OKAY.base || c.color === ALERT.base)).toBe(false);
    expect(f.rects.every((c) => c.alpha === 1)).toBe(true);
  });

  it('writes signed values', () => {
    expect([3, 0, -2].map(signed)).toEqual(['+3', '0', '-2']);
  });
});
