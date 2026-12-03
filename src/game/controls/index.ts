// The buttons: the four actions, a prompt's options and the insurance offer, and which
// `Choice` a tap or a key means. Presentation only: GameScene writes the choice into
// `world.input`.
import { TIMING } from '../../content/timing';
import { ACTION_RAMPS, ALERT, CREAM, INK, OKAY, WOOD, type ColorRamp } from '../../gfx/palette';
import type { Renderer, TextOpts } from '../../gfx/renderer';
import { ACTIONS, WORLD_W, type Action, type Choice, type PromptKind } from '../../sim/types';
import type { World } from '../../sim/world';
import type { GameModule } from '../module';
import {
  ACTION_RECTS,
  INSURANCE_RECTS,
  MAX_OPTIONS,
  optionRect,
  pressedChoice,
  type Rect,
} from './layout';

export {
  ACTION_RECTS,
  BOOK_ZONE,
  CONTROLS_TOP,
  INSURANCE_RECTS,
  PRESS_TIME,
  choiceAt,
  choiceForKey,
  optionRect,
  type Rect,
} from './layout';

export const ACTION_LABELS: Readonly<Record<Action, string>> = {
  hit: 'HIT',
  stand: 'STAND',
  double: 'DOUBLE',
  split: 'SPLIT',
};
export const PROMPT_QUESTIONS: Readonly<Record<PromptKind, string>> = {
  running: 'RUNNING COUNT?',
  true: 'TRUE COUNT?',
  tag: 'TAG THIS CARD',
};
export const INSURANCE_QUESTION = 'INSURANCE?';
export const INSURE_LABEL = 'INSURE';
export const NO_INSURE_LABEL = 'NO THANKS';
export const CONTINUE_LABEL = 'TAP TO CONTINUE';

const QUESTION_Y = 318;
const CONTINUE_Y = 305;
const DIM_ALPHA = 0.35;
/** The right button's border flashes this many times a second. */
const PULSE_HZ = 4;
/** TAP TO CONTINUE: half a second on, half a second off. */
const BLINK_HZ = 1;
const MID_X = WORLD_W / 2;
const OPT_CHOICES: readonly Choice[] = ['opt0', 'opt1', 'opt2', 'opt3', 'opt4'];

// Reused for every label so a frame allocates no option objects.
const textOpts: TextOpts = {};

function text(
  r: Renderer,
  str: string,
  x: number,
  y: number,
  color: string,
  shadow: boolean,
  font: TextOpts['font'],
): void {
  textOpts.align = 'center';
  textOpts.color = color;
  textOpts.shadow = shadow;
  textOpts.font = font;
  r.text(str, x, y, textOpts);
}

/** Cream, brass and the right answer's green are too light for cream text. */
function inkOn(ramp: ColorRamp): boolean {
  return ramp === ACTION_RAMPS.hit || ramp === ACTION_RAMPS.split || ramp === OKAY;
}

/**
 * One button. `dim`: 35% over the felt, with no edge. `pressed`: 1 px down and a step
 * darker. `border`: a flashing ring in place of the outline (the pulse).
 */
function button(
  r: Renderer,
  b: Rect,
  label: string,
  ramp: ColorRamp,
  dim: boolean,
  pressed: boolean,
  border: string | null,
): void {
  const down = pressed && !dim ? 1 : 0;
  const y = b.y + down;
  const h = b.h - down;
  if (dim) r.ctx.globalAlpha = DIM_ALPHA;
  const edge = border ?? ramp.outline;
  r.rect(b.x + 1, y, b.w - 2, h, edge);
  r.rect(b.x, y + 1, b.w, h - 2, edge);
  const fx = b.x + 1;
  const fy = y + 1;
  const fw = b.w - 2;
  const fh = h - 2;
  r.rect(fx, fy, fw, fh, down ? ramp.dark : ramp.base);
  if (!dim) {
    r.rect(fx, fy, fw, 1, down ? ramp.base : ramp.light);
    r.rect(fx, fy + fh - 2, fw, 2, down ? ramp.outline : ramp.dark);
  }
  if (border) {
    // Two pixels thick, so the flash reads against the light faces too.
    r.rect(fx, fy, fw, 1, border);
    r.rect(fx, fy + fh - 1, fw, 1, border);
    r.rect(fx, fy, 1, fh, border);
    r.rect(fx + fw - 1, fy, 1, fh, border);
  }
  const ink = inkOn(ramp);
  text(
    r,
    label,
    b.x + b.w / 2,
    b.y + down + Math.floor((b.h - 8) / 2),
    ink ? INK : CREAM.light,
    !ink,
    'ui',
  );
  if (dim) r.ctx.globalAlpha = 1;
}

function drawActions(w: World, r: Renderer): void {
  const t = w.table;
  const deciding = t.phase === 'player';
  const wrong = t.phase === 'feedback' && !t.last.right;
  const down = pressedChoice(w);
  const flash = wrong && Math.floor(t.phaseT * PULSE_HZ * 2) % 2 === 0;
  for (let i = 0; i < ACTIONS.length; i++) {
    const a = ACTIONS[i] as Action;
    const b = ACTION_RECTS[a];
    // The right answer stays lit through the feedback, so the eye lands on it.
    const answer = wrong && t.last.correct === a;
    const lit = (deciding && t.legal[a]) || answer;
    button(
      r,
      b,
      ACTION_LABELS[a],
      ACTION_RAMPS[a],
      !lit,
      down === a,
      answer && flash ? CREAM.hot : null,
    );
    if (wrong && t.last.chosen === a) r.sprite('icon_cross', b.x + b.w - 11, b.y + 10);
  }
  if (wrong && t.phaseT >= TIMING.feedbackWrongMin && Math.floor(w.time * BLINK_HZ * 2) % 2 === 0) {
    // A dark plate, so the label doesn't tangle with the last row of the mistake chart.
    r.rect(MID_X - 36, CONTINUE_Y - 1, 72, 6, INK);
    text(r, CONTINUE_LABEL, MID_X, CONTINUE_Y, CREAM.light, true, 'small');
  }
}

// Option labels are rebuilt only when a value changes: steady frames allocate nothing.
const optValues: number[] = [NaN, NaN, NaN, NaN, NaN];
const optLabels: string[] = ['', '', '', '', ''];

/** `+3`, `0`, `-2`. */
export function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

function optionLabel(i: number, value: number): string {
  if (optValues[i] !== value) {
    optValues[i] = value;
    optLabels[i] = signed(value);
  }
  return optLabels[i] as string;
}

function drawPrompt(w: World, r: Renderer): void {
  const p = w.prompt;
  const answered = p.chosen !== -1;
  const down = pressedChoice(w);
  text(r, PROMPT_QUESTIONS[p.kind], MID_X, QUESTION_Y, CREAM.light, true, 'ui');
  const n = Math.min(p.options.length, MAX_OPTIONS);
  for (let i = 0; i < n; i++) {
    const value = p.options[i] as number;
    let ramp: ColorRamp = WOOD;
    if (answered) {
      if (value === p.answer) ramp = OKAY;
      else if (i === p.chosen) ramp = ALERT;
    }
    button(r, optionRect(i, n), optionLabel(i, value), ramp, false, down === OPT_CHOICES[i], null);
  }
}

function drawInsurance(w: World, r: Renderer): void {
  const down = pressedChoice(w);
  text(r, INSURANCE_QUESTION, MID_X, QUESTION_Y, CREAM.light, true, 'ui');
  button(r, INSURANCE_RECTS.insure, INSURE_LABEL, WOOD, false, down === 'insure', null);
  button(r, INSURANCE_RECTS.noInsure, NO_INSURE_LABEL, WOOD, false, down === 'noInsure', null);
}

function draw(w: World, r: Renderer): void {
  if (w.prompt.open) drawPrompt(w, r);
  else if (w.table.phase === 'insurance') drawInsurance(w, r);
  else drawActions(w, r);
}

/** Presentation only: reads the world, never writes it. */
export const controlsModule: GameModule = {
  name: 'controls',
  layers: [{ name: 'controls', z: 65, draw }],
};
