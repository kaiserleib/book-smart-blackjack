// Where the buttons are and which `Choice` a press means. No drawing here.
import { ACTIONS, type Action, type Choice } from '../../sim/types';
import type { World } from '../../sim/world';

/** Playfield px. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Height of the HUD's top row: taps above this are the HUD's. */
export const TOP_ROW = 16;
/** Top of the controls zone: in the `player` phase nothing below this means `next`. */
export const CONTROLS_TOP = 310;
/** Seconds a button stays drawn pressed. */
export const PRESS_TIME = 0.12;

const rect = (x: number, y: number, w: number, h: number): Rect => Object.freeze({ x, y, w, h });

const ROW1 = 313;
const ROW2 = 357;
const BUTTON_H = 40;

export const ACTION_RECTS: Readonly<Record<Action, Rect>> = {
  hit: rect(5, ROW1, 112, BUTTON_H),
  stand: rect(123, ROW1, 112, BUTTON_H),
  double: rect(5, ROW2, 112, BUTTON_H),
  split: rect(123, ROW2, 112, BUTTON_H),
};

export const INSURANCE_RECTS: Readonly<Record<'insure' | 'noInsure', Rect>> = {
  insure: rect(4, ROW2, 114, BUTTON_H),
  noInsure: rect(122, ROW2, 114, BUTTON_H),
};

export const BOOK_ZONE: Rect = rect(0, 226, 240, 80);

/** Most options a prompt can show (`opt0`..`opt4`). */
export const MAX_OPTIONS = 5;
const COUNT_RECTS: readonly Rect[] = [0, 1, 2, 3, 4].map((i) => rect(4 + i * 47, ROW2, 44, 40));
const TAG_RECTS: readonly Rect[] = [4, 82, 160].map((x) => rect(x, ROW2, 76, BUTTON_H));

/**
 * Button `i` of a prompt with `n` options: three wide ones for a tag, otherwise the
 * count check's row of five. The rects are shared: don't keep or change them.
 */
export function optionRect(i: number, n: number): Rect {
  const row = n === 3 ? TAG_RECTS : COUNT_RECTS;
  return row[i < 0 ? 0 : i >= row.length ? row.length - 1 : i] as Rect;
}

export function inRect(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

const OPTS: readonly Choice[] = ['opt0', 'opt1', 'opt2', 'opt3', 'opt4'];

interface Press {
  choice: Choice | null;
  /** `world.time` at the press. */
  t: number;
}

// Presentation state: the view remembers the last button pressed so it can draw it down.
const presses = new WeakMap<World, Press>();

function pressed(w: World, c: Choice): Choice {
  let p = presses.get(w);
  if (!p) {
    p = { choice: null, t: 0 };
    presses.set(w, p);
  }
  p.choice = c;
  p.t = w.time;
  return c;
}

/** The button being drawn pressed right now, or null. */
export function pressedChoice(w: World): Choice | null {
  const p = presses.get(w);
  if (!p || p.choice === null) return null;
  const dt = w.time - p.t;
  return dt >= 0 && dt < PRESS_TIME ? p.choice : null;
}

/**
 * The choice a press at playfield (x, y) means right now, or null. A press on nothing
 * in particular is `next`.
 */
export function choiceAt(w: World, x: number, y: number): Choice | null {
  if (y < TOP_ROW) return null;
  const p = w.prompt;
  const t = w.table;
  if (p.open && p.chosen === -1) {
    const n = Math.min(p.options.length, MAX_OPTIONS);
    for (let i = 0; i < n; i++) {
      if (inRect(optionRect(i, n), x, y)) return pressed(w, OPTS[i] as Choice);
    }
    return null;
  }
  // An answered prompt is still covering the table's buttons until it closes.
  if (!p.open) {
    if (t.phase === 'insurance') {
      if (inRect(INSURANCE_RECTS.insure, x, y)) return pressed(w, 'insure');
      if (inRect(INSURANCE_RECTS.noInsure, x, y)) return pressed(w, 'noInsure');
      return null;
    }
    if (t.phase === 'player' && y >= CONTROLS_TOP) {
      for (let i = 0; i < ACTIONS.length; i++) {
        const a = ACTIONS[i] as Action;
        if (inRect(ACTION_RECTS[a], x, y)) return t.legal[a] ? pressed(w, a) : null;
      }
      return null;
    }
  }
  if (inRect(BOOK_ZONE, x, y)) return 'book';
  return 'next';
}

const KEYS: Readonly<Record<string, Choice>> = {
  KeyH: 'hit',
  KeyS: 'stand',
  KeyD: 'double',
  KeyP: 'split',
  KeyB: 'book',
  KeyY: 'insure',
  KeyN: 'noInsure',
  Space: 'next',
  Enter: 'next',
  NumpadEnter: 'next',
  Digit1: 'opt0',
  Digit2: 'opt1',
  Digit3: 'opt2',
  Digit4: 'opt3',
  Digit5: 'opt4',
};

/** The choice a `KeyboardEvent.code` means, or null. */
export function choiceForKey(code: string): Choice | null {
  // Own keys only: `toString` is not a key on anyone's keyboard.
  return Object.hasOwn(KEYS, code) ? (KEYS[code] as Choice) : null;
}
